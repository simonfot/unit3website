/**
 * One-time script to backfill the Supabase products table from the Square catalog.
 *
 * Usage:
 *   SQUARE_ACCESS_TOKEN=<token> SUPABASE_URL=<url> SUPABASE_SERVICE_KEY=<key> node scripts/backfill-products.js
 *
 * DO NOT commit this script with credentials. Pass them as env vars.
 */

const SQUARE_CATEGORIES = [
    'HEO2NFILBCQLQ4DZIVYGG3QD', // Online Menu
    'GZ3HJOOK735QWNVGDZANHUYJ', // Bookings
];

async function main() {
    const SQUARE_TOKEN = process.env.SQUARE_ACCESS_TOKEN;
    const SUPABASE_URL = process.env.SUPABASE_URL;
    const SUPABASE_KEY = process.env.SUPABASE_SERVICE_KEY;

    if (!SQUARE_TOKEN || !SUPABASE_URL || !SUPABASE_KEY) {
        console.error('Required env vars: SQUARE_ACCESS_TOKEN, SUPABASE_URL, SUPABASE_SERVICE_KEY');
        process.exit(1);
    }

    const squareHeaders = {
        'Authorization': `Bearer ${SQUARE_TOKEN}`,
        'Content-Type': 'application/json',
        'Square-Version': '2024-01-18',
    };

    console.log('Fetching catalog from Square...');

    // Fetch items from each category
    const allItems = [];

    for (const categoryId of SQUARE_CATEGORIES) {
        const res = await fetch('https://connect.squareup.com/v2/catalog/search', {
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

        if (!res.ok) {
            console.error(`Failed to fetch category ${categoryId}: ${res.statusText}`);
            continue;
        }

        const data = await res.json();
        if (data.objects) {
            allItems.push(...data.objects);
            console.log(`  Category ${categoryId}: ${data.objects.length} items`);
        }
    }

    console.log(`Total items found: ${allItems.length}`);

    // Batch-retrieve images
    const imageIds = new Set();
    for (const item of allItems) {
        if (item.item_data?.image_ids?.length) {
            item.item_data.image_ids.forEach(id => imageIds.add(id));
        }
    }

    const imageMap = {};
    if (imageIds.size > 0) {
        console.log(`Fetching ${imageIds.size} images...`);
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
            console.log(`  Resolved ${Object.keys(imageMap).length} image URLs`);
        }
    }

    // Transform to products table schema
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

    // Upsert into Supabase
    console.log(`Upserting ${products.length} products into Supabase...`);

    const upsertRes = await fetch(`${SUPABASE_URL}/rest/v1/products`, {
        method: 'POST',
        headers: {
            'apikey': SUPABASE_KEY,
            'Authorization': `Bearer ${SUPABASE_KEY}`,
            'Content-Type': 'application/json',
            'Prefer': 'resolution=merge-duplicates',
        },
        body: JSON.stringify(products),
    });

    if (!upsertRes.ok) {
        const errText = await upsertRes.text();
        console.error('Upsert failed:', errText);
        process.exit(1);
    }

    console.log('Done! Products synced successfully.');
    console.log('\nVerify by running in Supabase SQL Editor:');
    console.log("  SELECT count(*), is_active FROM products GROUP BY is_active;");
}

main().catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
});
