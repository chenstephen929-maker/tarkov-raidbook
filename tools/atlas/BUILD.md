# 地图重建

在独立目录放置 download.py、atlas.py、names.py、build.py 和 SOURCES.md。Python 3.10 以上，安装 requests。两条命令依次为 `python download.py` 与 `python build.py`。产物在 maps 目录。只把该目录放到静态站点，保留其中的署名与许可文件。

下载器缓存 sources 目录中的公开数据。加 `--refresh` 会重新读取普通模式的最新社区数据；底图和地图参数的 GitHub 版本固定，升级时需同步校验范围、图层与源许可。重新构建前请备份自己调整过的产物。场景和变体以 id 关联，gameId 为 Tarkov.dev 游戏标识。transform 数组为 [a,b,c,d,e,f]，百分数横坐标是 a × x + b × z + c，纵坐标是 d × x + e × z + f。世界坐标的 y 为高度，floor 为从 0 开始的 floors 下标或空值。
