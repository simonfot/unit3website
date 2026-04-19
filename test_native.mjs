const supabaseUrl = 'https://ntboxjnkynqykujtckwi.supabase.co';
const anonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im50Ym94am5reW5xeWt1anRja3dpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg1ODEwNzAsImV4cCI6MjA4NDE1NzA3MH0.K1_uuB1en4bZwcwYnFpTP7WhqLEzHc7HilJ9skqLHtE';

async function run() {
  const rand = Math.floor(Math.random() * 100000);
  const email = `testuser${rand}@example.com`;

  // 1. Sign up REST Call
  const signUpRes = await fetch(`${supabaseUrl}/auth/v1/signup`, {
    method: 'POST',
    headers: {
      'apikey': anonKey,
      'Authorization': `Bearer ${anonKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ email, password: 'Password123!', data: { full_name: 'Test Native' } })
  });

  const authData = await signUpRes.json();
  if (authData.error) {
    console.error("SignUp Error:", authData);
    return;
  }
  
  const token = authData.access_token;
  if (!token) {
    console.error("No token:", authData);
    return;
  }
  console.log("Got token ✅");

  // 2. Square Customer Edge Function invocation
  console.log("Invoking edge function...");
  const funcRes = await fetch(`${supabaseUrl}/functions/v1/square-customer`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
      'Origin': 'https://deploy-backend-v2.vercel.app'
    },
    body: JSON.stringify({ email, firstName: 'Test', lastName: 'Native' })
  });

  console.log("Status:", funcRes.status);
  console.log("Response:", await funcRes.text());
}

run();
