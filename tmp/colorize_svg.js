const fs = require('fs');
const path = 'd:/zeste-frontend/zeste-frontend/eat-now/src/assets/Images/hostel-illustration.svg';
let content = fs.readFileSync(path, 'utf8');

// 1. First reset any previous partial attempts properly
content = content.replace(/#1A365D/gi, '#FF725E'); // Back to original coral if changed
content = content.replace(/#12B393/gi, '#FF725E'); // Back to original coral if changed

// 2. Replace the main Coral (#FF725E) with Brand Navy (#1A365D)
// And use Brand Teal (#12B393) for every 3rd and 7th occurrence to add variation
let count = 0;
content = content.replace(/#FF725E/gi, () => {
    count++;
    if (count % 3 === 0 || count % 7 === 0) {
        return '#12B393'; // Secondary Teal
    }
    return '#1A365D'; // Primary Navy
});

fs.writeFileSync(path, content);
console.log('SVG Colorized with Brand Navy and Teal!');
