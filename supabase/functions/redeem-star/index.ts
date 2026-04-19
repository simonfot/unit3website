import {
    getAuthenticatedUser, getSquareHeaders, validateCustomerOwnership, getServiceClient,
    corsResponse, jsonResponse, errorResponse
} from '../_shared/auth.ts'

const VALID_STARS = ['star1', 'star2'] as const;
const STAR_POINTS: Record<string, number> = { star1: 10, star2: 5 };

Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return corsResponse(req);
    if (req.method !== 'POST') return errorResponse('Method Not Allowed', 405, req);

    // Authenticate
    const { user, error } = await getAuthenticatedUser(req);
    if (error || !user) return errorResponse('Unauthorized', 401, req);

    try {
        const { customerId, starId } = await req.json();
        if (!customerId || !starId) {
            return errorResponse('Customer ID and Star ID are required', 400, req);
        }

        // Validate starId
        if (!VALID_STARS.includes(starId)) {
            return errorResponse('Invalid star ID', 400, req);
        }

        // Ownership check
        const isOwner = await validateCustomerOwnership(user.id, customerId);
        if (!isOwner) return errorResponse('Forbidden: customer ID does not belong to you', 403, req);

        // Server-side check: has this star already been claimed?
        const supabase = getServiceClient();
        const claimColumn = `star_${starId}_claimed`;

        const { data: profile, error: profileError } = await supabase
            .from('profiles')
            .select(`${claimColumn}, square_customer_id`)
            .eq('id', user.id)
            .single();

        if (profileError || !profile) {
            return errorResponse('Profile not found', 404, req);
        }

        if (profile[claimColumn]) {
            return errorResponse('Star already claimed', 400, req);
        }

        // Find loyalty account
        const squareHeaders = getSquareHeaders();

        const searchRes = await fetch('https://connect.squareup.com/v2/loyalty/accounts/search', {
            method: 'POST',
            headers: squareHeaders,
            body: JSON.stringify({ query: { customer_ids: [customerId] } }),
        });

        if (!searchRes.ok) {
            console.error('Square search error:', await searchRes.text());
            return errorResponse('Failed to look up loyalty account', 502, req);
        }

        const searchData = await searchRes.json();
        if (!searchData.loyalty_accounts?.length) {
            return errorResponse('No loyalty account found for this user', 404, req);
        }

        const accountId = searchData.loyalty_accounts[0].id;
        const pointsToAward = STAR_POINTS[starId] || 5;

        // Award points (idempotency key prevents double-awarding)
        const adjustRes = await fetch(
            `https://connect.squareup.com/v2/loyalty/accounts/${accountId}/adjust`,
            {
                method: 'POST',
                headers: squareHeaders,
                body: JSON.stringify({
                    idempotency_key: `claim-${customerId}-${starId}`,
                    adjust_points: {
                        points: pointsToAward,
                        reason: `Completed Mini-Game: ${starId}`,
                    },
                }),
            }
        );

        if (!adjustRes.ok) {
            console.error('Square adjust error:', await adjustRes.text());
            return errorResponse('Failed to award points', 502, req);
        }

        // Mark star as claimed in profiles table
        await supabase
            .from('profiles')
            .update({ [claimColumn]: true })
            .eq('id', user.id);

        const adjustData = await adjustRes.json();

        return jsonResponse({
            success: true,
            message: `Awarded ${pointsToAward} UNITS!`,
            new_balance: adjustData.event?.accumulate_points?.loyalty_program?.balance,
        }, 200, req);

    } catch (err) {
        console.error('Star Redemption Error:', err);
        return errorResponse('An internal error occurred', 500, req);
    }
});
