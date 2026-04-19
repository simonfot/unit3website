import {
    getAuthenticatedUser, getSquareHeaders, validateCustomerOwnership, getServiceClient,
    corsResponse, jsonResponse, errorResponse
} from '../_shared/auth.ts'

Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return corsResponse(req);
    if (req.method !== 'POST') return errorResponse('Method Not Allowed', 405, req);

    // Authenticate
    const { user, error } = await getAuthenticatedUser(req);
    if (error || !user) return errorResponse('Unauthorized', 401, req);

    try {
        const { customerId, variationId } = await req.json();
        if (!customerId || !variationId) {
            return errorResponse('customerId and variationId are required', 400, req);
        }

        // Ownership check
        const isOwner = await validateCustomerOwnership(user.id, customerId);
        if (!isOwner) return errorResponse('Forbidden: customer ID does not belong to you', 403, req);

        // Get product price from our products table (not a runtime Square API call)
        const supabase = getServiceClient();
        const { data: product, error: productError } = await supabase
            .from('products')
            .select('price_cents, name')
            .eq('variation_id', variationId)
            .eq('is_active', true)
            .single();

        if (productError || !product) {
            return errorResponse('Product not found', 404, req);
        }

        if (!product.price_cents || product.price_cents <= 0) {
            return errorResponse('Product has no valid price', 400, req);
        }

        // Calculate points cost: 10 UNITS per £1 (price_cents / 10)
        const cost = Math.floor(product.price_cents / 10);
        if (cost <= 0) return errorResponse('Item has no valid points cost', 400, req);

        const squareHeaders = getSquareHeaders();

        // Find the customer's loyalty account
        const searchRes = await fetch('https://connect.squareup.com/v2/loyalty/accounts/search', {
            method: 'POST',
            headers: squareHeaders,
            body: JSON.stringify({ query: { customer_ids: [customerId] } }),
        });

        if (!searchRes.ok) {
            console.error('Square Loyalty Search Error:', await searchRes.text());
            return errorResponse('Failed to look up loyalty account', 502, req);
        }

        const searchData = await searchRes.json();
        if (!searchData.loyalty_accounts?.length) {
            return errorResponse('No loyalty account found for this customer', 400, req);
        }

        const loyaltyAccount = searchData.loyalty_accounts[0];
        const currentBalance = loyaltyAccount.balance || 0;

        if (currentBalance < cost) {
            return jsonResponse({
                error: 'Insufficient UNITS balance',
                balance: currentBalance,
                required: cost,
            }, 400, req);
        }

        // Deduct points
        const idempotencyKey = `redeem-${customerId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

        const adjustRes = await fetch(
            `https://connect.squareup.com/v2/loyalty/accounts/${loyaltyAccount.id}/adjust`,
            {
                method: 'POST',
                headers: squareHeaders,
                body: JSON.stringify({
                    idempotency_key: idempotencyKey,
                    adjust_points: {
                        points: -cost,
                        reason: `Redeemed ${cost} UNITS for: ${product.name}`,
                    },
                }),
            }
        );

        if (!adjustRes.ok) {
            console.error('Square Loyalty Adjust Error:', await adjustRes.text());
            return errorResponse('Failed to redeem points', 502, req);
        }

        const adjustData = await adjustRes.json();
        const newBalance = adjustData.event?.loyalty_account?.balance ?? (currentBalance - cost);

        return jsonResponse({
            success: true,
            message: `Successfully redeemed ${cost} UNITS for ${product.name}`,
            previousBalance: currentBalance,
            newBalance,
            pointsDeducted: cost,
        }, 200, req);

    } catch (err) {
        console.error('Redeem Points Error:', err);
        return errorResponse('An internal error occurred', 500, req);
    }
});
