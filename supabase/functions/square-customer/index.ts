import {
    getAuthenticatedUser, getSquareHeaders, getServiceClient,
    getCorsHeaders, corsResponse, jsonResponse, errorResponse
} from '../_shared/auth.ts'

Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return corsResponse(req);
    if (req.method !== 'POST') return errorResponse('Method Not Allowed', 405, req);

    // Authenticate
    const { user, error } = await getAuthenticatedUser(req);
    if (error || !user) return errorResponse('Unauthorized', 401, req);

    try {
        const { firstName, lastName } = await req.json();

        // Fix #10: Only allow customer creation for the authenticated user's own email
        const email = user.email;
        if (!email) return errorResponse('No email associated with your account', 400, req);

        const squareHeaders = getSquareHeaders();

        // Search for existing customer
        const searchRes = await fetch('https://connect.squareup.com/v2/customers/search', {
            method: 'POST',
            headers: squareHeaders,
            body: JSON.stringify({
                query: { filter: { email_address: { exact: email } } }
            }),
        });

        if (!searchRes.ok) {
            console.error('Square Search Error:', await searchRes.text());
            return errorResponse('Failed to search for customer', 502, req);
        }

        const searchData = await searchRes.json();
        let customer;
        let status;

        if (searchData.customers && searchData.customers.length > 0) {
            customer = searchData.customers[0];
            status = 'found';
        } else {
            // Create new customer
            const createRes = await fetch('https://connect.squareup.com/v2/customers', {
                method: 'POST',
                headers: squareHeaders,
                body: JSON.stringify({
                    given_name: firstName || '',
                    family_name: lastName || '',
                    email_address: email,
                    reference_id: 'UNIT3_WEB_USER',
                }),
            });

            if (!createRes.ok) {
                console.error('Square Create Error:', await createRes.text());
                return errorResponse('Failed to create customer', 502, req);
            }

            const createData = await createRes.json();
            customer = createData.customer;
            status = 'created';
        }

        // Upsert square_customer_id into profiles table
        if (customer?.id) {
            const supabase = getServiceClient();
            await supabase
                .from('profiles')
                .upsert(
                    { id: user.id, square_customer_id: customer.id },
                    { onConflict: 'id' }
                );
        }

        return jsonResponse({ status, customer }, 200, req);

    } catch (err) {
        console.error('Square Customer Error:', err);
        return errorResponse('An internal error occurred', 500, req);
    }
});
