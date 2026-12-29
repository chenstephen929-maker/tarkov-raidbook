'use strict';
// 在任务页、首次追踪或展开面板时加载。普通地图点位与任务进度始终分开。
globalThis.tracking=(()=>{
 const palette=['#ffd075','#72e2c5','#9fc6ff','#ff9c99','#d6aeff','#c3e57d','#ffafd6','#8ce5f6'];
 const kinds={spawn:'候选位置',zone:'搜索区域中心',pin:'资料标注点'};
 const normalized=new Set();
 let view,previous={};

 // 保留其余任务原有编号，取消追踪后只回收空出来的号码。
 function numbers(){
  const ids=tracked[mode],old=tracked.numbers[mode]||{},used=new Set(),slots=Object.create(null);
  for(const id of ids){
   const n=old[id];
   if(Number.isSafeInteger(n)&&n>0&&!used.has(n)){slots[id]=n;used.add(n)}
  }
  let next=1;
  for(const id of ids)if(!slots[id]){
   while(used.has(next))next++;
   slots[id]=next++;
  }
  normalized.add(mode);tracked.numbers[mode]=slots
 }
 function number(id){
  if(!normalized.has(mode))numbers();
  return tracked.numbers[mode][id]||0
 }
 const color=n=>n?palette[(n-1)%palette.length]:'#fff0d5';
 function badge(id){
  const n=number(id);
  return `<span class="track-number" style="--track:${color(n)}">${n||ic('fit',15)}</span>`
 }
 function toggle(id){
  const ids=tracked[mode],i=ids.indexOf(id);
  if(i===-1)ids.push(id);else ids.splice(i,1);
  numbers();save('tracked',tracked)
 }
 function trackButton(t,compact=false){
  const n=number(t.id),text=n?'取消追踪':'追踪任务';
  const symbol=n?badge(t.id):ic('plus',17);
  return `<button class="${compact?'quick-track':'loc track-action'}" data-track="${e(t.id)}" aria-pressed="${!!n}"
   title="${text} · ${e(t.name)}" aria-label="${text}${compact?' '+e(t.name):''}">${symbol}${compact?'':text}</button>`
 }

 // 与 tools/task_maps.py 使用相同的优先级。变体只按自身 ID 命中。
 const distinct=values=>[...new Set(values)];
 function stepMaps(o){
  return o.type==='section'?[]:distinct([...o.points.map(p=>p.map),...o.mapIds]).filter(id=>maps.some(m=>m.id===id))
 }
 function regions(t){
  const ids=distinct(t.objectives.flatMap(stepMaps));
  return ids.length?ids:distinct(t.mapIds).filter(id=>maps.some(m=>m.id===id))
 }
 function forMap(t,mid){
  const objectives=[];
  let section='';
  t.objectives.forEach((o,step)=>{
   if(o.type==='section'){section=o.text;return}
   if(stepMaps(o).includes(mid))objectives.push({...o,step,section,points:o.points.filter(p=>p.map===mid)})
  });
  const assigned=new Set(t.objectives.flatMap(o=>o.keyOptions?.flat()||[]).map(k=>k.id));
  const keys=t.keys?.filter(k=>!assigned.has(k.id));
  return {id:t.id,name:t.name,keys,fail:t.fail,objectives}
 }
 function project(o,map){
  const out=[],seen=new Set();
  if(!map?.transform)return out;
  const [a,b,c,d,j,f]=map.transform;
  for(const p of o.points){
   if(p.map!==map.id||!Number.isFinite(p.x)||!Number.isFinite(p.z))continue;
   const x=a*p.x+b*p.z+c,y=d*p.x+j*p.z+f;
   if(!(x>=0&&x<=100&&y>=0&&y<=100))continue;
   const key=JSON.stringify([p.map,p.x,p.y,p.z,p.kind]);
   if(seen.has(key))continue;
   seen.add(key);
   const layer=Number.isInteger(p.floor)&&map.floors?.[p.floor]?p.floor:null;
   out.push({x,y,layer,point:p})
  }
  return out
 }
 function loadIndex(id){
  return json('data/task-maps/'+encodeURIComponent(id)+'.json',index=>{
   if(id==='catalog')return Object.values(index).every(t=>t.name&&Array.isArray(t.maps));
   return index.map===id&&Array.isArray(index.tasks)&&index.tasks.every(t=>
    t.id&&Array.isArray(t.objectives)&&t.objectives.every(row=>Number.isInteger(row.step)&&Array.isArray(row.points)))
  })
 }

 function locate(t,step,mid){
  if(!t?.regions.includes(mid))return;
  guide={t,step,map:mid};
  chooseMap(mid,true)
 }
 function viewTask(t){
  if(t.regions.length===1)return locate(t,null,t.regions[0]);
  modal(`<h2>在地图查看</h2><p>${e(t.name)}</p><div class="track-choices">${t.regions.map(id=>{
   const {objectives}=forMap(t,id);
   const rows=objectives.filter(o=>!has(done,t.id+'/'+o.step));
   const label=has(done,t.id)?'已完成':rows.length?rows.length+' 个未完成目标':objectives.length?'本图目标已完成':'仅地图';
   return `<button data-raid="view" data-mid="${e(id)}">${ic('map',17)} ${e(mn(id))}<small>${label}</small></button>`
  }).join('')}</div>`)
 }
 function back(id,step){
  taskReturn={id,step};guide=null;go('tasks')
 }
 const valid=v=>!!v&&v===view&&v.stage===st&&st?.isConnected&&v.mode===mode&&v.mid===mapid;
 function unmount(){
  if(!view)return;
  // 只带走面板设置。未完成的异步请求也不应保留旧地图节点。
  previous={mode:view.mode,open:view.open,only:view.only};
  view.pins.clear();view.stage=null;view=null
 }
 function mount(toggleOpen=false){
  if(!st?.isConnected)return;
  if(valid(view)){
   if(toggleOpen)setOpen(!view.open);
   return
  }
  if(!$('#task-pins')){
   st.insertAdjacentHTML('beforeend',`<div id="task-pins"></div>
    <section id="track-panel" aria-label="任务追踪" hidden></section>
    <section id="task-popup" aria-label="任务目标" hidden></section>`);
   $('#track-toggle').setAttribute('aria-controls','track-panel');
   for(const box of [$('#track-panel'),$('#task-popup')]){
    for(const event of ['wheel','pointerdown'])box.addEventListener(event,ev=>ev.stopPropagation())
   }
   st.addEventListener('click',ev=>{
    if(!valid(view)||ev.target.closest('#track-panel,#task-popup,#task-pins,#mapnote'))return;
    if(!ev.target.closest('#tools,#projection'))closePopup();
    if(!ev.target.closest('button')||ev.target.closest('[data-pin],.mobiletools'))setOpen(false)
   });
   st.addEventListener('keydown',ev=>{
    if(ev.key==='Escape'&&valid(view)){closePopup();setOpen(false)}
   })
  }
  unmount();
  const v=view={stage:st,mid:cur.id,mode,open:toggleOpen||!!previous.open,
   only:previous.mode===mode&&!!previous.only&&!!tracked[mode].length,tab:'local',raw:[],groups:[],marks:[],
   pins:new Map(),clusters:new Map(),active:null,initial:true};
  $('#task-pins').replaceChildren();closePopup();setOnly(v.only);
  refresh()
 }

 async function refresh(){
  const v=view;
  v.error=false;
  const ids=tracked[mode];
  if(allTasks.length){
   v.raw=allTasks.filter(t=>(ids.includes(t.id)||t.id===guide?.t.id)&&t.regions.includes(v.mid)).map(t=>forMap(t,v.mid))
  }else if(ids.length){
   v.loading=true;renderPanel();
   try{
    const index=await loadIndex(v.mid);
    if(!valid(v))return;
    v.raw=index.tasks
   }catch{
    if(!valid(v))return;
    v.error=true;v.open=true
   }
   v.loading=false
  }
  rebuild()
 }

 function rebuild(){
  const v=view;
  if(!valid(v))return;
  const ids=tracked[mode].slice();
  if(guide&&guide.map===v.mid&&!ids.includes(guide.t.id))ids.unshift(guide.t.id);
  const entries=new Map(v.raw.map(t=>[t.id,t]));
  v.groups=[];v.marks=[];
  for(const id of ids){
   const t=entries.get(id);
   if(!t)continue;
   const temp=!number(id),finished=has(done,id);
   const rows=t.objectives.filter(o=>!temp||guide.step==null||o.step===guide.step).map(o=>{
    const complete=has(done,id+'/'+o.step);
    const positions=project(o,cur);
    const row={...o,complete,positions};
    if(!finished&&!complete)positions.forEach((pos,i)=>{
     v.marks.push({...pos,task:t,row,key:id+'/'+o.step+'/'+i})
    });
    return row
   });
   v.groups.push({...t,rows,finished,hint:!t.objectives.length})
  }
  if(!ids.length&&v.only)setOnly(false);
  closePopup();
  if(v.initial&&guide?.map===v.mid){
   const targets=v.marks.filter(m=>m.task.id===guide.t.id&&(guide.step==null||m.row.step===guide.step));
   v.open=!targets.length;
   if(targets.length)focus(targets)
  }
  v.initial=false;
  renderPanel();queuePaint()
 }

 function closePopup(){
  if(!view)return;
  view.active=null;view.popupKey=null;
  const box=$('#task-popup');
  if(box)box.hidden=true;
  for(const pin of view.pins.values())pin.classList.remove('selected')
 }
 function setOpen(open){
  if(open===view.open)return;
  view.open=open;
  if(open){
   chosen=null;closePopup();$('#mapview').classList.remove('drawer');queuePaint()
  }
  renderPanel()
 }
 function setOnly(on){
  view.only=on;chosen=null;
  const side=$('#side .asidebody');
  if(side)side.inert=on;
  $('#side').classList.toggle('only-tasks',on);
  $('#restore-layers')?.remove();
  if(on)side?.insertAdjacentHTML('beforebegin',`<button id="restore-layers" data-raid="only">${ic('layers',16)} 恢复普通图层</button>`);
  queuePaint()
 }
 function guideButtons(){
  const t=guide?.t;
  return t?`<button data-act="backTask" data-raid="back" data-id="${e(t.id)}" data-index="${guide.step??''}" title="${e(t.name)} · 返回攻略">
   ${ic('book',16)} <span>${e(t.name)}</span> · 返回攻略</button><button data-act="cancelGuide" data-raid="cancel" aria-label="关闭临时定位">${ic('close',16)}</button>`:''
 }
 // 宽屏复用左栏，避免用清单覆盖本图目标。全屏和手机使用可收起的浮层。
 function dockPanel(){
  const dock=view.open&&innerWidth>790&&!$('#mapview').classList.contains('big');
  const panel=$('#track-panel');
  if(dock&&panel.parentElement===st)$('#side .maphead').after(panel);
  if(!dock&&panel.parentElement!==st)st.append(panel);
  $('#side').classList.toggle('tracking-open',dock)
 }
 function renderPanel(){
  const v=view;
  if(!valid(v))return;
  const count=v.groups.filter(t=>!t.finished&&(t.hint||t.rows.some(row=>!row.complete))).length;
  const toggle=$('#track-toggle'),panel=$('#track-panel');
  toggle.setAttribute('aria-expanded',v.open);
  toggle.innerHTML=`${ic('tasks',18)} 任务追踪${v.loading?'…':v.error?' · 重试':count?' · '+count+' 项':''} ${ic('down',15)}`;
  $('#track-guide')?.remove();$('#track-only')?.remove();
  if(v.only)toggle.insertAdjacentHTML('afterend',`<button id="track-only" data-raid="only">只看任务 ${ic('close',14)}</button>`);
  if(guide)$('#mapnote').insertAdjacentHTML('beforeend',`<div id="track-guide">${guideButtons()}</div>`);
  panel.hidden=!v.open;
  dockPanel();
  if(!v.open)return;
  const oldScroll=panel.querySelector('.track-scroll')?.scrollTop||0;
  const tabs={local:'本图待办',kit:'本局准备',all:'全部追踪 '+tracked[mode].length};
  const tabBar=Object.entries(tabs).map(([tab,label])=>`<button data-raid="tab" data-tab="${tab}" aria-pressed="${tab===v.tab}">${label}</button>`).join('');
  panel.innerHTML=`<div class="track-head">
    <b><span class="track-map-name">${e(cur.name)}</span><span class="track-dock-name">任务追踪</span></b><button class="only-switch" data-raid="only" aria-pressed="${v.only}">${ic('check',14)} 只看任务</button>
    <button class="icon" data-raid="hide" aria-label="收起任务追踪">${ic('close')}</button></div>
    <div class="track-tabs">${tabBar}</div>
    <div class="track-scroll">${panelBody(v)}</div>
    <button class="track-add" data-raid="add">${ic('plus',16)} 去任务攻略添加</button>`;
  panel.querySelector('.track-scroll').scrollTop=oldScroll;
  if(v.tab==='all'&&!allTasks.length&&!v.catalog&&!v.catalogError&&tracked[mode].length)requestCatalog(v)
 }
 async function requestCatalog(v){
  if(v.catalogLoading)return;
  v.catalogLoading=true;
  try{v.catalog=await loadIndex('catalog')}catch{v.catalogError=true}
  v.catalogLoading=false;
  if(valid(v)&&v.tab==='all')renderPanel()
 }
 function panelBody(v){
  if(v.tab==='all')return allList(v);
  if(v.loading)return '<p class="track-empty">正在读取本图任务…</p>';
  if(v.error)return '<p class="track-empty">本图任务加载失败。<button class="textbutton" data-raid="retry">重试</button></p>';
  const pending=v.groups.filter(t=>!t.finished&&(t.hint||t.rows.some(o=>!o.complete)));
  const completed=v.groups.filter(t=>t.finished||t.rows.some(o=>o.complete));
  if(v.tab==='kit')return kit(pending);
  let html=pending.map(t=>taskCard(t,false)).join('');
  if(!pending.length)html=`<p class="track-empty">${tracked[mode].length||guide?'本图没有未完成的追踪目标。':'还没有追踪任务。选好任务后，在这里查看本图待办。'}</p>`;
  if(completed.length)html+=`<details class="track-finished"><summary>已完成 · ${completed.length} 项任务有进度</summary>${completed.map(t=>taskCard(t,true)).join('')}</details>`;
  if(v.marks.length&&cur.floors?.length>1)html+='<p class="track-notice">楼层待核实的目标仅在总览显示。点击目标可返回总览。</p>';
  return html
 }
 function allList(v){
  if(!tracked[mode].length)return '<p class="track-empty">还没有追踪任务。</p>';
  const list=tracked[mode].map(id=>{
   const full=allTasks.find(t=>t.id===id),local=v.raw.find(t=>t.id===id);
   const info=v.catalog?.[id];
   const title=full?.name||info?.name||local?.name;
   const places=full?.regions||info?.maps||(local?[v.mid]:null);
   const label=places?.length?places.map(mn).join('、'):places?'不限地点或暂无地点资料':'';
   return `<div class="track-listing">${badge(id)}<button data-raid="back" data-id="${e(id)}">
    ${e(title||(v.catalog||allTasks.length?'已不在当前资料中':'读取任务名称…'))}<small>${has(done,id)?'已完成 · ':''}${e(label)}</small></button>
    <button class="icon" data-raid="remove" data-id="${e(id)}" aria-label="取消追踪 ${e(title)}" title="取消追踪">${ic('minus',16)}</button></div>`
  }).join('');
  return list+(v.catalogError?'<button class="textbutton" data-raid="catalog">任务目录加载失败，点击重试</button>':'')
 }
 function taskTitle(t,step=''){
  return `<button class="tracked-title" data-raid="back" data-id="${e(t.id)}" data-index="${step}">${badge(t.id)} <b>${e(t.name)}</b>${number(t.id)?'':'<small>临时定位</small>'}</button>`
 }
 const optional=o=>o.optional?'<em>可选</em> ':'';
 const targetText=o=>e(o.text)+(o.count>1?' × '+o.count:'');
 function positionLabel(row){
  if(!row.positions.length)return row.points.length?'仅地图 · 坐标待核实':'仅地图';
  return distinct(row.positions.map(m=>kinds[m.point.kind]||'资料标注点')).join(' / ')+(row.positions.length>1?' · '+row.positions.length+' 处':'')
 }
 function taskCard(t,finished){
  let body='';
  if(finished&&t.finished){
   body=`<button class="textbutton" data-raid="finish" data-id="${e(t.id)}">撤销整项完成</button>`
  }else if(t.hint){
   body='<p class="track-notice">仅地图 · 任务关联本图，暂无具体步骤地点。</p>'
  }else{
   let previous='';
   for(const row of t.rows.filter(o=>o.complete===finished)){
    if(row.section&&previous!==row.section)body+=`<p class="track-branch">${e(row.section)}</p>`;
    previous=row.section;
    const data=`data-id="${e(t.id)}" data-index="${row.step}"`;
    const focusable=row.positions.length&&!finished;
    body+=`<div class="track-row">
     <button class="track-check" data-raid="step" ${data} aria-pressed="${finished}" aria-label="${finished?'撤销完成':'完成步骤'} ${e(row.text)}">${ic('check',14)}</button>
     <button class="track-locate" data-raid="${focusable?'focus':'back'}" ${data}>${optional(row)}${targetText(row)}
     <small>${ic(focusable?'fit':'book',13)} ${positionLabel(row)}${focusable?'':' · 查看步骤'}</small></button></div>`
   }
  }
  return `<section class="track-card">${taskTitle(t)}${body}</section>`
 }

 // 只展示资料明示的需求。组与组、分支之间不推断数量，也不把备选品累加。
 function itemButtons(items,withQuotes){
  return [...new Map(items.map(x=>[x.id,x])).values()].map(x=>{
   const quote=withQuotes?' · '+priceOf(view.quotes.get(x.id)?.[mode]):'';
   return `<button class="loc" data-item="${e(x.id)}">${e(x.name)}${e(quote)}</button>`
  }).join('')
 }
 function supplies(row,quotes=false){
  let html='';
  if(row.keyOptions?.length){
   const groups=distinct(row.keyOptions.map(group=>itemButtons(group,quotes)));
   html+=groups.map((items,i)=>`<div><small>相关钥匙${groups.length>1?' · 第 '+(i+1)+' 组':''}</small>${items}</div>`).join('')
  }
  if(row.items?.length){
   const multi=(row.itemOptions||row.items.length)>1;
   html+=`<div><small>${multi?'候选物品 · 按步骤要求选择':'相关物品'}${row.fir?' · 需在战局中找到':''}</small>${itemButtons(row.items,quotes)}</div>`
  }
  return html
 }
 function relatedKeys(t,quotes=false){
  return t.keys?.length?`<div><small>任务相关钥匙 · 按路线核对</small>${itemButtons(t.keys,quotes)}</div>`:''
 }
 function kit(tasks){
  if(!tasks.length)return '<p class="track-empty">本图暂无待准备的任务。</p>';
  const quotes=!!view.quotes;
  let hasItems=false;
  const cards=tasks.map(t=>{
   const rows=t.rows.filter(o=>!o.complete);
   const keys=relatedKeys(t,quotes);
   if(keys)hasItems=true;
   const body=rows.map(o=>{
    const items=supplies(o,quotes);
    if(items)hasItems=true;
    return `<div class="kit-row">${o.section?`<p class="track-branch">${e(o.section)}</p>`:''}${optional(o)}${targetText(o)}${items}</div>`
   }).join('');
   const warnings=t.fail?.length?`<p class="track-branch">${t.fail.map(e).join('<br>')}</p>`:'';
   return `<section class="track-card kit">${taskTitle(t)}${warnings}${keys}${body||'<small>仅地图 · 请在攻略中核对所需物品。</small>'}</section>`
  }).join('');
  const control=quotes?`<p class="track-notice">${M[mode]} 最低挂价 · — 表示暂无有效报价</p>`:
   `<button class="textbutton" data-raid="prices" ${view.pricing?'disabled':''}>${ic('market',15)} ${view.pricing?'正在读取物价…':'查看 '+M[mode]+' 物价'}</button>`;
  return `<p class="track-notice">按你的任务分支选择。可选目标、替代品和钥匙组分别列出，数量以步骤说明为准。</p>${hasItems?control:''}${cards}`
 }
 async function showPrices(){
  const v=view;
  v.pricing=true;renderPanel();
  try{
   await data('market');
   v.quotes=new Map(prices.items.map(x=>[x.id,x]))
  }catch{toast('物价加载失败，保留任务清单')}
  v.pricing=false;
  if(valid(v))renderPanel()
 }

 function focus(marks,show=false){
  if(!marks.length)return;
  const m=marks[0];
  const layer=marks.every(p=>p.layer===m.layer)?m.layer:null;
  chosen=null;setOpen(false);closePopup();
  focusPin({...m,floor:layer??0},false);
   fitTargets(marks,show);
   if(want3D&&!elevation){
    const targetView=view;
    pendingFocus=()=>{if(valid(targetView))fitTargets(marks,show)}
   }
   queuePaint()
 }
 function fitTargets(marks,show){
   const projected=marks.map(p=>mapOffset(p,1));
   const xs=projected.map(p=>p.x),ys=projected.map(p=>p.y);
   const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
  if(x0!==x1||y0!==y1){
   const top=h>360?110:52,bottom=60;
   const usableW=Math.max(60,w-150),usableH=Math.max(60,h-top-bottom);
   zoom=Math.max(.6,Math.min(36,usableW/(x1-x0),usableH/(y1-y0)));
   dx=-(x0+x1)*zoom/2-15;
   dy=-(y0+y1)*zoom/2+(top-bottom)/2
   }else{
    dx=-x0*zoom;dy=-y0*zoom;
    if(show)view.active=marks[0].key
   }
 }
 function cluster(marks){
  const clusters=new Map();
  for(const m of marks){
   if(floor!==0&&m.layer!==floor)continue;
   const {x,y}=screenPoint(m);
   if(x<0||y<0||x>w||y>h)continue;
   let hit;
   for(const c of clusters.values()){
    if(Math.abs(c.x-x)<36&&Math.abs(c.y-y)<36){hit=c;break}
   }
   if(hit)hit.entries.push(m);
   else clusters.set(m.key,{x,y,entries:[m]})
  }
  return clusters
 }
 function paint(){
  const v=view;
  if(!valid(v))return;
  if(v.open)dockPanel();
  if(chosen&&v.active)closePopup();
  const layer=$('#task-pins'),clusters=cluster(v.marks);
  v.clusters=clusters;
  let active;
  for(const [key,pin] of v.pins)if(!clusters.has(key)){pin.remove();v.pins.delete(key)}
  for(const [key,group] of clusters){
   const {x,y,entries}=group,m=entries[0],n=number(m.task.id),count=entries.length;
   let pin=v.pins.get(key);
   if(!pin){
    pin=document.createElement('button');pin.dataset.raid='pin';pin.dataset.key=key;
    layer.append(pin);v.pins.set(key,pin)
   }
   const signature=entries.map(item=>item.key).join('|')+'#'+n;
   if(pin.dataset.entries!==signature){
    pin.dataset.entries=signature;
    pin.className='pin tasks task-pin '+(m.point.kind==='zone'?'zone':m.point.kind==='spawn'?'spawn':'record');
    pin.style.setProperty('--track',color(n));
    pin.title=entries.map(i=>i.task.name+' · '+i.row.text+' · '+(kinds[i.point.kind]||kinds.pin)).join('\n');
    pin.setAttribute('aria-label',pin.title);
    pin.innerHTML=`<b>${n||ic('fit',16)}</b>${count>1?`<span>${count}</span>`:''}`
   }
   pin.style.left=x+'px';pin.style.top=y+'px';
   const selected=!!v.active&&entries.some(item=>item.key===v.active);
   pin.classList.toggle('selected',selected);
   if(selected)active=group
  }
  if(active)popup(active);
  else if(v.active)closePopup()
 }
 function popup({x,y,entries}){
  const box=$('#task-popup');
  const signature=entries.map(m=>m.key).join('|');
  if(signature!==view.popupKey){
   view.popupKey=signature;
   const nearby=entries.some(m=>m.x!==entries[0].x||m.y!==entries[0].y);
   box.innerHTML=`<div class="track-head"><b>${entries.length>1?(nearby?'相邻':'同位置')+' · '+entries.length+' 个目标':'任务目标'}</b>
    ${nearby?'<button class="textbutton" data-raid="spread">放大查看</button>':''}
    <button class="icon" data-raid="dismiss" aria-label="关闭任务目标">${ic('close')}</button></div>`+
    entries.map(({task:t,row,point,layer})=>{
     const floorText=layer!=null?cur.floors[layer].name:cur.floors?.length>1?'楼层待核实':'总览';
     const attrs=`data-id="${e(t.id)}" data-index="${row.step}"`;
     return `<section class="track-card">${taskTitle(t,row.step)}
      <small>${kinds[point.kind]||kinds.pin} · ${e(floorText)}${point.y!=null?' · 高度 Y = '+e(point.y):''}</small>
      ${row.section?`<p class="track-branch">${e(row.section)}</p>`:''}
      <p>${optional(row)}${targetText(row)}</p>${supplies(row)}${relatedKeys(t)}
      <div class="track-links"><button class="textbutton" data-raid="back" ${attrs}>${ic('book',15)} 查看这一步</button>
       <button class="textbutton" data-raid="step" ${attrs}>${ic('check',15)} 完成步骤</button></div></section>`
    }).join('');
   box.hidden=false;box.scrollTop=0;
   // 手机上详情从底部展开，给选中的点留出可见空间。
   if(innerWidth<=790&&h>300){
    const limit=h-box.offsetHeight-48;
    if(y>limit){dy-=y-limit;queuePaint()}
   }
  }
  const width=box.offsetWidth,height=box.offsetHeight;
  box.style.left=Math.max(8,Math.min(w-width-8,x+(x>w*.55?-width-28:28)))+'px';
  box.style.top=Math.max(8,Math.min(h-height-8,y-42))+'px'
 }

 function action(button){
  const {raid,id,index,mid,tab,key}=button.dataset;
  if(raid==='view')return locate(allTasks.find(t=>t.id===selected),null,mid);
  const v=view;
  if(!valid(v))return;
  const step=index==null||index===''?null:Number(index);
  switch(raid){
   case 'tab':
    v.tab=tab;$('#track-panel .track-scroll').scrollTop=0;renderPanel();break;
   case 'hide':setOpen(false);break;
   case 'only':setOnly(!v.only);renderPanel();break;
   case 'cancel':guide=null;rebuild();break;
   case 'back':back(id,step);break;
   case 'add':
    guide=null;group='trade';query=region=trader=statusFilter='';go('tasks');break;
   case 'remove':
    toggle(id);rebuild();break;
   case 'step':
    flip('done',done,id+'/'+step);rebuild();break;
   case 'finish':
    flip('done',done,id);rebuild();break;
   case 'retry':refresh();break;
   case 'catalog':v.catalogError=false;renderPanel();break;
   case 'prices':showPrices();break;
   case 'focus':focus(v.marks.filter(m=>m.task.id===id&&m.row.step===step),true);break;
   case 'pin':
    chosen=null;setOpen(false);v.active=key;queuePaint();break;
   case 'dismiss':closePopup();break;
   case 'spread':{
    const entries=[...v.clusters.values()].find(c=>c.entries.some(m=>m.key===v.active))?.entries;
    if(entries)focus(entries);
    break
   }
  }
 }

 return {number,toggle,trackButton,stepMaps,regions,project,locate,viewTask,mount,unmount,paint,action,
  get onlyTasks(){return valid(view)&&view.only}}
})();
