// 可选浏览器回归。先启动预览并生成 build/Raidbook.html，见 README.md。
const assert = require('node:assert/strict');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const {tasks} = require('../public/data/tasks.json');
const story = require('../public/data/story.json');
const url = process.env.RAIDBOOK_URL || 'http://127.0.0.1:8744/';
const task = name => tasks.find(t => t.name === name);
const initial = ['背景调查', '愿者上钩', '搜索任务'];
const errors = [];

async function start(browser, options = {}) {
  const page = await browser.newPage({viewport: {width: 1320, height: 820}, ...options});
  page.setDefaultTimeout(6000);
  page.on('pageerror', err => errors.push(String(err)));
  return page;
}

async function seed(page, names, map = 'customs', saved = {}) {
  await page.goto(url);
  const ids = names.map(name => task(name).id);
  await page.evaluate(values => {
    for (const [key, value] of Object.entries(values)) localStorage['rb:' + key] = JSON.stringify(value);
  }, {tracked: {pvp: ids, pve: []}, map, ...saved});
  await page.reload();
  await page.waitForSelector('#task-pins', {state: 'attached'});
}

async function markers(page, n) {
  await page.waitForFunction(count => document.querySelectorAll('.task-pin').length === count, n);
  return page.locator('.task-pin').evaluateAll(nodes => nodes.map(n => n.title).join(' / '));
}

async function switchMap(page, id) {
  await page.click(page.viewportSize().width <= 790 ? '.mobiletools [data-act=choose]' : '#choose');
  await page.click(`[data-map="${id}"]`);
  await page.waitForFunction(mid => JSON.parse(localStorage['rb:map']) === mid, id);
  await page.waitForSelector('#task-pins', {state: 'attached'});
}

async function core(browser, offline) {
  const p = await start(browser);
  const requests = [];
  p.on('request', req => { if (req.url().startsWith('http')) requests.push(new URL(req.url()).pathname); });
  if (offline) await p.context().setOffline(true);
  await p.goto(offline ? pathToFileURL(resolve('build/Raidbook.html')).href : url);
  await p.waitForSelector('#markers .pin');
  assert(!requests.some(path => /task-maps|tracking\.(?:js|css)|(?:tasks|story|items)\.json/.test(path)));
  await p.click('#nav-tasks');
  await p.click('[data-group=trade]');
  for (const name of initial) {
    await p.fill('#seek', name);
    await p.getByRole('button', {name: '追踪任务 ' + name, exact: true}).click();
  }
  await p.fill('#seek', '');
  await p.selectOption('#progress', 'tracked');
  assert.equal(await p.locator('.taskrow').count(), 3);
  await p.click('#nav-map');
  assert.match(await markers(p, 2), /青铜怀表.*候选位置.*金项链.*搜索区域中心/);
  assert(!requests.some(path => path.includes('task-maps/')), '已加载任务库后应直接复用');
  await p.click('[data-layer=loot]');
  await p.click('#track-toggle');
  await p.click('[data-raid=only]');
  await p.waitForSelector('#markers .pin', {state: 'detached'});
  await p.click('[data-raid=only]');
  await p.click('[data-raid=hide]');
  assert.equal(await p.getAttribute('[data-layer=loot]', 'aria-pressed'), 'false');
  await p.waitForSelector('#markers .pin');
  await switchMap(p, 'woods');
  const names = await markers(p, 3);
  for (const text of ['小屋', '失踪车队', 'USEC临时营地']) assert(names.includes(text));
  assert(!names.includes('青铜怀表'));
  await p.click('#track-toggle');
  await p.click('.track-check[aria-label*=失踪车队]');
  assert(!(await markers(p, 2)).includes('失踪车队'));
  await p.click('.track-finished summary');
  await p.click('.track-check[aria-label*=失踪车队]');
  await markers(p, 3);
  requests.length = 0;
  await p.reload();
  await markers(p, 3);
  assert(!requests.some(path => /(?:tasks|story|items)\.json|catalog\.json/.test(path)));
  if (!offline) assert.equal(requests.filter(path => path.endsWith('/task-maps/woods.json')).length, 1);
  else assert.deepEqual(requests, []);
  await p.click('[data-mode=pve]');
  await markers(p, 0);
  await p.click('[data-mode=pvp]');
  await markers(p, 3);
  await p.click('.task-pin[title*=USEC]');
  await p.click('#task-popup .track-links [data-raid=back]');
  assert.equal(await p.textContent('#detail h1'), '搜索任务');
  assert.match(await p.innerText('.target-step'), /USEC/);
  await p.click('[data-act=finish]');
  await p.click('#nav-map');
  assert.match(await markers(p, 1), /小屋/);
  await p.click('#nav-tasks');
  await p.click('[data-act=finish]');
  await p.click('#nav-map');
  await markers(p, 3);
  await p.close();
}

async function groupsAndVariants(browser) {
  const p = await start(browser);
  await seed(p, ['化学品 - 4', '出口在此', '掷弹兵', '货运延误 - 1']);
  await markers(p, 1);
  await p.click('#track-toggle');
  await p.click('[data-tab=kit]');
  assert.match(await p.innerText('#track-panel'), /《大客户》变为已完成时，本任务失败/);
  await p.click('[data-raid=hide]');
  await p.click('.task-pin');
  await p.waitForSelector('#task-popup:not([hidden])');
  assert.equal(await p.locator('#task-popup .track-card').count(), 2);
  assert.match(await p.innerText('#task-popup'), /MS2000/);
  await p.locator('#task-popup .track-links [data-raid=back]').nth(1).click();
  assert.match(await p.innerText('.target-step'), /标记化学品/);
  await p.click('#nav-map');
  await switchMap(p, 'factory');
  await p.click('#track-toggle');
  await p.waitForSelector('.track-locate');
  assert.match(await p.innerText('#track-panel'), /出口在此[\s\S]*仅地图/);
  await markers(p, 0);
  await p.click('[data-tab=all]');
  await p.getByText('不限地点或暂无地点资料', {exact: true}).waitFor();
  await p.click('[data-tab=local]');
  await switchMap(p, 'woods');
  await p.getByText('货运延误 - 1', {exact: true}).waitFor();
  assert.match(await p.innerText('#track-panel'), /仅地图 · 任务关联本图/);
  assert.equal(await p.locator('#track-panel .track-row').count(), 0);
  await markers(p, 0);
  await p.close();

  const v = await start(browser);
  await seed(v, ['猎人必修课'], 'factory');
  for (const id of ['factory', 'night-factory']) {
    if (id !== 'factory') await switchMap(v, id);
    await markers(v, 1);
    await v.click('.task-pin');
    const height = task('猎人必修课').objectives[0].points.find(pt => pt.map === id).y;
    await v.getByText('高度 Y = ' + height, {exact: false}).waitFor();
    assert.equal(await v.locator('#task-popup .track-card').count(), 1);
    await v.click('[data-raid=dismiss]');
  }
  await v.close();
}

async function progressAndGuide(browser) {
  const p = await start(browser);
  const watch = task('背景调查').id, necklace = task('愿者上钩').id;
  const oldStep = 'pvp:' + watch + '/1';
  await seed(p, initial, 'customs', {stars: {['pvp:' + watch]: true}, done: {[oldStep]: true}});
  await markers(p, 2);
  await p.click('#track-toggle');
  await p.click('[data-tab=kit]');
  assert.match(await p.innerText('#track-panel'), /机械钥匙/);
  await p.click('[data-raid=prices]');
  await p.getByText('PvP 最低挂价', {exact: false}).waitFor();
  await p.getByText('带链青铜怀表 · —', {exact: true}).waitFor();
  await p.click('#nav-tasks');
  await p.click('[data-group=trade]');
  await p.fill('#seek', '背景调查');
  assert(await p.locator('[data-act=starTask]').evaluate(b => b.classList.contains('marked')));
  assert(await p.isChecked('[data-step="1"]'));
  await p.click('.track-actions [data-track]');
  assert(await p.isChecked('[data-step="1"]'));
  await p.click('[data-act=viewTask]');
  await p.waitForSelector('.task-pin[title*=青铜怀表]');
  await p.click('[data-act=fit]');
  assert.match(await markers(p, 2), /青铜怀表/);
  await p.click('[data-raid=cancel]');
  await markers(p, 1);
  assert.equal(await p.innerText('.task-pin b'), '2');
  const oldView = await p.evaluateHandle(() => new WeakRef(document.querySelector('#mapview')));
  await p.click('#nav-tasks');
  await p.waitForSelector('#detail h1');
  const client = await p.context().newCDPSession(p);
  await client.send('HeapProfiler.collectGarbage');
  assert(await oldView.evaluate(ref => !ref.deref()), '追踪模块不应保留旧地图节点');
  await oldView.dispose();
  await p.fill('#seek', '愿者上钩');
  await p.click('[data-act=viewTask]');
  assert.equal(await p.locator('#modal [data-mid]').count(), 2);
  await p.click('#modal [data-mid=woods]');
  await p.waitForSelector('#track-guide');
  await p.click('#track-guide [data-raid=back]');
  assert.equal(await p.innerText('#detail h1'), '愿者上钩');
  await p.fill('#seek', '搜索任务');
  await p.click('[data-act=viewTask]');
  assert.match(await markers(p, 2), /失踪车队.*USEC/);
  await p.click('#track-guide [data-raid=back]');
  await p.click('[data-locate="1"]');
  await p.click('#track-guide [data-raid=back]');
  assert.match(await p.innerText('.target-step'), /USEC/);
  const progress = await p.evaluate(() => ({
    done: JSON.parse(localStorage['rb:done']), ids: JSON.parse(localStorage['rb:tracked']).pvp,
  }));
  assert.deepEqual(progress.done, {[oldStep]: true});
  assert.deepEqual(progress.ids, [necklace, task('搜索任务').id]);
  await p.close();
}

async function branchesAndFloors(browser) {
  const p = await start(browser);
  const chapter = story.find(t => t.objectives.some(o => o.type === 'section' && t.objectives.some(x => x.points.length)));
  const steps = chapter.objectives, firstSection = steps.findIndex(o => o.type === 'section');
  const index = steps.findIndex((o, i) => i > firstSection && o.points.length);
  const mid = steps[index].points[0].map;
  await seed(p, [], mid, {tracked: {pvp: [chapter.id]}});
  await p.click('#track-toggle');
  await p.locator('.track-branch').first().waitFor();
  await p.click(`.track-locate[data-index="${index}"]`);
  await p.waitForSelector('.task-pin');
  await p.click('#track-toggle');
  await p.click(`.track-check[data-index="${index}"]`);
  assert(await p.evaluate(k => JSON.parse(localStorage['rb:done'])[k], 'pvp:' + chapter.id + '/' + index));
  await p.close();

  const f = await start(browser);
  await seed(f, ['背景调查']);
  await markers(f, 1);
  await f.selectOption('#floor', '1');
  await markers(f, 0);
  await f.click('#track-toggle');
  await f.click('[data-raid=focus]');
  await markers(f, 1);
  assert.equal(await f.inputValue('#floor'), '0');
  await f.locator('#task-popup').getByText('楼层待核实', {exact: false}).waitFor();
  await f.close();
}

async function independentModes(browser) {
  const p = await start(browser);
  await seed(p, ['背景调查']);
  assert.match(await markers(p, 1), /青铜怀表/);
  await p.click('[data-mode=pve]');
  await markers(p, 0);
  await p.click('#nav-tasks');
  await p.click('[data-group=trade]');
  await p.fill('#seek', '愿者上钩');
  await p.click('.track-actions [data-track]');
  await p.check('[data-step="1"]');
  await p.click('#nav-map');
  assert.match(await markers(p, 1), /金项链/);
  await p.reload();
  assert.match(await markers(p, 1), /金项链/);
  await p.click('#track-toggle');
  await p.click('[data-tab=kit]');
  await p.click('[data-raid=prices]');
  const id = task('愿者上钩').objectives[0].items[0].id;
  const price = require('../public/data/items.json').items.find(item => item.id === id).pve;
  const quote = price?.noFlea ? '禁售' : price?.last > 0 ? Math.round(price.last).toLocaleString('zh-CN') + ' ₽' : '—';
  await p.getByText('金项链 · ' + quote, {exact: true}).waitFor();
  await p.click('[data-mode=pvp]');
  assert.match(await markers(p, 1), /青铜怀表/);
  await switchMap(p, 'woods');
  await p.click('[data-mode=pve]');
  await p.waitForSelector('.track-finished summary');
  await markers(p, 0);
  await p.click('.track-finished summary');
  await p.click('.track-finished [data-raid=step]');
  assert.match(await markers(p, 1), /小屋/);
  await p.close();
}

async function mobile(browser) {
  const p = await start(browser, {isMobile: true, hasTouch: true, viewport: {width: 375, height: 760}});
  await p.goto(url + '#tasks');
  await p.tap('[data-group=trade]');
  await p.fill('#seek', '背景调查');
  await p.tap('.taskrow');
  await p.tap('.track-actions [data-track]');
  await p.tap('[data-act=viewTask]');
  await markers(p, 1);
  await p.tap('[data-raid=cancel]');
  await p.tap('#track-toggle');
  const drawer = await p.locator('#track-panel').boundingBox();
  assert(drawer.width <= 375 && drawer.y > 100 && drawer.y + drawer.height <= 761);
  await p.tap('.track-locate');
  await p.waitForSelector('#task-popup:not([hidden])');
  await p.waitForFunction(() => {
    const pin = document.querySelector('.task-pin.selected');
    return pin && pin.getBoundingClientRect().bottom < document.querySelector('#task-popup').getBoundingClientRect().top;
  });
  assert(await p.locator('#track-panel').isHidden());
  assert.match(await p.innerText('#task-popup'), /机械钥匙/);
  await p.tap('#task-popup .track-links [data-raid=back]');
  await p.waitForSelector('.tasksview.reading .target-step');
  await p.tap('[data-act=browse]');
  await p.selectOption('#progress', 'tracked');
  assert.equal(await p.locator('.taskrow').count(), 1);
  await p.tap('.taskrow');
  await p.tap('.track-actions [data-track]');
  await p.waitForSelector('#catalog');
  assert.equal(await p.locator('.taskrow').count(), 0);
  await p.close();
}

async function storageBlocked(browser) {
  const p = await start(browser);
  await p.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {get() {throw new DOMException('拒绝访问', 'SecurityError')}});
  });
  await p.goto(url + '#tasks');
  await p.click('[data-group=trade]');
  await p.fill('#seek', '背景调查');
  await p.click('.quick-track');
  await p.getByText('本次更改仅在当前页面有效', {exact: false}).waitFor();
  await p.click('#nav-map');
  await markers(p, 1);
  await p.close();
}

async function retryAndRace(browser) {
  const loader = await start(browser);
  await loader.route('**/tracking.css', route => route.abort(), {times: 1});
  await loader.goto(url);
  await loader.click('#track-toggle');
  await loader.waitForSelector('#toast.show');
  await loader.click('#track-toggle');
  await loader.waitForSelector('#track-panel');
  assert.equal(await loader.locator('link[href="tracking.css"]').count(), 1);
  await loader.close();

  const p = await start(browser);
  let attempts = 0;
  await p.route('**/data/task-maps/customs.json*', async route => {
    if (++attempts === 1) return route.abort();
    return route.continue();
  });
  await seed(p, initial);
  await p.click('#track-panel [data-raid=retry]');
  await markers(p, 2);
  assert.equal(attempts, 2);
  await p.close();

  const r = await start(browser);
  let release;
  const pending = new Promise(resolve => {release = resolve});
  const started = r.waitForRequest('**/data/task-maps/customs.json*');
  await r.route('**/data/task-maps/customs.json*', async route => {
    await pending;
    await route.continue();
  });
  await seed(r, initial);
  await started;
  await switchMap(r, 'woods');
  await markers(r, 3);
  const loaded = r.waitForResponse(resp => resp.url().includes('task-maps/customs.json'));
  release();
  await (await loaded).finished();
  await r.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await r.locator('.task-pin').count(), 3);
  assert.equal(await r.locator('.task-pin[title*=怀表]').count(), 0);
  await switchMap(r, 'customs');
  await markers(r, 2);
  await r.close();
}

async function geometry(browser) {
  const p = await start(browser);
  await seed(p, ['化学实验']);
  await markers(p, 1);
  await p.click('.task-pin');
  await p.click('[data-raid=spread]');
  await markers(p, 2);
  const projected = await p.evaluate(() => {
    const map = {id: 'x', transform: [1, 2, 3, 4, 5, 6], floors: [{}, {}]};
    const pt = {map: 'x', kind: 'zone', x: 1, y: 9, z: 2};
    const points = [pt, pt, {...pt, x: null}, {...pt, z: -40}, {...pt, map: 'y'}, {...pt, x: 500},
      {...pt, kind: 'pin'}, {...pt, y: 10, floor: 1}];
    return globalThis.tracking.project({points}, map).map(p => [p.x, p.y, p.layer]);
  });
  assert.deepEqual(projected, [[8,20,null],[8,20,null],[8,20,1]]);
  await p.close();
}

(async () => {
  const browser = await chromium.launch({channel: process.env.RAIDBOOK_BROWSER});
  try {
    await core(browser, false);
    await core(browser, true);
    await groupsAndVariants(browser);
    await progressAndGuide(browser);
    await branchesAndFloors(browser);
    await independentModes(browser);
    await mobile(browser);
    await storageBlocked(browser);
    await retryAndRace(browser);
    await geometry(browser);
    assert.deepEqual(errors, []);
    console.log('OK: task tracking, local progress, map variants, offline, touch, retry and stale requests.');
  } finally {
    await browser.close();
  }
})();
