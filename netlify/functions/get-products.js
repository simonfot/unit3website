import { getStrictCorsHeaders, checkRateLimit } from './verify-auth.js';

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

    // 1. Check for API Key
    const accessToken = process.env.SQUARE_ACCESS_TOKEN;
    const locationId = process.env.SQUARE_LOCATION_ID || process.env.VITE_SQUARE_LOCATION_ID || "LMTQ83FDS4J0D"; // Fallback Location ID if not set

    if (!accessToken) {
        console.error("SQUARE_ACCESS_TOKEN environment variable is not set");
        return new Response(JSON.stringify({ error: "Missing Server Configuration (API Key)" }), {
            status: 500,
            headers: { "Content-Type": "application/json", ...corsHeaders }
        });
    }

    const apiHeaders = {
        "Authorization": `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        "Square-Version": "2024-01-18"
    };

    try {
        // 2. Fetch Catalog from Square API (Filtered by Category)
        const response = await fetch("https://connect.squareup.com/v2/catalog/search", {
            method: "POST",
            headers: apiHeaders,
            body: JSON.stringify({
                object_types: ["ITEM"],
                query: {
                    exact_query: {
                        attribute_name: "category_id",
                        attribute_value: "HEO2NFILBCQLQ4DZIVYGG3QD" // 'Online Menu' Category
                    }
                }
            })
        });

        // We will do a second fetch for Bookings to combine them, since exact_query only takes one value easily in this format.
        const bookingsResponse = await fetch("https://connect.squareup.com/v2/catalog/search", {
            method: "POST",
            headers: apiHeaders,
            body: JSON.stringify({
                object_types: ["ITEM"],
                query: {
                    exact_query: {
                        attribute_name: "category_id",
                        attribute_value: "GZ3HJOOK735QWNVGDZANHUYJ" // 'Bookings' Category
                    }
                }
            })
        });

        if (!response.ok || !bookingsResponse.ok) {
            throw new Error(`Square API Error: ${response.statusText}`);
        }

        const data1 = await response.json();
        const data2 = await bookingsResponse.json();

        // Combine the results
        const combinedObjects = [...(data1.objects || []), ...(data2.objects || [])];

        // 3. Collect image IDs for batch retrieval
        const imageIds = new Set();
        combinedObjects.forEach(item => {
            if (item.item_data?.image_ids?.length > 0) {
                item.item_data.image_ids.forEach(id => imageIds.add(id));
            }
        });

        // 4. Fetch images if we have any (batch retrieve)
        let imageMap = {};
        if (imageIds.size > 0) {
            try {
                const imageResponse = await fetch("https://connect.squareup.com/v2/catalog/batch-retrieve", {
                    method: "POST",
                    headers: apiHeaders,
                    body: JSON.stringify({
                        object_ids: Array.from(imageIds).slice(0, 100) // Square limits batch to 100
                    })
                });

                if (imageResponse.ok) {
                    const imageData = await imageResponse.json();
                    (imageData.objects || []).forEach(img => {
                        if (img.type === "IMAGE" && img.image_data?.url) {
                            imageMap[img.id] = img.image_data.url;
                        }
                    });
                }
            } catch (imgErr) {
                console.warn("Could not fetch images:", imgErr);
            }
        }

        // 5. Transform Data for Frontend
        // Use Promise.all to fetch checkout links dynamically if needed, 
        // OR construct the direct checkout link if we have the Location ID
        const products = combinedObjects.map(item => {
            const itemData = item.item_data;
            const variation = itemData.variations?.[0];
            const variationData = variation?.item_variation_data;

            // Get image URL from our map
            const imageId = itemData.image_ids?.[0];
            const imageUrl = imageId && imageMap[imageId] ? imageMap[imageId] : null;

            // Square direct checkout link format:
            // https://square.link/u/{short_code} OR via API create-payment-link
            // Since we can't easily guess short links from Catalog objects without hitting
            // the Checkout API for every item, we will create a direct standard format if applicable
            // Best approach for purely static sites with Square is usually generating a Link per item in Square
            // and saving that as a Custom Attribute, but for now we will provide a way to pass checkout urls.

            // As a fallback to allow the User to buy, we'll hit the Square Checkout API from the frontend
            // or return the Variation ID so the frontend can route to a custom checkout page. 

            return {
                id: item.id,
                title: itemData.name || "Untitled",
                description: itemData.description || "",
                price: variationData?.price_money?.amount
                    ? (variationData.price_money.amount / 100).toFixed(2)
                    : "0.00",
                currency: variationData?.price_money?.currency || "GBP",
                image: imageUrl,
                category: itemData.category_id || null,
                variationId: variation?.id || null,
                // We provide the Variation ID so the frontend or a separate function can init a checkout
            };
        });

        // 6. Return JSON
        return new Response(JSON.stringify(products), {
            headers: {
                "Content-Type": "application/json",
                ...corsHeaders,
                "Cache-Control": "public, max-age=300" // Cache for 5 minutes
            }
        });

    } catch (error) {
        console.error("Get Products Error:", error);
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { "Content-Type": "application/json", ...corsHeaders }
        });
    }
};
