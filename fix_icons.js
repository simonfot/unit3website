const fs = require('fs');

const path = '/Users/simonleventis/Desktop/UNIT3/Website/fully-interactive-v1/connects.html';
let content = fs.readFileSync(path, 'utf8');

// Distinct brutalist SVG icons tailored to the exact category strings found in directoryPublic / directoryData
const svgs = {
    "Fashion & Art Design": '<svg viewBox="0 0 24 24" fill="currentColor" width="100%" height="100%"><path d="M21 3H3v18h18V3zM12 19L5 12l7-7 7 7-7 7z"/></svg>',
    "Food & Drink": '<svg viewBox="0 0 24 24" fill="currentColor" width="100%" height="100%"><rect x="4" y="4" width="16" height="16"/></svg>',
    "Photography & Video": '<svg viewBox="0 0 24 24" fill="currentColor" width="100%" height="100%"><circle cx="12" cy="12" r="3.2"/><path d="M9 2L7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9zm3 15c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z"/></svg>',
    "Sustainability & Tech": '<svg viewBox="0 0 24 24" fill="currentColor" width="100%" height="100%"><path d="M17.5 12c0 3.03-2.47 5.5-5.5 5.5S6.5 15.03 6.5 12 8.97 6.5 12 6.5c1.18 0 2.29.38 3.19 1.01l1.49-1.54C15.35 4.7 13.76 4 12 4 7.58 4 4 7.58 4 12s3.58 8 8 8 8-3.58 8-8h-2.5zM12 8l-4 4h3v4h2v-4h3l-4-4z"/></svg>',
    "Ceramics & Craft": '<svg viewBox="0 0 24 24" fill="currentColor" width="100%" height="100%"><path d="M12 2L2 22h20L12 2z"/></svg>',
    "Print & Design": '<svg viewBox="0 0 24 24" fill="currentColor" width="100%" height="100%"><path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z"/></svg>',
    "Architecture & Space": '<svg viewBox="0 0 24 24" fill="currentColor" width="100%" height="100%"><path d="M12 3L2 12h3v8h6v-6h2v6h6v-8h3L12 3z"/></svg>',
    "Music & Audio": '<svg viewBox="0 0 24 24" fill="currentColor" width="100%" height="100%"><path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/></svg>',
    "Other": '<svg viewBox="0 0 24 24" fill="currentColor" width="100%" height="100%"><path d="M12 2L15 9L22 12L15 15L12 22L9 15L2 12L9 9L12 2Z"/></svg>'
};

const defaultSvg = svgs["Other"];

// We match the specific variable name and what comes immediately after the array end.
const matcher = /const directoryData = \[([\s\S]*?)\];\s*function normaliseItem\(item\)/;

let newContent = content.replace(matcher, (match, arrayContent) => {
    let items = arrayContent.split(/(?<=}),\s*(?=\{)/);

    let processedItems = items.map(item => {
        let categoryMatch = item.match(/category:\s*"([^"]+)"/);
        let category = categoryMatch ? categoryMatch[1] : "Other";
        const svgPath = svgs[category] || defaultSvg;

        return item.replace(/icon:\s*`[^`]*`/, "icon: `" + svgPath + "`");
    });

    return "const directoryData = [" + processedItems.join(',\n                ') + "];\n\n            function normaliseItem(item)";
});

fs.writeFileSync(path, newContent);
console.log('Categories in directoryData successfully remapped to unique specific SVGs.');
