const fs = require('fs');
let content = fs.readFileSync('/Users/simonleventis/Desktop/UNIT3/Website/fully-interactive-v1/connects.html', 'utf8');

const matcher = /const directoryPublic = \[([\s\S]*?)\];\n    const directoryPrivate =/;
let match = content.match(matcher);
if (match) {
    let items = match[1].split(/(?<=}),\s*(?=\{)/);
    let cats = new Set();
    items.forEach(item => {
        let catMatch = item.match(/category:\s*"([^"]+)"/);
        if (catMatch) cats.add(catMatch[1]);
    });
    console.log(Array.from(cats));
}
