# 撤离手册 · RAIDBOOK

## 在线访问与远程开发

[在线使用撤离手册](https://chenstephen929-maker.github.io/tarkov-raidbook/)，无需登录。网站和仓库公开，玩家进度、收藏保存在各自浏览器中。不同域名的记录相互独立。

向 `main` 推送后，[Publish Raidbook 工作流](https://github.com/chenstephen929-maker/tarkov-raidbook/actions/workflows/website.yml) 会校验资源和数据、生成部署包及单文件版，再将 `public/` 发布到 GitHub Pages。拉取请求仅执行检查。构建产物在 Actions 的 Artifacts 区保留 14 天，下载构建产物可能需要 GitHub 账号。

开发环境使用 Python 3.10+ 和 Node.js 20+，站点已含快照，启动时无需联网或密钥。Codex Cloud 选择这个仓库的 main 分支，安装和验证命令为 `sh tools/check.sh`。开发容器也会在首次创建时执行检查。

    sh tools/check.sh
    sh tools/preview.sh

预览地址为 http://127.0.0.1:8744/ ，停止时按 Ctrl+C。生成便携文件请运行 `python3 tools/standalone.py`，输出到 build/Raidbook.html。仅当需要新的市场或任务数据时手动运行下方更新脚本。更新数据和修改代码一样，需要提交才会进入新的构建。

## 多任务追踪

1. 在「任务攻略」点列表右侧的加号，或在详情中点「追踪任务」。进度筛选中的「正在追踪」显示当前分类下的追踪项。主线和商人任务都可加入。
2. 在「战术地图」点「任务追踪」。本图待办按任务编号和颜色排列。点一个目标定位，点地图标记可查看相关物品、钥匙和原步骤。同位置的目标会列在一起，放大可分开相邻点。手机上点关闭按钮即可收起抽屉。
3. 「本局准备」按步骤列出物品，保留可选目标、分支和备选物品。主动查看物价时只使用当前模式报价。「全部追踪」还会列出其他地图的任务以及不限地点或地点资料缺失的任务。
4. 勾选步骤会隐藏对应标记，可在「已完成」中撤销。完成整项后保留追踪记录和各步进度。取消追踪、关闭临时定位或切换「只看任务」均不会清除原有进度、收藏或普通图层设置。

详情中的「在地图查看」只做临时定位。多图任务会先让你选图。「仅地图」表示没有可用坐标，不会在地图上猜测位置。世界高度不等于楼层，没有可靠楼层资料的标记只在总览显示。

追踪列表、完成状态和收藏分别按 PvP、PvE 保存到当前浏览器。浏览器禁止保存时，当前页面仍能操作，刷新后可能丢失更改。网页与单文件版的存储位置可能不同。

## 自托管方法

适合在已有主机上新增一个独立子域名或网站。先在本机解压，找到 public 目录。宝塔、1Panel 或虚拟主机面板中，创建独立的纯静态站点，上传 public 里的全部文件及其子目录，默认文档为 index.html。使用已有站点时，另建空目录，例如游戏助手放在 /eft/，保留路径末尾的斜杠。不要覆盖原站文件。用面板提供的证书功能启用 HTTPS。

在自己的电脑测试可直接打开另附的 Raidbook.html。测试此包请在解压目录执行下列命令，再访问 http://127.0.0.1:8744/ 。public/index.html 会通过 HTTP 读取 JSON，直接双击该文件会失败。

    python -m http.server 8744 --bind 127.0.0.1 --directory public

网页运行无需账号、数据库或 Node.js。public 约 12.4 MB。战术地图默认以 2D 打开，读取轻量目录、当前地图的点位和当前楼层的 SVG。打开选图面板后，只有可见的 WebP 缩略图会下载。预览缺失时仍可按名称选图。商人任务及行情在使用时加载。物品图标由 assets.tarkov.dev 提供，加载失败时显示通用图标。仅公开 public，不要把脚本、原始缓存或备份放入网站根目录。

## 地图视角

在地图下方切换 **2D / 3D**。浏览器记住上次选择。3D 视图支持左键平移、右键拖动旋转和调整倾角、滚轮缩放。手机可用双指旋转和缩放，也可以点底部的旋转及倾角按钮。点击角度数字恢复原图朝向，右侧复位键恢复初始视角。

3D 按需加载本地轮廓数据，使用 WebGL 2 渲染。单文件版也可断网切换。浏览器不支持或数据加载失败时，页面自动切回 2D。建筑高度、墙面与光影为示意，任务和普通标记按原平面坐标投影到当前可见表面。请切换楼层确认室内位置。迷宫、破冰船及终点线的网格高度只表示资料中点位的聚集程度。

## 两台服务器如何分工

- 4 核、4 GB 内存、40 GB 磁盘的主机运行静态站并按需更新数据。个人和小群体使用可先只开这一台。开启 gzip 或 Brotli 压缩 JSON、JavaScript、CSS、SVG，保留浏览器缓存验证。访问速度还取决于公网带宽、用户位置和其他在运行的服务。
- 1 核、1 GB 内存、10 GB 磁盘的云存储主机可以只做备份。每天保留一份压缩包，轮换保留 7 至 14 天。如果仅有对象存储权限且支持静态网站与 HTTPS，也可直接放 public 内容。不要在两台机器上重复跑抓取。
- 采用 Docker Compose 时，在独立项目目录执行 `docker compose up -d`，默认仅监听本机 8086 端口，再用原有面板的反向代理指向 http://127.0.0.1:8086 。可用 `docker compose down` 停止。现有 Nginx 站点可跳过 Docker。
- 访问量大时先使用浏览器缓存和 CDN。上架广告、收费或商业推广前先换用允许商业使用的地图，或取得许可。

## 更新数据

右上角 PvP、PvE 控制默认价格、任务进度和收藏。玩家在行情页可以手动更新两种模式的跳蚤市场价格。该操作只作用于当前页面，刷新网页后重新读取服务器快照。部分网络无法连接社区接口，保留旧快照时请核对时间。行情是近期最低卢布挂单与 24 小时均价，不代表成交价。没有可用报价时不会拿另一个模式的价格替代。

自托管建议在主机运行 Python 3.10 或更新版本。以下脚本只需标准库。从解压后的项目目录执行，更新前可复制 public/data 留一份备份。

    python3 tools/update_prices.py --out public/data/items.json
    python3 tools/refresh_tasks.py --cache cache/tasks --output public/data/tasks.json
    python3 tools/verify.py

第一条更新双模式物品、商人回收和市场快照，可加 `--mode pve` 或 `--mode pvp`。第二条更新常规商人任务，并结合当前主线重建 `public/data/task-maps/`。需要可访问 json.tarkov.dev 的出站网络和目标目录写权限，定时任务运行用户与站点目录所有者应匹配。上传到虚拟主机时可在电脑运行脚本，再将任务快照和配套索引一起上传。

手工编辑 `public/data/story.json` 或替换商人任务快照后，离线执行以下命令。地图索引保留原始步骤序号和全部坐标记录，生成和校验细节见 [任务数据说明](tools/TASKS.md)。

    python3 tools/task_maps.py
    sh tools/check.sh
    python3 tools/standalone.py

可选的浏览器回归使用 Playwright 和 Chromium。生成单文件版并启动预览后执行 `node tools/test_tracking.cjs`。可用 `RAIDBOOK_URL` 指定以斜杠结尾的预览地址，用 `RAIDBOOK_BROWSER=chrome` 指定本机 Chrome。常规检查和部署无需安装 Playwright。

以下为 Linux 用户 crontab 示例，假设项目目录为 /srv/raidbook。行情每小时一次，任务每天一次。确认路径和可用流量后再选用。调度没有在你的服务器上创建。

    17 * * * * cd /srv/raidbook && python3 tools/update_prices.py --out public/data/items.json
    43 4 * * * cd /srv/raidbook && python3 tools/refresh_tasks.py --cache cache/tasks --output public/data/tasks.json

地图目录、点位、缩略图和调色后的 SVG 已随仓库提供。修改点位文件后运行 `python3 tools/atlas/pack.py` 更新内容版本，再执行 `sh tools/check.sh`。更新总览图、重建社区数据和浏览器回归的步骤见 [地图重建与校验](tools/atlas/BUILD.md)。部署时请同步发布整个 `public/`，并让 CDN 保留资源 URL 的 `v` 查询参数。主线保留在 public/data/story.json，为独立人工整理的中文章节表，不随商人任务自动更新。

## 数据范围和授权

常规商人任务和双模式价格取自 [Tarkov.dev JSON API](https://tarkov.dev/api)，任务说明见 tools/TASKS.md。剧情清单参考 [tarkov-data-overlay](https://github.com/tarkovtracker-org/tarkov-data-overlay) 的任务结构和 [szepiz/tarkov-quest-data](https://github.com/szepiz/tarkov-quest-data) 的 2026 年 8 月记录，手工坐标按 CC0 使用，中文行动说明重新编写。章节有剧透和互斥分支。部分目标或前置条件尚无完整信息，社区数据可能落后于游戏更新。日常随机任务和各模式独占任务不保证收录。按地图标记的是有依据的候选点或区域中心。地面视图总览各层，层高推断仅作参考。不要把活动区域或物资点理解为本局状态。

社区矢量地图由 Shebuka 等贡献者制作，按 CC BY-NC-SA 4.0 授权。保留 public/maps 下的署名、改动说明和全部授权材料。迷宫、破冰船、终点线为点位示意图，实验室近似定位。完整限制见 public/maps/SOURCES.md。游戏素材权利归 Battlestate Games 等权利人。本项目为非官方个人辅助站，无游戏账号同步。浏览器清除站点数据、切换域名或设备后，本地进度不会迁移。
