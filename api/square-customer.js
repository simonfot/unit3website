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

    // Use environment variable for the access token (NEVER hardcode!)
    const ACCESS_TOKEN = process.env.SQUARE_ACCESS_TOKEN;

    if (!ACCESS_TOKEN) {
        console.error("SQUARE_ACCESS_TOKEN environment variable is not set");
        return res.status(500).json({ error: "Missing Server Configuration (SQUARE_ACCESS_TOKEN)" });
    }

    try {
        const body = req.body;
        const { email, firstName, lastName } = body;

        if (!email) {
            return res.status(400).json({ error: "Email is required" });
        }

        const headers = {
            "Authorization": `Bearer ${ACCESS_TOKEN}`,
            "Content-Type": "application/json",
            "Square-Version": "2024-01-18"
        };

        // 1. SEARCH for existing customer
        const searchResponse = await fetch("https://connect.squareup.com/v2/customers/search", {
            method: "POST",
            headers: headers,
            body: JSON.stringify({
                query: {
                    filter: {
                        email_address: { exact: email }
                    }
                }
            })
        });

        if (!searchResponse.ok) {
            const errText = await searchResponse.text();
            throw new Error(`Square Search Error: ${errText}`);
        }

        const searchData = await searchResponse.json();

        if (searchData.customers && searchData.customers.length > 0) {
            // Customer Exists!
            return res.status(200).json({
                status: "found",
                customer: searchData.customers[0]
            });
        }

        // 2. CREATE new customer if not found
        const createResponse = await fetch("https://connect.squareup.com/v2/customers", {
            method: "POST",
            headers: headers,
            body: JSON.stringify({
                given_name: firstName || "",
                family_name: lastName || "",
                email_address: email,
                reference_id: "UNIT3_WEB_USER"
            })
        });

        if (!createResponse.ok) {
            const errText = await createResponse.text();
            throw new Error(`Square Create Error: ${errText}`);
        }

        const createData = await createResponse.json();

        return res.status(200).json({
            status: "created",
            customer: createData.customer
        });

    } catch (error) {
        console.error("Square Customer Error:", error);
        return res.status(500).json({ error: error.message });
    }
};
