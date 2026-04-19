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

    const accessToken = process.env.SQUARE_ACCESS_TOKEN;

    if (!accessToken) {
        return res.status(500).json({ error: "Missing Server Configuration (API Key)" });
    }

    if (req.method !== "POST") {
        return res.status(405).json({ error: "Method Not Allowed" });
    }

    // Verify Auth
    const { user, error } = await verifyAuth(req.headers || req);
    if (error || !user) {
        return res.status(401).json({ error: 'Unauthorized: ' + error });
    }

    try {
        const body = req.body;
        const { customerId, starId } = body;

        if (!customerId || !starId) {
            return res.status(400).json({ error: "Customer ID and Star ID are required" });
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
            return res.status(404).json({ error: "No loyalty account found for this user." });
        }

        // 2. Adjust loyalty points (Add Points)
        const pointsToAward = starId === 'star1' ? 10 : 5;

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

        return res.status(200).json({
            success: true,
            message: `Awarded ${pointsToAward} UNITS!`,
            new_balance: adjustData.loyalty_event?.accumulate_points?.loyalty_program?.balance
        });

    } catch (error) {
        console.error("Star Redemption Error:", error);
        return res.status(500).json({ error: error.message });
    }
}
