import https from 'https';
import fs from 'fs';
import AdmZip from 'adm-zip';

const url = 'https://github.com/ekzhang/bore/releases/download/v0.6.0/bore-v0.6.0-x86_64-pc-windows-msvc.zip';
const file = fs.createWriteStream('bore.zip');

console.log('Downloading bore...');
https.get(url, { rejectUnauthorized: false }, res => {
  console.log('Status:', res.statusCode);
  let size = 0;
  res.on('data', c => size += c.length);
  res.pipe(file);
  file.on('finish', () => {
    file.close();
    console.log('Downloaded:', size, 'bytes');
    
    console.log('Extracting...');
    const zip = new AdmZip('bore.zip');
    zip.extractAllTo('.', true);
    
    try { fs.unlinkSync('bore.zip'); } catch(e) {}
    
    const s = fs.statSync('bore.exe');
    console.log('bore.exe ready, size:', s.size, 'bytes');
  });
}).on('error', e => {
  console.error('Download failed:', e.message);
  process.exit(1);
});
