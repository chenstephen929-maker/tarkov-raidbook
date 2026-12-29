// 直接运行浏览器用的投影函数，核对完整快照与分图索引。仅依赖 Node.js。
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');
const catalog = require('../public/data/task-maps/catalog.json');
const maps = require('../public/maps/maps.json')
  .flatMap(m => [m, ...m.variants.map(v => ({...m, ...v}))]);
const tasks = [...require('../public/data/story.json'), ...require('../public/data/tasks.json').tasks];
const context = {maps};
runInNewContext(readFileSync(require.resolve('../public/tracking.js'), 'utf8'), context);
const {regions, stepMaps, project} = context.tracking;
const indexes = new Map(maps.map(m => {
  const data = require(`../public/data/task-maps/${m.id}.json`);
  return [m.id, new Map(data.tasks.map(t => [t.id, t.objectives]))];
}));

let source = 0, shown = 0;
for (const t of tasks) {
  const ids = [...regions(t)];
  assert.deepEqual(ids, catalog[t.id].maps, t.name);
  for (const mid of ids) {
    const map = maps.find(m => m.id === mid);
    const rows = indexes.get(mid).get(t.id);
    const steps = t.objectives.flatMap((o, i) => stepMaps(o).includes(mid) ? [i] : []);
    assert.deepEqual(rows.map(row => row.step), steps, t.name + ' / ' + mid);
    for (const row of rows) {
      const projected = project(row, map);
      assert.deepEqual(project(t.objectives[row.step], map), projected);
      const unique = new Set(row.points.map(p => JSON.stringify([p.map, p.x, p.y, p.z, p.kind])));
      assert.equal(projected.length, unique.size, t.name + ' / ' + row.step);
      source += row.points.length;
      shown += projected.length;
    }
  }
}

const [a, b] = maps;
const p = {map: a.id, x: 1, z: 2, y: 17, kind: 'pin'};
const obj = {type: 'main', mapIds: [b.id], points: [p]};
assert.deepEqual([...regions({objectives: [obj], mapIds: []})], [a.id, b.id]);
assert.deepEqual([...stepMaps({...obj, type: 'section'})], []);
assert.equal(project(obj, b).length, 0);
const bad = [{...p, x: null}, {...p, z: undefined}, {...p, x: -1}, {...p, z: 101}];
assert.equal(project({points: bad}, {id: a.id, transform: [1,0,0,0,1,0]}).length, 0);
console.log(`OK: ${tasks.length} task routes, ${source} source positions, ${source-shown} duplicate positions suppressed within steps.`);
