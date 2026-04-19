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
        const { customerId, starId } = body;

        if (!customerId || !starId) {
            return new Response(JSON.stringify({ error: "Customer ID and Star ID are required" }), {
                status: 400,
                headers: { "Content-Type": "application/json", ...corsHeaders }
            });
        }

        const apiHeaders = {
            "Authorization": `Bearer ${accessToken}`,
            "Content-Type": "application/json",
            "Square-Version": "2024-01-18"
        };

        // 1. Search for loyalty account
        const searchRes = await fetch("https://connect.squareup.com/v2/loyalty/accounts/search", {
            method: "POST",
            headers: apiHeaders,
            body: JSON.stringify({
                query: {
                    customer_ids: [customerId]
                }
            })
        });

        if (!searchRes.ok) {
            throw new Error(`Square search error: ${await searchRes.text()}`);
        }

        const searchData = await searchRes.json();
        let accountId = null;

        if (searchData.loyalty_accounts && searchData.loyalty_accounts.length > 0) {
            accountId = searchData.loyalty_accounts[0].id;
        } else {
            // Need to create an account if one doesn't exist? (Often Square auto-creates if phone attached, but since we just have customerId, maybe we fail gracefully or create it)
            return new Response(JSON.stringify({ error: "No loyalty account found for this user." }), {
                status: 404,
                headers: { "Content-Type": "application/json", ...corsHeaders }
            });
        }

        // 2. Adjust loyalty points (Add Points)
        // Award amount depends on star ID
        const pointsToAward = starId === 'star1' ? 10 : 5; // e.g. 10 for catcher game, 5 for hidden 3

        const adjustRes = await fetch(`https://connect.squareup.com/v2/loyalty/accounts/${accountId}/adjust`, {
            method: "POST",
            headers: apiHeaders,
            body: JSON.stringify({
                idempotency_key: `claim-${customerId}-${starId}`,
                adjust_points: {
                    points: pointsToAward,
                    reason: `Completed Mini-Game: ${starId}`
                }
            })
        });

        if (!adjustRes.ok) {
            throw new Error(`Square adjust error: ${await adjustRes.text()}`);
        }

        const adjustData = await adjustRes.json();

        return new Response(JSON.stringify({
            success: true,
            message: `Awarded ${pointsToAward} UNITS!`,
            new_balance: adjustData.loyalty_event.accumulate_points.loyalty_program.balance // approximate response path verify if needed
        }), {
            status: 200,
            headers: { "Content-Type": "application/json", ...corsHeaders }
        });

    } catch (error) {
        console.error("Star Redemption Error:", error);
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { "Content-Type": "application/json", ...corsHeaders }
        });
    }
};
