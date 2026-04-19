import { getSquareHeaders, getServiceClient } from '../_shared/auth.ts'

const SQUARE_CATEGORIES = [
    'HEO2NFILBCQLQ4DZIVYGG3QD', // Online Menu
    'GZ3HJOOK735QWNVGDZANHUYJ', // Bookings
];

Deno.serve(async (req) => {
    // This endpoint receives Square webhooks — no JWT auth, uses webhook signature instead
    if (req.method !== 'POST') {
        return new Response('Method Not Allowed', { status: 405 });
    }

    try {
        const body = await req.text();
        const payload = JSON.parse(body);

        // Validate webhook signature (Square sends it in the header)
        // TODO: Implement signature validation using SQUARE_WEBHOOK_SIGNATURE_KEY
        // For now, check the event type as a basic guard
        if (payload.type !== 'catalog.version.updated') {
            return new Response(JSON.stringify({ received: true, skipped: true }), {
                status: 200,
                headers: { 'Content-Type': 'application/json' },
            });
        }

        console.log('Catalog update webhook received, syncing...');

        const squareHeaders = getSquareHeaders();
        const supabase = getServiceClient();

        // Fetch catalog items for each category
        const allItems: any[] = [];

        for (const categoryId of SQUARE_CATEGORIES) {
            const response = await fetch('https://connect.squareup.com/v2/catalog/search', {
                method: 'POST',
                headers: squareHeaders,
                body: JSON.stringify({
                    object_types: ['ITEM'],
                    query: {
                        exact_query: {
                            attribute_name: 'category_id',
                            attribute_value: categoryId,
                        },
                    },
                }),
            });

            if (response.ok) {
                const data = await response.json();
                if (data.objects) {
                    allItems.push(...data.objects);
                }
            } else {
                console.error(`Failed to fetch category ${categoryId}: ${response.statusText}`);
            }
        }

        // Batch-retrieve images
        const imageIds = new Set<string>();
        for (const item of allItems) {
            if (item.item_data?.image_ids?.length) {
                item.item_data.image_ids.forEach((id: string) => imageIds.add(id));
            }
        }

        const imageMap: Record<string, string> = {};
        if (imageIds.size > 0) {
            const imageRes = await fetch('https://connect.squareup.com/v2/catalog/batch-retrieve', {
                method: 'POST',
                headers: squareHeaders,
                body: JSON.stringify({
                    object_ids: Array.from(imageIds).slice(0, 100),
                }),
            });

            if (imageRes.ok) {
                const imageData = await imageRes.json();
                for (const img of (imageData.objects || [])) {
                    if (img.type === 'IMAGE' && img.image_data?.url) {
                        imageMap[img.id] = img.image_data.url;
                    }
                }
            }
        }

        // Transform and upsert products
        const products = allItems.map(item => {
            const itemData = item.item_data;
            const variation = itemData.variations?.[0];
            const variationData = variation?.item_variation_data;
            const imageId = itemData.image_ids?.[0];

            return {
                square_catalog_id: item.id,
                name: itemData.name || 'Untitled',
                description: itemData.description || '',
                price_cents: variationData?.price_money?.amount || 0,
                currency: variationData?.price_money?.currency || 'GBP',
                image_url: imageId ? (imageMap[imageId] || null) : null,
                category: itemData.category_id || null,
                category_id: itemData.category_id || null,
                variation_id: variation?.id || null,
                is_active: true,
                synced_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
            };
        });

        if (products.length > 0) {
            // Upsert all products
            const { error: upsertError } = await supabase
                .from('products')
                .upsert(products, { onConflict: 'square_catalog_id' });

            if (upsertError) {
                console.error('Upsert error:', upsertError);
                return new Response(JSON.stringify({ error: 'Sync failed' }), {
                    status: 500,
                    headers: { 'Content-Type': 'application/json' },
                });
            }

            // Soft-delete products that are no longer in Square catalog
            const activeCatalogIds = products.map(p => p.square_catalog_id);
            await supabase
                .from('products')
                .update({ is_active: false, updated_at: new Date().toISOString() })
                .not('square_catalog_id', 'in', `(${activeCatalogIds.join(',')})`);

            console.log(`Synced ${products.length} products`);
        }

        return new Response(JSON.stringify({ success: true, synced: products.length }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
        });

    } catch (err) {
        console.error('Sync Catalog Error:', err);
        return new Response(JSON.stringify({ error: 'Sync failed' }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
        });
    }
});
