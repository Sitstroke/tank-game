import fs from 'fs';

const c = JSON.parse(fs.readFileSync('node_modules/colyseus.js/package.json', 'utf-8'));
console.log('colyseus.js:', c.version);

const s = JSON.parse(fs.readFileSync('node_modules/colyseus/package.json', 'utf-8'));
console.log('colyseus:', s.version);

const sc = JSON.parse(fs.readFileSync('node_modules/@colyseus/schema/package.json', 'utf-8'));
console.log('@colyseus/schema:', sc.version);
