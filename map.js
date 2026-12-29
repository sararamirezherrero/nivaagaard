/* A schematic, thematic rehang. Only the connections between rooms come
   from the visitor guide, pp. 28–55. No museum location data is implied. */
(() => {
  'use strict';
  const rooms = [
    {name:'Søjlesalen', theme:'Everyday life', subjects:['Daily'], bounds:[151,203,153,95], color:'#e7d9c8', lead:'199'},
    {name:'Blå Sal', theme:'At sea', subjects:['Sea'], bounds:[19,203,132,95], color:'#cedfe6', lead:'061'},
    {name:'Grøn Sal', theme:'Land and city', subjects:['Landscape','Architecture'], bounds:[304,203,147,95], color:'#d5dece', lead:'107'},
    {name:'Forrum', theme:'Portraits', subjects:['Portrait'], bounds:[179,101,172,67], color:'#e7dece', lead:'185'},
    {name:'Left gallery', theme:'Figures and animals', subjects:['Figures','Animals'], bounds:[69,28,110,140], color:'#e1dcd3', lead:'126'},
    {name:'Central Sal', theme:'Family ties', subjects:['Family'], bounds:[179,28,172,73], color:'#e5d6d0', lead:'131'},
    {name:'Right gallery', theme:'Stories and still lifes', subjects:['Stories','Still-life'], bounds:[351,28,110,140], color:'#dedbd0', lead:'234'}
  ];
  const roomOf = w => rooms.find(r => r.subjects.includes(w.subject)) || rooms[0];
  const unit = n => String(n).padStart(2,'0');
  const byId = id => works.find(w => w.id === String(id).padStart(3,'0'));
  rooms.forEach(room => { room.works = works.filter(w => roomOf(w) === room) });

  const dialog = document.createElement('dialog');
  dialog.id='nivaMap';
  dialog.setAttribute('aria-labelledby','nmTitle');
  dialog.setAttribute('aria-describedby','nmDisclaimer');
  dialog.innerHTML=`
    <div class="nm-frame">
      <div class="nm-head">
        <h2 id="nmTitle">Museum map</h2>
        <button type="button" class="nm-close" aria-label="Close map" autofocus><svg aria-hidden="true"><use href="#x"/></svg></button>
      </div>
      <p id="nmDisclaimer"><strong>Demo</strong> The artworks are grouped by theme here. Their room locations are simulated.</p>
      <div class="nm-grid">
        <section class="nm-pane" aria-label="Schematic map">
          <div class="nm-sizing">
            <div class="nm-drawing" role="group" aria-label="Choose a gallery">
              <svg class="nm-walls" aria-hidden="true" viewBox="0 0 480 346">
                <path d="M108 28V9H422V28M139 28H391 M311 168V203M342 168V203"/>
                <path d="M108 28H69V168H311 M342 168H461V28H422 M179 28V118 M179 149V168 M351 28V118 M351 149V168 M179 101H249 M281 101H351"/>
                <path d="M311 203H19V298H211 M244 298H451V203H342 M151 203V234 M151 266V298 M304 203V234 M304 266V298"/>
                <path class="nm-entry" d="M227.5 317V296m-6 7 6-7 6 7"/>
              </svg>
              <span class="nm-entrance">Entrance</span>
            </div>
          </div>
          <div class="nm-caption">
            <span>Choose a room</span>
            <a href="https://autismgoto.com/wp-content/uploads/2024/03/Nivaagaards-Malerisamling-social-praesentation-.pdf#page=28" target="_blank" rel="noopener">Room guide ↗</a>
          </div>
        </section>
        <section class="nm-exhibit" aria-label="Gallery selection">
          <div class="nm-subhead">
            <div aria-live="polite" aria-atomic="true">
              <h3 id="nmRoom"></h3>
              <p class="nm-topic"></p>
            </div>
            <div class="nm-controls">
              <button type="button" aria-label="Previous room" class="nm-prev"><svg aria-hidden="true"><use href="#left"/></svg></button>
              <button type="button" aria-label="Next room" class="nm-next"><svg aria-hidden="true"><use href="#right"/></svg></button>
            </div>
          </div>
          <div class="nm-list" role="list" aria-labelledby="nmRoom"></div>
        </section>
      </div>
    </div>`;
  document.body.append(dialog);

  const get = selector => dialog.querySelector(selector);
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const makeButton = (cls,label,run) => {
    const button = el('button',cls);
    button.type = 'button';
    button.setAttribute('aria-label',label);
    button.onclick = run;
    return button;
  };
  const list = get('.nm-list');
  const plan = get('.nm-drawing');
  let selected, target, observer;
  const close = () => { if (dialog.open) dialog.close() };
  const activate = (w,action) => {
    close();
    window.NivaVisit[action](w.id);
  };

  rooms.forEach((room,i) => {
    const b = makeButton('nm-room', room.name+' · '+room.theme, () => selectRoom(room));
    const [x,y,width,height] = room.bounds;
    Object.assign(b.style,{left:x/480*100+'%',top:y/346*100+'%',width:width/480*100+'%',height:height/346*100+'%'});
    b.style.setProperty('--room-color',room.color);
    b.append(el('span','nm-number',unit(i+1)),el('span','nm-name',room.name));
    room.btn = b;
    plan.append(b);
  });
  const putImage = node => {
    const w=byId(node.dataset.work);
    const picture=window.NivaVisit.picture(w);
    picture.setAttribute('aria-hidden','true');
    node.replaceChildren(picture);
  };
  function renderWork(w) {
    const row=el('div','nm-row');
    row.setAttribute('role','listitem');
    const card=makeButton('nm-work','View '+w.title+' by '+w.artist,()=>activate(w,'show'));
    const photo=el('span','nm-pic');
    photo.dataset.work=w.id;
    const caption=el('span','nm-copy');
    if(w===target) {
      row.classList.add('nm-picked');
      caption.append(el('span','nm-eyebrow','Selected work'));
    }
    caption.append(el('span','nm-workname',w.title),el('small','nm-artist',w.artist+' · '+w.date));
    card.append(photo,caption);
    const jump=makeButton('nm-jump','View '+w.title+' on timeline',()=>activate(w,'go'));
    jump.title='View on timeline';
    jump.innerHTML='<svg aria-hidden="true"><use href="#timeline"/></svg>';
    if(w===target) jump.append(el('span','','View on timeline'));
    row.append(card,jump);
    list.append(row);
    if(observer) observer.observe(photo);
    else putImage(photo);
  }
  function selectRoom(room) {
    selected = room;
    rooms.forEach(r => {
      r.btn.setAttribute('aria-pressed',String(r===room));
      r.btn.classList.toggle('nm-located',Boolean(target && roomOf(target)===r));
    });
    get('#nmRoom').textContent=room.name;
    get('.nm-topic').textContent=room.theme+' · '+room.works.length+' entries';
    const first = target && roomOf(target)===room ? target : room.works.find(w=>w.id===room.lead);
    observer?.disconnect();
    list.replaceChildren();
    if(first) renderWork(first);
    for(const w of room.works) if(w!==first) renderWork(w);
    list.scrollTop=0;
  }
  function open(id) {
    target = id == null ? null : byId(id);
    if(!dialog.open) dialog.showModal();
    if(!observer && 'IntersectionObserver' in window) {
      observer = new IntersectionObserver(entries=>{
        for(const entry of entries) if(entry.isIntersecting && entry.target.isConnected) {
          observer.unobserve(entry.target);
          putImage(entry.target);
        }
      },{root:list,rootMargin:'150px'});
    }
    selectRoom(target ? roomOf(target) : rooms[0]);
    dialog.scrollTop=0;
  }
  const adjacent = dir => selectRoom(rooms[(rooms.indexOf(selected)+dir+rooms.length)%rooms.length]);
  get('.nm-next').onclick=()=>adjacent(1);
  get('.nm-prev').onclick=()=>adjacent(-1);
  get('.nm-close').onclick=close;
  dialog.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault();
      adjacent(e.key==='ArrowRight'?1:-1);
      if(e.target.closest('.nm-room,.nm-row')) selected.btn.focus({preventScroll:true});
    }
  });
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();
  });
  dialog.addEventListener('close',()=>{
    if(dialog.open)return;
    observer?.disconnect();
    list.replaceChildren();
  });
  window.NivaMap=Object.freeze({open,close});
})();
