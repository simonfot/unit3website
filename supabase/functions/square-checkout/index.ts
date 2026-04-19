import {
    getAuthenticatedUser, getSquareHeaders,
    corsResponse, jsonResponse, errorResponse
} from '../_shared/auth.ts'

const ALLOWED_REDIRECT_HOSTS = ['unit3.co', 'www.unit3.co', 'unit3.com', 'www.unit3.com'];
const DEFAULT_REDIRECT = 'https://unit3.co';

function validateRedirectUrl(url: string | undefined): string {
    if (!url) return DEFAULT_REDIRECT;
    try {
        const parsed = new URL(url);
        if (parsed.protocol !== 'https:') return DEFAULT_REDIRECT;
        if (!ALLOWED_REDIRECT_HOSTS.includes(parsed.hostname)) return DEFAULT_REDIRECT;
        return url;
    } catch {
        return DEFAULT_REDIRECT;
    }
}

Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return corsResponse(req);
    if (req.method !== 'POST') return errorResponse('Method Not Allowed', 405, req);

    // We allow anonymous/guest checkouts freely.
    // If you explicitly wanted to lock down checkout to ONLY logged-in users, 
    // you would uncomment the user validation below.
    // const { user, error } = await getAuthenticatedUser(req);
    // if (error || !user) return errorResponse('Unauthorized', 401, req);

    try {
        const { lineItems, redirectUrl } = await req.json();
        if (!lineItems || !Array.isArray(lineItems) || lineItems.length === 0) {
            return errorResponse('lineItems array is required', 400, req);
        }

        const locationId = Deno.env.get('SQUARE_LOCATION_ID');
        if (!locationId) return errorResponse('Server configuration error', 500, req);

        const squareHeaders = getSquareHeaders();
        const idempotencyKey = crypto.randomUUID();
        const safeRedirectUrl = validateRedirectUrl(redirectUrl);

        const response = await fetch('https://connect.squareup.com/v2/online-checkout/payment-links', {
            method: 'POST',
            headers: squareHeaders,
            body: JSON.stringify({
                idempotency_key: idempotencyKey,
                order: {
                    location_id: locationId,
                    line_items: lineItems.map((item: any) => ({
                        quantity: String(item.quantity || 1),
                        catalog_object_id: item.catalog_object_id
                    }))
                },
                checkout_options: {
                    redirect_url: safeRedirectUrl,
                    ask_for_shipping_address: true,
                },
            }),
        });

        if (!response.ok) {
            console.error('Square Checkout API Error:', await response.text());
            return errorResponse('Failed to create checkout link', 502, req);
        }

        const data = await response.json();
        return jsonResponse({ url: data.payment_link.url }, 200, req);

    } catch (err) {
        console.error('Create Checkout Error:', err);
        return errorResponse('An internal error occurred', 500, req);
    }
});
