function uid(){return Math.random().toString(36).slice(2,10)}
let setupStep=1;
const isLocal=/^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(location.hostname)||location.protocol==='file:';
const LINK=isLocal?'':location.origin+location.pathname+'#book';
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DEF={name:'My Practice',tag:'Pick a time that suits you. I’ll confirm right away.',start:9,end:17,days:[1,2,3,4,5],buf:10,notice:2,protect:[{s:720,e:780,n:'Lunch'}],svcs:[{id:'a',n:'Consult',d:30},{id:'b',n:'Follow-up',d:45},{id:'c',n:'Deep session',d:90}]};
let myId=uid(),cfg=structuredClone(DEF),books=[],busy=[],owner=false,preview=location.hash==='#book',tab='cal',db=null,dayI=0,svc='b',pick=null,step=1,done=null,armed=null,demo=true,page='app',calOpen=false,cal={v:'d',y:0,m:0},ready=false;
const D0=new Date();D0.setHours(0,0,0,0);
const dd=i=>{const d=new Date(D0);d.setDate(d.getDate()+i);return d};
const key=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const fmt=m=>{const h=Math.floor(m/60),x=m%60;return (h%12||12)+':'+String(x).padStart(2,'0')+(h<12?' am':' pm')};
const hm=m=>m>=60?(m/60).toFixed(1).replace('.0','')+'h':m+'m';
const sv=id=>cfg.svcs.find(s=>s.id===id)||cfg.svcs[0];
function toast(t){const e=$('toast');e.textContent=t;e.classList.add('show');setTimeout(()=>e.classList.remove('show'),2400)}
const tOpts=v=>Array.from({length:35},(_,i)=>300+i*30).map(m=>`<option value="${m}" ${m===v?'selected':''}>${fmt(m)}</option>`).join('');
function readP(){document.querySelectorAll('[data-pn]').forEach(i=>{const k=+i.dataset.pn,s=+document.querySelector('[data-ps="'+k+'"]').value,e=+document.querySelector('[data-pe="'+k+'"]').value;cfg.protect[k]={n:i.value||'Protected',s,e:Math.max(e,s+30)}})}
function free(date,d){
 if(!cfg.days.includes(date.getDay()))return[];
 const k=key(date),b=busy.filter(x=>x.date===k),now=new Date(),isT=k===key(now),lim=now.getHours()*60+now.getMinutes()+cfg.notice*60,out=[];
 for(let s=cfg.start*60;s+d<=cfg.end*60;s+=15){
  if(isT&&s<lim)continue;
  if((cfg.protect||[]).some(p=>s<p.e&&s+d>p.s))continue;
  if(b.some(x=>s<x.s+x.d+cfg.buf&&s+d+cfg.buf>x.s))continue;
  const bf=b.filter(x=>x.s+x.d<=s).pop(),af=b.find(x=>x.s>=s+d);
  let sc=0,why='A quiet stretch';
  if(bf&&s-(bf.s+bf.d)<=cfg.buf+5){sc=2;why='Right after your previous booking'}
  else if(af&&af.s-(s+d)<=cfg.buf+5){sc=1.5;why='Leads into your next booking'}
  out.push({s,sc,why})}
 return out}
function suggest(date,d){const f=free(date,d).sort((a,b)=>b.sc-a.sc||a.s-b.s),p=[];f.forEach(o=>{if(p.length<3&&!p.some(x=>Math.abs(x.s-o.s)<d))p.push(o)});return p.sort((a,b)=>a.s-b.s)}
async function save(item){ // item: {id,date,s,d,name,svc,email,note,blk}
 const bk={...item},bz={date:item.date,s:item.s,d:item.d};
 if(db){try{await db.doc('busy/'+item.id).set(bz);const r=db.doc('requests/'+myId),g=await r.get();await r.set({items:[...(g.exists?g.data().items||[]:[]),bk]})}catch(e){toast('Couldn’t save. Check your access and try again.');return false}}
 else{busy.push({...bz,id:item.id});books.push(bk);render()}
 return true}
async function cancel(id){
 if(db){try{const b=books.find(x=>x.id===id),r=db.doc('requests/'+(b?b._doc:myId)),g=await r.get();await r.set({items:(g.data().items||[]).filter(x=>x.id!==id)});await db.doc('busy/'+id).delete()}catch(e){toast('Couldn’t cancel that booking.')}}
 else{books=books.filter(x=>x.id!==id);busy=busy.filter(x=>x.id!==id);render()}
 armed=null;toast('Appointment cancelled')}
function strip(fn){const ds=[-1,0,1,2].map(o=>dayI+o);return '<div class="strip" role="group" aria-label="Choose a day"><button class="nav" data-shift="-1" aria-label="Previous day" '+(fn&&dayI<=0?'disabled':'')+'>‹</button>'+ds.map(i=>{const d=dd(i),off=fn&&(i<0||!free(d,sv(svc).d).length);return `<button class="day" data-day="${i}" aria-pressed="${i===dayI}" ${off?'disabled':''}><small>${d.toLocaleDateString('en-US',{weekday:'short'})}</small><b>${d.getDate()}</b><small>${d.toLocaleDateString('en-US',{month:'short'})}</small></button>`}).join('')+'<button class="nav" data-shift="1" aria-label="Next day">›</button></div>'+(calOpen?pickerHTML(fn):'')}
function pickerHTML(fn){const{v,y,m}=cal,MN=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];let head,body;
 if(v==='d'){head=`<button class="pk" data-pv="m">${new Date(y,m,1).toLocaleDateString('en-US',{month:'long',year:'numeric'})}</button>`;const f=new Date(y,m,1).getDay(),n=new Date(y,m+1,0).getDate();let c='';for(let i=0;i<f;i++)c+='<span></span>';
  for(let k=1;k<=n;k++){const d=new Date(y,m,k),i=Math.round((d-D0)/864e5),off=fn&&(i<0||!cfg.days.includes(d.getDay()));c+=`<button class="pd" data-pday="${i}" aria-pressed="${i===dayI}" ${off?'disabled':''}>${k}</button>`}
  body='<div class="pg">'+['S','M','T','W','T','F','S'].map(x=>`<small>${x}</small>`).join('')+c+'</div>'}
 else if(v==='m'){head=`<button class="pk" data-pv="y">${y}</button>`;body='<div class="pg3">'+MN.map((n,i)=>`<button class="pd" data-pm="${i}" aria-pressed="${i===m}">${n}</button>`).join('')+'</div>'}
 else{const y0=y-y%12;head=`<span class="pk">${y0} – ${y0+11}</span>`;body='<div class="pg3">'+Array.from({length:12},(_,i)=>`<button class="pd" data-py="${y0+i}" aria-pressed="${y0+i===y}">${y0+i}</button>`).join('')+'</div>'}
 return `<div class="card pick"><div class="row" style="justify-content:space-between;margin-bottom:0"><button class="nav" data-pstep="-1" aria-label="Previous">‹</button>${head}<button class="nav" data-pstep="1" aria-label="Next">›</button></div>${body}</div>`}
function svcChips(){return '<div class="chips" role="group" aria-label="Service">'+cfg.svcs.map(s=>`<button class="chip" data-svc="${s.id}" aria-pressed="${s.id===svc}">${esc(s.n)} · ${s.d}m</button>`).join('')+(owner&&!preview?`<button class="chip" data-svc="blk" aria-pressed="${svc==='blk'}">Block time · 1h</button>`:'')+'</div>'}
function head(){
 if(!owner||preview)return '';
 return `<div class="bar">${brand(34)}<div class="tabs">${[['cal','Calendar'],['share','Booking page'],['set','Settings']].map(([k,l])=>`<button data-tab="${k}" aria-pressed="${tab===k}">${l}</button>`).join('')}</div><div class="sp"></div></div>`}
function calView(){
 const d=dd(dayI),k=key(d),ap=books.filter(x=>x.date===k).sort((a,b)=>a.s-b.s),S=cfg.start*60,E=cfg.end*60,PX=64/60,rows=cfg.end-cfg.start;
 const booked=ap.filter(a=>!a.blk).reduce((t,a)=>t+a.d,0),total=E-S,isT=dayI===0;
 let h='';for(let m=S;m<E;m+=60)h+=`<div class="hr" style="top:${12+(m-S)*PX}px"><span>${fmt(m).replace(':00','')}</span></div>`;
 h+='<div class="lane">';let c=S;
 ap.forEach(a=>{if(a.s-c>=30)h+=`<div class="gap" style="top:${(c-S)*PX+3}px;height:${(a.s-c)*PX-6}px">${hm(a.s-c)} open</div>`;c=Math.max(c,a.s+a.d)});
 if(E-c>=30)h+=`<div class="gap" style="top:${(c-S)*PX+3}px;height:${(E-c)*PX-6}px">${hm(E-c)} open</div>`;
 (cfg.protect||[]).forEach(p=>{const a=Math.max(p.s,S),b=Math.min(p.e,E);if(b>a)h+=`<div class="gap prot" style="top:${(a-S)*PX+3}px;height:${(b-a)*PX-6}px">🔒 ${esc(p.n)} · protected</div>`});
 ap.forEach(a=>{const i=cfg.svcs.findIndex(s=>s.id===a.svc);h+=`<button class="appt ${a.blk?'blk':'k'+(i%3)}" data-cx="${a.id}" style="top:${(a.s-S)*PX+2}px;height:${a.d*PX-4}px" title="Select to cancel"><b>${armed===a.id?'Select again to cancel':esc(a.name)}</b><span>${fmt(a.s)} – ${fmt(a.s+a.d)} · ${a.blk?'Blocked':esc(sv(a.svc).n)}</span></button>`});
 h+='</div>';const n=new Date(),nm=n.getHours()*60+n.getMinutes();if(isT&&nm>=S&&nm<E)h+=`<div class="now" style="top:${12+(nm-S)*PX}px"></div>`;
 const isOff=!cfg.days.includes(d.getDay()),s=svc==='blk'?{d:60,n:'Block'}:sv(svc),sug=isOff?[]:suggest(d,s.d);
 return `<div class="grid"><div><h1>${d.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'})}</h1>
 <div class="stats"><div class="stat"><b>${ap.filter(a=>!a.blk).length}</b>bookings</div><div class="stat"><b>${isOff?'Off':Math.round(booked/total*100)+'%'}</b>booked</div><div class="stat"><b>${isOff?'-':hm(Math.max(0,total-ap.reduce((t,a)=>t+a.d,0)))}</b>open</div></div>
 ${strip(false)}${isOff?'<div class="empty">You don’t work this day. Change working days in Settings.</div>':`<div class="tl" style="--rows:${rows}">${h}</div>`}</div>
 <div><div class="card"><h2>Book a client</h2><p>Pick a service. Calensche suggests the times that keep your day tight.</p>${svcChips()}
 <label for="cn">${svc==='blk'?'Reason':'Client name'}</label><input type="text" id="cn" placeholder="${svc==='blk'?'Lunch, admin, travel':'Full name'}">
 ${sug.length?sug.map(o=>`<button class="sug" data-sug="${o.s}"><span><b>${fmt(o.s)}</b><small>${o.why}</small></span>${o.sc>=2?'<span class="tag">Best fit</span>':''}</button>`).join(''):`<div class="empty">${isOff?'No work hours this day.':'No room for that on this day. Try a shorter service or another day.'}</div>`}</div></div></div>`}
function shareView(){
 return `<div class="grid"><div><h1>Your booking page</h1><p class="mute">Clients see only your open times, never who else is booked. Every booking lands on your calendar.</p>
 <div class="card"><h2>Send it to clients</h2><p>Copy your booking link below. For clients to book, give each one Contributor access with the Share button at the top of this page.</p><label for="lnk">Your booking link</label><div class="row"><input type="text" id="lnk" readonly value="${LINK}" placeholder="Appears after you put the app on Netlify" style="flex:1;min-width:0"><button class="btn p" id="copyLnk" ${LINK?'':'disabled'}>Copy link</button></div>${LINK?'':'<p class="mute" style="margin:0 0 12px;font-size:14px">You are viewing the app on your own computer, so this address would only work for you. Once the app is on Netlify, your public link shows here automatically.</p>'}
 <label for="msg">Message to paste into email or chat</label><textarea id="msg" rows="6" readonly>Hi, you can book time with ${esc(cfg.name)} here: ${LINK||'[your Netlify link]'}
Choose a service, pick a day, then select a time. You’ll see only my open slots, and I’ll get your booking instantly.</textarea>
 <button class="btn" id="seeCl">Preview as a client</button></div></div>
 <div><div class="card"><h2>What clients see</h2><p>${cfg.svcs.map(s=>esc(s.n)+' ('+s.d+'m)').join(', ')}. Open ${cfg.days.map(d=>['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d]).join(', ')}, ${fmt(cfg.start*60)} to ${fmt(cfg.end*60)}. Bookings need ${cfg.notice}h notice.</p></div></div></div>`}
function setView(){
 return `<h1>Settings</h1><div class="grid" style="margin-top:16px"><div>
 <div class="card"><h2>Your practice</h2><p>Shown at the top of your booking page.</p><label for="sn">Name</label><input type="text" id="sn" value="${esc(cfg.name)}"><label for="st">Welcome line</label><input type="text" id="st" value="${esc(cfg.tag)}"></div>
 <div class="card"><h2>Working hours</h2><p>Clients can only book inside these hours.</p><div class="tog" role="group" aria-label="Working days">${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((n,i)=>`<button class="chip" data-wd="${i}" aria-pressed="${cfg.days.includes(i)}">${n}</button>`).join('')}</div>
 <div class="two"><div><label for="hs">Start</label><select id="hs">${Array.from({length:15},(_,i)=>i+5).map(h=>`<option value="${h}" ${h===cfg.start?'selected':''}>${fmt(h*60)}</option>`).join('')}</select></div><div><label for="he">End</label><select id="he">${Array.from({length:15},(_,i)=>i+8).map(h=>`<option value="${h}" ${h===cfg.end?'selected':''}>${fmt(h*60)}</option>`).join('')}</select></div></div>
 <label style="margin-top:6px">Protected hours</label><p class="mute" style="margin:0 0 10px;font-size:14px">Clients can never book these times, and Calensche won’t suggest them to you.</p>${(cfg.protect||[]).map((p,i)=>`<div class="row"><input type="text" data-pn="${i}" value="${esc(p.n)}" aria-label="Label" style="flex:1;min-width:0"><select data-ps="${i}" aria-label="From" style="width:auto">${tOpts(p.s)}</select><select data-pe="${i}" aria-label="To" style="width:auto">${tOpts(p.e)}</select><button class="btn" data-prm="${i}" aria-label="Remove protected hours">✕</button></div>`).join('')}<button class="btn" id="addP">Add protected hours</button></div>
 </div><div>
 <div class="card"><h2>Smart rules</h2><p>Calensche uses these when offering times.</p><div class="two"><div><label for="bf">Buffer (min)</label><input type="number" id="bf" min="0" max="60" step="5" value="${cfg.buf}"></div><div><label for="nt">Notice (hours)</label><input type="number" id="nt" min="0" max="72" value="${cfg.notice}"></div></div></div>
 <div class="card"><h2>Services</h2><p>Name and length in minutes.</p>${cfg.svcs.map((s,i)=>`<div class="row"><input type="text" data-sn="${i}" value="${esc(s.n)}" aria-label="Service name"><input type="number" data-sd="${i}" value="${s.d}" min="15" step="15" style="width:84px" aria-label="Minutes"><button class="btn" data-rm="${i}" aria-label="Remove service" ${cfg.svcs.length<2?'disabled':''}>✕</button></div>`).join('')}
 <button class="btn" id="addSv">Add service</button></div>
 <button class="btn p" id="saveCfg" style="width:100%">Save settings</button><button class="btn" id="logout" style="width:100%;margin-top:10px">Log out</button></div></div>`}
function clientView(){
 const s=sv(svc),d=dd(dayI),f=free(d,s.d);
 let b='';
 if(done)return `<div class="cl"><div class="card ok"><div class="tick">✓</div><h2>You’re booked</h2><p>${esc(done.name)}, your ${esc(sv(done.svc).n.toLowerCase())} with ${esc(cfg.name)} is on ${dd(done.i).toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'})} at ${fmt(done.s)}.</p><button class="btn" id="again">Book another time</button></div></div>`;
 b=`<div class="card"><h2>1. What do you need?</h2><p> </p>${svcChips()}</div>
 <div class="card"><h2>2. Pick a day</h2>${strip(true)}</div>
 <div class="card"><h2>3. Pick a time</h2>${f.length?`<div class="slots">${f.filter(o=>o.s%30===0||f.length<8).map(o=>`<button class="slot" data-slot="${o.s}" aria-pressed="${pick===o.s}">${fmt(o.s)}</button>`).join('')}</div>`:'<div class="empty" style="margin-top:8px">No times left this day. Try another day.</div>'}</div>
 ${pick!=null?`<div class="card"><h2>4. Your details</h2><div class="sum">${esc(s.n)}, ${d.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'})}, ${fmt(pick)} – ${fmt(pick+s.d)}</div><label for="bn">Full name</label><input type="text" id="bn"><label for="be">Email</label><input type="email" id="be"><label for="bt">Anything we should know? (optional)</label><input type="text" id="bt"><button class="btn p" id="confirm" style="width:100%">Confirm booking</button></div>`:''}`;
 return `<div class="cl"><div class="hero"><div class="logo">${esc(cfg.name.replace(/^Dr\.?\s*/,'')[0]||'C')}</div><h1>${esc(cfg.name)}</h1><p class="mute">${esc(cfg.tag)}</p></div>${preview&&location.hash!=='#book'?'<button class="btn" id="back" style="margin-bottom:12px">Back to my calendar</button>':''}${b}</div>`}
function render(){
 const a=document.activeElement&&document.activeElement.id;
 if(!ready){$('root').innerHTML='';return}
 page=route();
 if(page!=='app'&&!preview){$('root').innerHTML=pageHTML(page);return}
 const body=(!owner||preview)?clientView():tab==='cal'?calView():tab==='share'?shareView():setView();
 $('root').innerHTML=head()+body;
 if(a&&$(a)&&$(a).tagName==='INPUT')$(a).focus()}
$('root').addEventListener('click',async e=>{
 const t=e.target.closest('button');if(!t)return;const q=n=>t.dataset[n];
 if(page==='setup')readSetup();
 if(q('shift')){dayI+=+q('shift');if(!owner||preview)dayI=Math.max(0,dayI);pick=null;render()}
 else if(t.id==='calBtn'){calOpen=!calOpen;const d=dd(dayI);cal={v:'d',y:d.getFullYear(),m:d.getMonth()};render()}
 else if(q('pv')){cal.v=q('pv');render()}
 else if(q('pstep')){const k=+q('pstep');if(cal.v==='d'){const d=new Date(cal.y,cal.m+k,1);cal.y=d.getFullYear();cal.m=d.getMonth()}else cal.y+=cal.v==='m'?k:12*k;render()}
 else if(q('pm')){cal.m=+q('pm');cal.v='d';render()}
 else if(q('py')){cal.y=+q('py');cal.v='m';render()}
 else if(q('pday')){dayI=+q('pday');calOpen=false;pick=null;render()}
 else if(t.id==='logout'){try{localStorage.removeItem('cs_in')}catch(x){}location.hash='landing';render()}
 else if(t.id==='copyLnk'){const i=$('lnk');i.select();let ok=false;try{ok=document.execCommand('copy')}catch(x){}toast(ok?'Link copied':'Link selected. Copy it from your keyboard')}
 else if(t.id==='setNext'){if(setupStep<3){setupStep++;render()}else finishSetup()}
 else if(t.id==='setBack'){setupStep--;render()}
 else if(t.id==='setSkip'){finishSetup()}
 else if(t.id==='doLogin'){if(!/.+@.+\..+/.test($('lem').value.trim())||!$('lpw').value){toast('Enter your email and password');return}enter()}
 else if(t.id==='doSignup'){const nm=$('sg1').value.trim(),pr=$('sg2').value.trim();if(!nm||!/.+@.+\..+/.test($('sg3').value.trim())||$('sg4').value.length<8){toast('Add your name, a valid email and a password of 8+ characters');return}if(pr)cfg.name=pr;enter(true)}
 else if(q('tab')){tab=q('tab');render()}
 else if(q('day')!==undefined){dayI=+q('day');pick=null;render()}
 else if(q('svc')){svc=q('svc');pick=null;render()}
 else if(q('cx')){if(armed===q('cx'))cancel(q('cx'));else{armed=q('cx');render()}}
 else if(q('sug')){const s=+q('sug'),blk=svc==='blk',nm=($('cn').value||'').trim();if(!nm){toast(blk?'Add a reason first':'Add the client’s name first');$('cn').focus();return}
  if(await save({id:uid(),date:key(dd(dayI)),s,d:blk?60:sv(svc).d,name:nm,svc:blk?'':svc,blk})){toast(blk?'Time blocked':'Booked '+nm.split(' ')[0]+' at '+fmt(s));$('cn').value=''}}
 else if(q('slot')){pick=+q('slot');render()}
 else if(t.id==='confirm'){const nm=$('bn').value.trim(),em=$('be').value.trim();if(!nm||!/.+@.+\..+/.test(em)){toast('Enter your name and a valid email');return}
  if(!free(dd(dayI),sv(svc).d).some(o=>o.s===pick)){toast('That time was just taken. Pick another.');pick=null;render();return}
  if(await save({id:uid(),date:key(dd(dayI)),s:pick,d:sv(svc).d,name:nm,email:em,note:$('bt').value,svc})){done={name:nm,svc,i:dayI,s:pick};pick=null;render()}}
 else if(t.id==='again'){done=null;render()}
 else if(t.id==='seeCl'){preview=true;dayI=0;render()}else if(t.id==='back'){preview=false;render()}
 else if(q('wd')){const i=+q('wd'),a=cfg.days;cfg.days=a.includes(i)?a.filter(x=>x!==i):[...a,i].sort();render()}
 else if(t.id==='addP'){readP();(cfg.protect=cfg.protect||[]).push({s:900,e:960,n:'Protected'});render()}
 else if(q('prm')){readP();cfg.protect.splice(+q('prm'),1);render()}
 else if(t.id==='addSv'){cfg.svcs.push({id:uid(),n:'New service',d:30});render()}
 else if(q('rm')){cfg.svcs.splice(+q('rm'),1);svc=cfg.svcs[0].id;render()}
 else if(t.id==='saveCfg'){readP();cfg.name=$('sn').value||'My practice';cfg.tag=$('st').value;cfg.start=+$('hs').value;cfg.end=Math.max(+$('he').value,cfg.start+1);cfg.buf=+$('bf').value||0;cfg.notice=+$('nt').value||0;
  document.querySelectorAll('[data-sn]').forEach(i=>cfg.svcs[+i.dataset.sn].n=i.value||'Service');document.querySelectorAll('[data-sd]').forEach(i=>cfg.svcs[+i.dataset.sd].d=Math.max(15,+i.value||30));
  if(db){try{await db.doc('config/main').set(cfg)}catch(x){toast('Only the page owner can save settings.');return}}
  toast('Settings saved');render()}});
const LOGO=(z=40)=>`<svg width="${z}" height="${z}" viewBox="0 0 48 48" role="img" aria-label="Calensche logo"><rect width="48" height="48" rx="14" fill="var(--pine)"/><rect x="11" y="14" width="26" height="24" rx="7" fill="none" stroke="var(--on-pine)" stroke-width="3"/><path d="M18 9v8M30 9v8" stroke="var(--mint)" stroke-width="3" stroke-linecap="round"/><path d="M29.5 24.5a6 6 0 1 0 0 7" fill="none" stroke="var(--mint)" stroke-width="3.4" stroke-linecap="round"/></svg>`;
const brand=z=>`<span class="brand">${LOGO(z)}<b>Calensche</b></span>`;
function route(){if(!owner)return 'app';const h=location.hash.slice(1);if(['landing','login','signup','app','setup'].includes(h))return h;let seen=false;try{seen=localStorage.getItem('cs_in')==='1'}catch(e){}return seen?'app':'landing'}
async function enter(isNew){try{localStorage.setItem('cs_in','1')}catch(x){}if(isNew){setupStep=1;location.hash='setup';render();toast('Welcome to Calensche')}else{location.hash='app';render();toast('Welcome back')}}
const HERO=`<svg class="hero-art" viewBox="0 0 360 300" role="img" aria-label="Illustration of a person wearing a headset, typing on a laptop"><circle cx="190" cy="160" r="128" fill="var(--mint)" opacity=".55"/><rect x="64" y="130" width="12" height="82" rx="6" fill="var(--mute)"/><rect x="66" y="205" width="86" height="12" rx="6" fill="var(--mute)"/><rect x="106" y="217" width="8" height="60" fill="var(--mute)"/><rect x="82" y="277" width="56" height="8" rx="4" fill="var(--mute)"/><path d="M106 210 L170 210 L174 262" stroke="#23413f" stroke-width="20" stroke-linecap="round" stroke-linejoin="round" fill="none"/><rect x="164" y="262" width="26" height="9" rx="4" fill="#10302e"/><rect x="92" y="136" width="48" height="82" rx="22" fill="var(--accent)"/><circle cx="116" cy="100" r="26" fill="#1d1d1d"/><circle cx="124" cy="108" r="22" fill="#a8693f"/><path d="M98 98a26 26 0 0 1 52 0" stroke="var(--pine)" stroke-width="5" fill="none" stroke-linecap="round"/><rect x="92" y="100" width="11" height="20" rx="5" fill="var(--pine)"/><path d="M98 118q4 26 34 18" stroke="var(--pine)" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="134" cy="136" r="4.5" fill="var(--pine)"/><path d="M118 152L142 190L182 206" stroke="var(--accent)" stroke-width="15" stroke-linecap="round" stroke-linejoin="round" fill="none"/><circle cx="184" cy="206" r="7.5" fill="#a8693f"/><rect x="140" y="222" width="220" height="10" rx="4" fill="var(--pine)"/><rect x="150" y="232" width="8" height="58" fill="var(--pine)"/><rect x="340" y="232" width="8" height="58" fill="var(--pine)"/><path d="M236 150L336 132L336 208L236 214Z" fill="var(--surface)" stroke="var(--pine)" stroke-width="4" stroke-linejoin="round"/><path d="M248 166L322 153" stroke="var(--mint)" stroke-width="12" stroke-linecap="round"/><path d="M248 186L300 177" stroke="#f2e3c6" stroke-width="12" stroke-linecap="round"/><path d="M200 214L340 207L352 222L190 224Z" fill="var(--pine)"/><rect x="228" y="52" width="104" height="46" rx="16" fill="var(--surface)" stroke="var(--pine)" stroke-width="3"/><path d="M250 98l-6 14 18-14z" fill="var(--surface)" stroke="var(--pine)" stroke-width="3" stroke-linejoin="round"/><circle cx="256" cy="75" r="5" fill="var(--accent)"/><circle cx="280" cy="75" r="5" fill="var(--accent)"/><circle cx="304" cy="75" r="5" fill="var(--accent)"/></svg>`;
function readSetup(){const g=id=>document.getElementById(id);
 if(g('su1')){cfg.name=g('su1').value.trim()||cfg.name;cfg.tag=g('su2').value}
 if(g('suhs')){cfg.start=+g('suhs').value;cfg.end=Math.max(+g('suhe').value,cfg.start+1);readP()}
 document.querySelectorAll('[data-sn]').forEach(i=>cfg.svcs[+i.dataset.sn].n=i.value||'Service');
 document.querySelectorAll('[data-sd]').forEach(i=>cfg.svcs[+i.dataset.sd].d=Math.max(15,+i.value||30))}
async function finishSetup(){svc=cfg.svcs[0].id;if(db){try{await db.doc('config/main').set(cfg)}catch(x){}}location.hash='app';render();toast('You’re all set. Your booking link is in the Booking page tab.')}
function setupHTML(){
 const st=setupStep,titles=['Name your practice','When do you work?','What do you offer?'];let b='';
 if(st===1)b=`<label for="su1">Practice name</label><input type="text" id="su1" value="${esc(cfg.name)}"><label for="su2">Welcome line for clients</label><input type="text" id="su2" value="${esc(cfg.tag)}">`;
 if(st===2)b=`<label>Working days</label><div class="tog" role="group" aria-label="Working days">${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((n,i)=>`<button class="chip" data-wd="${i}" aria-pressed="${cfg.days.includes(i)}">${n}</button>`).join('')}</div>
 <div class="two"><div><label for="suhs">Start</label><select id="suhs">${Array.from({length:15},(_,i)=>i+5).map(h=>`<option value="${h}" ${h===cfg.start?'selected':''}>${fmt(h*60)}</option>`).join('')}</select></div><div><label for="suhe">End</label><select id="suhe">${Array.from({length:15},(_,i)=>i+8).map(h=>`<option value="${h}" ${h===cfg.end?'selected':''}>${fmt(h*60)}</option>`).join('')}</select></div></div>
 <label>Protected hours</label><p class="mute" style="margin:0 0 10px;font-size:14px">Clients can never book these times, for example lunch.</p>${(cfg.protect||[]).map((p,i)=>`<div class="row"><input type="text" data-pn="${i}" value="${esc(p.n)}" aria-label="Label" style="flex:1;min-width:0"><select data-ps="${i}" aria-label="From" style="width:auto">${tOpts(p.s)}</select><select data-pe="${i}" aria-label="To" style="width:auto">${tOpts(p.e)}</select><button class="btn" data-prm="${i}" aria-label="Remove protected hours">✕</button></div>`).join('')}<button class="btn" id="addP">Add protected hours</button>`;
 if(st===3)b=`${cfg.svcs.map((s,i)=>`<div class="row"><input type="text" data-sn="${i}" value="${esc(s.n)}" aria-label="Service name"><input type="number" data-sd="${i}" value="${s.d}" min="15" step="15" style="width:84px" aria-label="Minutes"><button class="btn" data-rm="${i}" aria-label="Remove service" ${cfg.svcs.length<2?'disabled':''}>✕</button></div>`).join('')}<button class="btn" id="addSv">Add service</button>`;
 return `<div class="auth"><a href="#landing" class="brand" aria-label="Calensche home">${LOGO(44)}<b>Calensche</b></a><div class="steps" role="img" aria-label="Step ${st} of 3">${[1,2,3].map(i=>`<i class="${i<=st?'on':''}"></i>`).join('')}</div><div class="card"><h2>${titles[st-1]}</h2><p>Step ${st} of 3. You can change all of this later in Settings.</p>${b}<div class="row" style="justify-content:space-between;margin:14px 0 0">${st>1?'<button class="btn" id="setBack">Back</button>':'<span></span>'}<button class="btn p" id="setNext">${st===3?'Finish':'Continue'}</button></div></div><button class="skip" id="setSkip">Skip for now</button></div>`}
function pageHTML(p){
 if(p==='setup')return setupHTML();
 if(p==='landing')return `<div class="lp"><header class="bar"><a class="brand" href="#landing" aria-label="Calensche home">${LOGO(38)}<b>Calensche</b></a><div class="sp"></div><a class="btn" href="#login">Log in</a><a class="btn p" href="#signup">Sign up free</a></header>
 <section class="hero2"><div><h1 class="big">Fill your day. Skip the back-and-forth.</h1><div class="tiles" aria-hidden="true">${[-1,0,1,2].map(i=>{const d=dd(i);return `<span class="${i===0?'on':''}"><small>${d.toLocaleDateString('en-US',{weekday:'short'})}</small><b>${d.getDate()}</b></span>`}).join('')}</div></div><div class="art">${HERO}<div class="chip2 a"><i>✓</i>Booked · 10:30 am</div><div class="chip2 b"><i>🔒</i>Lunch protected</div></div></section>
 <footer class="lf2"><svg class="doodle" viewBox="0 0 620 70" aria-hidden="true"><path class="dots" d="M56 36H156M204 36H296M344 36H424M480 36H536"/><rect x="10" y="18" width="40" height="36" rx="9"/><path d="M20 12v10M40 12v10M10 31h40M20 42h7M34 42h7"/><circle cx="180" cy="36" r="21"/><path d="M180 24v12l8 6"/><circle cx="320" cy="36" r="21"/><path d="M310 36l7 7 14-15"/><path d="M450 12l4 18 16 4-16 4-4 18-4-18-16-4 16-4z"/><rect x="540" y="16" width="60" height="32" rx="13"/><path d="M556 48l-4 11 14-11M556 32h2M570 32h2M584 32h2"/></svg><svg class="wave" viewBox="0 0 1000 44" preserveAspectRatio="none" aria-hidden="true"><path vector-effect="non-scaling-stroke" d="M0 22C60 4 120 40 190 22S320 4 380 22 500 40 570 22 700 4 760 22 880 40 1000 22"/></svg><div class="lrow"><a class="brand" href="#landing" aria-label="Calensche home">${LOGO(30)}<b>Calensche</b></a><span>© 2026 Calensche</span></div></footer></div>`;
 const sg=p==='signup';
 return `<div class="auth"><a href="#landing" class="brand" aria-label="Calensche home">${LOGO(44)}<b>Calensche</b></a><div class="card"><h2>${sg?'Create your account':'Welcome back'}</h2><p>${sg?'Set up your booking page in a few minutes.':'Log in to see your calendar.'}</p>`+
 (sg?`<label for="sg1">Your name</label><input type="text" id="sg1" autocomplete="name"><label for="sg2">Practice name</label><input type="text" id="sg2" placeholder="e.g. Dr. Obi Consulting"><label for="sg3">Email</label><input type="email" id="sg3" autocomplete="email"><label for="sg4">Password</label><input type="password" id="sg4" autocomplete="new-password" placeholder="At least 8 characters">`:`<label for="lem">Email</label><input type="email" id="lem" autocomplete="email"><label for="lpw">Password</label><input type="password" id="lpw" autocomplete="current-password">`)+
 `<button class="btn p" id="${sg?'doSignup':'doLogin'}" style="width:100%">${sg?'Create account':'Log in'}</button><p class="mute" style="margin:14px 0 0;text-align:center">${sg?'Already have an account? <a href="#login">Log in</a>':'New here? <a href="#signup">Create an account</a>'}</p></div><p class="mute" style="font-size:13px">Prototype note: passwords aren’t stored. Access to your calendar depends on who this page is shared with.</p></div>`}
addEventListener('hashchange',()=>{if(location.hash==='#book')preview=true;render()});
const T=p=>Promise.race([p,new Promise(r=>setTimeout(()=>r(null),3000))]);
// Live data and role
(async()=>{
 render();
 try{const u=await T(claude.use('user'));owner=(await u?.canEdit())??false;if(u)myId=await u.id()}catch(e){}
 try{db=await T(claude.use('db'))}catch(e){}
 if(db){demo=false;
  db.doc('config/main').onSnapshot(s=>{if(s.exists&&!(owner&&tab==='set')){cfg={...DEF,...s.data()};render()}});
  db.collection('busy').onSnapshot(s=>{busy=s.docs.map(x=>({id:x.id,...x.data()}));render()});
  if(owner)db.collection('requests').onSnapshot(s=>{books=s.docs.flatMap(x=>(x.data().items||[]).map(i=>({...i,_doc:x.id})));render()},()=>{})}
 else{owner=true}
 ready=true;render()})();