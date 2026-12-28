/* SNOUT: runs entirely in the browser. No server, no tracking, no build step. */
'use strict';
/* ---------- Setup ---------- */
const $app=document.getElementById('app'),$layer=document.getElementById('layer');
const KEY='snout.items',PKEY='snout.period',OKEY='snout.cats',BKEY='snout.backup';
/* How often a payment repeats: d = every n days, m = every n months, y = times a year */
const FREQ={w1:{n:'Weekly',d:7,y:52},w2:{n:'2 weekly',d:14,y:26},w4:{n:'4 weekly',d:28,y:13},m1:{n:'Monthly',m:1,y:12},m2:{n:'2 monthly',m:2,y:6},m3:{n:'3 monthly',m:3,y:4},m6:{n:'6 monthly',m:6,y:2},y1:{n:'Yearly',m:12,y:1}};
/* Views the summary can switch between */
const PER={w:{n:'Weekly',y:52,each:'week',next:'7 days',d:7},f:{n:'2 weekly',y:26,each:'2 weeks',next:'14 days',d:14},m:{n:'Monthly',y:12,each:'month',next:'month',m:1},y:{n:'Yearly',y:1,each:'year',next:'12 months',m:12}};
const ICON={feed:'<path d="M4 10l8-6 8 6zM6 10v8M10 10v8M14 10v8M18 10v8M4 20h16"/>',gear:'<path d="M10.3 5.2L10.5 2.5L13.5 2.5L13.7 5.2L15.6 6.0L17.6 4.2L19.8 6.4L18.0 8.4L18.8 10.3L21.5 10.5L21.5 13.5L18.8 13.7L18.0 15.6L19.8 17.6L17.6 19.8L15.6 18.0L13.7 18.8L13.5 21.5L10.5 21.5L10.3 18.8L8.4 18.0L6.4 19.8L4.2 17.6L6.0 15.6L5.2 13.7L2.5 13.5L2.5 10.5L5.2 10.3L6.0 8.4L4.2 6.4L6.4 4.2L8.4 6.0z"/><circle cx="12" cy="12" r="2.800"/>',bin:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',cal:'<path d="M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 10h18M8 3v4M16 3v4"/>',star:'<path d="M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900-5.200-2.800-5.200 2.800 1-5.900-4.300-4.100 5.900-.8z"/>',back:'<path d="M15 5l-7 7 7 7"/>',list:'<circle cx="9" cy="12" r="6"/><path d="M9 9.500v5M18 8l4 4-4 4M17 12h5"/>',fwd:'<path d="M9 5l7 7-7 7"/>',sort:'<path d="M4 7h11M4 12h8M4 17h5M18 6v12M15 15l3 3 3-3"/>',pie:'<circle cx="12" cy="12" r="9"/><path d="M12 3v9l7 5.500"/>',safe:'<path d="M12 3v11M8 10l4 4 4-4M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',pdf:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M12 11v6M9.500 14.500L12 17l2.500-2.500"/>',card:'<path d="M4 12.500C4 9 7.500 7 11.500 7c1.500 0 2.800.2 4 .7L18.500 5.500V9.500c.8.7 1.300 1.400 1.600 2.200H22v4h-2.200c-.5.9-1.200 1.600-2.100 2.100V20.500h-3v-1.700c-1.900.3-3.800.3-5.700 0v1.700H6v-3c-1.300-1.200-2-2.900-2-5zM9.500 10.300q2-.6 4 0M16.500 12h.01M4 12.500C2.500 12.500 2 11.500 2 10.500"/>'};
const icon=k=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=new Intl.NumberFormat('en-NZ',{style:'currency',currency:'NZD',currencyDisplay:'narrowSymbol'});
const money=n=>nf.format(Math.round((+n||0)*100)/100);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const plural=(n,w)=>`${n} ${w}${n===1?'':'s'}`;

/* ---------- Dates: whole days counted in UTC so clock changes never shift one ---------- */
const DAY=864e5;
const today=()=>{const d=new Date();return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate());};
const iso=t=>new Date(t).toISOString().slice(0,10);
const parse=s=>/^\d{4}-\d\d-\d\d$/.test(s||'')?Date.parse(s+'T00:00:00Z'):NaN;
const addMonths=(t,n)=>{const d=new Date(t),y=d.getUTCFullYear(),m=d.getUTCMonth()+n,last=new Date(Date.UTC(y,m+1,0)).getUTCDate();return Date.UTC(y,m,Math.min(d.getUTCDate(),last));};
const fmtD=(t,o)=>new Date(t).toLocaleDateString('en-NZ',{timeZone:'UTC',...o});
/* Every date payment p falls on in [from, to) */
function dates(p,from,to){
 const a=parse(p.date),f=FREQ[p.freq];if(isNaN(a)||!f)return [];
 const out=[];let k;
 if(f.d)k=Math.max(0,Math.ceil((from-a)/DAY/f.d));
 else{const A=new Date(a),B=new Date(from);k=Math.max(0,Math.floor(((B.getUTCFullYear()-A.getUTCFullYear())*12+B.getUTCMonth()-A.getUTCMonth())/f.m)-1);}
 for(;;k++){const t=f.d?a+k*f.d*DAY:addMonths(a,k*f.m);if(t>=to)break;if(t>=from)out.push(t);}
 return out;
}
const nextDate=p=>{const n=today(),a=parse(p.date);return dates(p,n,Math.max(n,isNaN(a)?0:a)+370*DAY)[0];};
const windowEnd=k=>{const p=PER[k],n=today();return p.d?n+p.d*DAY:addMonths(n,p.m);};

/* ---------- Storage: this device only, nothing is ever sent anywhere ---------- */
const store={mode:'loading',items:{},rev:0,
 load(){try{const v=JSON.parse(localStorage.getItem(KEY)||'{}');this.items=v&&typeof v==='object'?v:{};}catch(e){this.items={};}this.rev++;},
 init(){this.load();this.mode='local';render();if(Object.keys(this.items).length)this.keepSafe();},
 keepSafe(){navigator.storage?.persist?.().catch(()=>{});},   /* ask the browser not to clear it when space is short */
 async put(o){const old=this.items[o.id];this.items[o.id]=o;this.rev++;if(this.local()){if(!old)this.keepSafe();return true;}if(old)this.items[o.id]=old;else delete this.items[o.id];return false;},
 async del(id){delete this.items[id];this.rev++;return this.local();},
 local(){try{localStorage.setItem(KEY,JSON.stringify(this.items));return true;}catch(e){return false;}},
 pays(){return Object.values(this.items).filter(x=>x.kind==='pay');},
 accts(){return Object.values(this.items).filter(x=>x.kind==='acct').sort((a,b)=>String(a.name).localeCompare(String(b.name)));}
};

/* ---------- State ---------- */
const S={view:'home',stack:[],per:'w',filter:'all',sort:'due',draft:null,err:'',confirm:false,busy:false,hp:0,pieOpen:false,sp:{ym:'',n:1,by:'cat'},tf:null,tx:null,pos:{},un:null,up:{p:'all',ym:'',from:'',to:''},sheet:null,ncv:''};
try{const p=localStorage.getItem(PKEY);if(PER[p])S.per=p;S.pieOpen=localStorage.getItem(OKEY)==='1';}catch(e){}
const live=()=>store.pays().filter(p=>!p.paused);
const acct=id=>{const a=store.items[id];return a&&a.kind==='acct'?a:null;};
const color=a=>a?`var(--c${(+a.color||0)%6})`:'var(--c5)';
/* How it's paid, left out when it only repeats that the account is a credit card */
const howName=p=>p.how==='cc'&&isCard(acct(p.acct))?'':HOW[p.how]||'';
const acctName=p=>acct(p.acct)?.name||'No account';
const yearly=p=>(+p.amount||0)*(FREQ[p.freq]?.y||0);
const per=(p,k=S.per)=>yearly(p)/PER[k].y;
const total=(L,k)=>L.reduce((s,p)=>s+per(p,k),0);
function go(v){S.pos[S.view]=scrollY;S.stack.push(S.view);S.view=v;S.err='';S.confirm=false;S.ncv='';render();scrollTo(0,0);}
function back(){S.restore=null;if(S.view==='import')S.imp=null;S.view=S.stack.pop()||'home';S.draft=null;S.err='';S.confirm=false;S.ncv='';render();scrollTo(0,S.pos[S.view]||0);}
let toastT;function toast(m,undo){$layer.textContent='';const t=document.createElement('div');t.className='toast';t.textContent=m;if(undo){S.undo=undo;const b=document.createElement('button');b.textContent='Undo';b.dataset.act='undo';t.append(b);}$layer.append(t);clearTimeout(toastT);toastT=setTimeout(()=>t.remove(),undo?7000:2600);}

/* ---------- Pieces ---------- */
const bar=t=>`<div class="bar"><button class="back" id="back" data-act="back" aria-label="Back">${icon('back')}</button><h1>${esc(t)}</h1></div>`;
const seg=(act,L,on)=>`<div class="seg" role="group">${L.map(([k,n])=>`<button id="${act}-${k}" data-act="${act}" data-k="${k}" aria-pressed="${k===on}">${n}</button>`).join('')}</div>`;
const perSeg=()=>seg('per',Object.entries(PER).map(([k,p])=>[k,p.n]),S.per);
const dock=(t,act)=>`<div class="dock"><button class="btn pri" id="dock" data-act="${act}" ${S.busy?'disabled':''}>${S.busy?'Saving…':t}</button></div>`;
const dotc=c=>`<i class="dot" style="background:${c}"></i>`;
const dot=a=>`<i class="dot" style="background:${color(a)}"></i>`;

const payCat=p=>{const c=p.cat||(cfg().rules||[]).find(r=>r.k===(p.key||payee(p.name)))?.c;return catName(c)&&c!=='x'?c:'';};
/* Regular payments split by account, method or category */
const PBY={acct:p=>acct(p.acct)?[p.acct,acct(p.acct).name,color(acct(p.acct))]:['none','No account','var(--c5)'],how:p=>['how:'+(p.how||''),HOW[p.how]||'Not set','var(--c0)'],cat:p=>['cat:'+payCat(p),catName(payCat(p))||'No category','var(--c0)']};
/* ---------- How things are paid, and what they are for ---------- */
const HOW={cc:'Credit card',dc:'Debit card',dd:'Direct debit',ap:'Automatic payment',bp:'Bank transfer',ca:'Cash'};
const CATS=[['hou','Housing'],['pow','Power & water'],['tel','Phone & internet'],['ins','Insurance'],['loa','Loans & fees'],['gro','Groceries'],['eat','Eating out'],['car','Fuel & transport'],['sho','Shopping'],['sub','Subscriptions'],['fun','Fun & hobbies'],['hea','Health'],['kid','Kids & school'],['pet','Pets'],['tra','Travel'],['gif','Gifts & giving'],['sav','Savings & investing'],['cas','Cash'],['oth','Other']];
/* First guess from the payee's name. Anything you change yourself always wins over this. */
const GUESS=[
 ['ins',/insur|southern cross|\bami\b|\btower\b|\baia\b|partners life|\bnib\b/],
 ['pow',/mercury|genesis|contact energy|meridian|electric kiwi|powershop|flick electric|frank energy|watercare|nova energy|trustpower|pulse energy|octopus energy|\bpower\b|\belectricity\b/],
 ['tel',/\bspark\b|vodafone|\bone nz\b|2 ?degrees|skinny|slingshot|orcon|bigpipe|starlink|\bbroadband\b|\binternet bill\b/],
 ['sub',/netflix|spotify|disney|\bneon\b|sky tv|sky network|youtube|apple[ .]com|icloud|google|amazon prime|audible|openai|claude\.ai|anthropic|microsoft|xbox|playstation|adobe|patreon/],
 ['gro',/countdown|woolworths|new world|pak ?'?n'? ?save|four square|fresh ?choice|super ?value|costco|\bfarro\b|moore wilson|hello ?fresh|my food bag/],
 ['eat',/mcdonald|\bkfc\b|burger|pizza|domino|\bsubway\b|\bcafe\b|coffee|restaurant|bakery|sushi|uber ?\*? ?eats|delivereasy|doordash|\bbar\b|takeaway|kebab|nando|starbucks|\bthai\b|bistro/],
 ['car',/\bbp\b|\bz energy\b|^z [a-z]|\bmobil\b|caltex|\bgull\b|waitomo|\bnpd\b|at hop|snapper|\buber\b|parking|\bvtnz\b|\bvinz\b|waka kotahi|\bnzta\b|repco|supercheap|\btaxi/],
 ['hea',/pharmacy|chemist|dental|dentist|doctor|medical|physio|specsavers|hospital|optometr/],
 ['hou',/\brent\b|mortgage|home loan|property manage|barfoot|harcourts|ray white|quinovic|council|\brates\b|body corp/],
 ['loa',/\bloan\b|finance|afterpay|laybuy|\bgem visa\b|\binterest\b|\bfee\b/],
 ['sho',/kmart|warehouse|farmers|briscoes|mitre 10|bunnings|noel leeming|jb hi|pb ?tech|harvey norman|trade ?me|temu|aliexpress|amazon|cotton on|rebel sport|mighty ape|ikea/],
 ['fun',/\bgym\b|fitness|les mills|cinema|hoyts|ticketek|ticketmaster|steam ?(games|purchase|powered)|\blotto\b|jagex/],
 ['tra',/air new zealand|\bair nz\b|jetstar|airbnb|booking\.com|\bhotel\b|\bmotel\b|qantas|expedia/],
 ['kid',/\bschool\b|childcare|daycare|kindergarten|playcentre/],['pet',/\bvets?\b|veterinary|animates|petstock/],
 ['gif',/donat|red cross|givealittle/],['sav',/sharesies|kiwisaver|simplicity|\bhatch\b/],['cas',/\batm\b|cash withdrawal|cash out/]];
const guessCat=n=>{const s=String(n).toLowerCase();return GUESS.find(([,r])=>r.test(s))?.[0]||'';};
const cfg=()=>store.items.cfg||{};
const allCats=()=>[...CATS,...(cfg().cats||[]).map(c=>[c.k,c.n])];
const catName=k=>k==='ig'?'Ignored':k==='x'?'Transfer':k==='in'?'Money in':allCats().find(c=>c[0]===k)?.[1]||'';
const saveCfg=p=>store.put({...cfg(),...p,id:'cfg',kind:'cfg'});
const setRule=(k,p)=>{const L=(cfg().rules||[]).filter(r=>r.k!==k),o=(cfg().rules||[]).find(r=>r.k===k);return saveCfg({rules:[...L,{...o,...p,k}]});};
/* A payee that is really one of your own accounts: k payee, f from account, a amount (0 = any), to the other account */
const links=()=>cfg().links||[];
/* in: the payee is where money comes from, so 'to' is the account it left */
const sameLink=(a,b)=>a.k===b.k&&a.f===b.f&&a.a===b.a&&!a.in===!b.in;
const saveLinks=(add,drop=()=>false)=>saveCfg({links:[...links().filter(l=>!drop(l)&&!add.some(n=>sameLink(n,l))),...add]});
/* One category for several payees at once; hands back what puts it right again */
async function sortKeys(keys,c){
 const all=cfg().rules||[],K=new Set(keys),old=all.filter(q=>K.has(q.k)),was=new Map(old.map(q=>[q.k,q]));
 if(!await saveCfg({rules:[...all.filter(q=>!K.has(q.k)),...keys.map(k=>({...was.get(k),k,c}))]}))return null;
 return {keys,old};
}
/* Payees still unsorted that start with the same word as one just sorted, like another branch */
const COMMON=/^(raw|new|the|and|paypal|sumup|stripe|square|transfer|tfr|online|internet|mobile|auckland|wellington|christchurch|hamilton|north|south|east|west|city|first)$/;
const lead=k=>{const w=k.split(' ')[0];return w.length>2&&!COMMON.test(w)?w:'';};
const alike=keys=>{const W=new Set(keys.map(lead).filter(Boolean));return loose(S.un?.items||[]).filter(g=>!keys.includes(g.k)&&W.has(lead(g.k)));};
/* Favourites first, then most used or A to Z */
const favs=()=>new Set(cfg().fav||[]);
const catUse=()=>{const n={};book().forEach(t=>{if(t.a>0&&t.on&&t.cat)n[t.cat]=(n[t.cat]||0)+1;});return n;};
const catList=()=>{const n=catUse(),f=favs(),az=cfg().csort==='az';return allCats().map(([k,name])=>({k,name,n:n[k]||0,fav:f.has(k)})).sort((a,b)=>b.fav-a.fav||(az?0:b.n-a.n)||a.name.localeCompare(b.name));};
const star=c=>`<button type="button" class="star" id="star-${esc(c.k)}" data-act="star" data-k="${esc(c.k)}" aria-pressed="${c.fav}" aria-label="Favourite ${esc(c.name)}">${icon('star')}</button>`;
const catSort=()=>seg('csort',[['n','Most used'],['az','A to Z']],cfg().csort==='az'?'az':'n');
const catBtn=(act,k,v,none='Category')=>`<button type="button" class="t-in catb" id="cb-${esc(String(k).replace(/ /g,'-'))}" data-act="${act}" data-k="${esc(k)}"><span>${esc(catName(v)||none)}</span>${icon('fwd')}</button>`;
const isCard=a=>!!a&&(a.card??/credit|visa|master ?card|amex/i.test(a.name));
/* The part of a payee's name that stays the same from one transaction to the next */
const payee=n=>{const raw=String(n).toLowerCase();
 const k=raw.replace(/\bw\/d\b/g,' ').replace(/\d{1,2} ?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*/g,' ').replace(/[^a-z]+/g,' ').replace(/new zealand/g,' ').replace(/\b(visa|mastercard|eftpos|pos|purchase|card|debit|credit|direct|automatic|payment|bill|ending|account|to|from|the|ltd|limited|nz|nzl)\b/g,' ').trim().split(/ +/).slice(0,3).join(' ');
 return k||'raw '+raw.replace(/[^a-z0-9]+/g,' ').trim();};
const OWN=/credit ?card (re)?pay|card repayment|payment.*\b(visa|mastercard|credit card)\b|\btfr out\b|transfer to (my |own )?(savings|account)|between (my|own) accounts/i;

/* ---------- Every transaction, with its category, regular payment and method worked out ---------- */
let bookRev=-1,bookL=[];
function book(){
 if(bookRev===store.rev)return bookL;
 const rules=new Map((cfg().rules||[]).map(r=>[r.k,r])),pays=store.pays().map(p=>({p,k:p.key||payee(p.name),s:norm(p.name)})),ok=new Set(allCats().map(c=>c[0]).concat('x','in'));
 const L=[];
 for(const doc of Object.values(store.items))if(doc.kind==='tx')for(const t of doc.tx||[]){const key=payee(t.n);L.push({...t,acct:doc.acct,doc:doc.id,key,day:parse(t.d),rule:rules.get(key)});}
 const pick=(...c)=>c.find(k=>k&&ok.has(k))||'',K=links();
 for(const t of L){
  if(t.a<0&&!t.r&&(!t.c||t.c==='x'))t.link=t.to||K.find(l=>l.in&&l.k===t.key&&l.f===t.acct)?.to||'';
  if(t.a<=0)continue;
  t.reg=t.one||t.s?null:pays.find(({p,k,s})=>(!p.fix||Math.abs(p.amount-t.a)<.01)&&(p.key?k===t.key:s.length>2&&!k.startsWith('raw ')&&((' '+t.key+' ').includes(' '+k+' ')||norm(t.key).startsWith(s))))?.p||null;
  if(!t.c||t.c==='x'){const M=K.filter(l=>!l.in&&l.k===t.key&&l.f===t.acct&&(!l.a||Math.abs(l.a-t.a)<.01));t.link=t.to||(M.find(l=>l.a)||M[0])?.to||'';if(t.link)t.reg=null;}
 }
 /* Money that leaves one of your accounts and lands in another is a move, not spending. Linked accounts get first pick of the matches. */
 const ins=new Map(),range={};
 L.forEach(t=>{const g=range[t.acct]??=[t.day,t.day];g[0]=Math.min(g[0],t.day);g[1]=Math.max(g[1],t.day);if(t.a<0&&t.s!=='ig'){const c=Math.round(-t.a*100);ins.has(c)?ins.get(c).push(t):ins.set(c,[t]);}});
 const match=(t,fit)=>{let b=null,far=4*DAY;for(const i of ins.get(Math.round(t.a*100))||[]){const g=Math.abs(i.day-t.day);if(!i.pair&&i.acct!==t.acct&&g<=far&&fit(i)&&(!b||g<far)){b=i;far=g;}}if(b){b.pair=t.pair=true;t.other=b.acct;b.other=t.acct;}};
 const free=t=>t.a>0&&t.s!=='ig'&&!t.pair&&(!t.c||t.c==='x')&&(t.link||((!t.rule?.c||t.rule.c==='x')&&!t.reg?.ok&&!EVERYDAY.includes(guessCat(t.n))));
 L.forEach(t=>{if(t.a>0&&t.link&&t.s!=='ig')match(t,i=>i.acct===t.link&&(!i.link||i.link===t.acct));});
 /* Money in that you've said came from another account: find the payment that left it */
 L.forEach(t=>{if(t.a>0&&!t.pair&&t.s!=='ig'&&(!t.c||t.c==='x'))match(t,i=>i.link===t.acct&&(!t.link||t.link===i.acct));});
 L.forEach(t=>{if(free(t))match(t,i=>!i.r&&(!i.link||i.link===t.acct));});
 /* The other side of a linked transfer: the same sender into the same account is the same transfer */
 const from=new Map();L.forEach(t=>{if(t.a<0&&t.pair){const k=t.acct+'|'+t.key,g=from.get(k)||{o:new Set(),n:0,sure:false};g.o.add(t.other);g.n++;if(t.link||K.some(l=>!l.in&&l.f===t.other&&l.to===t.acct))g.sure=true;from.set(k,g);}});
 L.forEach(t=>{if(t.a>=0||t.pair||t.link||t.r||t.c||t.rule?.i)return;const g=from.get(t.acct+'|'+t.key);if(!g||g.o.size>1)return;const o=[...g.o][0],[a,b]=range[o];if(g.sure||(g.n>1&&(t.day<a-4*DAY||t.day>b+4*DAY)))t.link=o;});
 /* Matched twice or more: the same payee outside the dates imported for the other account is the same transfer */
 const seen=new Map();L.forEach(t=>{if(t.a>0&&t.pair){const k=t.acct+'|'+t.key,g=seen.get(k)||[];g.push(t.other);seen.set(k,g);}});
 L.forEach(t=>{if(!free(t)||t.link)return;const g=seen.get(t.acct+'|'+t.key);if(!g||g.length<2||g.some(o=>o!==g[0]))return;const [a,b]=range[g[0]];if(t.day<a-4*DAY||t.day>b+4*DAY)t.link=g[0];});
 const own=new Set(store.accts().map(a=>norm(a.name)));
 for(const t of L){
  if(!t.other)t.other=t.link||'';
  t.cat=t.a>0?pick(t.c,(t.link||t.pair)&&'x',t.rule?.c,OWN.test(`${t.y||''} ${t.n}`)&&'x',t.reg?.cat,guessCat(t.n)):pick(t.c,t.r&&!t.pair?pick(t.rule?.c,guessCat(t.n)):pick(t.rule?.i,(t.pair||t.link||isCard(acct(t.acct))||own.has(norm(t.n))||OWN.test(`${t.y||''} ${t.n}`))&&'x','in'));
  t.how=t.o||t.rule?.h||t.h||'';t.base=t.cat;if(t.s==='ig'){t.cat='ig';t.reg=null;}t.on=!['x','in','ig'].includes(t.cat);
 }
 bookRev=store.rev;bookL=L.sort((a,b)=>b.day-a.day);
 /* Anything still on the Unsorted screen stays out of the totals until it's dealt with */
 const ask=new Map();toAsk().forEach(x=>{const k=x.acct+'|'+x.key;ask.set(k,[...(ask.get(k)||[]),x.fix?+x.orig:0]);});
 bookL.forEach(t=>{t.wait=t.on&&(!t.cat||(!t.reg&&!t.one&&!t.s&&!t.c&&!t.rule?.c&&!!ask.get(t.acct+'|'+t.key)?.some(a=>!a||Math.abs(a-t.a)<.01)));t.ct=t.on&&!t.wait;});
 return bookL;
}
const moveName=t=>acct(t.other)?`Transfer ${t.a>0?'to':'from'} ${acct(t.other).name}`:'Transfer';
const matched=()=>book().filter(t=>t.a>0&&t.pair).length;
const sumA=L=>L.reduce((s,t)=>s+t.a,0);

/* ---------- CSV: read entirely on this device ---------- */
function csvRows(t){
 t=t.replace(/^\uFEFF/,'');const top=t.split(/\r?\n/).slice(0,20).join('\n'),D=[',',';','\t'].sort((a,b)=>top.split(b).length-top.split(a).length)[0];
 const out=[];let row=[],c='',q=false;
 for(let i=0;i<t.length;i++){const ch=t[i];
  if(q){if(ch==='"'){if(t[i+1]==='"'){c+='"';i++;}else q=false;}else c+=ch;}
  else if(ch==='"'&&!c.trim()){q=true;c='';}else if(ch===D){row.push(c.trim());c='';}
  else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&t[i+1]==='\n')i++;row.push(c.trim());out.push(row);row=[];c='';}
  else c+=ch;}
 if(c||row.length){row.push(c.trim());out.push(row);}
 return out.filter(r=>r.some(x=>x));
}
const numOf=s=>{const v=String(s??'').trim();if(!/\d/.test(v)||!/^[-+($\s]*[\d,]*\.?\d+\)?\s*(-|cr|dr)?$/i.test(v))return NaN;const n=+v.replace(/[^\d.]/g,'');return /^\s*[-(]|^\$?-|-$|dr$/i.test(v)?-n:n;};
const MON='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
function dateOf(s,mdy){
 const v=String(s??'').trim();let m,y,mo,d;
 if(m=/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/.exec(v)||/^(20\d\d)(\d\d)(\d\d)$/.exec(v))[,y,mo,d]=m;
 else if(m=/^(\d{1,2})[-\/. ](\d{1,2})[-\/. ](\d{4}|\d{2})\b/.exec(v)){[,d,mo,y]=m;if(mdy)[d,mo]=[mo,d];}
 else if(m=/^(\d{1,2})[-\/ ]?([a-z]{3})[a-z]*[-\/ ,]*(\d{4}|\d{2})\b/i.exec(v)){d=m[1];mo=MON.indexOf(m[2].toLowerCase())+1;y=m[3];}
 else return '';
 y=+y<100?2000+ +y:+y;const t=Date.UTC(y,mo-1,d),D=new Date(t);
 return D.getUTCMonth()===mo-1&&D.getUTCDate()===+d&&y>1999&&y<2100?iso(t):'';
}
/* Work out which column is which, from the headings or, without any, from the values */
function csvSetup(rows){
 let h=rows.slice(0,20).findIndex(r=>r.some(c=>/date/i.test(c))&&r.some(c=>/amount|debit|credit|withdraw|deposit|value/i.test(c))&&!r.some(c=>dateOf(c)));
 const head=h>=0?rows[h]:null,W=Math.max(...rows.map(r=>r.length)),body=head?rows.slice(h+1):rows,find=(...R)=>{for(const r of R){const i=head.findIndex(c=>r.test(c));if(i>=0)return i;}return -1;};
 const map={date:-1,name:-1,amt:-1,out:-1,inn:-1,type:-1};
 if(head){
  map.date=find(/transaction ?date|date of trans/i,/^date$/i,/date/i);
  map.amt=find(/^(transaction |nzd )?amount( \(?nzd\)?)?$/i,/^value$/i,/^amount(?!.*(credit|debit|foreign))/i);
  map.out=find(/debit|withdraw|money out|paid out/i);map.inn=find(/credit(?! ?(plan|card|limit))|deposit|money in|paid in/i);
  if(map.amt<0&&map.out<0&&map.inn<0)map.amt=find(/amount/i);
  if(map.amt>=0)map.out=map.inn=-1;
  map.type=find(/^(tran(saction|s)? ?type|type|trade type|source code.*)$/i);
  map.name=find(/^payee$|merchant/i,/^(other party|op name)( name)?$/i,/details|description|narrative/i,/memo|particulars|reference/i);
 }else{
  const S=body.slice(0,60),share=f=>Array.from({length:W},(_,i)=>S.filter(r=>f(r[i])).length/S.length);
  const ds=share(c=>dateOf(c)),ns=share(c=>!isNaN(numOf(c))&&/\./.test(c||''));
  map.date=ds.findIndex(v=>v>.6);map.amt=ns.findIndex((v,i)=>v>.6&&i!==map.date);
  let best=0;for(let i=0;i<W;i++){if(i===map.date||i===map.amt||ns[i]>.6)continue;const n=S.reduce((s,r)=>s+(r[i]||'').replace(/[^a-z]/gi,'').length,0);if(n>best){best=n;map.name=i;}}
 }
 return {head,body,W,map,card:/card number|credit card/i.test(rows.slice(0,Math.max(0,h)).flat().join(' '))||/\bcard\b|credit plan/i.test((head||[]).join())};
}
const HOWS=[['dd',/direct debit|\bd\/d\b/i],['ap',/automatic payment|\ba\/p\b|standing order/i],['ca',/\batm\b|cash withdrawal/i],['dc',/eft-?pos|\bpos\b|purchase|debit card|paywave|contactless/i],['bp',/bill pay|payment|transfer|internet|online|\btfr\b/i]];
const CODE={DD:'dd',AP:'ap',ATM:'ca',POS:'dc',EFTPOS:'dc',BP:'bp',FT:'bp',TFR:'bp'};
const howOf=(y,n,card)=>card?'cc':CODE[y.toUpperCase()]||HOWS.find(([,r])=>r.test(y))?.[0]||(/\bDD$|^DD\b/.test(n)?'dd':/\bAP$|^AP\b/.test(n)?'ap':'')||HOWS.slice(0,4).find(([,r])=>r.test(n))?.[0]||'';
/* Rows as transactions: money out is positive, money in is negative */
function csvRead(f,card,flip){
 const {body,map,head}=f,out=[];let bad=0;
 const D=body.map(r=>/^(\d{1,2})[-\/.](\d{1,2})[-\/.]\d/.exec(r[map.date]||'')).filter(Boolean),mdy=D.some(m=>+m[2]>12)&&!D.some(m=>+m[1]>12);
 const ty=map.type>=0?body.map(r=>r[map.type]||''):[],dc=ty.length&&ty.filter(v=>/^(d|c|dr|cr|debit|credit)$/i.test(v)).length>=ty.length*.95;
 const PAID=/payment|thank you|autopay|\bpmt\b/i,vals=map.amt>=0?body.map(r=>{const v=numOf(r[map.amt])||0;return PAID.test(r.join(' '))?-v:v;}).filter(n=>n):[],posOut=!dc&&card&&vals.filter(n=>n>0).length>vals.length/2;
 const texts=head?head.map((c,i)=>[c,i]).filter(([c,i])=>/code|reference|ref$|particulars|details|description|memo|party|payee|narrative/i.test(c)&&!/acc(oun)?t|transaction code/i.test(c)&&i!==map.name&&i!==map.type).sort((a,b)=>/^code$/i.test(b[0])-/^code$/i.test(a[0])).map(x=>x[1]):[];
 const real=s=>/[a-z]{3}|^[a-z]{2}\b/i.test(s||'')&&(s.match(/[\d*x]/gi)||[]).length<8;
 body.forEach((r,i)=>{
  const d=dateOf(r[map.date],mdy);let a;
  if(map.amt>=0){a=numOf(r[map.amt]);a=dc?(/^d/i.test(ty[i])?Math.abs(a):-Math.abs(a)):posOut?a:-a;}
  else a=Math.abs(numOf(r[map.out])||0)-Math.abs(numOf(r[map.inn])||0);
  if(!d||isNaN(a)){if(d||(map.amt>=0&&!isNaN(a)))bad++;return;}if(!a)return;if(flip)a=-a;a=Math.round(a*100)/100;
  const y=dc?'':(ty[i]||'').slice(0,30);let n=r[map.name]||'';if(!real(n))n=texts.map(k=>r[k]).find(real)||n||y||'Unknown';
  n=mask(n).replace(/\s+/g,' ').trim().slice(0,60);
  const t={d,a,n,h:howOf(y,n,card)||(texts.length?howOf('',texts.map(k=>r[k]||'').join(' '),card):'')};if(y)t.y=y;
  if(a<0&&(/refund|revers/i.test(y+n)||(card&&!/payment|thank you|transfer|direct debit|autopay|\bpmt\b/i.test(y+' '+n))))t.r=1;
  out.push(t);
 });
 return {tx:out,bad};
}
/* Same day, amount and payee already saved for this account means it was imported before */
function fresh(L,acctId){
 const sig=t=>`${t.d}|${t.a}|${t.n}`,n=new Map();
 for(const d of Object.values(store.items))if(d.kind==='tx'&&d.acct===acctId)for(const t of d.tx)n.set(sig(t),(n.get(sig(t))||0)+1);
 return L.filter(t=>{const k=sig(t),c=n.get(k)||0;if(c){n.set(k,c-1);return false;}return true;});
}
/* The end of the account or card number in a file, so SNOUT knows the account next time */
function refOf(f,rows){
 const i=f.head?f.head.findIndex(c=>/^(this party account|account number|card)$/i.test(c)):-1,top=f.head?rows.slice(0,rows.indexOf(f.head)).flat():rows.slice(0,2).map(r=>r[0]);
 const t=[i>=0?f.body.find(r=>r[i])?.[i]:'',...top,f.name].join(' ; ');
 const m=/(?<!\d)\d{2}-\d{4}-\d{7}-\d{2,3}(?!\d)/.exec(t)||/(?<!\d)\d{7}-\d{2,3}(?!\d)/.exec(t)||/(?:[\dx*]{4}[- ]?){3}\d{4}(?!\d)/i.exec(t);
 return m?m[0].replace(/\D/g,'').slice(-5):'';
}
/* The useful words in a file's name, for suggesting which account it is */
const fileName=n=>String(n).replace(/\.[a-z]{2,4}$/i,'').replace(/[_\-.]+/g,' ').replace(/\([^)]*\)|\S*\d\S*/g,' ').replace(/\b(transactions?|export(ed)?|download(ed)?|statements?|history|csv|copy|from|to|jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)\b/gi,' ').replace(/\s+/g,' ').trim().slice(0,40);
const byName=n=>{const f=norm(fileName(n));if(f.length<4)return '';const M=store.accts().filter(a=>{const k=norm(a.name);return k===f||(k.length>3&&(k.includes(f)||f.includes(k)));}),x=M.find(a=>norm(a.name)===f);return x?x.id:M.length===1?M[0].id:'';};
async function openCsv(files){
 const q=[],A=store.accts();
 try{for(const f of files){const rows=csvRows(await f.text()),x={name:f.name,...csvSetup(rows)};x.ref=refOf(x,rows);q.push(x);}}catch(e){S.imp={stage:'pick',err:"That file couldn't be opened."};return render();}
 if(q.some(f=>!f.body.length)){S.imp={stage:'pick',err:'One of those files has no transactions in it.'};return render();}
 q.forEach(f=>Object.assign(f,csvFor(f),{acct:A.find(a=>f.ref&&a.refs?.includes(f.ref))?.id||byName(f.name)||(!A.length?'new':q.length===1&&A.length===1&&!(f.ref&&A[0].refs?.length)?A[0].id:'')}));
 S.imp={stage:'csv',q};S.err='';render();scrollTo(0,0);
}
const csvFor=f=>({newAcct:fileName(f.name).length>2?fileName(f.name):'',card:f.card||/visa|master|credit/i.test(f.name),flip:false,open:false});
const csvCard=f=>{const a=acct(f.acct);return a?a.card??(f.card||isCard(a)):f.card;};
/* How far back to import: remembered for next time */
const CUT={all:'Everything',3:'3 months',12:'1 year',d:'Date'};
const cutBy=()=>CUT[cfg().cut?.p]?cfg().cut.p:'all';
const cutFrom=()=>{const p=cutBy();return p==='all'?'':p==='d'?(isNaN(parse(cfg().cut.d))?'':cfg().cut.d):iso(addMonths(today(),-p));};
const csvTx=f=>{const r=f.map.date>=0&&(f.map.amt>=0||f.map.out>=0)?csvRead(f,csvCard(f),f.flip):{tx:[],bad:0},c=cutFrom(),tx=c?r.tx.filter(t=>t.d>=c):r.tx;return {...r,tx,all:r.tx.length,cut:r.tx.length-tx.length};};
function cutBar(){
 const p=cutBy(),c=cutFrom();
 return `<div class="f"><span class="lbl">How far back?</span>${seg('cut',['all','3','12','d'].map(k=>[k,CUT[k]]),p)}${p==='d'?`<input class="t-in" type="date" id="cutd" aria-label="Import from" max="${iso(today())}" value="${esc(cfg().cut?.d||'')}">`:''}<p class="hint">${c?`Only payments from ${esc(fmtD(parse(c),{day:'numeric',month:'long',year:'numeric'}))} onwards.`:p==='d'?'Pick the earliest date to import.':'Every payment in the file.'}</p></div>`;
}
function vFile(f,i){
 const A=store.accts(),r=csvTx(f),nw=fresh(r.tx,acct(f.acct)?f.acct:''),D=r.tx.map(t=>t.d).sort(),yr=D.length&&D[0].slice(0,4)!==iso(today()).slice(0,4),d=x=>esc(fmtD(parse(x),{day:'numeric',month:'short',...(yr&&{year:'numeric'})})),open=f.open||!r.all;
 const col=(k,l,none)=>`<label class="f"><span class="lbl">${l}</span><select class="t-in" id="map-${i}-${k}" data-q="${i}" data-m="${k}"><option value="-1">${none}</option>${Array.from({length:f.W},(_,j)=>`<option value="${j}" ${f.map[k]===j?'selected':''}>${esc(f.head?.[j]||'Column '+(j+1))} (${esc((f.body.find(b=>b[j])?.[j]||'empty').slice(0,18))})</option>`).join('')}</select></label>`;
 return `<div class="card"><p class="fname">${esc(f.name)}</p>${r.all?`<div class="real" style="border:0;padding:0 0 12px"><span><b class="n">${nw.length?plural(nw.length,'new transaction'):'Nothing new'}</b><br>${D.length?`${d(D[0])} to ${d(D.at(-1))}`:'None in this time'}${r.cut?`<br>${plural(r.cut,'older payment')} left out`:''}</span><span style="text-align:right"><b>${money(sumA(nw.filter(t=>t.a>0)))}</b><br>out</span></div>`:'<p class="err">SNOUT can\'t tell which columns to use. Pick them below.</p>'}
 ${A.length?`<select class="t-in" id="csv-acct-${i}" data-q="${i}" data-c="acct" aria-label="Which account is ${esc(f.name)}?"><option value="">Which account is this?</option>${A.map(a=>`<option value="${esc(a.id)}" ${f.acct===a.id?'selected':''}>${esc(a.name)}</option>`).join('')}<option value="new" ${f.acct==='new'?'selected':''}>+ New account</option></select>`:''}
 ${f.acct==='new'?`<input class="t-in" style="margin-top:8px" id="csv-new-${i}" data-q="${i}" data-c="newAcct" maxlength="40" placeholder="Name this account, e.g. Everyday" aria-label="Account name" autocomplete="off" value="${esc(f.newAcct)}">`:''}
 ${acct(f.acct)?.feed?'<p class="err" style="margin:10px 0 0">This account has a live feed. Importing a file as well can count payments twice.</p>':''}
 <button class="lnk" data-act="fopen" data-k="${i}" aria-expanded="${open}">${open?'Hide details':'Looks wrong?'}</button>
 ${open?`${r.bad?`<p class="hint">${plural(r.bad,'line')} couldn't be read</p>`:''}${r.tx.slice(0,3).map(t=>txRow(t,1)).join('')}
 ${acct(f.acct)?.card==null?`<div class="f" style="margin-top:14px"><span class="lbl">What kind?</span><div class="seg" role="group">${[[0,'Bank account'],[1,'Credit card']].map(([k,n])=>`<button id="csvcard-${i}-${k}" data-act="csvcard" data-k="${i}|${k}" aria-pressed="${!!k===!!csvCard(f)}">${n}</button>`).join('')}</div></div>`:''}
 <label class="chk"><input type="checkbox" id="csv-flip-${i}" data-q="${i}" data-c="flip" ${f.flip?'checked':''}>Money in and out are the wrong way round</label>
 ${col('date','Date','Choose')}${col('name','Paid to','Choose')}${col('amt','Amount','Separate columns')}${f.map.amt<0?col('out','Money out','None')+col('inn','Money in','None'):''}${col('type','Payment type','None')}`:''}</div>`;
}
function vCsv(m){
 const n=m.q.reduce((s,f)=>s+fresh(csvTx(f).tx,acct(f.acct)?f.acct:'').length,0);
 return bar(m.q.length>1?`${m.q.length} files`:'Import')+`${S.err?`<p class="err" role="alert">${esc(S.err)}</p>`:''}${cutBar()}${m.q.map(vFile).join('')}
 <button class="btn" style="margin-top:18px" data-act="impcancel">Choose different files</button>${dock(n?`Import ${plural(n,'transaction')}`:'Finish','csvsave')}`;
}
async function addTx(id,L){
 const by={};L.forEach(t=>(by[t.d.slice(0,7)]??=[]).push(t));
 for(const ym in by){let left=by[ym].map(t=>({...t,i:uid()}));
  for(let n=1;left.length;n++){const did=`m-${id}-${ym}-${n}`,old=store.items[did]?.tx||[],room=800-old.length;if(room<=0)continue;
   if(!await store.put({id:did,kind:'tx',acct:id,ym,tx:[...old,...left.slice(0,room)]}))return false;left=left.slice(room);}}
 return true;
}
async function csvSave(){
 const m=S.imp,bad='Could not save everything. This device may be out of space. Anything saved already will be skipped if you import again.';let added=0;
 for(const f of m.q){
  if(f.acct==='new'?!f.newAcct.trim():!acct(f.acct))return fail(f.acct==='new'?'Give the new account a name.':m.q.length>1?'Choose an account for each file.':'Choose which account this is.');
  if(!csvTx(f).all)return fail('Pick the date and amount columns first.');
 }
 const was=matched();S.busy=true;S.err='';render();
 for(const f of m.q){
  let a=acct(f.acct);
  if(!a){const nm=f.newAcct.trim();a=sameName(nm)||{...newAcct(nm),card:!!f.card};}
  if(!acct(a.id)||a.card==null||(f.ref&&!a.refs?.includes(f.ref))){a={...a,card:!!(a.card??(f.card||isCard(a)))};if(f.ref)a.refs=[...new Set([...(a.refs||[]),f.ref])];if(!await store.put(a))return fail(bad);}
  f.acct=a.id;const L=fresh(csvTx(f).tx,a.id);if(!await addTx(a.id,L))return fail(bad);
  added+=L.length;
 }
 S.busy=false;S.sp.ym='';const n=matched()-was;
 if(unCount()){S.imp=null;S.view='home';S.stack=[];ACT.sortout();}else toSpend();
 toast(`${plural(added,'transaction')} imported${n>0?`, ${plural(n,'transfer')} matched`:''}`);
}
function toSpend(){S.imp=null;S.un=null;S.err='';S.view='spend';S.stack=['home'];render();scrollTo(0,0);}

/* ---------- Spot payments that repeat ---------- */
const GAPS=[['w1',6,8],['w2',12,16],['m1',26,35],['m2',56,66],['m3',84,98],['m6',174,190],['y1',355,375]];
const EVERYDAY=['gro','eat','car','cas','sho'];
function freqOf(L){const g=L.slice(1).map((t,i)=>Math.round((t.day-L[i].day)/DAY)).filter(x=>x);if(!g.length)return '';if(g.length>1&&g.every(x=>x===28))return 'w4';return GAPS.find(([,lo,hi])=>g.filter(x=>x>=lo&&x<=hi).length>=g.length*.75)?.[0]||'';}
const nice=n=>{let s=n.replace(/^(pos w\/d|eft-?pos|direct debit|automatic payment|bill payment|visa purchase|ap|dd)\b[\s\-:]*(?=\S)/i,'').replace(/-?\d\d:\d\d\s*;?\s*$|\s*;\s*$/,'').replace(/\b\d{3,}\b/g,' ').replace(/\s+(DD|AP)$/,'').replace(/\s+/g,' ').trim()||n;return s===s.toUpperCase()?s.toLowerCase().replace(/(^|[\s\-\/&(])([a-z])/g,(m,a,b)=>a+b.toUpperCase()):s;};
function detect(){
 const G=new Map(),out=[],no=new Set(cfg().no||[]),end={},P=store.pays();
 [...book()].reverse().forEach(t=>{end[t.acct]=Math.max(end[t.acct]||0,t.day);if(t.a>0&&t.on&&!t.reg&&!t.one&&!t.s){const k=t.acct+'|'+t.key;G.has(k)?G.get(k).push(t):G.set(k,[t]);}});
 const add=(L,freq,fix)=>{
  const z=L.at(-1),A=L.map(t=>t.a),varies=Math.max(...A)-Math.min(...A)>.02*z.a,settled=L.length>2&&A.at(-1)===A.at(-2),amount=varies&&!settled&&freq?sumA(L)/L.length:z.a,flags=[];let on=!!freq,stop=false;
  if(no.has(z.key+(fix?'|'+z.a:'')))return;
  if(varies&&!settled&&freq)flags.push('Amount varies, this is the average');
  if(!freq)flags.push(L.length>1?'Check how often':'Only seen once, check how often');
  if(freq&&(end[z.acct]-z.day)/DAY>366/FREQ[freq].y*1.6){on=false;stop=true;flags.push('May have stopped, last paid '+fmtD(z.day,{day:'numeric',month:'short'}));}
  const twin=P.find(p=>Math.abs(p.amount-z.a)<.01&&(!freq||p.freq===freq));if(twin){on=false;flags.push(`Same amount as ${twin.name}, which you already have`);}
  out.push({name:nice(z.n),amount:amount.toFixed(2),freq:freq||'m1',date:z.d,acct:acct(z.acct)?z.acct:'',how:z.how,cat:z.cat,key:z.key,fix:!!fix,orig:amount.toFixed(2),on,stop,days:L.map(t=>t.day),seen:L.length,flags});
 };
 const good=L=>{const f=freqOf(L);if(!f)return '';const A=L.map(t=>t.a),spread=(Math.max(...A)-Math.min(...A))/L.at(-1).a,auto=L.some(t=>t.how==='dd'||t.how==='ap');return auto||(!EVERYDAY.includes(L[0].cat)&&(spread<=.02||(L.length>2&&spread<=.3)))?f:'';};
 for(const L of G.values()){
  const f=good(L);if(f){add(L,f);continue;}
  const by=new Map();L.forEach(t=>by.has(t.a)?by.get(t.a).push(t):by.set(t.a,[t]));let hit=0;
  if(by.size>1)for(const M of by.values()){const g=M.length>1&&good(M);if(g){add(M,g,true);hit=1;}}
  if(!hit&&L.some(t=>t.how==='dd'||t.how==='ap'))add(L,'');
 }
 return out.sort((a,b)=>b.on-a.on||FREQ[b.freq].y*b.amount-FREQ[a.freq].y*a.amount);
}

/* ---------- Spending screens ---------- */
const ymAdd=(ym,n)=>iso(addMonths(parse(ym+'-01'),n)).slice(0,7),ymName=(ym,o={month:'long',year:'numeric'})=>fmtD(parse(ym+'-01'),o);
const lastYm=()=>book()[0]?.d.slice(0,7)||iso(today()).slice(0,7);
const span=()=>{const to=S.sp.ym||lastYm();return [ymAdd(to,1-S.sp.n),to];};
const inSpan=()=>{const [a,b]=span();return book().filter(t=>{const m=t.d.slice(0,7);return m>=a&&m<=b;});};
const barRow=(act,k,name,c,v,T,sub='')=>`<button class="row acc" data-act="${act}" data-k="${esc(k)}"><span class="top"><span>${esc(name)}${sub?` <small style="display:inline;font-weight:400">${esc(sub)}</small>`:''}</span><span class="v">${money(v)}</span></span><span class="track"><i style="width:${T>0&&v>0?Math.min(100,Math.max(1.5,v/T*100)):0}%;background:${c}"></i></span></button>`;
const txRow=(t,plain)=>{const i=`<span class="day"><b>${fmtD(parse(t.d),{day:'numeric'})}</b><span>${fmtD(parse(t.d),{month:'short'})}</span></span><span class="t"><b class="n">${esc(nice(t.n))}</b><small>${plain?(HOW[t.h]||(t.a<0?'Money in':'Payment')):`${t.cat==='x'?esc(moveName(t)):t.cat?esc(catName(t.cat)):'<span class="flag">Not sorted</span>'}${t.how?' · '+HOW[t.how]:''}${t.reg?' · Regular':''}${t.s==='of'?' · <span class="flag">One-off</span>':''}${t.wait&&t.cat?' · <span class="flag">To check</span>':''}`}</small></span><span class="v ${t.a<0?'plus':''}">${t.a<0?'+':''}${money(Math.abs(t.a))}</span>`;return plain?`<div class="row">${i}</div>`:`<button class="row ${t.cat==='ig'?'off':''}" data-act="tx" data-k="${esc(t.i)}">${i}</button>`;};
const GROUP={cat:t=>[t.cat,catName(t.cat)||'Not sorted'],who:t=>[t.key,nice(t.n)],acct:t=>[acct(t.acct)?t.acct:'',acct(t.acct)?.name||'No account'],how:t=>[t.how,HOW[t.how]||'Not known']};
function groups(L,by){const G=new Map();L.forEach(t=>{const [k,n]=GROUP[by](t),g=G.get(k);g?(g.v+=t.a,g.c++,g.d=Math.max(g.d,t.day)):G.set(k,{k,n,v:t.a,c:1,d:t.day});});return [...G.values()].sort((a,b)=>b.v-a.v);}
const unsorted=()=>book().filter(t=>t.on&&!t.cat);
const SSORT=[['v','Most spent'],['c','Most payments'],['az','A to Z']];
function spSort(G){if(S.sp.by!=='cat')return G;const f=favs(),o=cfg().ssort;return G.sort((a,b)=>f.has(b.k)-f.has(a.k)||(o==='az'?a.n.localeCompare(b.n):o==='c'?b.c-a.c:0)||b.v-a.v).map(g=>f.has(g.k)?{...g,n:'★ '+g.n}:g);}
function vSpend(){
 if(!book().length)return bar('Spending')+`<div class="empty"><b>Nothing to sniff yet</b>Download your transactions as a CSV from your bank's website, then import them to see where all your money goes.</div><button class="btn pri" data-act="import">Import transactions</button>`;
 const all=inSpan(),L=all.filter(t=>t.ct),W=all.filter(t=>t.wait),T=sumA(L),R=sumA(L.filter(t=>t.reg)),[a,b]=span(),off=all.filter(t=>!t.on),G=spSort(groups(L,S.sp.by)),show=S.sp.by==='who'?G.slice(0,20):G,max=Math.max(0,...G.map(g=>g.v));
 return bar('Spending')+`<div class="mon"><button class="back" id="prev" data-act="mon" data-k="-1" aria-label="Earlier">${icon('back')}</button><b>${esc(a===b?ymName(b):ymName(a,{month:'short',year:'numeric'})+' to '+ymName(b,{month:'short',year:'numeric'}))}</b><button class="back" id="next" data-act="mon" data-k="1" aria-label="Later" ${b>=lastYm()?'disabled':''}>${icon('fwd')}</button></div>
 <section class="card sum">${seg('range',[['1','Month'],['3','3 months'],['12','12 months']],String(S.sp.n))}<div class="lbl">Total spent</div><div class="big">${money(T)}</div>${S.sp.n>1?`<p class="hint" style="margin:-8px 0 14px">${money(T/Math.max(1,new Set(all.map(t=>t.d.slice(0,7))).size))} a month on average</p>`:''}
 <div class="split"><i style="flex:${Math.max(0,R)}"></i><u style="flex:${Math.max(0,T-R)}"></u></div><div class="two"><button class="half" data-act="list" data-k="reg|1"><span><i class="dot" style="background:var(--c0)"></i>Regular</span><b class="v">${money(R)}</b></button><button class="half" data-act="list" data-k="reg|0"><span><i class="dot" style="background:var(--c2)"></i>Not regular</span><b class="v">${money(T-R)}</b></button></div></section>
 ${unBtn(W)}
 <div class="sec"><h2>Where it went</h2></div>${seg('by',[['cat','Category'],['who','Paid to'],['acct','Account'],['how','How']],S.sp.by)}${S.sp.by==='cat'&&G.length>1?`<div style="margin-top:8px">${seg('ssort',SSORT,cfg().ssort||'v')}</div>`:''}
 ${G.length?`<div class="card list" style="margin-top:12px">${show.map(g=>barRow('list',S.sp.by+'|'+g.k,g.n,S.sp.by==='acct'?color(acct(g.k)):'var(--c0)',g.v,max,String(g.c))).join('')}</div>`:'<div class="empty">Nothing spent in this time.</div>'}
 ${G.length>show.length?`<p class="hint">Showing the biggest 20 of ${G.length}. The full list has the rest.</p>`:''}
 <button class="btn" style="margin-top:14px" data-act="list" data-k="all|">See all transactions</button>
 ${off.length?`<button class="lnk" data-act="list" data-k="off|">${plural(off.length,'transaction')} not counted (money in, transfers and ignored)</button>`:''}
 <div class="end"><button class="btn" data-act="cats">Categories</button></div>`;
}
function vTxs(){
 const f=S.tf,q=f.q.trim().toLowerCase(),by=f.t,L=(f.r?book().filter(t=>t.day>=f.r[0]&&t.day<=f.r[1]):inSpan()).filter(t=>(by==='all'||(by==='off'?!t.on:t.ct&&(by==='reg'?!!t.reg===(f.k==='1'):GROUP[by](t)[0]===f.k)))&&(!q||(t.n+' '+catName(t.cat)+' '+Math.abs(t.a).toFixed(2)).toLowerCase().includes(q))),[a,b]=span();
 return bar(f.title)+`<input class="t-in" id="q" placeholder="Search name, category or amount" autocomplete="off" value="${esc(f.q)}" aria-label="Search">
 <div class="card real" style="padding:14px;margin-top:12px"><span>${plural(L.length,'transaction')}<br>${esc(f.r?rangeName(f.r):a===b?ymName(b):ymName(a,{month:'short'})+' to '+ymName(b,{month:'short',year:'numeric'}))}</span><b>${by==='off'?'':money(sumA(by==='all'?L.filter(t=>t.ct):L))}</b></div>
 ${L.length?`<div class="card list">${L.slice(0,f.max).map(t=>txRow(t)).join('')}</div>${L.length>f.max?`<button class="btn" data-act="more">Show more</button>`:''}`:'<div class="empty">Nothing here.</div>'}`;
}
const ncBox=()=>`<div class="ncb"><input class="t-in" id="nc" maxlength="30" placeholder="New category name" aria-label="New category name" autocomplete="off" value="${esc(S.ncv)}"><button type="button" class="btn pri" data-act="ncadd">Add</button></div>`;
function vTx(){
 const t=S.tx,n=book().filter(x=>x.key===t.key&&x.a>0).length,out=t.a>0;
 return bar(out?'Payment':'Money in')+`<div class="card sum"><b class="n" style="overflow-wrap:anywhere">${esc(t.n)}</b><div class="big" style="margin-bottom:4px">${money(Math.abs(t.a))}</div><p class="hint">${esc(fmtD(parse(t.d),{weekday:'long',day:'numeric',month:'long',year:'numeric'}))}<br>${esc(acct(t.acct)?.name||'No account')}</p></div>
 <div class="f"><span class="lbl">Count this ${out?'payment':'money'}?</span>${seg('txs',[['no','Normal'],['of','One-off'],['ig','Ignore']],t.s||'no')}<p class="hint">${t.s==='ig'?`Left out of income, spending, averages and budgets. It stays in your list so you can bring it back.`:t.s==='of'?`Counts in ${esc(ymName(t.d.slice(0,7),{month:'long'}))}, but not in your averages or the income your buckets are based on.`:'Counts everywhere as usual.'} Only changes this one.</p></div>
 ${t.s==='ig'?'':`<div class="f"><span class="lbl">What was it for?</span>${catBtn('cattx','tx',t.cat==='x'||t.cat==='in'?'':t.cat,'Choose a category')}<div class="chips" style="margin:0">${(out?[['x',t.cat==='x'&&acct(t.to)?'Transfer to '+acct(t.to).name:'Transfer']]:[['in','Income'],['x',t.cat==='x'&&acct(t.to)?'Transfer from '+acct(t.to).name:'Transfer']]).map(([k,n])=>`<button type="button" class="chip" id="cat-${k}" data-act="txcat" data-k="${k}" aria-pressed="${t.cat===k}">${esc(n)}</button>`).join('')}</div></div>
 <div class="f"><span class="lbl">How was it paid?</span><div class="chips" style="margin:0" role="group" aria-label="How it was paid">${Object.entries(HOW).map(([k,h])=>`<button class="chip" id="how-${k}" data-act="txhow" data-k="${k}" aria-pressed="${t.how===k}">${h}</button>`).join('')}</div></div>
 ${out&&n>1?`<div class="f"><span class="lbl">Change</span>${seg('txall',[['1',`All ${n} from here`],['0','Just this one']],t.all?'1':'0')}</div>`:''}
 ${out?`<label class="f"><span class="lbl">Regular payment</span><select class="t-in" id="txreg" data-x="regId"><option value="">No</option>${store.pays().sort((a,b)=>a.name.localeCompare(b.name)).map(p=>`<option value="${esc(p.id)}" ${t.regId===p.id?'selected':''}>${esc(p.name)}, ${FREQ[p.freq]?.n.toLowerCase()||''}</option>`).join('')}<option value="new" ${t.regId==='new'?'selected':''}>+ Make it a new regular payment</option></select></label>`:''}`}
 ${S.err?`<p class="err" role="alert">${esc(S.err)}</p>`:''}${dock('Save','savetx')}`;
}
async function saveTx(){
 const t=S.tx,o=book().find(x=>x.i===t.i);if(!o)return back();
 const bad='Could not save. This device may be out of space.',all=t.all&&t.a>0,move=t.cat==='x',cat=t.cat!==o.base||(move&&t.to!==(o.other||'')),how=t.how!==o.how,reg=t.regId!==(o.reg?.id||'');
 S.busy=true;S.err='';render();
 if(all&&cat){const F=linksFor(book().filter(x=>x.a>0&&x.key===t.key&&x.acct!==t.to));if(!await saveLinks(move&&t.to?F.map(l=>({...l,to:t.to})):[],l=>!l.in&&l.k===t.key))return fail(bad);}
 if(all&&((cat&&!move)||how)&&!await setRule(t.key,{...(cat&&!move&&{c:t.cat}),...(how&&{h:t.how})}))return fail(bad);
 const n={...store.items[t.doc].tx.find(x=>x.i===t.i)},was=JSON.stringify(n);
 if(cat){delete n.to;if(all)delete n.c;else{n.c=t.cat;if(move&&t.to)n.to=t.to;}}if(how)all?delete n.o:n.o=t.how;
 if(t.s)n.s=t.s;else delete n.s;
 if(reg){if(t.regId)delete n.one;else n.one=1;}
 if(JSON.stringify(n)!==was){const d=store.items[t.doc];if(!await store.put({...d,tx:d.tx.map(x=>x.i===t.i?n:x)}))return fail(bad);}
 const p=reg&&store.items[t.regId];if(p&&!await store.put({...p,key:t.key,fix:false}))return fail(bad);
 S.busy=false;
 if(reg&&t.regId==='new'){S.view=S.stack.pop()||'spend';S.draft={id:'',name:nice(t.n),amount:t.a.toFixed(2),freq:'m1',date:t.d,acct:acct(t.acct)?t.acct:'',newAcct:'',paused:false,how:t.how,cat:t.cat==='x'?'':t.cat,key:t.key};go('pay');return;}
 back();toast(t.s==='ig'?'Ignored':t.s==='of'?'Marked as a one-off':'Saved');
}
/* ---------- Unsorted: regular payments to confirm, then anything with no category ---------- */
const toAsk=()=>detect().filter(x=>!x.stop);
const loose=(items,fit=()=>true)=>{const k=new Set(items.map(x=>x.key));return groups(unsorted().filter(t=>!k.has(t.key)&&fit(t.day)),'who').sort((a,b)=>b.d-a.d||b.v-a.v);};
const unCount=()=>{const I=toAsk();return I.length+loose(I).length;};
const unBtn=W=>{const n=unCount(),v=sumA(W);return n?`<button class="mbtn" data-act="sortout">${icon('sort')}<span><b>Unsorted</b><span>${n} to check${v>0?`. ${money(v)} not in ${esc(S.view==='spend'?'this total':ymName(lastYm(),{month:'long'}))} yet`:''}</span></span></button>`:'';};
/* Show only what was paid in a time period */
const UP={all:'All',1:'Month',3:'3 months',c:'Dates'};
const upSpan=()=>{const u=S.up;if(u.p==='all')return null;if(u.p==='c')return [parse(u.from)||-Infinity,parse(u.to)||Infinity];const to=u.ym||lastYm();return [parse(ymAdd(to,1-u.p)+'-01'),addMonths(parse(to+'-01'),1)-DAY];};
function upBar(){
 const u=S.up,m=u.p==='1'||u.p==='3',to=u.ym||lastYm(),a=m?ymAdd(to,1-u.p):to;
 return `<div style="margin-bottom:14px">${seg('up',Object.entries(UP).sort((a,b)=>'all13c'.indexOf(a[0])-'all13c'.indexOf(b[0])),u.p)}${m?`<div class="mon" style="margin:10px 0 0"><button class="back" id="upprev" data-act="upmon" data-k="-1" aria-label="Earlier">${icon('back')}</button><b>${esc(a===to?ymName(to):ymName(a,{month:'short',year:'numeric'})+' to '+ymName(to,{month:'short',year:'numeric'}))}</b><button class="back" id="upnext" data-act="upmon" data-k="1" aria-label="Later" ${to>=lastYm()?'disabled':''}>${icon('fwd')}</button></div>`:u.p==='c'?`<div class="two" style="margin-top:10px">${[['from','From'],['to','To']].map(([k,l])=>`<label class="f" style="margin:0"><span class="lbl">${l}</span><input class="t-in" type="date" id="up-${k}" data-up="${k}" value="${esc(u[k])}"></label>`).join('')}</div>`:''}</div>`;
}
const inUp=()=>{const s=upSpan();return s?d=>d>=s[0]&&d<=s[1]:()=>true;};
/* Newest first, by the latest payment inside the chosen time */
const lastIn=(x,f=inUp())=>Math.max(...x.days.filter(f));
const unShown=()=>{const f=inUp();return S.un.items.filter(x=>x.days.some(f)).sort((a,b)=>lastIn(b,f)-lastIn(a,f));};
const unDate=(d,n)=>(n>1?'last ':'')+fmtD(d,{day:'numeric',month:'short',...(new Date(d).getUTCFullYear()!==new Date(today()).getUTCFullYear()&&{year:'numeric'})});
/* A vendor's payments, opened out under its card */
const seeBtn=(k,id,n,d)=>{const o=S.un.see===k;return `<button class="see" id="see-${id}" data-act="unsee" data-k="${esc(k)}" aria-expanded="${o}"><span>${plural(n,'payment')}, ${unDate(d,n)}</span>${icon('fwd')}</button>`;};
const seeList=(k,L)=>S.un.see===k?`<div class="seen">${L.slice(0,100).map(t=>txRow(t)).join('')}${L.length>100?`<p class="hint">Showing the latest 100 of ${L.length}.</p>`:''}</div>`:'';
const itemTx=x=>{const f=inUp();return book().filter(t=>t.a>0&&t.key===x.key&&t.acct===x.acct&&(!x.fix||Math.abs(t.a-x.orig)<.01)&&f(t.day));};
function vUnItem(x,i){
 const L=itemTx(x),sk='r|'+x.acct+'|'+x.key+'|'+(x.fix?x.orig:'');
 const open=S.un.open===i&&!x.did,b=(k,n)=>`<button id="un-${i}-${k}" data-act="un${k}" data-k="${i}" aria-pressed="${x.did===k||(!x.did&&k==='pay')}">${n}</button>`,to=x.did==='move'&&acct(x.to)?.name;
 return `<div class="card"><button class="unh" id="un-open-${i}" data-act="unopen" data-k="${i}" aria-expanded="${open}"><span class="t"><b class="n">${esc(x.name)}</b><small>${FREQ[x.freq].n} · ${esc(acct(x.acct)?.name||'No account')}</small>${x.did?'':x.flags.map(f=>`<small class="flag">${esc(f)}</small>`).join('')+(x.on?'':'<small class="flag">Tap Payment to add it</small>')}</span><span class="v">${isNaN(amountOf(x.amount))?'?':money(amountOf(x.amount))}</span></button>${L.length?seeBtn(sk,'r'+i,L.length,L[0].day)+seeList(sk,L):''}
 ${open?`<div class="edit"><label class="f"><span class="lbl">Name</span><input class="t-in" id="un-name" data-i="${i}" data-f="name" maxlength="60" autocomplete="off" value="${esc(x.name)}"></label><label class="f"><span class="lbl">Amount</span><span class="amt">$<input id="un-amount" data-i="${i}" data-f="amount" inputmode="decimal" autocomplete="off" value="${esc(x.amount)}"></span></label><label class="f"><span class="lbl">How often</span><select class="t-in" id="un-freq" data-i="${i}" data-f="freq">${Object.entries(FREQ).map(([k,f])=>`<option value="${k}" ${k===x.freq?'selected':''}>${f.n}</option>`).join('')}</select></label><button class="lnk" data-act="unone" data-k="${i}">It's not a regular payment</button></div>`:''}
 <div class="seg" role="group" aria-label="${esc(x.name)}">${b('pay',x.did==='pay'?'Payment ✓':'Payment')}${b('move',to?'To '+esc(to):'Transfer')}${b('of','One-off')}${b('ig','Ignore')}</div>${x.did==='of'||x.did==='ig'?`<p class="hint" style="margin-top:8px">${x.did==='ig'?'Left out of everything.':'Counts now, but not in your averages.'}</p>`:''}${x.did==='one'?'<p class="hint" style="margin-top:8px">Left as not regular.</p>':''}
 ${x.did&&x.did!=='move'&&x.did!=='ig'&&!x.cat?`<div style="margin-top:8px">${catBtn('catwho',x.key,(cfg().rules||[]).find(q=>q.k===x.key)?.c)}</div>`:''}</div>`;
}
function vSort(){
 const u=S.un||(S.un={items:toAsk(),open:-1}),V=unShown(),G=loose(u.items,inUp()),left=V.filter(x=>!x.did&&x.on).length,any=u.items.length||unsorted().length,max=u.max||40,sel=ticked();
 return bar('Unsorted')+`${S.err?`<p class="err" role="alert">${esc(S.err)}</p>`:''}${any?upBar():''}${V.length?`<div class="sec" style="margin-top:0"><h2>Look regular</h2></div><p class="hint" style="margin-bottom:12px">These are set as payments. Change any that aren't, then save the rest.</p>${V.map(x=>vUnItem(x,u.items.indexOf(x))).join('')}`:''}
 ${G.length?`<div class="sec"><h2>What are these for?</h2></div><p class="hint" style="margin-bottom:12px">Answer once and SNOUT remembers. To do several at once, tick them and choose one category.</p>${G.slice(0,max).map((g,i)=>`<div class="card"><div class="real" style="border:0;padding:0 0 10px;align-items:center"><label class="ck"><input type="checkbox" id="tk-${i}" data-tick="${esc(g.k)}" ${u.sel?.has(g.k)?'checked':''} aria-label="Tick ${esc(g.n)}"></label><span style="flex:1"><b class="n" style="font:600 16px var(--body);white-space:normal;overflow-wrap:anywhere">${esc(g.n)}</b>${seeBtn('g|'+g.k,'g'+i,g.c,g.d)}</span><b>${money(g.v)}</b></div>${S.un.see==='g|'+g.k?seeList('g|'+g.k,unsorted().filter(t=>t.key===g.k&&inUp()(t.day))):''}<div class="seg" role="group" aria-label="${esc(g.n)}">${(of=>`<button id="py-${i}" data-act="${of?'norm':'catwho'}" data-k="${esc(g.k)}" aria-pressed="${!of}">Payment</button><button id="mv-${i}" data-act="movewho" data-k="${esc(g.k)}" aria-pressed="false">Transfer</button><button id="of-${i}" data-act="oneoff" data-k="${esc(g.k)}" aria-pressed="${of}">One-off</button>`)(looseTx(g.k).every(t=>t.s==='of'))}<button id="ig-${i}" data-act="ignore" data-k="${esc(g.k)}" aria-pressed="false">Ignore</button></div><div style="margin-top:8px">${catBtn('catwho',g.k,'','Choose a category')}</div></div>`).join('')}${G.length>max?`<button class="btn" data-act="unmore">Show ${Math.min(40,G.length-max)} more of ${G.length-max}</button>`:''}`:''}
 ${V.length||G.length?'':any?'<div class="empty"><b>Nothing here</b>Nothing to sort in this time.</div>':'<div class="empty"><b>All sorted</b>Nothing left to check.</div>'}${sel.length?dock(`Choose category for ${sel.length}`,'cattick'):left?dock(`Save ${plural(left,'payment')}`,'unall'):dock('Done','undone')}`;
}
/* Mark payments as one-off or ignored ('' for normal). Hands back how they were, so it can be undone. */
async function setFlag(M){
 const was=new Map(),docs=new Map();
 for(const [i,v] of M){const t=book().find(x=>x.i===i);if(!t)continue;was.set(i,t.s||'');docs.set(t.doc,1);}
 for(const id of docs.keys()){const d=store.items[id];if(!await store.put({...d,tx:d.tx.map(t=>{if(!was.has(t.i))return t;const {s:_,...n}=t,v=M.get(t.i);return v?{...n,s:v}:n;})}))return null;}
 return was;
}
const flagAll=(L,v)=>setFlag(new Map(L.map(t=>[t.i,v])));
const looseTx=k=>{const f=inUp();return unsorted().filter(t=>t.key===k&&f(t.day));};
/* Undo whatever was chosen for a row, so the other button can take over */
async function unClear(x){
 if(x.did==='pay'&&store.items[x.pid]&&!await store.del(x.pid))return false;
 if(x.did==='move'&&!await saveLinks([],l=>sameLink(l,x.link)))return false;
 if((x.did==='of'||x.did==='ig')&&x.was&&!await setFlag(x.was))return false;
 x.did='';return true;
}
async function unPay(x){
 const a=amountOf(x.amount),n=x.name.trim();if(!n||!(a>0)){S.un.open=S.un.items.indexOf(x);fail(n?`${n} needs an amount like 85.50.`:'A payment needs a name.');return false;}
 if(!await unClear(x))return false;
 x.pid='p'+uid();if(!await store.put({id:x.pid,kind:'pay',name:n,amount:a,freq:x.freq,date:x.date,acct:x.acct,paused:false,how:x.how||(isCard(acct(x.acct))?'cc':''),cat:x.cat||'',key:x.key,fix:x.fix&&a===+x.orig,ok:1})){fail('Could not save. This device may be out of space.');return false;}
 x.did='pay';S.err='';return true;
}

/* ---------- Transfer: pick the other account, or name a new one ---------- */
const $sheet=document.createElement('div');document.body.append($sheet);
function sheet(o){S.sheet=o;render();$sheet.querySelector('.sheet button')?.focus({preventScroll:true});}
function shut(){S.sheet=null;render();}
function drawSheet(){
 const o=S.sheet;$app.inert=!!o;if(!o){$sheet.textContent='';return;}
 if(o.prof)return drawProf();if(o.pick)return drawCats(o);if(o.same)return drawSame(o);
 $sheet.innerHTML=`<div class="shade" data-act="shut"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="Transfer ${o.in?'from':'to'}"><div class="sec" style="margin:0 0 6px"><h2>Transfer ${o.in?'from':'to'}</h2><button class="lnk" data-act="shut">Cancel</button></div><p class="hint" style="margin-bottom:6px;overflow-wrap:anywhere">${esc(o.name)}</p>${store.accts().filter(a=>!o.from.includes(a.id)).map(a=>`<button class="row" data-act="moveto" data-k="${esc(a.id)}"><span class="t"><b class="n">${dot(a)}${esc(a.name)}</b></span></button>`).join('')}<div class="ncb"><input class="t-in" id="mvnew" maxlength="40" placeholder="New account name" aria-label="New account name" autocomplete="off"><button class="btn pri" data-act="movenew">Add</button></div>${o.in?'<button class="lnk" data-act="moveout">Another account of mine that isn\'t in SNOUT</button>':''}</div>`;
}
function drawCats(o){
 const y=$sheet.querySelector('.sheet')?.scrollTop||0,f=document.activeElement?.id;
 $sheet.innerHTML=`<div class="shade" data-act="shut"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="Category"><div class="sec" style="margin:0 0 6px"><h2>Category</h2><button class="lnk" data-act="shut">Cancel</button></div><p class="hint" style="margin-bottom:10px;overflow-wrap:anywhere">${esc(o.name)}</p>${catSort()}
 <div style="margin-top:6px">${o.none?`<button class="row" data-act="catset" data-k=""><span class="t"><b class="n">${esc(o.none)}</b></span></button>`:''}${catList().map(c=>`<div class="row catr"><button data-act="catset" data-k="${esc(c.k)}" id="cs-${esc(c.k)}" aria-pressed="${o.v===c.k}"><b class="n">${esc(c.name)}</b><small>${c.n||''}</small></button>${star(c)}</div>`).join('')}</div><div class="ncb"><input class="t-in" id="ncs" maxlength="30" placeholder="New category name" aria-label="New category name" autocomplete="off"><button class="btn pri" data-act="catnew">Add</button></div></div>`;
 $sheet.querySelector('.sheet').scrollTop=y;if(f)document.getElementById(f)?.focus({preventScroll:true});
}
async function makeCat(n){
 let k=allCats().find(c=>c[1].toLowerCase()===n.toLowerCase())?.[0];if(k)return k;
 k='u'+uid();return await saveCfg({cats:[...(cfg().cats||[]),{k,n}]})?k:'';
}
async function catNew(){
 const i=document.getElementById('ncs'),n=i.value.trim();if(!n)return i.focus();
 const k=await makeCat(n);if(!k)return toast('Could not save. This device may be out of space.');catSet(k);
}
async function catSet(k){
 const o=S.sheet;if(!o?.pick)return;S.sheet=null;
 if(o.pick==='tx'){S.tx.cat=k;S.tx.to='';}else if(o.pick==='pay')S.draft.cat=k;
 else return sortWho(o.keys,k);
 render();
}
/* Only what is ticked and on the screen */
const ticked=()=>{const u=S.un;if(!u?.sel?.size)return [];return loose(u.items,inUp()).slice(0,u.max||40).filter(g=>u.sel.has(g.k)).map(g=>g.k);};
async function sortWho(keys,c){
 const undo=await sortKeys(keys,c);keys.forEach(k=>S.un?.sel?.delete(k));if(!undo){render();return toast('Could not save. This device may be out of space.');}
 const L=S.view==='sort'?alike(keys):[];
 if(L.length)sheet({same:L.map(g=>({k:g.k,n:g.n,c:g.c,v:g.v,on:true})),cat:c,undo});else render();
 toast(keys.length>1?`${keys.length} sorted as ${catName(c)}`:`Sorted as ${catName(c)}`,undo);
}
async function sameSave(){
 const o=S.sheet,keys=o.same.filter(x=>x.on).map(x=>x.k);if(!keys.length)return shut();
 S.sheet=null;const undo=await sortKeys(keys,o.cat);keys.forEach(k=>S.un?.sel?.delete(k));render();
 undo?toast(`${plural(keys.length,'more')} sorted as ${catName(o.cat)}`.replace('mores','more'),undo):toast('Could not save. This device may be out of space.');
}
async function undoSort(){
 const u=S.undo;S.undo=null;$layer.textContent='';if(!u)return;if(u.flags){const ok=await setFlag(u.flags);render();return toast(ok?'Undone':'Could not undo. Try again.');}if(u.items){const now=store.items;store.items=u.items;store.rev++;const ok=store.local();if(!ok){store.items=now;store.rev++;}render();return toast(ok?'Everything is back':'Could not undo.');}
 const K=new Set(u.keys);S.sheet=null;
 const ok=await saveCfg({rules:[...(cfg().rules||[]).filter(q=>!K.has(q.k)),...u.old]});render();toast(ok?'Undone':'Could not undo. Try again.');
}
function drawSame(o){
 const y=$sheet.querySelector('.sheet')?.scrollTop||0,f=document.activeElement?.id,n=o.same.filter(x=>x.on).length;
 $sheet.innerHTML=`<div class="shade" data-act="shut"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="Sort these too?"><div class="sec" style="margin:0 0 6px"><h2>Sort these too?</h2><button class="lnk" data-act="shut">No thanks</button></div><p class="hint" style="margin-bottom:6px">Similar names. Untick any that aren't ${esc(catName(o.cat))}.</p>${o.same.map((x,i)=>`<label class="row"><span class="ck"><input type="checkbox" id="same-${i}" data-same="${i}" ${x.on?'checked':''}></span><span class="t"><b class="n">${esc(x.n)}</b><small>${plural(x.c,'payment')}</small></span><span class="v">${money(x.v)}</span></label>`).join('')}<button class="btn pri" style="margin-top:14px" data-act="samesave">${n?`Sort ${n} as ${esc(catName(o.cat))}`:'Leave them'}</button></div>`;
 $sheet.querySelector('.sheet').scrollTop=y;if(f)document.getElementById(f)?.focus({preventScroll:true});
}
async function moveNew(){
 const n=document.getElementById('mvnew').value.trim();if(!n)return document.getElementById('mvnew').focus();
 const a=sameName(n)||newAcct(n);if(S.sheet.from.includes(a.id))return toast('That is the account it came from.');
 if(!acct(a.id)&&!await store.put(a))return toast('Could not save. This device may be out of space.');
 moveTo(a.id);
}
/* Money in from one of your own accounts. Without an account it's still a transfer, just not matched. */
async function incFrom(key,id){
 const was=matched(),F=id?[...new Set(book().filter(t=>t.a<0&&t.key===key&&t.acct!==id).map(t=>t.acct))]:[],o=(cfg().rules||[]).find(q=>q.k===key);
 const ok=await saveCfg({rules:[...(cfg().rules||[]).filter(q=>q.k!==key),{...o,k:key,i:'x'}],links:[...links().filter(l=>!(l.in&&l.k===key)),...F.map(f=>({k:key,f,a:0,to:id,in:1}))]});
 render();const n=matched()-was;toast(ok?(id?`Transfer from ${acct(id).name}${n>0?`, ${n} matched`:''}`:'Marked as transfer'):'Could not save. This device may be out of space.');
}
async function moveTo(id){
 const o=S.sheet,no=()=>toast('Could not save. This device may be out of space.');if(!o||!acct(id))return;S.sheet=null;
 if(o.inc)return incFrom(o.inc,id);
 if(o.tx){S.tx.cat='x';S.tx.to=id;return render();}
 if(o.item){const x=o.item;if(!await unClear(x))return no();x.link={k:x.key,f:x.acct,a:x.fix?+x.orig:0,to:id};if(!await saveLinks([x.link]))return no();x.did='move';x.to=id;S.err='';return render();}
 if(!await saveLinks(o.links.map(l=>({...l,to:id}))))return no();
 if(o.pay){S.draft={id:o.pay};return remove(`Now a transfer to ${acct(id).name}`);}
 render();toast(`Transfer to ${acct(id).name}`);
}
/* One link for each account this payee is paid from */
const linksFor=(L,a=0)=>[...new Map(L.map(t=>[t.acct+'|'+t.key,{k:t.key,f:t.acct,a}])).values()];

async function addCat(){
 const n=S.ncv.trim();if(!n)return;if(!await makeCat(n))return toast('Could not save. This device may be out of space.');S.ncv='';render();
}
function vCats(){const own=new Set((cfg().cats||[]).map(c=>c.k));
 return bar('Categories')+`<p class="hint" style="margin-bottom:12px">Tap a star to keep a category at the top.</p>${catSort()}<div class="card list" style="margin-top:12px">${catList().map(c=>`<div class="row"><span class="t"><b class="n">${esc(c.name)}</b><small>${plural(c.n,'payment')}</small></span>${own.has(c.k)?`<button class="lnk" style="color:var(--danger)" data-act="delcat" data-k="${esc(c.k)}">${S.confirm===c.k?'Tap again to delete':'Delete'}</button>`:''}${star(c)}</div>`).join('')}</div>
 <div class="sec"><h2>Add your own</h2></div>${ncBox()}${own.size?'<p class="hint" style="margin-top:12px">Payments in a deleted category go back to Unsorted.</p>':''}`;}

/* ---------- Screens ---------- */
/* Piggy bank mark; the O of the name is its snout. Tapping it drops the coin in. */
const LOGO=`<button class="logo" id="logo" data-act="oink" aria-label="SNOUT piggy bank"><svg class="pig" viewBox="0 0 120 94" aria-hidden="true"><path d="M20 50c-9 1-13-6-8-10s9 3 4 6-10 1-12-3" fill="none" stroke="#6CCB8B" stroke-width="3" stroke-linecap="round"/><g class="coin"><circle cx="56" cy="16" r="12" fill="#DDF5E4"/><path d="M59.500 11.500c-1.500-2-7-2-7 1.300s7 2.200 7 5.500-5.500 3.300-7 1.200M56 8.500v15" fill="none" stroke="#1E6B3B" stroke-width="2" stroke-linecap="round"/></g><path d="M34 70h13v17a3 3 0 0 1-3 3h-7a3 3 0 0 1-3-3zM68 70h13v17a3 3 0 0 1-3 3h-7a3 3 0 0 1-3-3z" fill="#46A567"/><ellipse cx="57" cy="54" rx="40" ry="28" fill="#6CCB8B"/><path d="M70 31c1-8 8-13 16-12-1 7-2 12-6 17z" fill="#46A567"/><path d="M45 29.500q11-3 22 0" fill="none" stroke="#06180D" stroke-width="4" stroke-linecap="round"/><circle cx="81" cy="46" r="3" fill="#06180D"/><path d="M76 66q5 4 10 1" fill="none" stroke="#06180D" stroke-width="2.500" stroke-linecap="round"/><ellipse cx="99" cy="55" rx="10" ry="12" fill="#A9E8BD"/><ellipse cx="96" cy="55" rx="1.900" ry="3.600" fill="#06180D"/><ellipse cx="102.500" cy="55" rx="1.900" ry="3.600" fill="#06180D"/></svg><span class="word">SN<svg viewBox="0 0 34 26" aria-hidden="true"><rect x="1.500" y="1.500" width="31" height="23" rx="11.500" fill="none" stroke="#6CCB8B" stroke-width="2.600"/><ellipse cx="12.500" cy="13" rx="2.200" ry="4.200" fill="#6CCB8B"/><ellipse cx="21.500" cy="13" rx="2.200" ry="4.200" fill="#6CCB8B"/></svg>UT</span></button>`;
/* ---------- The home screen's time period ---------- */
/* The week (from Monday), fortnight, month or year holding the latest transaction, or an earlier one */
function homeRange(o=S.hp){
 const t=book()[0]?.day??today(),d=new Date(t),y=d.getUTCFullYear(),mon=t-((d.getUTCDay()+6)%7)*DAY;
 if(S.per==='w')return [mon+o*7*DAY,mon+(o*7+6)*DAY];
 if(S.per==='f'){const a=mon-(Math.abs(Math.round((mon/DAY-4)/7))%2)*7*DAY+o*14*DAY;return [a,a+13*DAY];}
 if(S.per==='m')return [Date.UTC(y,d.getUTCMonth()+o,1),Date.UTC(y,d.getUTCMonth()+o+1,0)];
 return [Date.UTC(y+o,0,1),Date.UTC(y+o,11,31)];
}
const rangeName=([a,b])=>{const A=new Date(a),B=new Date(b),y=A.getUTCFullYear();
 if(A.getUTCDate()===1&&b-a>27*DAY&&b-a<31*DAY)return ymName(iso(a).slice(0,7));if(b-a>300*DAY)return String(y);
 return `${fmtD(a,{day:'numeric',...(A.getUTCMonth()!==B.getUTCMonth()&&{month:'short'})})} to ${fmtD(b,{day:'numeric',month:'short',year:'numeric'})}`;};
const inRange=([a,b])=>book().filter(t=>t.day>=a&&t.day<=b);

/* ---------- Budget: a goal for any category, kept in the period it was typed in ---------- */
const goals=()=>(cfg().goals||[]).filter(g=>catName(g.k)&&PER[g.p]);
const goalIn=(g,k=S.per)=>g.a*PER[g.p].y/PER[k].y;
/* Goals, plus the regular payments in categories that have no goal */
const setAside=()=>{const G=goals(),has=new Set(G.map(g=>g.k));return G.reduce((s,g)=>s+goalIn(g),0)+total(live().filter(p=>!has.has(payCat(p))));};
/* Before anything is imported there is no spending to show, so show what regular payments need */
function asideBox(cnt,sum){
 const P=PER[S.per];
 return `<section class="card sum"><div class="lbl" style="margin-top:0">Set aside each ${P.each}</div><div class="big">${money(setAside())}</div><div class="real"><span>Going out in the next ${P.next}<br>${plural(cnt,'payment')}</span><b>${money(sum)}</b></div></section>`;
}
/* What a category has averaged lately, for one period: up to the last 3 months of transactions */
function usual(k){
 const B=book();if(!B.length)return {};const z=B[0].day,a=Math.max(B.at(-1).day,z-90*DAY),days=(z-a)/DAY+1;if(days<14)return {};
 const u={};B.forEach(t=>{if(t.ct&&t.s!=='of'&&t.day>=a)u[t.cat]=(u[t.cat]||0)+t.a;});for(const c in u)u[c]*=365/PER[k].y/days;return u;
}
const goalStr=(g,k)=>g?String(+goalIn(g,k).toFixed(2)):'';
/* Take what has been typed; goals that weren't touched keep their exact amount */
function goalsTyped(){
 const b=S.bd;
 for(const k in b.s){const v=b.s[k].trim();if(v===goalStr(b.g[k],b.p))continue;if(!v){delete b.g[k];continue;}const a=amountOf(v);if(isNaN(a))return `${catName(k)} needs an amount like 85 or 85.50.`;if(a)b.g[k]={k,a,p:b.p};else delete b.g[k];}
 b.s={};return '';
}
function vBudget(){
 const b=S.bd,u=usual(b.p),reg={};live().forEach(p=>{const c=payCat(p);reg[c]=(reg[c]||0)+per(p,b.p);});
 return bar('Budgets')+`<p class="hint" style="margin-bottom:12px">Fill in the ones you want and leave the rest blank.</p>${seg('bper',Object.entries(PER).map(([k,p])=>[k,p.n]),b.p)}${S.err?`<p class="err" role="alert" style="margin-top:12px">${esc(S.err)}</p>`:''}
 <div class="card list" style="margin-top:12px">${b.order.map(k=>{const n=catName(k),h=[u[k]>0&&`Usually ${money(u[k])}`,reg[k]>0&&`${money(reg[k])} is regular`].filter(Boolean);return `<label class="row"><span class="t"><b class="n">${esc(n)}</b>${h.map(x=>`<small>${x}</small>`).join('')}</span><span class="amt gin">$<input id="goal-${esc(k)}" data-goal="${esc(k)}" inputmode="decimal" autocomplete="off" placeholder="0" aria-label="${esc(n)} budget each ${PER[b.p].each}" value="${esc(b.s[k]??goalStr(b.g[k],b.p))}"></span></label>`;}).join('')}</div>${dock('Save budgets','goalsave')}`;
}
async function goalSave(){
 const e=goalsTyped();if(e)return fail(e);
 if(!await saveCfg({goals:Object.values(S.bd.g)}))return fail('Could not save. This device may be out of space.');
 back();toast('Budgets saved');
}

/* ---------- Spent: a pie of the biggest categories, with every category behind it ---------- */
/* Five colours. Each category asks for the same one every time, so it rarely changes between periods. */
function pieColors(G){
 const all=groups(book().filter(t=>t.ct),'cat').map(g=>g.k),used=new Set(),C={};
 G.slice(0,5).forEach(g=>{let c=all.indexOf(g.k)%5;while(used.has(c))c=(c+1)%5;used.add(c);C[g.k]=`var(--p${c})`;});return C;
}
function pie(P,T){
 if(P.length===1)return `<svg class="pie" viewBox="-50 -50 100 100" aria-hidden="true"><circle r="48" style="fill:${P[0].c}"/></svg>`;
 let a=0;const at=x=>`${(48*Math.sin(x*2*Math.PI)).toFixed(2)} ${(-48*Math.cos(x*2*Math.PI)).toFixed(2)}`;
 return `<svg class="pie" viewBox="-50 -50 100 100" aria-hidden="true">${P.map(p=>{const b=a+p.v/T,d=`M0 0L${at(a)}A48 48 0 ${b-a>.5?1:0} 1 ${at(b)}z`;a=b;return `<path d="${d}" style="fill:${p.c}"/>`;}).join('')}</svg>`;
}
/* ---------- Income against spending ---------- */
const incomeOf=L=>-sumA(L.filter(t=>t.cat==='in'));
function versus(L,T,W){
 const I=incomeOf(L),any=L.some(t=>t.a<0&&!t.r),max=Math.max(I,T,1),d=I-T,w=v=>v>0?Math.max(1.5,v/max*100):0;
 return `<div class="vs"><button class="vsr" id="vsin" data-act="income" ${any?'':'disabled'}><span>Income${any?icon('fwd'):''}</span><b>${money(I)}</b></button><div class="vsb" aria-hidden="true"><i style="width:${w(I)}%"></i><u style="width:${w(T)}%"></u></div><div class="vsr"><span>Spent</span><b>${money(T)}</b></div>
 ${any?`<p class="vsd ${d<0?'over':''}">${d<0?`${money(-d)} more spent than came in`:`${money(d)} left over`}${W>0?', before Unsorted':''}</p>`:'<p class="vsd">No money in yet. Import the account your pay goes into.</p>'}</div>`;
}
/* Who the money came from, with a way to say it was only moved from another of your accounts */
function vIncome(){
 const R=homeRange(),L=inRange(R).filter(t=>t.a<0&&['in','x','ig'].includes(t.cat)),G=new Map();
 L.forEach(t=>{const g=G.get(t.key)||{k:t.key,n:nice(t.n),v:0,i:0,c:0,ig:0,o:new Set()};g.c++;if(t.cat==='ig')g.ig++;else g.v-=t.a;if(t.cat==='in')g.i-=t.a;if(t.cat==='x')g.o.add(acct(t.other)?t.other:'');G.set(t.key,g);});
 const A=[...G.values()].sort((a,b)=>b.v-a.v);
 return bar('Income')+`<div class="card sum"><div class="lbl" style="margin-top:0">${esc(rangeName(R))}</div><div class="big" style="margin-bottom:0">${money(incomeOf(L))}</div></div>
 <p class="hint" style="margin-bottom:12px">Tap Transfer on any money that came from your own accounts and pick which one. SNOUT then matches both sides, so neither counts. Open the payments to change just one, or ignore it.</p>
 ${A.length?A.map((g,i)=>{const on=S.isee===g.k,T=on?L.filter(t=>t.key===g.k):[];return `<div class="card"><div class="real" style="border:0;padding:0 0 10px"><span><b class="n" style="font:600 16px var(--body);white-space:normal;overflow-wrap:anywhere">${esc(g.n)}</b><button class="see" id="isee-${i}" data-act="isee" data-k="${esc(g.k)}" aria-expanded="${on}"><span>${plural(g.c,'payment')}${g.ig?`, ${g.ig===g.c?'':g.ig+' '}ignored`:''}</span>${icon('fwd')}</button></span><b>${money(g.v)}</b></div>${on?`<div class="seen">${T.slice(0,100).map(t=>txRow(t).replace('<small>',`<small>${esc(acct(t.acct)?.name||'No account')} · `)).join('')}</div>`:''}<div class="seg" role="group" aria-label="${esc(g.n)}">${[['in','Income'],['x',g.i<=0&&g.o.size===1&&acct([...g.o][0])?'From '+esc(acct([...g.o][0]).name):'Transfer']].map(([k,n])=>`<button id="inc-${i}-${k}" data-act="incset" data-k="${k}|${esc(g.k)}" aria-pressed="${g.c>g.ig&&(g.i>0)===(k==='in')}">${n}</button>`).join('')}</div></div>`;}).join(''):'<div class="empty">No money in for this time.</div>'}`;
}
/* One category: spent as the bar, its budget as the thin line under it, both on the same scale */
function catRow(g,c,max){
 const w=v=>v>0?Math.min(100,Math.max(1.5,v/max*100)):0,over=g.b&&g.v-g.b>.005;
 return `<button class="row acc" data-act="hcat" data-k="${esc(g.k)}"><span class="top"><span>${esc(g.n)}${g.c?` <small style="display:inline;font-weight:400">${g.c}</small>`:''}</span><span class="v">${money(g.v)}</span></span><span class="track"><i style="width:${w(g.v)}%;background:${c}"></i></span>${g.b?`<span class="bl ${over?'over':''}" style="width:${w(g.b)}%"></span>`:''}${g.b||g.u?`<span class="under"><span class="${over?'over':''}">${g.b?(over?`${money(g.v-g.b)} over ${money(g.b)}`:`${money(g.b-Math.max(0,g.v))} left of ${money(g.b)}`):''}</span><span>${g.u?`Avg ${money(g.u)}`:''}</span></span>`:''}</button>`;
}
/* ---------- Budget profiles: Standard, or buckets that each get a share of average income ---------- */
const PROF={
 std:{n:'Standard',d:'Every category, with your own budgets'},
 bare:{n:'Barefoot',d:'60% Daily Expenses, 10% Splurge, 10% Smile, 20% Fire Extinguisher',B:[
  ['day','Daily Expenses',60,'Bills and everyday living'],['spl','Splurge',10,'Short-term fun'],['smi','Smile',10,'Holidays and longer-term goals'],['fir','Fire Extinguisher',20,'Paying off debt and saving']],
  C:{eat:'spl',sho:'spl',sub:'spl',fun:'spl',gif:'spl',tra:'smi',loa:'fir',sav:'fir'},own:[['spl',/booze|beer|wine|alcohol|drink|coffee|takeaway|treat|hobb|game/i],['smi',/holiday|trip|travel|wedding/i],['fir',/debt|saving|invest|emergency/i]]},
 fifty:{n:'50/30/20',d:'50% needs, 30% wants, 20% savings and debt',B:[
  ['nee','Needs',50,'What you have to pay'],['wan','Wants',30,'What you choose to spend'],['sav','Savings and debt',20,'Paying off debt and saving']],
  C:{eat:'wan',sho:'wan',sub:'wan',fun:'wan',gif:'wan',tra:'wan',loa:'sav',sav:'sav'},own:[['wan',/booze|beer|wine|alcohol|drink|coffee|takeaway|treat|hobb|game|holiday|trip|travel|wedding/i],['sav',/debt|saving|invest|emergency/i]]}
};
const profK=()=>PROF[cfg().prof]?.B?cfg().prof:'std';
const pset=(k=profK())=>cfg().psets?.[k]||{};
/* Which bucket a category sits in: your choice, then the profile's, else the first bucket */
const bucketOf=(c,k=profK())=>{const Q=PROF[k],ok=b=>Q.B.some(x=>x[0]===b),m=pset(k).m?.[c];return ok(m)?m:Q.C[c]||Q.own.find(([,x])=>c.startsWith('u')&&x.test(catName(c)))?.[0]||Q.B[0][0];};
const lately=()=>{const B=book();if(!B.length)return null;const z=B[0].day,a=Math.max(B.at(-1).day,z-90*DAY),days=(z-a)/DAY+1;return days<14?null:{L:B.filter(t=>t.day>=a&&t.s!=='of'),days};};
const avgIncome=k=>{const l=lately();return l?Math.max(0,incomeOf(l.L))*365/PER[k].y/l.days:0;};
const profIncome=(k=S.per)=>{const i=pset().inc;return i?.a>0&&PER[i.p]?i.a*PER[i.p].y/PER[k].y:avgIncome(k);};
/* Spending by bucket. Money moved into an account set aside for a bucket counts when it's moved, so spending from that account isn't counted again. */
function bucketSum(L){
 const A=pset().a||{},out=new Map(PROF[profK()].B.map(b=>[b[0],{v:0,s:new Map()}])),at=id=>acct(id)&&out.has(A[id])?A[id]:'';
 const add=(b,k,n,a)=>{const o=out.get(b),x=o.s.get(k)||{k,n,v:0,c:0};x.v+=a;x.c++;o.v+=a;o.s.set(k,x);};
 L.forEach(t=>{
  if(t.ct&&!at(t.acct))add(bucketOf(t.cat),t.cat,catName(t.cat),t.a);
  else if(t.cat==='x'&&at(t.other)&&at(t.acct)!==at(t.other))add(at(t.other),'@'+t.other,`${acct(t.other).name} (moved)`,t.a);
 });
 return out;
}
/* The payments behind one line in a bucket */
const subTx=k=>{const A=pset().a||{},on=id=>!!acct(id)&&PROF[profK()].B.some(b=>b[0]===A[id]);return inRange(homeRange()).filter(t=>k[0]==='@'?t.cat==='x'&&t.other===k.slice(1)&&A[t.acct]!==A[t.other]:t.ct&&t.cat===k&&!on(t.acct));};
function bucketData(L){
 const now=bucketSum(L),l=lately(),was=l&&bucketSum(l.L),f=l?365/PER[S.per].y/l.days:0,inc=profIncome();
 return PROF[profK()].B.map(([k,n,pct,d],i)=>{
  const x=now.get(k),w=was?.get(k),s=new Map(x.s);w?.s.forEach((o,c)=>{if(!s.has(c))s.set(c,{...o,v:0,c:0});});
  return {k,n,d,pct,c:`var(--p${i})`,v:x.v,b:inc*pct/100,u:w&&w.v>0?w.v*f:0,sub:[...s.values()].map(o=>({...o,b:0,u:w?.s.get(o.k)?.v>0?w.s.get(o.k).v*f:0})).sort((a,b)=>b.v-a.v||b.u-a.u)};
 });
}
function bucketList(D){
 const inc=profIncome(),own=pset().inc?.a>0,max=Math.max(1,...D.map(g=>Math.max(g.v,g.b))),open=S.bkt;
 return `<div class="goals"><p class="hint" style="margin:4px 0">${inc>0?`The thin line is each bucket's share of ${own?'your':'average'} income, ${money(inc)} a ${S.per==='f'?'fortnight':PER[S.per].each}.`:'Buckets get their budget from your average income. Import the account your pay goes into, or type your income under Edit buckets.'}</p>${D.map(g=>{const on=open===g.k,row=catRow({...g,c:0},g.c,max).replace('data-act="hcat"',`data-act="bkt" id="bkt-${g.k}" aria-expanded="${on}"`).replace(`<span>${esc(g.n)}</span>`,`<span class="bn">${esc(g.n)} <small style="display:inline;font-weight:400">${g.pct}%</small>${icon('fwd')}</span>`);
  return row+(on?`<div class="subs"><p class="hint">${g.d}</p>${g.sub.length?g.sub.map(o=>{const show=S.bsub===o.k,L=show?subTx(o.k):[];return catRow(o,g.c,max).replace('data-act="hcat"',`data-act="bsub" aria-expanded="${show}"`).replace(`<span>${esc(o.n)}`,`<span class="bn">${esc(o.n)}${icon('fwd')}`)+(show?`<div class="seen">${L.length?L.slice(0,50).map(t=>txRow(t)).join(''):'<p class="hint" style="padding:10px 0">No payments in this time.</p>'}${L.length>50?`<p class="hint">Showing the latest 50 of ${L.length}.</p>`:''}</div>`:'');}).join(''):'<p class="hint">Nothing here yet.</p>'}</div>`:'');}).join('')}</div>`;
}
const profBtn=()=>`<button class="chip pbtn" id="prof" data-act="prof" aria-haspopup="dialog">${PROF[profK()].n}${icon('fwd')}</button>`;
function drawProf(){
 $sheet.innerHTML=`<div class="shade" data-act="shut"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="Budget profile"><div class="sec" style="margin:0 0 6px"><h2>Budget profile</h2><button class="lnk" data-act="shut">Cancel</button></div>${Object.entries(PROF).map(([k,q])=>`<button class="row" id="pf-${k}" data-act="profset" data-k="${k}" aria-pressed="${k===profK()}"><span class="t"><b class="n" ${k===profK()?'style="color:var(--accent)"':''}>${q.n}${k===profK()?' ✓':''}</b><small>${q.d}</small></span></button>`).join('')}<p class="hint" style="margin-top:10px">Switching only changes this view. Your categories and budgets stay as they are.</p></div>`;
}
function vBuckets(){
 const b=S.bk,k=profK(),Q=PROF[k],opt=v=>Q.B.map(x=>`<option value="${x[0]}" ${v===x[0]?'selected':''}>${x[1]}</option>`).join(''),avg=avgIncome(S.per),A=store.accts();
 return bar(Q.n+' buckets')+`${S.err?`<p class="err" role="alert">${esc(S.err)}</p>`:''}<label class="f"><span class="lbl">Income each ${PER[S.per].each}</span><span class="amt">$<input id="binc" data-bk="inc" inputmode="decimal" autocomplete="off" placeholder="${avg.toFixed(2)}" value="${esc(b.inc)}"></span><span class="hint">Leave blank to use your average over the last 3 months${avg>0?`, ${money(avg)}`:''}.</span></label>
 <div class="sec"><h2>Categories</h2></div><div class="card list">${catList().map(c=>`<label class="row"><span class="t"><b class="n">${esc(c.name)}</b></span><select class="t-in bsel" id="bm-${esc(c.k)}" data-bm="${esc(c.k)}" aria-label="Bucket for ${esc(c.name)}">${opt(b.m[c.k])}</select></label>`).join('')}</div>
 ${A.length?`<div class="sec"><h2>Accounts</h2></div><p class="hint" style="margin-bottom:12px">If an account is only for one bucket, like holiday savings, choose it here. Money you move into it then counts towards that bucket, and spending from it isn't counted twice.</p><div class="card list">${A.map(a=>`<label class="row"><span class="t"><b class="n">${dot(a)}${esc(a.name)}</b></span><select class="t-in bsel" id="ba-${esc(a.id)}" data-ba="${esc(a.id)}" aria-label="Bucket for ${esc(a.name)}"><option value="">Everyday</option>${opt(b.a[a.id])}</select></label>`).join('')}</div>`:''}${dock('Save buckets','bsave')}`;
}
async function bucketSave(){
 const b=S.bk,k=profK(),t=b.inc.trim(),a=t?amountOf(t):0;if(isNaN(a))return fail('Income needs to be an amount like 1500.');
 const inc=a>0?(t===b.was?pset().inc:{a,p:S.per}):null;
 if(!await saveCfg({psets:{...cfg().psets,[k]:{m:b.m,a:Object.fromEntries(Object.entries(b.a).filter(x=>x[1])),...(inc&&{inc})}}}))return fail('Could not save. This device may be out of space.');
 back();toast('Buckets saved');
}
function spentBox(R,L){
 let PB='';const T=sumA(L.filter(t=>t.ct)),W=sumA(L.filter(t=>t.wait)),G=groups(L.filter(t=>t.ct),'cat'),pos=G.filter(g=>g.v>0),C=pieColors(pos),PT=pos.reduce((s,g)=>s+g.v,0),rest=pos.slice(5),U=usual(S.per),B=new Map(goals().map(g=>[g.k,goalIn(g)])),
 A=[...G,...[...B.keys()].filter(k=>!G.some(g=>g.k===k)).map(k=>({k,n:catName(k),v:0,c:0}))].map(g=>({...g,b:B.get(g.k)||0,u:U[g.k]>0?U[g.k]:0})),max=Math.max(1,...A.map(g=>Math.max(g.v,g.b))),
 P=[...pos.slice(0,5).map(g=>({n:g.n,v:g.v,c:C[g.k]})),...(rest.length?[{n:rest.length===1?rest[0].n:`${rest.length} others`,v:rest.reduce((s,g)=>s+g.v,0),c:'var(--c5)'}]:[])],pc=v=>{const x=v/PT*100;return x<1?'<1%':Math.round(x)+'%';};
 const D=profK()==='std'?null:bucketData(L);
 if(D){
  const Z=D.filter(g=>g.v>0),ZT=Z.reduce((s,g)=>s+g.v,0);PB=`${Z.length?`<div class="pieb" id="pieb">${pie(Z,ZT)}<span class="leg">${Z.map(g=>`<span>${dotc(g.c)}<span class="ln">${esc(g.n)}</span><b>${g.v/ZT<.01?'<1%':Math.round(g.v/ZT*100)+'%'}</b></span>`).join('')}</span></div>`:'<p class="hint">Nothing sorted in this time.</p>'}${bucketList(D)}<button class="btn" style="margin-top:12px" data-act="buckets">Edit buckets</button>`;
 }
 return `<section class="card sum"><div class="boxt"><h2 class="boxh">Spent</h2>${profBtn()}</div><div class="lbl" style="margin-top:10px">${esc(rangeName(R))}</div><div class="big">${money(T)}</div>${W>0?`<p class="hint" style="margin:-6px 0 12px">Plus ${money(W)} still in Unsorted</p>`:''}${versus(L,T,W)}
 ${PB||`${P.length?`<button class="pieb" id="pieb" data-act="pietog" aria-expanded="${S.pieOpen}" aria-label="Spending by category">${pie(P,PT)}<span class="leg">${P.map(p=>`<span>${dotc(p.c)}<span class="ln">${esc(p.n)}</span><b>${pc(p.v)}</b></span>`).join('')}</span></button><button class="lnk pieh" data-act="pietog" tabindex="-1" aria-hidden="true">${S.pieOpen?'Hide categories':'Show every category'}</button>`:'<p class="hint">Nothing sorted in this time.</p>'}${A.length&&(S.pieOpen||!P.length)?`<div class="goals">${A.some(g=>g.b||g.u)?`<p class="hint" style="margin:4px 0">${A.some(g=>g.b)?'The thin line is your budget. ':''}Avg is each ${PER[S.per].each} over the last 3 months.</p>`:''}${A.map(g=>catRow(g,C[g.k]||'var(--c5)',max)).join('')}</div>`:''}<button class="btn" style="margin-top:12px" data-act="budget">${B.size?'Edit budgets':'Set budgets'}</button>`}</section>`;
}

const upNext=()=>live().map(p=>({p,t:nextDate(p)})).filter(x=>x.t!=null).sort((a,b)=>a.t-b.t);
const inDays=t=>{const d=(t-today())/DAY;return d<1?'Today':d===1?'Tomorrow':`In ${d} days`;};
function vNext(){const up=upNext(),n=today();return bar('Next up')+(up.length?`<div class="card list">${up.map(({p,t})=>{const d=(t-n)/DAY;return `<button class="row" data-act="edit" data-k="${esc(p.id)}"><span class="day ${d<1?'now':''}"><b>${fmtD(t,{day:'numeric'})}</b><span>${fmtD(t,{month:'short'})}</span></span><span class="t"><b class="n">${esc(p.name)}</b><small>${inDays(t)} · ${esc(acctName(p))}</small>${howName(p)?`<small>${howName(p)}</small>`:''}</span><span class="v">${money(p.amount)}</span></button>`;}).join('')}</div>`:'<div class="empty">Nothing coming up.</div>');}
function vHome(){
 const P=PER[S.per],L=live(),n=today(),end=windowEnd(S.per);
 let cnt=0,sum=0;L.forEach(p=>{const d=dates(p,n,end).length;cnt+=d;sum+=d*p.amount;});
 const up=upNext();
 const head=`<div class="top"><div class="date">${esc(fmtD(n,{weekday:'long',day:'numeric',month:'long'}))}</div><button class="back" id="gear" data-act="settings" aria-label="Settings">${icon('gear')}</button></div>${LOGO}<p class="slogan">Nose where it goes</p>`;
 const TL=book().filter(t=>t.ct&&t.d.startsWith(lastYm())),ts=sumA(TL),tr=sumA(TL.filter(t=>t.reg));
 const spend=TL.length?`<button class="mbtn" style="display:block" data-act="spend"><span class="lbl">Spent in ${esc(ymName(lastYm(),{month:'long'}))}</span><span class="big" style="display:block;color:var(--fg);font-size:34px;margin-bottom:8px">${money(ts)}</span><span class="split"><i style="flex:${Math.max(0,tr)}"></i><u style="flex:${Math.max(0,ts-tr)}"></u></span><span style="display:flex;justify-content:space-between;gap:10px"><span>${dotc('var(--c0)')}Regular ${money(tr)}</span><span>${dotc('var(--c2)')}Not regular ${money(ts-tr)}</span></span></button>`:'';
 const menu=`<div class="menu">${spend||`<button class="mbtn" data-act="spend">${icon('pie')}<span><b>Spending</b><span>See where all your money goes</span></span></button>`}${unBtn(book().filter(t=>t.wait&&t.d.startsWith(lastYm())))}<button class="mbtn" data-act="payments">${icon('list')}<span><b>Payments</b><span>${store.pays().length?plural(store.pays().length,'recurring payment'):'Regular bills and subscriptions'}</span></span></button>${up.length?`<button class="mbtn" data-act="next">${icon('cal')}<span><b>Next up</b><span>${esc(up[0].p.name)}, ${inDays(up[0].t).toLowerCase()}</span></span></button>`:''}<button class="mbtn" data-act="accounts">${icon('card')}<span><b>Accounts</b><span>${store.accts().length?plural(store.accts().length,'account'):'Where the money comes from'}</span></span></button><button class="mbtn" data-act="import">${icon('pdf')}<span><b>Import</b><span>Transactions from your bank</span></span></button></div>`;
 if(!store.pays().length&&!book().length&&!goals().length)return head+`<div class="card empty"><b>This little piggy is empty</b>Add your rent, power, phone or subscriptions and SNOUT works out what they cost you each week, 2 weeks, month and year. Or import a CSV from your bank and it finds them for you.</div>${menu}`;
 const R=homeRange(),RL=inRange(R),old=book().at(-1);
 return head+perSeg()+`${old?`<div class="mon hmon"><button class="back" id="hprev" data-act="hper" data-k="-1" aria-label="Earlier" ${old.day>=R[0]?'disabled':''}>${icon('back')}</button><b>${esc(rangeName(R))}</b><button class="back" id="hnext" data-act="hper" data-k="1" aria-label="Later" ${S.hp>=0?'disabled':''}>${icon('fwd')}</button></div>`:'<div style="height:12px"></div>'}${old?spentBox(R,RL):asideBox(cnt,sum)}${menu}`;
}
function vPayments(){
 const all=store.pays(),chips=[['all','All']],seen=new Set(['all']),cc=all.filter(p=>p.how==='cc'),oneCard=cc.length&&new Set(cc.map(p=>p.acct)).size===1&&isCard(acct(cc[0].acct));
 for(const by of ['acct','how'])all.forEach(p=>{const [k,n]=PBY[by](p);if(!seen.has(k)&&k!=='how:'&&!(k==='how:cc'&&oneCard)){seen.add(k);chips.push([k,n]);}});
 const hit=(p,f)=>f==='all'||['acct','how','cat'].some(b=>PBY[b](p)[0]===f);
 if(!all.some(p=>hit(p,S.filter))||(S.filter==='how:cc'&&oneCard))S.filter='all';
 if(!seen.has(S.filter))chips.push([S.filter,S.filter==='how:'?'Not set':PBY.cat(all.find(p=>hit(p,S.filter)))[1]]);
 const L=all.filter(p=>hit(p,S.filter));
 const nd=new Map(L.map(p=>[p,nextDate(p)??Infinity]));
 L.sort((a,b)=>(!!a.paused-!!b.paused)||(S.sort==='amt'?yearly(b)-yearly(a):S.sort==='name'?String(a.name).localeCompare(String(b.name)):nd.get(a)-nd.get(b)));
 const P=PER[S.per],on=L.filter(p=>!p.paused);
 if(!all.length)return bar('Payments')+`<div class="empty"><b>No payments yet</b>Add the first one below.</div><button class="btn pri" id="addpay" data-act="new">+ Add payment</button>`;
 return bar('Payments')+`<button class="btn pri" style="margin-bottom:14px" id="addpay" data-act="new">+ Add payment</button>`+perSeg()+`<div class="chips" role="group" aria-label="Account">${chips.map(([k,n])=>`<button class="chip" id="filter-${esc(k)}" data-act="filter" data-k="${esc(k)}" aria-pressed="${k===S.filter}">${esc(n)}</button>`).join('')}</div>
 <div class="card real" style="padding:14px"><span>${plural(on.length,'payment')}, each ${P.each}</span><b>${money(total(on))}</b></div>
 <div class="sec"><h2>Sort by</h2></div>${seg('sort',[['due','Next due'],['amt','Biggest'],['name','Name']],S.sort)}
 ${L.length?`<div class="card list" style="margin-top:12px">${L.map(p=>`<button class="row ${p.paused?'off':''}" data-act="edit" data-k="${esc(p.id)}"><span class="t"><b class="n">${esc(p.name)}</b><small>${dot(acct(p.acct))}${esc(acctName(p))}${howName(p)?' · '+howName(p):''}</small><small>${p.paused?'Paused':'Next '+(nd.get(p)<Infinity?fmtD(nd.get(p),{weekday:'short',day:'numeric',month:'short'}):'date not set')}</small></span><span class="r"><span class="v">${money(per(p))}</span><small>${money(p.amount)} ${(FREQ[p.freq]?.n||'').toLowerCase()}</small></span></button>`).join('')}</div>`:'<div class="empty">No payments from this account.</div>'}`;
}
function vPay(){
 const d=S.draft,A=store.accts(),isNew=d.acct==='new'||!A.length;
 return bar(d.id?'Edit payment':'Add payment')+`<form id="form" novalidate>
 <label class="f"><span class="lbl">What is it for?</span><input class="t-in" id="name" data-f="name" maxlength="60" placeholder="e.g. Power" autocomplete="off" value="${esc(d.name)}"></label>
 <label class="f"><span class="lbl">Amount</span><span class="amt">$<input id="amount" data-f="amount" inputmode="decimal" placeholder="0.00" autocomplete="off" value="${esc(d.amount)}"></span></label>
 <div class="f"><span class="lbl">How often</span><div class="chips" style="margin:0" role="group" aria-label="How often">${Object.entries(FREQ).map(([k,f])=>`<button type="button" class="chip" id="freq-${k}" data-act="freq" data-k="${k}" aria-pressed="${d.freq===k}">${f.n}</button>`).join('')}</div></div>
 <label class="f"><span class="lbl">Next payment date</span><input class="t-in" type="date" id="date" data-f="date" value="${esc(d.date)}"></label>
 ${A.length?`<label class="f"><span class="lbl">Paid from</span><select class="t-in" id="acct" data-f="acct"><option value="">Choose an account</option>${A.map(a=>`<option value="${esc(a.id)}" ${d.acct===a.id?'selected':''}>${esc(a.name)}</option>`).join('')}<option value="new" ${d.acct==='new'?'selected':''}>+ New account</option></select></label>`:''}
 ${isNew?`<label class="f"><span class="lbl">${A.length?'New account name':'Paid from'}</span><input class="t-in" id="newAcct" data-f="newAcct" maxlength="40" placeholder="e.g. Bills account" autocomplete="off" value="${esc(d.newAcct)}"></label>`:''}
 <div class="f"><span class="lbl">How is it paid?</span><div class="chips" style="margin:0" role="group" aria-label="How it is paid">${Object.entries(HOW).map(([k,n])=>`<button type="button" class="chip" id="how-${k}" data-act="how" data-k="${k}" aria-pressed="${d.how===k}">${n}</button>`).join('')}</div></div>
 <div class="f"><span class="lbl">Category</span>${catBtn('catpay','pay',d.cat,guessCat(d.name)?'Automatic':'None')}</div>
 ${S.err?`<p class="err" role="alert">${esc(S.err)}</p>`:''}</form>
 ${d.id?`<div class="end">${S.confirm?`<p class="hint">Delete ${esc(d.name)||'this payment'} for good?</p><div class="two"><button class="btn" data-act="noconfirm">Keep</button><button class="btn dng" data-act="delpay">Delete</button></div>`:`<button class="btn" data-act="movepay">It's a transfer</button><button class="btn" data-act="pause">${d.paused?'Resume payment':'Pause payment'}</button><button class="btn dngo" data-act="confirm">Delete payment</button>`}</div>`:''}
 ${dock('Save payment','savepay')}`;
}
function vAccounts(){
 const A=store.accts(),L=live(),P=PER[S.per];
 return bar('Accounts')+(A.length?perSeg()+`<div class="card list" style="margin-top:12px">${A.map(a=>{const m=L.filter(p=>p.acct===a.id);return `<button class="row" data-act="editacct" data-k="${esc(a.id)}"><span class="t"><b class="n">${dot(a)}${esc(a.name)}</b><small>${plural(m.length,'payment')}</small></span><span class="r"><span class="v">${money(total(m))}</span><small>each ${P.each}</small></span></button>`;}).join('')}</div><p class="hint">This is what each account needs so its payments are covered.</p>`:'<div class="empty"><b>No accounts yet</b>Add the bank accounts or cards your payments come from.</div>')+dock('+ Add account','newacct');
}
function vAcct(){
 const d=S.draft,n=store.pays().filter(p=>p.acct===d.id).length,tn=book().filter(t=>t.acct===d.id).length;
 return bar(d.id?'Edit account':'Add account')+`<form id="form" novalidate><label class="f"><span class="lbl">Account name</span><input class="t-in" id="name" data-f="name" maxlength="40" placeholder="e.g. Bills account" autocomplete="off" value="${esc(d.name)}"></label>
 <div class="f"><span class="lbl">Colour</span><div class="chips" style="margin:4px 0;gap:12px">${['Green','Blue','Pink','Red','Purple','Grey'].map((c,i)=>`<button type="button" class="sw" id="color-${i}" data-act="color" data-k="${i}" aria-label="${c}" aria-pressed="${+d.color===i}" style="background:var(--c${i})"></button>`).join('')}</div></div>
 <div class="f"><span class="lbl">What kind?</span>${seg('kind',[['0','Bank account'],['1','Credit card']],isCard(d)?'1':'0')}</div>
 ${S.err?`<p class="err" role="alert">${esc(S.err)}</p>`:''}</form>
 ${d.id&&tn&&S.confirm!==true?`<div class="end">${S.confirm==='tx'?`<p class="hint">Remove all ${plural(tn,'transaction')} imported for this account? You can import the file again later.</p><div class="two"><button class="btn" data-act="noconfirm">Keep</button><button class="btn dng" data-act="deltx">Remove</button></div>`:`<button class="btn" data-act="asktx">Remove ${plural(tn,'imported transaction')}</button>`}</div>`:''}
 ${d.id&&S.confirm!=='tx'?`<div class="end">${S.confirm?`<p class="hint">Delete this account?${n?` ${plural(n,'payment')} will stay in SNOUT under “No account”.`:''}${tn?` So will ${plural(tn,'imported transaction')}, unless you remove those first.`:''}</p><div class="two"><button class="btn" data-act="noconfirm">Keep</button><button class="btn dng" data-act="delacct">Delete</button></div>`:'<button class="btn dngo" data-act="confirm">Delete account</button>'}</div>`:''}${dock('Save account','saveacct')}`;
}
/* ---------- Import ---------- */
/* Bank account and card numbers are never stored whole */
const mask=t=>t.replace(/\b\d{2}[- ]\d{4}[- ]\d{7}[- ]\d{2,3}\b/g,m=>'(account ending '+m.replace(/\D/g,'').slice(-5)+')').replace(/\b(?:\d{4}[- ]?){3}\d{1,4}\b/g,m=>'(card ending '+m.replace(/\D/g,'').slice(-4)+')');
const norm=s=>String(s).toLowerCase().replace(/[^a-z0-9]/g,'');
function vImport(){
 const m=S.imp||(S.imp={stage:'pick'});if(m.stage==='csv')return vCsv(m);
 return bar('Import')+`${m.err?`<p class="err" role="alert">${esc(m.err)}</p>`:''}<p>Download your transactions from your bank's website as <b>CSV</b> files, 3 months or more. Choose every account and card at once.</p>
 <label class="btn pri drop">Choose CSV files<input class="sr" type="file" id="csvs" accept=".csv,.txt,text/csv,text/plain,text/comma-separated-values,application/vnd.ms-excel" multiple></label><p class="hint" style="margin-top:12px">Files are read on this device. Nothing is uploaded.</p>`;
}
/* ---------- Backup: everything in one file ---------- */
const backupText=()=>JSON.stringify({app:'snout',v:1,saved:new Date().toISOString(),items:store.items});
const backupName=()=>`snout-backup-${iso(today())}.json`;
const counts=I=>{const V=Object.values(I),n=V.filter(x=>x.kind==='tx').reduce((s,d)=>s+d.tx.length,0);return `${plural(V.filter(x=>x.kind==='pay').length,'regular payment')}, ${plural(V.filter(x=>x.kind==='acct').length,'account')} and ${plural(n,'transaction')}`;};
const lastBackup=()=>{try{return parse(localStorage.getItem(BKEY));}catch(e){return NaN;}};
const backupAge=()=>{if(!Object.keys(store.items).length)return 'Restore from a file';const t=lastBackup();return isNaN(t)?'Not backed up yet':'Last saved '+fmtD(t,{day:'numeric',month:'short',year:'numeric'});};
function vBackup(){
 const has=Object.keys(store.items).length,b=S.restore;
 if(b)return bar('Restore')+`<div class="card"><p style="margin:0">This backup from ${esc(b.when)} has ${counts(b.items)}.</p></div>${has?`<p class="err">It replaces everything in SNOUT now: ${counts(store.items)}.</p>`:''}<div class="two"><button class="btn" data-act="norestore">Cancel</button><button class="btn ${has?'dng':'pri'}" data-act="dorestore">${has?'Replace':'Restore'}</button></div>`;
 return bar('Back up')+`<p class="note">SNOUT keeps everything in this browser on this device. If you clear your browser data or lose your phone, it's gone, so save a backup now and then.</p>${S.err?`<p class="err" role="alert">${esc(S.err)}</p>`:''}
 ${has?`<div class="card"><p style="margin:0 0 14px">Saves ${counts(store.items)}, plus your categories and budgets, to one file. ${esc(backupAge())}.</p><button class="btn pri" data-act="savebackup">Save backup file</button></div><p class="hint" style="margin-bottom:20px">The file holds your transactions, so keep it somewhere private.</p>`:''}
 <div class="sec"><h2>Restore</h2></div><p class="hint" style="margin-bottom:12px">Use a backup from this app, from another device or from SNOUT in Claude.</p><label class="btn drop">Choose backup file<input class="sr" type="file" id="restore" accept=".json,application/json"></label>`;
}
function saveBackup(){
 const u=URL.createObjectURL(new Blob([backupText()],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download=backupName();a.click();setTimeout(()=>URL.revokeObjectURL(u),10000);
 try{localStorage.setItem(BKEY,iso(today()));}catch(e){}render();toast('Backup file saved');
}
/* Keep only what SNOUT understands from a backup file */
function clean(I){
 const out=Object.create(null),str=(v,n=80)=>typeof v==='string'?v.slice(0,n):'',how=v=>Object.hasOwn(HOW,v)?v:'',day=d=>!isNaN(parse(d));
 for(const x of Object.values(I)){
  const id=str(x?.id,120);if(!/^[\w-]+$/.test(id)||id==='__proto__')continue;
  if(x.kind==='acct'&&str(x.name))out[id]={id,kind:'acct',name:str(x.name,40),color:(+x.color||0)%6,...(typeof x.card==='boolean'&&{card:x.card}),...(str(x.feed)&&day(x.feedFrom)&&{feed:str(x.feed),feedFrom:x.feedFrom,...(day(x.feedTo)&&{feedTo:x.feedTo})}),...(Array.isArray(x.refs)&&{refs:x.refs.filter(v=>/^\d{4,5}$/.test(v)).slice(0,20)})};
  else if(x.kind==='pay'&&str(x.name)&&+x.amount>0&&Object.hasOwn(FREQ,x.freq)&&day(x.date))out[id]={id,kind:'pay',name:str(x.name,60),amount:+x.amount,freq:x.freq,date:x.date,acct:str(x.acct),paused:!!x.paused,how:how(x.how),cat:str(x.cat),key:str(x.key),fix:!!x.fix,...(x.ok&&{ok:1})};
  else if(x.kind==='tx'&&Array.isArray(x.tx))out[id]={id,kind:'tx',acct:str(x.acct),ym:str(x.ym,7),tx:x.tx.filter(t=>t&&day(t.d)&&Number.isFinite(t.a)&&str(t.n)&&str(t.i)).map(t=>{const o={i:str(t.i),d:t.d,a:t.a,n:str(t.n),h:how(t.h)};if(str(t.y))o.y=str(t.y);if(str(t.c))o.c=str(t.c);if(how(t.o))o.o=t.o;if(t.r)o.r=1;if(t.one)o.one=1;if(str(t.to))o.to=str(t.to);if(str(t.f))o.f=str(t.f);if(t.s==='ig'||t.s==='of')o.s=t.s;return o;})};
  else if(x.kind==='cfg'&&id==='cfg')out.cfg={id,kind:'cfg',cats:(Array.isArray(x.cats)?x.cats:[]).filter(c=>str(c?.k)&&str(c.n)).map(c=>({k:str(c.k),n:str(c.n,30)})),rules:(Array.isArray(x.rules)?x.rules:[]).filter(q=>str(q?.k)).map(q=>({k:str(q.k),...(str(q.c)&&{c:str(q.c)}),...(how(q.h)&&{h:q.h}),...(['in','x'].includes(q.i)&&{i:q.i})})),fav:(Array.isArray(x.fav)?x.fav:[]).filter(v=>str(v)),csort:x.csort==='az'?'az':'n',ssort:['c','az'].includes(x.ssort)?x.ssort:'v',...(CUT[x.cut?.p]&&{cut:{p:x.cut.p,...(day(x.cut.d)&&{d:x.cut.d})}}),prof:PROF[x.prof]?x.prof:'std',psets:Object.fromEntries(Object.keys(PROF).filter(k=>PROF[k].B&&x.psets?.[k]).map(k=>{const q=x.psets[k],mp=o=>Object.fromEntries(Object.entries(o&&typeof o==='object'?o:{}).filter(([a,b])=>str(a)&&PROF[k].B.some(z=>z[0]===b)));return [k,{m:mp(q.m),a:mp(q.a),...(+q.inc?.a>0&&Object.hasOwn(PER,q.inc.p)&&{inc:{a:+q.inc.a,p:q.inc.p}})}];})),goals:(Array.isArray(x.goals)?x.goals:[]).filter(g=>str(g?.k)&&+g.a>0&&Object.hasOwn(PER,g.p)).map(g=>({k:str(g.k),a:+g.a,p:g.p})),links:(Array.isArray(x.links)?x.links:[]).filter(l=>str(l?.k)&&str(l.f)&&str(l.to)).map(l=>({k:str(l.k),f:str(l.f),a:+l.a||0,to:str(l.to),...(l.in&&{in:1})})),no:(Array.isArray(x.no)?x.no:[]).filter(v=>typeof v==='string')};
 }
 return {...out};
}
async function readBackup(f){
 S.err='';try{const b=JSON.parse(await f.text());if(b?.app!=='snout'||!b.items)throw 0;const items=clean(b.items);if(!Object.keys(items).length)throw 0;const t=parse(String(b.saved).slice(0,10));S.restore={items,when:isNaN(t)?'an unknown date':fmtD(t,{day:'numeric',month:'long',year:'numeric'})};}
 catch(e){S.err="That isn't a SNOUT backup file.";}
 render();
}
function doRestore(){
 const old=store.items;store.items=S.restore.items;store.rev++;
 if(!store.local()){store.items=old;store.rev++;S.restore=null;return fail("That backup doesn't fit in this browser's storage. Nothing was changed.");}
 store.keepSafe();S.restore=null;S.sp.ym='';back();toast('Backup restored');
}
/* ---------- Live feeds: read from Akahu through your own private relay (see /feed) ---------- */
const FKEY='snout.feed',DEPLOY='https://deploy.workers.cloudflare.com/?url=https://github.com/Peshnz/SNOUT/tree/main/feed';
let feed={};try{feed=JSON.parse(localStorage.getItem(FKEY)||'{}')||{};}catch(e){}
const saveFeed=p=>{feed={...feed,...p};try{localStorage.setItem(FKEY,JSON.stringify(feed));return true;}catch(e){return false;}};
const fed=()=>store.accts().filter(a=>a.feed);
const FERR={code:"The connection code doesn't match. Copy it into Cloudflare again as SNOUT_CODE.",setup:'The relay is missing one of its three values. Check them in Cloudflare.','akahu-token':"Akahu didn't accept the tokens. Check them in Cloudflare.",akahu:"Akahu isn't answering right now. Try again soon."};
async function relay(path,method='GET'){
 let q;try{q=await fetch(feed.url+path,{method,headers:{Authorization:'Bearer '+feed.code},cache:'no-store'});}catch(e){throw {say:"Couldn't reach your relay. Check the address and your connection."};}
 let j=null;try{j=await q.json();}catch(e){}
 if(!q.ok||!j)throw {say:FERR[j?.error]||"That address isn't answering like a SNOUT relay. Check it's right.",code:j?.error};
 return j;
}
const nzDay=t=>{const d=new Date(t);return isNaN(d)?'':d.toLocaleDateString('en-CA',{timeZone:'Pacific/Auckland'});};
const FHOW={'DIRECT DEBIT':'dd','STANDING ORDER':'ap',ATM:'ca',EFTPOS:'dc',PAYMENT:'bp',TRANSFER:'bp','CREDIT CARD':'cc'};
/* One Akahu transaction in SNOUT's shape: money out is positive */
function feedTx(t,card){
 const d=nzDay(t.date),a=Math.round(-t.amount*100)/100,text=String(t.text||''),n=mask(String(t.who||text||'Unknown')).replace(/\s+/g,' ').trim().slice(0,60);
 if(!d||!Number.isFinite(a)||!a||!n)return null;
 const o={d,a,n,h:card?'cc':FHOW[t.type]||'',f:String(t.id)};
 if(a<0&&(/refund|revers/i.test(text)||(card&&!/payment|thank you|transfer|direct debit|autopay|\bpmt\b/i.test(t.type+' '+text))))o.r=1;
 return o;
}
let syncing=false;
async function feedSync(ask){
 if(syncing||!feed.url||!fed().length)return 0;syncing=true;
 try{
  let old=false;if(ask){try{await relay('/refresh','POST');await new Promise(r=>setTimeout(r,8000));}catch(e){if(e.code!=='akahu')throw e;old=true;}}
  /* Look back 10 days each time, since banks can post payments late */
  const since=a=>a.feedTo?Math.max(parse(a.feedFrom),parse(a.feedTo)-10*DAY):parse(a.feedFrom);
  const start=new Date(Math.min(...fed().map(since))-DAY).toISOString(),all=[];let cur=null,n=0;
  do{const j=await relay('/transactions?start='+encodeURIComponent(start)+(cur?'&cursor='+encodeURIComponent(cur):''));all.push(...j.items);cur=j.next;}while(cur&&++n<200);
  /* Banks moving to official open banking give the account a new id */
  for(const a of fed()){const m=all.find(t=>t.acctWas&&t.acctWas===a.feed);if(m&&!await store.put({...a,feed:m.acct}))throw {say:'Could not save. This device may be out of space.'};}
  let added=0;
  for(const a of fed()){
   const from=iso(since(a)),mine=all.filter(t=>t.acct===a.feed),got=mine.map(t=>[feedTx(t,isCard(a)),t.was]).filter(([o])=>o&&o.d>=from),docs=Object.values(store.items).filter(x=>x.kind==='tx'&&x.acct===a.id);
   const have=new Map(),plain=[];docs.forEach(x=>x.tx.forEach(t=>t.f?have.set(t.f,t):plain.push({a:t.a,day:parse(t.d)})));
   const ids=new Set(got.map(([o])=>o.f)),lost=[...have.values()].filter(t=>!ids.has(t.f)&&t.d>=from),swap=new Map(),add=[];
   for(const [o,was] of got){
    if(have.has(o.f))continue;
    /* The bank reworded it, so Akahu gave it a new id: keep the one already sorted */
    const i=was&&have.has(was)?-2:lost.findIndex(t=>t.d===o.d&&t.a===o.a);
    if(i===-2){swap.set(was,o.f);continue;}if(i>=0){swap.set(lost[i].f,o.f);lost.splice(i,1);continue;}
    /* Already here from a file: same amount within 4 days */
    const day=parse(o.d);let b=-1;plain.forEach((t,k)=>{if(t.a===o.a&&Math.abs(t.day-day)<=4*DAY&&(b<0||Math.abs(t.day-day)<Math.abs(plain[b].day-day)))b=k;});
    if(b>=0){plain.splice(b,1);continue;}
    add.push(o);
   }
   const no={say:'Could not save everything. This device may be out of space.'};
   if(swap.size)for(const x of docs)if(x.tx.some(t=>swap.has(t.f))&&!await store.put({...x,tx:x.tx.map(t=>swap.has(t.f)?{...t,f:swap.get(t.f)}:t)}))throw no;
   if(!await addTx(a.id,add)||!await store.put({...store.items[a.id],feedTo:iso(today())}))throw no;
   added+=add.length;
  }
  saveFeed({last:Date.now()});return ask&&old?-1-added:added;
 }finally{syncing=false;}
}
const ago=t=>{const m=Math.round((Date.now()-t)/6e4);return m<2?'just now':m<60?m+' minutes ago':m<1440?plural(Math.round(m/60),'hour')+' ago':plural(Math.round(m/1440),'day')+' ago';};
/* On opening the app: pick up anything new, quietly */
async function autoSync(){
 if(!feed.url||!fed().length||Date.now()-(feed.last||0)<36e5||navigator.onLine===false)return;
 try{const n=await feedSync();if(S.view==='home'&&!S.sheet)render();if(n)toast(`${plural(n,'new transaction')}`);}catch(e){}
}
function vFeeds(){
 const F=S.fd??={url:feed.url||'',acc:null,pick:{},back:'3',err:''},A=store.accts(),err=F.err?`<p class="err" role="alert">${esc(F.err)}</p>`:'';
 if(!feed.on)return bar('Live feeds')+`${err}<p class="hint" style="margin-bottom:14px">Your bank transactions arrive by themselves. You set this up once, and it takes about 15 minutes.</p>
  <div class="card"><h2 class="boxh">1. Akahu</h2><p style="margin:8px 0">Akahu is the NZ service that reads your banks. Sign up, connect your accounts, turn on two-step login, then open <b>Developers</b> to find your two tokens.</p><a class="btn drop" href="https://my.akahu.nz" target="_blank" rel="noopener noreferrer">Open Akahu</a></div>
  <div class="card"><h2 class="boxh">2. Your private relay</h2><p style="margin:8px 0">This keeps your tokens off your phone and out of this app. Cloudflare asks for your two tokens and this code:</p><div class="code" id="fcode">${esc(feed.code)}</div><button class="btn" data-act="fcopy">Copy code</button><a class="btn drop" style="margin-top:10px" href="${DEPLOY}" target="_blank" rel="noopener noreferrer">Set up on Cloudflare</a></div>
  <div class="card"><h2 class="boxh">3. Connect</h2><label class="f" style="margin:8px 0 0"><span class="lbl">Address Cloudflare gives you</span><input class="t-in" id="furl" data-fd="url" inputmode="url" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="snout-feed.yourname.workers.dev" value="${esc(F.url)}"></label></div>
  <p class="hint">Never put your Akahu tokens in SNOUT or send them to anyone.</p>${dock('Connect','fconnect')}`;
 if(F.acc){
  const opt=(a)=>{const v=F.pick[a.id]||'';return `<option value="">Don't use</option>${A.map(x=>`<option value="${esc(x.id)}" ${v===x.id?'selected':''}>${esc(x.name)}</option>`).join('')}<option value="new" ${v==='new'?'selected':''}>+ New account</option>`;};
  return bar('Match accounts')+`${err}<p class="hint" style="margin-bottom:14px">Which SNOUT account is each of these?</p>${F.acc.map((a,i)=>`<div class="card"><b>${esc(a.name)}</b><p class="hint" style="margin-bottom:8px">${esc(a.bank||'')}</p><select class="t-in" id="fp-${i}" data-fp="${esc(a.id)}" aria-label="${esc(a.name)}">${opt(a)}</select></div>`).join('')||'<div class="empty">Akahu has no accounts yet. Connect your banks there first.</div>'}
  <div class="f" style="margin-top:18px"><span class="lbl">How far back for new accounts?</span>${seg('fback',[['3','3 months'],['12','1 year'],['24','2 years']],F.back)}</div><p class="hint">Accounts you've already imported carry on from your latest transaction, so nothing doubles up.</p>${dock('Start feeds','fstart')}`;
 }
 const L=fed();
 return bar('Live feeds')+`${err}<div class="card sum"><div class="lbl" style="margin-top:0">Last checked</div><div style="font-size:20px;font-weight:600;margin:4px 0 0">${feed.last?ago(feed.last):'Not yet'}</div></div>
 ${L.length?`<div class="card list">${L.map(a=>`<div class="row"><span class="t"><b class="n">${dot(a)}${esc(a.name)}</b><small>Live from ${esc(fmtD(parse(a.feedFrom),{day:'numeric',month:'short',year:'numeric'}))}</small></span></div>`).join('')}</div>`:'<p class="note">No accounts are linked yet.</p>'}
 <p class="hint">SNOUT checks when you open it. Akahu reads your banks once a day, or when you refresh here, up to once an hour.</p>
 <div class="end"><button class="btn" data-act="fmatch">Change accounts</button>${S.confirm==='feed'?`<p class="hint">Stop live feeds on this device? Your transactions stay.</p><div class="two"><button class="btn" data-act="noconfirm">Keep</button><button class="btn dng" data-act="foff">Stop</button></div>`:'<button class="btn dngo" data-act="fask">Stop live feeds</button>'}</div>${L.length?dock('Refresh now','frefresh'):''}`;
}
async function feedTry(go){const F=S.fd;S.busy=true;F.err='';render();try{await go(F);}catch(e){F.err=e?.say||'Something went wrong. Try again.';}S.busy=false;render();if(F.err)scrollTo(0,0);}
const loadAccts=async F=>{
 const acc=(await relay('/accounts')).items.filter(a=>!['KIWISAVER','INVESTMENT','REWARDS','TAX'].includes(a.type));F.pick={};
 acc.forEach(a=>{const m=store.accts().find(x=>x.feed&&(x.feed===a.id||x.feed===a.was))||(!fed().length&&store.accts().find(x=>norm(x.name)===norm(a.name)));if(m)F.pick[a.id]=m.id;});F.acc=acc;
};
const FEEDS={
 feeds(){if(!feed.code)saveFeed({code:[...crypto.getRandomValues(new Uint8Array(20))].map(b=>b.toString(16).padStart(2,'0')).join('')});S.fd=null;go('feeds');},
 async fcopy(){try{await navigator.clipboard.writeText(feed.code);toast('Code copied');}catch(e){getSelection().selectAllChildren(document.getElementById('fcode'));toast('Press and hold to copy');}},
 fconnect(){feedTry(async F=>{
  const m=/^(?:https:\/\/)?([a-z0-9-]+(?:\.[a-z0-9-]+)*\.workers\.dev)\/?$/i.exec(F.url.trim());if(!m)throw {say:'That should be an address ending in workers.dev.'};
  const was=feed.url;saveFeed({url:'https://'+m[1].toLowerCase()});try{await loadAccts(F);}catch(e){saveFeed({url:was||''});throw e;}saveFeed({on:1});});},
 fmatch(){feedTry(loadAccts);},fback(k){S.fd.back=k;render();},
 fstart(){feedTry(async F=>{
  const want=F.acc.filter(a=>F.pick[a.id]),used=want.map(a=>F.pick[a.id]).filter(v=>v!=='new'),no={say:'Could not save. This device may be out of space.'};
  if(!want.length)throw {say:'Match at least one account.'};if(new Set(used).size<used.length)throw {say:'Two feeds are matched to the same account. Pick a different one.'};
  for(const x of fed())if(!want.some(a=>F.pick[a.id]===x.id&&(a.id===x.feed||a.was===x.feed))){const {feed:_,feedFrom:__,feedTo:___,...k}=x;if(!await store.put(k))throw no;}
  const back=iso(addMonths(today(),-F.back));
  for(const a of want){
   let x=acct(F.pick[a.id]);if(!x){let nm=String(a.name||'Account').slice(0,36),i=2;const base=nm;while(sameName(nm))nm=`${base} ${i++}`;x={...newAcct(nm),card:a.type==='CREDITCARD'};}
   if(x.feed){if(x.feed!==a.id&&!await store.put({...x,feed:a.id}))throw no;continue;}
   const last=book().find(t=>t.acct===x.id)?.day;
   if(!await store.put({...x,card:x.card??a.type==='CREDITCARD',feed:a.id,feedFrom:last?iso(last-4*DAY):back}))throw no;F.pick[a.id]=x.id;
  }
  const was=matched(),n=await feedSync(),m=matched()-was;F.acc=null;S.sp.ym='';toast(`${plural(n,'transaction')} added${m>0?`, ${plural(m,'transfer')} matched`:''}`);});},
 frefresh(){feedTry(async()=>{const n=await feedSync(true),k=n<0?-1-n:n;toast(n<0?(k?`${plural(k,'new transaction')}. `:'')+'Banks were read within the last hour':k?plural(k,'new transaction'):'Nothing new yet. Banks can take a few minutes.');});},
 fask(){S.confirm='feed';render();},
 async foff(){for(const x of fed()){const {feed:_,feedFrom:__,feedTo:___,...k}=x;if(!await store.put(k))return toast('Could not save. Try again.');}saveFeed({on:0,url:'',last:0});S.confirm=false;S.fd=null;render();toast('Live feeds stopped');}
};

/* ---------- Settings, and the ways to delete things ---------- */
const vendorCount=()=>(cfg().rules||[]).filter(q=>q.c).length;
/* What each choice leaves behind */
const LEAVE={
 /* Regular payments, how vendors are sorted and linked, and the accounts those use */
 pay(){
  const out={},add=id=>{const a=acct(id);if(a)out[a.id]=a;};
  store.pays().forEach(p=>{out[p.id]={...p,cat:payCat(p)};add(p.acct);});links().forEach(l=>{add(l.f);add(l.to);});
  if(store.items.cfg)out.cfg=store.items.cfg;return out;
 },
 ven(){const c=cfg();return {...store.items,cfg:{...c,id:'cfg',kind:'cfg',rules:(c.rules||[]).filter(q=>q.h||q.i).map(({c,...q})=>q)}};},
 all(){if(!S.keepV||!store.items.cfg)return {};const {links:_,no:__,goals:___,...c}=cfg();if(c.psets)c.psets=Object.fromEntries(Object.entries(c.psets).map(([k,q])=>[k,{m:q.m||{}}]));return {cfg:c};}
};
const FRESH={pay:['All but regular payments','Also keeps your vendor categories'],ven:['Delete vendor categories','Vendors go back to Unsorted'],all:['Delete all','Start again from empty']};
function vSettings(){
 const has=Object.keys(store.items).length,show={pay:store.pays().length,ven:vendorCount(),all:has},b=(act,k,i,n,t)=>`<button class="mbtn" data-act="${act}" data-k="${k}">${icon(i)}<span><b>${n}</b><span>${esc(t)}</span></span></button>`;
 return bar('Settings')+`<div class="menu" style="margin-top:0">${b('feeds','','feed','Live feeds',feed.on&&fed().length?`${plural(fed().length,'account')}, checked ${feed.last?ago(feed.last):'soon'}`:'Get transactions automatically')}${b('backup','','safe','Back up',backupAge())}</div>${has?`<div class="sec"><h2>Delete</h2></div><div class="menu" style="margin-top:0">${Object.keys(FRESH).filter(k=>show[k]).map(k=>b('freshask',k,k==='pay'?'list':k==='ven'?'sort':'bin',...FRESH[k])).join('')}</div>`:''}`;
}
function vFresh(){
 const k=S.fk,P=store.pays().length,V=vendorCount(),saved=lastBackup()===today();
 const say={pay:`This deletes all your imported transactions. It keeps ${plural(P,'regular payment')}, your vendor categories, linked transfers and budgets, and the accounts they use.${fed().length?' Live feeds will bring back the transactions they cover, unless you stop them first.':''}`,ven:`${plural(V,'vendor')} will lose ${V===1?'its':'their'} category. Any SNOUT recognises get sorted again by themselves, and the rest go back to Unsorted. Nothing else is deleted.`,all:`This deletes ${counts(store.items)}, plus linked transfers and budgets.`}[k];
 return bar(FRESH[k][0])+`${S.err?`<p class="err" role="alert">${esc(S.err)}</p>`:''}<div class="card"><p style="margin:0">${say}</p>${k==='all'&&store.items.cfg?`<label class="chk" style="margin-top:8px"><input type="checkbox" id="keepv" ${S.keepV?'checked':''}>Keep my vendor categories</label>`:''}</div>
 <p class="hint" style="margin-bottom:14px">${saved?'You saved a backup today, so you can restore it if you change your mind.':'A backup is the only way to get this back later.'}</p>
 <div class="end" style="margin-top:0">${saved?'':'<button class="btn" data-act="savebackup">Save a backup first</button>'}<div class="two"><button class="btn" data-act="back">Cancel</button><button class="btn dng" data-act="freshgo">Delete</button></div></div>`;
}
function freshGo(){
 const k=S.fk,old=store.items;if(!LEAVE[k])return;store.items=LEAVE[k]();store.rev++;
 if(!store.local()){store.items=old;store.rev++;return fail('Could not delete. Nothing was changed.');}
 S.err='';S.imp=S.un=S.tx=S.tf=S.draft=null;S.filter='all';S.sp.ym='';S.up={p:'all',ym:'',from:'',to:''};S.stack=[];S.view='home';render();scrollTo(0,0);
 toast(k==='pay'?'Transactions deleted':k==='ven'?'Vendor categories deleted':'Deleted',{items:old});
}
const VIEWS={backup:vBackup,budget:vBudget,buckets:vBuckets,feeds:vFeeds,fresh:vFresh,settings:vSettings,spend:vSpend,txs:vTxs,tx:vTx,sort:vSort,cats:vCats,import:vImport,home:vHome,next:vNext,income:vIncome,payments:vPayments,pay:vPay,accounts:vAccounts,acct:vAcct};
function render(){
 const el=document.activeElement,f=el?.id;let pos=null;try{pos=el.selectionStart;}catch(e){}
 if(store.mode==='loading'){$app.innerHTML=`<div class="date"></div>${LOGO}<div class="empty">Sniffing out your payments…</div>`;return;}
 $app.innerHTML=(VIEWS[S.view]||vHome)();
 const n=f&&document.getElementById(f);if(n){n.focus({preventScroll:true});if(pos!=null)try{n.setSelectionRange(pos,pos);}catch(e){}}
 drawSheet();syncBack();
}

/* ---------- Saving ---------- */
const fail=m=>{S.err=m;S.busy=false;render();$app.querySelector('.err')?.scrollIntoView({block:'center'});};
const amountOf=s=>{const c=String(s).replace(/[$,\s]/g,'');return /^(\d+\.?\d{0,2}|\.\d{1,2})$/.test(c)?+c:NaN;};
const newAcct=name=>{const used=store.accts().map(a=>+a.color);let c=[0,1,2,3,4,5].find(i=>!used.includes(i));return {id:'a'+uid(),kind:'acct',name,color:c??used.length%6};};
const sameName=(n,id)=>store.accts().find(a=>a.id!==id&&a.name.toLowerCase()===n.toLowerCase());
async function savePay(){
 const d=S.draft,name=d.name.trim(),amount=amountOf(d.amount),na=d.newAcct.trim(),isNew=d.acct==='new'||!store.accts().length;
 if(!name)return fail('Give the payment a name.');
 if(!(amount>0))return fail('Enter an amount in dollars, like 85 or 85.50.');
 if(isNaN(parse(d.date)))return fail('Pick the next payment date.');
 if(isNew?!na:!acct(d.acct))return fail('Choose which account it is paid from.');
 S.busy=true;S.err='';render();
 let id=d.acct;
 if(isNew){const a=sameName(na)||newAcct(na);if(!acct(a.id)&&!await store.put(a))return fail('Could not save. This device may be out of space.');id=d.acct=a.id;}
 if(!await store.put({id:d.id||'p'+uid(),kind:'pay',name,amount,freq:d.freq,date:d.id&&d.date===d.was&&d.freq===d.wasF?d.anchor:d.date,acct:id,paused:!!d.paused,how:HOW[d.how]?d.how:isCard(acct(id))?'cc':'',cat:d.cat||guessCat(name),key:d.key||'',fix:!!d.fix&&amount===d.fixA,...(d.ok&&{ok:1})}))return fail('Could not save. This device may be out of space.');
 S.busy=false;back();toast('Payment saved');
}
async function saveAcct(){
 const d=S.draft,name=d.name.trim();
 if(!name)return fail('Give the account a name.');
 if(sameName(name,d.id))return fail('You already have an account with that name.');
 S.busy=true;S.err='';render();
 if(!await store.put({...store.items[d.id],id:d.id||'a'+uid(),kind:'acct',name,color:+d.color,card:isCard({...d,name})}))return fail('Could not save. This device may be out of space.');
 S.busy=false;back();toast('Account saved');
}
async function remove(msg){S.busy=true;render();if(!await store.del(S.draft.id))return fail('Could not delete. This device may be out of space.');S.busy=false;back();toast(msg);}

/* ---------- Events ---------- */
const ACT={...FEEDS,
 backup(){go('backup');},savebackup:saveBackup,norestore(){S.restore=null;render();},dorestore:doRestore,
 spend(){go('spend');},range(k){S.sp.n=+k;render();},by(k){S.sp.by=k;render();},
 mon(k){const n=ymAdd(S.sp.ym||lastYm(),k*S.sp.n);S.sp.ym=n>=lastYm()?'':n;render();},
 list(k){const i=k.indexOf('|'),t=k.slice(0,i),v=k.slice(i+1);S.tf={t,k:v,q:'',max:100,title:t==='all'?'All transactions':t==='off'?'Not counted':t==='reg'?(v==='1'?'Regular':'Not regular'):groups(inSpan().filter(x=>x.ct),t).find(g=>g.k===v)?.n||'Transactions'};go('txs');},
 more(){S.tf.max+=100;render();},tx(k){const t=book().find(x=>x.i===k);if(t){S.tx={i:t.i,doc:t.doc,d:t.d,a:t.a,n:t.n,key:t.key,acct:t.acct,cat:t.base,s:t.s||'',to:t.other||'',how:t.how,regId:t.reg?.id||'',all:!t.c&&t.a>0};go('tx');}},
 txcat(k){const t=S.tx;if(k==='x')return sheet({tx:1,in:t.a<0,name:nice(t.n),from:[t.acct]});t.cat=k;t.to='';render();},txhow(k){S.tx.how=k;render();},txall(k){S.tx.all=k==='1';render();},txs(k){S.tx.s=k==='no'?'':k;render();},savetx:saveTx,
 sortout(){S.un={items:toAsk(),open:-1};go('sort');},cats(){go('cats');},ncadd:addCat,catset:catSet,catnew:catNew,
 async star(k){const f=favs();f.has(k)?f.delete(k):f.add(k);if(!await saveCfg({fav:[...f]}))toast('Could not save. Try again.');render();},
 async csort(k){await saveCfg({csort:k});render();},async ssort(k){await saveCfg({ssort:k});render();},
 cattx(){sheet({pick:'tx',name:nice(S.tx.n),v:S.tx.cat});},catpay(){sheet({pick:'pay',name:S.draft.name||'New payment',v:S.draft.cat,none:guessCat(S.draft.name)?'Automatic':'None'});},
 catwho(k){const x=S.un.items.find(x=>x.key===k),t=unsorted().find(t=>t.key===k);sheet({pick:'who',keys:[k],name:x?.name||nice(t.n),v:(cfg().rules||[]).find(q=>q.k===k)?.c});},
 unsee(k){S.un.see=S.un.see===k?'':k;render();},cattick(){const K=ticked();if(K.length)sheet({pick:'who',keys:K,name:plural(K.length,'payee')});},samesave:sameSave,undo:undoSort,unmore(){S.un.max=(S.un.max||40)+40;render();},
 up(k){S.up.p=k;S.up.ym='';render();},upmon(k){const n=ymAdd(S.up.ym||lastYm(),k*S.up.p);S.up.ym=n>=lastYm()?'':n;render();},
 async delcat(k){if(S.confirm!==k){S.confirm=k;return render();}S.confirm=false;if(!await saveCfg({cats:cfg().cats.filter(c=>c.k!==k)}))toast('Could not delete. Try again.');render();},
 unopen(k){if(S.un.items[k].did)return;S.un.open=S.un.open===+k?-1:+k;render();},undone:toSpend,
 async unpay(k){const x=S.un.items[k];S.un.open=-1;if(x.did==='pay'?await unClear(x):await unPay(x))render();},
 async unall(){for(const x of unShown())if(!x.did&&x.on&&!await unPay(x))return;S.un.open=-1;render();toast('Payments added');},
 async unone(k){const x=S.un.items[k];if(await unClear(x)&&await saveCfg({no:[...new Set([...(cfg().no||[]),x.key+(x.fix?'|'+(+x.orig):'')])]})){x.did='one';S.un.open=-1;}render();},
 async unof(k){return ACT.unflag(k,'of');},async unig(k){return ACT.unflag(k,'ig');},
 async unflag(k,v){
  const x=S.un.items[k],no=()=>toast('Could not save. This device may be out of space.');S.un.open=-1;if(x.did===v){if(!await unClear(x))no();return render();}
  if(!await unClear(x))return no();const w=await flagAll(itemTx(x).filter(t=>t.on),v);if(!w)return no();x.was=w;x.did=v;render();},
 async oneoff(k){if(!await flagAll(looseTx(k),'of'))toast('Could not save. This device may be out of space.');render();},
 async norm(k){if(!await flagAll(looseTx(k),''))toast('Could not save. This device may be out of space.');render();},
 async ignore(k){const L=looseTx(k),w=await flagAll(L,'ig');render();w?toast(`${plural(L.length,'payment')} ignored`,{flags:w}):toast('Could not save. This device may be out of space.');},
 unmove(k){const x=S.un.items[k];sheet({item:x,name:`${x.name}, ${money(x.amount)}`,from:[x.acct]});},
 movewho(k){const L=unsorted().filter(t=>t.key===k),F=linksFor(L);sheet({links:F,name:nice(L[0].n),from:F.length===1?[F[0].f]:[]});},
 movepay(){const p=store.items[S.draft.id],L=book().filter(t=>t.reg?.id===p.id),F=linksFor(L,p.fix?p.amount:0);if(!F.length)F.push({k:p.key||payee(p.name),f:p.acct,a:p.fix?p.amount:0});sheet({links:F,pay:p.id,name:p.name,from:F.length===1?[F[0].f]:[]});},
 moveto:moveTo,moveout(){const o=S.sheet;S.sheet=null;if(o.tx){S.tx.cat='x';S.tx.to='';return render();}incFrom(o.inc,'');},movenew:moveNew,shut,fopen(k){const f=S.imp.q[k];f.open=!f.open;render();},
 csvcard(k){const [i,v]=k.split('|');S.imp.q[i].card=v==='1';render();},csvsave:csvSave,async cut(k){if(!await saveCfg({cut:{...cfg().cut,p:k}}))toast('Could not save. Try again.');render();},kind(k){S.draft.card=k==='1';render();},
 asktx(){S.confirm='tx';render();},async deltx(){S.busy=true;for(const d of Object.values(store.items).filter(d=>d.kind==='tx'&&d.acct===S.draft.id))if(!await store.del(d.id))return fail('Could not remove them all. Try again.');S.busy=false;S.confirm=false;render();toast('Transactions removed');},
 oink(){const l=document.getElementById('logo');l.classList.remove('oink');void l.offsetWidth;l.classList.add('oink');toast('Oink!');},
 back,import(){S.imp={stage:'pick'};go('import');},impcancel(){S.imp={stage:'pick'};S.err='';render();scrollTo(0,0);},
 income(){S.isee='';go('income');},isee(k){S.isee=S.isee===k?'':k;render();},async incset(k){
  const i=k.indexOf('|'),key=k.slice(i+1),L=book().filter(t=>t.a<0&&t.key===key),A=[...new Set(L.map(t=>t.acct))];
  if(k.slice(0,i)==='x')return sheet({in:1,inc:key,name:nice(L[0].n),from:A.length===1?A:[]});
  const o=(cfg().rules||[]).find(q=>q.k===key);
  if(!await saveCfg({rules:[...(cfg().rules||[]).filter(q=>q.k!==key),{...o,k:key,i:'in'}],links:links().filter(l=>!(l.in&&l.k===key))}))toast('Could not save. This device may be out of space.');render();},
 prof(){sheet({prof:1});},async profset(k){S.sheet=null;S.bkt='';if(PROF[k]&&!await saveCfg({prof:k}))toast('Could not save. Try again.');render();},
 bkt(k){S.bkt=S.bkt===k?'':k;S.bsub='';render();},bsub(k){S.bsub=S.bsub===k?'':k;render();},bsave:bucketSave,
 buckets(){const q=pset(),i=q.inc?.a>0?String(+profIncome().toFixed(2)):'',m={};allCats().forEach(c=>m[c[0]]=bucketOf(c[0]));S.bk={inc:i,was:i,m,a:{...q.a}};go('buckets');},
 hper(k){S.hp=Math.min(0,S.hp+ +k);render();},pietog(){S.pieOpen=!S.pieOpen;try{localStorage.setItem(OKEY,S.pieOpen?'1':'');}catch(e){}render();},
 hcat(k){S.tf={t:'cat',k,q:'',max:100,title:catName(k)||'Not sorted',r:homeRange()};go('txs');},
 budget(){const g={};goals().forEach(x=>g[x.k]=x);const n=catUse();S.bd={p:S.per,g,s:{},order:catList().map(c=>c.k).sort((a,b)=>!!g[b]-!!g[a]||(n[b]||0)-(n[a]||0))};go('budget');},
 bper(k){const e=goalsTyped();if(e)return fail(e);S.err='';S.bd.p=k;render();},goalsave:goalSave,
 payments(){S.filter='all';go('payments');},accounts(){go('accounts');},next(){go('next');},settings(){go('settings');},freshask(k){S.fk=k;S.keepV=true;go('fresh');},freshgo:freshGo,
 per(k){S.per=k;S.hp=0;try{localStorage.setItem(PKEY,k);}catch(e){}render();},
 filter(k){S.filter=k;render();},sort(k){S.sort=k;render();},
 new(){const A=store.accts();S.draft={id:'',name:'',amount:'',freq:'w1',date:iso(today()),acct:S.view==='payments'&&acct(S.filter)?S.filter:A.length===1?A[0].id:'',newAcct:'',paused:false,how:'',cat:''};go('pay');},
 edit(k){const p=store.items[k];if(!p)return;S.draft={...p,amount:(+p.amount).toFixed(2),date:iso(nextDate(p)??today()),acct:acct(p.acct)?p.acct:'',newAcct:''};S.draft.was=S.draft.date;S.draft.anchor=p.date;S.draft.wasF=p.freq;S.draft.fixA=p.amount;go('pay');},
 freq(k){S.draft.freq=k;render();},how(k){S.draft.how=S.draft.how===k?'':k;render();},color(k){S.draft.color=+k;render();},
 pause(){S.draft.paused=!S.draft.paused;savePay();},
 confirm(){S.confirm=true;render();},noconfirm(){S.confirm=false;render();},
 savepay:savePay,saveacct:saveAcct,delpay(){remove('Payment deleted');},delacct(){remove('Account deleted');},
 newacct(){S.draft={...newAcct(''),id:''};go('acct');},
 editacct(k){const a=acct(k);if(a){S.draft={...a};go('acct');}}
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b||S.busy)return;ACT[b.dataset.act]?.(b.dataset.k);});
document.addEventListener('input',e=>{const t=e.target,x=S.view==='sort'?S.un?.items[t.dataset?.i]:null;
 if(x){const f=t.dataset.f;x[f]=t.value;if(f==='amount'||f==='freq'||f==='date')x.flags=x.flags.filter(g=>!(f==='amount'?/amount/i:f==='freq'?/how often/:/date/).test(g));if(t.tagName==='SELECT')render();return;}
 if(t.dataset?.c&&S.imp?.stage==='csv'){S.imp.q[t.dataset.q][t.dataset.c]=t.type==='checkbox'?t.checked:t.value;if(t.type==='checkbox'||t.tagName==='SELECT')render();return;}
 if(t.dataset?.m&&S.imp?.stage==='csv'){const f=S.imp.q[t.dataset.q];f.map[t.dataset.m]=+t.value;f.open=true;render();return;}
 if(t.dataset?.x&&S.tx){S.tx[t.dataset.x]=t.value;return;}
 if(t.id==='q'){S.tf.q=t.value;render();return;}
 if(t.dataset?.goal){S.bd.s[t.dataset.goal]=t.value;return;}
 if(t.dataset?.fd){S.fd[t.dataset.fd]=t.value;return;}if(t.dataset?.fp){S.fd.pick[t.dataset.fp]=t.value;return;}
 if(t.dataset?.bk){S.bk[t.dataset.bk]=t.value;return;}if(t.dataset?.bm){S.bk.m[t.dataset.bm]=t.value;return;}if(t.dataset?.ba){S.bk.a[t.dataset.ba]=t.value;return;}
 if(t.id==='keepv'){S.keepV=t.checked;return;}
 if(t.dataset?.tick!=null){const u=S.un;u.sel??=new Set();t.checked?u.sel.add(t.dataset.tick):u.sel.delete(t.dataset.tick);render();return;}
 if(t.dataset?.same&&S.sheet?.same){S.sheet.same[t.dataset.same].on=t.checked;render();return;}
 if(t.dataset?.up){S.up[t.dataset.up]=t.value;return;}
 if(t.id==='nc'){S.ncv=t.value;return;}
 const f=e.target.dataset?.f;if(f&&S.draft){S.draft[f]=e.target.value;if(f==='acct')render();}});
document.addEventListener('change',e=>{if(e.target.id==='cutd')saveCfg({cut:{p:'d',d:e.target.value}}).then(render);else if(e.target.dataset?.up)render();else if(e.target.id==='csvs'&&e.target.files.length)openCsv([...e.target.files]);else if(e.target.id==='restore'&&e.target.files.length)readBackup(e.target.files[0]);else if(/^un-(name|amount)$/.test(e.target.id))setTimeout(render,150);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&S.sheet)shut();else if(e.key==='Enter'&&e.target.id==='nc'){e.preventDefault();ACT.ncadd();}else if(e.key==='Enter'&&e.target.id==='mvnew'){e.preventDefault();moveNew();}else if(e.key==='Enter'&&e.target.id==='ncs'){e.preventDefault();catNew();}});
document.addEventListener('submit',e=>{e.preventDefault();if(!S.busy)S.view==='acct'?saveAcct():savePay();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)autoSync();if(!document.hidden&&!['pay','acct','import','tx','sort','cats'].includes(S.view))render();});

/* The phone's back button goes back one screen instead of leaving the app */
let guard=!!history.state?.g,skip=false;
function syncBack(){if(S.view!=='home'&&!guard){history.pushState({g:1},'');guard=true;}else if(S.view==='home'&&guard){guard=false;skip=true;history.back();}}
addEventListener('popstate',()=>{if(skip){skip=false;if(S.view!=='home'){guard=false;syncBack();}return;}guard=false;if(S.sheet)return shut();if(S.busy)return syncBack();if(S.view!=='home')back();});
/* Saved in another tab: pick it up here */
addEventListener('storage',e=>{if(e.key===KEY){store.load();if(!['pay','acct','import','tx','sort','cats','backup'].includes(S.view))render();}});
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
store.init();autoSync();
