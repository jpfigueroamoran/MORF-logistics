const fs = require('fs');
let c = fs.readFileSync('src/app/actions/operations.ts', 'utf8');
c = c.replace(/role === 'monitor'/g, "role === 'administrativo'");
fs.writeFileSync('src/app/actions/operations.ts', c);
