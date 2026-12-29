'use strict';
const $=q=>document.querySelector(q), $$=q=>[...document.querySelectorAll(q)];
const paths={
 turnLeft:"M3 4v6h6M3.5 10A9 9 0 1 1 5 18",
 turnRight:"M21 4v6h-6m5.5 0A9 9 0 1 0 19 18",
 angle:"M3 19h18M3 19 18 4M12 10a13 13 0 0 1 4 9",
 map:"M3 5 9 3l6 2 6-2v16l-6 2-6-2-6 2z M9 3v16m6-14v16",
 tasks:"M8 5H5v16h14V5h-3M9 3h6v4H9z M8 13l3 3 5-5",
 market:"m3 4 10 0 8 8-9 9-9-9z M8 8h.01 M8 7a1 1 0 1 0 .01 0",
 help:"M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4.5 2.6Q12 12.2 12 14M12 17h.01",
 search:"M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0 M16 16l5 5", down:"m6 9 6 6 6-6",
 extract:"M11 4H4v16h7 M10 12h11m-5-5 5 5-5 5",
 boss:"M9 21v-3H6v-3A8 8 0 1 1 18 15v3h-3v3z M9 10a1 1 0 1 0 .01 0 M15 10a1 1 0 1 0 .01 0 M12 14h.01",
 key:"M14 14a6 6 0 1 0-4-4l-7 7v4h4v-3h3v-2z M16 8h.1",
 loot:"M2 9l5-6h10l5 6-10 12zM2 9h20M12 3 8 9l4 12 4-12-4-6",
 landmark:"M12 22S4 14 4 10a8 8 0 0 1 16 0c0 4-8 12-8 12z M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
 plus:"M5 12h14M12 5v14", minus:"M5 12h14", close:"M5 5l14 14 M5 19 19 5",
 fit:"M12 2v3m0 14v3M2 12h3m14 0h3 M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
 expand:"M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6", star:"m12 2 3 6.5 7 .9-5 5 1 7-6-3.4-6 3.4 1-7-5-5 7-.9z",
 layers:"M2 7l10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5", clock:"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2",
 user:"M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21v-2a8 6 0 0 1 16 0v2",
 check:"m4 12 5 5L20 6", book:"M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
 box:"m2 7 10-5 10 5v10l-10 5-10-5z M2 7l10 5 10-5M12 12v10M7 4.5l10 5"
};
function ic(k,n=18){return '<svg width="'+n+'" height="'+n+'" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'}
const e=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;').replace(/>/g,'&gt;');
const lower=s=>String(s||'').toLowerCase().replace(/\s/g,'');
const read=(k,d)=>{try{return JSON.parse(localStorage['rb:'+k])??d}catch{return d}};
const save=(k,v)=>{try{localStorage['rb:'+k]=JSON.stringify(v)}catch{toast('浏览器无法保存，本次更改仅在当前页面有效')}};
const el=$('#app'),dlg=$('#modal');
let mode=read('mode','pvp'),page,atlas=[],maps=[],allTasks=[],trade=[],story=[],prices,epoch=0,timeout;
let done=read('done',{}),stars=read('stars',{}),mapid=read('map','customs'),selected=null,guide=null,floor=0,zoom=1,dx=0,dy=0;
const storedTracks=read('tracked',{}),tracked={};
if(!['pvp','pve'].includes(mode))mode='pvp';
for(const k of ['pvp','pve']){
 tracked[k]=[...new Set(Array.isArray(storedTracks[k])?storedTracks[k].filter(id=>typeof id==='string'&&id):[])];
}
tracked.numbers={pvp:storedTracks.numbers?.pvp,pve:storedTracks.numbers?.pve};
let taskReturn,trackingLoad;
const names={map:'战术地图',tasks:'任务攻略',market:'物品行情'};
const tags={extract:['撤离点','#59e2ac'],boss:['Boss 出没','#ff7068'],loot:['高价值物资','#ffc261'],key:['钥匙房','#c59afe'],landmark:['地标','#8acbff'],tasks:['任务目标','#ffe8bd']};
const visible=read('layers',{extract:true,boss:true,key:true,landmark:true,loot:true});
function toast(s){$('#toast').textContent=s;$('#toast').classList.add('show');clearTimeout(timeout);timeout=setTimeout(()=>$('#toast').classList.remove('show'),3000)}
function modal(s,cls=''){dlg.className=cls;dlg.innerHTML='<button class="icon x" data-act="close" aria-label="关闭">'+ic('close')+'</button>'+s;dlg.showModal();dlg.scrollTop=0}
const label=(k,label,action)=>'<button class="icon" data-act="'+action+'" title="'+label+'" aria-label="'+label+'">'+ic(k,20)+'</button>';
function link(url,name){return /^https:\/\//.test(url)?'<a class="link" href="'+e(url)+'" target="_blank" rel="noopener noreferrer">'+e(name)+'</a>':''}
const byId=id=>maps.find(m=>m.id===id)||maps.find(m=>m.base===id),mn=id=>byId(id)?.name||id;
// 同一个 URL 共用进行中的请求，失败后允许重试。
const resources=new Map(),offline=globalThis.raidbookOffline;
function cached(url,load){
 if(!resources.has(url))resources.set(url,load().catch(err=>{resources.delete(url);throw err}));
 return resources.get(url)
}
function json(url,validate){
 return cached(url,async()=>{
  let result;
  if(offline)result=offline.data[url.split('?')[0]];
  else{
   const r=await fetch(url);
   if(!r.ok)throw Error(url+' '+r.status);
   result=await r.json()
  }
  if(!result||validate&&!validate(result))throw Error('资料与地图不匹配 '+url);
  return result
 })
}
function baseImage(url){
 return cached(url,()=>new Promise((resolve,reject)=>{
  const img=new Image();
  img.id='base';img.draggable=false;
  img.onload=()=>resolve(img);
  img.onerror=()=>reject(Error('底图加载失败 '+url));
  img.src=url
 }))
}
function search(id,hint,q){return '<label class="search">'+ic('search')+'<input id="'+id+'" type="search" placeholder="'+hint+'" aria-label="'+hint+'" value="'+e(q)+'"></label>'}
function segment(obj,value,key){return '<div class="segment">'+Object.entries(obj).map(([k,v])=>'<button data-'+key+'="'+k+'" class="'+(value===k?'active':'')+'">'+v+'</button>').join('')+'</div>'}
function selector(id,options,value){return '<label class="select"><select aria-label="'+e(options[0][1])+'" id="'+id+'">'+options.map(([i,n])=>'<option value="'+e(i)+'" '+(i===value?'selected':'')+'>'+e(n)+'</option>').join('')+'</select>'+ic('down',15)+'</label>'}
function fmt(t){if(!t)return '暂无记录';const d=new Date(t);return Number.isNaN(+d)?'暂无记录':d.toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false})}
const has=(k,id)=>!!k[mode+':'+id];
function flip(k,obj,id){const a=mode+':'+id;if(obj[a])delete obj[a];else obj[a]=true;save(k,obj)}
function go(p){dlg.close();if(location.hash==='#'+p)render();else location.hash=p}
function loadTracking(){
 if(trackingLoad)return trackingLoad;
 if(globalThis.tracking)return Promise.resolve(globalThis.tracking); // 便携版已内嵌
 const script=document.createElement('script'),style=document.createElement('link');
 script.src='tracking.js';style.rel='stylesheet';style.href='tracking.css';
 const load=node=>new Promise(resolve=>{
  node.onload=()=>resolve(true);node.onerror=()=>resolve(false);document.head.append(node)
 });
 trackingLoad=Promise.all([load(style),load(script)]).then(results=>{
  if(results.every(Boolean)&&globalThis.tracking)return globalThis.tracking;
  script.remove();style.remove();delete globalThis.tracking;trackingLoad=null;
  throw Error('任务追踪资源加载失败')
 });
 return trackingLoad
}
function mountTracking(toggle=false){
 if(!globalThis.tracking&&!toggle&&!tracked[mode]?.length)return;
 const host=st;
 loadTracking().then(api=>{
  if(st===host&&host.isConnected)api.mount(toggle)
 }).catch(()=>{if(host.isConnected)toast('任务追踪加载失败，点击「任务追踪」重试')})
}
$('#help').innerHTML=ic('help',20);
$('#nav').innerHTML=Object.entries(names).map(([k,n])=>'<a href="#'+k+'" id="nav-'+k+'">'+ic(k,19)+n+'</a>').join('');

let cur,normalMarkers=[],locSearch='',mapFav=false,listOpen=false,chosen=null,fitW,fitH,w,h,scale0,st,pending=false;
let layerEpoch=0,mapReady=false,popupMarker=null,popupSaved=false;
let want3D=read('mapView','2d')==='3d',relief=null,elevation=null,viewEpoch=0;
let bearing=0,tilt=0,axes=[1,0,1,0],viewScale=1;
const initialBearing=-18,initialTilt=43;
let savedOrbit=null,pendingFocus=null;

// 正交相机以地图中心为原点。普通点、任务标记、搜索定位与 WebGL 使用同一套投影。
function mapOffset(m,magnification=zoom){
 const [c,s,ct,sinTilt]=axes,k=magnification*viewScale;
 const x=(m.x/100-.5)*fitW,y=(m.y/100-.5)*fitH;
 return {x:(x*c-y*s)*k,y:((x*s+y*c)*ct-(elevation?.(m)||0)*scale0*sinTilt)*k}
}
function screenPoint(m){
 const p=mapOffset(m);
 return {x:w/2+dx+p.x,y:h/2+dy+p.y}
}
function setCamera(angle,pitch){
 // 逆投影屏幕中心，避免放大后旋转、切换视图时跳回地图中心。
 const [c,s,ct]=axes,x=(dx*c+dy*s/ct)/viewScale,y=(-dx*s+dy*c/ct)/viewScale;
 bearing=(angle%360+540)%360-180;tilt=pitch;
 const a=bearing*Math.PI/180,b=tilt*Math.PI/180;
 const ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b);
 axes=[ca,sa,cb,Math.sin(b)];
 viewScale=1;
 if(elevation){
  const a0=Math.abs(initialBearing)*Math.PI/180,c0=Math.cos(a0),s0=Math.sin(a0);
  viewScale=Math.min((w-44)/(fitW*c0+fitH*s0),Math.max(80,h-126)/((fitH*c0+fitW*s0)*Math.cos(initialTilt*Math.PI/180)));
  $('#bearing').textContent=Math.round(bearing)+'°';
  $('#angle').textContent=tilt.toFixed(0)+'°'
 }
 dx=(x*ca-y*sa)*viewScale;dy=(x*sa+y*ca)*cb*viewScale
}
function orbit(angle,pitch=tilt){
 if(!elevation)return;
 setCamera(angle,Math.max(12,Math.min(72,pitch)));queuePaint()
}
function setDepth(sample){
 if(elevation)savedOrbit=[bearing,tilt];
 elevation=sample;
 st.dataset.view=sample?'3d':'2d';
 $('#relief').hidden=!sample;
 $('#orbit').hidden=!sample;
 $('#viewState').hidden=true;
 if(cur.schematic)$('#densityNote').textContent=sample?'高度表示点位密度 · 无建筑底图':'坐标示意图 · 无建筑底图';
 setCamera(...(sample?(savedOrbit||[initialBearing,initialTilt]):[0,0]));
 if(sample&&pendingFocus){
  const focus=pendingFocus;pendingFocus=null;focus()
 }
 for(const button of $$('#projection [data-view]'))button.setAttribute('aria-pressed',button.dataset.view===st.dataset.view)
}
function fallback(){
 viewEpoch++;pendingFocus=null;
 want3D=false;save('mapView','2d');
 relief?.dispose();relief=null;
 $('#relief').replaceWith($('#relief').cloneNode(false));
 setDepth(null);paint();
 toast('3D 暂不可用，已切回 2D。请检查浏览器图形加速或重新加载。')
}
function loadRelief(){
 if(globalThis.raidRelief)return Promise.resolve(globalThis.raidRelief);
 return cached('relief.js',()=>new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  script.src='relief.js';
  script.onload=()=>globalThis.raidRelief?resolve(globalThis.raidRelief):reject(Error('3D'));
  script.onerror=()=>{script.remove();reject(Error('3D'))};
  document.head.append(script)
 }))
}
async function applyView(){
 const id=++viewEpoch,stage=st;
 if(!want3D){
  pendingFocus=null;setDepth(null);paint();return
 }
 if(!mapReady||elevation)return;
 const map=cur,n=floor;
 $('#viewState').hidden=false;
 try{
  const [api,data]=await Promise.all([loadRelief(),json('maps/relief/'+map.base+'.json',
   d=>d.id===map.base&&d.layers?.length===map.floors.length&&
    d.layers.every((l,i)=>offline||map.floors[i].image.endsWith('?v='+l.svg)))]);
  if(id!==viewEpoch||stage!==st)return;
  const canvas=$('#relief');
  relief??=api.create(canvas,()=>{if(canvas.isConnected)fallback()});
  setDepth(relief.load(map,data,n,$('#base')));
  paint()
 }catch(err){
  if(id===viewEpoch&&stage===st){console.warn('3D 地图不可用',err);fallback()}
 }
}
const pinNodes=new Map(),pinOrder=['boss','landmark','extract','key','loot'];
const tips={customs:'先记住河、桥和红仓库三个地标。过桥前先找好对岸掩体，宿舍区交火频繁，可以绕行。','ground-zero':'沿主干道辨认楼名和路口。先确认能用的撤离点，再进楼找任务物品。',woods:'先找湖边、锯木厂和山脊定位。地图边缘有雷区，留意警告牌。',interchange:'先确认商场内外与楼层。停车场较暗，记住进楼的扶梯和出口。',factory:'先记住所在楼层和铁门编号。地下通道可以绕开部分交火区。'};
function releaseMap(){
 viewEpoch++;relief?.dispose();relief=elevation=null;
 savedOrbit=pendingFocus=null;
 axes=[1,0,1,0];viewScale=1;
 // 缓存中保留的是图片元素。先断开父节点，避免它连带保留整棵旧地图 DOM。
 st?.querySelector('#base')?.remove();
 globalThis.tracking?.unmount();
 st=null;mapReady=false;normalMarkers=[];pinNodes.clear();popupMarker=chosen=null
}
function mapPage(){
 releaseMap();
 cur=byId(mapid)||maps[0];mapid=cur.id;
 if(!cur.floors?.[floor])floor=0;
 const fs=cur.floors||[];
 el.innerHTML=`<div id="mapview"><aside id="side">
 <div class="maphead"><div class="eyebrow">作战区域</div><button id="choose" data-act="choose"><strong>${e(cur.name)}</strong> <span>${e(cur.nameEn)}</span>${ic('down',19)}</button>
 <div class="stats">${cur.duration?ic('clock',15)+e(cur.duration)+' 分钟':''} ${cur.players?ic('user',15)+e(cur.players)+' 人':''}</div></div>
 <div class="asidebody">${search('loc','搜索地名、钥匙、撤离点',locSearch)}
 <div id="filters"></div><div id="matches"></div></div>
 <div class="tip"><b>${ic('book',16)} 新手提示</b><p>${e(tips[cur.base]||'每局可用出口不同。按两次 O 确认本局可用撤离点，再检查是否需要钥匙、费用或其他条件。')}</p></div>
 <div class="sidefoot"><button data-act="atlasinfo">${ic('help',16)} 地图说明与来源</button>${link(cur.url,'原图参考')}</div>
 </aside><section id="stage" data-view="2d" aria-label="交互地图" tabindex="0">
 <div id="scene"></div><canvas id="relief" hidden aria-hidden="true"></canvas><div id="markers"></div><div id="layerState" role="status"></div>
 <div id="projection" role="group" aria-label="地图视角">
  <button data-view="2d" aria-pressed="true" title="俯视地图">${ic('map',16)}2D</button>
  <button data-view="3d" aria-pressed="false" title="立体示意图">${ic('box',16)}3D</button>
  <div id="orbit" hidden>
   ${label('turnLeft','向左旋转','turnLeft')}
   <button id="bearing" data-act="north" aria-label="恢复原图朝向" title="恢复原图朝向"></button>
   ${label('turnRight','向右旋转','turnRight')}
   <button data-act="tilt" aria-label="调整俯视角" title="调整俯视角">${ic('angle',16)}<span id="angle"></span></button>
  </div>
 </div>
 <div id="viewState" role="status" hidden>正在构建立体地图…</div>
 <div id="tools">${label('expand','切换全屏地图','expand')}<div>${label('plus','放大','in')}${label('minus','缩小','out')}${label('fit','复位','fit')}</div></div>
 <div class="mobiletools"><button data-act="layers">${ic('layers')} ${e(cur.name)} · 图层</button><button data-act="choose">换地图</button></div>
  <div id="mapnote"><button id="track-toggle" data-act="tracker" aria-expanded="false">${ic('tasks')} 任务追踪 ${ic('down',15)}</button>${cur.schematic?'<span id="densityNote">坐标示意图 · 无建筑底图</span>':''}</div>
 <div id="readout"></div>${fs.length>1?'<div id="floors">'+ic('layers',17)+selector('floor',fs.map((f,i)=>[i,i===0?'总览 · '+f.name:f.name]),floor)+'</div>':''}
 <div id="pop"></div></section></div>`;
 st=$('#stage');mapEvents();fit();if(w<600&&fitH<h*.55)scaleAt(Math.min(1.85,h*.52/fitH));
 $('#loc').disabled=true;
 $('#loc').oninput=ev=>{locSearch=ev.target.value;filters();paint()};
 if($('#floor'))$('#floor').onchange=ev=>{floor=Number(ev.target.value);chosen=null;loadLayer()};
 loadLayer();
 // 有追踪记录的冷启动可并行读取本图任务，底图就绪前不绘制标记。
 if(tracked[mode].length&&!allTasks.length)mountTracking()
}
async function loadLayer(){
 viewEpoch++;pendingFocus=null;$('#viewState').hidden=true;
 if(elevation)setDepth(null);
 const n=++layerEpoch,stage=st,map=cur,layer=map.floors[floor],status=$('#layerState');
 const current=()=>n===layerEpoch&&stage.isConnected&&page==='map'&&map.id===mapid;
 mapReady=false;stage.setAttribute('aria-busy','true');
 $('#scene').replaceChildren();$('#markers').hidden=$('#pop').hidden=true;
 status.hidden=false;status.textContent='正在加载'+map.name+' · '+layer.name+'…';
 let data,img;
 try{
  [data,img]=await Promise.all([
   json(map.markersFile,x=>x?.id===map.id&&Array.isArray(x.markers)),
   baseImage(layer.image)
  ])
 }catch(err){
  if(!current())return;
  console.error(err);stage.setAttribute('aria-busy','false');
  status.innerHTML=`<span>${e(map.name)} · ${e(layer.name)} 加载失败</span><button class="primary" data-act="retryLayer">重试</button>`;
  return
 }
 // 点位、底图和图层必须属于最后一次选择，过期的响应只留在缓存中。
 if(!current())return;
 img.alt=map.name+'地图 · '+layer.name;$('#scene').replaceChildren(img);
 normalMarkers=data.markers;
 $('#markers').hidden=false;status.hidden=true;
 stage.setAttribute('aria-busy','false');mapReady=true;
 filters();
 $('#loc').disabled=false;
 mountTracking();
 paint();
 if(want3D)applyView()
}
const saveId=m=>mapid+'/'+(m.id||[m.type,m.x,m.y].join('_'));
function filters(){
 const q=lower(locSearch),ms=normalMarkers,only=mapFav||q||listOpen;
 $('#filters').innerHTML=`<div class="layerTitle"><b>地图图层</b><button data-act="toggle">${Object.values(visible).every(Boolean)?'全部隐藏':'全部显示'}</button></div>`+Object.keys(visible).map(k=>`<button class="layer ${visible[k]?'on':''}" data-layer="${k}" aria-pressed="${visible[k]}" style="--ink:${tags[k][1]}"><i>${ic(k,17)}</i>${tags[k][0]} <small>${ms.filter(m=>m.type===k).length}</small><span class="switch"></span></button>`).join('')+`<button data-act="fav" class="layer fav ${mapFav?'on':''}"><i>${ic('star')}</i>只看收藏 <small>${ms.filter(m=>has(stars,saveId(m))).length}</small><span class="switch"></span></button>`;
 const hits=ms.filter(m=>(!mapFav||has(stars,saveId(m)))&&(!q||matches(m,q)));
 $('#matches').innerHTML=only?`<div class="layerTitle"><b>${hits.length} 个点位</b><button data-act="clearFind">清除</button></div>`+hits.map(m=>`<button data-target="${normalMarkers.indexOf(m)}" style="color:${tags[m.type][1]}">${ic(m.type,15)} <span>${e(m.name)}${m.floor!=null?' · '+e(cur.floors[m.floor]?.name):''}</span></button>`).join(''):'<button class="listbtn" data-act="list">'+ic('layers',16)+' 浏览全部 '+ms.length+' 个点位</button>';
 $('#side').classList.toggle('searching',!!only);
}
function matches(m,q){return lower([m.name,m.nameEn,m.detail,tags[m.type][0]].join(' ')).includes(q)}
function fit(keepSelection=false){
 if(!st||!st.isConnected)return;
 w=st.clientWidth;h=st.clientHeight;
 scale0=Math.min((w-44)/cur.width,(h-65)/cur.height);
 fitW=cur.width*scale0;fitH=cur.height*scale0;
 if(elevation)setCamera(keepSelection?bearing:initialBearing,keepSelection?tilt:initialTilt);
 if(keepSelection&&chosen){
  const p=mapOffset(chosen);dx=-p.x;dy=-p.y
 }else{zoom=1;dx=0;dy=0;chosen=null}
 paint()
}
function scaleAt(z,x=w/2,y=h/2){
 const nz=Math.max(.6,Math.min(36,z));
 dx=(dx-x+w/2)*nz/zoom+x-w/2;dy=(dy-y+h/2)*nz/zoom+y-h/2;zoom=nz;queuePaint()
}
function queuePaint(){if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;if(st?.isConnected)paint()})}
function focusPin(m,popup=true){
 if(!m)return;
 if(m.floor!=null&&m.floor!==floor&&cur.floors?.[m.floor]&&$('#floor')){floor=m.floor;$('#floor').value=floor;loadLayer()}
 zoom=Math.max(zoom,2.4);
 const center=()=>{const p=mapOffset(m);dx=-p.x;dy=-p.y};
 center();if(want3D&&!elevation)pendingFocus=center;
 chosen=popup?m:null;$('#mapview').classList.remove('drawer');paint()
}

function paint(){
 if(!mapReady||!st?.isConnected)return;
 const ww=fitW*zoom,hh=fitH*zoom,onlyTasks=globalThis.tracking?.onlyTasks;
 const [c,s,ct]=axes;
 const bx=(ww*Math.abs(c)+hh*Math.abs(s))*viewScale*.5+w*.32;
 const by=(hh*Math.abs(c)+ww*Math.abs(s))*viewScale*ct*.5+h*.32;
 if(onlyTasks)chosen=null;
 dx=Math.max(-bx,Math.min(dx,bx));dy=Math.max(-by,Math.min(dy,by));
 if(chosen){
  // 移动底图而非改写坐标，避免选中的点在缩放时跑出视口。
  const point=mapOffset(chosen),x=w/2+point.x,y=h/2+point.y;
  const padX=Math.min(w/4,chosen.type==='landmark'?94:82),padY=Math.min(h/3,72);
  dx=Math.max(padX-x,Math.min(dx,w-padX-x));dy=Math.max(padY-y,Math.min(dy,h-padY-y))
 }
 const left=(w-ww)/2+dx,top=(h-hh)/2+dy;
 const layer=$('#markers'),bounds={width:ww+'px',height:hh+'px',transform:`translate(${left}px,${top}px)`};
 if(elevation){
  relief.draw(w,h,w/2+dx,h/2+dy,scale0*zoom*viewScale,axes);
  Object.assign(layer.style,{width:'100%',height:'100%',transform:'none'})
 }else{
  Object.assign($('#scene').style,bounds);Object.assign(layer.style,bounds)
 }
 const q=lower(locSearch),grid=[],candidates=[];
 for(let i=0;!onlyTasks&&i<normalMarkers.length;i++){
  const m=normalMarkers[i];
  if(!tags[m.type])continue;
  const fav=has(stars,saveId(m)),prio=m===chosen?-5:fav?-1:pinOrder.indexOf(m.type);
  if(m!==chosen){
    if(q&&!matches(m,q)||mapFav&&!fav||!q&&!mapFav&&!visible[m.type])continue;
    if(floor!==0&&m.floor!=null&&m.floor!==floor)continue;
  }
  const {x,y}=screenPoint(m);
  if(x<0||x>w||y<0||y>h)continue;
  candidates.push({m,x,y,prio,i,fav})
 }
 // 用原始百分比定位。平移时只移动整层，图标与文字节点可以重复使用。
 const shown=new Set(),rest=[];
 function show({m,i,fav,x,y},offset=0,dot=false){
  let button=pinNodes.get(m);
  if(!button){
   button=document.createElement('button');
   button.dataset.pin=i;button.title=m.name;button.setAttribute('aria-label',m.name);
   button.style.setProperty('--ink',tags[m.type][1]);
   if(m.type==='landmark')button.textContent=m.name;else button.innerHTML=ic(m.type,17);
   pinNodes.set(m,button)
  }
  if(elevation||button.dataset.projection!=='2d'){
   button.style.left=elevation?x+'px':m.x+'%';button.style.top=elevation?y+'px':m.y+'%';
   button.dataset.projection=elevation?'3d':'2d'
  }
  const cls='pin '+(dot?'dot':m.type)+(m===chosen?' selected':'')+(fav?' saved':'');
  if(button.className!==cls)button.className=cls;
  const margin=offset?offset+'px':'';
  if(button.style.marginTop!==margin)button.style.marginTop=margin;
  if(!button.parentNode)layer.append(button);
  shown.add(button)
 }
 candidates.sort((a,b)=>a.prio-b.prio);

 for(const p of candidates){
   let {m,x,y}=p,land=m.type==='landmark',width=land?Math.min(165,m.name.length*14+13):29,height=land?23:29;
   const hit=(x,y)=>grid.some(g=>Math.abs(g.x-x)<(width+g.w)/2+2&&Math.abs(g.y-y)<(height+g.h)/2+2);
   if(hit(x,y)){
    if(land&&!hit(x,y-26)&&y>30){y-=26}
    else if(land&&!hit(x,y+26)&&y<h-30){y+=26}
    else{rest.push(p);continue}
   }
   grid.push({x,y,w:width,h:height});
   show(p,y-p.y)
 }
 for(const p of rest){
   if(grid.some(g=>Math.abs(g.x-p.x)<g.w/2+5&&Math.abs(g.y-p.y)<g.h/2+5))continue;
   grid.push({x:p.x,y:p.y,w:8,h:8});show(p,0,true)
 }
 for(const button of [...layer.children])if(!shown.has(button))button.remove();
 const readout=$('#readout'),percent=Math.round(zoom*100)+'%',hint=elevation?(cur.schematic?'高度表示点位密度':'示意高度 · 右键旋转'):rest.length?'放大查看密集点位':'拖动平移 · 滚轮缩放';
 if(!readout.firstChild)readout.innerHTML='<b></b><span></span>';
 if(readout.firstChild.textContent!==percent)readout.firstChild.textContent=percent;
 if(readout.lastChild.textContent!==hint)readout.lastChild.textContent=hint;
 popup();
 globalThis.tracking?.paint?.()
}
function popup(){
 const pop=$('#pop');pop.hidden=!chosen;if(!chosen)return;
 const m=chosen,t=tags[m.type],saved=has(stars,saveId(m));
 if(popupMarker!==m||popupSaved!==saved){
 popupMarker=m;popupSaved=saved;
 pop.innerHTML=`<button class="icon x" data-act="unselect" aria-label="关闭详情">${ic('close')}</button>
 <div class="row" style="color:${t[1]}">${ic(m.type)} ${t[0]} ${e(cur.floors?.[m.floor]?.name)}</div>
 <h3>${e(m.name)}</h3>${m.nameEn&&m.nameEn!==m.name?'<small>'+e(m.nameEn)+'</small>':''}<p>${e(m.detail)}</p>
 <button class="textbutton" data-act="savePin">${ic('star',15)} ${saved?'取消收藏':'收藏点位'}</button>
 ${m.itemIds?.length?'<button class="textbutton" data-act="value">查看物价</button>':''}`;
 }
 const {x:mx,y:my}=screenPoint(m),pw=pop.offsetWidth;
 const gap=m.type==='landmark'?Math.min(108,m.name.length*9+16):24;
 const beside=Math.max(mx,w-mx)>=pw+gap+8;
 pop.style.maxHeight=beside?'':Math.min(h*.7,Math.max(my,h-my)-34)+'px';
 const px=beside?mx+(mx>w/2?-pw-gap:gap):mx-pw/2;
 const py=beside?my-40:my+(my>h/2?-pop.offsetHeight-24:24);
 pop.style.left=Math.max(8,Math.min(w-pw-8,px))+'px';
 pop.style.top=Math.max(8,Math.min(h-pop.offsetHeight-8,py))+'px';
}
function chooser(){
 modal('<h2>选择地图</h2><div class="mapgrid">'+maps.map(m=>`<button class="thumb" data-map="${e(m.id)}" aria-current="${m.id===mapid}">
  <b>${e(m.name)}</b><small>${m.schematic?'坐标示意图':e(m.nameEn)}</small>
  <span class="preview" aria-hidden="true">${ic('map',25)}${m.thumbnail?`<img alt="" decoding="async" data-src="${e(m.thumbnail)}">`:''}</span>
 </button>`).join('')+'</div>','wide');
 // 原生 lazy 会提前拉取多屏图片。只在图像进入滚动区后赋值。
 if(!window.IntersectionObserver)return;
 const observer=new IntersectionObserver(entries=>{
  for(const {target:img,isIntersecting,intersectionRatio} of entries){
   if(!isIntersecting||!intersectionRatio||!dlg.open||!img.isConnected)continue;
   observer.unobserve(img);
   img.onload=()=>img.parentElement.classList.add('loaded');
   img.onerror=()=>img.remove();
   img.src=img.dataset.src
  }
 },{root:$('.mapgrid'),threshold:0.01});
 $$('.thumb img').forEach(img=>observer.observe(img));
 dlg.addEventListener('close',()=>observer.disconnect(),{once:true})
}
function mapEvents(){
 let last={},moving=false,prevDist=0,prevAngle=0;
 st.oncontextmenu=ev=>{if(elevation&&!ev.target.closest('#pop,#floors,#track-panel,#task-popup'))ev.preventDefault()};
 st.addEventListener('wheel',ev=>{if(ev.target.closest('#pop'))return;ev.preventDefault();const r=st.getBoundingClientRect();scaleAt(zoom*Math.exp(-Math.sign(ev.deltaY)*.22),ev.clientX-r.x,ev.clientY-r.y)},{passive:false});
 st.onpointerdown=ev=>{
  const rotate=elevation&&ev.button===2;
  if(!rotate&&ev.button>0||ev.target.closest('#pop,#floors,#projection')||
    ev.target.closest('button')&&!(rotate&&ev.target.closest('.pin')))return;
  st.setPointerCapture(ev.pointerId);last[ev.pointerId]=ev;moving=ev.button===2
 };
 st.onpointermove=ev=>{let old=last[ev.pointerId];if(!old)return;last[ev.pointerId]=ev;
 let v=Object.values(last),a=v[0],b=v[1];moving=true;
 if(b){
  const d=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY),r=st.getBoundingClientRect();
  const angle=Math.atan2(b.clientY-a.clientY,b.clientX-a.clientX)*180/Math.PI;
  if(prevDist){
   if(elevation)orbit(bearing+angle-prevAngle);
   scaleAt(zoom*d/prevDist,(a.clientX+b.clientX)/2-r.x,(a.clientY+b.clientY)/2-r.y)
  }
  prevDist=d;prevAngle=angle
 }
 else if(elevation&&(ev.buttons&2||ev.shiftKey))orbit(bearing+(ev.clientX-old.clientX)*.38,tilt+(ev.clientY-old.clientY)*.28);
 else{dx+=ev.clientX-old.clientX;dy+=ev.clientY-old.clientY;queuePaint()}};
 st.onpointerup=st.onpointercancel=ev=>{if(!last[ev.pointerId])return;delete last[ev.pointerId];prevDist=0;if(!moving){chosen=null;$('#mapview').classList.remove('drawer');paint()}};
 st.onkeydown=ev=>{
  if(ev.target!==st)return;
  if(ev.key==='+')scaleAt(zoom*1.35);if(ev.key==='-')scaleAt(zoom/1.35);if(ev.key==='Escape')fit();
  if(elevation&&ev.key.startsWith('Arrow')){
   ev.preventDefault();
   orbit(bearing+(ev.key==='ArrowRight'?10:ev.key==='ArrowLeft'?-10:0),tilt+(ev.key==='ArrowUp'?-5:ev.key==='ArrowDown'?5:0))
  }
 };
}
let group='story',query='',region='',trader='',statusFilter='';
function tasksPage(){
 const target=taskReturn;taskReturn=null;
 if(target){
  const t=allTasks.find(x=>x.id===target.id);
  if(t){selected=t.id;group=t.story?'story':'trade';query=region=trader=statusFilter=''}
  else toast('当前资料未收录该任务')
 }
 const traders=[...new Set(trade.map(t=>t.trader))];
 el.innerHTML=`<div class="tasksview"><aside id="catalog">
 ${segment({story:'主线剧情',trade:'商人任务'},group,'group')}
 ${search('seek','任务名、商人、物品或目标',query)}
 <div class="row opts">${selector('region',[['','所有地图'],...atlas.map(m=>[m.id,m.name])],region)}
 ${group==='trade'?selector('trader',[['','所有商人'],...traders.map(x=>[x,x])],trader):''}
 ${selector('progress',[['','全部进度'],['tracked','正在追踪'],['open','未完成'],['done','已完成'],['star','收藏']],statusFilter)}</div><div id="tasklist"></div></aside>
 <article id="detail"></article></div>`;
 $('#seek').oninput=ev=>{query=ev.target.value;tasklist(true)};
 $('#region').onchange=ev=>{region=ev.target.value;tasklist(true)};
 if($('#trader'))$('#trader').onchange=ev=>{trader=ev.target.value;tasklist(true)};
 $('#progress').onchange=ev=>{statusFilter=ev.target.value;tasklist(true)};
 tasklist();
 $('#tasklist .current')?.scrollIntoView({block:'nearest'});
 if(target&&target.id===selected){
  $('.tasksview').classList.add('reading');
  const step=$('#detail input[data-step="'+target.step+'"]')?.closest('.objective');
  if(step){step.classList.add('target-step');step.scrollIntoView({block:'center'})}
 }
}
function tasklist(reset=false){
 const q=lower(query);
 const list=(group==='story'?story:trade).filter(t=>
 (!trader||group==='story'||t.trader===trader)&&(!region||t.regions.some(a=>byId(a)?.base===region))&&
 (!statusFilter||(statusFilter==='tracked'?tracking.number(t.id):statusFilter==='star'?has(stars,t.id):has(done,t.id)===(statusFilter==='done')))&&
 (!q||t.search.includes(q)));
 if(statusFilter==='tracked')list.sort((a,b)=>tracked[mode].indexOf(a.id)-tracked[mode].indexOf(b.id));
 if(reset||!list.some(t=>t.id===selected)){
  selected=list[0]?.id;
  $('.tasksview').classList.remove('reading')
 }
 const l=$('#tasklist'),prev=l.scrollTop;
 l.innerHTML=`<div class="eyebrow">${list.length} 项 · ${mode==='pvp'?'PvP':'PvE'} 进度</div>`+list.map(t=>`<div class="task-line"><button data-task="${e(t.id)}" class="taskrow ${t.id===selected?'current':''}">
 <span class="badge">${has(done,t.id)?ic('check'):t.story?ic('book'):t.level?'Lv.'+t.level:ic('tasks')}</span>
 <span>${e(t.name)} ${has(stars,t.id)?'★':''}<small>${e(t.story?t.en:t.trader+' · '+(mn(t.regions[0])||'不限地点'))}</small></span></button>${tracking.trackButton(t,true)}</div>`).join('');
 l.scrollTop=reset?0:prev;
 detail(list.find(t=>t.id===selected))
}
function locButtons(o,i){
 return tracking.stepMaps(o).map(k=>{
  const count=tracking.project(o,byId(k)).length;
  return `<button class="loc" data-locate="${i}" data-mid="${e(k)}">${ic(count?'fit':'map',14)}${e(mn(k))} · ${count?count+' 处':'仅地图'}</button>`
 }).join('')
}
function itemB(a){return `<button class="loc" data-item="${e(a.id)}">${ic('market',14)}${e(a.name)}</button>`}
function detail(t){
 const panel=$('#detail');if(!t){panel.innerHTML='<div class="empty">没有匹配的任务，试试其他关键词或条件。</div>';return}
 const status={complete:'已完成',failed:'失败',active:'进行中',started:'已接受',availableForFinish:'可提交'};
 panel.innerHTML=`<div class="article">
 <button data-act="browse" class="mobile textbutton">切换任务</button>
 <div class="eyebrow">${e(t.trader)}　${t.story?'故事章节':(t.level?'等级 '+t.level+'　':'')+(t.xp?t.xp.toLocaleString()+' XP':'')+(t.kappa?'　Kappa':'')+(t.faction&&t.faction!=='Any'?'　'+e(t.faction):'')}</div>
 <div class="titlebar"><h1>${e(t.name)}</h1><button class="icon ${has(stars,t.id)?'marked':''}" data-act="starTask" aria-label="收藏任务">${ic('star',21)}</button><button class="primary" data-act="finish">${has(done,t.id)?'已完成 · 撤销':'标记完成'}</button></div>
 <span class="muted">${e(t.en)}</span>
 <div class="track-actions">${tracking.trackButton(t)}${t.regions.length?`<button class="loc" data-act="viewTask">${ic('map',16)} 在地图查看</button>`:'<small>不限地点或暂无地点资料</small>'}</div>
 <div class="brief">${(t.guide||[]).map(g=>'<p>'+e(g)+'</p>').join('')}${t.story?'<small>含剧情剧透。按当前分支选择目标，清单顺序不代表强制顺序。'+(t.wip?'本章资料仍在补充。':'')+'</small>':''}</div>
 ${t.requires?.length||t.conditions?.length?'<h3>解锁条件</h3>'+t.requires.map(a=>`<button class="loc" data-jump="${a.id}">${e(a.name)} · ${a.status.map(k=>e(status[k]||k)).join(' / ')}</button>`).join('')+(t.conditions||[]).map(c=>`<p>${e(c)}</p>`).join(''):''}
 ${(t.fail||[]).map(c=>`<p class="warn">${e(c)}</p>`).join('')}
 ${t.keys?.length?'<h3>相关钥匙</h3>'+t.keys.map(itemB).join(''):''}
 <h3>任务目标</h3>
 ${t.objectives.map((o,i)=>o.type==='section'?`<h3 class="branch">${e(o.text)}</h3>`:
 `<div class="objective"><input type="checkbox" aria-label="勾选目标" data-step="${i}" ${has(done,t.id+'/'+i)?'checked':''}><div>
 <b>${o.optional?'<em>可选</em> ':''}${e(o.text)}${o.count>1?' × '+o.count:''}</b>
 ${o.fir?'<small>需在战局中找到</small>':''}
 <div>${locButtons(o,i)}${(o.items||[]).slice(0,5).map(itemB).join('')}</div></div></div>`).join('')}
 ${t.regions.length&&!t.objectives.some(o=>o.mapIds.length||o.points.length)?'<h3>相关地图</h3>'+t.regions.map(k=>`<button class="loc" data-raid="view" data-mid="${e(k)}">${e(mn(k))} · 仅地图</button>`).join(''):''}
 ${t.rewards?.length?'<h3>物品奖励</h3>'+t.rewards.map(a=>`<span class="tag">${e(a.name)} × ${a.count}</span>`).join(''):''}
 <p class="footnote">标记表示搜索区域中心或可能出现的位置。无固定目标时请按游戏日志行动。${link(t.wiki,'查看 Wiki 图文攻略')}</p></div>`;
 panel.scrollTop=0
}
function chooseMap(id,keep=false){if(!byId(id))return;mapid=id;save('map',id);if(!keep)guide=null;locSearch='';mapFav=false;listOpen=false;floor=0;go('map')}
let mq='',sort='avg',cat='',favorites=false,subset=null,currentPage=1;const M={pve:'PvE',pvp:'PvP'};
function money(n){return n>0?Math.round(n).toLocaleString('zh-CN')+' ₽':'—'}
function priceOf(v){return v?.noFlea?'禁售':money(v?.last)}
function picture(x){return `<span class="pic">${ic('box',22)}${x.icon&&(!offline||navigator.onLine)?`<img alt="" src="${e(x.icon)}" referrerpolicy="no-referrer" loading="lazy">`:''}</span>`}
function market(){
 const cats=[...new Set(prices.items.map(r=>r.category))].sort((a,b)=>a.localeCompare(b,'zh'));
 const recent=fmt(prices.updated[mode]);
 el.innerHTML=`<section class="market"><div class="marketTop"><div class="titlebar"><h1>物品行情</h1><small>${M[mode]} · 最近扫描 ${recent}</small><button class="primary" data-act="sync">更新跳蚤价</button></div>
 <div class="row filters">${search('itemSearch','输入物品中英文或简称',mq)}${selector('cat',[['','全部分类'],...cats.map(k=>[k,k])],cat)}${selector('sort',[['avg','24h 均价优先'],['last','最新低价优先'],['slot','每格价值优先'],['trader','商人回收优先']],sort)}<button data-act="favItems" class="icon ${favorites?'marked':''}" aria-label="只看收藏" title="只看收藏">${ic('star',20)}</button></div>
 <div id="explanation"></div></div><div class="tablewrap"><table><thead><tr><th>物品名称</th><th class="${mode==='pvp'?'focus':''}">PvP 低价</th><th class="${mode==='pve'?'focus':''}">PvE 低价</th><th>${M[mode]} 24h 均价</th><th>商人回收</th><th>单件每格</th><th></th></tr></thead><tbody></tbody></table><div id="pager"></div></div></section>`;
 $('#itemSearch').oninput=ev=>{mq=ev.target.value;subset=null;marketList()};
 $('#cat').onchange=ev=>{cat=ev.target.value;marketList()};
 $('#sort').onchange=ev=>{sort=ev.target.value;marketList()};
 marketList();
}
function unit(x){return Math.max(x[mode]?.last||0,x[mode]?.trader||0)/(x.slots||1)}
function marketList(n=1){
 const query=lower(mq),limit=50,rank=x=>sort==='slot'?unit(x):x[mode]?.[sort]||0;
 const rows=prices.items.filter(x=>(!subset||subset.includes(x.id))&&(!cat||x.category===cat)&&(!query||x.search.includes(query))&&(!favorites||has(stars,x.id))).sort((a,b)=>rank(b)-rank(a));
 const end=Math.max(1,Math.ceil(rows.length/limit));n=Math.min(n,end);currentPage=n;
 $('#explanation').innerHTML=`${subset?'<button class="textbutton" data-act="allItems">清除点位筛选</button>':''} ${rows.length.toLocaleString()} 件 · 低价为最近扫描的最低卢布挂单，未扣手续费。${Date.now()-Date.parse(prices.updated[mode])>86400000?'快照已超过一天，建议更新。':''}`;
 $('tbody').innerHTML=rows.slice((n-1)*limit,n*limit).map(x=>`<tr data-item="${x.id}"><td><button class="itemname" data-item="${x.id}">${picture(x)}<span>${e(x.name)}<small>${e(x.shortEn)} · ${x.slots} 格</small></span></button></td>${['pvp','pve'].map(k=>`<td class="${mode===k?'focus':''}">${priceOf(x[k])}</td>`).join('')}<td>${money(x[mode]?.avg)}</td><td>${money(x[mode]?.trader)}</td><td>${money(unit(x))}</td><td><button class="icon ${has(stars,x.id)?'marked':''}" data-favitem="${x.id}" title="收藏物品" aria-label="收藏物品">${ic('star')}</button></td></tr>`).join('');
 $('#pager').innerHTML=rows.length?`<button class="loc" data-num="${n-1}" ${n===1?'disabled':''}>上页</button> 第 ${n} / ${end} 页 <button class="loc" data-num="${n+1}" ${n===end?'disabled':''}>下页</button>`:'没有匹配的物品，试试更短的名称。';
 $('.tablewrap').scrollTop=0
}
function itemInfo(id){
 const x=prices.items.find(a=>a.id===id);if(!x)return toast('该任务物品没有市场资料');
 modal(`<div class="row">${picture(x)}<div><h3>${e(x.name)}</h3><small>${e(x.en)}</small></div></div><p>${e(x.category)} · 占 ${x.slots} 格 · 堆叠上限 ${x.stack}</p>
 <div class="compare">${['pvp','pve'].map(k=>{const v=x[k];return `<section><b>${M[k]}</b><h2>${priceOf(v)}</h2>
 <small>${v?.noFlea?'不可上架':'最近最低 · '+fmt(v?.updated)}</small><p>24h 均价　${money(v?.avg)}</p><p>商人回收　${money(v?.trader)}</p><small>${e(v?.traderName)} ${v?.level?'· 跳蚤 Lv.'+v.level:''}</small></section>`}).join('')}</div><p>每格价值取当前模式下商人价与跳蚤低价中的较高值，除以单件格数。耐久、税费和解锁状态会影响实际收入。</p><button data-favitem="${x.id}" class="primary">${has(stars,id)?'取消收藏':'收藏物品'}</button>`);
}
async function sync(btn){
 btn.disabled=true;btn.textContent='正在更新…';
 const done=await Promise.all(['pvp','pve'].map(async k=>{
 try{
 const url=`https://json.tarkov.dev/${k==='pvp'?'regular':'pve'}/prices`,res=await fetch(url,{signal:AbortSignal.timeout(15000)}),raw=(await res.json()).data.prices;
 if(!res.ok||Object.keys(raw).length<300)throw Error();
 let updated=0;
 for(const x of prices.items){
  const a=raw[x.id]?.RUB,v=x[k];
  if(!v||v.noFlea||!(a?.lastLowPrice>0)||!(Date.parse(a.lastScan)>=(Date.parse(v.updated)||0))) continue;
  v.last=+a.lastLowPrice;v.avg=a.avg24hPrice>0?+a.avg24hPrice:null;v.updated=a.lastScan;updated++;
  if(Date.parse(v.updated)>Date.parse(prices.updated[k]))prices.updated[k]=v.updated
 }
 return updated>0
 }catch{return false}
 }));
 if(page==='market')market();
 toast(done.every(Boolean)?'已核对 PvP 与 PvE 跳蚤报价':done.some(Boolean)?'仅更新了 '+M[done[0]?'pvp':'pve']+'，另一模式沿用快照':'暂未获得更新的报价，保留本地快照')
}
function help(){
 modal(`<h2>撤离手册</h2><p>为《逃离塔科夫》新手准备的非官方局外工具，不连接游戏。右上角切换 PvP / PvE，任务追踪、进度与收藏按模式分别保存在本浏览器。</p>
 <h3>2D 与 3D</h3><p>在地图下方切换视角。3D 下右键拖动可旋转和调整倾角，也可以用方向键或下方的角度按钮。手机双指旋转、捏合缩放。点复位回到初始视角。</p>
 <p>3D 按社区地图轮廓生成，高度和光影为示意。标记贴在可见表面，实际楼层请看详情并切换楼层核对。迷宫、破冰船和终点线的高度只表示点位聚集程度。</p>
 <h3>多任务追踪</h3><p>在任务列表点加号，或在详情中选择「追踪任务」。地图上的编号和颜色对应各项任务。点标记查看同一位置的所有目标，放大可分开相邻点位。点「任务追踪」查看本图待办，勾选后可在已完成列表中撤销。没有可靠楼层资料的点只显示在总览。</p>
 <h3>先找出口，再找物资</h3><p>点击地图名切换地区。拖动平移，滚轮或双指缩放。地面总览叠加各层标记，楼层选择会收窄范围。密集点会合并显示，搜索并点选结果可单独定位。连续按两次 O 查看本局可用出口。</p>
 <p>Boss 和物资只表示可能出现的区域。地图与商人任务取自常规模式，可能与赛季或 PvE 规则有差别。迷宫、破冰船、终点线是点位示意图，实验室坐标近似。${e(cur?.note)}</p>
 <h3>任务和价格</h3><p>主线按章节查阅，商人任务可按地图筛选。“仅地图”表示没有精确坐标。部分章节、前置条件或新版本内容尚未补齐。行情采用两个模式的独立快照，点击物品查看报价时间。“—”表示没有有效数据。</p>
 <h3>资料与授权</h3><p>${link('https://tarkov.dev/api','Tarkov.dev 数据')} · ${link('https://github.com/szepiz/tarkov-quest-data','szepiz 剧情坐标（CC0）')} · ${link('https://github.com/tarkovtracker-org/tarkov-data-overlay','剧情结构参考')}。主线资料据 2026 年 8 月社区记录整理，中文章节名为导览译名。</p>
 <p>${link('https://github.com/the-hideout/tarkov-dev-svg-maps','地图 © Shebuka 与项目贡献者')} · ${link('https://creativecommons.org/licenses/by-nc-sa/4.0/','CC BY-NC-SA 4.0')}。分层、调色、缩略图及中文标记改编，限非商业使用。<a class="link" href="${offline?.credits||'maps/SOURCES.md'}" target="_blank">完整来源与限制</a>。游戏及商标权利归 Battlestate Games 所有。</p>`)
}
async function data(name){
 if(name==='tasks'&&!allTasks.length){
  const [a,b,api]=await Promise.all([json('data/story.json'),json('data/tasks.json'),loadTracking()]);story=a;trade=b.tasks;allTasks=[...story,...trade];
  allTasks.forEach(t=>{
   t.regions=api.regions(t);
   t.search=lower([t.name,t.en,t.trader,t.traderEn,...t.objectives.flatMap(o=>[o.text,o.en,...(o.items||[]).map(a=>a.name)])].join(' '))
  })
 }
 if(name==='market'&&!prices){
  prices=await json('data/items.json');prices.items.forEach(x=>x.search=lower([x.name,x.short,x.en,x.shortEn,x.category].join(' ')))
 }
}
async function render(){
 const n=++epoch;
 const path=location.hash.slice(1);page=Object.hasOwn(names,path)?path:'map';
 if(page!=='map'&&st)releaseMap();
 for(const k in names)$('#nav-'+k).classList.toggle('active',k===page);
 $$('[data-mode]').forEach(b=>b.classList.toggle('active',mode===b.dataset.mode));
 try{
 if(page!=='market'&&!atlas.length){
  const catalog=await json('maps/maps.json',a=>Array.isArray(a)&&a.length&&a.every(m=>m.markersFile&&m.floors?.length&&m.variants?.every(v=>v.markersFile)));
  if(n!==epoch)return;
  atlas=catalog;
  maps=atlas.flatMap(m=>[{...m,base:m.id},...m.variants.map(v=>({...m,...v,base:m.id}))])
 }
 if(page==='tasks'&&!allTasks.length||page==='market'&&!prices)el.innerHTML='<div class="empty">正在读取数据…</div>';
 await data(page);if(n!==epoch)return;
 ({map:mapPage,tasks:tasksPage,market})[page]();
 }catch(err){if(n!==epoch)return;console.error(err);el.innerHTML='<div class="empty">暂时无法载入资料。请使用 HTTP 服务打开网站。 <button class="loc" data-act="retry">重试</button></div>'}
}
async function actions(ev){
 const b=ev.target.closest('button,[data-item],input[data-step]');if(!b)return;
 const d=b.dataset,t=allTasks.find(x=>x.id===selected);
 if(d.mode){
  if(d.mode===mode)return;
  mode=d.mode;guide=null;save('mode',mode);
  $$('[data-mode]').forEach(b=>b.classList.toggle('active',mode===b.dataset.mode));
  if(page==='map'&&st?.isConnected){chosen=null;if(mapReady){mountTracking();filters();paint()}}
  else if(page==='tasks'&&$('#tasklist'))tasklist();else render();
  return
 }
 if(d.act==='tracker')return mountTracking(true);
 if(d.view){
  want3D=d.view==='3d';save('mapView',d.view);return applyView()
 }
 if(d.raid)return tracking.action(b);
 if(d.track){
  const scroll=$('#detail').scrollTop;
  tracking.toggle(d.track);tasklist();
  if(t?.id===selected)$('#detail').scrollTop=scroll;
  return
 }
 if(d.map)return chooseMap(d.map);
 if(d.layer){visible[d.layer]=!visible[d.layer];save('layers',visible);filters();paint();return}
 if(d.pin){chosen=normalMarkers[+d.pin];paint();return}
 if(d.target){focusPin(normalMarkers[+d.target]);return}
 if(d.group){guide=null;group=d.group;query=region=trader=statusFilter='';selected=null;tasksPage();return}
 if(d.step){flip('done',done,t.id+'/'+d.step);return}
 if(d.task||d.jump){
   const x=allTasks.find(z=>z.id===(d.task||d.jump));if(!x)return toast('当前资料未收录这个前置任务');
   selected=x.id;if(d.jump){group=x.story?'story':'trade';query=region=trader=statusFilter='';tasksPage()}else tasklist();
   $('.tasksview').classList.add('reading');return
 }
 if(d.locate)return tracking.locate(t,+d.locate,d.mid);
 if(d.num)return marketList(+d.num);
 if(d.item){try{await data('market');itemInfo(d.item)}catch{toast('物品数据未载入')}return}
 if(d.favitem){
  flip('stars',stars,d.favitem);
  if(dlg.open){dlg.close();itemInfo(d.favitem)}
  if(page==='market'){const y=$('.tablewrap').scrollTop;marketList(currentPage);$('.tablewrap').scrollTop=y}
  return
 }
 const act={
 turnLeft:()=>orbit(bearing-15),turnRight:()=>orbit(bearing+15),north:()=>orbit(0),
 tilt:()=>orbit(bearing,tilt<32?43:tilt<55?63:22),
 retry:render,retryLayer:loadLayer,atlasinfo:help,close:()=>dlg.close(),choose:chooser,unselect:()=>{chosen=null;paint()},
 in:()=>scaleAt(zoom*1.4),out:()=>scaleAt(zoom/1.4),fit,expand:()=>{$('#mapview').classList.toggle('big');fit(true)},
 layers:()=>$('#mapview').classList.toggle('drawer'),
 toggle:()=>{let v=!Object.values(visible).every(Boolean);for(const k in visible)visible[k]=v;save('layers',visible);filters();paint()},
 savePin:()=>{flip('stars',stars,saveId(chosen));filters();paint()},
 fav:()=>{mapFav=!mapFav;chosen=null;filters();paint()},list:()=>{listOpen=true;filters()},clearFind:()=>{listOpen=false;mapFav=false;locSearch=$('#loc').value='';filters();paint()},
 viewTask:()=>tracking.viewTask(t),
 value:()=>{subset=chosen.itemIds;cat=mq='';favorites=false;go('market')},
 allItems:()=>{subset=null;market()},favItems:()=>{favorites=!favorites;market()},sync:()=>sync(b),
 browse:()=>$('.tasksview').classList.remove('reading'),
 starTask:()=>{flip('stars',stars,t.id);tasklist()},finish:()=>{flip('done',done,t.id);tasklist()}
 };if(Object.hasOwn(act,d.act))act[d.act]()
}
$('#help').onclick=help;
dlg.addEventListener('click',ev=>{if(ev.target===dlg){const r=dlg.getBoundingClientRect();if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)dlg.close()}});
document.addEventListener('error',ev=>{if(ev.target.matches?.('.pic img')) ev.target.remove()},true);
document.addEventListener('click',actions);
window.addEventListener('resize',()=>fit(true));
window.addEventListener('hashchange',render);
render();

