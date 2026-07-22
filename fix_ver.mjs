import fs from 'fs';

const p = JSON.parse(fs.readFileSync('package.json', 'utf-8'));
p.dependencies.colyseus = '0.15.28';
p.dependencies['colyseus.js'] = '0.15.28';
fs.writeFileSync('package.json', JSON.stringify(p, null, 2) + '\n');
console.log('Done. Updated colyseus to 0.15.28');
