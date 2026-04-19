/**
 * Shared helper to verify Supabase JWT tokens for serverless functions
 * Calls the Supabase Auth REST API to validate the token.
 * 
 * @param {object} headers - The request headers
 * @returns {Promise<object>} - Returns { user, error }
 */
export async function verifyAuth(headers) {
    // Headers can be a Headers object or a plain object
    const getHeader = (name) => {
        if (typeof headers.get === 'function') return headers.get(name);
        return headers[name.toLowerCase()] || headers[name];
    };

    const authHeader = getHeader('authorization');

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return { user: null, error: 'Missing or invalid Authorization header' };
    }

    const token = authHeader.split(' ')[1];
    const supabaseUrl = process.env.SUPABASE_URL || 'https://ntboxjnkynqykujtckwi.supabase.co';
    const supabaseKey = process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im50Ym94am5reW5xeWt1anRja3dpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg1ODEwNzAsImV4cCI6MjA4NDE1NzA3MH0.K1_uuB1en4bZwcwYnFpTP7WhqLEzHc7HilJ9skqLHtE';

    try {
        // Use native fetch to call the Supabase /auth/v1/user endpoint
        const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
            headers: {
                'Authorization': `Bearer ${token}`,
                'apikey': supabaseKey
            }
        });

        if (!response.ok) {
            return { user: null, error: 'Invalid token' };
        }

        const user = await response.json();
        return { user, error: null };
    } catch (err) {
        return { user: null, error: 'Token verification failed' };
    }
}

/**
 * Ensures strict CORS for production but allows localhost for dev
 */
export function getStrictCorsHeaders(reqHeaders) {
    const getHeader = (name) => {
        if (typeof reqHeaders.get === 'function') return reqHeaders.get(name);
        return reqHeaders[name.toLowerCase()] || reqHeaders[name];
    };

    const origin = getHeader('origin') || '';

    // Allowed origins including preview deployments and local dev
    const allowedOrigins = [
        'http://localhost:8888',
        'http://localhost:3000',
        'http://127.0.0.1:8888',
        'https://unit3.co',
        'https://www.unit3.co',
        'https://deploy-backend-v2.unit3.co'
    ];

    let allowOrigin = allowedOrigins.includes(origin) ? origin : 'https://unit3.co';

    return {
        "Access-Control-Allow-Origin": allowOrigin,
        "Access-Control-Allow-Methods": "POST, OPTIONS, GET",
        "Access-Control-Allow-Headers": "Content-Type, Authorization"
    };
}

// Basic in-memory rate limiting map (resets per lambda instance cold start, but provides burst protection)
const rateLimitMap = new Map();

/**
 * Checks if the IP has exceeded the rate limit
 * @param {string} ip - The client IP address
 * @param {number} limit - Max requests per window
 * @param {number} windowMs - Window size in milliseconds
 * @returns {boolean} - true if allowed, false if rate limited
 */
export function checkRateLimit(ip, limit = 60, windowMs = 60000) {
    if (!ip) return true; // Fallback if IP cannot be determined

    const now = Date.now();
    const record = rateLimitMap.get(ip) || { count: 0, startTime: now };

    if (now - record.startTime > windowMs) {
        // Reset window
        record.count = 1;
        record.startTime = now;
    } else {
        record.count++;
    }

    rateLimitMap.set(ip, record);

    return record.count <= limit;
}


