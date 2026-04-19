const fs = require('fs');

let content = fs.readFileSync('script.js', 'utf8');

// The rewrite tool injected a bad copy at the top of the file. Remove it.
content = content.replace(/\/\* ============================================\n   MARKETPLACE INTEGRATION\n   ============================================ \*\/\s+async function loadSquareProducts\(\) \{[\s\S]*?\}\n\n/g, '');

// Now do the actual blind replace across the whole file.
content = content.replace(/\/\.netlify\/functions\//g, '/api/');

fs.writeFileSync('script.js', content);
console.log("Replaced all Netlify references with API references in script.js");
