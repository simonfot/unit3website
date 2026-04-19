const fs = require('fs');
const path = require('path');

const dir = './api';
const files = fs.readdirSync(dir).filter(f => f.endsWith('.js'));

files.forEach(file => {
    const fullPath = path.join(dir, file);
    let content = fs.readFileSync(fullPath, 'utf8');

    // Convert signature
    content = content.replace(/export default async \(req, context\) => \{/g, 'export default async function handler(req, res) {\n    // Ensure CORS for Vercel\n    res.setHeader("Access-Control-Allow-Origin", "*");\n    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");\n    res.setHeader("Access-Control-Allow-Headers", "Content-Type");\n');

    // Convert OPTIONS preflight Response
    content = content.replace(/if \(req.method === "OPTIONS"\) \{\s*return new Response\("OK", \{\s*headers: \{[^}]+\}\s*\}\);\s*\}/g, 'if (req.method === "OPTIONS") {\n        return res.status(200).end();\n    }');

    // Convert body parsing
    content = content.replace(/const body = await req\.json\(\);/g, 'const body = req.body;');

    // Convert return new Response(JSON.stringify(...), { status: X, headers: ... })
    content = content.replace(/return new Response\(JSON\.stringify\((.*?)\), \{\s*status:\s*(\d+),\s*headers:\s*\{[^}]+\}\s*\}\);/gs, 'return res.status($2).json($1);');

    // Convert return new Response(JSON.stringify(...), { headers: ... }) (assuming 200)
    content = content.replace(/return new Response\(JSON\.stringify\((.*?)\), \{\s*headers:\s*\{[^}]+\}\s*\}\);/gs, 'return res.status(200).json($1);');

    fs.writeFileSync(fullPath, content);
    console.log(`Converted ${file}`);
});
