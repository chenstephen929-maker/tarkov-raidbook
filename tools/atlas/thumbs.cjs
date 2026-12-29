// 只用当前总览图导出预览。楼层 SVG 和变体无需单独生成。
const {join} = require('node:path');
const sharp = require('sharp');
const [, , dir, ...ids] = process.argv;

async function main() {
  for (const id of ids) {
    await sharp(join(dir, id + '.svg'))
      .resize(288, 160, {fit: 'inside'})
      .webp({quality: 72, effort: 6})
      .toFile(join(dir, 'thumbs', id + '.webp'));
  }
}
main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
