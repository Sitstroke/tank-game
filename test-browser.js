import puppeteer from 'puppeteer';

(async () => {
  const browser = await puppeteer.launch();
  const page = await browser.newPage();
  
  page.on('console', msg => console.log('BROWSER LOG:', msg.text()));
  page.on('pageerror', err => console.error('BROWSER ERROR:', err.toString()));
  
  await page.goto('http://localhost:5173/');
  
  await page.waitForSelector('input[type="text"]');
  await page.type('input[type="text"]', 'TestPlayer');
  await page.click('button');
  
  await new Promise(r => setTimeout(r, 2000));
  
  const initialState = await page.evaluate(() => {
    const engine = window.__gameEngine;
    const player = engine.players.get(engine.currentPlayerId);
    const roomPlayer = engine.room.state.players.get(engine.currentPlayerId);
    
    // Teleport to a resource to test pickup
    const firstResource = Array.from(engine.room.state.resources.values())[0];
    
    if (firstResource) {
      engine.room.send('move', { 
        x: firstResource.x, 
        y: firstResource.y, 
        rotation: 0 
      });
    }
    
    return {
      exp: roomPlayer.exp,
      resourceCount: engine.room.state.resources.size,
      px: roomPlayer.x,
      py: roomPlayer.y,
      rx: firstResource?.x,
      ry: firstResource?.y
    };
  });
  console.log('Initial state:', initialState);
  
  await new Promise(r => setTimeout(r, 1000));
  
  const finalState = await page.evaluate(() => {
    const engine = window.__gameEngine;
    const roomPlayer = engine.room.state.players.get(engine.currentPlayerId);
    return {
      exp: roomPlayer.exp,
      resourceCount: engine.room.state.resources.size,
      px: roomPlayer.x,
      py: roomPlayer.y
    };
  });
  console.log('Final state:', finalState);
  
  await browser.close();
})();
