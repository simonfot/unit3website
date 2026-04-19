import { verifyAuth, getStrictCorsHeaders, checkRateLimit } from './verify-auth.js';

export default async (req, context) => {
    const corsHeaders = getStrictCorsHeaders(req.headers || req);

    // Handle CORS preflight
    if (req.method === "OPTIONS") {
        return new Response("OK", {
            headers: corsHeaders
        });
    }

    // Check Rate Limit (60 requests per minute)
    const clientIp = req.headers['x-nf-client-connection-ip'] || req.headers['x-forwarded-for'] || 'unknown';
    if (!checkRateLimit(clientIp, 60, 60000)) {
        return new Response(JSON.stringify({ error: "Too Many Requests" }), {
            status: 429,
            headers: { "Content-Type": "application/json", ...corsHeaders }
        });
    }

    const accessToken = process.env.SQUARE_ACCESS_TOKEN;

    if (!accessToken) {
        return new Response(JSON.stringify({ error: "Missing Server Configuration (API Key)" }), {
            status: 500,
            headers: { "Content-Type": "application/json", ...corsHeaders }
        });
    }

    if (req.method !== "POST") {
        return new Response(JSON.stringify({ error: "Method Not Allowed" }), {
            status: 405,
            headers: { "Content-Type": "application/json", ...corsHeaders }
        });
    }

    // Verify Auth
    const { user, error } = await verifyAuth(req.headers || req);
    if (error || !user) {
        return new Response(JSON.stringify({ error: 'Unauthorized: ' + error }), {
            status: 401,
            headers: { "Content-Type": "application/json", ...corsHeaders }
        });
    }

    try {
        const body = await req.json();
        const { customerId } = body;

        if (!customerId) {
            return new Response(JSON.stringify({ error: "Customer ID is required" }), {
                status: 400,
                headers: { "Content-Type": "application/json", ...corsHeaders }
            });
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

        return new Response(JSON.stringify({ balance: balance }), {
            status: 200,
            headers: { "Content-Type": "application/json", ...corsHeaders }
        });

    } catch (error) {
        console.error("Square Loyalty Error:", error);
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { "Content-Type": "application/json", ...corsHeaders }
        });
    }
};
