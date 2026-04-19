const fs = require('fs');

const htmlPath = '/Users/simonleventis/Desktop/Connects/connects directory/CONNECTS V10/connects-directory-v10.html';
const dataJsPath = '/Users/simonleventis/Desktop/UNIT3/Website/deploy-backend-v2/data.js';

let htmlContent = fs.readFileSync(htmlPath, 'utf8');

// Use regex to extract the directoryData array
const regex = /const directoryData = (\[[\s\S]*?\]);/;
const match = htmlContent.match(regex);

if (match && match[1]) {
    let dataJsContent = fs.readFileSync(dataJsPath, 'utf8');
    
    // Check if directoryData already exists in data.js
    if (dataJsContent.includes('const directoryData =')) {
        console.log("directoryData already exists in data.js. Overwriting it.");
        dataJsContent = dataJsContent.replace(/const directoryData = \[[\s\S]*?\];/g, `const directoryData = ${match[1]};`);
    } else {
        dataJsContent += `\n/* ============================================
   CONNECTS DIRECTORY DATA (V10)
   ============================================ */\n`;
        dataJsContent += `const directoryData = ${match[1]};\n`;
    }
    
    fs.writeFileSync(dataJsPath, dataJsContent);
    console.log("Successfully extracted directoryData to data.js");
} else {
    console.error("Could not find directoryData in the HTML file.");
}
