import fs from 'fs';
import path from 'path';

// Check colyseus.js peer/dependencies
const cj = JSON.parse(fs.readFileSync('node_modules/colyseus.js/package.json', 'utf-8'));
console.log('colyseus.js dependencies:', JSON.stringify(cj.dependencies, null, 2));
console.log('colyseus.js peerDependencies:', JSON.stringify(cj.peerDependencies, null, 2));

// Check colyseus server dependencies
const cs = JSON.parse(fs.readFileSync('node_modules/colyseus/package.json', 'utf-8'));
console.log('\ncolyseus dependencies:', JSON.stringify(cs.dependencies, null, 2));
console.log('colyseus peerDependencies:', JSON.stringify(cs.peerDependencies, null, 2));
