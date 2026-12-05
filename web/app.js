(async()=>{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const CFG=window.KINE||{};
const APP_VERSION=CFG.version||"dev";
const NATIVE=!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform());
const BASE=NATIVE&&CFG.site?CFG.site:new URL(".",location.href).href;
/* Android live update: confirm this version works right away, before any network wait, otherwise the phone rolls it back */
const UPD=NATIVE&&window.Capacitor.Plugins?window.Capacitor.Plugins.CapacitorUpdater:null;
if(UPD){try{UPD.notifyAppReady()}catch(e){}}
const lp=p=>p.split("/").map(encodeURIComponent).join("/");
const abs=p=>new URL(lp(p),BASE).href;
const mb=b=>b<1048576?(b/1048576).toFixed(1).replace(/^0\.0$/,"0.1")+" MB":Math.round(b/1048576)+" MB";
const HAS_CACHE="caches" in window;

/* ---------- saved state + interface language (texts live in i18n.js) ---------- */
const KEY="kine-bechar-v1";
let st={year:null,read:{},quiz:{},box:{},err:[],last:null,seen:null,cv:null,lang:null,qs:{},qn:0,qsize:10};
try{const x=JSON.parse(localStorage.getItem(KEY)||"null");if(x&&typeof x==="object")st=Object.assign(st,x)}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}};
const I18N=window.KINE_I18N;
if(!I18N[st.lang])st.lang="ar";
let T=I18N[st.lang];
const t=(k,...a)=>{const v=T[k]!==undefined?T[k]:I18N.ar[k];return typeof v==="function"?v(...a):v};
function applyLang(){T=I18N[st.lang];const h=document.documentElement;h.lang=st.lang;h.dir=T.dir;
  $$("[data-i18n]").forEach(e=>{e.textContent=t(e.dataset.i18n)});
  $$("[data-i18n-ph]").forEach(e=>{e.placeholder=t(e.dataset.i18nPh)});
  $$("[data-i18n-aria]").forEach(e=>{e.setAttribute("aria-label",t(e.dataset.i18nAria))});
  $$(".arw").forEach(e=>{e.textContent=t("arrow")});
  $$("[data-lang]").forEach(b=>b.classList.toggle("on",b.dataset.lang===st.lang))}
applyLang();

/* ---------- data: network first, then the copy saved on the phone, then the copy inside the app ---------- */
const fetchT=(u,ms)=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);return fetch(u,{signal:c.signal,cache:"no-store"}).finally(()=>clearTimeout(t))};
async function loadJSON(name){
  const key=new URL("content/"+name,BASE).href;
  try{const r=await fetchT(key+"?t="+Date.now(),7000);if(r.ok){const j=await r.clone().json();if(HAS_CACHE)(await caches.open("kine-data")).put(key,r);return j}}catch(e){}
  if(HAS_CACHE){try{const r=await (await caches.open("kine-data")).match(key);if(r)return await r.json()}catch(e){}}
  try{const r=await fetch("content/"+name);if(r.ok)return await r.json()}catch(e){}
  return null}
const [CATD,FICH]=await Promise.all([loadJSON("catalog.json"),loadJSON("fiches.json")]);
if(!CATD){$("#splash").textContent=t("noData");return}
const MODS=CATD.MODS,CAT=CATD.CAT.slice(),PROG=CATD.PROG||{},BOOKS=CATD.BOOKS||[],L=FICH||[];
const MI={},MK={};MODS.forEach(m=>{MI[m.id]=m;MK[m.k]=m});
/* fiches: attach to a lesson (by id) or add as a lesson of their own in their module */
const FI={};L.forEach(l=>{FI[l.id]=l;const m=MK[l.mod];if(!m)return;l.m=m.id;
  if(!CAT.some(c=>c.id===l.id)){const after=CAT.map((c,i)=>[c,i]).filter(([c])=>c.m===m.id&&c.ch===(l.ch||"")).pop();CAT.splice(after?after[1]+1:CAT.length,0,{id:l.id,m:m.id,ch:l.ch||"",t:l.t,p:[]})}});
CAT.forEach(c=>{if(FI[c.id])c.f=1});
const CI={};CAT.forEach(c=>{CI[c.id]=c});
const modOf=x=>MI[x.m];
const YN=new Proxy({},{get:(o,y)=>T.years[y]}),YC={1:"cy",2:"pk",3:"ik"};
const yOf=x=>modOf(x).y;
/* new lessons since the last catalog this phone saw */
const NEW=new Set();
if(st.seen&&st.cv!==CATD.v){const seen=new Set(st.seen);CAT.forEach(c=>{if(!seen.has(c.id))NEW.add(c.id)})}
if(st.cv!==CATD.v){st.seen=CAT.map(c=>c.id);st.cv=CATD.v;st.newIds=[...NEW];save()}else if(st.newIds)st.newIds.forEach(i=>NEW.add(i));
const LY=()=>L.filter(l=>l.m&&yOf(l)===st.year),CY=()=>CAT.filter(c=>yOf(c)===st.year),MY=()=>MODS.filter(m=>m.y===st.year);
const nD=n=>n+" "+t("lessonW",n);
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const LC="A-Za-zÀ-ÖØ-öø-ÿŒœ0-9",LAT=new RegExp(`[${LC}≥≤±][${LC}≥≤± '’\\-–:%+/°·]*[${LC}%°]|[${LC}]`,"g");
const bd=s=>{s=String(s);let o="",k=0;s.replace(LAT,(m,i)=>{o+=esc(s.slice(k,i))+"<bdi>"+esc(m)+"</bdi>";k=i+m.length;return m});return o+esc(s.slice(k))};
const semN=s=>"Semestre "+s.slice(1);

/* ---------- QCM bank: content/qcm/y<N>.json + the fiches' QCM. st.qs[id]=[times seen, last answer ok, order] ---------- */
async function loadFast(name){const key=new URL("content/"+name,BASE).href;
  if(HAS_CACHE){try{const r=await (await caches.open("kine-data")).match(key);if(r){const j=await r.json();
    fetchT(key+"?t="+Date.now(),15000).then(async x=>{if(x.ok)(await caches.open("kine-data")).put(key,x)}).catch(()=>{});return j}}catch(e){}}
  return loadJSON(name)}
const QB={},QL={};
function loadBank(y){if(QB[y])return Promise.resolve(QB[y]);if(QL[y])return QL[y];
  return QL[y]=loadFast("qcm/y"+y+".json").then(j=>{const Q=[];
    ((j&&j.Q)||[]).forEach(q=>{if(CI[q.l]&&yOf(CI[q.l])===y)Q.push(q)});
    L.forEach(l=>{if(l.m&&yOf(l)===y)l.Q.forEach((q,i)=>Q.push({i:l.id+"-q"+i,l:l.id,q:q.q,o:q.o,a:q.a,e:q.e}))});
    const byL={};Q.forEach(q=>{(byL[q.l]=byL[q.l]||[]).push(q)});return QB[y]={Q,byL}})}
const bank=()=>QB[st.year];
const nq=id=>{const b=bank();return b&&b.byL[id]?b.byL[id].length:0};
/* older versions kept mistakes in st.err */
if(st.err&&st.err.length){st.err.forEach(id=>{if(!st.qs[id])st.qs[id]=[1,0,0]});st.err=[];save()}

/* ---------- offline files (Cache Storage) ---------- */
const PDFC="kine-pdf";let DL=new Set();
async function refreshDL(){if(!HAS_CACHE)return;try{const k=await (await caches.open(PDFC)).keys();DL=new Set(k.map(r=>r.url))}catch(e){}}
await refreshDL();
const isDL=p=>DL.has(abs(p));
const lesDL=c=>c.p.length>0&&c.p.every(x=>isDL(x[0]));
const sizeOf=ls=>ls.reduce((a,c)=>a+c.p.reduce((b,x)=>b+x[2],0),0);
const missing=ls=>ls.flatMap(c=>c.p).filter(x=>!isDL(x[0]));
let job=null;
async function download(files,label){if(!HAS_CACHE||job)return;if(!navigator.onLine){alertBox(t("noNet"));return}
  try{if(navigator.storage&&navigator.storage.persist)await navigator.storage.persist()}catch(e){}
  const c=await caches.open(PDFC),tot=files.reduce((a,x)=>a+x[2],0);let done=0,n=0;job={stop:false};
  $("#prog").hidden=false;$("#prog-t").textContent=label;
  const upd=()=>{$("#prog-n").textContent=n+" / "+files.length;$("#prog-s").textContent=mb(done)+" / "+mb(tot);$("#prog-b").style.width=(tot?done/tot*100:0)+"%"};upd();
  let fails=0;
  for(const x of files){if(job.stop)break;const u=abs(x[0]);
    try{const r=await fetch(u);if(!r.ok)throw 0;await c.put(u,r);DL.add(u)}catch(e){fails++}
    n++;done+=x[2];upd()}
  const stopped=job.stop;job=null;$("#prog").hidden=true;
  if(fails)alertBox(t("dlFails",fails));else if(!stopped)toast(t("dlDone",label));
  rerender()}
$("#prog-x").addEventListener("click",()=>{if(job)job.stop=true});
async function removeFiles(files){if(!HAS_CACHE)return;const c=await caches.open(PDFC);for(const x of files){const u=abs(x[0]);await c.delete(u);DL.delete(u)}rerender()}
function toast(t){$("#upd-t").textContent=t;$("#upd-b").hidden=true;$("#upd").hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>{$("#upd").hidden=true;$("#upd-b").hidden=false},3500)}
function alertBox(t){toast(t)}
const dlBtn=(ls,label)=>{const all=ls.flatMap(c=>c.p);if(!all.length||!HAS_CACHE)return"";const miss=missing(ls),sz=miss.reduce((a,x)=>a+x[2],0);
  return miss.length?`<button class="dlbtn" type="button" data-dl="${esc(label)}">${t("dlBtn")} · <bdi>${mb(sz)}</bdi></button>`:`<span class="dlbtn done">${t("dlHave")}</span>`};
const GROUPS={};const grp=(key,ls)=>{GROUPS[key]=ls;return key};

/* ---------- search (offline): fiche sections + every lesson title ---------- */
const STOP=new Set("le la les de du des et en un une au aux est que qui pour par sur dans avec ou ce ces se sa son ses il elle on ne pas plus واش شنو كيفاش هو هي في على من اللي تاع ما يا علاش وين بين ماذا كيف هل لماذا أين متى هذا هذه ذلك التي الذي عن إلى أو ثم لي اشرح أعطني ما هو هي".split(" "));
const norm=s=>String(s).normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase();
const flat=s=>s.k==="p"?s.v:s.k==="ul"?s.v.join(" · "):s.v.c.join(" | ")+" · "+s.v.r.map(r=>r.join(" | ")).join(" · ");
const IDX=[];
L.forEach(l=>{if(!l.m)return;IDX.push({id:l.id,x:l,tt:l.t,h:"",hs:1,i:null,t:l.sum});l.S.forEach((s,i)=>IDX.push({id:l.id,x:l,tt:l.t,h:s.h,i,t:flat(s)}))});
CAT.forEach(c=>{if(!c.f)IDX.push({id:c.id,x:c,tt:c.t,h:"",i:null,t:c.t+" · "+modOf(c).n+(c.ch?" · "+c.ch:""),ti:1})});
IDX.forEach(e=>{e.n=norm(e.tt+" "+e.h+" "+e.t);e.tn=norm(e.t);e.lt=norm(e.tt);e.hn=norm(e.h)});
const toks=q=>norm(q).split(/[^a-z0-9؀-ۿ]+/).filter(w=>w.length>1&&!STOP.has(w));
function qSearch(q,k){const b=bank(),T=toks(q);if(!b||!T.length)return[];
  return b.Q.map(x=>{if(!x._n)x._n=norm(x.q+" "+x.o[x.a]+" "+(x.e||""));let sc=0;for(const w of T)if(x._n.includes(w))sc+=w.length>3?2:1;return{x,sc}})
    .filter(y=>y.sc>=2).sort((a,b)=>b.sc-a.sc).slice(0,k).map(y=>y.x)}
function search(q,k,all){const T=toks(q);if(!T.length)return[];
  return IDX.filter(e=>all||yOf(e.x)===st.year).map(e=>{let sc=0;for(const w of T){let i=-1,c=0;while((i=e.n.indexOf(w,i+1))>-1&&c<6)c++;sc+=c;if(e.lt.includes(w))sc+=2;if(e.hn.includes(w))sc+=2}if(!e.ti)sc+=.5;return{e,sc}})
    .filter(x=>x.sc>.5).sort((a,b)=>b.sc-a.sc).slice(0,k).map(x=>x.e)}
function snip(e,q){let p=-1;for(const w of toks(q)){p=e.tn.indexOf(w);if(p>-1)break}
  const a=Math.max(0,p-60);return(a?"…":"")+e.t.slice(a,a+170)+(a+170<e.t.length?"…":"")}
const resHTML=(e,q)=>`<button class="res" type="button" data-l="${esc(e.id)}" data-s="${e.i==null?"":e.i}"><span class="tape ${modOf(e.x).c} sm" lang="fr" dir="ltr">${esc(e.tt)}</span><b dir="auto">${e.ti?t("lessonTitle")+" · <bdi>"+esc(YN[yOf(e.x)])+"</bdi>":e.hs?t("summary"):esc(e.h)}</b><span class="snip" dir="auto">${esc(e.ti?e.t:snip(e,q))}</span></button>`;

/* ---------- routing ---------- */
/* tab bar bubble: slides from the old tab to the new one, swelling while it travels */
let indAt=null,indT=0;
function moveInd(){const ind=$(".tabind"),on=$(".tabs button.on");if(!ind)return;if(!on||!on.offsetWidth){ind.style.opacity=0;indAt=null;return}
  const x=on.offsetLeft,w=on.offsetWidth,first=indAt==null;
  if(first)ind.style.transition="none";
  ind.style.width=w+"px";ind.style.translate=x+"px 0";ind.style.opacity=1;
  if(first){ind.offsetWidth;ind.style.transition=""}
  else if(indAt!==x){ind.classList.add("mv");clearTimeout(indT);indT=setTimeout(()=>ind.classList.remove("mv"),260)}
  indAt=x}
addEventListener("resize",()=>{indAt=null;moveInd()});
let picked=false; /* the year screen opens the app on every launch */
const VIEWS=["annee","set","home","cours","lesson","rev","books","agent"];
function show(v){VIEWS.forEach(x=>{$("#v-"+x).hidden=x!==v});document.body.classList.toggle("noyear",v==="annee");$("#langs0").hidden=!!st.year;syncBars();
  $$(".tabs button").forEach(b=>b.classList.toggle("on",b.dataset.v===(v==="lesson"?"cours":v)));moveInd();window.scrollTo(0,0)}
let pendingSec=null,curView="home";
/* page change: the new screen slides in from the side of its tab while the old one slides away */
const ORD={annee:-1,home:0,cours:1,lesson:1.5,rev:2,books:3,agent:4,set:5},VT=!!document.startViewTransition&&!matchMedia("(prefers-reduced-motion: reduce)").matches;
let lastKey=null;if(VT)document.documentElement.classList.add("vt");
function vkey(){const h=location.hash.slice(1)||"home";if(!st.year||!picked||h==="annee")return"annee";if(h.startsWith("l-"))return CI[h.slice(2)]?"lesson":"home";return h in ORD?h:h==="pdf"?"pdf":"home"}
function route(){const k=vkey(),p=lastKey;lastKey=k;
  if(!VT||p==null||p===k||k==="pdf"||p==="pdf"){routeNow();return}
  const fwd=ORD[k]>=ORD[p]?1:-1;document.documentElement.style.setProperty("--vtd",fwd*(document.documentElement.dir==="rtl"?-1:1));
  try{document.startViewTransition(()=>routeNow())}catch(e){routeNow()}}
function routeNow(){const h=location.hash.slice(1)||"home";
  if(h==="pdf"){if(pdfCur){showPdf();return}location.replace("#cours");return}
  closePdf();
  if(!st.year||!picked||h==="annee"){renderYears();show("annee");curView="annee";return}
  if(h==="set"){applyTheme();storeInfo();show("set");curView="set";return}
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
function confirmRm(btn){if(btn.dataset.sure)return true;btn.dataset.sure=1;btn.textContent=t("sure");setTimeout(()=>{if(btn.isConnected){delete btn.dataset.sure;btn.textContent=t("remove")}},3000);return false}

/* ---------- years ---------- */
/* Android app: give the phone's system bars the app's own colours (top = page, bottom = tab bar) */
function syncBars(){const N=window.KineNative;if(!N||!N.setBars)return;
  const hex=c=>{const m=(c||"").match(/\d+(\.\d+)?/g);return m&&m.length>=3?"#"+m.slice(0,3).map(x=>Math.round(+x).toString(16).padStart(2,"0")).join(""):null};
  const top=hex(getComputedStyle(document.body).backgroundColor),tabs=$(".tabs"),bot=top;
  if(top&&bot)try{N.setBars(top,bot)}catch(e){}}
matchMedia("(prefers-color-scheme: dark)").addEventListener("change",()=>setTimeout(syncBars,50));
function applyTheme(){const h=document.documentElement,v=st.theme||"auto";if(v==="auto")delete h.dataset.theme;else h.dataset.theme=v;$$("#themes button").forEach(b=>b.classList.toggle("on",b.dataset.th===v));syncBars()}
$("#themes").addEventListener("click",e=>{const b=e.target.closest("[data-th]");if(b){st.theme=b.dataset.th;save();applyTheme()}});
function renderYears(){$("#years").innerHTML=[1,2,3].map(y=>{const ls=CAT.filter(c=>yOf(c)===y),f=L.filter(l=>l.m&&yOf(l)===y).length,ms=MODS.filter(m=>m.y===y).length;
  return `<button class="year${st.year===y?" on":""}" type="button" data-y="${y}"><span class="tape ${YC[y]}" lang="fr" dir="ltr">${YN[y]}</span><b lang="fr" dir="ltr">Kinésithérapie</b><span class="m">${nD(ls.length)} · <bdi>${ms} modules</bdi> · <bdi>${mb(sizeOf(ls))}</bdi>${f?` · <bdi>${f} fiches</bdi>`:""}</span></button>`}).join("")}
$("#years").addEventListener("click",e=>{const b=e.target.closest("[data-y]");if(!b)return;st.year=+b.dataset.y;picked=true;save();run=null;loadBank(st.year).then(()=>rerender());go("home")});
function setLang(l){if(!I18N[l]||l===st.lang)return;st.lang=l;save();applyLang();route();netPill();if(curView!=="agent")agentStatus()}
$("#langs").addEventListener("click",e=>{const b=e.target.closest("[data-lang]");if(b)setLang(b.dataset.lang)});
$("#yr").addEventListener("click",()=>go("set"));
$("#langs0").addEventListener("click",e=>{const b=e.target.closest("[data-lang]");if(b)setLang(b.dataset.lang)});

/* ---------- lists ---------- */
const row=c=>{const f=!!FI[c.id],off=lesDL(c);const sz=c.p.reduce((a,x)=>a+x[2],0);
  return `<li><a href="#l-${esc(c.id)}"><span class="dot${st.read[c.id]?" ok":""}" aria-hidden="true"></span><span lang="fr" dir="ltr" style="text-align:start">${esc(c.t)}${NEW.has(c.id)?'<span class="newb">'+t("newB")+'</span>':""}</span><span class="cnt">${f?'<span class="ok-b">Fiche ✓</span>':""}${nq(c.id)?(f?" · ":"")+`<bdi>${nq(c.id)} QCM</bdi>`:""}${c.p.length?(f||nq(c.id)?" · ":"")+`<bdi>PDF · ${mb(sz)}</bdi>`+(off?' · <span class="off">'+t("offOk")+'</span>':""):""}</span></a></li>`};
function stats(){const cy=CY(),nRead=cy.filter(c=>st.read[c.id]).length;let ok=0,n=0;cy.forEach(c=>{const q=st.quiz[c.id];if(q){ok+=q.ok;n+=q.n}});
  const b=bank(),tq=b?b.Q.length:0,done=b?b.Q.filter(q=>st.qs[q.i]).length:0;return{nRead,nl:cy.length,pct:n?Math.round(ok/n*100):null,done,tq}}
async function storeInfo(){const el=$("#home-store");if(!HAS_CACHE||!st.year){el.hidden=true;return}el.hidden=false;
  const cy=CY(),files=cy.flatMap(c=>c.p),have=files.filter(x=>isDL(x[0])),hs=have.reduce((a,x)=>a+x[2],0),ts=files.reduce((a,x)=>a+x[2],0);
  let free="";try{if(navigator.storage&&navigator.storage.estimate){const e=await navigator.storage.estimate();if(e.quota)free=` · ${t("freeSpace")}: <bdi>${mb(Math.max(0,e.quota-e.usage))}</bdi>`}}catch(e){}
  el.innerHTML=`<b>${t("offline")}</b><div class="mute">${t("onPhone",have.length,files.length,mb(hs),mb(ts))}${free}</div><div class="dlbar" style="margin:8px 0 0">${dlBtn(cy,grp(YN[st.year]+"|y"+st.year,cy))}</div>`}
function renderHome(){const ly=LY(),cy=CY(),s=stats(),last=CI[st.last]&&yOf(CI[st.last])===st.year?CI[st.last]:null,c=last||ly[0]||cy[0];
  const b=bank(),un=b?b.Q.filter(q=>!st.qs[q.i]).length:0,hasQ=!!(b&&b.Q.length),er=hasQ?b.Q.filter(isErr).length:0,pc=s.tq?Math.round(100*s.done/s.tq):0;
  const td=today(),gd=td>=GOAL,sk=streak();
  $("#home-stats").innerHTML=`<div class="hcard"><span class="hl">${gd?"✓ "+t("goalDone"):t("goalToday")}</span><b class="hn" dir="ltr">${td}<small>/${GOAL}</small></b><div class="hbar"><i style="width:${Math.min(100,Math.round(100*td/GOAL))}%"></i></div>
    <div class="hrow"><div><b dir="ltr">🔥 ${sk}</b><span>${t("streak")}</span></div><div><b dir="ltr">${s.done}<small>/${s.tq}</small></b><span>${t("stDone")}</span></div>${hasQ?`<button class="hbtn" type="button" id="b-qcm">${gd?t("again"):t("qcmStart")}</button>`:""}</div></div>`;
  const IC={qcm:'<path d="M9 11l2 2 4-4"/><rect x="4" y="4" width="16" height="16" rx="4"/>',fc:'<rect x="8" y="3" width="12" height="14" rx="3"/><path d="M16 17v1a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-8a3 3 0 0 1 3-3h1"/>',err:'<path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4v4h4"/>',ag:'<path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/>'};
  const qa=(k,lab,attr,badge)=>`<button type="button" class="qa" ${attr}><span class="qi"><svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>${badge?`<em>${badge}</em>`:""}</span><span class="ql">${lab}</span></button>`;
  $("#home-qcm").innerHTML=`<div class="qas">${qa("qcm",t("mQcm"),`data-qa="qcm"${hasQ?"":" disabled"}`)}${qa("fc",t("mFc"),`data-qa="fc"${hasQ?"":" disabled"}`)}${qa("err",t("mErr"),`data-qa="err"${er?"":" disabled"}`,er||"")}${qa("ag",t("tabAgent"),`data-go="agent"`)}</div>`;
  const nw=cy.filter(x=>NEW.has(x.id));
  $("#home-new").innerHTML=nw.length?`<div class="card2"><b>${t("newLessons",nw.length)}</b><ul class="lessons" style="margin-top:8px">${nw.slice(0,5).map(row).join("")}</ul></div>`:"";
  if(!c)$("#home-cont").innerHTML="";
  else{const m=modOf(c);$("#home-cont").innerHTML=`<a class="cont" href="#l-${esc(c.id)}"><span class="tape ${m.c} sm" lang="fr" dir="ltr">${esc(m.n)}</span><b lang="fr" dir="ltr">${esc(c.t)}</b><span class="mute">${last?t("cont"):t("start")}</span></a>`}
  installCard()}
function renderCours(){const cy=CY(),f=LY().length;
  const b=bank();$("#cours-sub").innerHTML=`<bdi>${YN[st.year]}</bdi> · ${nD(cy.length)}${f?` · <bdi>${f} fiches</bdi>`:""}${b&&b.Q.length?` · <bdi>${b.Q.length} QCM</bdi>`:""}`;
  $("#cours-dl").innerHTML=dlBtn(cy,grp(YN[st.year]+"|y"+st.year,cy));
  const sems=[...new Set(MY().map(m=>m.s))],lastS=CI[st.last]&&yOf(CI[st.last])===st.year?modOf(CI[st.last]).s:null;
  st.sem=st.sem||{};let cur=st.sem[st.year];if(!sems.includes(cur))cur=sems.includes(lastS)?lastS:sems[0];
  const k=st.year+"-"+(cur||"").slice(1);
  $("#cours-mods").innerHTML=(sems.length>1?`<div class="seg" role="group">${sems.map(x=>`<button type="button" data-sem="${x}" class="${x===cur?"on":""}" lang="fr" dir="ltr">${semN(x)}</button>`).join("")}</div>`:"")
    +(PROG[k]?`<p class="progl"><a href="#pdf" data-pdf="${esc(PROG[k])}" data-t="Programme ${semN(cur)}">${t("prog")} · <span lang="fr" dir="ltr">${semN(cur)}</span></a></p>`:"")
    +MY().filter(m=>m.s===cur).map(m=>{const ls=CAT.filter(c=>c.m===m.id),nf=ls.filter(c=>FI[c.id]).length,chs=[...new Set(ls.map(c=>c.ch))],open=ls.some(c=>c.id===st.last),nn=ls.filter(c=>NEW.has(c.id)).length,nqm=ls.reduce((a,c)=>a+nq(c.id),0),off=ls.filter(c=>c.p.length).every(lesDL)&&ls.some(c=>c.p.length);
      const qd=b?ls.reduce((a,c)=>a+(b.byL[c.id]||[]).filter(q=>st.qs[q.i]).length,0):0,rd=ls.filter(c=>st.read[c.id]).length,pc=Math.round(100*(nqm?qd/nqm:rd/Math.max(1,ls.length)));
      return `<details class="modd" data-m="${m.id}"${open?" open":""}><summary><span class="tape ${m.c}" lang="fr" dir="ltr">${esc(m.n)}</span><span class="cnt">${nD(ls.length)}${nf?` · <bdi>${nf} fiche${nf>1?"s":""}</bdi> ✓`:""}${nn?` · <span class="newb">${nn} ${t("newB")}</span>`:""}${nqm?` · <bdi>${qd}/${nqm} QCM</bdi>`:""}${off?' · <span class="off">'+t("offOk")+'</span>':""}</span><span class="mbar"><i style="width:${pc}%"></i></span></summary><div class="dlbar" style="padding-top:10px">${dlBtn(ls,grp(m.n+"|"+m.id,ls))}</div>${chs.map(ch=>(ch?`<div class="chh" lang="fr" dir="ltr">${esc(ch)}</div>`:"")+`<ul class="lessons">${ls.filter(c=>c.ch===ch).map(row).join("")}</ul>`).join("")}</details>`}).join("");
  doSearch()}
function doSearch(){const q=$("#q").value.trim(),box=$("#results");
  if(q.length<2){box.hidden=true;box.innerHTML="";$("#cours-mods").hidden=false;return}
  let r=search(q,10),other=false;if(!r.length){r=search(q,10,true);other=r.length>0}box.hidden=false;$("#cours-mods").hidden=true;
  box.innerHTML=r.length?(other?`<p class="mute">${t("otherYears",YN[st.year])}</p>`:"")+r.map(e=>resHTML(e,q)).join(""):`<p class="mute">${t("noResults",esc(q))}</p>`}
$("#q").addEventListener("input",doSearch);
$("#cours-mods").addEventListener("click",e=>{const b=e.target.closest("[data-sem]");if(b){st.sem[st.year]=b.dataset.sem;save();renderCours()}});

/* ---------- lesson ---------- */
const srcBtns=c=>c.p.map((x,i,a)=>{const lab=x[1]==="schémas"?"Schémas":t("openLesson");const k=a.filter(y=>y[1]===x[1]).length>1?" "+(a.slice(0,i+1).filter(y=>y[1]===x[1]).length):"";
  return `<button type="button" data-pdf="${esc(x[0])}" data-t="${esc(c.t)}"><span>${lab}${k}</span><small><bdi>PDF · ${mb(x[2])}</bdi>${isDL(x[0])?" · "+t("offOk"):""}</small></button>`}).join("");
function secHTML(s,i){const ar=/[؀-ۿ]/,E=s.ar?bd:esc;
  const badge=s.x==="add"?`<span class="badge add">${t("extra")}</span>`:s.x==="warn"?`<span class="badge warn">${t("warn")}</span>`:"";
  let body;
  if(s.k==="p")body=`<p>${E(s.v)}</p>`;
  else if(s.k==="ul")body=`<ul>${s.v.map(x=>`<li>${E(x)}</li>`).join("")}</ul>`;
  else body=`<div class="tw"><table class="stack"><thead><tr>${s.v.c.map(c=>`<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${s.v.r.map(r=>`<tr>${r.map((c,j)=>`<td data-l="${esc(s.v.c[j])}">${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  return `<section class="sec ${s.x||""}" id="s-${i}">${badge}<h2 ${ar.test(s.h)?'dir="rtl"':'lang="fr" dir="ltr"'}>${esc(s.h)}</h2><div ${s.ar?'lang="ar" dir="rtl"':'lang="fr" dir="ltr"'}>${body}</div></section>`}
function renderLesson(id){const c=CI[id],l=FI[id],m=modOf(c);st.last=id;save();
  if(NEW.delete(id)){st.newIds=[...NEW];save()}
  const head=`<a class="back" href="#cours">${t("arrow")} ${t("tabCours")}</a><div class="lh"><span class="tape ${m.c}" lang="fr" dir="ltr">${esc(m.n)} · ${m.s}</span><h1 lang="fr" dir="ltr">${esc(c.t)}</h1><p class="mute" lang="fr" dir="ltr">${esc([c.ch,l&&l.prof,l&&l.origin].filter(Boolean).join(" · "))}</p></div>`;
  $("#lesson").dataset.id=id;
  const files=c.p.length?`<div class="srcs">${srcBtns(c)}</div><div class="dlbar" style="margin-top:10px">${dlBtn([c],grp(c.t+"|"+c.id,[c]))}</div>`:"";
  const nQ=nq(id),la=(ic,lab,attr,on)=>`<button class="la${on?" on":""}" type="button" ${attr}><span class="qi"><svg viewBox="0 0 24 24" aria-hidden="true">${ic}</svg></span><span class="ql">${lab}</span></button>`;
  const readB=la('<path d="M5 12.5l4.5 4.5L19 7.5"/>',t("readShort"),'id="b-read"',st.read[id]),qB=nQ?la('<path d="M9 11l2 2 4-4"/><rect x="4" y="4" width="16" height="16" rx="4"/>',`QCM <bdi>(${nQ})</bdi>`,'data-go="qcm"')+la('<rect x="8" y="3" width="12" height="14" rx="3"/><path d="M16 17v1a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-8a3 3 0 0 1 3-3h1"/>',"Flashcards",'data-go="fc"'):"",askB=la('<path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/>',t("tabAgent"),'data-go="ask"');
  if(!l){$("#lesson").innerHTML=head+`<div class="empty"><b>${t("fullLesson")}</b><p class="mute">${t("opensHere")}${nQ?"":" "+t("noQcmYet")}</p>${files}</div><div class="acts">${readB}${qB}${askB}</div>`;return}
  $("#lesson").innerHTML=head+`<div class="sum"><b>${t("summary")}</b><p>${bd(l.sum)}</p></div>
  <nav class="chips scroll" aria-label="${t("sections")}">${l.S.map((s,i)=>`<button type="button" data-s="${i}" dir="auto">${esc(s.h)}</button>`).join("")}</nav>
  ${l.S.map(secHTML).join("")}
  ${files}
  <div class="acts">${readB}${qB}${askB}</div>`}
$("#lesson").addEventListener("click",e=>{const id=$("#lesson").dataset.id,c=CI[id];if(!c)return;
  const ch=e.target.closest(".chips button");if(ch){const el=$("#s-"+ch.dataset.s);if(el)el.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});return}
  const br=e.target.closest("#b-read");if(br){st.read[id]=!st.read[id];save();br.classList.toggle("on",!!st.read[id]);return}
  const g=e.target.closest("[data-go]");if(!g)return;
  if(g.dataset.go==="ask"){go("agent");const i=$("#ag-in");i.value=t("explainLesson",c.t,modOf(c).n);setTimeout(()=>i.focus(),80);return}
  startRun(g.dataset.go,id)});

/* ---------- revision: QCM without repeats, flashcards, mistakes ---------- */
let run=null;
const LIN=()=>{const b=bank();if(!b)return[];return CY().filter(c=>b.byL[c.id])};
function scopePool(sc){const b=bank();if(!b)return[];sc=sc||st.rs||{};
  if(sc.l&&sc.l!=="all")return b.byL[sc.l]||[];
  if(sc.m&&sc.m!=="all")return b.Q.filter(q=>CI[q.l].m===sc.m);
  return b.Q}
/* daily goal: st.day={d:local date,n:answers today}; st.sk={d:last day the goal was reached,n:days in a row} */
const GOAL=10,dayKey=(o=0)=>{const d=new Date();d.setDate(d.getDate()+o);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
const today=()=>st.day&&st.day.d===dayKey()?st.day.n:0;
const streak=()=>st.sk&&(st.sk.d===dayKey()||st.sk.d===dayKey(-1))?st.sk.n:0;
function bumpDay(){const k=dayKey();if(!st.day||st.day.d!==k)st.day={d:k,n:0};st.day.n++;
  if(st.day.n===GOAL)st.sk={d:k,n:st.sk&&st.sk.d===dayKey(-1)?st.sk.n+1:1}}
const isErr=q=>{const s=st.qs[q.i];return s&&!s[1]};
function pickQ(pool,n,mode){const sn=q=>st.qs[q.i];
  if(mode==="err")return shuffle(pool.filter(isErr)).slice(0,n);
  let out=shuffle(pool.filter(q=>!sn(q))).slice(0,n);
  if(out.length<n)out=out.concat(shuffle(pool.filter(isErr)).slice(0,n-out.length));
  if(out.length<n)out=out.concat(pool.filter(q=>sn(q)&&sn(q)[1]).sort((a,b)=>sn(a)[2]-sn(b)[2]).slice(0,n-out.length));
  return out}
function fcPool(sc){sc=sc||st.rs||{};const inS=id=>{const c=CI[id];return c&&yOf(c)===st.year&&(!sc.m||sc.m==="all"||c.m===sc.m)&&(!sc.l||sc.l==="all"||id===sc.l)};
  const fromF=L.filter(l=>l.m&&inS(l.id)).flatMap(l=>l.C.map((c,i)=>({id:l.id+"-c"+i,f:c[0],b:c[1],lt:l.t})));
  const fromQ=scopePool(sc).map(q=>({id:q.i+"f",f:q.q,b:q.o[q.a]+(q.e?"\n"+q.e:""),lt:CI[q.l].t}));
  return fromF.concat(fromQ)}
function renderRev(){if(run){drawRun();return}const el=$("#rev");
  if(!bank()){el.innerHTML=`<h1>${t("rev")}</h1><p class="mute">${t("loadingQ")}</p>`;loadBank(st.year).then(()=>{if(curView==="rev"&&!run)renderRev()});return}
  const b=bank();
  if(!b.Q.length){el.innerHTML=`<h1>${t("rev")}</h1><div class="empty"><b>${t("noQcm",YN[st.year])}</b><p class="mute">${t("noQcmSub")}</p></div>`;return}
  const sc=st.rs=st.rs&&st.rs.y===st.year?st.rs:{y:st.year,m:"all",l:"all"};
  const mods=MY().filter(m=>b.Q.some(q=>CI[q.l].m===m.id));if(sc.m!=="all"&&!mods.some(m=>m.id===sc.m)){sc.m="all";sc.l="all"}
  const les=sc.m==="all"?[]:LIN().filter(c=>c.m===sc.m);if(sc.l!=="all"&&!les.some(c=>c.id===sc.l))sc.l="all";
  const pool=scopePool(sc),un=pool.filter(q=>!st.qs[q.i]).length,er=pool.filter(isErr).length,sz=st.qsize||10;
  const cntQ=f=>b.Q.filter(f).length;
  el.innerHTML=`<h1>${t("rev")} <small class="mute" style="font-size:16px"><bdi>${YN[st.year]}</bdi></small></h1>
  <label class="lbl" for="sc-m">${t("revWhat")}</label><div class="scope2"><select id="sc-m"><option value="all">${t("wholeYear")} (${b.Q.length})</option>${mods.map(m=>`<option value="${m.id}"${sc.m===m.id?" selected":""}>${esc(m.n)} (${cntQ(q=>CI[q.l].m===m.id)})</option>`).join("")}</select>
  ${sc.m==="all"?"":`<select id="sc-l" aria-label="${esc(t("allLessonsOpt"))}"><option value="all">${t("allLessonsOpt")}</option>${les.map(c=>`<option value="${c.id}"${sc.l===c.id?" selected":""}>${esc(c.t)} (${b.byL[c.id].length})</option>`).join("")}</select>`}</div>
  <p class="qcount">${t("counts",pool.length,un,er)}</p>${un?"":`<p class="qnote">${t("allSeen")}</p>`}
  <div class="modes"><div class="mode" style="cursor:default"><b>${t("mQcm")}</b><span>${t("mQcmD",sz)}</span><div class="sizes" role="group" aria-label="${esc(t("setSize"))}">${[10,20,40].map(n=>`<button type="button" data-sz="${n}" class="${n===sz?"on":""}">${n}</button>`).join("")}</div><button class="btn pri" type="button" data-m="qcm" style="margin-top:10px">${t("qcmStart")}</button></div>
  <button class="mode" type="button" data-m="fc"><b>${t("mFc")}</b><span>${t("mFcD")}</span></button>
  <button class="mode" type="button" data-m="err" ${er?"":"disabled"}><b>${t("mErr")} <small>(${er})</small></b><span>${er?t("mErrD"):t("mErrNone")}</span></button></div>`;
  save()}
function startRun(mode,lesson){if(!bank()){loadBank(st.year).then(()=>startRun(mode,lesson));return}
  if(lesson){const c=CI[lesson];st.rs={y:st.year,m:c.m,l:lesson}}
  const sc=st.rs||{y:st.year,m:"all",l:"all"};
  if(mode==="fc"){const items=fcPool(sc);
    run={mode,items:shuffle(items).sort((a,b)=>(st.box[a.id]||0)-(st.box[b.id]||0)).slice(0,15),i:0,flip:false,known:0}}
  else{const items=pickQ(scopePool(sc),st.qsize||10,mode).map(q=>Object.assign({},q,{p:shuffle(q.o.map((_,j)=>j)),nw:!st.qs[q.i]}));
    run={mode,items,i:0,score:0,pick:null}}
  if(!run.items.length)run=null;go("rev")}
function drawRun(){const r=run,el=$("#rev"),n=r.items.length;
  if(r.i>=n){const s=r.mode==="fc"?r.known:r.score;
    el.innerHTML=`<div class="end"><b>${s}<small>/${n}</small></b><p>${r.mode==="fc"?t("fcKnown"):s===n?t("perfect"):t("errSaved")}</p></div><div class="two"><button class="btn" type="button" id="r-back">${t("back")}</button><button class="btn pri" type="button" id="r-again">${t("again")}</button></div>`;return}
  const top=`<div class="runtop"><button class="link" type="button" id="r-quit">${t("arrow")} ${t("back")}</button><span>${r.i+1} / ${n}</span></div><div class="bar"><i style="width:${r.i/n*100}%"></i></div>`;
  if(r.mode==="fc"){const c=r.items[r.i];
    el.innerHTML=top+`<div class="card"><span class="mute" lang="fr" dir="ltr">${esc(c.lt)}</span><p class="ff" lang="fr" dir="ltr">${esc(c.f)}</p>${r.flip?`<p class="fb" lang="fr" dir="ltr" style="white-space:pre-line">${esc(c.b)}</p>`:""}</div>`+(r.flip?`<div class="two"><button class="btn no" type="button" data-k="0">${t("dontKnow")}</button><button class="btn yes" type="button" data-k="1">${t("know")}</button></div>`:`<button class="btn pri wide" type="button" id="r-flip">${t("flip")}</button>`);return}
  const q=r.items[r.i],p=r.pick;
  el.innerHTML=top+`<p class="mute" style="margin:0"><span lang="fr" dir="ltr">${esc(CI[q.l].t)}</span><span class="qtag${q.nw?" n":""}">${q.nw?t("qNew"):t("qReview")}</span></p><h2 class="qq" lang="fr" dir="ltr">${esc(q.q)}</h2><div class="opts" lang="fr" dir="ltr">${q.p.map(j=>`<button class="opt${p==null?"":j===q.a?" right":j===p?" wrong":""}" type="button" data-o="${j}"${p==null?"":" disabled"}>${esc(q.o[j])}</button>`).join("")}</div>`
   +(p==null?"":`<div class="fbk${p===q.a?"":" ko"}"><b>${p===q.a?t("right"):t("wrong")}</b>${q.e?`<p lang="fr" dir="ltr">${esc(q.e)}</p>`:""}</div><button class="btn pri wide" type="button" id="r-next">${r.i+1<n?t("next"):t("result")}</button>`)}
$("#rev").addEventListener("change",e=>{const sc=st.rs;if(!sc)return;
  if(e.target.id==="sc-m"){sc.m=e.target.value;sc.l="all";renderRev()}
  if(e.target.id==="sc-l"){sc.l=e.target.value;renderRev()}});
$("#rev").addEventListener("click",e=>{const tg=e.target;
  const z=tg.closest("[data-sz]");if(z){st.qsize=+z.dataset.sz;save();renderRev();return}
  const m=tg.closest("[data-m]");if(m&&!m.disabled){startRun(m.dataset.m);return}
  if(!run)return;const r=run;
  if(tg.closest("#r-quit")||tg.closest("#r-back")){run=null;renderRev();return}
  if(tg.closest("#r-again")){startRun(r.mode);return}
  const o=tg.closest("[data-o]");if(o&&r.pick==null){const q=r.items[r.i],j=+o.dataset.o,ok=j===q.a;r.pick=j;if(ok)r.score++;
    const s=st.quiz[q.l]||(st.quiz[q.l]={ok:0,n:0});s.n++;if(ok)s.ok++;
    const prev=st.qs[q.i];st.qn=(st.qn||0)+1;bumpDay();st.qs[q.i]=[(prev?prev[0]:0)+1,ok?1:0,st.qn];save();drawRun();return}
  if(tg.closest("#r-next")){r.i++;r.pick=null;drawRun();window.scrollTo(0,0);return}
  if(tg.closest("#r-flip")){r.flip=true;drawRun();return}
  const k=tg.closest("[data-k]");if(k){const c=r.items[r.i];if(k.dataset.k==="1"){st.box[c.id]=Math.min(4,(st.box[c.id]||0)+1);r.known++}else st.box[c.id]=0;save();r.i++;r.flip=false;drawRun()}});

/* ---------- in-app PDF reader (pdf.js), reads the copy on the phone first ---------- */
let pdfCur=null,pdfDoc=null,pdfScale=0,pdfTask=0,pdfBase=0;
if(typeof pdfjsLib!=="undefined")pdfjsLib.GlobalWorkerOptions.workerSrc="lib/pdf.worker.min.js";
function openPdf(path,title){pdfCur={path,title};if(location.hash==="#pdf")showPdf();else location.hash="pdf"}
function closePdf(){if($("#v-pdf").hidden)return;$("#v-pdf").hidden=true;$("#pdf-body").innerHTML="";document.documentElement.style.overflow="";pdfTask++;if(pdfDoc){pdfDoc.destroy();pdfDoc=null}}
async function fileData(path){const u=abs(path);
  if(HAS_CACHE){const c=await caches.open(PDFC);const hit=await c.match(u);if(hit)return await hit.arrayBuffer();
    const r=await fetch(u);if(!r.ok)throw new Error("net");await c.put(u,r.clone());DL.add(u);return await r.arrayBuffer()}
  const r=await fetch(u);if(!r.ok)throw new Error("net");return await r.arrayBuffer()}
async function showPdf(){const{path,title}=pdfCur,body=$("#pdf-body"),tk=++pdfTask,img=/\.(jpe?g|png)$/i.test(path);
  $("#v-pdf").hidden=false;document.documentElement.style.overflow="hidden";$("#pdf-title").textContent=title;$("#pdf-pg").textContent="";
  $("#pdf-zo").hidden=$("#pdf-zi").hidden=img;
  body.innerHTML=`<p class="pmsg">${t("loadingLesson")}</p>`;
  let data;try{data=await fileData(path)}catch(e){if(tk===pdfTask)body.innerHTML=`<p class="pmsg">${navigator.onLine?t("cantOpen"):t("notOnPhone")}</p>`;return}
  if(tk!==pdfTask)return;
  if(img){const u=URL.createObjectURL(new Blob([data]));body.innerHTML=`<img class="img" src="${u}" alt="${esc(title)}">`;return}
  pdfjsLib.getDocument({data:new Uint8Array(data),cMapUrl:new URL("lib/cmaps/",location.href).href,cMapPacked:true,standardFontDataUrl:new URL("lib/standard_fonts/",location.href).href,useSystemFonts:false}).promise
   .then(doc=>{if(tk!==pdfTask){doc.destroy();return}if(pdfDoc)pdfDoc.destroy();pdfDoc=doc;pdfScale=0;renderPages(0);if(curView==="lesson")renderLesson($("#lesson").dataset.id)})
   .catch(()=>{if(tk===pdfTask)body.innerHTML=`<p class="pmsg">${t("cantOpen")}</p>`})}
function renderPages(ratio){const body=$("#pdf-body"),doc=pdfDoc,tk=pdfTask;if(!doc)return;
  doc.getPage(1).then(p1=>{if(tk!==pdfTask)return;const v=p1.getViewport({scale:1});if(!pdfScale){pdfScale=(body.clientWidth-16)/v.width;pdfBase=pdfScale}
    body.innerHTML='<div class="pages"></div>';const box=body.firstChild;
    const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){io.unobserve(e.target);draw(e.target)}}),{root:body,rootMargin:"1200px 0px"});
    for(let i=1;i<=doc.numPages;i++){const c=document.createElement("canvas");c.dataset.p=i;c.style.width=Math.floor(v.width*pdfScale)+"px";c.style.height=Math.floor(v.height*pdfScale)+"px";box.appendChild(c);io.observe(c)}
    body.scrollTop=ratio*body.scrollHeight;updPg()});
  function draw(c){doc.getPage(+c.dataset.p).then(pg=>{if(tk!==pdfTask)return;const dpr=Math.min(2,window.devicePixelRatio||1),vp=pg.getViewport({scale:pdfScale*dpr}),css=pg.getViewport({scale:pdfScale});
    c.width=Math.floor(vp.width);c.height=Math.floor(vp.height);c.style.width=Math.floor(css.width)+"px";c.style.height=Math.floor(css.height)+"px";pg.render({canvasContext:c.getContext("2d"),viewport:vp})})}}
function updPg(){if(!pdfDoc)return;const body=$("#pdf-body"),cs=body.querySelectorAll("canvas");let p=1;for(const c of cs){if(c.offsetTop+c.offsetHeight/2>body.scrollTop){p=+c.dataset.p;break}}$("#pdf-pg").textContent=p+" / "+pdfDoc.numPages}
let pgRaf=0;$("#pdf-body").addEventListener("scroll",()=>{if(!pgRaf)pgRaf=requestAnimationFrame(()=>{pgRaf=0;updPg()})});
const zoomBy=f=>{if(!pdfDoc)return;const b=$("#pdf-body"),r=b.scrollTop/b.scrollHeight;pdfScale=Math.min(pdfBase*4,Math.max(pdfBase*.6,pdfScale*f));renderPages(r)};
$("#pdf-zi").addEventListener("click",()=>zoomBy(1.25));$("#pdf-zo").addEventListener("click",()=>zoomBy(.8));
$("#pdf-close").addEventListener("click",()=>{if(location.hash==="#pdf")history.back();else closePdf()});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("#v-pdf").hidden)$("#pdf-close").click()});

/* ---------- books ---------- */
function renderBooks(){const bs=BOOKS;$("#books").innerHTML=`<h1>${t("books")}</h1><p class="mute">${t("booksSub")}</p>`+(bs.length?`<div class="dlbar">${dlBtn(bs.map(b=>({p:[[b.p,"pdf",b.z]]})),grp(t("books")+"|books",bs.map(b=>({p:[[b.p,"pdf",b.z]]}))))}</div><ul class="lessons">${bs.map(b=>`<li><a href="#pdf" data-pdf="${esc(b.p)}" data-t="${esc(b.t)}"><span class="dot${isDL(b.p)?" ok":""}" aria-hidden="true"></span><span lang="fr" dir="ltr" style="text-align:start">${esc(b.t)}</span><span class="cnt"><bdi>${esc(b.m||"")}${b.m?" · ":""}PDF · ${mb(b.z)}</bdi>${isDL(b.p)?' · <span class="off">'+t("offOk")+'</span>':""}</span></a></li>`).join("")}</ul>`
  :`<div class="empty"><b>${t("booksSoon")}</b><p class="mute">${t("booksSoonSub")}</p></div>`)}

/* ---------- agent: online through the agent server when there is one, offline search otherwise ---------- */
const hist=[];let busy=false;
const AGENT=CFG.agent||"";
function netPill(){const el=$("#net");el.textContent=t("offline");el.hidden=navigator.onLine}
function agentStatus(){const el=$("#ag-st"),on=!!AGENT&&navigator.onLine;el.textContent=on?t("agOn"):AGENT?t("agOffNet"):t("agSoon");el.className="pill "+(on?"on":"off")}
addEventListener("online",()=>{netPill();agentStatus()});addEventListener("offline",()=>{netPill();agentStatus()});
const inl=t=>bd(t).replace(/\*\*(.+?)\*\*/g,"<b>$1</b>").replace(/(^|[^*])\*([^*\n]+?)\*(?!\*)/g,"$1<i>$2</i>");
function fmt(t){const lines=String(t).split("\n");let out="",ul=false;
  for(const raw of lines){const ln=raw.replace(/^#{1,4}\s+(.+)$/,"**$1**"),m=ln.match(/^\s*(?:[-•*]|\d+[.)])\s+(.*)/);
    if(m){if(!ul){out+="<ul>";ul=true}out+="<li>"+inl(m[1])+"</li>"}else{if(ul){out+="</ul>";ul=false}if(ln.trim())out+="<p>"+inl(ln)+"</p>"}}
  return out+(ul?"</ul>":"")}
function addMsg(who,html){const d=document.createElement("div");d.className="msg "+who;d.dir="auto";d.innerHTML=html;$("#msgs").appendChild(d);d.scrollIntoView({block:"nearest"});return d}
function offline(b,q){let r=search(q,3);if(!r.length)r=search(q,3,true);b.innerHTML="<p>"+(AGENT?t("agNeedsNet"):t("agNotYet"))+t("agFound")+"</p>"+(r.length?r.map(e=>resHTML(e,q)).join(""):"<p>"+t("agNothing")+"</p>")}
async function ask(q){q=q.trim();if(!q||busy)return;$("#ag-in").value="";$("#sugg").hidden=true;
  addMsg("me",bd(q));const b=addMsg("bot",`<span class="dots" aria-label="${t("typing")}"><i></i><i></i><i></i></span>`);
  if(!AGENT||!navigator.onLine){offline(b,q);return}
  busy=true;$("#ag-send").disabled=true;hist.push({role:"user",content:q});
  const prev=hist.length>1?hist[hist.length-3]:null,qq=q+(toks(q).length<2&&prev?" "+prev.content:"");
  const ctx=search(qq,5).concat(search(qq,3,true)).slice(0,6).map(e=>({cours:e.tt,section:e.ti?"titre":e.h,texte:e.ti?"":e.t.slice(0,1500)}))
    .concat(qSearch(qq,4).map(x=>({cours:CI[x.l]?CI[x.l].t:"",section:"QCM",texte:x.q+" → "+x.o[x.a]+(x.e?" — "+x.e:"")})));
  const ab=new AbortController(),tm=setTimeout(()=>ab.abort(),45000);
  try{const r=await fetch(AGENT,{method:"POST",signal:ab.signal,headers:{"content-type":"application/json"},body:JSON.stringify({year:st.year,lang:st.lang,context:ctx,messages:hist.slice(-12)})});
    if(!r.ok)throw 0;const j=await r.json();const txt=j.text||"";b.innerHTML=fmt(txt);hist.push({role:"assistant",content:txt})}
  catch(err){hist.pop();b.innerHTML="<p>"+t("agFail")+"</p>"}
  clearTimeout(tm);
  busy=false;$("#ag-send").disabled=false}
$("#ag-form").addEventListener("submit",e=>{e.preventDefault();ask($("#ag-in").value)});
$("#sugg").addEventListener("click",e=>{const b=e.target.closest("button");if(b)ask(b.textContent)});
function renderSugg(){if(hist.length)return;$("#sugg").hidden=false;$("#sugg").innerHTML=(T.sugg[st.year]||[]).map(x=>`<button type="button">${bd(x)}</button>`).join("")}

/* ---------- install + updates ---------- */
let installEvt=null;
addEventListener("beforeinstallprompt",e=>{e.preventDefault();installEvt=e;if(curView==="home")installCard()});
const standalone=matchMedia("(display-mode: standalone)").matches||navigator.standalone;
const ios=/iphone|ipad|ipod/i.test(navigator.userAgent);
/* Android: the native part (APK) cannot update itself. When this web version needs a newer APK than the one installed, show how to get it. */
const APK_BUILD=2,APK_URL="https://github.com/fareslairedj2014-ai/kine-bechar/releases/download/apk/kine-bechar.apk";
function apkBuild(){const N=window.KineNative;try{return N?(N.getBuild?N.getBuild():1):0}catch(e){return 0}}
function apkCard(){const el=$("#home-apk");if(!NATIVE||apkBuild()>=APK_BUILD){el.innerHTML="";return}
  el.innerHTML=`<div class="card2 apk"><b>${t("apkTitle")}</b><p class="mute">${t("apkSub")}</p><a class="btn pri" href="${APK_URL}" target="_blank" rel="noopener">${t("apkBtn")}</a></div>`}
function installCard(){apkCard();const el=$("#home-install");if(NATIVE||standalone){el.innerHTML="";return}
  if(installEvt)el.innerHTML=`<div class="card2"><b>${t("install")}</b><div class="mute">${t("installSub")}</div><button class="btn pri" type="button" id="b-inst">${t("installBtn")}</button></div>`;
  else if(ios)el.innerHTML=`<div class="card2"><b>${t("iosAdd")}</b><div class="mute">${t("iosSub")}</div></div>`;else el.innerHTML=""}
document.addEventListener("click",async e=>{const qb=e.target.closest(".qa");if(qb&&!qb.disabled){if(qb.dataset.go){go(qb.dataset.go);return}st.rs={y:st.year,m:"all",l:"all"};run=null;startRun(qb.dataset.qa);return}if(e.target.closest("#b-qcm")){st.rs={y:st.year,m:"all",l:"all"};run=null;startRun("qcm");return}if(e.target.closest("#b-inst")&&installEvt){installEvt.prompt();await installEvt.userChoice.catch(()=>{});installEvt=null;installCard()}});
/* web: service worker keeps the app itself offline and brings new versions */
if(!NATIVE&&"serviceWorker" in navigator&&window.isSecureContext){
  navigator.serviceWorker.register("sw.js").then(reg=>{
    const ask=w=>{$("#upd-t").textContent=t("newVersion");$("#upd-b").hidden=false;$("#upd").hidden=false;$("#upd-b").onclick=()=>w.postMessage("skip")};
    if(reg.waiting&&navigator.serviceWorker.controller)ask(reg.waiting);
    reg.addEventListener("updatefound",()=>{const w=reg.installing;w&&w.addEventListener("statechange",()=>{if(w.state==="installed"&&navigator.serviceWorker.controller)ask(w)})});
    setInterval(()=>reg.update().catch(()=>{}),60*60*1000)}).catch(()=>{});
  let reloading=false;navigator.serviceWorker.addEventListener("controllerchange",()=>{if(!reloading){reloading=true;location.reload()}})}
/* Android app: live update of the app files from the site, applied the next time the app opens */
if(UPD){const U=UPD;
  const ready=id=>{$("#upd-t").textContent=t("updReady");$("#upd-b").textContent=t("update");$("#upd-b").hidden=false;$("#upd").hidden=false;$("#upd-b").onclick=()=>{U.set({id}).catch(()=>{})}};
  (async()=>{try{const r=await fetchT(new URL("app/update.json",BASE).href+"?t="+Date.now(),8000);if(!r.ok)return;const j=await r.json();
    if(!j.version||j.version===APP_VERSION)return;
    let b=null;try{const l=await U.list();b=(l.bundles||[]).find(x=>x.version===j.version&&x.status!=="error")||null}catch(e){}
    if(!b)b=await U.download({url:new URL(j.url,BASE).href,version:j.version,checksum:j.checksum||""});
    await U.next({id:b.id});ready(b.id)}catch(e){}})()}

$("#app-ver").textContent="Kiné Béchar · v"+APP_VERSION;
applyTheme();netPill();
/* launch: let the logo finish its entrance, then the splash lifts away while the first screen rises in */
setTimeout(()=>{const sp=$("#splash");route();sp.classList.add("out");setTimeout(()=>{sp.hidden=true},520)},Math.max(0,3000-performance.now()));
if(st.year)loadBank(st.year).then(()=>{if(curView!=="rev"&&curView!=="annee"&&curView!=="set")rerender()});
})();
