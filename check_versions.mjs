import fs from 'fs';
import path from 'path';

// Check all @colyseus packages
const dirs = ['colyseus', 'colyseus.js', '@colyseus/schema', '@colyseus/core', '@colyseus/ws-transport'];
for (const d of dirs) {
  try {
    const p = JSON.parse(fs.readFileSync(path.join('node_modules', d, 'package.json'), 'utf-8'));
    console.log(`${d}: ${p.version}`);
  } catch(e) {
    console.log(`${d}: NOT FOUND`);
  }
}

// Check if colyseus.js has its own schema
try {
  const cjDir = 'node_modules/colyseus.js/node_modules/@colyseus/schema';
  if (fs.existsSync(cjDir)) {
    const p = JSON.parse(fs.readFileSync(path.join(cjDir, 'package.json'), 'utf-8'));
    console.log(`colyseus.js nested @colyseus/schema: ${p.version}`);
  } else {
    console.log('colyseus.js nested schema: uses top-level');
  }
} catch(e) {
  console.log('nested check error:', e.message);
}
