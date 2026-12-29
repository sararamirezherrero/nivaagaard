/* A gallery visit starts with an existing catalogue anchor, a scan or a room. */
(()=>{
'use strict';
const dock=$('focusBar'),dialog=$('scanDialog'),content=$('scanContent');
let focusWork=null,intro=null;
function restore(){
 const w=detail.open?active:focusWork;
 document.title=(w?w.title+' — Nivaagaard':'Nivaagaard — A collection in time');
 try{history.replaceState(null,'',location.pathname+location.search+(w?'#'+w.id:''))}catch{}
}
function endIntro(){
 if(!intro)return;
 intro.remove();intro=null;
}
function clear(){
 endIntro();
 if(!focusWork)return;
 focusWork=null;selected=null;dock.hidden=true;restore();
 if(!grid&&list.length){const i=loc(x);layout();x=coord(i);paint()}
}
async function reveal(w,hit){
 endIntro();
 if(prefersReduced.matches||!hit||hit.hidden)return;
 const layer=el('div'),paper=el('div','paper'),large=picture(w),caption=el('p','',captionNames[w.id]||w.artist);
 caption.append(el('b','',axisDate(w)));
 layer.id='revealArt';layer.setAttribute('aria-hidden','true');
 layer.append(paper,large,caption);gallery.append(layer);intro=layer;
 const end=hit.getBoundingClientRect(),bound=gallery.getBoundingClientRect();
 const scale=Math.min(bound.width*.88/end.width,bound.height*.75/end.height);
 const startX=(bound.width-end.width*scale)/2,startY=(bound.height*.9-end.height*scale)/2;
 const from='translate('+startX+'px,'+startY+'px) scale('+scale+')';
 const to='translate('+(end.left-bound.left)+'px,'+(end.top-bound.top)+'px) scale(1)';
 large.style.cssText='width:'+end.width+'px;height:'+end.height+'px;transform:'+from;
 if(!large.animate){endIntro();return}
 if(Math.max(end.height,end.width)*scale*devicePixelRatio>610){
  const high=picture(w,'details');
  ready(high).then(()=>{if(intro===layer)large.replaceChildren(...high.children)}).catch(()=>{})
 }
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 await Promise.race([ready(large).catch(()=>{}),sleep(1100)]);
 if(intro!==layer)return;
 const opts={duration:1250,easing:'cubic-bezier(.5,0,.2,1)',fill:'forwards'};
 paper.animate([{opacity:1,offset:.12},{opacity:0}],opts);
 caption.animate([{opacity:1},{opacity:0}],{duration:420,delay:220,fill:'forwards'});
 const move=large.animate([{transform:from,offset:.1},{transform:to}],opts);
 await move.finished.catch(()=>{});
 if(intro===layer)endIntro()
}
function go(id){
 const w=byId[id];if(!w)return;
 endIntro();stopFlight();saved=null;
 for(const d of [viewer,dialog,panel,detail])if(d.open)d.close();
 if(grid)toggle(false);
 if(list.length!==works.length||Object.values(filters).some(Boolean))apply(defaultFilters(),w);
 focusWork=selected=w;
 dock.hidden=false;
 $('focusTitle').firstElementChild.textContent=w.title;
 $('focusTitle').lastElementChild.textContent=w.artist+' · '+format(w);
 const i=list.indexOf(w);
 zoom=innerWidth<580?.72:.90;
 layout();x=coord(i);paint();restore();
 $('live').textContent=w.title+' by '+w.artist+' · '+format(w)+'. Selected on the timeline.';
 reveal(w,strip.children[i]);
}
window.NivaVisit=Object.freeze({
 clear,go,picture,restore,endIntro,current:()=>focusWork,
 show(id){if(byId[id])show(byId[id])}
});
$('focusTitle').onclick=$('focusOpen').onclick=()=>show(focusWork);
$('focusMap').onclick=()=>{endIntro();window.NivaMap.open(focusWork?.id)};
$('mapTab').onclick=()=>{endIntro();window.NivaMap.open(focusWork?.id)};
$('focusClose').onclick=clear;
$('progress').addEventListener('input',clear,{capture:true});
gallery.addEventListener('pointermove',()=>{if(moved&&fingers.size===1&&focusWork)clear()});
for(const t of ['pointerdown','wheel','keydown'])window.addEventListener(t,endIntro,{capture:true,passive:true});
function route(){
 const id=location.hash.slice(1);
 if(/^\d{3}$/.test(id)&&byId[id]){window.NivaMap?.close();go(id)}
 else if(!id){if(detail.open)detail.close();clear()}
}
window.addEventListener('hashchange',route);
route();

// Recognition stays on the visitor's device. No camera access on page load.
let session=0,stream=null,loop=0;
const libs=new Map();
function library(name){
 if(!libs.has(name)){
  const s=document.createElement('script');
  libs.set(name,new Promise((resolve,reject)=>{
   s.src=name+'?v=1';s.onload=resolve;
   s.onerror=()=>{libs.delete(name);s.remove();reject(new Error(name))};
   document.head.append(s)
  }))
 }
 return libs.get(name)
}
const scanButton=(label,click)=>button(label,click,'cta');
function stopCamera(){
 clearTimeout(loop);
 if(stream){for(const track of stream.getTracks())track.stop();stream=null}
 const v=content.querySelector('video');if(v){v.pause();v.srcObject=null}
}
function page(title){
 const file=$('photoFile');
 if(file&&content.contains(file)){file.hidden=true;dialog.append(file)}
 session++;stopCamera();
 $('scanHeading').textContent=title;
 content.replaceChildren();dialog.scrollTop=0;return session
}
function footer(){
 const f=el('div','scanFooter');
 f.append(button('Search by name or number',()=>{dialog.close();search()}),link('QR labels ↗','labels.html'));
 content.append(f)
}
function choice(){
 const label=el('label','pickPhoto','Choose a photo');
 const input=$('photoFile');
 input.hidden=false;input.setAttribute('aria-label','Choose a photo');
 label.append(input);return label
}
function start(message){
 page('Find a work');
 if(!dialog.open)dialog.showModal();
 if(message){const p=el('p','scanError',message);p.setAttribute('role','alert');content.append(p)}
 const intro=el('p','scanTop','Photograph a painting or scan a Nivaagaard QR label to find its place in time.');
 const options=el('div','scanOptions');
 const open=scanButton('Open camera',camera);
 open.insertAdjacentHTML('afterbegin','<svg aria-hidden="true"><use href="#camera"/></svg>');
 options.append(open,choice());
 content.append(intro,options,el('p','scanNotice','Photos are analysed on this device. Nothing is uploaded or saved.'));
 const samples=el('div','scanSamples');
 for(const id of ['061','131','013']){
  const w=byId[id],image=picture(w);
  const b=button('',()=>{for(const other of samples.children)other.disabled=true;analyse(image.firstElementChild)});b.setAttribute('aria-label','Try '+w.title);b.title=w.title;b.append(image);
  samples.append(b)
 }
 content.append(el('p','scanDivider','Away from the museum? Try an example.'),samples);
 footer();
 library('read-qr.js').catch(()=>{})
}
function canvasOf(src,max=1500){
 const width=src.videoWidth||src.naturalWidth||src.width,height=src.videoHeight||src.naturalHeight||src.height;
 if(!width||!height)throw Error('Missing image');
 const canvas=el('canvas'),s=Math.min(1,max/Math.max(width,height));
 canvas.width=Math.round(width*s);canvas.height=Math.round(height*s);
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 ctx.drawImage(src,0,0,canvas.width,canvas.height);return canvas
}
// Only collection links are accepted, never follow arbitrary codes.
function qrID(source){
 if(!window.jsQR)return null;
 const c=canvasOf(source,720);
 const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
 const raw=window.jsQR(data,c.width,c.height,{inversionAttempts:'dontInvert'})?.data;
 if(!raw)return null;
 const match=raw.trim().match(/^https:\/\/sararamirezherrero\.github\.io\/nivaagaard\/?#(\d{3})$/i);
 return match&&byId[match[1]]?match[1]:false
}
async function camera(){
 if(!navigator.mediaDevices?.getUserMedia){$('cameraFile').click();return}
 const token=page('Scan a work');
 const video=el('video'),stage=el('div','scanPreview'),actions=el('div','scanOptions');
 const desc=el('p','scanNotice','Waiting for camera access…');
 video.muted=true;video.playsInline=true;video.autoplay=true;
 const shutter=scanButton('Identify painting',()=>analyse(video));shutter.disabled=true;
 stage.append(video,el('div','brackets'));actions.append(shutter,choice());
 content.append(stage,desc,actions,button('Back',()=>start()));
 try{
  const request=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1440}},audio:false});
  if(session!==token||!dialog.open){request.getTracks().forEach(t=>t.stop());return}
  stream=request;video.srcObject=stream;
  await video.play();
  if(session!==token)return;
  shutter.disabled=false;
  desc.textContent='Fit one painting in the frame and tap Identify painting. QR labels open automatically.';
  function read(){
   if(token!==session||!dialog.open||!stream)return;
   try{const id=qrID(video);if(id){go(id);return}}catch{}
   loop=setTimeout(read,540)
  }
  read()
 }catch(e){
  if(session!==token)return;
  start(e.name==='NotAllowedError'?'Camera access is off. Choose an existing photo or allow camera access in your browser.':'Camera unavailable. Try a photo from your device instead.');
  content.querySelector('.scanOptions .cta').onclick=()=>$('cameraFile').click();
  content.querySelector('.scanOptions .cta').textContent='Take a photo'
 }
}
function result(photo,ranked){
 page('Check the match');
 const hits=ranked.filter(r=>byId[r.id]);
 const best=hits[0];
 if(best&&best.score>.7){
  const w=byId[best.id];
  const compare=el('div','compare'),a=el('figure'),b=el('figure');
  a.append(photo,el('figcaption','','Your image'));b.append(picture(w),el('figcaption','','Museum image'));compare.append(a,b);
  const open=scanButton('View on timeline',()=>go(w.id));open.classList.add('scanChoice');
  content.append(compare,el('p','matchName',w.title),el('small','matchMeta',w.artist+' · '+format(w)),open);
  const alt=button('See other matches',()=>alternatives(hits));if(hits.length>1)content.append(alt)
 }else{alternatives(hits);return}
 const f=el('div','scanFooter');f.append(button('Scan again',()=>start()),button('Find on map',()=>{dialog.close();window.NivaMap.open(best.id)}));
 content.append(f)
}
function alternatives(hits){
 page('Possible matches');
 const probable=hits.filter(r=>r.score>=.24).slice(0,3);
 if(probable.length){
  content.append(el('p','scanTop','Select the painting you recognise to see it on the timeline.'));
  for(const a of probable)content.append(row(byId[a.id],()=>go(a.id)))
 }else{
  $('scanHeading').textContent='No clear match';
  content.append(el('p','scanTop','Try a straight-on view of one painting, with less wall and glare. For sculpture, use a QR label or search by title.'))
 }
 const opts=el('div','scanOptions');opts.append(scanButton('Try again',()=>start()),choice());content.append(opts);footer()
}
async function analyse(src){
 const token=session;
 let canvas;
 try{
  if(src instanceof HTMLImageElement){
   // A timeline picture may still be fetching the bundle before it has a src.
   if(src.readyForDisplay&&!src.naturalWidth){
    $('scanHeading').textContent='Loading example…';
    await src.readyForDisplay
   }else await src.decode()
  }
  if(session!==token||!dialog.open)return;
  canvas=canvasOf(src)
 }catch{if(session===token)start('This image could not be opened. Try a JPEG or PNG.');return}
 const job=page('Looking closely…');
 const stage=el('div','scanPreview');stage.append(canvas,el('div','sweep'));
 const progress=el('progress');progress.max=1;progress.setAttribute('aria-label','Matching image');
 content.append(stage,progress,el('p','scanNotice','Comparing your image with 269 catalogue entries on this device.'),button('Cancel',()=>start()));
 try{
  await library('read-qr.js').catch(()=>{});
  if(job!==session||!dialog.open)return;
  let id=null;try{id=qrID(canvas)}catch{}
  if(id){go(id);return}
  if(id===false){start('This QR code is not part of this collection.');return}
  await library('recognizer.js');
  if(job!==session)return;
  const matches=await window.NivaVision.match(canvas,p=>progress.value=p);
  if(job===session&&dialog.open)result(canvas,matches)
 }catch(err){
  if(session===job)start('Could not load the collection for matching. Check your connection or search by inventory number.')
 }
}
for(const input of [$('photoFile'),$('cameraFile')]){
 input.onchange=async()=>{
  const file=input.files[0];input.value='';if(!file)return;
  const url=URL.createObjectURL(file),img=new Image();img.src=url;
  try{await analyse(img)}finally{URL.revokeObjectURL(url)}
 }
}
$('scanTab').onclick=()=>start();
dialog.querySelector('.close').onclick=()=>dialog.close();
dialog.addEventListener('close',()=>{if(!dialog.open){page('Find a work')}});
function stopHidden(){if(dialog.open&&content.querySelector('video'))start('The camera was paused when you left this page.')}
addEventListener('pagehide',stopHidden);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopHidden()});
})();
