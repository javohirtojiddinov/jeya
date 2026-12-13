/* Optional browser acceptance tests. No remote URLs or personal inputs. */
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
  const browser=await chromium.launch({headless:true,...(process.env.JEYA_BROWSER?{channel:process.env.JEYA_BROWSER}:{})});
  const page=await browser.newPage({viewport:{width:1366,height:768},acceptDownloads:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const click=(cmd,extra='')=>page.locator('[data-do="'+cmd+'"]'+extra).filter({visible:true}).first().click();
  const save=async(name)=>{if(process.env.JEYA_SHOTS)await page.screenshot({path:path.join(process.env.JEYA_SHOTS,name+'.png'),animations:'disabled'})};
  const text=sel=>page.locator(sel).innerText();
  const input=name=>page.locator('#editor [name="'+name+'"]');
  const download=async(k)=>{
    const [file]=await Promise.all([page.waitForEvent('download'),click('download','[data-key="'+k+'"]')]);
    const local=await file.path();
    assert(fs.statSync(local).size>100,k+' empty');
    return local;
  };
  page.setDefaultTimeout(4500);
  try{
    await page.goto(pathToFileURL(path.resolve(__dirname,process.env.JEYA_SINGLE?'../JEYA-Project.html':'../index.html')).href);
    await page.waitForSelector('#variants canvas');await page.waitForTimeout(180);
    await click('projects');
    await page.locator('button[data-do="open"]').filter({hasText:'Chinor bog‘i'}).click();
    await page.waitForSelector('#variants canvas');
    await save('home');
    await click('compare');await save('compare');
    await page.locator('.compare [data-i="1"]').click();
    assert.match(await text('#details'),/Markaziy/);
    await click('2d');await click('measure');await page.mouse.click(245,234);await page.mouse.click(460,375);
    assert.match(await text('#tip'),/Yangi/);
    await click('select');await click('3d');await click('layers');await page.locator('[data-layer="tree"]').uncheck();await click('close');
    await click('chat');await page.locator('#question').fill('A variantni tanla');await page.locator('#question').press('Enter');
    assert.match(await text('.bubble.bot'),/Ko‘l/);
    await click('summary');await click('approve');await click('confirm');
    await page.locator('[data-task="2"]').check();await click('close');
    await page.reload();await page.waitForSelector('#variants canvas');await click('prep');
    assert(await page.locator('[data-task="2"]').isChecked());await click('close');
    await click('edit');await save('edit');await input('width').fill('210');await page.click('#prepare');
    await page.waitForSelector('#side-tabs');assert.match(await text('#progress'),/03/);
    await click('history');await click('restore');await page.waitForSelector('#modal',{state:'hidden'});
    assert.match(await text('#progress'),/03/);
    console.log('PASS view, comparison, measurements, layers, AI selection, approval, reload, edit, restore');
    await click('new');
    await input('name').fill('Uy <b>sinov</b>');
    await input('brief').fill('Toshkentda 30 × 40 m, 2 qavatli uy. Budjet 1,5 mlrd so‘m.');
    await click('parse');assert.equal(await input('type').inputValue(),'house');
    assert.equal(await input('width').inputValue(),'30');await page.click('#prepare');
    assert.match(await text('#project-title'),/<b>/);
    const cad=key=>page.click('.cad-work [data-cad="'+key+'"]');
    const floors=page.locator('[data-param=floors]'),height=page.locator('[data-limit=height]');
    await click('cad');assert.equal(await floors.inputValue(),'2');
    await page.fill('[data-param=name]','CAD sinov');await floors.fill('3');await cad('apply');
    await cad('undo');assert.equal(await floors.inputValue(),'2');
    await cad('redo');assert.equal(await floors.inputValue(),'3');
    await page.click('.bim-data summary');await page.selectOption('.bim-data select','3');
    assert.equal(await page.locator('.bim-data code').count(),5);
    await page.click('.bim-data button[data-piece="2"]');
    assert.match(await text('.bim-size'),/W2/);
    await cad('volume');await page.waitForSelector('.cad-foot span:text("3D")');await save('cad-3d');
    await cad('checks');await height.fill('1');await cad('apply');
    await page.waitForSelector('#cad-limits .fail');
    await height.fill('50');await cad('apply');await page.waitForSelector('#cad-limits .pass');
    await cad('sheet');await save('cad-a3');
    const [sheet]=await Promise.all([page.waitForEvent('download'),page.click('.cad-sheet [data-cad=svg]')]);
    const sheetText=fs.readFileSync(await sheet.path(),'utf8');
    assert.match(sheetText,/width="420mm" height="297mm"/);assert.match(sheetText,/CAD sinov/);
    await page.click('.cad-sheet [data-cad=exit]');await cad('save');
    await page.waitForSelector('.cad-work',{state:'hidden'});
    await click('theme');await save('house');await click('export');await save('export');
    for(const k of ['svg','dxf','report','csv','quantities','ifc','glb','png','jpg'])await download(k);
    const json=await download('json');await click('close');
    await click('new');await page.setInputFiles('#file',{name:'copy.json',mimeType:'application/json',buffer:fs.readFileSync(json)});
    await page.waitForSelector('#parsed:has-text("JEYA nusxasi")');assert.equal(await input('width').inputValue(),'30');
    await page.click('#prepare');await click('cad');
    assert.equal(await floors.inputValue(),'3');assert.equal(await page.inputValue('[data-param=name]'),'CAD sinov');
    await cad('checks');assert.equal(await height.inputValue(),'50');await cad('exit');
    console.log('PASS text brief, CAD edit, undo/redo, 3D, height checks, AR sheet, 11 downloads, JSON reimport');
    const file={name:'demo.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify({type:'Polygon',coordinates:[[[69,41],[69.002,41],[69.002,41.001],[69.0015,41.0016],[69,41.001],[69,41]]]}))};
    await click('new');await page.setInputFiles('#file',file);await page.waitForSelector('#origin .notice');
    assert(await input('width').isDisabled());await page.click('#prepare');
    await page.waitForSelector('#modal',{state:'hidden'});await click('export');await download('geojson');await click('close');
    await click('edit');await click('manual');assert(await input('width').isEnabled());await click('close');
    await click('review');await save('review');await click('close');
    await click('new');
    const photo=await page.evaluate(()=>{
      const c=document.createElement('canvas');c.width=400;c.height=300;
      const a=c.getContext('2d');a.fillStyle='#81b49e';a.fillRect(0,0,400,300);
      return c.toDataURL().split(',')[1];
    });
    await page.setInputFiles('#file',{name:'Map.png',mimeType:'image/png',buffer:Buffer.from(photo,'base64')});
    await click('trace');const drawing=page.locator('.trace canvas');
    const rect=await drawing.boundingBox();
    for(const [x,y] of [[.2,.2],[.6,.2],[.2,.3],[.6,.3],[.6,.7],[.2,.7]])await drawing.click({position:{x:rect.width*x,y:rect.height*y}});
    await page.fill('.trace input','40');await save('trace');await page.click('[data-action=apply]');
    assert(Math.abs(Number(await input('width').inputValue())-40)<1);
    assert(Math.abs(Number(await input('depth').inputValue())-30)<1);
    await page.click('#prepare');await page.waitForSelector('#modal',{state:'hidden'});
    console.log('PASS PNG decoding, reference length, digitising and project generation');
    await click('projects');await page.locator('button[data-do="open"]').first().click();
    await click('theme');
    for(const [width,height] of [[390,844],[1024,768],[1440,900],[1280,720]]){
      await page.setViewportSize({width,height});await page.waitForTimeout(190);
      assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
      await save('view'+width);
      if(width<900){
        await click('panel');await save('panel');await click('close-side');
        await click('edit');await save('mobile-edit');await click('close');
      }
    }
    console.log('PASS polygon, GeoJSON export, detached boundary, project switching, responsive controls');
    assert.deepEqual(errors,[]);
  }catch(e){
    console.log(await text('body').then(s=>s.slice(-1100)),errors);await save('failure');throw e;
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
