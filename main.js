'use strict';
const $=id=>document.getElementById(id),el=(tag,cls,txt)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(txt!=null)a.textContent=txt;return a};
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b)),norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('ø','o').replaceAll('æ','ae').replaceAll('’',"'");
const byId=Object.fromEntries(works.map(w=>[w.id,w])),gallery=$('gallery'),strip=$('strip'),panel=$('panel'),box=$('contents'),detail=$('detail'),viewer=$('viewer');
const prefersReduced=matchMedia('(prefers-reduced-motion: reduce)');
const chains=[[131,132,20,158,207],[81,30,91,95,103],[2,66,40,232],[19,22,72,79,82,85],[41,42,97,96],[226,227,101,178],[186,187,195],[124,26,123],[134,127,164],[219,221,220],[126,151,129,152,153],[190,191,192],[161,196,60,63],[159,150,38,263],[149,128,147,148],[80,15,20],[257,160,258,260],[9,68,33,13],[25,26,139,100],[185,265,56,184],[39,6,5],[67,261,66],[64,112,157],[203,238,115,36],[168,169,182,62,53],[156,224,153],[179,100,11],[183,171,70],[61,162,163,173],[27,29,28],[234,240,34],[237,239],[253,254,1],[144,259,145],[199,65,123],[154,166],[223,78,228],[86,88,84,87],[28,3,45],[117,137],[218,172,211],[23,35],[114,73,130],[92,93],[99,121,204],[60,61,62,63]];
const stories=[['Vilhelmine through the years',[131,132,20,158,207]],['A dancer takes shape',[126,151,129]],['Light on the water',[162,168,169,62,53]],['From sketch to canvas',[190,191,219,221,161,196]],['Margrethe grows up',[2,66,40]]];
function format(w){return w.date.replace(/^(January|February|December|November) .+, /,'').replace('Late 17th or early 18th century','c. 1700').replace('1625–1650 or 1650–1675','1625–1675')}
// Timeline thumbnails travel in small groups of neighbouring works.
// Fetch only the requested bytes for large images, with a full-file fallback.
const packs=new Map(),pending=new Map();
async function assetURL(folder,id){
 if(folder==='images')return assets.images[id];
 const [file,start,size]=assets[folder][id];
 if(folder==='thumbs'){
  if(!packs.has(file))packs.set(file,fetch(file).then(r=>{if(!r.ok)throw Error(file);return r.blob()}).catch(e=>{packs.delete(file);throw e}));
  return URL.createObjectURL((await packs.get(file)).slice(start,start+size,'image/webp'));
 }
 const r=await fetch(file,{headers:{Range:'bytes='+start+'-'+(start+size-1)}});
 if(!r.ok)throw Error(file);
 const b=await r.blob(),offset=r.status===206?0:start;
 return URL.createObjectURL(b.slice(offset,offset+size,'image/webp'))
}
function sourceURL(folder,id){
 const key=folder+id;
 if(!pending.has(key)){
  pending.set(key,assetURL(folder,id).catch(()=>{pending.delete(key);return assets.images[id]}));
  if(folder==='details'){
   const keys=[...pending.keys()].filter(k=>k.startsWith('details'));
   if(keys.length>36){const old=keys[0];pending.get(old).then(u=>{if(u.startsWith('blob:'))setTimeout(()=>URL.revokeObjectURL(u),60000)});pending.delete(old)}
  }
 }
 return pending.get(key)
}
function ready(p){return Promise.all([...p.children].map(img=>img.readyForDisplay))}
function picture(w,folder='thumbs',lazy=false){
 let p=el('picture',w.wings?'pair':'');
 for(let id of w.wings?['234a','234']:[w.id]){
  const img=new Image();img.alt=w.title+(w.wings?(id==='234'?' · right wing':' · left wing'):'');img.draggable=false;
  if(lazy)img.loading='lazy';
  img.decoding='async';
  img.readyForDisplay=sourceURL(folder,id).then(url=>{img.src=url;return img.decode()}).catch(async()=>{
   if(folder==='images')throw Error('Keep current detail');
   img.src=assets.images[id];await img.decode()
  });
  img.readyForDisplay.catch(()=>{});
  p.append(img)
 }
 return p
}
function upgrade(container,w,folder){
 const next=picture(w,folder);const before=container.firstElementChild;
 ready(next).then(()=>{if(container.firstElementChild===before)container.replaceChildren(next)}).catch(()=>{})
}
function button(txt,action,cls=''){let b=el('button',cls,txt);b.type='button';b.onclick=action;return b}
function link(text,url){const a=el('a','',text);a.href=url;a.target='_blank';a.rel='noopener';return a}
function searchText(w){return norm([w.artist,w.title,w.material,w.inv,w.date,w.subject,w.year,w.note].join(' '))}
for(const w of works)w.search=searchText(w);
const defaultFilters=()=>({subject:'',medium:'',period:'',artist:'',query:'',story:''});
const periods={'Before 1600':w=>w.year&&w.year<1600,'1600–1699':w=>w.year>=1600&&w.year<1700,'1700–1799':w=>w.year>=1700&&w.year<1800,'1800–1849':w=>w.year>=1800&&w.year<1850,'1850 onwards':w=>w.year>=1850,'Undated':w=>!w.year};
function matches(w,f){
 return (!f.medium||w.medium===f.medium)&&(!f.subject||w.subject===f.subject)&&(!f.period||periods[f.period](w))&&(!f.artist||w.artist===f.artist)&&(!f.query||norm(f.query).split(/\s+/).every(t=>w.search.includes(t)))&&(!f.story||stories.find(s=>s[0]===f.story)[1].includes(+w.id))
}
let list=works,filters=defaultFilters(),grid=false,selected=null,flight=0,zoom=1,minimum=.05,x=0,W,H,points=[],nearestIndex=0,active,ordered=[],saved=null;
const measure = document.createElement('canvas').getContext('2d');
const captionNames={'001':'Cornelis de Vos','049':'Cornelis de Vos','185':'Rembrandt','265':'Rembrandt workshop','100':'J. van Cuylenburch (?)','230':'Unknown artist','243':'Antwerp school','234':'Unknown artist','094':'C. A. Jensen','051':'Lucas Cranach','114':'Lucas Cranach','032':'G. ter Borch','048':'C. Hansen','084':'C. Hansen','174':'Netherlands','061':'C. W. Eckersberg'};
function axisDate(w){
 if(!w.year)return 'Undated';
 const d=w.date;
 if(/^\d{4}$/.test(d)||/^(January|November|December|February)/.test(d))return String(w.year);
 if(/^(before|after)/.test(d))return d;
 if(d.includes('century')&&!d.includes(' or '))return d.replace(' century',' c.');
 return 'c. '+w.year;
}
function caption(b,w,width){
 const px=W>=1600?14:W<=730?11:12;
 measure.font=px+'px "Helvetica Neue",Helvetica,Arial,sans-serif';
 let name=captionNames[w.id]||w.artist,when=format(w);
 const short=name.replace(/^Attributed to |^Follower of |^Circle of |^Partial copy after /,'').replace(/ [(].*$/,'').split(' ');
 const family=short.slice(short.length>1&&/^(van|de|da|ter|la)$/i.test(short.at(-2))?-2:-1).join(' ');
 if(name.startsWith('Unknown'))short.splice(0,short.length,'Unknown artist');
 const fits=t=>measure.measureText(t).width+8<width;
 if(!fits(name+'  '+when)){
   if(fits(name+'  '+axisDate(w)))when=axisDate(w);
   else if(!name.startsWith('Unknown')&&fits(family+'  '+when))name=family;
   else if(fits(name))when='';
   else if(!name.startsWith('Unknown')&&fits(family)){name=family;when=''}
   else {name='';when=''}
 }
 const cap=b.lastChild;
 if(name!==cap.dataset.name||when!==cap.dataset.date){cap.dataset.name=name;cap.dataset.date=when;cap.replaceChildren(name);if(when)cap.append(el('i','',when))}
}
const origin=works.findIndex(w=>w.id==='061');
const hero=new Set([13,9,185,223,97,129,131,204,167]);
const sizes={13:1,9:1,33:.78,185:1,46:.92,112:1,61:1,197:.89,221:.92,160:.95,107:.69,199:.9,94:.94,126:.68,60:.74,96:.91,2:.88,97:.92,129:1,131:1,66:.72,114:1,253:.81};
const seed=w=>((+w.id*137+59)%233)/233;
function buttonFor(w){
 let b=button('',e=>{if(!moved||!e.detail)show(w)},'work');
 b.title=w.title+' · '+w.artist+' · '+format(w);b.setAttribute('aria-label',b.title);b.dataset.id=w.id;
 b.onfocus=()=>{if(b.matches(':focus-visible')&&!flight&&!detail.open){x=points[list.indexOf(w)].x;paint()}}
 return b
}
function setList(){
 strip.replaceChildren(...list.map(buttonFor));gallery.hidden=grid||!list.length;$('empty').hidden=!!list.length;
 const f=Object.values(filters).filter(Boolean);
 $('status').hidden=!f.length;$('status').querySelector('span').textContent=list.length+(list.length===1?' work':' works')+' · '+f.join(' / ');
 let b=$('filters').querySelector('b');b.hidden=!f.length;b.textContent=f.length;
 $('random').disabled=!list.length;$('progress').disabled=list.length<2;$('start').textContent=list[0]?.year||'–';$('end').textContent=list.at(-1)?.year||'Undated';
 layout();if(grid)renderIndex()
}
// The same principle as the personal timeline: successive works occupy the next
// available lane. Long gaps in time take a little extra space, never a blank screen.
function arrange(z){
 const half=H/2,compact=z<.46,cap=z>=.63&&H>440?25:0;
 const space=Math.max(54,half-(H<380?22:34)-cap-14);
 const rows=2*Math.min(6,Math.max(1,Math.floor(.96/z)));
 const laneH=space/(rows/2),gap=Math.max(3,Math.min(32,space*.119)*z);
 const ends=Array(rows).fill(-1e6);
 let cursor=0;
 return list.map((w,i)=>{
  const t=seed(w),prominent=hero.has(+w.id);
  let mag=sizes[+w.id]||(.63+.35*t),rel=z<1?z:1;
  let h=space*mag*rel,wid=h*w.ratio;
  const maxW=Math.min(W*.78,space*1.45)*rel;
  if(wid>maxW){wid=maxW;h=wid/w.ratio}
  if(z>1){
   const f=Math.min(z,space/h,(W*.94)/wid);
   h*=f;wid*=f;
  }
  if(z<.46){let factor=Math.min(.91*laneH/h,1.13);wid*=factor;h*=factor}
  const dt=i&&w.year?Math.max(0,w.year-list[i-1].year):0;
  let step=(.19*space+Math.min(38,dt*3))*z/(rows*.5);
  let lane=0;
  for(let n=1;n<rows;n++)if(ends[n]<ends[lane])lane=n;
  if(i)cursor=Math.max(cursor+step,ends[lane]+wid/2+gap);
  ends[lane]=cursor+wid/2;
  const dir=lane%2?1:-1;
  let inner=Math.max(23,H<440?22:35)+(dir<0?cap:0);
  let margin=compact?Math.max(0,laneH-h)*.48:Math.max(0,laneH-h)*(.12+.72*(1-t));
  let cy=half+dir*(inner+Math.floor(lane/2)*laneH+margin+h/2);
  return {x:cursor,y:cy,h,w:wid,dir,cap,prominent};
 })
}
function farLayout(p){
 if(zoom>=.46||list.length<8)return;
 const scale=clamp((.46-zoom)/.23,0,1),last=[-1e4,-1e4];let side=1;
 p.forEach((v,i)=>{
  if(!v.prominent)return;
  const size=Math.min(W*.145,H*.285,225)*scale;
  const dh=Math.max(v.h,Math.min(size,size/list[i].ratio*1.25)),dw=dh*list[i].ratio;
  if(last[side]+dw/2>v.x)side=1-side;
  if(last[side]+dw/2>v.x)return;
  v.hero=true;v.y=v.y*(1-scale)+(H/2+(side?1:-1)*(H*.235+5))*scale;v.w=dw;v.h=dh;last[side]=v.x+dw*.55;side=1-side;
 })
}
function layout(){
 if(!list.length||grid)return;
 W=gallery.clientWidth;H=gallery.clientHeight;
 let l=.008,r=1;for(let i=0;i<13;i++){const m=(l+r)/2,p=arrange(m);if(p.at(-1).x<W*.87)l=m;else r=m}
 minimum=Math.min(.98,l);zoom=clamp(zoom,minimum,1.55);points=arrange(zoom);farLayout(points);drawMap()
}
function drawMap(){
 const c=$('track').querySelector('canvas'),d=devicePixelRatio||1;
 c.width=Math.floor(c.clientWidth*d);c.height=Math.floor(c.clientHeight*d);
 const ctx=c.getContext('2d');ctx.scale(d,d);
 const m=c.clientHeight/2,n=c.clientWidth;
 const bins=Math.floor(n/3),counts=Array(bins).fill(0);
 list.forEach((w,i)=>{const b=Math.floor(i/list.length*bins);const around=list.slice(Math.max(0,i-8),i+9).filter(k=>k.year===w.year).length;counts[b]=Math.max(counts[b]||0,w.year?Math.min(m-2,3+3*Math.sqrt(around)+seed(w)*6):3+seed(w)*3)});
 counts.forEach((h,i)=>{ctx.fillStyle=h?'#77766d':'#ceccc4';h=h||2;ctx.fillRect(i*3,m-h,1,2*h)})
}
const length=()=>points.at(-1)?.x||0;
function coord(i,p=points){i=clamp(i,0,p.length-1);let a=Math.floor(i);return p[a].x+(i-a)*((p[a+1]?.x??p[a].x)-p[a].x)}
function loc(at,p=points){
 if(!p.length||at<=0)return 0;
 let i=p.findIndex(v=>v.x>=at);if(i<1)return p.length-1;
 return i-1+(at-p[i-1].x)/(p[i].x-p[i-1].x)
}
function paint(){
 if(grid||!list.length)return;
 if(length()<W*.88)x=length()/2;
 else x=clamp(x,0,length());
 const d=W/2-x,idx=loc(x);nearestIndex=Math.round(idx);
 const center=list[nearestIndex];
 const nodes=strip.children;
 for(let i=0;i<list.length;i++){
  const w=list[i],v=points[i],b=nodes[i],left=v.x+d-v.w/2;
  if(left>W+300||left+v.w< -300){b.hidden=true;continue}
  if(!b.firstChild){
   let cap=el('span','caption',w.artist);cap.append(el('i','',format(w)));b.append(picture(w),cap)
  }
  b.hidden=false;b.classList.toggle('selected',w===selected);
  b.style.cssText='transform:translate3d('+left+'px,'+(v.y-v.h/2)+'px,0);width:'+v.w+'px;height:'+v.h+'px;z-index:'+(v.hero?3:1)+';opacity:'+(zoom<.27&&!v.hero?.56:1);
  b.lastChild.hidden=!v.cap||v.w<82;
  if(!b.lastChild.hidden&&b.lastChild.dataset.size!==String(v.w)){caption(b,w,v.w);b.lastChild.dataset.size=String(v.w)}
  if(v.w*devicePixelRatio>720&&!b.dataset.large&&!flight){b.dataset.large='yes';const p=picture(w,'details');ready(p).then(()=>b.firstChild.replaceWith(p)).catch(()=>{})}
 }
 const ruler=$('ticks'),current=$('year');ruler.style.setProperty('--offset',d+'px');
 let label=axisDate;
 current.textContent=label(center);current.setAttribute('aria-label','Jump to year · '+label(center));
 const drawnDates=new Set([center.year]);const tickList=[];let lastX=-200,lastY='',minimumGap=W<620?94:140;
 const centerGap=minimumGap*.59+current.textContent.length*(W<620?7:9);
 for(let i=0;i<points.length;i++){
  const px=d+points[i].x,year=label(list[i]);
  if(drawnDates.has(list[i].year)||px<year.length*5||px>W-year.length*5||Math.abs(px-W/2)<centerGap+Math.max(0,year.length-5)*5||px-lastX<Math.max(minimumGap,(lastY.length+year.length)*6+40)||year===lastY||year===label(center))continue;
  drawnDates.add(list[i].year);const tick=el('span','tick',year);tick.style.left=px+'px';tickList.push(tick);lastX=px;lastY=year;
 }
 ruler.replaceChildren(...tickList);
 $('progress').value=idx/Math.max(1,list.length-1)*10000;
 $('progress').setAttribute('aria-valuetext',center.artist+', '+format(center));
 const denom=Math.max(list.length-1,1),left=loc(x-W/2)/denom,right=loc(x+W/2)/denom;
 $('window').style.left=left*100+'%';$('window').style.width=(list.length===1?1:Math.max(.012,right-left))*100+'%';
 $('scale').textContent=Math.round(zoom*100)+'%';$('minusBtn').disabled=zoom<=minimum+.0002;$('plusBtn').disabled=zoom>=1.55;
}
function stopFlight(){cancelAnimationFrame(flight);flight=0}
function setZoom(value,px=W/2){
 if(!list.length)return;
 stopFlight();const offset=px-W/2,anchor=loc(x+offset);
 zoom=clamp(value,minimum,1.55);
 points=arrange(zoom);farLayout(points);x=coord(anchor)-offset;paint()
}
function travel(i,z=1,choose=true){
 window.NivaVisit?.clear();
 if(!list.length)return;
 stopFlight();if(grid)toggle(false);
 const start=loc(x),startZoom=zoom,dest=clamp(i,0,list.length-1),dist=Math.abs(start-dest);
 z=clamp(z,minimum,1.55);const mid=clamp(2.4/Math.sqrt(dist+1),minimum,Math.min(startZoom,z)),t0=performance.now();
 selected=choose?list[dest]:null;
 function step(time){
  let t=prefersReduced.matches?1:clamp((time-t0)/(dist<6?430:950),0,1),e=t*t*(3-2*t);
  zoom=startZoom+(z-startZoom)*e;
  if(dist>15)zoom+=Math.sin(Math.PI*e)*(mid-zoom);
  points=arrange(zoom);farLayout(points);x=coord(start+(dest-start)*e);
  flight=t<1?requestAnimationFrame(step):0;paint()
  if(!flight)$('live').textContent=list[dest].title+', '+format(list[dest])
 }
 flight=requestAnimationFrame(step)
}
function jump(y){const i=list.findIndex(w=>!w.year||w.year>=y);return i<0?list.length-1:i&&(!list[i].year||Math.abs(y-list[i-1].year)<Math.abs(y-list[i].year))?i-1:i}
let moved=false;const fingers=new Map();let startX,oldX,span=0;
const spread=()=>Math.hypot(...['clientX','clientY'].map(k=>[...fingers.values()][0][k]-[...fingers.values()][1][k]));
gallery.onpointerdown=e=>{
 if(e.button||!list.length)return;stopFlight();
 fingers.set(e.pointerId,e);if(fingers.size===1){moved=false;oldX=startX=e.clientX}
 else{span=spread();moved=true}
};
gallery.onpointermove=e=>{
 if(!fingers.has(e.pointerId))return;fingers.set(e.pointerId,e);
 if(fingers.size>=2){const n=spread();if(span)setZoom(zoom*n/span,([...fingers.values()][0].clientX+[...fingers.values()][1].clientX)/2);span=n;return}
 if(!moved&&Math.abs(e.clientX-startX)<4)return;
 moved=true;gallery.classList.add('drag');gallery.setPointerCapture(e.pointerId);x+=oldX-e.clientX;oldX=e.clientX;selected=null;paint()
};
function release(e){fingers.delete(e.pointerId);if(!fingers.size)gallery.classList.remove('drag');else oldX=[...fingers.values()][0].clientX}
window.addEventListener('pointerup',release);window.addEventListener('pointercancel',release);
gallery.onwheel=e=>{
 e.preventDefault();if(!list.length)return;stopFlight();
 if(!e.ctrlKey&&(e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY))){x+=e.deltaX||e.deltaY;paint()}
 else setZoom(zoom*Math.exp(-clamp(e.deltaY*(e.deltaMode?16:1)*(e.ctrlKey?.012:.002),-.35,.35)),e.clientX)
};
$('progress').oninput=e=>{if(!list.length)return;const pos=Number(e.target.value);stopFlight();if(zoom<=minimum+.001)setZoom(.68);x=coord((list.length-1)*pos/10000);selected=null;paint()};
$('start').onclick=()=>travel(0);$('end').onclick=()=>travel(list.length-1);
$('minusBtn').onclick=()=>setZoom(zoom/1.32);$('plusBtn').onclick=()=>setZoom(zoom*1.32);
$('scale').onclick=()=>setZoom(1);$('overview').onclick=()=>setZoom(zoom<=minimum+.001?1:minimum);
$('random').onclick=()=>{if(list.length>1)travel((nearestIndex+1+Math.floor(Math.random()*(list.length-1)))%list.length);else if(list.length)show(list[0])};
function renderIndex(){
 ordered=[...list];let k=$('sort').value;
 if(k!=='date')ordered.sort((a,b)=>a[k].localeCompare(b[k],'en'));
 $('index').querySelector('sup').textContent=ordered.length;
 $('cards').replaceChildren(...ordered.map(w=>{
  const b=button('',()=>show(w),'indexCard');b.setAttribute('aria-label',w.title+' · '+w.artist+' · '+format(w));b.append(picture(w,'thumbs',true),el('span','',w.title),el('small','',w.artist+' · '+format(w)));return b
 }));$('index').scrollTop=0
}
function toggle(on){
 window.NivaVisit?.clear();
 const prev=loc(x);stopFlight();grid=on;gallery.hidden=on||!list.length;$('index').hidden=!on;document.body.classList.toggle('indexing',on);
 $('indexTab').setAttribute('aria-pressed',String(on));$('timeTab').setAttribute('aria-pressed',String(!on));
 if(on)renderIndex();else {layout();if(list.length)x=coord(prev);paint()}
}
$('indexTab').onclick=()=>toggle(true);$('timeTab').onclick=()=>toggle(false);$('sort').onchange=renderIndex;
function apply(f=defaultFilters(),focus=null){
 window.NivaVisit?.clear();
 stopFlight();filters=f;list=works.filter(w=>matches(w,f));selected=null;zoom=1;setList();
 if(grid){points=[];x=0}
 if(!grid&&list.length){
  const pos=focus&&list.includes(focus)?list.indexOf(focus):list.length===works.length?origin:Math.min(Math.floor(list.length/2),Math.floor(W/420));
  x=coord(pos);paint()
 }
}
$('home').onclick=()=>{toggle(false);apply()};
$('reset').onclick=$('clearEmpty').onclick=()=>apply(defaultFilters(),grid?null:list[nearestIndex]);
function openPanel(heading){
 $('heading').textContent=heading;box.replaceChildren();if(!panel.open)panel.showModal();panel.scrollTop=0
}
function row(w,click){
 const b=button('',click,'result'),t=el('span','',w.title);b.setAttribute('aria-label',w.title+' · '+w.artist+' · '+format(w));t.append(el('small','',w.artist+' · '+format(w)));
 b.append(picture(w,'thumbs',true),t);return b
}
function field(name){const v=el('input');v.placeholder=name;v.setAttribute('aria-label',name);box.append(v);v.focus();return v}
function search(){
 openPanel('Search the collection');
 const input=field('Title, artist, year or inventory number'),results=el('div','results'),header=el('h3'),action=button('',()=>{panel.close();apply({...defaultFilters(),query:input.value.trim()})},'cta');
 box.append(header,results,el('div','actions'));box.lastChild.append(action);
 function update(){
  const q=input.value.trim(),r=q?works.filter(w=>matches(w,{query:q})):[13,185,9,131,204,61].map(n=>byId[String(n).padStart(3,'0')]);
  header.textContent=q?r.length+(r.length===1?' result':' results'):'Highlights';
  results.replaceChildren(...r.map(w=>row(w,()=>{panel.close();if(!list.includes(w))apply();travel(list.indexOf(w));})));
  results.scrollTop=0;action.hidden=!q||!r.length;action.textContent='Show '+r.length+' on '+(grid?'index':'timeline');
  if(!r.length)results.textContent='Try a surname, a different spelling or a year.'
 }
 input.oninput=update;input.onkeydown=e=>{if(e.key==='Enter'&&results.firstElementChild)results.firstElementChild.click()};update()
}
$('find').onclick=search;
$('year').onclick=()=>{
 if(!list.length)return;
 openPanel('Jump to a year');
 const input=field('Enter a year, e.g. 1640');input.inputMode='numeric';const buttonRow=el('div','actions'),hint=el('small'),go=button('Go to year',()=>{
  let s=input.value.trim();if(!/^\d{4}$/.test(s)){hint.textContent='Enter a four-digit year.';return}
  panel.close();if(!list.some(w=>w.year))apply();travel(jump(Number(s)),1,false)
 },'cta');buttonRow.append(go,hint);box.append(buttonRow,el('h3','','Explore by century'));input.onkeydown=e=>{if(e.key==='Enter')go.click()};
 let chips=el('div','chips');for(let year of [1490,1500,1600,1700,1800,1900,'Undated'])chips.append(button(year,()=>{panel.close();apply();travel(year==='Undated'?list.findIndex(w=>!w.year):jump(year),1,false)}));box.append(chips)
};
$('filters').onclick=()=>{
 openPanel('Filters');let f={...filters};
 const submit=button('',()=>{panel.close();apply(f)},'cta');
 const update=()=>{const n=works.filter(w=>matches(w,f)).length;submit.disabled=!n;submit.textContent=n?'Show '+n+(n===1?' work':' works'):'No matches'};
 function group(key,label,options){
  box.append(el('h3','',label));let g=el('div','chips');box.append(g);
  for(const name of options){
   let b=button(name.replace('Still-life','Still life').replace(/^Daily$/,'Daily life'),()=>{f[key]=f[key]===name?'':name;for(let c of g.children)c.setAttribute('aria-pressed',String(f[key]===c.dataset.value));update()});b.dataset.value=name;
   b.setAttribute('aria-pressed',String(f[key]===name));g.append(b)
  }
 }
 if(f.query||f.story)group(f.query?'query':'story','Current selection',[f.query||f.story]);
 const unique=key=>[...new Set(works.map(w=>w[key]))].sort((a,b)=>a.localeCompare(b,'en'));
 group('period','Date',Object.keys(periods));group('subject','Subject',unique('subject'));group('medium','Medium',unique('medium'));
 box.append(el('h3','','Artist'));let s=el('select');s.setAttribute('aria-label','Artist');s.add(new Option('All artists',''));unique('artist').forEach(n=>s.add(new Option(n,n)));s.value=f.artist;s.onchange=()=>{f.artist=s.value;update()};
 const actions=el('div','actions');actions.append(submit,button('Clear all',()=>{f=defaultFilters();s.value='';box.querySelectorAll('.chips button').forEach(b=>b.setAttribute('aria-pressed','false'));update()}));box.append(s,actions);update()
};
$('about').onclick=()=>{
 openPanel('A collection in time');
 box.append(el('p','','Follow four centuries of art from the Nivaagaard Collection in Nivå, Denmark. Drag the timeline, scroll or pinch to zoom, and select any work for a closer look. Click the red date to jump through time.'),
 el('p','','Spacing expands where works gather. Dates on the ruler are guides. A range is placed near its midpoint, and works without a date follow the last dated piece. The full dating appears in each entry.'),
 el('h3','','In the galleries'),
 el('p','','Use Scan to recognise a painting or read a QR code. You can also search by inventory number. The map shows a suggested arrangement for this prototype. Actual displays change.'));
 const tools=el('div','chips');tools.append(button('Scan a work',()=>{panel.close();$('scanTab').click()}),button('Museum map',()=>{panel.close();$('mapTab').click()}),link('Print QR labels ↗','labels.html'));box.append(tools,el('h3','','Short journeys'));
 for(const [name,ids] of stories)box.append(rowStory(name,ids));
 box.append(el('h3','','About this study'),el('p','','An independent prototype by Sara Ramírez Herrero, created for exploring The Nivaagaard Collection. This is not the museum’s official website. All 269 English catalogue entries are represented, including two records for Cornelis de Vos’s Portrait of a Lady.'),
 el('p','','Images and object information courtesy of Nivaagaards Malerisamling. Display copies are resized from the source files. Looking notes, subject groupings and English adaptations are part of this study. Special credits appear with individual works.'));
 const p=el('p');p.append(link('Museum catalogue ↗','https://nivaagaard.dk/en/the-collection/'),' · ',link('Image policy ↗','https://nivaagaard.dk/en/fri-download/'));box.append(p)
};
function rowStory(name,ids){
 const b=button('',()=>{panel.close();apply({...defaultFilters(),story:name});toggle(false);travel(0,1,false)},'result');
 b.append(picture(byId[String(ids[0]).padStart(3,'0')]),el('span','',name+'  ↗'));return b
}
for(const d of [panel,viewer,detail]){d.querySelector('.close').onclick=()=>d.close();d.addEventListener('click',e=>{if(e.target===d&&d===panel){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}})}
function related(w){
 const used=new Set([w.id]);if(w.id==='001')used.add('049');if(w.id==='049')used.add('001');
 let result=[];
 function add(c){if(!used.has(c.id)){used.add(c.id);result.push(c)}}
 for(let ids of chains)if(ids.includes(+w.id))for(let id of ids)add(byId[String(id).padStart(3,'0')]);
 const score=v=>(v.subject===w.subject?12:0)+(v.artist===w.artist&&w.artist!=='Unknown artist'?10:0)+(v.medium===w.medium?2:0)-(v.year&&w.year?Math.min(7,Math.abs(w.year-v.year)*.08):4);
 [...works].sort((a,b)=>score(b)-score(a)).forEach(add);
 return result.slice(0,3)
}
let sequence=[];
function show(w){
 if(!w)return;window.NivaVisit?.endIntro();stopFlight();
 if(!detail.open){saved=document.activeElement;sequence=grid?ordered:list}
 if(!sequence.includes(w))sequence=works;
 active=w;const i=sequence.indexOf(w);
 $('counter').textContent=(i+1)+' / '+sequence.length;
 $('prev').disabled=$('next').disabled=sequence.length===1;
 $('artButton').replaceChildren(picture(w));upgrade($('artButton'),w,'details');
 const body=$('body');
 body.replaceChildren(el('div','accent',w.date),el('h2','',w.title),el('p','by',w.artist),el('small','',w.material),el('p','note',w.note));
 body.append(el('small','',(w.inv?w.inv+' · ':'')+'Nivaagaards Malerisamling'));
 if(Math.max(w.width,w.height)<1000)body.append(el('small','','Museum image · '+w.width+' × '+w.height+' px'));
 if(w.id==='259')body.append(el('small','','Photograph © Pernille Klemp · Private collection'));
 if(w.id==='265')body.append(el('small','','On loan from a private collection'));
 if(w.inv==='0253NMK')body.append(el('small','','One of two catalogue entries for the same painting.'));
 if(w.id==='185')body.append(el('small','','Photograph credited to David Kahr by the museum'));
 const links=el('div','links');links.append(link('Museum record ↗',w.url));
 if(w.id!=='259')for(const id of w.wings?['234a','234']:[w.id])links.append(link((w.wings?(id==='234'?'Right wing':'Left wing'):'Original')+' ↗',assets.images[id]));
 body.append(links);if(['030','066'].includes(w.id))links.append(link('Image source ↗','https://via.ritzau.dk/pressemeddelelse/15159594/nivaagaards-malerisamling-fojer-kvindelige-malere-fra-dansk-1800-tal-til-samlingen?lang=da'));
 const actions=el('div','actions');actions.append(button('View on timeline',()=>{detail.close();window.NivaVisit.go(w.id)},'cta'),button('Find on map',()=>window.NivaMap.open(w.id),'locateWork'));
 body.append(actions,el('h3','','Look closer at'));
 const section=el('div');section.id='related';
 for(const item of related(w)){const b=button('',()=>show(item));b.title=item.title;b.append(picture(item),el('small','',format(item)));section.append(b)}body.append(section);
 if(!detail.open)detail.showModal();$('side').scrollTop=0;$('detailGrid').scrollTop=0;
 try{history.replaceState(null,'','#'+w.id)}catch{};document.title=w.title+' — Nivaagaard'
}
function step(n){show(sequence[(sequence.indexOf(active)+n+sequence.length)%sequence.length])}
$('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1);
detail.onclose=()=>{if(detail.open)return;window.NivaVisit?.restore();if(saved?.isConnected&&!window.NivaVisit?.current())saved.focus({preventScroll:true})};
const big=$('big'),pan=$('pan');let z=1,tx=0,ty=0,w0,h0,drag=false,loaded=false;
const hands=new Map();
function view(){
 let mw=pan.clientWidth,mh=pan.clientHeight;
 w0=Math.min(mw,mh*active.ratio);h0=w0/active.ratio;
 tx=clamp(tx,-Math.max(0,(w0*z-mw)/2),Math.max(0,(w0*z-mw)/2));ty=clamp(ty,-Math.max(0,(h0*z-mh)/2),Math.max(0,(h0*z-mh)/2));
 big.style.cssText='width:'+w0*z+'px;height:'+h0*z+'px;transform:translate('+(tx+(mw-w0*z)/2)+'px,'+(ty+(mh-h0*z)/2)+'px)';
 $('factor').textContent=Number(z.toFixed(1))+'×';pan.style.cursor=z>1?'grab':'zoom-in';$('less').disabled=z===1;$('more').disabled=z===8;
 if(!loaded&&z>1){loaded=true;upgrade(big,active,'images')}
}
function magnify(value,px=0,py=0){
 const n=clamp(value,1,8);tx=px-(px-tx)*n/z;ty=py-(py-ty)*n/z;z=n;view()
}
$('artButton').onclick=$('fullscreen').onclick=()=>{
 z=1;tx=ty=0;loaded=false;drag=false;hands.clear();big.replaceChildren(picture(active,'details'));viewer.showModal();view()
};
viewer.onclose=()=>{big.replaceChildren();hands.clear()};
$('less').onclick=()=>magnify(z/1.5);$('more').onclick=()=>magnify(z*1.5);$('factor').onclick=()=>magnify(1);
pan.onwheel=e=>{e.preventDefault();magnify(z*Math.exp(-e.deltaY*.002),e.clientX-innerWidth/2,e.clientY-innerHeight/2)};
pan.onpointerdown=e=>{pan.setPointerCapture(e.pointerId);hands.set(e.pointerId,e);drag=hands.size>1};
function distance(){let [a,b]=hands.values();return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)}
pan.onpointermove=e=>{
 const a=hands.get(e.pointerId);if(!a)return;
 if(hands.size===2){let d=distance();hands.set(e.pointerId,e);if(d)magnify(z*distance()/d);return}
 let dx=e.clientX-a.clientX,dy=e.clientY-a.clientY;if(!drag&&Math.hypot(dx,dy)<3)return;
 drag=true;hands.set(e.pointerId,e);tx+=dx;ty+=dy;view()
};
pan.onpointerup=e=>{hands.delete(e.pointerId);if(!drag&&!hands.size)magnify(z>1?1:2.5,e.clientX-innerWidth/2,e.clientY-innerHeight/2)};
pan.onpointercancel=e=>hands.delete(e.pointerId);
addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||panel.open||document.querySelector('dialog[open]:not(#detail):not(#viewer)'))return;
 const key=e.key;
 if(viewer.open){if(key==='+'||key==='=')magnify(z*1.4);if(key==='-')magnify(z/1.4);return}
 if(detail.open){if(key==='ArrowLeft')step(-1);if(key==='ArrowRight')step(1);return}
 if(key==='/'){e.preventDefault();search();return}
 if(grid||!list.length||e.target===$('progress'))return;
 if(['ArrowLeft','ArrowRight','Home','End'].includes(key)){
  e.preventDefault();let index=key==='Home'?0:key==='End'?list.length-1:nearestIndex+(key==='ArrowLeft'?-1:1);travel(index,Math.max(zoom,.65))
 }
 if(key==='+'||key==='=')setZoom(zoom*1.3);
 if(key==='-')setZoom(zoom/1.3);
 if(key==='0')setZoom(1)
});
function resize(){stopFlight();if(!grid&&list.length){const i=loc(x);layout();x=coord(i);paint()}if(viewer.open)view()}
addEventListener('resize',resize);
$('timeTab').setAttribute('aria-label','Timeline');$('indexTab').setAttribute('aria-label','Index');
// Keep the plain collection available even when extra visitor tools fail to load.
if(!byId[location.hash.slice(1)])apply();
else apply(defaultFilters(),byId[location.hash.slice(1)]);
