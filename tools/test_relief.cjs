// 可选 3D 浏览器回归。先打包便携版，再启动预览。参见 tools/atlas/BUILD.md。
const assert = require('node:assert/strict');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const catalog = require('../public/maps/maps.json');
const url = process.env.RAIDBOOK_URL || 'http://127.0.0.1:8744/';
const offline = pathToFileURL(resolve('build/Raidbook.html')).href;
const errors = [];
const flat = '#projection button[data-view="2d"]';
const depth = '#projection button[data-view="3d"]';

async function start(browser, options) {
  const p = await browser.newPage({viewport:{width:1280,height:760},...options});
  p.setDefaultTimeout(12000);
  p.on('pageerror', e => errors.push(e.message));
  return p;
}
async function ready(p, name) {
  // 首次换图会从空锚点导航到 #map。先等待新地图，避免读到仍可见的旧画布。
  await p.waitForFunction(expected=>document.querySelector('#choose strong')?.textContent===expected,name);
  await p.waitForSelector('#stage[data-view="3d"][aria-busy=false] #relief:visible');
  assert.equal(await p.textContent('#choose strong'), name);
  assert.equal(await p.getAttribute(depth, 'aria-pressed'), 'true');
}
async function flatReady(p) {
  await p.waitForSelector('#stage[data-view="2d"][aria-busy=false] #base:visible');
  assert.equal(await p.getAttribute(flat, 'aria-pressed'), 'true');
  assert(await p.isHidden('#relief'));
}
async function choose(p, id) {
  await p.click('[data-act=choose]:visible');
  await p.click('[data-map="'+id+'"]');
}

// 在同一次绘制中读回帧缓冲，检查实际输出，不能只看画布是否存在。
async function verifyPixels(p, name) {
  const stats = await p.evaluate(() => {
    const gl = document.querySelector('#relief').getContext('webgl2');
    setCamera(bearing+1,tilt);
    paint();
    const w = gl.drawingBufferWidth,h = gl.drawingBufferHeight;
    const pixels = new Uint8Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    let visible = 0;
    const colors = new Set();
    for(let i=0;i<pixels.length;i+=20)if(pixels[i+3]>60) {
      visible++;
      colors.add(pixels[i]*256+pixels[i+1]);
    }
    return [gl.getError(),visible,colors.size];
  });
  assert(stats[0]===0 && stats[1]>100 && stats[2]>10, name+' '+stats.join('/'));
}
async function testOffline(browser) {
  const p = await start(browser,{offline:true,viewport:{width:1024,height:690}});
  const external = [];
  p.on('request', r => { if(/^https?:/.test(r.url()))external.push(r.url()); });
  await p.goto(offline);
  await flatReady(p);
  await p.click(depth);
  for(const scene of catalog) {
    for(const variant of [scene,...scene.variants]) {
      if(variant.id!=='customs')await choose(p, variant.id);
      await ready(p, variant.name);
      await verifyPixels(p, variant.name);
    }
    for(let i=1;i<scene.floors.length;i++) {
      const direction = await p.textContent('#bearing');
      await p.selectOption('#floor',String(i));
      await ready(p,scene.variants.at(-1)?.name||scene.name);
      assert.equal(await p.textContent('#bearing'),direction);
      assert((await p.getAttribute('#base','alt')).endsWith(scene.floors[i].name));
      await verifyPixels(p,scene.id+' '+i);
    }
  }
  assert.deepEqual(external,[]);
  await p.close();
}
async function testCamera(browser) {
  const p = await start(browser);
  const requests=[];
  p.on('request',r=>requests.push(r.url()));
  await p.goto(url);
  await flatReady(p);
  assert(!requests.some(s=>s.includes('relief')));
  await p.click(depth);
  await ready(p,'海关');
  const initial = await p.textContent('#bearing');
  await p.mouse.move(757,357);
  await p.mouse.down({button:'right'});
  await p.mouse.move(839,397,{steps:6});
  await p.mouse.up({button:'right'});
  assert.notEqual(await p.textContent('#bearing'),initial);
  await p.mouse.move(720,340);
  await p.mouse.wheel(0,-120);
  await p.waitForFunction(()=>document.querySelector('#readout b').textContent!=='100%');
  await p.click('[data-act=fit]');
  assert.equal(await p.textContent('#bearing'),initial);
  await p.fill('#loc','宿舍220房间钥匙');
  await p.locator('#matches [data-target]').first().click();
  await ready(p,'海关');
  assert.equal(await p.inputValue('#floor'),'1');
  await p.waitForSelector('.pin.selected');
  const checkCenter = async () => {
    const box = await p.locator('#stage').boundingBox(),mark = await p.locator('.pin.selected').boundingBox();
    assert(Math.abs(box.x+box.width/2-mark.x-mark.width/2)<2);
    assert(Math.abs(box.y+box.height/2-mark.y-mark.height/2)<2);
  };
  await checkCenter();
  await p.click('[data-act=savePin]');
  await p.click(flat);
  await flatReady(p);
  assert.equal(await p.inputValue('#floor'),'1');
  assert.equal(await p.textContent('#pop h3'),'宿舍220房间钥匙');
  assert(await p.isVisible('.pin.selected.saved'));
  await p.click(depth);
  await ready(p,'海关');
  await checkCenter();
  assert.equal(requests.filter(s=>s.includes('relief/customs.json')).length,1);
  const task = require('../public/data/tasks.json').tasks.find(t=>t.name==='背景调查');
  await p.evaluate(id=>localStorage.setItem('rb:tracked',JSON.stringify({pvp:[id],pve:[]})),task.id);
  await p.reload();
  await ready(p,'海关');
  const pin=p.locator('.task-pin').first();
  await pin.waitFor();
  const before=await pin.boundingBox();
  await p.click('[data-act=turnRight]');
  await p.waitForFunction(x=>Math.abs(document.querySelector('.task-pin').getBoundingClientRect().x-x)>1,before.x);
  await pin.click();
  await p.waitForSelector('#task-popup:visible');
  await p.click(flat);
  await flatReady(p);
  await p.waitForSelector('#task-popup:visible');
  await p.close();
}
async function testFallback(browser) {
  const p=await start(browser);
  let release;
  const gate=new Promise(r=>release=r);
  await p.route('**/relief/customs.json',async route=>{await gate;await route.continue()},{times:1});
  await p.goto(url);
  await flatReady(p);
  const started=p.waitForRequest('**/relief/customs.json');
  await p.click(depth);
  await started;
  await choose(p,'factory');
  await ready(p,'工厂');
  const received=p.waitForResponse('**/relief/customs.json');
  release();await received;
  await ready(p,'工厂');
  await verifyPixels(p,'factory');
  await p.route('**/relief/woods.json',r=>r.fulfill({status:503}),{times:1});
  await choose(p,'woods');
  await p.waitForSelector('#toast.show');
  await flatReady(p);
  await p.click(depth);
  await ready(p,'森林');
  await p.close();

  const legacy=await start(browser);
  await legacy.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(name,...args){
      return name==='webgl2'?null:get.call(this,name,...args);
    };
  });
  await legacy.goto(url);
  await flatReady(legacy);
  await legacy.click(depth);
  await legacy.waitForSelector('#toast.show');
  await flatReady(legacy);
  assert(await legacy.isVisible('#markers .pin'));
  await legacy.close();
}
async function testTouch(browser) {
  const p=await start(browser,{hasTouch:true,isMobile:true,viewport:{width:360,height:800}});
  await p.goto(url);
  await flatReady(p);
  await p.tap(depth);
  await ready(p,'海关');
  const bar=await p.locator('#projection').boundingBox();
  assert(bar.x>=0&&bar.x+bar.width<=360);
  const direction=await p.textContent('#bearing');
  const client=await p.context().newCDPSession(p);
  const touch=async(type,points)=>{
    await client.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id}))});
    await p.waitForTimeout(50);
  };
  await touch('touchStart',[[110,375],[235,375]]);
  await touch('touchMove',[[105,365],[244,390]]);
  await touch('touchMove',[[95,350],[254,398]]);
  await touch('touchMove',[[85,340],[265,405]]);
  await touch('touchEnd',[]);
  assert.notEqual(await p.textContent('#bearing'),direction);
  await p.tap(flat);
  await flatReady(p);
  await p.close();
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.RAIDBOOK_BROWSER});
  try {
    await testCamera(browser);
    await testFallback(browser);
    await testTouch(browser);
    await testOffline(browser);
    assert.deepEqual(errors,[]);
    console.log('OK: 3D projection, tracked tasks, camera, touch, fallback, stale responses and offline layers.');
  } finally { await browser.close(); }
})();
