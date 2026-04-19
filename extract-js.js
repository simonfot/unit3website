const fs = require('fs');

const htmlPath = '/Users/simonleventis/Desktop/Connects/connects directory/CONNECTS V10/connects-directory-v10.html';
const scriptPath = '/Users/simonleventis/Desktop/UNIT3/Website/deploy-backend-v2/script.js';

let htmlContent = fs.readFileSync(htmlPath, 'utf8');

// Use regex to extract everything inside the <script> block, but ignore the `const directoryData` array
// since we already moved it to data.js
const regex = /<script>([\s\S]*?)<\/script>/;
const match = htmlContent.match(regex);

if (match && match[1]) {
    let jsContent = match[1];

    // Remove the hardcoded array because data.js provides it globally now
    jsContent = jsContent.replace(/const directoryData = \[[\s\S]*?\];/g, '');

    // The standalone script initialized on DOMContentLoaded. We need to integrate this
    // into the existing script.js initialization sequence.
    let scriptFile = fs.readFileSync(scriptPath, 'utf8');
    
    // Check if we already injected this to prevent duplicates
    if (!scriptFile.includes('/* ============================================\n   CONNECTS V10 LOGIC\n   ============================================ */')) {
        scriptFile += '\n\n/* ============================================\n   CONNECTS V10 LOGIC\n   ============================================ */\n';
        
        // Remove the DOMContentLoaded wrapper since we will call initConnects() manually
        jsContent = jsContent.replace(/document\.addEventListener\('DOMContentLoaded', \(\) => \{/g, 'function initConnects() {');
        jsContent = jsContent.replace(/\}\);\s*$/g, '}'); // Close the function instead of the event listener
        
        scriptFile += jsContent;
        fs.writeFileSync(scriptPath, scriptFile);
        console.log("Successfully appended V10 JavaScript to script.js");
    } else {
        console.log("V10 JS seems to already exist in script.js");
    }
} else {
    console.error("Could not find <script> block in the HTML file.");
}
