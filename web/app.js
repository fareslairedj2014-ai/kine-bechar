(async()=>{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const CFG=window.KINE||{};
const APP_VERSION=CFG.version||"dev";
const NATIVE=!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform());
const BASE=NATIVE&&CFG.site?CFG.site:new URL(".",location.href).href;
const lp=p=>p.split("/").map(encodeURIComponent).join("/");
const abs=p=>new URL(lp(p),BASE).href;
const mb=b=>b<1048576?(b/1048576).toFixed(1).replace(/^0\.0$/,"0.1")+" MB":Math.round(b/1048576)+" MB";
const HAS_CACHE="caches" in window;

/* ---------- data: network first, then the copy saved on the phone, then the copy inside the app ---------- */
const fetchT=(u,ms)=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);return fetch(u,{signal:c.signal,cache:"no-store"}).finally(()=>clearTimeout(t))};
async function loadJSON(name){
  const key=new URL("content/"+name,BASE).href;
  try{const r=await fetchT(key+"?t="+Date.now(),7000);if(r.ok){const j=await r.clone().json();if(HAS_CACHE)(await caches.open("kine-data")).put(key,r);return j}}catch(e){}
  if(HAS_CACHE){try{const r=await (await caches.open("kine-data")).match(key);if(r)return await r.json()}catch(e){}}
  try{const r=await fetch("content/"+name);if(r.ok)return await r.json()}catch(e){}
  return null}
const [CATD,FICH]=await Promise.all([loadJSON("catalog.json"),loadJSON("fiches.json")]);
if(!CATD){$("#splash").textContent="ما قدرتش نحمّل الدروس. حل الأبليكاسيون مرة وحدة بالنت.";return}
const MODS=CATD.MODS,CAT=CATD.CAT.slice(),PROG=CATD.PROG||{},BOOKS=CATD.BOOKS||[],L=FICH||[];
const MI={},MK={};MODS.forEach(m=>{MI[m.id]=m;MK[m.k]=m});
/* fiches: attach to a lesson (by id) or add as a lesson of their own in their module */
const FI={};L.forEach(l=>{FI[l.id]=l;const m=MK[l.mod];if(!m)return;l.m=m.id;
  if(!CAT.some(c=>c.id===l.id)){const after=CAT.map((c,i)=>[c,i]).filter(([c])=>c.m===m.id&&c.ch===(l.ch||"")).pop();CAT.splice(after?after[1]+1:CAT.length,0,{id:l.id,m:m.id,ch:l.ch||"",t:l.t,p:[]})}});
CAT.forEach(c=>{if(FI[c.id])c.f=1});
const CI={};CAT.forEach(c=>{CI[c.id]=c});
const modOf=x=>MI[x.m];
const YN={1:"1re année",2:"2e année",3:"3e année"},YC={1:"cy",2:"pk",3:"ik"};
const yOf=x=>modOf(x).y,lOfId=id=>FI[id.split("-")[0]];
const KEY="kine-bechar-v1";
let st={year:null,read:{},quiz:{},box:{},err:[],last:null,seen:null,cv:null};
try{const x=JSON.parse(localStorage.getItem(KEY)||"null");if(x&&typeof x==="object")st=Object.assign(st,x)}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}};
/* new lessons since the last catalog this phone saw */
const NEW=new Set();
if(st.seen&&st.cv!==CATD.v){const seen=new Set(st.seen);CAT.forEach(c=>{if(!seen.has(c.id))NEW.add(c.id)})}
if(st.cv!==CATD.v){st.seen=CAT.map(c=>c.id);st.cv=CATD.v;st.newIds=[...NEW];save()}else if(st.newIds)st.newIds.forEach(i=>NEW.add(i));
const LY=()=>L.filter(l=>l.m&&yOf(l)===st.year),CY=()=>CAT.filter(c=>yOf(c)===st.year),MY=()=>MODS.filter(m=>m.y===st.year);
const nD=n=>n+" "+(n===1?"درس":"دروس");
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const LC="A-Za-zÀ-ÖØ-öø-ÿŒœ0-9",LAT=new RegExp(`[${LC}≥≤±][${LC}≥≤± '’\\-–:%+/°·]*[${LC}%°]|[${LC}]`,"g");
const bd=s=>{s=String(s);let o="",k=0;s.replace(LAT,(m,i)=>{o+=esc(s.slice(k,i))+"<bdi>"+esc(m)+"</bdi>";k=i+m.length;return m});return o+esc(s.slice(k))};
const semN=s=>"Semestre "+s.slice(1);

/* ---------- offline files (Cache Storage) ---------- */
const PDFC="kine-pdf";let DL=new Set();
async function refreshDL(){if(!HAS_CACHE)return;try{const k=await (await caches.open(PDFC)).keys();DL=new Set(k.map(r=>r.url))}catch(e){}}
await refreshDL();
const isDL=p=>DL.has(abs(p));
const lesDL=c=>c.p.length>0&&c.p.every(x=>isDL(x[0]));
const sizeOf=ls=>ls.reduce((a,c)=>a+c.p.reduce((b,x)=>b+x[2],0),0);
const missing=ls=>ls.flatMap(c=>c.p).filter(x=>!isDL(x[0]));
let job=null;
async function download(files,label){if(!HAS_CACHE||job)return;if(!navigator.onLine){alertBox("ما كاينش نت دروك. التحميل يحتاج النت، ومن بعد كلشي يخدم بلا نت.");return}
  try{if(navigator.storage&&navigator.storage.persist)await navigator.storage.persist()}catch(e){}
  const c=await caches.open(PDFC),tot=files.reduce((a,x)=>a+x[2],0);let done=0,n=0;job={stop:false};
  $("#prog").hidden=false;$("#prog-t").textContent=label;
  const upd=()=>{$("#prog-n").textContent=n+" / "+files.length;$("#prog-s").textContent=mb(done)+" / "+mb(tot);$("#prog-b").style.width=(tot?done/tot*100:0)+"%"};upd();
  let fails=0;
  for(const x of files){if(job.stop)break;const u=abs(x[0]);
    try{const r=await fetch(u);if(!r.ok)throw 0;await c.put(u,r);DL.add(u)}catch(e){fails++}
    n++;done+=x[2];upd()}
  const stopped=job.stop;job=null;$("#prog").hidden=true;
  if(fails)alertBox(fails+" ملفات ما تحمّلوش. عاود كي يكون النت مليح.");else if(!stopped)toast("✓ "+label+": كمّل التحميل");
  rerender()}
$("#prog-x").addEventListener("click",()=>{if(job)job.stop=true});
async function removeFiles(files){if(!HAS_CACHE)return;const c=await caches.open(PDFC);for(const x of files){const u=abs(x[0]);await c.delete(u);DL.delete(u)}rerender()}
function toast(t){$("#upd-t").textContent=t;$("#upd-b").hidden=true;$("#upd").hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>{$("#upd").hidden=true;$("#upd-b").hidden=false},3500)}
function alertBox(t){toast(t)}
const dlBtn=(ls,label)=>{const all=ls.flatMap(c=>c.p);if(!all.length||!HAS_CACHE)return"";const miss=missing(ls),sz=miss.reduce((a,x)=>a+x[2],0);
  return miss.length?`<button class="dlbtn" type="button" data-dl="${esc(label)}">حمّل للقراية بلا نت · <bdi>${mb(sz)}</bdi></button>`:`<span class="dlbtn done">✓ متوفر بلا نت</span><button class="dlbtn del" type="button" data-rm="${esc(label)}">مسح</button>`};
const GROUPS={};const grp=(key,ls)=>{GROUPS[key]=ls;return key};

/* ---------- search (offline): fiche sections + every lesson title ---------- */
const STOP=new Set("le la les de du des et en un une au aux est que qui pour par sur dans avec ou ce ces se sa son ses il elle on ne pas plus واش شنو كيفاش هو هي في على من اللي تاع ما يا علاش وين بين".split(" "));
const norm=s=>String(s).normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase();
const flat=s=>s.k==="p"?s.v:s.k==="ul"?s.v.join(" · "):s.v.c.join(" | ")+" · "+s.v.r.map(r=>r.join(" | ")).join(" · ");
const IDX=[];
L.forEach(l=>{if(!l.m)return;IDX.push({id:l.id,x:l,tt:l.t,h:"الخلاصة",i:null,t:l.sum});l.S.forEach((s,i)=>IDX.push({id:l.id,x:l,tt:l.t,h:s.h,i,t:flat(s)}))});
CAT.forEach(c=>{if(!c.f)IDX.push({id:c.id,x:c,tt:c.t,h:"عنوان الدرس",i:null,t:c.t+" · "+modOf(c).n+(c.ch?" · "+c.ch:""),ti:1})});
IDX.forEach(e=>{e.n=norm(e.tt+" "+e.h+" "+e.t);e.tn=norm(e.t);e.lt=norm(e.tt);e.hn=norm(e.h)});
const toks=q=>norm(q).split(/[^a-z0-9؀-ۿ]+/).filter(w=>w.length>1&&!STOP.has(w));
function search(q,k,all){const T=toks(q);if(!T.length)return[];
  return IDX.filter(e=>all||yOf(e.x)===st.year).map(e=>{let sc=0;for(const w of T){let i=-1,c=0;while((i=e.n.indexOf(w,i+1))>-1&&c<6)c++;sc+=c;if(e.lt.includes(w))sc+=2;if(e.hn.includes(w))sc+=2}if(!e.ti)sc+=.5;return{e,sc}})
    .filter(x=>x.sc>.5).sort((a,b)=>b.sc-a.sc).slice(0,k).map(x=>x.e)}
function snip(e,q){let p=-1;for(const w of toks(q)){p=e.tn.indexOf(w);if(p>-1)break}
  const a=Math.max(0,p-60);return(a?"…":"")+e.t.slice(a,a+170)+(a+170<e.t.length?"…":"")}
const resHTML=(e,q)=>`<button class="res" type="button" data-l="${esc(e.id)}" data-s="${e.i==null?"":e.i}"><span class="tape ${modOf(e.x).c} sm" lang="fr" dir="ltr">${esc(e.tt)}</span><b dir="auto">${e.ti?"عنوان الدرس · <bdi>"+esc(YN[yOf(e.x)])+"</bdi>":esc(e.h)}</b><span class="snip" dir="auto">${esc(e.ti?e.t:snip(e,q))}</span></button>`;

/* ---------- routing ---------- */
const VIEWS=["annee","home","cours","lesson","rev","books","agent"];
function show(v){VIEWS.forEach(x=>{$("#v-"+x).hidden=x!==v});document.body.classList.toggle("noyear",!st.year);$("#yr").textContent=st.year?YN[st.year]+" ▾":"";
  $$(".tabs button").forEach(b=>b.classList.toggle("on",b.dataset.v===(v==="lesson"?"cours":v)));window.scrollTo(0,0)}
let pendingSec=null,curView="home";
function route(){const h=location.hash.slice(1)||"home";
  if(h==="pdf"){if(pdfCur){showPdf();return}location.replace("#cours");return}
  closePdf();
  if(!st.year||h==="annee"){renderYears();show("annee");curView="annee";return}
  if(h.startsWith("l-")){const id=h.slice(2);
    if(CI[id]){renderLesson(id);show("lesson");curView="lesson";if(pendingSec!=null){const el=$("#s-"+pendingSec);pendingSec=null;if(el)el.scrollIntoView()}return}}
  const v=VIEWS.includes(h)&&h!=="lesson"&&h!=="annee"?h:"home";curView=v;
  if(v==="home")renderHome();if(v==="cours")renderCours();if(v==="rev")renderRev();if(v==="books")renderBooks();
  show(v);if(v==="agent"){agentStatus();renderSugg()}}
function rerender(){const y=window.scrollY,openMods=$$("details.modd[open]").map(d=>d.dataset.m);
  if(curView==="home")renderHome();else if(curView==="cours"){renderCours();openMods.forEach(m=>{const d=$(`details.modd[data-m="${m}"]`);if(d)d.open=true})}else if(curView==="lesson")renderLesson($("#lesson").dataset.id);else if(curView==="books")renderBooks();
  window.scrollTo(0,y)}
const go=h=>{if(location.hash==="#"+h)route();else location.hash=h};
window.addEventListener("hashchange",route);
$$(".tabs button").forEach(b=>b.addEventListener("click",()=>{if(b.dataset.v==="rev"&&run&&location.hash==="#rev"){run=null}go(b.dataset.v)}));
function openAt(id,sec){pendingSec=sec===""||sec==null?null:sec;go("l-"+id)}
document.addEventListener("click",e=>{
  const b=e.target.closest(".res");if(b){openAt(b.dataset.l,b.dataset.s);return}
  const pb=e.target.closest("[data-pdf]");if(pb){e.preventDefault();openPdf(pb.dataset.pdf,pb.dataset.t);return}
  const d=e.target.closest("[data-dl]");if(d){const ls=GROUPS[d.dataset.dl];if(ls)download(missing(ls),d.dataset.dl.split("|")[0]);return}
  const r=e.target.closest("[data-rm]");if(r){const ls=GROUPS[r.dataset.rm];if(ls&&confirmRm(r))removeFiles(ls.flatMap(c=>c.p));return}});
function confirmRm(btn){if(btn.dataset.sure)return true;btn.dataset.sure=1;btn.textContent="متأكد؟ اضغط مرة أخرى";setTimeout(()=>{if(btn.isConnected){delete btn.dataset.sure;btn.textContent="مسح"}},3000);return false}

/* ---------- years ---------- */
function renderYears(){$("#years").innerHTML=[1,2,3].map(y=>{const ls=CAT.filter(c=>yOf(c)===y),f=L.filter(l=>l.m&&yOf(l)===y).length,ms=MODS.filter(m=>m.y===y).length;
  return `<button class="year${st.year===y?" on":""}" type="button" data-y="${y}"><span class="tape ${YC[y]}" lang="fr" dir="ltr">${YN[y]}</span><b lang="fr" dir="ltr">Kinésithérapie</b><span class="m">${nD(ls.length)} · <bdi>${ms} modules</bdi> · <bdi>${mb(sizeOf(ls))}</bdi>${f?` · <bdi>${f} fiches</bdi>`:""}</span></button>`}).join("")}
$("#years").addEventListener("click",e=>{const b=e.target.closest("[data-y]");if(!b)return;st.year=+b.dataset.y;save();run=null;go("home")});
$("#yr").addEventListener("click",()=>go("annee"));

/* ---------- lists ---------- */
const row=c=>{const f=!!FI[c.id],off=lesDL(c);const sz=c.p.reduce((a,x)=>a+x[2],0);
  return `<li><a href="#l-${esc(c.id)}"><span class="dot${st.read[c.id]?" ok":""}" aria-hidden="true"></span><span lang="fr" dir="ltr" style="text-align:start">${esc(c.t)}${NEW.has(c.id)?'<span class="newb">جديد</span>':""}</span><span class="cnt">${f?'<span class="ok-b">Fiche ✓</span>'+(FI[c.id].Q.length?` · <bdi>${FI[c.id].Q.length} QCM</bdi>`:""):""}${c.p.length?(f?" · ":"")+`<bdi>PDF · ${mb(sz)}</bdi>`+(off?' · <span class="off">بلا نت ✓</span>':""):""}</span></a></li>`};
function stats(){const ly=LY(),nRead=ly.filter(l=>st.read[l.id]).length;let ok=0,n=0;ly.forEach(l=>{const q=st.quiz[l.id];if(q){ok+=q.ok;n+=q.n}});
  const ids=ly.flatMap(l=>l.C.map((c,i)=>l.id+"-c"+i));return{nRead,pct:n?Math.round(ok/n*100):null,known:ids.filter(id=>(st.box[id]||0)>=3).length,tc:ids.length}}
async function storeInfo(){const el=$("#home-store");if(!HAS_CACHE){el.hidden=true;return}
  const cy=CY(),files=cy.flatMap(c=>c.p),have=files.filter(x=>isDL(x[0])),hs=have.reduce((a,x)=>a+x[2],0),ts=files.reduce((a,x)=>a+x[2],0);
  let free="";try{if(navigator.storage&&navigator.storage.estimate){const e=await navigator.storage.estimate();if(e.quota)free=` · المساحة المتوفرة للأبليكاسيون: <bdi>${mb(Math.max(0,e.quota-e.usage))}</bdi>`}}catch(e){}
  el.innerHTML=`<b>بلا نت</b><div class="mute">متوفر في هاد التلفون: <bdi>${have.length}/${files.length}</bdi> ملف (<bdi>${mb(hs)}</bdi> من <bdi>${mb(ts)}</bdi>)${free}</div><div class="dlbar" style="margin:8px 0 0">${dlBtn(cy,grp(YN[st.year]+"|y"+st.year,cy))}</div>`}
function renderHome(){const ly=LY(),cy=CY(),s=stats(),last=CI[st.last]&&yOf(CI[st.last])===st.year?CI[st.last]:null,c=last||ly[0]||cy[0];
  $("#home-stats").innerHTML=`<div class="stat"><b>${s.nRead}<small>/${ly.length}</small></b><span>fiches قريتهم</span></div><div class="stat"><b>${s.pct==null?"—":s.pct+"%"}</b><span>أجوبة صحيحة</span></div><div class="stat"><b>${s.known}<small>/${s.tc}</small></b><span>بطاقات حافظهم</span></div>`;
  const nw=cy.filter(x=>NEW.has(x.id));
  $("#home-new").innerHTML=nw.length?`<div class="card2"><b>${nD(nw.length)} جداد تزادو</b><ul class="lessons" style="margin-top:8px">${nw.slice(0,5).map(row).join("")}</ul></div>`:"";
  if(!c)$("#home-cont").innerHTML="";
  else{const m=modOf(c);$("#home-cont").innerHTML=`<a class="cont" href="#l-${esc(c.id)}"><span class="tape ${m.c} sm" lang="fr" dir="ltr">${esc(m.n)}</span><b lang="fr" dir="ltr">${esc(c.t)}</b><span class="mute">${last?"كمّل من وين حبست":"ابدا من هنا"}</span></a>`}
  $("#home-mods").innerHTML=(ly.length?`<ul class="lessons">${ly.map(l=>row(CI[l.id])).join("")}</ul>`:`<div class="empty"><b>مازال ما كاينش fiches في <bdi>${YN[st.year]}</bdi></b><p class="mute">بصح كامل الدروس تاع العام راهم في «الدروس».</p></div>`)
    +`<a class="more" href="#cours">كامل الدروس تاع العام: ${nD(cy.length)}</a>`;
  installCard();storeInfo()}
function renderCours(){const cy=CY(),f=LY().length;
  $("#cours-sub").innerHTML=`<bdi>${YN[st.year]}</bdi> · ${nD(cy.length)} · <bdi>${f} fiches</bdi>`;
  $("#cours-dl").innerHTML=dlBtn(cy,grp(YN[st.year]+"|y"+st.year,cy));
  const sems=[...new Set(MY().map(m=>m.s))];
  $("#cours-mods").innerHTML=sems.map(s=>{const k=st.year+"-"+s.slice(1);return `<h2 class="semh"><span lang="fr" dir="ltr">${semN(s)}</span>${PROG[k]?`<a href="#pdf" data-pdf="${esc(PROG[k])}" data-t="Programme ${semN(s)}">البرنامج</a>`:""}</h2>`
    +MY().filter(m=>m.s===s).map(m=>{const ls=CAT.filter(c=>c.m===m.id),nf=ls.filter(c=>FI[c.id]).length,chs=[...new Set(ls.map(c=>c.ch))],open=ls.some(c=>c.id===st.last),nn=ls.filter(c=>NEW.has(c.id)).length,off=ls.filter(c=>c.p.length).every(lesDL)&&ls.some(c=>c.p.length);
      return `<details class="modd" data-m="${m.id}"${open?" open":""}><summary><span class="tape ${m.c}" lang="fr" dir="ltr">${esc(m.n)}</span><span class="cnt">${nD(ls.length)}${nf?` · <bdi>${nf} fiche${nf>1?"s":""}</bdi> ✓`:""}${nn?` · <span class="newb">${nn} جديد</span>`:""}${off?' · <span class="off">بلا نت ✓</span>':""}</span></summary><div class="dlbar" style="padding-top:10px">${dlBtn(ls,grp(m.n+"|"+m.id,ls))}</div>${chs.map(ch=>(ch?`<div class="chh" lang="fr" dir="ltr">${esc(ch)}</div>`:"")+`<ul class="lessons">${ls.filter(c=>c.ch===ch).map(row).join("")}</ul>`).join("")}</details>`}).join("")}).join("");
  doSearch()}
function doSearch(){const q=$("#q").value.trim(),box=$("#results");
  if(q.length<2){box.hidden=true;box.innerHTML="";$("#cours-mods").hidden=false;return}
  let r=search(q,10),other=false;if(!r.length){r=search(q,10,true);other=r.length>0}box.hidden=false;$("#cours-mods").hidden=true;
  box.innerHTML=r.length?(other?`<p class="mute">ما لقيت والو في <bdi>${YN[st.year]}</bdi>. هادو من أعوام أخرى:</p>`:"")+r.map(e=>resHTML(e,q)).join(""):`<p class="mute">ما لقيت والو على «${esc(q)}».</p>`}
$("#q").addEventListener("input",doSearch);

/* ---------- lesson ---------- */
const srcBtns=c=>c.p.map((x,i,a)=>{const lab=x[1]==="schémas"?"Schémas":"حل الدرس";const k=a.filter(y=>y[1]===x[1]).length>1?" "+(a.slice(0,i+1).filter(y=>y[1]===x[1]).length):"";
  return `<button type="button" data-pdf="${esc(x[0])}" data-t="${esc(c.t)}"><span>${lab}${k}</span><small><bdi>PDF · ${mb(x[2])}${isDL(x[0])?" · بلا نت ✓":""}</bdi></small></button>`}).join("");
function secHTML(s,i){const ar=/[؀-ۿ]/,E=s.ar?bd:esc;
  const badge=s.x==="add"?'<span class="badge add">+ إضافة، ماشي من الدرس</span>':s.x==="warn"?'<span class="badge warn">! تحقق مع الأستاذ</span>':"";
  let body;
  if(s.k==="p")body=`<p>${E(s.v)}</p>`;
  else if(s.k==="ul")body=`<ul>${s.v.map(x=>`<li>${E(x)}</li>`).join("")}</ul>`;
  else body=`<div class="tw"><table class="stack"><thead><tr>${s.v.c.map(c=>`<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${s.v.r.map(r=>`<tr>${r.map((c,j)=>`<td data-l="${esc(s.v.c[j])}">${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  return `<section class="sec ${s.x||""}" id="s-${i}">${badge}<h2 ${ar.test(s.h)?'dir="rtl"':'lang="fr" dir="ltr"'}>${esc(s.h)}</h2><div ${s.ar?'lang="ar" dir="rtl"':'lang="fr" dir="ltr"'}>${body}</div></section>`}
function renderLesson(id){const c=CI[id],l=FI[id],m=modOf(c);st.last=id;save();
  if(NEW.delete(id)){st.newIds=[...NEW];save()}
  const head=`<a class="back" href="#cours">→ الدروس</a><div class="lh"><span class="tape ${m.c}" lang="fr" dir="ltr">${esc(m.n)} · ${m.s}</span><h1 lang="fr" dir="ltr">${esc(c.t)}</h1><p class="mute" lang="fr" dir="ltr">${esc([c.ch,l&&l.prof,l&&l.origin].filter(Boolean).join(" · "))}</p></div>`;
  $("#lesson").dataset.id=id;
  const files=c.p.length?`<div class="srcs">${srcBtns(c)}</div><div class="dlbar" style="margin-top:10px">${dlBtn([c],grp(c.t+"|"+c.id,[c]))}</div>`:"";
  if(!l){$("#lesson").innerHTML=head+`<div class="empty"><b>الدرس الأصلي كامل، بالتصاور</b><p class="mute">يتحل هنا داخل الأبليكاسيون. الـ fiche والـ QCM تاعو مازال ما تحضّروش.</p>${files}</div><div class="acts"><button class="btn pri" type="button" id="b-read">${st.read[id]?"✓ قريتو":"علّمو مقروي"}</button><button class="btn" type="button" data-go="ask">اسأل المساعد</button></div>`;return}
  $("#lesson").innerHTML=head+`<div class="sum"><b>الخلاصة</b><p>${bd(l.sum)}</p></div>
  <nav class="chips scroll" aria-label="الأقسام">${l.S.map((s,i)=>`<button type="button" data-s="${i}" dir="auto">${esc(s.h)}</button>`).join("")}</nav>
  ${l.S.map(secHTML).join("")}
  ${files}
  <div class="acts"><button class="btn pri" id="b-read" type="button">${st.read[id]?"✓ قريتو":"علّمو مقروي"}</button><button class="btn" type="button" data-go="qcm">QCM (${l.Q.length})</button><button class="btn" type="button" data-go="fc">Flashcards (${l.C.length})</button><button class="btn" type="button" data-go="ask">اسأل المساعد</button></div>`}
$("#lesson").addEventListener("click",e=>{const id=$("#lesson").dataset.id,c=CI[id];if(!c)return;
  const ch=e.target.closest(".chips button");if(ch){const el=$("#s-"+ch.dataset.s);if(el)el.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});return}
  const br=e.target.closest("#b-read");if(br){st.read[id]=!st.read[id];save();br.textContent=st.read[id]?"✓ قريتو":"علّمو مقروي";return}
  const g=e.target.closest("[data-go]");if(!g)return;
  if(g.dataset.go==="ask"){go("agent");const i=$("#ag-in");i.value="اشرحلي درس «"+c.t+"» ("+modOf(c).n+") بالدارجة، وقولي واش يطيح في الامتحان.";setTimeout(()=>i.focus(),80);return}
  startRun(g.dataset.go,id)});

/* ---------- revision ---------- */
let run=null;
const errY=()=>st.err.filter(id=>{const l=lOfId(id);return l&&l.m&&yOf(l)===st.year});
function renderRev(){if(run){drawRun();return}const n=errY().length,ly=LY();
  if(!ly.length){$("#rev").innerHTML=`<h1>المراجعة</h1><div class="empty"><b>مازال ما كاينش fiches في <bdi>${YN[st.year]}</bdi></b><p class="mute">الـ QCM والـ flashcards يتزادو مع كل fiche تتحضّر.</p></div>`;return}
  $("#rev").innerHTML=`<h1>المراجعة <small class="mute" style="font-size:16px" lang="fr" dir="ltr">${YN[st.year]}</small></h1><label class="lbl" for="scope">واش تحب تراجع؟</label><select id="scope"><option value="all">كامل الـ fiches تاع العام</option>${ly.map(l=>`<option value="${l.id}">${esc(l.t)}</option>`).join("")}</select>
  <div class="modes"><button class="mode" type="button" data-m="qcm"><b>QCM</b><span>أسئلة بـ 4 اختيارات، والتصحيح مع الشرح</span></button><button class="mode" type="button" data-m="fc"><b>Flashcards</b><span>تقلب البطاقة وتقول عرفتها ولا لا. اللي ما عرفتهاش ترجعلك</span></button><button class="mode" type="button" data-m="err" ${n?"":"disabled"}><b>أخطائي <small>(${n})</small></b><span>${n?"عاود الأسئلة اللي غلطت فيها":"ما عندكش أخطاء محفوظة"}</span></button></div>`}
function startRun(mode,scope){const ls=scope==="all"?LY():L.filter(l=>l.id===scope);
  if(mode==="fc"){const items=ls.flatMap(l=>l.C.map((c,i)=>({id:l.id+"-c"+i,f:c[0],b:c[1],lt:l.t})));
    run={mode,scope,items:shuffle(items).sort((a,b)=>(st.box[a.id]||0)-(st.box[b.id]||0)).slice(0,15),i:0,flip:false,known:0}}
  else{let items=L.flatMap(l=>l.Q.map((q,i)=>Object.assign({},q,{id:l.id+"-q"+i,lid:l.id,lt:l.t})));
    items=mode==="err"?items.filter(q=>errY().includes(q.id)):items.filter(q=>ls.some(l=>l.id===q.lid));
    run={mode,scope,items:shuffle(items).slice(0,10),i:0,score:0,pick:null}}
  if(!run.items.length)run=null;go("rev")}
function drawRun(){const r=run,el=$("#rev"),n=r.items.length;
  if(r.i>=n){const s=r.mode==="fc"?r.known:r.score;
    el.innerHTML=`<div class="end"><b>${s}<small>/${n}</small></b><p>${r.mode==="fc"?"بطاقات عرفتهم في هاد الجولة":s===n?"ممتاز، كامل صحاح":"الأسئلة اللي غلطت فيها راهم في «أخطائي»"}</p></div><div class="two"><button class="btn" type="button" id="r-back">رجوع</button><button class="btn pri" type="button" id="r-again">عاود</button></div>`;return}
  const top=`<div class="runtop"><button class="link" type="button" id="r-quit">→ رجوع</button><span>${r.i+1} / ${n}</span></div><div class="bar"><i style="width:${r.i/n*100}%"></i></div>`;
  if(r.mode==="fc"){const c=r.items[r.i];
    el.innerHTML=top+`<div class="card"><span class="mute" lang="fr" dir="ltr">${esc(c.lt)}</span><p class="ff" lang="fr" dir="ltr">${esc(c.f)}</p>${r.flip?`<p class="fb" lang="fr" dir="ltr">${esc(c.b)}</p>`:""}</div>`+(r.flip?`<div class="two"><button class="btn no" type="button" data-k="0">ما عرفتهاش</button><button class="btn yes" type="button" data-k="1">عرفتها</button></div>`:`<button class="btn pri wide" type="button" id="r-flip">اقلب البطاقة</button>`);return}
  const q=r.items[r.i],p=r.pick;
  el.innerHTML=top+`<p class="mute" lang="fr" dir="ltr" style="margin:0">${esc(q.lt)}</p><h2 class="qq" lang="fr" dir="ltr">${esc(q.q)}</h2><div class="opts" lang="fr" dir="ltr">${q.o.map((o,j)=>`<button class="opt${p==null?"":j===q.a?" right":j===p?" wrong":""}" type="button" data-o="${j}"${p==null?"":" disabled"}>${esc(o)}</button>`).join("")}</div>`
   +(p==null?"":`<div class="fbk${p===q.a?"":" ko"}"><b>${p===q.a?"✓ صحيح":"✗ ماشي هي"}</b><p lang="fr" dir="ltr">${esc(q.e)}</p></div><button class="btn pri wide" type="button" id="r-next">${r.i+1<n?"السؤال التالي":"شوف النتيجة"}</button>`)}
$("#rev").addEventListener("click",e=>{const t=e.target;
  const m=t.closest("[data-m]");if(m&&!m.disabled){startRun(m.dataset.m,$("#scope").value);return}
  if(!run)return;const r=run;
  if(t.closest("#r-quit")||t.closest("#r-back")){run=null;renderRev();return}
  if(t.closest("#r-again")){startRun(r.mode,r.scope);return}
  const o=t.closest("[data-o]");if(o&&r.pick==null){const q=r.items[r.i],j=+o.dataset.o,ok=j===q.a;r.pick=j;if(ok)r.score++;
    const s=st.quiz[q.lid]||(st.quiz[q.lid]={ok:0,n:0});s.n++;if(ok)s.ok++;
    st.err=st.err.filter(x=>x!==q.id);if(!ok)st.err.push(q.id);save();drawRun();return}
  if(t.closest("#r-next")){r.i++;r.pick=null;drawRun();window.scrollTo(0,0);return}
  if(t.closest("#r-flip")){r.flip=true;drawRun();return}
  const k=t.closest("[data-k]");if(k){const c=r.items[r.i];if(k.dataset.k==="1"){st.box[c.id]=Math.min(4,(st.box[c.id]||0)+1);r.known++}else st.box[c.id]=0;save();r.i++;r.flip=false;drawRun()}});

/* ---------- in-app PDF reader (pdf.js), reads the copy on the phone first ---------- */
let pdfCur=null,pdfDoc=null,pdfScale=0,pdfTask=0,pdfBase=0;
if(typeof pdfjsLib!=="undefined")pdfjsLib.GlobalWorkerOptions.workerSrc="lib/pdf.worker.min.js";
function openPdf(path,title){pdfCur={path,title};if(location.hash==="#pdf")showPdf();else location.hash="pdf"}
function closePdf(){if($("#v-pdf").hidden)return;$("#v-pdf").hidden=true;$("#pdf-body").innerHTML="";document.documentElement.style.overflow="";pdfTask++;if(pdfDoc){pdfDoc.destroy();pdfDoc=null}}
async function fileData(path){const u=abs(path);
  if(HAS_CACHE){const c=await caches.open(PDFC);const hit=await c.match(u);if(hit)return await hit.arrayBuffer();
    const r=await fetch(u);if(!r.ok)throw new Error("net");await c.put(u,r.clone());DL.add(u);return await r.arrayBuffer()}
  const r=await fetch(u);if(!r.ok)throw new Error("net");return await r.arrayBuffer()}
async function showPdf(){const{path,title}=pdfCur,body=$("#pdf-body"),t=++pdfTask,img=/\.(jpe?g|png)$/i.test(path);
  $("#v-pdf").hidden=false;document.documentElement.style.overflow="hidden";$("#pdf-title").textContent=title;$("#pdf-pg").textContent="";
  $("#pdf-zo").hidden=$("#pdf-zi").hidden=img;
  body.innerHTML='<p class="pmsg">يتحمّل الدرس…</p>';
  let data;try{data=await fileData(path)}catch(e){if(t===pdfTask)body.innerHTML=`<p class="pmsg">${navigator.onLine?"ما قدرتش نحل هاد الملف.":"هاد الدرس مازال ما تحمّلش في التلفون. حلّو مرة وحدة بالنت، ومن بعد يتحل بلا نت."}</p>`;return}
  if(t!==pdfTask)return;
  if(img){const u=URL.createObjectURL(new Blob([data]));body.innerHTML=`<img class="img" src="${u}" alt="${esc(title)}">`;return}
  pdfjsLib.getDocument({data:new Uint8Array(data),cMapUrl:new URL("lib/cmaps/",location.href).href,cMapPacked:true,standardFontDataUrl:new URL("lib/standard_fonts/",location.href).href,useSystemFonts:false}).promise
   .then(doc=>{if(t!==pdfTask){doc.destroy();return}if(pdfDoc)pdfDoc.destroy();pdfDoc=doc;pdfScale=0;renderPages(0);if(curView==="lesson")renderLesson($("#lesson").dataset.id)})
   .catch(()=>{if(t===pdfTask)body.innerHTML='<p class="pmsg">ما قدرتش نحل هاد الملف.</p>'})}
function renderPages(ratio){const body=$("#pdf-body"),doc=pdfDoc,t=pdfTask;if(!doc)return;
  doc.getPage(1).then(p1=>{if(t!==pdfTask)return;const v=p1.getViewport({scale:1});if(!pdfScale){pdfScale=(body.clientWidth-16)/v.width;pdfBase=pdfScale}
    body.innerHTML='<div class="pages"></div>';const box=body.firstChild;
    const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){io.unobserve(e.target);draw(e.target)}}),{root:body,rootMargin:"1200px 0px"});
    for(let i=1;i<=doc.numPages;i++){const c=document.createElement("canvas");c.dataset.p=i;c.style.width=Math.floor(v.width*pdfScale)+"px";c.style.height=Math.floor(v.height*pdfScale)+"px";box.appendChild(c);io.observe(c)}
    body.scrollTop=ratio*body.scrollHeight;updPg()});
  function draw(c){doc.getPage(+c.dataset.p).then(pg=>{if(t!==pdfTask)return;const dpr=Math.min(2,window.devicePixelRatio||1),vp=pg.getViewport({scale:pdfScale*dpr}),css=pg.getViewport({scale:pdfScale});
    c.width=Math.floor(vp.width);c.height=Math.floor(vp.height);c.style.width=Math.floor(css.width)+"px";c.style.height=Math.floor(css.height)+"px";pg.render({canvasContext:c.getContext("2d"),viewport:vp})})}}
function updPg(){if(!pdfDoc)return;const body=$("#pdf-body"),cs=body.querySelectorAll("canvas");let p=1;for(const c of cs){if(c.offsetTop+c.offsetHeight/2>body.scrollTop){p=+c.dataset.p;break}}$("#pdf-pg").textContent=p+" / "+pdfDoc.numPages}
let pgRaf=0;$("#pdf-body").addEventListener("scroll",()=>{if(!pgRaf)pgRaf=requestAnimationFrame(()=>{pgRaf=0;updPg()})});
const zoomBy=f=>{if(!pdfDoc)return;const b=$("#pdf-body"),r=b.scrollTop/b.scrollHeight;pdfScale=Math.min(pdfBase*4,Math.max(pdfBase*.6,pdfScale*f));renderPages(r)};
$("#pdf-zi").addEventListener("click",()=>zoomBy(1.25));$("#pdf-zo").addEventListener("click",()=>zoomBy(.8));
$("#pdf-close").addEventListener("click",()=>{if(location.hash==="#pdf")history.back();else closePdf()});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("#v-pdf").hidden)$("#pdf-close").click()});

/* ---------- books ---------- */
function renderBooks(){const bs=BOOKS;$("#books").innerHTML=`<h1>المكتبة</h1><p class="mute">الكتب المرجعية تاع la kiné، مرتبين حسب المادة.</p>`+(bs.length?`<div class="dlbar">${dlBtn(bs.map(b=>({p:[[b.p,"pdf",b.z]]})),grp("المكتبة|books",bs.map(b=>({p:[[b.p,"pdf",b.z]]}))))}</div><ul class="lessons">${bs.map(b=>`<li><a href="#pdf" data-pdf="${esc(b.p)}" data-t="${esc(b.t)}"><span class="dot${isDL(b.p)?" ok":""}" aria-hidden="true"></span><span lang="fr" dir="ltr" style="text-align:start">${esc(b.t)}</span><span class="cnt"><bdi>${esc(b.m||"")}${b.m?" · ":""}PDF · ${mb(b.z)}</bdi>${isDL(b.p)?' · <span class="off">بلا نت ✓</span>':""}</span></a></li>`).join("")}</ul>`
  :`<div class="empty"><b>الكتب جايين قريب</b><p class="mute">كي يتزادو، تلقاهم هنا مرتبين حسب المادة، وتقدر تحمّلهم وتقراهم بلا نت.</p></div>`)}

/* ---------- agent: online through the agent server when there is one, offline search otherwise ---------- */
const SYS=()=>`Tu es « Prof Kiné », l'assistant d'étude d'une application de cours de kinésithérapie pour les étudiants paramédicaux en Algérie. L'étudiant est en ${YN[st.year]}.
Règles : réponds en darija algérienne écrite en lettres arabes, garde les termes techniques en français ; appuie-toi d'abord sur les extraits de cours fournis et termine par « المصدر: درس <titre> » ; tout ajout hors cours sur une ligne qui commence par « ➕ » ; si un cours semble contredire les références, écris « ⚠️ تحقق مع الأستاذ » ; n'invente jamais un chiffre ou une insertion ; sois court ; pour un vrai patient, la décision revient au kiné ou au médecin.`;
const hist=[];let busy=false;
const AGENT=CFG.agent||"";
function netPill(){const el=$("#net");el.textContent=navigator.onLine?"متصل":"بلا نت";el.className="pill "+(navigator.onLine?"on":"off")}
function agentStatus(){const el=$("#ag-st"),on=!!AGENT&&navigator.onLine;el.textContent=on?"متصل · يجاوب من الدروس":AGENT?"بلا نت · نقلّبلك في الدروس":"قريب · دروك نقلّبلك في الدروس";el.className="pill "+(on?"on":"off")}
addEventListener("online",()=>{netPill();agentStatus()});addEventListener("offline",()=>{netPill();agentStatus()});
const inl=t=>bd(t).replace(/\*\*(.+?)\*\*/g,"<b>$1</b>");
function fmt(t){const lines=String(t).split("\n");let out="",ul=false;
  for(const raw of lines){const ln=raw.replace(/^#{1,4}\s+(.+)$/,"**$1**"),m=ln.match(/^\s*(?:[-•*]|\d+[.)])\s+(.*)/);
    if(m){if(!ul){out+="<ul>";ul=true}out+="<li>"+inl(m[1])+"</li>"}else{if(ul){out+="</ul>";ul=false}if(ln.trim())out+="<p>"+inl(ln)+"</p>"}}
  return out+(ul?"</ul>":"")}
function addMsg(who,html){const d=document.createElement("div");d.className="msg "+who;d.dir="auto";d.innerHTML=html;$("#msgs").appendChild(d);d.scrollIntoView({block:"nearest"});return d}
function offline(b,q){let r=search(q,3);if(!r.length)r=search(q,3,true);b.innerHTML="<p>"+(AGENT?"المساعد يحتاج النت باش يجاوب.":"المساعد مازال ما تربطش.")+" هادو الحوايج اللي لقيتهم في الدروس على سؤالك:</p>"+(r.length?r.map(e=>resHTML(e,q)).join(""):"<p>ما لقيت والو. جرب كلمات من الدرس (GREC، poplité، scoliose).</p>")}
async function ask(q){q=q.trim();if(!q||busy)return;$("#ag-in").value="";$("#sugg").hidden=true;
  addMsg("me",bd(q));const b=addMsg("bot",'<span class="dots" aria-label="يكتب"><i></i><i></i><i></i></span>');
  if(!AGENT||!navigator.onLine){offline(b,q);return}
  busy=true;$("#ag-send").disabled=true;hist.push({role:"user",content:q});
  const ctx=search(q,5).concat(search(q,3,true)).slice(0,6).map(e=>({cours:e.tt,section:e.ti?"titre":e.h,texte:e.ti?"":e.t.slice(0,1500)}));
  try{const r=await fetch(AGENT,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({system:SYS(),context:ctx,messages:hist.slice(-12)})});
    if(!r.ok)throw 0;const j=await r.json();const t=j.text||"";b.innerHTML=fmt(t);hist.push({role:"assistant",content:t})}
  catch(err){hist.pop();b.innerHTML="<p>ما قدرتش نجاوب دروك. عاود من بعد.</p>"}
  busy=false;$("#ag-send").disabled=false}
$("#ag-form").addEventListener("submit",e=>{e.preventDefault();ask($("#ag-in").value)});
$("#sugg").addEventListener("click",e=>{const b=e.target.closest("button");if(b)ask(b.textContent)});
const SUG={1:["واش هو le bilan articulaire وكيفاش يتدار؟","اشرحلي la mobilisation passive بالدارجة","واش الفرق بين hygiène des mains و antisepsie؟"],2:["اشرحلي les 3 périodes تاع la kiné في fracture du bassin","واش الفرق بين entorse moyenne و grave؟","ديرلي cas clinique صغير على la méniscectomie","كيفاش نحفظ les muscles تاع la loge postérieure؟"],3:["اشرحلي le désencombrement bronchique","واش الفرق بين syndrome pyramidal و extra-pyramidal؟","كيفاش نحضّر للامتحان تاع neuro-pathologies؟"]};
function renderSugg(){if(hist.length)return;$("#sugg").hidden=false;$("#sugg").innerHTML=(SUG[st.year]||[]).map(t=>`<button type="button">${bd(t)}</button>`).join("")}

/* ---------- install + updates ---------- */
let installEvt=null;
addEventListener("beforeinstallprompt",e=>{e.preventDefault();installEvt=e;if(curView==="home")installCard()});
const standalone=matchMedia("(display-mode: standalone)").matches||navigator.standalone;
const ios=/iphone|ipad|ipod/i.test(navigator.userAgent);
function installCard(){const el=$("#home-install");if(NATIVE||standalone){el.innerHTML="";return}
  if(installEvt)el.innerHTML=`<div class="card2"><b>سطّب الأبليكاسيون في التلفون</b><div class="mute">تولّي عندها أيقونة، وتتحل بلا نت.</div><button class="btn pri" type="button" id="b-inst">سطّب</button></div>`;
  else if(ios)el.innerHTML=`<div class="card2"><b>زيدها للشاشة الرئيسية</b><div class="mute">في Safari: اضغط على زر المشاركة <bdi>⎋</bdi> ومن بعد «Sur l’écran d’accueil». هكا الدروس اللي تحمّلهم يبقاو في التلفون.</div></div>`;else el.innerHTML=""}
document.addEventListener("click",async e=>{if(e.target.closest("#b-inst")&&installEvt){installEvt.prompt();await installEvt.userChoice.catch(()=>{});installEvt=null;installCard()}});
/* web: service worker keeps the app itself offline and brings new versions */
if(!NATIVE&&"serviceWorker" in navigator&&window.isSecureContext){
  navigator.serviceWorker.register("sw.js").then(reg=>{
    const ask=w=>{$("#upd-t").textContent="كاين نسخة جديدة من الأبليكاسيون";$("#upd-b").hidden=false;$("#upd").hidden=false;$("#upd-b").onclick=()=>w.postMessage("skip")};
    if(reg.waiting&&navigator.serviceWorker.controller)ask(reg.waiting);
    reg.addEventListener("updatefound",()=>{const w=reg.installing;w&&w.addEventListener("statechange",()=>{if(w.state==="installed"&&navigator.serviceWorker.controller)ask(w)})});
    setInterval(()=>reg.update().catch(()=>{}),60*60*1000)}).catch(()=>{});
  let reloading=false;navigator.serviceWorker.addEventListener("controllerchange",()=>{if(!reloading){reloading=true;location.reload()}})}
/* Android app: live update of the app files from the site, applied the next time the app opens */
if(NATIVE){const U=window.Capacitor.Plugins&&window.Capacitor.Plugins.CapacitorUpdater;
  if(U){try{U.notifyAppReady()}catch(e){}
    (async()=>{try{const r=await fetchT(new URL("app/update.json",BASE).href+"?t="+Date.now(),8000);if(!r.ok)return;const j=await r.json();
      if(j.version&&j.version!==APP_VERSION){const b=await U.download({url:new URL(j.url,BASE).href,version:j.version});await U.next({id:b.id});toast("تحديث جديد تحمّل، يتطبّق كي تعاود تحل الأبليكاسيون")}}catch(e){}})()}}

netPill();$("#splash").hidden=true;route();
})();
