import fs from 'fs';

const p = JSON.parse(fs.readFileSync('package.json', 'utf-8'));
p.dependencies.colyseus = '^0.15.0';
p.dependencies['colyseus.js'] = '^0.15.0';
fs.writeFileSync('package.json', JSON.stringify(p, null, 2) + '\n');
console.log('Restored to ^0.15.0');
