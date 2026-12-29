# 地图重建与校验

以下命令在仓库根目录执行。日常预览、离线打包和 `sh tools/check.sh` 直接使用仓库快照，只需 Python 3.10+ 和 Node.js 20+。

## 从现有快照生成

`public/maps/maps.json` 是轻量目录。每个场景和变体都有自己的 `id`、`gameId` 和 `markersFile`。点位文件位于 `public/maps/markers/<id>.json`，包含同名 `id` 与 `markers` 数组。变体继承父场景的尺寸、`transform`、`floors`、`image` 和 `thumbnail`。例如夜间工厂与工厂共用 `factory.svg`、`thumbs/factory.webp`，点位分别读取 `night-factory.json` 和 `factory.json`。

修改点位 JSON 后运行下列命令。旧版目录内嵌的 `markers` 也可用此命令拆分。打包只读底图，不写回 SVG。

```sh
python3 tools/atlas/pack.py
sh tools/check.sh
python3 tools/standalone.py
```

总览图发生变化或缺少预览时，打包脚本会调用 `thumbs.cjs`，按原比例生成不超过 288 × 160 像素的 WebP。只有导出缩略图才需要 sharp。首次使用请安装到工具目录，Node.js 需为 20.9 或更高版本。安装后可以断网重建，`--thumbnails` 会强制重新导出全部预览。

```sh
npm install --prefix tools --no-save --no-package-lock sharp@0.35.5
python3 tools/atlas/pack.py --thumbnails
```

目录中的 `?v=` 取文件 SHA-256 的前 12 位十六进制字符。仓库 Nginx 配置让入口、脚本、样式和地图目录缓存 30 秒，过期后重新验证。带版本的地图资源可缓存一年。代理或 CDN 的缓存键需保留查询参数。请将点位、预览和 SVG 连同新目录一起发布。若分批上传，最后更新目录。只部署 `public/`，保留 `SOURCES.md`、上游说明和两份许可文件。

## 从社区数据重建

只在需要刷新数据时执行。先安装上面的 sharp，再准备 Python 的 requests 依赖。

```sh
python3 -m pip install requests
python3 tools/atlas/download.py
python3 tools/atlas/build.py
```

下载器缓存到 `tools/atlas/sources/`，加 `--refresh` 可重新读取普通模式数据。底图和地图参数的上游版本固定。产物写入 `tools/atlas/maps/`，不会直接覆盖发布目录。对已有社区底图，脚本核对尺寸、坐标变换及楼层后，沿用 `public/maps/` 已调色的 SVG。示意图按新数据生成。若上游调整投影、楼层或素材许可，请人工核对几何范围、配色与授权后再更新。

检查新旧快照差异与来源日期，确认无误后将完整产物同步到 `public/maps/`，重新执行校验与便携版打包。目录的 `transform` 为 `[a,b,c,d,e,f]`，横向百分比为 `a*x+b*z+c`，纵向百分比为 `d*x+e*z+f`。世界坐标的 `y` 表示高度。点位的 `floor` 是从 0 开始的楼层下标或空值，界面中第 0 层用作总览。

## 重建立体视图

仓库已包含 `public/maps/relief/` 下的 14 份静态数据。每份对应一个场景，变体复用几何数据，点位和任务仍按地图 ID 分开。只调整点位不需要重建几何。替换 SVG 后先运行 `pack.py` 更新目录版本，再在项目根目录用独立 Python 环境运行以下命令。

```sh
python3 -m pip install shapely==2.1.2 svgelements==1.9.6
python3 tools/atlas/relief.py
sh tools/check.sh
python3 tools/standalone.py
```

导出器读取最终发布的 SVG，解析可见分组，裁切到画布，保留内环并对顶面作约束三角剖分。每层记录源图的内容版本。每个轮廓依次保存顶点、边界环索引和三角形索引。顶点按横、纵坐标交替排列，以 SVG 单位的百分之一保存。示意图只保存网格边长、位置和源图透明度。校验会检查版本、楼层顺序、顶点边界及索引。

网页端的 `relief.js` 只在使用 3D 时加载。正交投影和标记使用相同的旋转角、倾角、比例和偏移。高度来自图形类别与轮廓尺寸，只用于显示。原有坐标变换和楼层判定保持不变。完整来源见 [地图署名与授权](../../public/maps/SOURCES.md)。

## 可选浏览器回归

生成 `build/Raidbook.html` 后，一处终端运行 `sh tools/preview.sh`，另一处执行下列命令。已有 Chrome 时可设置环境变量 `RAIDBOOK_BROWSER=chrome` 并跳过下载 Chromium。可用 `RAIDBOOK_URL` 指定带末尾斜杠的本机子路径。

```sh
npm install --prefix tools --no-save --no-package-lock sharp@0.35.5 playwright@1.62.1
node tools/node_modules/playwright/cli.js install chromium
node tools/test_maps.cjs
node tools/test_tracking.cjs
node tools/test_relief.cjs
```

浏览器测试覆盖首次请求、滚动选图、预览缺失、延迟响应、失败重试、变体、鼠标和双指触控、收藏、任务定位，以及断网打开便携版并遍历地图和楼层。3D 回归需浏览器支持 WebGL 2，会检查帧缓冲输出、视角切换、任务联动和加载失败时的 2D 回退。常规检查无需安装浏览器或 npm 包。前期 2D 限速测量见 [地图优化验收](ACCEPTANCE.md)。
