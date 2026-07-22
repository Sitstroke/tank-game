const fs = require('fs');
const path = require('path');
const dir = path.resolve('.');
console.log('当前目录:', dir);

// 清理临时文件
const files = ['bore.zip', 'tank-game.zip'];
files.forEach(f => {
  try { fs.unlinkSync(f); console.log('已删除:', f); }
  catch(e) { console.log('无需删除:', f); }
});

// 清理临时目录
const dirs = ['bore-tunnel'];
dirs.forEach(d => {
  try { fs.rmSync(d, { recursive: true, force: true }); console.log('已删除目录:', d); }
  catch(e) { console.log('无需删除:', d); }
});

// 确认 dist-server 文件
const jsFiles = [
  'dist-server/server.js',
  'dist-server/app.js',
  'dist-server/rooms/ArenaRoom.js',
  'dist-server/rooms/BotManager.js',
  'dist-server/rooms/schema/ArenaState.js'
];

console.log('\n=== 服务端文件验证 ===');
jsFiles.forEach(f => {
  try {
    const s = fs.statSync(f);
    console.log(`  [OK] ${f} (${s.size}B)`);
  } catch(e) {
    console.log(`  [!!] ${f} 缺失`);
  }
});

// 验证脚本文件
const scripts = [
  'start.bat', 'stop.bat', 'build.bat', 'dev.bat',
  'start-public.bat', 'tunnel.bat', '.env'
];

console.log('\n=== 脚本文件验证 ===');
scripts.forEach(f => {
  try {
    const s = fs.statSync(f);
    console.log(`  [OK] ${f} (${s.size}B)`);
  } catch(e) {
    console.log(`  [!!] ${f} 缺失`);
  }
});

console.log('\n=== 项目准备就绪 ===');
