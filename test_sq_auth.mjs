import { createClient } from '@supabase/supabase-js';
import fetch from 'node-fetch';

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);

async function test() {
  const rand = Math.floor(Math.random() * 100000);
  const email = `testuser${rand}@example.com`;
  
  const { data: authData, error: authErr } = await supabase.auth.signUp({
    email,
    password: 'Password123!',
    options: { data: { full_name: 'Test Setup' } }
  });
  
  if (authErr) {
     console.error("SignUp error:", authErr);
     return;
  }
  
  console.log("Got user token...");
  const token = authData.session.access_token;
  
  const res = await fetch("https://ntboxjnkynqykujtckwi.supabase.co/functions/v1/square-customer", {
    method: 'POST',
    headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
        'Origin': 'https://deploy-backend-v2.vercel.app'
    },
    body: JSON.stringify({
      email: email,
      firstName: 'Test',
      lastName: 'Setup'
    })
  });
  
  console.log("Status:", res.status);
  console.log("Response:", await res.text());
}

test();
