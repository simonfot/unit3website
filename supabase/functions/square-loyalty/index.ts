import {
    getAuthenticatedUser, getSquareHeaders, validateCustomerOwnership,
    corsResponse, jsonResponse, errorResponse
} from '../_shared/auth.ts'

Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return corsResponse(req);
    if (req.method !== 'POST') return errorResponse('Method Not Allowed', 405, req);

    // Authenticate
    const { user, error } = await getAuthenticatedUser(req);
    if (error || !user) return errorResponse('Unauthorized', 401, req);

    try {
        const { customerId } = await req.json();
        if (!customerId) return errorResponse('Customer ID is required', 400, req);

        // Ownership check: ensure this customerId belongs to the authenticated user
        const isOwner = await validateCustomerOwnership(user.id, customerId);
        if (!isOwner) return errorResponse('Forbidden: customer ID does not belong to you', 403, req);

        const squareHeaders = getSquareHeaders();

        const response = await fetch('https://connect.squareup.com/v2/loyalty/accounts/search', {
            method: 'POST',
            headers: squareHeaders,
            body: JSON.stringify({
                query: { customer_ids: [customerId] }
            }),
        });

        if (!response.ok) {
            console.error('Square Loyalty API Error:', await response.text());
            return errorResponse('Failed to fetch loyalty balance', 502, req);
        }

        const data = await response.json();
        let balance = 0;
        if (data.loyalty_accounts && data.loyalty_accounts.length > 0) {
            balance = data.loyalty_accounts[0].balance;
        }

        return jsonResponse({ balance }, 200, req);

    } catch (err) {
        console.error('Square Loyalty Error:', err);
        return errorResponse('An internal error occurred', 500, req);
    }
});
