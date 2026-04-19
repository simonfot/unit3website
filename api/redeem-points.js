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

    const apiHeaders = {
        "Authorization": `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        "Square-Version": "2024-01-18"
    };

    try {
        const { customerId, variationId } = req.body;

        if (!customerId || !variationId) {
            return res.status(400).json({ error: "customerId and variationId are required" });
        }

        // 0. Fetch the true product price from Square Catalog API
        const catalogResponse = await fetch(`https://connect.squareup.com/v2/catalog/object/${variationId}`, {
            method: "GET",
            headers: apiHeaders
        });

        if (!catalogResponse.ok) {
            return res.status(404).json({ error: "Product not found or invalid variationId" });
        }

        const catalogData = await catalogResponse.json();
        const itemData = catalogData.object?.item_variation_data;

        if (!itemData || !itemData.price_money || !itemData.price_money.amount) {
            return res.status(400).json({ error: "Product price is invalid" });
        }

        const pricePennies = itemData.price_money.amount;
        const productTitle = itemData.name || "Product";

        // Calculate true points cost: 10 UNITS per £1 (i.e. price_money.amount / 10)
        const cost = Math.floor(pricePennies / 10);

        if (cost <= 0) {
            return res.status(400).json({ error: "Item has no valid points cost" });
        }

        // 1. Find the customer's loyalty account
        const searchResponse = await fetch("https://connect.squareup.com/v2/loyalty/accounts/search", {
            method: "POST",
            headers: apiHeaders,
            body: JSON.stringify({
                query: {
                    customer_ids: [customerId]
                }
            })
        });

        if (!searchResponse.ok) {
            const errText = await searchResponse.text();
            throw new Error(`Square Loyalty Search Error: ${errText}`);
        }

        const searchData = await searchResponse.json();

        if (!searchData.loyalty_accounts || searchData.loyalty_accounts.length === 0) {
            return res.status(400).json({ error: "No loyalty account found for this customer." });
        }

        const loyaltyAccount = searchData.loyalty_accounts[0];
        const currentBalance = loyaltyAccount.balance || 0;

        // 2. Check sufficient balance
        if (currentBalance < cost) {
            return res.status(400).json({
                error: "Insufficient UNITS balance.",
                balance: currentBalance,
                required: cost
            });
        }

        // 3. Adjust (deduct) points using the Loyalty API
        // Square requires an idempotency key to prevent double-deductions
        const idempotencyKey = `redeem-${customerId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

        const adjustResponse = await fetch(`https://connect.squareup.com/v2/loyalty/accounts/${loyaltyAccount.id}/adjust`, {
            method: "POST",
            headers: apiHeaders,
            body: JSON.stringify({
                idempotency_key: idempotencyKey,
                adjust_points: {
                    points: -cost,
                    reason: `Redeemed ${cost} UNITS for: ${productTitle || 'Product'}`
                }
            })
        });

        if (!adjustResponse.ok) {
            const errText = await adjustResponse.text();
            throw new Error(`Square Loyalty Adjust Error: ${errText}`);
        }

        const adjustData = await adjustResponse.json();
        const newBalance = adjustData.event?.loyalty_account?.balance ?? (currentBalance - cost);

        return res.status(200).json({
            success: true,
            message: `Successfully redeemed ${cost} UNITS for ${productTitle || 'Product'}`,
            previousBalance: currentBalance,
            newBalance: newBalance,
            pointsDeducted: cost
        });

    } catch (error) {
        console.error("Redeem Points Error:", error);
        return res.status(500).json({ error: error.message });
    }
};
