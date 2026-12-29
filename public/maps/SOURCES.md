# 离线地图来源与授权

本地非商业游戏资料，供玩家在局外规划路线。与 Battlestate Games 无隶属、赞助或认可关系。游戏名称、商标与相关权利归对应权利人所有。

## 底图署名

11 张社区底图由 **Shebuka 与 Tarkov.dev SVG Maps Project 贡献者**绘制。来源为 [the-hideout/tarkov-dev-svg-maps](https://github.com/the-hideout/tarkov-dev-svg-maps/tree/5a8b6115d1c0cf56f2ebaac1a96fa5ae3074d178)。原图和本项目对这些图的改编均按 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) 许可，仅限非商业使用。分发时保留署名、来源、许可、改动说明并按相同许可共享相关改编。完整条款见 [LICENSE-CC-BY-NC-SA-4.0.md](LICENSE-CC-BY-NC-SA-4.0.md)。[上游项目说明](SVG-README.md) 另明确禁止将素材用于作弊、游戏内雷达、ESP、自动化操作游戏等软件。

覆盖海关、森林、工厂、中心区、海岸线、储备站、立交桥、塔科夫街区、灯塔、实验室及码头。适配时分离楼层、在高层或地下视图中淡化地面、删除无目标引用、加注标题与署名，并为界面叠加中文标记。部分地图的原始 SVG 没有绘制所有建筑层，楼层选择只提供实际存在的图层。

迷宫、破冰船、终点线使用公开点位重新绘制的坐标分布示意图，没有复制第三方平面图或卫星瓦片。网格颜色表示已知点位的空间聚集程度，浅色小点表示源数据中的位置，非房间、墙体、可行路线或刷新概率。破冰船轮廓为概略示意。迷宫中红色与绿色区域分别来自危险区和撤离区边界。

选图面板的 WebP 缩略图由本站调色后的总览 SVG 等比缩小生成。社区底图的缩略图沿用上述署名、非商业限制与 CC BY-NC-SA 4.0 许可。变体共用相应场景的底图和预览，点位拆为独立文件，坐标与楼层索引保持不变。

## 数据和坐标

- 地图边界、旋转角、地标、楼层高度区间来自 [tarkov.dev 的地图配置](https://github.com/the-hideout/tarkov-dev/blob/e8f91c132bb6004e00247a7039826ee08971c2a6/src/data/maps.json)，版权归 Oskar Risberg 等贡献者，随附 [MIT 许可](LICENSE-tarkov-dev.txt)。实验室 SVG 与当前瓦片图不同，按 [TarkovTracker 早期参数](https://github.com/TarkovTracker/tarkovdata/blob/master/maps.json) 和主要出口、房锁近似校准，可能有偏移。
- 游戏点位来自 [tarkov.dev 普通模式地图数据](https://json.tarkov.dev/regular/maps)，中英名称来自 [地图中文](https://json.tarkov.dev/regular/maps_zh)、[地图英文](https://json.tarkov.dev/regular/maps_en)、[物品中文](https://json.tarkov.dev/regular/items_zh) 与 [物品英文](https://json.tarkov.dev/regular/items_en)。数据快照为 2026-12-27 UTC。社区数据与游戏更新可能不同步，不代表官方实时状态。源码许可与游戏内容的各自权利分开适用。
- 14 个场景另含夜间工厂、中心区 21+、中心区教程及暗区实验室 4 套变体。变体共用相应场景底图，独立读取各自点位。变体与本体合计 18 个数据集。
- 部分地标沿用英文店名。码头、破冰船和终点线部分地点取自对应区域某个靠近中心的实际生成点。跨地图转移点按地标归类。中文「终点线」为 End of the Line 的暂译。
- 高价值点位按物品种类人工筛选，包括实验室彩卡、比特币、LEDX、显卡、情报、军用电子部件等可能刷新点及保险箱。相邻且同层、相距 4 米以内、高差不足 2.3 米的散落物候选点可合并成一处。以实际候选点中最靠近组中心者标示位置。名称与详情列出候选，不承诺一定出现，也不代表实时售价排名。
- Boss 和邪教徒祭司按已知活动区标注。每区选靠近中心的实际候选位置，共用位置的首领合并显示。Partisan、迷宫的 Shadow of Tagilla 等未提供固定坐标，不额外编造点位。码头没有常规撤离点记录，终点线暂无散落物或容器数据。暗区实验室、教程和少数变体的独立数据存在缺口。
- 楼层由高度范围和区域边界推算，露天坡地、跨层地点或未覆盖楼层可能需要对照其他视图。少数紧邻底图边缘外的撤离或转移点放在图边并标明。明显落入其他地图或远离底图的异常记录已排除，包括中心区内混入的松林酒店、UN 路障和 Scav 地堡。部分载具、共用与阵营撤离点位置重合，能否使用以当局为准。
