const fs = require('fs');

const htmlPath = '/Users/simonleventis/Desktop/Connects/connects directory/CONNECTS V10/connects-directory-v10.html';
const stylePath = '/Users/simonleventis/Desktop/UNIT3/Website/deploy-backend-v2/style.css';

let htmlContent = fs.readFileSync(htmlPath, 'utf8');

// Use regex to extract the contents of the <style> tag
const regex = /<style>([\s\S]*?)<\/style>/;
const match = htmlContent.match(regex);

if (match && match[1]) {
    let cssContent = match[1];

    // Remove the :root variables from V10 so we don't overwrite UNIT3 variables
    cssContent = cssContent.replace(/:root\s*\{[\s\S]*?\}/, '');

    // Map V10 variables to UNIT3 variables for dark mode seamless integration
    cssContent = cssContent.replace(/var\(--color-bg\)/g, 'var(--bg-color)');
    cssContent = cssContent.replace(/var\(--color-surface\)/g, 'var(--bg-color)');
    cssContent = cssContent.replace(/var\(--color-primary\)/g, 'var(--text-color)');
    cssContent = cssContent.replace(/var\(--color-text\)/g, '#fafafa');
    cssContent = cssContent.replace(/var\(--color-text-light\)/g, '#888888');
    cssContent = cssContent.replace(/var\(--color-accent\)/g, 'var(--accent-color)');
    cssContent = cssContent.replace(/var\(--color-secondary\)/g, '#222222');
    cssContent = cssContent.replace(/var\(--border-normal\)/g, '1px solid #333');
    cssContent = cssContent.replace(/var\(--border-active\)/g, '1px solid #fafafa');

    // Remove dangerous global overrides to protect the main UNIT3 UI
    cssContent = cssContent.replace(/\*\s*\{[\s\S]*?\}/, '');
    cssContent = cssContent.replace(/body\s*\{[\s\S]*?\}/, '');
    cssContent = cssContent.replace(/body\.modal-open\s*\{[\s\S]*?\}/, '');
    
    // Append a wrapper scope to main container classes if needed
    // But mostly we just append the safely modified CSS
    let styleFile = fs.readFileSync(stylePath, 'utf8');
    
    if (!styleFile.includes('/* --- UNIT3 / Connects Integration Theme --- */')) {
        styleFile += '\n\n/* --- UNIT3 / Connects Integration Theme --- */\n';
        styleFile += cssContent;
        fs.writeFileSync(stylePath, styleFile);
        console.log("Successfully appended mapped V10 CSS to style.css");
    } else {
        console.log("V10 CSS seems to already be in style.css");
    }
} else {
    console.error("Could not find <style> block in the HTML file.");
}
