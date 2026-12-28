"""Short Simplified Chinese callouts for the offline atlas. English retained for search."""
def pairs(names,translations):
    return dict(zip(names.split('|'),translations.split('|'),strict=True))
LABEL={}
LABEL.update(pairs('Big Red|Dorms|New Gas|Old Gas|Fortress|Crackhouse|Streamer House|Main Bridge|Sniper Hill|Storage|Trailer Park|Junk Bridge|Repair Shop|Sniper Ridge|Old Construction|Skeleton|Warehouse 3|Depot|Warehouse 7|Military Checkpoint|Bus Station|Warehouse 4|Powerline Tower|Warehouse 17',
                   '大红仓|宿舍区|新加油站|老加油站|要塞|情报楼|主播楼|主桥|狙击山|仓储区|拖车停车场|废料桥|修理厂|狙击山脊|旧工地|骨架楼|3 号仓库|货场|7 号仓库|军事检查站|公交车站|4 号仓库|电塔|17 号仓库'))
LABEL.update(pairs('Office Building|Main Office|Breach Room|Locked Office|North Stairs|South Stairs|Sky Bridge|Connector|Locker Rooms|Sinks|Hole|Platform|Servers|Med Tent|Silos|Heli Crash|Pit|Underground Stash|Scav Bunker|Blue Containers|Wood Room|Glass Hall|Boilers|Pumping Station|East Halls|Forklifts|Rafters',
                   '办公楼|主办公室|破门房|上锁办公室|北楼梯|南楼梯|天桥|连接通道|更衣室|洗手池|破洞|平台|服务器区|医疗帐篷|筒仓|直升机残骸|地坑|地下藏匿处|Scav 地堡|蓝色集装箱|木材房|玻璃走廊|锅炉区|水泵站|东走廊|叉车区|厂房横梁'))
LABEL.update(pairs('Primorsky Ave.|Kilmov St.|Nikitskaya St.|Verhnyaya St.|Malevecha St.|Chekannaya St.|Nizhnyaya St.|Razvedchikov St.|Zmejskij Alley|Kamchatskaya St.|Kilmov Shopping Mall|Beluga|Cardinal Apartments|Construction|Lexos|Sparja Grocery|Cinema|Shestyorochka|Pinewood Hotel|Teppakot / Koener|Concordia|Cardinal Bank|LERM Expo|Sparja Express|Burger Spot|Post Office|Pharmacy 1|Office|Corner Restaurant|Pharmacy 2|Pharmacy 3|Tarbank|School|Vet Clinic|Hive|Family Market|Marked Hotel|South Hotel|Abandon Factory|Diner|Primorskij 49|Prestigio Cafe|Bilbo Coffee',
                   '滨海大道|克利莫夫街|尼基茨卡亚街|上街|马列维奇街|切坎纳亚街|下街|侦察兵街|蛇巷|堪察加街|克利莫夫商场|白鲸餐厅|红衣主教公寓|建筑工地|LexOs 车行|Sparja 超市|电影院|六号超市|松林酒店|Teppakot 商店|协和公寓|红衣主教银行|LERM 展馆|Sparja 便利店|汉堡店|邮局|药店 1|办公楼|街角餐厅|药店 2|药店 3|塔科夫银行|学校|兽医诊所|蜂巢|家庭超市|符号酒店|南部酒店|废弃工厂|餐馆|滨海大道 49 号|Prestigio 咖啡厅|Bilbo 咖啡厅'))
LABEL.update(pairs('TerraGroup|Skyside|Fusion|Empire|Capital Insight|Nakatani|Elemental Global|Oasis|ASAP Winery|GAGRIN Hotel|M Showroom|Science Office',
                   '泰拉集团|Skyside 大厦|Fusion 大楼|帝国大楼|资本洞察大厦|中谷大厦|Elemental 国际|绿洲|ASAP 酒庄|加加林酒店|M 展厅|科研办公室'))
LABEL.update(pairs('Power Station|Go Kart|Four Camp|Cargo Containers|Wall Break|Ramps|Oli Tower|Idea Tower|Scav Camp|Highway Construction|Garage A|Garage B|Garage C|Garage D|Book Store|Dino Clothes|EMERCOM|Sports|Arena|Urban Clothes|Fashion Store|АПТЕКА|ЗАКРЫТО НА РЕМОНТ|МУЗЕЙ ИСТОРИИ|СКОРО ОТКРЫТИЕ',
                   '发电站|卡丁车场|四人营地|货运集装箱|围墙缺口|坡道|OLI 塔|IDEA 塔|Scav 营地|公路工地|A 区车库|B 区车库|C 区车库|D 区车库|书店|恐龙服装店|紧急情况部医疗站|运动用品店|竞技场店|都市服装店|时装店|药店|装修区|历史博物馆|即将开业店铺'))
LABEL.update(pairs('Parking|Vestibules #1|Vestibules #2|Main Working Area|Negotiation Room|Infirmary Lvl 1|Test Room|Server Room|Warehouse Tunnels|Warehouse|Warehouse Gate|Lecture Hall|Recreation Area|Gym|Men\'s Locker Room|Women\'s Locker Room|Boiler Room|Security Barracks|Reception|Administrative Office|Security Office|Security #1|Security #2|Conference Room|Cafeteria|Offices #1|Offices #2|Infirmary Lvl 2|Sterile Laboratory|Control Room|Corridor To Building #2',
                   '停车场|前厅 1|前厅 2|主工作区|谈判室|一层医务室|武器测试室|服务器机房|仓库隧道|仓库|库房大门|报告厅|休息区|健身房|男更衣室|女更衣室|锅炉房|安保营房|前台|行政办公室|安保办公室|安保区 1|安保区 2|会议室|食堂|办公区 1|办公区 2|二层医务室|无菌实验室|控制室|通往 2 号楼的走廊'))
LABEL.update(pairs('Train Yard|Drug Lab|Water Treatment|Plant 1|Plant 2|Plant 3|Pipes|Gunner Nest|Island|Cabins|Cottages|Convenience|Red Brick|Hillside|Boathouses|Dead Tree|Pikes Peak Resort|Grand Chalet|Tennis Court|Lightkeeper Island|Crash Site',
                   '铁路货场|制药实验室|水处理厂|1 号厂房|2 号厂房|3 号厂房|管道|机枪阵地|小岛|木屋|别墅|便利店|红砖房|山坡|船屋|枯树|派克峰度假村|大别墅|网球场|灯塔岛|坠机点'))
LABEL.update(pairs('K Buildings|White Queen|White Pawn|Black Bishop|White Bishop|White King|Black Knight|White Knight|White Rook|Train Station|Black Pawn|Barracks|E1 Bunkers|E2 Bunkers|д - Warehouse Bunkers|Garage|Mechanic|Gas Station|Shipping Yard|Dome|Tarmac',
                   'K 区仓库|白后楼|白兵楼|黑象楼|白象楼|白王楼|黑马楼|白马楼|白车楼|火车站|黑兵楼|兵营|E1 地堡|E2 地堡|仓储地堡|车库|维修厂|加油站|货运场|雷达球|停机坪'))
LABEL.update(pairs('Resort|Weather Station|Radio Tower|Swamp|Village|Tank Bridge|Pier|Scav Island|Bus Stop|Bunker|Crane|Scav Farm|West Wing|East Wing|Admin|Sawmill|Scav Town|Old Sawmill|Cultist Village|USEC Camp|Military Camp|Ponds|Checkpoint|Shack|Lumber|Jaeger\'s Camp|Sniper Rock|Convoy',
                   '疗养院|气象站|无线电塔|沼泽|村庄|坦克桥|码头|Scav 岛|公交站|地堡|起重机|Scav 农场|西楼|东楼|行政楼|锯木厂|Scav 村庄|旧锯木厂|邪教村|USEC 营地|军事营地|池塘|检查站|小屋|木材堆|耶格营地|狙击岩|车队'))
LABEL.update(pairs('Any scav spawn|New Gas Station|Stronghold|Lumber Mill|Northwest Scav Bunker|Chalet|Greenhouses|Storage Bunker|Center|Car Dealership|Klimov Shopping Mall|Ministry of the Interior Academy|2ScavPort29|Mash_t1|RoomsFour|RoomsThird|RoomsThirdKitchen|Armory|GreenOffice|Hangar Gate|Parking Gate|Upper|Tagilla',
                   'Scav 活动范围|新加油站|要塞|锯木厂|西北 Scav 地堡|别墅|温室|仓储地堡|中央区域|车行|克利莫夫商场|内务部学院|港口区域|轮机舱|四层舱室|三层舱室|三层厨房|军械库|绿色办公室|机库大门|停车场大门|上层|活动区域'))
LABEL.update(pairs('UN Dorms V-Ex|Village Ford|Abandoned UN Post|UN Bridge V-Ex|Passage to Shoreline|UN Road to North V-Ex|Power plant transformer|Exit to Railway|Roadside Pipeline|UN Power Station V-Ex|Sewer River|UN Primorsky V-Ex|UN Police Cordon V-Ex|Meat Truck Hatch|Flooded Basement|Povodyr\'s Path|Povodyr\'s key|Alarm Switch|Sealed Door',
                   '联合国宿舍载具撤离点|村庄浅滩|废弃联合国哨站|联合国桥头载具撤离点|前往海岸线的通道|联合国北方公路载具撤离点|发电站变压器|通往铁路的出口|路旁输油管|联合国发电站载具撤离点|下水道河流|联合国滨海大道载具撤离点|联合国警方封锁线载具撤离点|运肉车舱门|积水地下室|引路人小径|引路人的钥匙|警报开关|密封门'))
LABEL.update(pairs('Fire Trap Switch|Toxic Pool Trap Switch|Shotgun Trap Switch|Toxic Puddle Trap Switch|Steam Trap Switch',
                   '火焰陷阱开关|毒池陷阱开关|霰弹枪陷阱开关|毒液陷阱开关|蒸汽陷阱开关'))
def tr(s):return LABEL.get(s,s)
