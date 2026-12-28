# 商人任务数据

数据来自 [Tarkov.dev 社区 JSON API](https://tarkov.dev/api)，按[接口目录](https://json.tarkov.dev/endpoints)读取常规档的 [tasks](https://json.tarkov.dev/regular/tasks)、[items](https://json.tarkov.dev/regular/items)、[maps](https://json.tarkov.dev/regular/maps)、[traders](https://json.tarkov.dev/regular/traders) 以及各自的下划线后缀版本 `_zh` 和 `_en`。保存时间为抓取时的 UTC 时间。主线章节、日常随机任务、PvE 专属任务和赛季专属任务不在这份常规商人清单内。

Tarkov.dev 说明允许开发者免费使用 API 构建 EFT 相关工具。[上游服务端代码](https://github.com/the-hideout/tarkov-data-manager)标注 GPL-3.0。未找到覆盖全部游戏数据、译文和图像的统一再许可说明。游戏内容权益归 Battlestate Games 等相应权利人所有。任务的社区 Wiki 链接供查阅，未抓取整篇 Wiki 正文。本工具没有获得官方背书。

## 更新

使用 Python 3.9 或更高版本，不需要密钥和第三方库。联网运行 `python refresh_tasks.py` 会在脚本旁生成原始缓存目录 `raw` 与索引 `tasks.json`。指定 `--output 路径` 可改变索引位置，`--cache 路径` 可改变缓存位置。第二次起可用 `--offline` 从本地缓存重建。脚本在全部数据成功下载、解析和校验后才替换索引。已经嵌入 HTML 或 JS 的静态副本需由打包步骤重新导入。

## 覆盖范围

2026 年 12 月 27 日抓取的常规档包含 11 位商人的 506 个任务、1,424 条目标和 223 条前置任务关系。中文词典中未译的 1 条标题及 11 条目标单独补译。商人中文称呼作为检索别名，保留英文原名。16 个任务有单独撰写的线路建议，其余提示按目标类型、武器属性、距离、时段、数量和道具信息整理。它们未逐条实机验证。

- `level = 0` 表示数据未列最低等级。168 个任务另有未命名的进度要求，不能只凭角色等级与前置清单推断是否可接。
- 每条前置关系的 `status` 可包含 `complete`（完成）、`active`（进行中）、`failed`（失败）。同一条关系里的多个状态为可接受选项。
- 350 个任务关联地图，539 条目标有世界坐标。其中 596 个 `zone` 为区域中心，300 个 `spawn` 为候选刷新点。未提供点位的目标没有推算坐标。世界平面由 X、Z 表示，Y 为高度。不同地图版本保留独立标识。
- 4 条「出售任意物品」目标各有超过 3,000 种选项。索引保留候选总数 `itemOptions`，每条最多列 120 种示例，不影响目标要求的数量。物品列表可以是替代选项，不能简单视为全部必需。
- 奖励列出完成时的物品、经验、商人声望变化和部分商人出售解锁。技能、外观、制造方式等其他奖励需另查游戏内任务面板。分支、活动和热更新均以游戏内状态为准。

## 地点资料

新手任务的地标提示参考 [Ground Zero 入门指南](https://estnn.com/escape-from-tarkov-quest-a-beginners-guide/)、[科学家办公室地图注释](https://tarkov-market.com/maps/ground-zero?obj=3032e5e3-5912-4cf5-9627-5b8416eec8d8&view=b9253692-f2b7-4c9f-a893-221b32be61a3)、[怀表任务路线](https://tarkov.help/en/quest/background-check)以及各条任务的目标和地点数据。
