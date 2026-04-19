import { verifyAuth, getStrictCorsHeaders, checkRateLimit } from './verify-auth.js';

export default async function handler(req, res) {
    const corsHeaders = getStrictCorsHeaders(req.headers || req);

    // Set CORS headers
    Object.entries(corsHeaders).forEach(([key, value]) => res.setHeader(key, value));

    // Check Rate Limit (60 requests per minute)
    const clientIp = req.headers['x-forwarded-for'] || req.connection?.remoteAddress || 'unknown';
    if (!checkRateLimit(clientIp, 60, 60000)) {
        return res.status(429).json({ error: "Too Many Requests" });
    }

    // Handle CORS preflight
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

    const accessToken = process.env.SQUARE_ACCESS_TOKEN;

    if (!accessToken) {
        return res.status(500).json({ error: "Missing Server Configuration (API Key)" });
    }

    if (req.method !== "POST") {
        return res.status(405).json({ error: "Method Not Allowed" });
    }

    try {
        const body = req.body;
        const { customerId } = body;

        if (!customerId) {
            return res.status(400).json({ error: "Customer ID is required" });
        }

        const apiHeaders = {
            "Authorization": `Bearer ${accessToken}`,
            "Content-Type": "application/json",
            "Square-Version": "2024-01-18"
        };

        // Search for a loyalty account belonging to this customer
        const response = await fetch("https://connect.squareup.com/v2/loyalty/accounts/search", {
            method: "POST",
            headers: apiHeaders,
            body: JSON.stringify({
                query: {
                    customer_ids: [customerId]
                }
            })
        });

        if (!response.ok) {
            const errText = await response.text();
            throw new Error(`Square Loyalty API Error: ${errText}`);
        }

        const data = await response.json();

        // If no loyalty account is found, they have 0 points
        let balance = 0;
        if (data.loyalty_accounts && data.loyalty_accounts.length > 0) {
            balance = data.loyalty_accounts[0].balance;
        }

        return res.status(200).json({ balance: balance });

    } catch (error) {
        console.error("Square Loyalty Error:", error);
        return res.status(500).json({ error: error.message });
    }
};
