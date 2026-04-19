const { execSync } = require('child_process');
const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

const question = (query) => new Promise(resolve => rl.question(query, resolve));

function run(cmd, env = {}) {
  console.log(`\n> ${cmd}`);
  try {
    execSync(cmd, { stdio: 'inherit', env: { ...process.env, ...env } });
  } catch (err) {
    console.error(`Command failed: ${cmd}`);
    process.exit(1);
  }
}

async function main() {
  console.log("=== UNIT3 Supabase Migration Setup ===");
  console.log("We need a few credentials to deploy your backend functions securely.");
  
  const squareToken = await question("1. Enter your Square Access Token: ");
  const supabaseAnon = await question("2. Enter your Supabase Anon Key (public): ");
  const supabaseService = await question("3. Enter your Supabase Service Role Key (secret): ");
  
  const projectId = 'ntboxjnkynqykujtckwi';

  console.log("\nLogging into Supabase CLI...");
  console.log("This may open a browser window. Please complete the login.");
  run(`npx --yes supabase login`);
  
  console.log("\nLinking project...");
  run(`npx --yes supabase link --project-ref ${projectId}`);

  console.log("\nPushing database migrations...");
  run(`npx --yes supabase db push`);

  console.log("\nSetting secrets...");
  run(`npx --yes supabase secrets set SQUARE_ACCESS_TOKEN="${squareToken}"`);
  run(`npx --yes supabase secrets set SQUARE_LOCATION_ID="LMTQ83FDS4J0D"`);
  run(`npx --yes supabase secrets set SUPABASE_URL="https://${projectId}.supabase.co"`);
  run(`npx --yes supabase secrets set SUPABASE_ANON_KEY="${supabaseAnon}"`);
  run(`npx --yes supabase secrets set SUPABASE_SERVICE_ROLE_KEY="${supabaseService}"`);

  console.log("\nDeploying Edge Functions...");
  const functions = ['square-customer', 'square-loyalty', 'square-checkout', 'redeem-points', 'redeem-star', 'sync-catalog'];
  for (const fn of functions) {
    run(`npx --yes supabase functions deploy ${fn}`);
  }

  console.log("\nBackfilling products from Square...");
  run(`node scripts/backfill-products.js`, {
    SQUARE_ACCESS_TOKEN: squareToken,
    SUPABASE_URL: `https://${projectId}.supabase.co`,
    SUPABASE_SERVICE_KEY: supabaseService
  });

  console.log("\n✅ Supabase setup complete!");
  console.log("Almost there! To finish:");
  console.log("1. Add the webhook in Square Dashboard (https://developer.squareup.com -> UNIT3 app -> Webhooks)");
  console.log("   URL: https://ntboxjnkynqykujtckwi.supabase.co/functions/v1/sync-catalog");
  console.log("   Event: catalog.version.updated");
  console.log("2. Copy the Signature Key from Square and run: npx --yes supabase secrets set SQUARE_WEBHOOK_SIGNATURE_KEY=\"<the-key>\"");
  console.log("3. Test the Vercel preview site.")
  
  rl.close();
}

main().catch(console.error);
