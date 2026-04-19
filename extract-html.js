const fs = require('fs');

const htmlPath = '/Users/simonleventis/Desktop/Connects/connects directory/CONNECTS V10/connects-directory-v10.html';
const indexPath = '/Users/simonleventis/Desktop/UNIT3/Website/deploy-backend-v2/index.html';

let v10Content = fs.readFileSync(htmlPath, 'utf8');
let indexContent = fs.readFileSync(indexPath, 'utf8');

// Extract everything inside <main class="container"> from V10 (ignoring the large modal block at the bottom for now)
const mainRegex = /<main class="container">([\s\S]*?)<\/main>/;
const match = v10Content.match(mainRegex);

if (match && match[1]) {
    let newConnectsHtml = match[1];
    
    // We also want to bring over the Modal HTML (Project Roadmap Form and Editorial Modal) if any exist
    const modalRegex = /<!-- Project Roadmap Form -->([\s\S]*?)<script>/;
    const modalMatch = v10Content.match(modalRegex);
    if(modalMatch && modalMatch[1]) {
        newConnectsHtml += "\n" + modalMatch[1];
    }
    
    // In index.html, find <div class="drawer-content" id="content-connects">
    // and replace its contents.
    const targetRegex = /(<div class="drawer-content" id="content-connects">)[\s\S]*?(<\/div>\s*<\/div>\s*<!-- Account Drawer -->)/;
    
    if (indexContent.match(targetRegex)) {
        indexContent = indexContent.replace(targetRegex, `$1\n${newConnectsHtml}\n$2`);
        fs.writeFileSync(indexPath, indexContent);
        console.log("Successfully injected Connects HTML into index.html");
    } else {
        console.error("Could not find the injection target in index.html");
    }
} else {
    console.error("Could not find <main> block in the V10 HTML file.");
}
