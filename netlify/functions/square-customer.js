import { verifyAuth, getStrictCorsHeaders, checkRateLimit } from './verify-auth.js';

export default async (req, context) => {
    const corsHeaders = getStrictCorsHeaders(req.headers || req);

    // Handling CORS preflight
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

    // Use environment variable for the access token (NEVER hardcode!)
    const ACCESS_TOKEN = process.env.SQUARE_ACCESS_TOKEN;

    if (!ACCESS_TOKEN) {
        console.error("SQUARE_ACCESS_TOKEN environment variable is not set");
        return new Response(JSON.stringify({ error: "Missing Server Configuration (SQUARE_ACCESS_TOKEN)" }), {
            status: 500,
            headers: { "Content-Type": "application/json", ...corsHeaders }
        });
    }

    try {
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

        const body = await req.json();
        const { email, firstName, lastName } = body;

        if (!email) {
            return new Response(JSON.stringify({ error: "Email is required" }), {
                status: 400,
                headers: { "Content-Type": "application/json", ...corsHeaders }
            });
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
            return new Response(JSON.stringify({
                status: "found",
                customer: searchData.customers[0]
            }), {
                headers: { "Content-Type": "application/json", ...corsHeaders }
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

        return new Response(JSON.stringify({
            status: "created",
            customer: createData.customer
        }), {
            headers: { "Content-Type": "application/json", ...corsHeaders }
        });

    } catch (error) {
        console.error("Square Customer Error:", error);
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { "Content-Type": "application/json", ...corsHeaders }
        });
    }
};
