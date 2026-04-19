import { verifyAuth, getStrictCorsHeaders, checkRateLimit } from './verify-auth.js';

export default async function handler(req, res) {
    const corsHeaders = getStrictCorsHeaders(req.headers || req);

    // Set CORS headers
    Object.entries(corsHeaders).forEach(([key, value]) => res.setHeader(key, value));

    // Check Rate Limit (60 requests per minute)
    const clientIp = req.headers['x-nf-client-connection-ip'] || req.headers['x-forwarded-for'] || 'unknown';
    if (!checkRateLimit(clientIp, 60, 60000)) {
        return res.status(429).json({ error: "Too Many Requests" });
    }

    // Handling CORS preflight
    if (req.method === "OPTIONS") {
        return res.status(200).end();
    }

    if (req.method !== "POST") {
        return res.status(405).json({ error: "Method Not Allowed" });
    }

    // Verify Auth
    const { user, error } = await verifyAuth(req.headers || req);
    if (error || !user) {
        return res.status(401).json({ error: 'Unauthorized: ' + error });
    }

    // 1. Check for API Key
    const accessToken = process.env.SQUARE_ACCESS_TOKEN;
    const locationId = process.env.SQUARE_LOCATION_ID || process.env.VITE_SQUARE_LOCATION_ID || "sq0idp-_altWP_ilou9lRW2kMNwOw"; // Assuming full app id as default location fallback if no specific location is provided

    if (!accessToken) {
        return res.status(500).json({ error: "Missing Server Configuration (API Key)" });
    }

    try {
        const body = req.body;
        const { lineItems, redirectUrl } = body;

        // Backward compatibility: if variationId is passed (single item)
        if (body.variationId && !lineItems) {
            lineItems = [{
                catalog_object_id: body.variationId,
                quantity: "1"
            }];
        }

        if (!lineItems || !Array.isArray(lineItems) || lineItems.length === 0) {
            return res.status(400).json({ error: "lineItems array is required" });
        }

        const apiHeaders = {
            "Authorization": `Bearer ${accessToken}`,
            "Content-Type": "application/json",
            "Square-Version": "2024-01-18"
        };

        // Unique idempotency key per request
        const idempotencyKey = require("crypto").randomUUID();

        // Create checkout link using catalog variation IDs
        const response = await fetch("https://connect.squareup.com/v2/online-checkout/payment-links", {
            method: "POST",
            headers: apiHeaders,
            body: JSON.stringify({
                idempotency_key: idempotencyKey,
                order: {
                    location_id: locationId,
                    line_items: lineItems.map(item => ({
                        quantity: item.quantity.toString(),
                        catalog_object_id: item.catalog_object_id
                    }))
                },
                checkout_options: {
                    redirect_url: redirectUrl || "https://unit3.com",
                    ask_for_shipping_address: true,
                    accepted_payment_methods: {
                        apple_pay: true,
                        google_pay: true
                    }
                }
            })
        });

        if (!response.ok) {
            const errText = await response.text();
            console.error("Square Checkout Error Detail:", errText);
            throw new Error(`Square Checkout API Error: ${errText}`);
        }

        const data = await response.json();

        return res.status(200).json({
            url: data.payment_link.url
        });

    } catch (error) {
        console.error("Create Checkout Error:", error);
        return res.status(500).json({ error: error.message });
    }
};
