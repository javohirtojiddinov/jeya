/* Optional Playwright check. Uses the local two-storey demonstration house. */
'use strict';
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const fs=require('node:fs/promises');
const assert=require('node:assert/strict');

(async()=>{
  const browser=await chromium.launch({headless:true,...(process.env.JEYA_BROWSER?{channel:process.env.JEYA_BROWSER}:{})});
  try{
    const page=await browser.newPage({viewport:{width:1366,height:820},acceptDownloads:true});
    page.setDefaultTimeout(6500);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    const home=k=>page.locator('[data-do="'+k+'"]:visible').first().click();
    const ar=k=>page.click('.architect [data-ar="'+k+'"]');
    const field=k=>page.locator('#ar-form [name="'+k+'"]');
    const floor=n=>page.selectOption('#ar-floor',String(n));
    const shot=async name=>{
      if(process.env.JEYA_SHOTS)await page.screenshot({path:path.join(process.env.JEYA_SHOTS,'ar-'+name+'.png'),animations:'disabled'});
    };
    const download=async selector=>{
      const [file]=await Promise.all([page.waitForEvent('download'),page.click(selector)]);
      return fs.readFile(await file.path());
    };
    const apply=async()=>{
      await page.click('#ar-apply');
      assert.ok(!await page.isVisible('#ar-message.bad'),await page.textContent('#ar-message'));
    };
    const snapshot=async()=>{
      await home('export');
      const bytes=await download('[data-do=download][data-key=json]');
      await home('close');
      return bytes;
    };
    await page.goto(pathToFileURL(path.resolve(__dirname,process.env.JEYA_SINGLE?'../JEYA-Project.html':'../index.html')).href);
    await page.waitForSelector('#variants canvas');
    await home('architect');
    assert.equal(await field('name').inputValue(),'Mehmonxona');
    await shot('plan');
    await field('width').fill('40');await page.click('#ar-apply');
    await page.waitForSelector('#ar-message.bad');
    await ar('undo');assert.equal(await field('width').inputValue(),'5.8');
    await field('name').fill('Sinov zali');await field('width').fill('5.6');await apply();
    await ar('undo');assert.equal(await field('name').inputValue(),'Mehmonxona');
    await ar('redo');assert.equal(await field('name').inputValue(),'Sinov zali');
    await ar('door');await field('height').fill('2.15');await apply();
    await ar('window');await field('sill').fill('0.9');await apply();
    await ar('stair');await field('steps').fill('19');await apply();
    await ar('cut');await shot('cut');
    const canvas=page.locator('.ar-stage canvas');
    const cut=await canvas.screenshot({animations:'disabled'});
    await ar('foundation');await field('type').selectOption('slab');await field('depth').fill('0.55');await apply();
    await ar('roof');await field('type').selectOption('shed');await field('rise').fill('1.2');await apply();
    assert.equal(await page.getAttribute('[data-ar=all]','aria-pressed'),'true');
    assert.ok(!cut.equals(await canvas.screenshot({animations:'disabled'})),'3D and section must differ');
    await shot('model');
    await ar('room');await floor(2);await ar('floor');
    assert.equal(await field('name').inputValue(),'Yotoqxona');
    await ar('sheet');
    assert.equal(await page.inputValue('.cad-sheet .ar-level'),'2');
    await page.selectOption('.cad-sheet .ar-level','1');
    const svg=(await download('.cad-sheet [data-cad=svg]')).toString('utf8');
    assert.match(svg,/width="420mm" height="297mm"/);assert.match(svg,/Sinov zali/);
    await shot('sheet');await page.click('.cad-sheet [data-cad=exit]');await ar('save');
    await page.waitForSelector('.architect',{state:'hidden'});
    const bytes=await snapshot(),copy=JSON.parse(bytes);
    assert.equal(copy.jeyaVersion,3);assert.equal(copy.index,1);
    const b=copy.project.cad[1].find(o=>o.id==='b1'),a=b.arch,l=a.levels[1];
    assert.equal(a.outline.length,6);
    assert.equal(l.rooms[0].width,5.6);assert.equal(l.rooms[0].name,'Sinov zali');
    assert.equal(l.openings.find(o=>o.kind==='door').height,2.15);
    assert.equal(l.openings.find(o=>o.kind==='window').sill,.9);assert.equal(l.stairs[0].steps,19);
    assert.deepEqual(a.roof,{type:'shed',rise:1.2});assert.equal(a.foundation.depth,.55);
    assert.equal(a.foundation.type,'slab');assert.equal(a.levels[2].rooms[0].name,'Yotoqxona');
    await home('new');await page.setInputFiles('#file',{name:'house.json',mimeType:'application/json',buffer:bytes});
    await page.waitForSelector('#parsed:has-text("JEYA nusxasi")');await page.click('#prepare');
    await page.waitForSelector('#modal',{state:'hidden'});
    await page.waitForSelector('#status:has-text("saqlandi")');await page.reload();
    await page.waitForSelector('#variants canvas');
    assert.deepEqual(JSON.parse(await snapshot()).project.cad,copy.project.cad);
    await page.setViewportSize({width:390,height:844});await home('architect');
    assert.equal(await field('name').inputValue(),'Sinov zali');
    await ar('cut');await shot('mobile');await ar('exit');
    await page.setViewportSize({width:1366,height:820});
    await home('architect');await ar('shape');await ar('clear');
    await page.click('.cad-confirm [data-ar=yes]');await ar('draw');
    const box=await canvas.boundingBox();
    for(const [x,y] of [[.16,.18],[.62,.18],[.82,.38],[.82,.78],[.16,.78]]){
      await page.mouse.click(box.x+box.width*x,box.y+box.height*y);
    }
    await ar('finish');
    assert.equal((await field('points').inputValue()).split('\n').length,5);
    await ar('room');await field('name').fill('Yangi xona');await apply();await ar('save');
    const saved=JSON.parse(await snapshot()).project.cad[1].find(o=>o.id==='b1').arch;
    assert.equal(saved.outline.length,5);
    assert.equal(saved.levels[1].rooms[0].name,'Yangi xona');
    assert.deepEqual(errors,[]);
    console.log('PASS architecture edits, invalid geometry, undo/redo, 3D, floors, A3 SVG, JSON v3 reimport and reload, mobile');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
