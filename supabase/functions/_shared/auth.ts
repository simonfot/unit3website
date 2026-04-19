import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const ALLOWED_ORIGINS = [
    'http://localhost:8888',
    'http://localhost:3000',
    'http://127.0.0.1:8888',
    'https://unit3.co',
    'https://www.unit3.co',
];

export function getCorsHeaders(req: Request): Record<string, string> {
    return {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, PUT, DELETE',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    };
}

export function corsResponse(req: Request): Response {
    return new Response(null, { status: 200, headers: getCorsHeaders(req) });
}

export function jsonResponse(data: unknown, status: number, req: Request): Response {
    return new Response(JSON.stringify(data), {
        status,
        headers: { ...getCorsHeaders(req), 'Content-Type': 'application/json' },
    });
}

export function errorResponse(message: string, status: number, req: Request): Response {
    return jsonResponse({ error: message }, status, req);
}

export async function getAuthenticatedUser(req: Request) {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return { user: null, error: 'Missing or invalid Authorization header' };
    }

    const supabaseClient = createClient(
        Deno.env.get('SUPABASE_URL') ?? '',
        Deno.env.get('SUPABASE_ANON_KEY') ?? '',
        { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error } = await supabaseClient.auth.getUser();
    if (error || !user) {
        return { user: null, error: error?.message || 'Invalid token' };
    }
    return { user, error: null };
}

export function getSquareHeaders(): Record<string, string> {
    const token = Deno.env.get('SQUARE_ACCESS_TOKEN');
    if (!token) throw new Error('SQUARE_ACCESS_TOKEN not configured');

    return {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
        'Square-Version': '2024-01-18',
    };
}

export function getServiceClient() {
    return createClient(
        Deno.env.get('SUPABASE_URL') ?? '',
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );
}

/**
 * Validates that the customerId belongs to the authenticated user.
 * Prevents users from manipulating each other's loyalty balances.
 */
export async function validateCustomerOwnership(
    userId: string,
    customerId: string
): Promise<boolean> {
    const supabase = getServiceClient();

    const { data, error } = await supabase
        .from('profiles')
        .select('square_customer_id')
        .eq('id', userId)
        .single();

    if (error || !data) return false;
    return data.square_customer_id === customerId;
}
