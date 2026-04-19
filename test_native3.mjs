const supabaseUrl = 'https://ntboxjnkynqykujtckwi.supabase.co';
const anonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im50Ym94am5reW5xeWt1anRja3dpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg1ODEwNzAsImV4cCI6MjA4NDE1NzA3MH0.K1_uuB1en4bZwcwYnFpTP7WhqLEzHc7HilJ9skqLHtE';

async function run() {
  // 1. Log in instead of signing up
  const signInRes = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      'apikey': anonKey,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ email: 'simonleventis@gmail.com', password: 'password123' })
  });
  
  const authData = await signInRes.json();
  if (authData.error) {
    console.error("SignIn Error:", authData);
    return;
  }

  const token = authData.access_token;
  console.log("Logged in! Token acquired");

  // 2. Square Customer Edge Function invocation
  console.log("Invoking edge function...");
  const funcRes = await fetch(`${supabaseUrl}/functions/v1/square-customer`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
      'Origin': 'https://deploy-backend-v2.vercel.app'
    },
    body: JSON.stringify({ email: 'simonleventis@gmail.com', firstName: 'Simon', lastName: 'Leventis' })
  });

  console.log("Status:", funcRes.status);
  console.log("Response:", await funcRes.text());
}

run();
