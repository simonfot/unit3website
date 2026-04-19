const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'data.js');
let data = fs.readFileSync(filePath, 'utf8');

// Clean directoryData contact fields
data = data.replace(/contact\s*:\s*(["']).*?\1/g, 'contact: ""');

// Clean mockDatabase <br>Contact... fields
data = data.replace(/<br>\s*Contact:.*?(<br>)/gi, '$1');
data = data.replace(/<br>\s*Contact:[^'"]*(['"])/gi, '$1');

fs.writeFileSync(filePath, data);
console.log('Sanitized data.js');
