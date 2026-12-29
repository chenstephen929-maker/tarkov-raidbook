// 可选浏览器回归测试。先运行 sh tools/preview.sh，见 tools/atlas/BUILD.md。
const assert = require('node:assert/strict');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const base = process.env.RAIDBOOK_URL || 'http://127.0.0.1:8744/';
const catalog = require('../public/maps/maps.json');
const entries = catalog.flatMap(m => [m, ...m.variants]);
const points = id => require('../public/maps/markers/'+id+'.json').markers;

async function ready(page, name) {
  await page.locator('#choose strong', {hasText: name}).waitFor({state: 'attached'});
  assert.equal(await page.textContent('#choose strong'), name);
  await page.locator('#markers .pin').first().waitFor();
  assert(await page.locator('#base').evaluate(img => img.complete && img.naturalWidth > 0));
}

async function choose(page, id) {
  await page.locator('[data-act="choose"]:visible').first().click();
  await page.click(`[data-map="${id}"]`);
}

async function testMaps(browser) {
  const page = await browser.newPage({viewport: {width: 1280, height: 720}});
  page.setDefaultTimeout(5000);
  const requests = [];
  page.on('request', req => requests.push(req.url().slice(base.length).split('?')[0]));
  await page.goto(base);
  await ready(page, '海关');
  assert.deepEqual(requests.filter(p => /^(maps|data)\//.test(p)).sort(),
    ['maps/customs.svg', 'maps/maps.json', 'maps/markers/customs.json']);
  requests.length = 0;
  await page.click('#choose');
  assert.equal(await page.locator('.mapgrid [data-map]').count(), entries.length);
  await page.waitForFunction(() => document.querySelector('.thumb img')?.naturalWidth > 0);
  assert(requests.length && requests.length < catalog.length);
  assert(requests.every(p => p.startsWith('maps/thumbs/') && p.endsWith('.webp')), requests.join(', '));
  assert(!(await page.locator('[data-map="end-of-the-line"] img').getAttribute('src')));
  await page.locator('[data-map="end-of-the-line"]').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector('[data-map="end-of-the-line"] img')?.naturalWidth > 0);
  assert(requests.every(p => p.startsWith('maps/thumbs/')));
  await page.keyboard.press('Escape');
  await page.fill('#loc', '宿舍220房间钥匙');
  await page.locator('#matches [data-target]').first().click();
  const selected = page.locator('.pin.selected');
  await selected.waitFor();
  assert.equal(await page.inputValue('#floor'), '1');
  assert((await page.locator('#base').getAttribute('src')).includes('customs-1.svg'));
  const pin = await selected.elementHandle();
  requests.length = 0;
  await page.click('[data-act="in"]');
  await page.waitForFunction(() => document.querySelector('#readout b').textContent === '336%');
  assert(await pin.evaluate(button => button.isConnected), '缩放后应复用选中节点');
  await page.click('[data-act="savePin"]');
  await page.click('[data-act="clearFind"]');
  await page.click('[data-layer="key"]');
  assert.equal(await selected.getAttribute('aria-label'), '宿舍220房间钥匙');
  await page.click('[data-act="expand"]');
  assert(await pin.evaluate(button => button.isConnected && button.classList.contains('selected')), '全屏切换不应丢失选择');
  await page.click('[data-act="expand"]');
  const target = points('customs').find(m => m.name === '宿舍220房间钥匙');
  const box = await page.locator('#base').boundingBox(), mark = await selected.boundingBox();
  assert(Math.abs(box.x + box.width * target.x / 100 - mark.x - mark.width/2) < 1);
  assert(Math.abs(box.y + box.height * target.y / 100 - mark.y - mark.height/2) < 1);
  assert.deepEqual(requests, []);
  await page.click('[data-act="unselect"]');
  await page.click('[data-act="fav"]');
  assert.equal(await page.locator('#matches [data-target]').count(), 1);
  await page.click('[data-mode="pve"]');
  assert.equal(await page.locator('#matches [data-target]').count(), 0);
  await page.click('[data-mode="pvp"]');
  assert.equal(await page.locator('#matches [data-target]').count(), 1);
  await page.click('[data-act="expand"]');
  assert.equal((await page.locator('#stage').boundingBox()).width, page.viewportSize().width);
  await page.click('[data-act="expand"]');
  await page.mouse.move(500, 200);
  await page.mouse.wheel(0, -160);
  await page.waitForFunction(() => document.querySelector('#readout b').textContent !== '100%');
  assert.deepEqual(requests, []);
  await page.close();
}

async function testSwitching(browser) {
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  const requests = [], errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => requests.push(r.url().slice(base.length).split('?')[0]));
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const woods = '**/maps/markers/woods.json*';
  await page.route(woods, async route => { await gate; await route.continue(); });
  await page.route('**/maps/thumbs/woods.webp*', route => route.fulfill({status: 404}), {times: 1});
  await page.goto(base);
  await ready(page, '海关');
  await page.click('#choose');
  await page.locator('[data-map="woods"] img').waitFor({state: 'detached'});
  const started = page.waitForRequest(woods);
  await page.click('[data-map="woods"]');
  await started;
  assert.equal(await page.locator('#markers .pin').count(), 0);
  await choose(page, 'factory');
  await ready(page, '工厂');
  await choose(page, 'woods');
  await page.waitForSelector('#stage[aria-busy="true"]');
  await choose(page, 'customs');
  await ready(page, '海关');
  const finished = page.waitForResponse(woods);
  release();
  await finished;
  await page.waitForLoadState('networkidle');
  assert.match(await page.locator('#base').getAttribute('src'), /customs\.svg/);
  assert((await page.textContent('#matches')).includes(points('customs').length+' 个点位'));
  await choose(page, 'woods');
  await ready(page, '森林');
  assert((await page.textContent('#matches')).includes(points('woods').length+' 个点位'));
  const oldView = await page.evaluateHandle(() => new WeakRef(document.querySelector('#mapview')));
  for (const id of ['night-factory', 'factory', 'ground-zero-21', 'ground-zero']) {
    await choose(page, id);
    await ready(page, entries.find(m => m.id === id).name);
    assert((await page.textContent('#matches')).includes(points(id).length+' 个点位'), id);
  }
  const loaded = requests.filter(path => path.startsWith('maps/') && !path.includes('/thumbs/'));
  assert.deepEqual(loaded, [...new Set(loaded)], '底图与点位应合并在途请求、复用已加载资源');
  assert(loaded.includes('maps/markers/night-factory.json') && loaded.includes('maps/markers/factory.json'));
  const client = await page.context().newCDPSession(page);
  await client.send('HeapProfiler.collectGarbage');
  assert(await oldView.evaluate(ref => !ref.deref()), '图片缓存不应保留上一张地图的面板');
  await oldView.dispose();
  assert.deepEqual(errors, []);
  await page.close();
}

async function testRetry(browser) {
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  const fail = route => route.fulfill({status: 503});
  await page.route('**/maps/maps.json', fail, {times: 1});
  await page.route('**/maps/markers/customs.json*', fail, {times: 1});
  await page.route('**/maps/customs-2.svg*', fail, {times: 1});
  await page.goto(base);
  await page.click('[data-act="retry"]');
  await page.click('[data-act="retryLayer"]');
  await ready(page, '海关');
  await page.selectOption('#floor', '2');
  await page.waitForSelector('[data-act="retryLayer"]');
  assert.equal(await page.locator('#base, .pin:visible').count(), 0);
  await page.click('[data-act="retryLayer"]');
  await ready(page, '海关');
  assert.match(await page.locator('#base').getAttribute('src'), /customs-2\.svg/);
  await page.close();
}

async function testTaskRoute(browser) {
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  const requests = [];
  page.on('request', r => requests.push(r.url().slice(base.length).split('?')[0]));
  await page.goto(base + '#tasks');
  await page.click('[data-group="trade"]');
  await page.selectOption('#region', 'customs');
  await page.fill('#seek', '背景调查');
  assert.deepEqual(requests.filter(p => p.startsWith('maps/')), ['maps/maps.json']);
  await page.locator('[data-locate][data-mid="customs"]').first().click();
  await ready(page, '海关');
  await page.waitForSelector('.pin.tasks');
  await page.click('#mapnote [data-act="backTask"]');
  await page.waitForSelector('#detail h1');
  assert.equal(await page.textContent('#detail h1'), '背景调查');
  await page.close();
}

async function testTouch(browser) {
  const page = await browser.newPage({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true});
  page.setDefaultTimeout(5000);
  await page.goto(base);
  await ready(page, '海关');
  const client = await page.context().newCDPSession(page);
  // 分帧移动手指，避免把整个手势压进一个事件循环，导致触控移动被合并。
  async function send(type, ...xs) {
    await client.send('Input.dispatchTouchEvent', {
      type, touchPoints: xs.map((x, id) => ({x, y: 230, id: id+1}))
    });
    await page.waitForTimeout(48);
  }
  const x = (await page.locator('#base').boundingBox()).x;
  await send('touchStart', 110);
  await send('touchMove', 135);
  await send('touchMove', 165);
  await send('touchEnd');
  await page.waitForFunction(x => document.querySelector('#base').getBoundingClientRect().x > x+25, x);
  const width = (await page.locator('#base').boundingBox()).width;
  await send('touchStart', 110, 200);
  await send('touchMove', 90, 220);
  await send('touchMove', 75, 235);
  await send('touchMove', 60, 250);
  await send('touchEnd');
  await page.waitForFunction(w => document.querySelector('#base').getBoundingClientRect().width > w+20, width);
  // 给两次手势留出抬手间隔。紧接缩放发送的合成轻触有时只有 touchend，没有 click。
  await page.waitForTimeout(320);
  await page.tap('[data-act="layers"]');
  await page.fill('#loc', '宿舍220房间钥匙');
  await page.locator('#matches [data-target]').first().tap();
  await page.waitForSelector('.pin.selected');
  assert(!await page.isVisible('#side'));
  const pin = await page.locator('.pin.selected').boundingBox();
  const pop = await page.locator('#pop').boundingBox();
  assert(pin.y+pin.height < pop.y || pop.y+pop.height < pin.y, '手机端弹窗应避开选中点');
  await page.tap('[data-act="unselect"]');
  await page.tap('.mobiletools [data-act="choose"]');
  await page.tap('[data-map="woods"]');
  await ready(page, '森林');
  await page.close();
}

async function testOffline(browser) {
  const page = await browser.newPage({offline: true});
  page.setDefaultTimeout(5000);
  const requests = [];
  page.on('request', req => {
    if (/^https?:/.test(req.url())) requests.push(req.url());
  });
  await page.goto(pathToFileURL(resolve(__dirname, '../build/Raidbook.html')).href);
  await ready(page, '海关');
  await page.click('#choose');
  await page.waitForFunction(() => document.querySelector('.thumb img')?.naturalWidth > 0);
  await page.click('[data-map="night-factory"]');
  await ready(page, '夜间工厂');
  await page.selectOption('#floor', '1');
  await page.waitForSelector('#stage[aria-busy="false"] #base');
  assert.equal(await page.inputValue('#floor'), '1');
  for (const scene of catalog) {
    for (const m of [scene, ...scene.variants]) {
      await choose(page, m.id);
      await ready(page, m.name);
      assert((await page.textContent('#matches')).includes(points(m.id).length+' 个点位'), m.id);
    }
    for (let i = 1; i < scene.floors.length; i++) {
      await page.selectOption('#floor', String(i));
      const image = page.locator('#stage[aria-busy="false"] #base');
      assert((await image.getAttribute('alt')).endsWith(scene.floors[i].name));
      assert(await image.evaluate(img => img.complete && img.naturalWidth > 0));
    }
  }
  await page.click('#help');
  assert((await page.getByText('完整来源与限制').getAttribute('href')).startsWith('blob:'));
  assert.deepEqual(requests, []);
  await page.close();
}

(async () => {
  const browser = await chromium.launch({channel: process.env.RAIDBOOK_BROWSER});
  try {
    await testMaps(browser);
    await testSwitching(browser);
    await testRetry(browser);
    await testTaskRoute(browser);
    await testTouch(browser);
    await testOffline(browser);
    console.log('OK: map browser tests');
  } finally {
    await browser.close();
  }
})();
