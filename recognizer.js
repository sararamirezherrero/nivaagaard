/* Local catalogue matching. No photographs are sent to the server.
   Harris points on an image pyramid, binary projections of gradient
   histograms, then geometric verification of matching landmarks. */
(function(){
'use strict';
function engine(){
 const tables=12,bits=10,mask=(1<<bits)-1;
 const projections=new Uint8Array(192*8);
 let seed=976425;
 for(let i=0;i<projections.length;i++){
   seed=(Math.imul(seed,1664525)+1013904223)|0;
   projections[i]=seed>>>25;
 }
 const histogram=new Float32Array(128), pattern=[];
 for(let y=-15;y<=15;y+=2)for(let x=-15;x<=15;x+=2){
   const u=x/8+1.5,v=y/8+1.5;
   for(let j=Math.floor(v);j<=v+1;j++)for(let i=Math.floor(u);i<=u+1;i++){
     if(i<0||j<0||i>3||j>3)continue;
     pattern.push([x,y,8*(i+4*j),(1-Math.abs(i-u))*(1-Math.abs(j-v))*Math.exp(-(x*x+y*y)/320)])
   }
 }
 const angles=new Float32Array(65536);
 for(let y=-128;y<128;y++)for(let x=-128;x<128;x++)angles[(y+128)*256+x+128]=(Math.atan2(y,x)*4/Math.PI+8)%8;
 function resize(src,w,h,a,b){
   const out=new Float32Array(a*b);
   for(let y=0,d=0;y<b;y++){
    const yy=(y+.5)*h/b-.5,r=Math.floor(yy),v=yy-r,j=Math.max(0,r)*w,k=Math.min(h-1,r+1)*w;
    for(let x=0;x<a;x++){
     const xx=(x+.5)*w/a-.5,c=Math.floor(xx),u=xx-c,l=Math.max(0,c),m=Math.min(w-1,c+1);
     out[d++]=((1-u)*src[j+l]+u*src[j+m])*(1-v)+v*((1-u)*src[k+l]+u*src[k+m])
    }
   }
   return out
 }
 function blur(src,w,h){
   const tmp=new Float32Array(w*h),out=new Float32Array(w*h);
   for(let i=1;i<src.length-1;i++)tmp[i]=(src[i-1]+2*src[i]+src[i+1])*.25;
   for(let i=w;i<src.length-w;i++)out[i]=(tmp[i-w]+2*tmp[i]+tmp[i+w])*.25;
   return out
 }
 function level(src,w,h,count,scale,points){
   const n=w*h, gray=blur(src,w,h),ang=new Float32Array(n),mag=new Float32Array(n);
   const aa=new Float32Array(n),bb=new Float32Array(n),ab=new Float32Array(n);
   for(let y=1;y<h-1;y++){
    let a=0,b=0,c=0;
    for(let i=y*w+1;i<(y+1)*w-1;i++){
     const u=gray[i+1]-gray[i-1],v=gray[i+w]-gray[i-w];
     ang[i]=angles[(128+Math.round(v*.98))*256+128+Math.round(u*.98)];
     mag[i]=Math.sqrt(u*u+v*v);
     a+=u*u;b+=v*v;c+=u*v;
     aa[i]=a+aa[i-w];bb[i]=b+bb[i-w];ab[i]=c+ab[i-w]
    }
   }
   const score=new Float32Array(n);
   for(let y=14;y<h-14;y++)for(let i=y*w+14;i<(y+1)*w-14;i++){
    const l=i-3-3*w,r=l+5,k=l+5*w,s=k+5;
    const a=aa[l]+aa[s]-aa[k]-aa[r],b=bb[l]+bb[s]-bb[k]-bb[r],c=ab[l]+ab[s]-ab[k]-ab[r];
    score[i]=(a*b-c*c)/(a+b+1)
   }
   const candidates=[];
   for(let y=17;y<h-17;y++)for(let i=y*w+17;i<(y+1)*w-17;i++){
    const v=score[i];
    if(v>35&&v>=score[i-1]&&v>score[i+1]&&v>=score[i-w]&&v>=score[i+w]&&v>=score[i-w+1]&&v>=score[i-w-1]&&v>=score[i+w-1]&&v>=score[i+w+1])candidates.push(i)
   }
   candidates.sort((a,b)=>score[b]-score[a]);
   const taken=new Uint8Array(n),radius=Math.max(5,Math.min(15,Math.round(Math.sqrt(n/count)*.26)));
   const indices=pattern.map(p=>p[0]+p[1]*w);
   for(const i of candidates){
    if(taken[i])continue;
    for(let d=-radius;d<=radius;d++)taken.fill(1,i+d*w-radius,i+d*w+radius+1);
    histogram.fill(0);
    for(let j=0;j<pattern.length;j++){
     const p=pattern[j],ix=i+indices[j],angle=ang[ix],k=angle|0,f=angle-k,v=mag[ix]*p[3];
     histogram[p[2]+k]+=v*(1-f);
     histogram[p[2]+((k+1)&7)]+=v*f
    }
    for(let j=0;j<128;j++)histogram[j]=Math.sqrt(histogram[j]);
    const d=new Uint32Array(6),P=projections,H=histogram;
    for(let t=0,j=0;t<192;t++,j+=8){
     if(H[P[j]]+H[P[j+1]]+H[P[j+2]]+H[P[j+3]]>H[P[j+4]]+H[P[j+5]]+H[P[j+6]]+H[P[j+7]])d[t>>5]|=1<<(t&31)
    }
    points.push({x:((i%w)+.5-w/2)/scale,y:((i/w|0)+.5-h/2)/scale,size:1/scale,d});
    if(--count<=0)break;
   }
 }
 function describe(rgba,w,h,reference){
  const n=w*h,points=[];
  let gray=new Float32Array(n);
  for(let i=0;i<n;i++)gray[i]=rgba[4*i]*.3+rgba[4*i+1]*.58+rgba[4*i+2]*.12;
  let m=Math.max(w,h);
  const levels=reference?[550,427,332,258,201,156,121,94]:[800,638,510,407,325,260,207,166,132,105];
  for(let s of levels){
    if(s>m*1.25)continue;
    const a=Math.round(w*s/m),b=Math.round(h*s/m);
    if(Math.min(a,b)<45)break;
    const next=resize(gray,w,h,a,b);
    level(next,a,b,Math.round((reference?49:95)*Math.min(1,s/265)),s,points);
    gray=blur(next,a,b);m=s;w=a;h=b;
  }
  return points
 }
 function encode(sets){
  const len=sets.reduce((n,a)=>n+a.points.length,0);
  const buf=new ArrayBuffer(len*32),bin=new Uint32Array(buf),short=new Int16Array(buf);
  let i=0;
  for(const entry of sets)for(const p of entry.points){
   short[16*i]=entry.id;short[16*i+1]=Math.round(p.x*32000);short[16*i+2]=Math.round(p.y*32000);short[16*i+3]=Math.round(p.size*2000000);
   bin.set(p.d,8*i+2);i++
  }
  return buf
 }
 function pop(x){
  x=x-((x>>>1)&0x55555555);x=(x&0x33333333)+((x>>>2)&0x33333333);
  return ((((x+(x>>>4))&0x0f0f0f0f)*0x1010101)>>>24)
 }
 function init(buf){
  const n=buf.byteLength/32;
  if(!Number.isInteger(n)||n<1000)throw Error('Invalid visual catalogue');
  const desc=new Uint32Array(buf),data=new Int16Array(buf),head=new Int32Array(tables<<bits),next=new Int32Array(n*tables);
  head.fill(-1);
  for(let i=0;i<n;i++)for(let j=0;j<tables;j++){
   const k=(j<<bits)+((desc[8*i+2+(j>>1)]>>>((j%2)*16))&mask);
   next[i*tables+j]=head[k];head[k]=i
  }
  return q=>{
   const votes=Array.from({length:271},()=>[]),used=new Uint32Array(n);
   for(let t=0;t<q.length;t++){
    const p=q[t],D=p.d;
    let first=-1,second=-1,third=-1,d1=70,d2=70,d3=70;
    for(let j=0;j<tables;j++){
     const k=(j<<bits)+((D[j>>1]>>>((j%2)*16))&mask);
     for(let i=head[k];i!==-1;i=next[i*tables+j]){
      if(used[i]===t+1)continue;
      used[i]=t+1;
      const ptr=8*i+2;
      const dist=pop(desc[ptr]^D[0])+pop(desc[ptr+1]^D[1])+pop(desc[ptr+2]^D[2])+pop(desc[ptr+3]^D[3])+pop(desc[ptr+4]^D[4])+pop(desc[ptr+5]^D[5]);
      if(dist<d3){
       if(dist<d1){third=second;d3=d2;second=first;d2=d1;first=i;d1=dist}
       else if(dist<d2){third=second;d3=d2;second=i;d2=dist}
       else{third=i;d3=dist}
      }
     }
    }
    for(const i of [first,second,third]){
     if(i<0)continue;
     const h=i*16,dist=i===first?d1:i===second?d2:d3;
     if(dist>d1+9)continue;
     const size=p.size*2000000/data[h+3];
     if(size<.14||size>3.5)continue;
     const id=data[h];
     votes[id].push({x:data[h+1]/32000,y:data[h+2]/32000,u:p.x,v:p.y,size,dist,index:i,weight:(1+(70-dist)/23)*(i===first?1:.72)})
    }
   }
   const results=[];
   for(let id=1;id<=270;id++)if(votes[id].length>=2){
    const value=verify(votes[id]);
    results.push({id:String(id===270?234:id).padStart(3,'0'),...value})
   }
   results.sort((a,b)=>b.strength-a.strength);
   // The catalogue lists the same painting under 001 and 049.
   const seen=new Set(),top=[];
   for(const r of results){
    const id=r.id==='049'?'001':r.id;
    if(seen.has(id)||r.count<4||r.strength<10||r.spread<.2)continue;
    seen.add(id);top.push({...r,id});
    if(top.length===4)break
   }
   for(const r of top){
    const ratio=r.strength/Math.max(1,...top.filter(v=>v!==r).map(v=>v.strength));
    const strong=r.strength>=26&&r.count>=9&&ratio>=1.55&&r.spread>.28;
    r.score=strong?Math.min(.995,.71+.29*(1-Math.exp(-(r.strength-26)/22))):Math.min(.65,r.strength/40,ratio*.54);
   }
   return top.slice(0,3)
  }
 }
 function verify(m){
  m.sort((a,b)=>a.dist-b.dist);
  let best=0,count=0,spread=0;
  const n=Math.min(32,m.length);
  for(let i=0;i<n;i++)for(let j=i+1;j<=n;j++){
   const a=m[i],b=j===n?null:m[j];
   let c=a.size,s=0,scale=a.size;
   if(b){
    const x=b.x-a.x,y=b.y-a.y,u=b.u-a.u,v=b.v-a.v,norm=x*x+y*y;
    if(norm<.003)continue;
    c=(x*u+y*v)/norm;s=(x*v-y*u)/norm;
    if(c<=0||Math.abs(s)>c*.39)continue;
    scale=Math.sqrt(c*c+s*s);
    if(scale<a.size*.6||scale>a.size*1.6||scale<b.size*.6||scale>b.size*1.6)continue
   }
   const tx=a.u-c*a.x+s*a.y,ty=a.v-c*a.y-s*a.x;
   const good=[];
   let strength=0,x0=1,y0=1,x1=-1,y1=-1;
   for(const p of m){
    if(p.size<scale*.58||p.size>scale*1.65)continue;
    const dx=p.u-c*p.x+s*p.y-tx,dy=p.v-c*p.y-s*p.x-ty;
    if(dx*dx+dy*dy>(.018*scale+.003)**2)continue;
    if(good.some(r=>Math.abs(p.x-r.x)+Math.abs(p.y-r.y)<.022||Math.abs(p.u-r.u)+Math.abs(p.v-r.v)<.019*scale))continue;
    good.push(p);strength+=p.weight;
    x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);y0=Math.min(y0,p.y);y1=Math.max(y1,p.y)
   }
   const span=x1-x0+y1-y0;
   strength*=Math.min(1,.22+span*2.7);
   if(strength>best){best=strength;count=good.length;spread=span}
   if(count>=35)break;
  }
  return {strength:best,count,spread}
 }
 return {init,describe,encode}
}
if(typeof module!=='undefined'&&module.exports){module.exports=engine;return}
function createMatcher(){
 const core=engine();
 let catalogue;
 return async function run(image,notify){
  if(!catalogue){
   catalogue=fetch('vision.bin').then(async response=>{
    if(!response.ok)throw Error('Visual catalogue unavailable');
    return core.init(await response.arrayBuffer())
   }).catch(err=>{catalogue=undefined;throw err})
  }
  const lookup=await catalogue;
  notify(.48);
  const points=core.describe(image.data,image.width,image.height,false);
  notify(.74);
  const result=points.length<4?[]:lookup(points);
  notify(1);
  return result
 }
}
if(typeof window==='undefined'){
 const run=createMatcher();
 self.onmessage=async({data:{request,image}})=>{
  try{
   const result=await run(image,progress=>postMessage({request,progress}));
   postMessage({request,result})
  }catch(e){postMessage({request,error:e.message})}
 };
 return
}
const script=document.currentScript?.src||'recognizer.js';
let worker,local,seq=0;
const awaiting=new Map();
async function match(canvas, progress=()=>{}){
 const notify=typeof progress==='function'?progress:()=>{};
 notify(.02);
 const w=canvas.naturalWidth||canvas.videoWidth||canvas.width,h=canvas.naturalHeight||canvas.videoHeight||canvas.height;
 if(!w||!h)throw Error('Photo unavailable');
 const source=document.createElement('canvas'),s=Math.min(1,800/Math.max(w,h));
 source.width=Math.max(1,Math.round(w*s));source.height=Math.max(1,Math.round(h*s));
 const ctx=source.getContext('2d',{willReadFrequently:true});
 ctx.imageSmoothingQuality='high';
 ctx.drawImage(canvas,0,0,source.width,source.height);
 const image=ctx.getImageData(0,0,source.width,source.height);
 source.width=source.height=1;
 notify(.12);
 if(!worker&&!local){
  try{
   worker=new Worker(script);
   worker.onmessage=({data})=>{
    const item=awaiting.get(data.request);
    if(!item)return;
    if(typeof data.progress==='number'){item.notify(data.progress);return}
    awaiting.delete(data.request);
    if(data.error)item.reject(Error(data.error));else item.resolve(data.result)
   };
   worker.onerror=event=>{
    event.preventDefault();
    worker?.terminate();worker=null;local=createMatcher();
    for(const item of awaiting.values())item.resolve(local(item.image,item.notify));
    awaiting.clear()
   }
  }catch(e){local=createMatcher()}
 }
 if(local)return local(image,notify);
 return new Promise((resolve,reject)=>{
  const request=++seq;
  awaiting.set(request,{resolve,reject,notify,image});
  try{worker.postMessage({request,image})}
  catch(e){awaiting.delete(request);reject(e)}
 })
}
window.NivaVision={match}
})();
