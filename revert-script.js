const fs = require('fs');
let content = fs.readFileSync('script.js', 'utf8');
content = content.replace(/\/api\//g, '/.netlify/functions/');
fs.writeFileSync('script.js', content);
console.log("Reverted script.js to Netlify endpoints");
