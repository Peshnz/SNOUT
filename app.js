/* SNOUT: runs entirely in the browser. No server, no tracking, no build step. */
'use strict';
/* ---------- Setup ---------- */
const $app=document.getElementById('app'),$layer=document.getElementById('layer');
const VER=39,KEY='snout.items',PKEY='snout.period',OKEY='snout.cats',BKEY='snout.backup';
/* How often a payment repeats: d = every n days, m = every n months, y = times a year */
const FREQ={w1:{n:'Weekly',d:7,y:52},w2:{n:'2 weekly',d:14,y:26},w4:{n:'4 weekly',d:28,y:13},m1:{n:'Monthly',m:1,y:12},m2:{n:'2 monthly',m:2,y:6},m3:{n:'3 monthly',m:3,y:4},m6:{n:'6 monthly',m:6,y:2},y1:{n:'Yearly',m:12,y:1}};
/* Views the summary can switch between */
const PER={w:{n:'Weekly',y:52,each:'week',next:'7 days',d:7},f:{n:'2 weekly',y:26,each:'2 weeks',next:'14 days',d:14},m:{n:'Monthly',y:12,each:'month',next:'month',m:1},q:{n:'3 monthly',y:4,each:'3 months',next:'3 months',m:3},y:{n:'Yearly',y:1,each:'year',next:'12 months',m:12}};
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
 load(){try{const v=JSON.parse(localStorage.getItem(KEY)||'{}');this.items=v&&typeof v==='object'?v:{};}catch(e){this.items={};try{const v=localStorage.getItem(KEY);if(v)localStorage.setItem(KEY+'.damaged',v);}catch(x){}}this.rev++;},
 init(){this.load();const m=moveKeys(this.items);if(m!==this.items){const old=this.items;this.items=m;this.rev++;if(!this.local()){this.items=old;this.rev++;}}this.mode='local';render();if(Object.keys(this.items).length)this.keepSafe();},
 keepSafe(){navigator.storage?.persist?.().catch(()=>{});},   /* ask the browser not to clear it when space is short */
 async put(o){const old=this.items[o.id];this.items[o.id]=o;this.rev++;if(this.local()){if(!old)this.keepSafe();return true;}if(old)this.items[o.id]=old;else delete this.items[o.id];return false;},
 async del(id){delete this.items[id];this.rev++;return this.local();},
 local(){try{localStorage.setItem(KEY,JSON.stringify(this.items));return true;}catch(e){return false;}},
 pays(){return Object.values(this.items).filter(x=>x.kind==='pay');},
 accts(){return Object.values(this.items).filter(x=>x.kind==='acct').sort((a,b)=>String(a.name).localeCompare(String(b.name)));}
};

/* ---------- State ---------- */
const S={view:'home',stack:[],per:'w',filter:'all',sort:'due',draft:null,err:'',confirm:false,busy:false,hp:0,proj:false,bud:false,ph:'',pieOpen:false,tf:null,pos:{},un:null,up:{p:'all',ym:'',from:'',to:''},sheet:null,ncv:''};
try{const p=localStorage.getItem(PKEY);if(PER[p])S.per=p;S.pieOpen=localStorage.getItem(OKEY)==='1';}catch(e){}
const live=()=>{const mv=moved();return store.pays().filter(p=>!p.paused&&!mv.has(p.id));};
const acct=id=>{const a=store.items[id];return a&&a.kind==='acct'?a:null;};
const color=a=>a?`var(--c${(+a.color||0)%6})`:'var(--c5)';
/* How it's paid, left out when it only repeats that the account is a credit card */
const howName=p=>p.how==='cc'&&isCard(acct(p.acct))?'':HOW[p.how]||'';
const acctName=p=>acct(p.acct)?.name||'No account';
const yearly=p=>(+p.amount||0)*(FREQ[p.freq]?.y||0);
const per=(p,k=S.per)=>yearly(p)/PER[k].y;
const total=(L,k)=>L.reduce((s,p)=>s+per(p,k),0);
function go(v){S.pos[S.view]=scrollY;S.stack.push(S.view);S.sheet=null;S.view=v;S.err='';S.confirm=false;S.ncv='';render();scrollTo(0,0);}
function back(){S.restore=null;S.sheet=null;if(S.view==='import')S.imp=null;S.view=S.stack.pop()||'home';S.draft=null;S.err='';S.confirm=false;S.ncv='';render();scrollTo(0,S.pos[S.view]||0);}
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
const catName=k=>k==='ig'?'Ignored':k==='x'?'Transfer':k==='in'?'Income':allCats().find(c=>c[0]===k)?.[1]||'';
const saveCfg=p=>store.put({...cfg(),...p,id:'cfg',kind:'cfg'});
/* A payee that is really one of your own accounts: k payee, f from account, a amount (0 = any), to the other account */
/* in: the payee is where money comes from, so 'to' is the account it left */
const links=()=>cfg().links||[];
/* Payees still unsorted that start with the same word as one just sorted, like another branch */
const COMMON=/^(raw|new|the|and|paypal|sumup|stripe|square|transfer|tfr|online|internet|mobile|auckland|wellington|christchurch|hamilton|north|south|east|west|city|first)$/;
const lead=k=>{const w=k.split(' ')[0];return w.length>2&&!COMMON.test(w)?w:'';};
/* Favourites first, then most used or A to Z */
const favs=()=>new Set(cfg().fav||[]);
const catUse=()=>{const n={};book().forEach(t=>{if(t.a>0&&t.on&&t.cat)n[t.cat]=(n[t.cat]||0)+1;});return n;};
const catList=()=>{const n=catUse(),f=favs(),az=cfg().csort==='az';return allCats().map(([k,name])=>({k,name,n:n[k]||0,fav:f.has(k)})).sort((a,b)=>b.fav-a.fav||(az?0:b.n-a.n)||a.name.localeCompare(b.name));};
const star=c=>`<button type="button" class="star" id="star-${esc(c.k)}" data-act="star" data-k="${esc(c.k)}" aria-pressed="${c.fav}" aria-label="Favourite ${esc(c.name)}">${icon('star')}</button>`;
const catSort=()=>seg('csort',[['n','Most used'],['az','A to Z']],cfg().csort==='az'?'az':'n');
const catBtn=(act,k,v,none='Category')=>`<button type="button" class="t-in catb" id="cb-${esc(String(k).replace(/ /g,'-'))}" data-act="${act}" data-k="${esc(k)}"><span>${esc(catName(v)||none)}</span>${icon('fwd')}</button>`;
/* Called a credit card means it is one, however it was first imported */
/* A loan's own entries never count: the payments into it are the spending */
const isLoan=a=>!!a&&(a.loan??/\b(home ?loans?|mortgage|loans?)\b/i.test(a.name)),isHome=a=>/home|house|mortgage/i.test(a?.name||'');
const isCard=a=>!!a&&!a.loan&&(/credit ?card/i.test(a.name)||(a.card??/credit|visa|master ?card|amex/i.test(a.name)));
/* Cards add where the shop is ("Provident Insurance Auckland Nzl"), and live feeds often don't. It's the same shop, so leave the place off. */
const PLACE=/\s+(?:mt (?:eden|albert|roskill|wellington|maunganui)|mount maunganui|north shore|new lynn|new plymouth|palmerston n(?:orth|th)?|upper hutt|lower hutt|east tamaki|half moon bay|hobsonville|te puke|te awamutu|auckland(?: city)?|wellington|christchurch|hamilton|tauranga|dunedin|queenstown|rotorua|napier|hastings|nelson|whangarei|invercargill|whanganui|wanganui|gisborne|timaru|taupo|blenheim|ashburton|masterton|levin|cambridge|pukekohe|papakura|manukau|takapuna|albany|penrose|botany|howick|pakuranga|henderson|newmarket|parnell|ponsonby|grey lynn|epsom|remuera|ellerslie|onehunga|otahuhu|mangere|manurewa|papatoetoe|silverdale|orewa|whangaparaoa|warkworth|kumeu|westgate|glenfield|milford|devonport|porirua|petone|kapiti|paraparaumu|rolleston|rangiora|kaiapoi|wanaka|whakatane|thames|whitianga|matamata|morrinsville|tokoroa|kerikeri|paihia)$/i;
const noPlace=(n,nzOnly)=>{const v=String(n).trim(),a=v.replace(/[\s,]+(nzl|nz)$/i,''),nz=a!==v,b=a.replace(/[\s,]+$/,'').replace(PLACE,''),w=b.split(/\s+/).filter(x=>/[a-z]/i.test(x)).length;return (nz||!nzOnly)&&b!==a&&w>=(nz?1:2)?b:nz&&a?a:v;};
/* The part of a payee's name that stays the same from one transaction to the next */
const payee=n=>payeeWas(noPlace(n));
const payeeWas=n=>{const raw=String(n).toLowerCase();
 const k=raw.replace(/\bw\/d\b/g,' ').replace(/\d{1,2} ?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*/g,' ').replace(/[^a-z]+/g,' ').replace(/new zealand/g,' ').replace(/\b(visa|mastercard|eftpos|pos|purchase|card|debit|credit|direct|automatic|payment|bill|ending|account|to|from|the|ltd|limited|nz|nzl)\b/g,' ').trim().split(/ +/).slice(0,3).join(' ');
 return k||'raw '+raw.replace(/[^a-z0-9]+/g,' ').trim();};
/* What you've taught SNOUT is saved under each payee's name. Move anything saved under a name that still had a place on it. */
function moveKeys(I){
 const c=I.cfg;if(c?.kv===2||(!c&&!Object.values(I).some(x=>x.kind==='pay')))return I;
 const V=new Map(),N=new Map();for(const d of Object.values(I))if(d.kind==='tx')for(const t of d.tx||[]){const a=payeeWas(t.n),b=payee(t.n);if(!V.has(a))V.set(a,new Map());const m=V.get(a);m.set(b,(m.get(b)||0)+1);N.set(a,(N.get(a)||0)+1);}
 const to=k=>{const m=V.get(k);return m?[...m].sort((x,y)=>y[1]-x[1])[0][0]:k;},most=(x,y)=>(N.get(x.k)||0)-(N.get(y.k)||0),out={...I};
 /* When two names become one, the one used most wins */
 const merge=(L,id)=>{const M=new Map();[...(L||[])].sort(most).forEach(q=>{const x={...q,k:to(q.k)},i=id(x),o=M.get(i);M.set(i,o?{...o,...Object.fromEntries(Object.entries(x).filter(([,v])=>v!==''&&v!=null)),...(o.ia||x.ia?{ia:{...o.ia,...x.ia}}:{})}:x);});return [...M.values()];};
 for(const p of Object.values(I))if(p.kind==='pay'&&p.key)out[p.id]={...p,key:to(p.key)};
 if(c){out.cfg={...c,kv:2,rules:merge(c.rules,x=>x.k),links:merge(c.links,x=>[x.k,x.f,x.a,x.in].join('|')),no:[...new Set((c.no||[]).map(q=>{const [k,a]=q.split('|');return to(k)+(a!=null?'|'+a:'');}))],tags:merge(c.tags,x=>x.k+'|'+x.a)};
  if(c.names)out.cfg.names=Object.fromEntries(Object.entries(c.names).map(([k,v])=>[to(k),v]).filter(([k,v])=>payee(v)!==k));}
 else out.cfg={id:'cfg',kind:'cfg',kv:2};
 return out;
}
const OWN=/credit ?card (re)?pay|card repayment|payment.*\b(visa|mastercard|credit card)\b|\btfr out\b|transfer to (my |own )?(savings|account)|between (my|own) accounts/i;

/* ---------- Every transaction, with its category, regular payment and account match worked out ---------- */
/* Words banks use when money moves between accounts, and when a card is paid off */
const MOVEY=/\b(transfer|tfr|trf|xfer|ap|a\/p|automatic payment)\b/i,CARDPAY=/payment|thank you|transfer|direct debit|autopay|\bpmt\b/i,CARDY=/\bcard\b|visa|master ?card|amex/i;
const BANKY=/^(westpac|kiwibank|bank|account|accounts|card|credit|debit|visa|mastercard|world|main|with|from)$/;
const words=s=>String(s).toLowerCase().split(/[^a-z]+/).filter(w=>w.length>3&&!BANKY.test(w)).map(w=>w.replace(/s$/,''));
const say=t=>`${t.y||''} ${t.n}`;
/* What you've said money from this payee is, in this account. Older answers covered every account at once, so an old "Income" only counts if nothing shows it's a transfer. */
const inRule=t=>t.rule?.ia?.[t.acct]||(t.rule?.i==='x'?'x':'');
let bookRev=-1,bookL=[],askL=[],movedP=new Map();
function book(){
 if(bookRev===store.rev)return bookL;
 const rules=new Map((cfg().rules||[]).map(r=>[r.k,r])),pays=store.pays().map(p=>({p,k:p.key||payee(p.name),s:norm(p.name)})),ok=new Set(allCats().map(c=>c[0]).concat('x','in'));
 const A=store.accts().map(a=>({id:a.id,w:words(a.name)})),cards=new Set(store.accts().filter(isCard).map(a=>a.id)),loans=new Map(store.accts().filter(isLoan).map(a=>[a.id,a])),L=[];
 for(const doc of Object.values(store.items))if(doc.kind==='tx')for(const t of doc.tx||[]){const key=payee(t.n);L.push({...t,acct:doc.acct,doc:doc.id,key,day:parse(t.d),rule:rules.get(key)});}
 const pick=(...c)=>c.find(k=>k&&ok.has(k))||'',K=links(),open=t=>!t.c||t.c==='x';
 /* "Transfer to Holiday" when you have an account called Holiday */
 const named=t=>{if(!/\b(transfer|tfr|trf|xfer)\b/i.test(t.n))return '';const W=new Set(words(t.n)),M=A.filter(a=>a.id!==t.acct&&a.w.length&&a.w.every(w=>W.has(w)));return M.length===1?M[0].id:'';};
 /* Just the account's own name, like "Exchange Account" for Kiwibank - Exchange. Between two with the same name, the one in use. */
 const used=new Set(L.map(t=>t.acct)),bare=t=>{const W=words(t.n);if(!W.length)return '';let M=A.filter(a=>a.id!==t.acct&&!loans.has(a.id)&&a.w.length===W.length&&a.w.every(w=>W.includes(w)));if(M.length>1)M=M.filter(a=>used.has(a.id));return M.length===1?M[0].id:'';};
 for(const t of L){
  t.card=cards.has(t.acct);t.loan=loans.has(t.acct);if(t.loan)continue;
  if(t.a<0){
   t.say=inRule(t);if(t.card&&t.say==='in')t.say='';t.ref=!!t.r||(t.card&&!CARDPAY.test(say(t)));
   if(open(t))t.link=t.to||K.find(l=>l.in&&l.k===t.key&&l.f===t.acct)?.to||bare(t)||(t.say?'':named(t));
   continue;
  }
  t.reg=t.one||t.s?null:pays.find(({p,k,s})=>(!p.fix||Math.abs(p.amount-t.a)<.01)&&(p.key?k===t.key:s.length>2&&!k.startsWith('raw ')&&((' '+t.key+' ').includes(' '+k+' ')||norm(t.key).startsWith(s))))?.p||null;
  if(open(t)){const M=K.filter(l=>!l.in&&l.k===t.key&&l.f===t.acct&&(!l.a||Math.abs(l.a-t.a)<.01));t.link=t.to||(M.find(l=>l.a)||M[0])?.to||(t.rule?.c||t.reg?'':named(t)||bare(t));}
 }
 /* A payment that lands on a loan is the repayment: counted once, here, and never as a transfer */
 const owed=new Map();L.forEach(t=>{if(t.loan&&t.a<0){const c=Math.round(-t.a*100);owed.has(c)?owed.get(c).push(t):owed.set(c,[t]);}});
 L.forEach(t=>{
  if(t.loan||t.a<=0||t.s==='ig'||!open(t))return;
  if(t.link&&!loans.has(t.link))return;
  let b=null,far=4*DAY;for(const i of owed.get(Math.round(t.a*100))||[]){const g=Math.abs(i.day-t.day);if(!i.paid&&g<=far&&(!t.link||i.acct===t.link)&&(!b||g<far)){b=i;far=g;}}
  if(b&&(t.link||!EVERYDAY.includes(guessCat(t.n)))){b.paid=true;t.loanTo=b.acct;}else if(t.link)t.loanTo=t.link;
  if(t.loanTo)t.link='';
 });
 /* Money that leaves one of your accounts and lands in another is a move, not spending or income. What you've said always wins. */
 const ins=new Map(),range={};
 L.forEach(t=>{const g=range[t.acct]??=[t.day,t.day];g[0]=Math.min(g[0],t.day);g[1]=Math.max(g[1],t.day);if(t.a<0&&!t.loan&&t.s!=='ig'&&open(t)){const c=Math.round(-t.a*100);ins.has(c)?ins.get(c).push(t):ins.set(c,[t]);}});
 const near=(t,fit)=>{let b=null,far=4*DAY;for(const i of ins.get(Math.round(t.a*100))||[]){const g=Math.abs(i.day-t.day);if(!i.pair&&i.acct!==t.acct&&g<=far&&(!i.link||i.link===t.acct)&&fit(i)&&(!b||g<far)){b=i;far=g;}}return b;};
 const match=(t,fit)=>{const b=near(t,fit);if(b){b.pair=t.pair=true;t.other=b.acct;b.other=t.acct;}};
 const outs=L.filter(t=>t.a>0&&!t.loanTo&&t.s!=='ig'&&open(t)),mine=t=>t.rule?.c&&t.rule.c!=='x';
 outs.forEach(t=>{if(t.link)match(t,i=>i.acct===t.link);});
 outs.forEach(t=>{if(!t.pair)match(t,i=>i.link===t.acct&&(!t.link||t.link===i.acct));});
 /* Paying off a card is never spending, because the card's own purchases already are */
 outs.forEach(t=>{if(!t.pair&&!t.link)match(t,i=>i.card&&(CARDY.test(say(t))||(CARDPAY.test(say(i))&&!mine(t)&&!EVERYDAY.includes(guessCat(t.n)))));});
 /* An "Income" answer given before the other account was added: if the same amounts keep leaving one account and landing in the other, it's a transfer */
 const again=new Map(),route=(t,i)=>t.acct+'|'+i.acct+'|'+i.key;outs.forEach(t=>{if(t.pair||t.link||EVERYDAY.includes(guessCat(t.n)))return;const i=near(t,i=>i.say==='in'&&!i.link);if(i){const k=route(t,i);again.set(k,(again.get(k)||new Set()).add(i.i));}});
 const moves=(t,i)=>i.say!=='in'||MOVEY.test(say(t))||MOVEY.test(say(i))||again.get(route(t,i))?.size>1;
 outs.forEach(t=>{if(!t.pair&&(t.link||(!mine(t)&&!EVERYDAY.includes(guessCat(t.n)))))match(t,i=>(!i.r||i.card)&&(!t.link||t.link===i.acct)&&(!!t.link||moves(t,i)));});
 /* You count the money leaving as spending: where it landed still isn't income */
 outs.forEach(t=>{if(t.pair||t.link||!(mine(t)||t.reg))return;const i=near(t,i=>i.say==='in'?moves(t,i):MOVEY.test(say(t))||MOVEY.test(say(i)));if(i){i.half=i.pair=true;i.other=t.acct;}});
 /* The same sender into the same account, outside what's been imported for the other one, is the same transfer */
 const from=new Map();L.forEach(t=>{if(t.a<0&&t.pair){const k=t.acct+'|'+t.key,g=from.get(k)||{o:new Set(),n:0,sure:false};g.o.add(t.other);g.n++;if(t.link||K.some(l=>!l.in&&l.f===t.other&&l.to===t.acct))g.sure=true;from.set(k,g);}});
 L.forEach(t=>{if(t.a>=0||t.loan||t.pair||t.link||t.ref||t.c||t.say)return;const g=from.get(t.acct+'|'+t.key);if(!g||g.o.size>1)return;const o=[...g.o][0],[a,b]=range[o];if(g.sure||(g.n>1&&(t.day<a-4*DAY||t.day>b+4*DAY)))t.link=o;});
 const seen=new Map();outs.forEach(t=>{if(t.pair){const k=t.acct+'|'+t.key,g=seen.get(k)||[];g.push(t.other);seen.set(k,g);}});
 outs.forEach(t=>{if(t.pair||t.link||mine(t)||EVERYDAY.includes(guessCat(t.n)))return;const g=seen.get(t.acct+'|'+t.key);if(!g||g.length<2||g.some(o=>o!==g[0]))return;const [a,b]=range[g[0]];if(t.day<a-4*DAY||t.day>b+4*DAY)t.link=g[0];});
 const own=new Set(store.accts().map(a=>norm(a.name)));
 const inCat=t=>{
  if(pick(t.c))return t.c;if(t.pair||t.link)return 'x';
  if(t.say)return t.say;if(t.rule?.i==='in'&&!t.card&&!from.has(t.acct+'|'+t.key))return 'in';
  if(t.ref)return pick(t.rule?.c!=='x'&&t.rule?.c,guessCat(t.n));
  if(t.card||own.has(norm(t.n))||OWN.test(say(t)))return 'x';
  return from.has(t.acct+'|'+t.key)?'':MOVEY.test(say(t))?'':'in';   /* could be either, so ask once */
 };
 const TG=new Map((cfg().tags||[]).map(q=>[q.k+'|'+q.a,q.g]));
 movedP=new Map();
 for(const t of L){
  t.tags=t.g||TG.get(t.key+'|'+t.a)||TG.get(t.key+'|'+(t.a>0?'out':'in'))||[];
  if(!t.other)t.other=t.link||'';
  t.cat=t.loan?'ln':t.loanTo?pick(t.c!=='x'&&t.c,t.rule?.c!=='x'&&t.rule?.c,t.reg?.cat,isHome(loans.get(t.loanTo))?'hou':'loa'):t.a>0?pick(t.c,(t.link||t.pair)&&'x',t.rule?.c,OWN.test(say(t))&&'x',t.reg?.cat,guessCat(t.n)):inCat(t);
  if(t.cat!=='x')t.other='';
  t.how=t.o||t.rule?.h||t.h||'';t.base=t.cat;
  if(t.reg&&(t.cat==='x'||t.s==='ig')){const o=movedP.get(t.reg.id);if(!o||t.day>o.day)movedP.set(t.reg.id,{day:t.day,x:t.cat==='x'&&t.s!=='ig',to:t.other});t.reg=null;}
  else if(t.reg){const o=movedP.get(t.reg.id);if(!o||t.day>=o.day)movedP.set(t.reg.id,{day:t.day,x:false});}
  if(t.s==='ig')t.cat='ig';t.on=!['x','in','ig','ln'].includes(t.cat);
 }
 for(const [k,v] of movedP)if(!v.x)movedP.delete(k);
 bookRev=store.rev;bookL=L.sort((a,b)=>b.day-a.day);
 /* Anything on the Unsorted screen stays out of the totals until it's dealt with */
 askL=detect().filter(x=>!x.stop);const ask=new Set(askL.flatMap(x=>x.L.map(t=>t.i)));
 bookL.forEach(t=>{t.wait=t.on&&(!t.cat||(ask.has(t.i)&&!t.c&&!t.rule?.c));t.ct=t.on&&!t.wait;});
 return bookL;
}
/* Regular payments that turned out to be transfers between your own accounts */
const moved=()=>{book();return movedP;};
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
/* The same payments from another file can be worded differently. When most of L is already in E (same amount within 3 days), L is a second copy. Returns L's copies, each with the one it repeats. */
function copies(E,L){
 if(E.length<5||L.length<5)return [];
 const day=t=>t.day??parse(t.d),D=E.map(day),lo=Math.min(...D)-3*DAY,hi=Math.max(...D)+3*DAY,by=new Map(),out=[];let near=0;
 E.forEach(t=>{const k=Math.round(t.a*100);by.has(k)?by.get(k).push(t):by.set(k,[t]);});
 [...L].sort((a,b)=>day(a)-day(b)).forEach(t=>{const d=day(t);if(d<lo||d>hi)return;near++;const G=by.get(Math.round(t.a*100))||[];let b=-1;G.forEach((e,i)=>{const g=Math.abs(day(e)-d);if(g<=3*DAY&&(b<0||g<Math.abs(day(G[b])-d)))b=i;});if(b>=0)out.push([t,G.splice(b,1)[0]]);});
 return out.length>=5&&out.length>=near*.7?out:[];
}
/* What a file would add: not already saved, and not a second copy */
function newIn(f){
 const id=acct(f.acct)?f.acct:'',all=csvTx(f).tx;let L=fresh(all,id);if(!id||!L.length)return {L,dup:0,live:0};
 const left=new Set(L),n=new Map(),sig=t=>`${t.d}|${t.a}|${t.n}`;all.forEach(t=>{if(!left.has(t))n.set(sig(t),(n.get(sig(t))||0)+1);});
 const E=Object.values(store.items).filter(d=>d.kind==='tx'&&d.acct===id).flatMap(d=>d.tx).filter(t=>{const c=n.get(sig(t));if(c)n.set(sig(t),c-1);return !c;});
 /* Anything the live feed already brought in: same amount within 4 days, each used once */
 const F=E.filter(t=>t.f).map(t=>({a:t.a,day:parse(t.d)})),was=L.length;
 L=L.filter(t=>{const d=parse(t.d);let b=-1;F.forEach((x,k)=>{const g=Math.abs(x.day-d);if(Math.abs(x.a-t.a)<.005&&g<=4*DAY&&(b<0||g<Math.abs(F[b].day-d)))b=k;});if(b>=0)F.splice(b,1);return b<0;});
 const C=new Set(copies(E.filter(t=>!t.f),L).map(x=>x[0]));
 return {L:f.both?L:L.filter(t=>!C.has(t)),dup:C.size,live:was-L.length};
}
/* Accounts already holding two copies, from imports made at different times */
let dupRev=-1,dupL=[];
function doubled(){
 if(dupRev===store.rev)return dupL;const by=new Map(),out=[];
 book().forEach(t=>{if(!t.f)by.has(t.acct)?by.get(t.acct).push(t):by.set(t.acct,[t]);});
 for(const [id,L] of by){
  if(!acct(id)||cfg().okdup?.includes(id))continue;
  const at=t=>parseInt(t.i.slice(0,8),36)||0,S0=[...L].sort((a,b)=>at(a)-at(b)),G=[];S0.forEach((t,i)=>{i&&at(t)-at(S0[i-1])<3000?G.at(-1).push(t):G.push([t]);});
  let have=G[0];const C=[];for(const g of G.slice(1)){const c=copies(have,g);C.push(...c);const x=new Set(c.map(y=>y[0]));have=[...have,...g.filter(t=>!x.has(t))];}
  if(C.length)out.push({id,C});
 }
 dupRev=store.rev;return dupL=out;
}
/* Keep the first copy, along with anything you'd changed on the second */
function dropCopies(id){
 const d=doubled().find(x=>x.id===id);if(!d)return;
 const gone=new Set(d.C.map(([t])=>t.i)),keep=new Map(d.C.map(([t,e])=>[e.i,t]));S.sheet=null;
 edit(`${plural(gone.size,'double-up')} removed`,()=>{
  patchTx(new Set(keep.keys()),t=>{const o=keep.get(t.i);if(!t.c&&!t.s)for(const k of ['c','to','s','p','one','g'])if(o[k]&&t[k]==null)t[k]=o[k];return t;});
  for(const x of Object.values(store.items))if(x.kind==='tx'&&x.tx.some(t=>gone.has(t.i))){const tx=x.tx.filter(t=>!gone.has(t.i));if(tx.length)store.items[x.id]={...x,tx};else delete store.items[x.id];}store.rev++;
 });
}
const dupBtn=()=>doubled().map(d=>`<button class="mbtn" data-act="dup" data-k="${esc(d.id)}">${icon('sort')}<span><b class="flag">Imported twice?</b><span>${esc(acct(d.id).name)} has ${plural(d.C.length,'transaction')} that look doubled up</span></span></button>`).join('');
function drawDup(o){
 const d=doubled().find(x=>x.id===o.dup);if(!d){S.sheet=null;$sheet.textContent='';$app.inert=false;return;}
 $sheet.innerHTML=`<div class="shade" data-act="shut"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="Imported twice?"><div class="sec" style="margin:0 0 6px"><h2>Imported twice?</h2><button class="lnk" data-act="shut">Cancel</button></div><p class="hint" style="margin-bottom:10px">${esc(acct(d.id).name)} has the same amounts on nearly the same days from two imports. A few examples:</p>${d.C.slice(0,4).map(([t,e])=>`<div class="row"><span class="t"><small>${esc(unDate(e.day,1))}: ${esc(nice(e.n))}</small><small>${esc(unDate(t.day,1))}: ${esc(nice(t.n))}</small></span><span class="v">${money(Math.abs(t.a))}</span></div>`).join('')}<button class="btn pri" style="margin-top:14px" data-act="dupgo" data-k="${esc(d.id)}">Remove ${plural(d.C.length,'double-up')}</button><button class="btn" style="margin-top:8px" data-act="dupok" data-k="${esc(d.id)}">They're all real</button></div>`;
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
const csvCard=f=>{const a=acct(f.acct);return a?isCard(a)||(a.card==null&&f.card):f.card;};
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
 const A=store.accts(),r=csvTx(f),{L:nw,dup,live}=newIn(f),D=r.tx.map(t=>t.d).sort(),yr=D.length&&D[0].slice(0,4)!==iso(today()).slice(0,4),d=x=>esc(fmtD(parse(x),{day:'numeric',month:'short',...(yr&&{year:'numeric'})})),open=f.open||!r.all;
 const col=(k,l,none)=>`<label class="f"><span class="lbl">${l}</span><select class="t-in" id="map-${i}-${k}" data-q="${i}" data-m="${k}"><option value="-1">${none}</option>${Array.from({length:f.W},(_,j)=>`<option value="${j}" ${f.map[k]===j?'selected':''}>${esc(f.head?.[j]||'Column '+(j+1))} (${esc((f.body.find(b=>b[j])?.[j]||'empty').slice(0,18))})</option>`).join('')}</select></label>`;
 return `<div class="card"><p class="fname">${esc(f.name)}</p>${r.all?`<div class="real" style="border:0;padding:0 0 12px"><span><b class="n">${nw.length?plural(nw.length,'new transaction'):'Nothing new'}</b><br>${D.length?`${d(D[0])} to ${d(D.at(-1))}`:'None in this time'}${r.cut?`<br>${plural(r.cut,'older payment')} left out`:''}</span><span style="text-align:right"><b>${money(sumA(nw.filter(t=>t.a>0)))}</b><br>out</span></div>`:'<p class="err">SNOUT can\'t tell which columns to use. Pick them below.</p>'}
 ${A.length?`<select class="t-in" id="csv-acct-${i}" data-q="${i}" data-c="acct" aria-label="Which account is ${esc(f.name)}?"><option value="">Which account is this?</option>${A.map(a=>`<option value="${esc(a.id)}" ${f.acct===a.id?'selected':''}>${esc(a.name)}</option>`).join('')}<option value="new" ${f.acct==='new'?'selected':''}>+ New account</option></select>`:''}
 ${f.acct==='new'?`<input class="t-in" style="margin-top:8px" id="csv-new-${i}" data-q="${i}" data-c="newAcct" maxlength="40" placeholder="Name this account, e.g. Everyday" aria-label="Account name" autocomplete="off" value="${esc(f.newAcct)}">`:''}
 ${acct(f.acct)?.feed?'<p class="err" style="margin:10px 0 0">This account has a live feed. Importing a file as well can count payments twice.</p>':''}
 ${live?`<p class="hint" style="margin-top:10px">${plural(live,'payment')} skipped, because your live feed already brought ${live>1?'them':'it'} in.</p>`:''}${dup?`<p class="hint" style="margin-top:10px">${f.both?`${plural(dup,'payment')} may be counted twice.`:`${plural(dup,'payment')} skipped, because this account already has the same amounts on nearly the same days.`}</p><button class="lnk" id="both-${i}" data-act="both" data-k="${i}">${f.both?'Skip them':'Import them anyway'}</button><br>`:''}
 <button class="lnk" data-act="fopen" data-k="${i}" aria-expanded="${open}">${open?'Hide details':'Looks wrong?'}</button>
 ${open?`${r.bad?`<p class="hint">${plural(r.bad,'line')} couldn't be read</p>`:''}${r.tx.slice(0,3).map(t=>txRow(t,1)).join('')}
 ${acct(f.acct)?.card==null?`<div class="f" style="margin-top:14px"><span class="lbl">What kind?</span><div class="seg" role="group">${[[0,'Bank account'],[1,'Credit card']].map(([k,n])=>`<button id="csvcard-${i}-${k}" data-act="csvcard" data-k="${i}|${k}" aria-pressed="${!!k===!!csvCard(f)}">${n}</button>`).join('')}</div></div>`:''}
 <label class="chk"><input type="checkbox" id="csv-flip-${i}" data-q="${i}" data-c="flip" ${f.flip?'checked':''}>Money in and out are the wrong way round</label>
 ${col('date','Date','Choose')}${col('name','Paid to','Choose')}${col('amt','Amount','Separate columns')}${f.map.amt<0?col('out','Money out','None')+col('inn','Money in','None'):''}${col('type','Payment type','None')}`:''}</div>`;
}
function vCsv(m){
 const n=m.q.reduce((s,f)=>s+newIn(f).L.length,0);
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
  if(!a){const nm=f.newAcct.trim();a=sameName(nm)||{...newAcct(nm),card:!!f.card||isCard({name:nm})};}
  if(!acct(a.id)||a.card==null||(f.ref&&!a.refs?.includes(f.ref))){a={...a,card:!!(a.card??(f.card||isCard(a)))};if(f.ref)a.refs=[...new Set([...(a.refs||[]),f.ref])];if(!await store.put(a))return fail(bad);}
  f.acct=a.id;const L=newIn(f).L;if(!await addTx(a.id,L))return fail(bad);
  added+=L.length;
 }
 S.busy=false;const n=matched()-was;
 S.imp=null;S.view='home';S.stack=[];S.hp=0;if(unCount())ACT.sortout();else{render();scrollTo(0,0);}
 toast(`${plural(added,'transaction')} imported${n>0?`, ${plural(n,'transfer')} matched`:''}`);
}

/* ---------- Spot payments that repeat ---------- */
const GAPS=[['w1',6,8],['w2',12,16],['m1',26,35],['m2',56,66],['m3',84,98],['m6',174,190],['y1',355,375]];
const EVERYDAY=['gro','eat','car','cas','sho'];
function freqOf(L){const g=L.slice(1).map((t,i)=>Math.round((t.day-L[i].day)/DAY)).filter(x=>x);if(!g.length)return '';if(g.length>1&&g.every(x=>x===28))return 'w4';return GAPS.find(([,lo,hi])=>g.filter(x=>x>=lo&&x<=hi).length>=g.length*.75)?.[0]||'';}
const nice=n=>{let s=noPlace(n,true).replace(/^(pos w\/d|eft-?pos|direct debit|automatic payment|bill payment|visa purchase|ap|dd)\b[\s\-:]*(?=\S)/i,'').replace(/-?\d\d:\d\d\s*;?\s*$|\s*;\s*$/,'').replace(/\b\d{3,}\b/g,' ').replace(/\s+(DD|AP)$/,'').replace(/\s+/g,' ').trim()||n;return s===s.toUpperCase()?s.toLowerCase().replace(/(^|[\s\-\/&(])([a-z])/g,(m,a,b)=>a+b.toUpperCase()):s;};
function detect(){
 const G=new Map(),out=[],no=new Set(cfg().no||[]),end={},P=store.pays();
 [...book()].reverse().forEach(t=>{end[t.acct]=Math.max(end[t.acct]||0,t.day);if(t.a>0&&t.on&&!t.reg&&!t.one&&!t.s){const k=t.acct+'|'+t.key;G.has(k)?G.get(k).push(t):G.set(k,[t]);}});
 const add=(L,freq,fix)=>{
  const z=L.at(-1),A=L.map(t=>t.a),varies=Math.max(...A)-Math.min(...A)>.02*z.a,settled=L.length>2&&A.at(-1)===A.at(-2),amount=varies&&!settled&&freq?sumA(L)/L.length:z.a,flags=[];let on=!!freq,stop=false;
  if(!freq||no.has(z.key+(fix?'|'+z.a:'')))return;
  if(varies&&!settled&&freq)flags.push('Amount varies, this is the average');
  if((end[z.acct]-z.day)/DAY>366/FREQ[freq].y*1.6){on=false;stop=true;flags.push('May have stopped, last paid '+fmtD(z.day,{day:'numeric',month:'short'}));}
  const twin=P.find(p=>Math.abs(p.amount-z.a)<.01&&p.freq===freq);if(twin){on=false;flags.push(`Same amount as ${twin.name}, which you already have`);}
  out.push({name:nice(z.n),amount:amount.toFixed(2),freq,date:z.d,acct:acct(z.acct)?z.acct:'',how:z.how,cat:z.cat,key:z.key,fix:!!fix,orig:amount.toFixed(2),on,stop,L,flags});
 };
 const good=L=>{const f=freqOf(L);if(!f)return '';const A=L.map(t=>t.a),spread=(Math.max(...A)-Math.min(...A))/L.at(-1).a,auto=L.some(t=>t.how==='dd'||t.how==='ap');return auto||(!EVERYDAY.includes(L[0].cat)&&(spread<=.02||(L.length>2&&spread<=.3)))?f:'';};
 for(const L of G.values()){
  const f=good(L);if(f){add(L,f);continue;}
  const by=new Map();L.forEach(t=>by.has(t.a)?by.get(t.a).push(t):by.set(t.a,[t]));
  if(by.size>1)for(const M of by.values()){const g=M.length>1&&good(M);if(g)add(M,g,true);}
 }
 return out.sort((a,b)=>b.on-a.on||FREQ[b.freq].y*b.amount-FREQ[a.freq].y*a.amount);
}

/* ---------- One transaction, one card: the same choices wherever you open it ---------- */
const ymAdd=(ym,n)=>iso(addMonths(parse(ym+'-01'),n)).slice(0,7),ymName=(ym,o={month:'long',year:'numeric'})=>fmtD(parse(ym+'-01'),o);
const lastYm=()=>book()[0]?.d.slice(0,7)||iso(today()).slice(0,7);
/* pay, in, ref (a refund), x (transfer), of (one-off), ig (ignored), or '' when SNOUT needs to ask */
const kindOf=t=>t.s==='ig'?'ig':t.cat==='ln'?'ln':t.cat==='x'?'x':t.s==='of'?'of':t.a>0?'pay':t.cat==='in'?'in':t.cat||t.ref?'ref':'';
const KIND={pay:'Payment',in:'Income',ref:'Refund',x:'Transfer',of:'One-off',ig:'Ignored',ln:'On the loan, not counted','':'Income or transfer?'};
const same=(L,f)=>L.every(t=>f(t)===f(L[0]))?f(L[0]):null;
/* Everything from the same payee, leaving alone any you've changed one at a time */
const scopeAll=(t,fix)=>book().filter(x=>x.key===t.key&&x.a>0===t.a>0&&(t.a>0||x.acct===t.acct)&&(x.i===t.i||(!x.s&&(!x.c||x.p)))&&(!fix||Math.abs(x.a-fix)<.01));
const FULL='Could not save. This device may be out of space.';
/* Every change goes through here: all of it is saved or none of it is, and it can be undone */
function edit(msg,fn){
 const old=store.items;store.items={...old};store.rev++;
 fn(store.items);store.rev++;
 if(!store.local()){store.items=old;store.rev++;render();toast(FULL);return false;}
 store.keepSafe();render();if(msg)toast(typeof msg==='function'?msg():msg,{items:old});return true;
}
const patchCfg=p=>{store.items.cfg={...cfg(),...p,id:'cfg',kind:'cfg'};store.rev++;};
function patchTx(ids,f){for(const d of Object.values(store.items))if(d.kind==='tx'&&d.tx.some(t=>ids.has(t.i)))store.items[d.id]={...d,tx:d.tx.map(t=>ids.has(t.i)?f({...t}):t)};store.rev++;}
/* Say what these are. L: the ones shown, all: remember it for this payee, fix: only this amount */
function setKind({L,all,fix},k,v=''){
 const t0=L[0],key=t0.key,out=t0.a>0;
 if(k==='ig'||k==='of')return patchTx(new Set(L.map(t=>t.i)),t=>{t.s=k;if(k==='of'&&v){t.c=v;delete t.to;delete t.p;}return t;});
 const F=(all?[...new Map([...scopeAll(t0,fix),...L].map(t=>[t.i,t])).values()]:L).filter(t=>!(k==='x'&&v&&t.acct===v)),ids=new Set(F.map(t=>t.i)),seen=new Set(L.map(t=>t.i));
 patchTx(ids,t=>{delete t.c;delete t.to;delete t.p;if(seen.has(t.i)&&!(t.s==='of'&&(k==='pay'||k==='ref')))delete t.s;if(!all){t.c=k==='x'?'x':k==='in'?'in':v;if(k==='x'&&v)t.to=v;}return t;});
 if(all){
  const R=cfg().rules||[],o=R.find(r=>r.k===key)||{},A=[...new Set(F.map(t=>t.acct))],rule=p=>patchCfg({rules:[...R.filter(r=>r.k!==key),{...o,...p,k:key}]}),
   drop=links().filter(l=>!(l.k===key&&!l.in===out&&A.includes(l.f)&&(!fix||l.a===fix)));
  if(out){patchCfg({links:[...drop,...(k==='x'&&v?A.map(f=>({k:key,f,a:fix||0,to:v})):[])]});if(!fix){if(k==='pay')rule({c:v});else if(!v)rule({c:'x'});else if(o.c==='x')rule({c:''});}}
  else{patchCfg({links:[...drop,...(k==='x'&&v?A.map(f=>({k:key,f,a:0,to:v,in:1})):[])]});if(k!=='ref')rule({ia:{...o.ia,...Object.fromEntries(A.map(f=>[f,k==='x'?'x':'in']))}});}
 }
 /* Whatever the rules worked out, what was just tapped is what shows */
 const want=k==='x'?'x':k==='in'?'in':v,bad=new Set(book().filter(t=>ids.has(t.i)&&(t.base!==want||(k==='x'&&v&&t.other!==v))).map(t=>t.i));
 if(bad.size)patchTx(bad,t=>{t.c=want;if(k==='x'&&v)t.to=v;if(all)t.p=1;return t;});
}
function addPay(t,x,freq,cat){const id='p'+uid();store.items[id]={id,kind:'pay',name:(x?.fix&&t.tags?.length===1?t.tags[0]:'')||x?.name||nice(t.n).slice(0,60),amount:x?+x.amount:t.a,freq,date:x?.date||t.d,acct:acct(t.acct)?t.acct:'',paused:false,how:t.how||(isCard(acct(t.acct))?'cc':''),cat:cat||'',key:t.key,fix:!!(x?x.fix:0),ok:1};store.rev++;}

/* The groups being shown right now, so a tap knows what it's about */
let CARDS={};
const gOf=k=>CARDS[k];
const what=g=>g.L.length>1?plural(g.L.length,g.L[0].a>0?'payment':'deposit'):nice(g.L[0].n);
/* id: this card's name on screen. g: {L newest first, all, fix, x: what was spotted as regular} */
function txCard(id,g,head){
 CARDS[id]=g;const t=g.L[0],out=t.a>0,k=same(g.L,kindOf)??'?',cat=same(g.L,t=>t.base),oth=same(g.L,t=>t.other),ref=k==='ref'||(k==='of'&&!out&&cat!=='in'),
  first=out?['pay','Payment']:ref?['ref','Refund']:['in','Income'],to=out?'To':'From',e=esc(id),reg=same(g.L,t=>t.reg?.id||'');
 const catB=`<button type="button" class="t-in catb" id="cb-${e}" data-act="gcat" data-k="${e}"><span>${esc(cat===null?'Mixed':(cat!=='x'&&cat!=='in'&&catName(cat))||'Category')}</span>${icon('fwd')}</button>`;
 return `${head}<div class="seg kinds" role="group" aria-label="What is it?">${[first,['x','Transfer'],['of','One-off'],['ig','Ignore']].map(([v,n])=>`<button id="k-${e}-${v}" data-act="tkind" data-k="${v}|${e}" aria-pressed="${k===v}">${n}</button>`).join('')}</div>
 ${k==='x'?`<button type="button" class="t-in catb one" id="ac-${e}" data-act="gacct" data-k="${e}"><span>${oth===null?'Different accounts':acct(oth)?`${to} ${dot(acct(oth))}${esc(acct(oth).name)}`:out?'Which account did it go to?':'Which account did it come from?'}</span>${icon('fwd')}</button>`
 :k==='ig'?'<p class="hint one">Left out of everything.</p>'
 :out?`<div class="duo">${catB}${k==='of'?'':`<select class="t-in" id="rg-${e}" data-reg="${e}" aria-label="Is it regular?">${g.x?`<option value="keep" selected>Looks ${FREQ[g.x.freq].n.toLowerCase()}</option>`:''}<option value="no" ${!g.x&&!reg?'selected':''}>Not regular</option>${reg&&store.items[reg]?`<option value="keep" selected>${FREQ[store.items[reg].freq].n}</option>`:''}<optgroup label="Regular, paid">${Object.entries(FREQ).map(([f,q])=>`<option value="${f}">${q.n}</option>`).join('')}</optgroup>${store.pays().length?`<optgroup label="Same as">${store.pays().sort((a,b)=>a.name.localeCompare(b.name)).map(p=>`<option value="p:${esc(p.id)}">${esc(p.name)}</option>`).join('')}</optgroup>`:''}</select>`}</div>`
 :ref?`<div class="one">${catB}<button class="lnk" data-act="gin" data-k="${e}">It's not a refund</button></div>`
 :`<button class="lnk" data-act="gref" data-k="${e}">It's a refund</button>`}
 ${tagRow(id,g)} ${k==='of'?`<p class="hint">Counts in ${out?'spending':'income'}, but not in your averages.</p>`:''}${g.x?`${g.x.flags.map(f=>`<p class="hint one">${esc(f)}</p>`).join('')}${cat&&k==='pay'?`<button class="btn sm one" data-act="gok" data-k="${e}">Looks right</button>`:''}`:''}`;
}
/* Opening any transaction, from anywhere */
const sheetTx=()=>{const o=S.sheet,t=book().find(x=>x.i===o.tx);if(!t)return null;const all=scopeAll(t);return {t,n:all.length,g:{L:o.all?[t,...all.filter(x=>x!==t)]:[t],all:!!o.all,fix:0}};};
function drawTx(o){
 const q=sheetTx();if(!q){S.sheet=null;$sheet.textContent='';$app.inert=false;return;}const {t,n,g}=q;
 const y=$sheet.querySelector('.sheet')?.scrollTop||0,f=document.activeElement?.id;
 $sheet.innerHTML=`<div class="shade" data-act="shut"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="Transaction">${(t.loan?(_,__,h)=>h+`<p class="hint">This is on the loan itself, so it isn't counted. The payment from your bank account is what counts as spending.</p>`:txCard)('tx',g,`<div class="txh"><b class="n">${esc(nice(t.n))}</b><b class="amtx ${t.a<0?'plus':''}">${t.a<0?'+':''}${money(Math.abs(t.a))}</b><p class="hint">${esc(fmtD(t.day,{weekday:'short',day:'numeric',month:'short',year:'numeric'}))}<br>${dot(acct(t.acct))}${esc(acct(t.acct)?.name||'No account')}${t.loanTo?`<br>Loan payment to ${esc(acct(t.loanTo)?.name||'your loan')}, counted once`:''}</p></div>${n>1&&!t.loan?`<div class="f"><span class="lbl">Change</span>${seg('scope',[['0','Just this one'],['1',`All ${n} from here`]],o.all?'1':'0')}</div>`:''}`)}<button class="btn pri" style="margin-top:16px" data-act="shut">Done</button></div>`;
 $sheet.querySelector('.sheet').scrollTop=y;if(f)document.getElementById(f)?.focus({preventScroll:true});
}
/* ---------- Tags: your own labels, such as which insurance a payment is for ---------- */
const allTags=()=>{const N=new Map();book().forEach(t=>t.tags.forEach(g=>N.set(g,(N.get(g)||0)+1)));return [...N].sort((a,b)=>a[0].localeCompare(b[0]));};
const tagRow=(id,g)=>{const T=same(g.L,t=>t.tags.join('\n'));return `<div class="tagr">${T==null?'<span class="hint">Different tags</span>':T?T.split('\n').map(x=>`<span class="tag">${esc(x)}</span>`).join(''):''}<button type="button" class="lnk" id="tg-${esc(id)}" data-act="gtag" data-k="${esc(id)}">${T===''?'+ Add a tag':'Edit tags'}</button></div>`;};
function askTags(g){
 const t=g.L[0],T=same(g.L,t=>t.tags.join('\n')),amt=g.all?(g.fix||0):Math.abs(t.a),twins=g.all?[]:book().filter(x=>x.key===t.key&&x.a===t.a&&x.i!==t.i);
 sheet({tags:1,g,sel:new Set(T?T.split('\n'):[]),amt,twins:twins.length,keep:true,ret:S.sheet});
}
function drawTags(o){
 const t=o.g.L[0],typed=document.getElementById('tgnew')?.value||'',f=document.activeElement?.id,A=[...new Set([...allTags().map(x=>x[0]),...o.sel])],w=t.a>0?'payments':'deposits';
 $sheet.innerHTML=`<div class="shade" data-act="shut"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="Tags"><div class="sec" style="margin:0 0 6px"><h2>Tags</h2><button class="lnk" data-act="shut">Cancel</button></div><p class="hint" style="margin-bottom:10px;overflow-wrap:anywhere">${esc(nice(t.n))}${o.g.all?`, ${esc(what(o.g))}`:`, ${money(Math.abs(t.a))}`}</p>
 ${A.length?`<div class="chips" role="group" aria-label="Tags">${A.map((x,i)=>`<button type="button" class="chip" id="tgc-${i}" data-act="tagpick" data-k="${esc(x)}" aria-pressed="${o.sel.has(x)}">${esc(x)}</button>`).join('')}</div>`:''}
 <div class="ncb"><input class="t-in" id="tgnew" maxlength="30" placeholder="New tag, like Contents insurance" aria-label="New tag" autocomplete="off" value="${esc(typed)}"><button class="btn" data-act="tagadd">Add</button></div>
 ${o.g.all?`<p class="hint">New ${w} from here will get the same tags.</p>`:`<label class="row"><span class="ck"><input type="checkbox" id="tgkeep" ${o.keep?'checked':''}></span><span class="t"><span>Every ${money(o.amt)} ${w.slice(0,-1)} from here</span><small>${o.twins?`${plural(o.twins,'other')} now, and any new ones`:'Any new ones get the same tags'}</small></span></label>`}
 <button class="btn pri" style="margin-top:14px" data-act="tagsave">Save tags</button></div>`;
 if(f)document.getElementById(f)?.focus({preventScroll:true});
}
/* Use the spelling already there, so "contents" and "Contents" don't become two tags */
function tagAdd(){
 const i=document.getElementById('tgnew'),v=i.value.replace(/\s+/g,' ').trim(),o=S.sheet;if(!v){i.focus();return false;}
 if(o.sel.size>=6){toast('Six tags is the most for one payment.');return false;}
 const x=[...allTags().map(t=>t[0]),...o.sel].find(t=>t.toLowerCase()===v.toLowerCase())||v;o.sel.add(x);o.keep=document.getElementById('tgkeep')?.checked??true;i.value='';render();return true;
}
function tagSave(){
 const o=S.sheet;if(document.getElementById('tgnew').value.trim()&&!tagAdd())return;
 const g=o.g,t0=g.L[0],G=[...o.sel],key=t0.key,out=t0.a>0,wide=g.all&&!g.fix,keep=g.all||document.getElementById('tgkeep').checked,a=wide?(out?'out':'in'):g.fix||t0.a;
 S.sheet=o.ret||null;
 edit(G.length?`Tagged ${G.join(', ')}`:'Tags removed',()=>{
  if(!keep)return patchTx(new Set(g.L.map(t=>t.i)),t=>({...t,g:G}));
  const old=cfg().tags||[],R=old.filter(q=>!(q.k===key&&(q.a===a||(wide&&(typeof q.a==='string'?q.a===a:q.a>0===out))))),base=R.some(q=>q.k===key&&q.a===(out?'out':'in'));
  patchCfg({tags:G.length||base?[...R,{k:key,a,g:G}]:R});
  patchTx(new Set(book().filter(t=>t.key===key&&(wide?t.a>0===out:t.a===a)).map(t=>t.i)),t=>{delete t.g;return t;});
 });
}
/* A choice has been made on a card */
function choose(g,k){
 const out=g.L[0].a>0,now=same(g.L,kindOf),base=same(g.L,t=>t.base),n=what(g);
 if(k===now&&k!=='x')return;
 if(k==='ig')return edit(`${n} ignored`,()=>setKind(g,'ig'));
 if(k==='x')return now==='x'?askAcct(g):toTransfer(g);
 const real=base!=='x'&&base!==null;
 if(k==='of'){
  if(real)return edit(`${n} marked one-off`,()=>setKind(g,'of',!out&&!base&&!g.L[0].ref?'in':''));
  return out?askCat(g,c=>edit(`${n} marked one-off`,()=>setKind(g,'of',c))):edit(`${n} marked one-off`,()=>setKind(g,'of','in'));
 }
 if(k==='in')return edit(`${n} marked as income`,()=>setKind(g,'in'));
 if(real&&(now==='ig'||now==='of'))return edit(`${n} back to normal`,()=>patchTx(new Set(g.L.map(t=>t.i)),t=>{delete t.s;return t;}));
 askCat(g);
}
/* If the other side is already in SNOUT there's nothing to ask */
function toTransfer(g){
 const old=store.items,ids=new Set(g.L.map(t=>t.i));store.items={...old};store.rev++;setKind(g,'x');const L=book().filter(t=>ids.has(t.i)),to=same(L,t=>t.other);store.items=old;store.rev++;
 if(to&&acct(to)&&L.every(t=>t.pair))return edit(`Transfer ${g.L[0].a>0?'to':'from'} ${acct(to).name}`,()=>setKind(g,'x',g.all?to:''));
 askAcct(g);
}
function askAcct(g){
 const out=g.L[0].a>0,A=[...new Set(g.L.map(t=>t.acct))];
 sheet({acct:1,in:!out,name:what(g)===nice(g.L[0].n)?`${nice(g.L[0].n)}, ${money(Math.abs(g.L[0].a))}`:`${nice(g.L[0].n)}, ${what(g)}`,from:A.length===1?A:[],ret:S.sheet,done(id){const was=matched();edit(()=>{const m=matched()-was;return `${id&&out&&isLoan(acct(id))?`Loan payment to ${acct(id).name}`:id?`Transfer ${out?'to':'from'} ${acct(id).name}`:'Marked as a transfer'}${m>0?`, ${m} matched`:''}`;},()=>setKind(g,'x',id));}});
}
function askCat(g,done){const v=same(g.L,t=>t.base);sheet({pick:1,name:nice(g.L[0].n)+(g.L.length>1?`, ${what(g)}`:''),v:v&&v!=='x'&&v!=='in'?v:'',ret:S.sheet,done:done||(c=>sortAs([g],c))});}
/* Category for one card or several. Anything spotted as regular is added to Payments at the same time. */
function sortAs(G,c){
 const keys=G.map(g=>g.L[0].key),ok=edit(G.length>1?`${G.length} sorted as ${catName(c)}`:`Sorted as ${catName(c)}`,()=>G.forEach(g=>{setKind(g,g.L[0].a>0?'pay':'ref',c);if(g.x&&g.x.on)addPay(g.L[0],g.x,g.x.freq,c);}));
 if(!ok)return;S.un?.sel?.clear();
 const W=new Set(keys.map(lead).filter(Boolean)),M=S.view==='sort'&&!S.sheet?sortGroups().filter(g=>g.L[0].a>0&&!keys.includes(g.L[0].key)&&W.has(lead(g.L[0].key))):[];
 if(M.length){S.sheet={same:M.map(g=>({g,on:true})),cat:c};render();}
}
/* The regular payment list on a card */
function setReg(g,v){
 const t=g.L[0],p=t.reg,key=t.key,ids=new Set(g.L.map(t=>t.i)),un=()=>patchTx(ids,t=>{delete t.one;return t;}),no=()=>patchCfg({no:[...new Set([...(cfg().no||[]),key+(g.x?.fix?'|'+(+g.x.orig):p?.fix?'|'+p.amount:'')])]});
 if(v==='keep')return;
 if(v==='no'){
  if(!p&&!g.x)return;
  if(p&&!g.all)return edit('This one isn\'t regular',()=>patchTx(ids,t=>({...t,one:1})));
  return edit(p?`${p.name} removed from Payments`:'Not a regular payment',()=>{no();if(p){delete store.items[p.id];store.rev++;}});
 }
 if(v.startsWith('p:')){const q=store.items[v.slice(2)];if(q)edit(`Part of ${q.name}`,()=>{un();store.items[q.id]={...q,key,fix:false};store.rev++;});return;}
 const c=same(g.L,t=>t.base),cat=c&&c!=='x'&&c!=='in'?c:'';
 edit(`${FREQ[v].n} payment ${p?'saved':'added'}`,()=>{un();if(p){store.items[p.id]={...store.items[p.id],freq:v};store.rev++;}else addPay(t,g.x,v,cat);});
}

/* ---------- Lists of transactions ---------- */
const txRow=(t,plain)=>{const k=kindOf(t),l=k==='x'?moveName(t):k==='pay'||k==='ref'||k==='of'?(t.cat==='in'?'Income':catName(t.cat)||'Not sorted'):KIND[k];
 const i=`<span class="day"><b>${fmtD(t.day??parse(t.d),{day:'numeric'})}</b><span>${fmtD(t.day??parse(t.d),{month:'short'})}</span></span><span class="t"><b class="n">${esc(nice(t.n))}</b>${!plain&&t.tags?.length?`<span class="tags">${t.tags.map(x=>`<span class="tag">${esc(x)}</span>`).join('')}</span>`:''}<small>${plain?(t.a<0?'Money in':'Payment'):`${t.wait?`<span class="flag">${esc(l)}</span>`:esc(l)}${k==='ref'?' · Refund':''}${k==='of'?' · One-off':''}${t.reg?' · Regular':''}${t.loanTo?' · Loan payment':''}</small><small>${dot(acct(t.acct))}${esc(acct(t.acct)?.name||'No account')}`}</small></span><span class="v ${t.a<0?'plus':''}">${t.a<0?'+':''}${money(Math.abs(t.a))}</span>`;
 return plain?`<div class="row">${i}</div>`:`<button class="row ${k==='ig'?'off':''}" data-act="tx" data-k="${esc(t.i)}">${i}</button>`;};
function groups(L){const G=new Map();L.forEach(t=>{const g=G.get(t.cat);g?(g.v+=t.a,g.c++):G.set(t.cat,{k:t.cat,n:catName(t.cat),v:t.a,c:1});});return [...G.values()].sort((a,b)=>b.v-a.v);}
/* One time filter, used by Transactions and Unsorted */
const UP={all:'All',1:'Month',3:'3 months',c:'Dates'},cu=()=>S.view==='txs'?S.tf.u:S.up;
const upSpan=u=>{if(u.p==='all')return null;if(u.p==='c')return [parse(u.from)||-Infinity,parse(u.to)||Infinity];const to=u.ym||lastYm();return [parse(ymAdd(to,1-u.p)+'-01'),addMonths(parse(to+'-01'),1)-DAY];};
const inUp=u=>{const s=upSpan(u);return s?t=>t.day>=s[0]&&t.day<=s[1]:()=>true;};
function upBar(u){
 const m=u.p==='1'||u.p==='3',to=u.ym||lastYm(),a=m?ymAdd(to,1-u.p):to;
 return `<div style="margin-bottom:12px">${seg('up',['all','1','3','c'].map(k=>[k,UP[k]]),u.p)}${m?`<div class="mon" style="margin:10px 0 0"><button class="back" id="upprev" data-act="upmon" data-k="-1" aria-label="Earlier">${icon('back')}</button><b>${esc(a===to?ymName(to):ymName(a,{month:'short',year:'numeric'})+' to '+ymName(to,{month:'short',year:'numeric'}))}</b><button class="back" id="upnext" data-act="upmon" data-k="1" aria-label="Later" ${to>=lastYm()?'disabled':''}>${icon('fwd')}</button></div>`:u.p==='c'?`<div class="two" style="margin-top:10px">${[['from','From'],['to','To']].map(([k,l])=>`<label class="f" style="margin:0"><span class="lbl">${l}</span><input class="t-in" type="date" id="up-${k}" data-up="${k}" value="${esc(u[k])}"></label>`).join('')}</div>`:''}</div>`;
}
/* The time showing on the home screen, as a filter */
const homeUp=()=>{const J=S.proj&&project(),[a,b]=J?.ready?J.R:homeRange();return S.per==='m'&&!J?.ready?{p:'1',ym:iso(a).slice(0,7),from:'',to:''}:{p:'c',ym:'',from:iso(a),to:iso(b)};};
const SHOW={all:['Everything',()=>true],out:['Payments',t=>t.ct],in:['Income',t=>t.cat==='in'],reg:['Regular payments',t=>t.ct&&!!t.reg],x:['Transfers',t=>t.cat==='x'],of:['One-off',t=>t.s==='of'],ig:['Ignored',t=>t.cat==='ig'],un:['Unsorted',t=>t.wait]};
const showFit=s=>s.startsWith('t:')?t=>t.tags.includes(s.slice(2)):s.startsWith('c:')?t=>t.ct&&t.cat===s.slice(2):(SHOW[s]||SHOW.all)[1];
function openTxs(o){S.tf={show:'all',acct:'',q:'',max:100,u:homeUp(),...o};go('txs');}
function vTxs(){
 const f=S.tf;if(!book().length)return bar('Transactions')+`<div class="empty"><b>Nothing to sniff yet</b>Download your transactions as a CSV from your bank's website, then import them to see where all your money goes.</div><button class="btn pri" data-act="import">Import transactions</button>`;
 const q=f.q.trim().toLowerCase(),fit=f.fit||showFit(f.show),t0=inUp(f.u),L=book().filter(t=>t0(t)&&fit(t)&&(!f.acct||t.acct===f.acct)&&(!q||(t.n+' '+catName(t.cat)+' '+t.tags.join(' ')+' '+Math.abs(t.a).toFixed(2)).toLowerCase().includes(q))),C=catUse(),o=(v,n)=>`<option value="${esc(v)}" ${!f.fit&&f.show===v?'selected':''}>${esc(n)}</option>`;
 const T=['x','ig','un'].includes(f.show)&&!f.fit?'':f.show==='in'?money(incomeOf(L)):(f.show==='all'||f.show.startsWith('t:'))&&!f.fit?`${money(sumA(L.filter(t=>t.ct)))} spent`:money(sumA(L));
 return bar('Transactions')+upBar(f.u)+`<div class="duo"><select class="t-in" id="tshow" data-tf="show" aria-label="Show">${f.fit?`<option value="" selected>${esc(f.name)}</option>`:''}${Object.entries(SHOW).map(([k,s])=>o(k,s[0])).join('')}<optgroup label="Category">${allCats().filter(([k])=>C[k]||f.show==='c:'+k).map(([k,n])=>o('c:'+k,n)).join('')}</optgroup>${allTags().length?`<optgroup label="Tag">${allTags().map(([n])=>o('t:'+n,n)).join('')}</optgroup>`:''}</select><select class="t-in" id="tacct" data-tf="acct" aria-label="Account"><option value="">All accounts</option>${store.accts().map(a=>`<option value="${esc(a.id)}" ${f.acct===a.id?'selected':''}>${esc(a.name)}</option>`).join('')}</select></div>
 <input class="t-in" style="margin-top:8px" id="q" placeholder="Search" autocomplete="off" value="${esc(f.q)}" aria-label="Search name, category or amount">
 <div class="card real" style="padding:14px;margin-top:12px"><span>${plural(L.length,'transaction')}</span><b>${T}</b></div>
 ${L.length?`<div class="card list">${L.slice(0,f.max).map(t=>txRow(t)).join('')}</div>${L.length>f.max?`<button class="btn" data-act="more">Show more</button>`:''}`:'<div class="empty">Nothing here.</div>'}`;
}
const ncBox=()=>`<div class="ncb"><input class="t-in" id="nc" maxlength="30" placeholder="New category name" aria-label="New category name" autocomplete="off" value="${esc(S.ncv)}"><button type="button" class="btn pri" data-act="ncadd">Add</button></div>`;

/* ---------- Unsorted: anything SNOUT needs you to look at, newest first ---------- */
let grpRev=-1,grpL=[];
function sortAll(){
 const B=book();if(grpRev===store.rev)return grpL;
 const G=[],used=new Set(),M=new Map();
 askL.forEach(x=>{x.L.forEach(t=>used.add(t.i));G.push({id:'r|'+x.acct+'|'+x.key+'|'+(x.fix?x.orig:''),x,all:true,fix:x.fix?+x.orig:0,L:[...x.L].reverse()});});
 B.forEach(t=>{if(!t.on||t.cat||used.has(t.i))return;const k=(t.a>0?'o|':'i|'+t.acct+'|')+t.key;M.has(k)?M.get(k).L.push(t):M.set(k,{id:k,all:true,fix:0,L:[t]});});
 grpRev=store.rev;return grpL=[...G,...M.values()];
}
const sortGroups=()=>{const f=inUp(S.up);return sortAll().map(g=>({...g,L:g.L.filter(f)})).filter(g=>g.L.length).sort((a,b)=>b.L[0].day-a.L[0].day);};
const unCount=()=>sortAll().length;
const unBtn=()=>{const n=unCount(),v=sumA(inRange(homeRange()).filter(t=>t.wait&&t.a>0));return n?`<button class="mbtn" data-act="sortout">${icon('sort')}<span><b>Unsorted</b><span>${n} to check${v>0&&!S.proj?`. ${money(v)} not counted above yet`:''}</span></span></button>`:'';};
const unDate=(d,n)=>(n>1?'last ':'')+fmtD(d,{day:'numeric',month:'short',...(new Date(d).getUTCFullYear()!==new Date(today()).getUTCFullYear()&&{year:'numeric'})});
const ticked=()=>{const u=S.un;return u?.sel?.size?sortGroups().slice(0,u.max).filter(g=>u.sel.has(g.id)):[];};
const readyReg=()=>sortGroups().filter(g=>g.x?.on&&same(g.L,t=>t.base)&&same(g.L,kindOf)==='pay');
function vSort(){
 const u=S.un||(S.un={see:'',sel:new Set(),max:40}),G=sortGroups(),any=unCount(),sel=ticked(),ready=readyReg().length;
 return bar('Unsorted')+`${any?upBar(S.up)+'<p class="hint" style="margin-bottom:12px">Answer once and SNOUT remembers. To do several at once, tick them and choose one category.</p>':''}${G.slice(0,u.max).map((g,i)=>{const t=g.L[0],on=u.see===g.id,n=g.L.length,out=t.a>0;
  return `<div class="card">${txCard('u'+i,g,`<div class="unr">${out?`<label class="ck"><input type="checkbox" id="tk-${i}" data-tick="${esc(g.id)}" ${u.sel.has(g.id)?'checked':''} aria-label="Tick ${esc(nice(t.n))}"></label>`:''}<span class="t"><b class="n">${esc(nice(t.n))}</b><button class="see" id="see-${i}" data-act="unsee" data-k="${esc(g.id)}" aria-expanded="${on}"><span>${plural(n,out?'payment':'deposit')}, ${unDate(t.day,n)}</span>${icon('fwd')}</button></span><b class="v ${out?'':'plus'}">${out?'':'+'}${money(Math.abs(sumA(g.L)))}</b></div>${on?`<div class="seen">${g.L.slice(0,100).map(t=>txRow(t)).join('')}${n>100?`<p class="hint">Showing the latest 100 of ${n}.</p>`:''}</div>`:''}`)}</div>`;}).join('')}${G.length>u.max?`<button class="btn" data-act="unmore">Show ${Math.min(40,G.length-u.max)} more of ${G.length-u.max}</button>`:''}
 ${G.length?'':any?'<div class="empty"><b>Nothing here</b>Nothing to sort in this time.</div>':'<div class="empty"><b>All sorted</b>Nothing left to check.</div>'}${sel.length?dock(`Choose category for ${sel.length}`,'cattick'):ready?dock(`Add ${plural(ready,'regular payment')}`,'unall'):dock('Done','back')}`;
}

/* ---------- Sheets: a transaction, an account to pick, or a category to pick ---------- */
const $sheet=document.createElement('div');document.body.append($sheet);
function sheet(o){S.sheet=o;render();$sheet.querySelector('.sheet button')?.focus({preventScroll:true});}
function shut(){S.sheet=S.sheet?.ret||null;render();}
/* Close a picker, go back to what opened it, and use the answer */
function answer(v){const o=S.sheet;if(!o?.done)return;S.sheet=o.ret||null;o.done(v);render();}
function drawSheet(){
 const o=S.sheet;$app.inert=!!o;if(!o){$sheet.textContent='';return;}
 if(o.tx)return drawTx(o);if(o.tags)return drawTags(o);if(o.dup)return drawDup(o);if(o.prof)return drawProf();if(o.pick)return drawCats(o);if(o.same)return drawSame(o);
 const typed=document.getElementById('mvnew')?.value||'';
 $sheet.innerHTML=`<div class="shade" data-act="shut"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="Transfer ${o.in?'from':'to'}"><div class="sec" style="margin:0 0 6px"><h2>Transfer ${o.in?'from':'to'}</h2><button class="lnk" data-act="shut">Cancel</button></div><p class="hint" style="margin-bottom:6px;overflow-wrap:anywhere">${esc(o.name)}</p>${store.accts().filter(a=>!o.from.includes(a.id)).map(a=>`<button class="row" data-act="moveto" data-k="${esc(a.id)}"><span class="t"><b class="n">${dot(a)}${esc(a.name)}</b></span></button>`).join('')}<div class="ncb"><input class="t-in" id="mvnew" maxlength="40" placeholder="New account name" aria-label="New account name" autocomplete="off" value="${esc(typed)}"><button class="btn pri" data-act="movenew">Add</button></div><button class="lnk" data-act="moveto" data-k="">An account that isn't in SNOUT</button></div>`;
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
 const k=await makeCat(n);if(!k)return toast(FULL);answer(k);
}
function sameSave(){
 const o=S.sheet,G=o.same.filter(x=>x.on).map(x=>x.g);S.sheet=null;if(!G.length)return render();
 edit(`${G.length} more sorted as ${catName(o.cat)}`,()=>G.forEach(g=>{setKind(g,'pay',o.cat);if(g.x?.on)addPay(g.L[0],g.x,g.x.freq,o.cat);}));
}
function undoLast(){
 const u=S.undo;S.undo=null;$layer.textContent='';if(!u?.items)return;
 const now=store.items;store.items=u.items;store.rev++;const ok=store.local();if(!ok){store.items=now;store.rev++;}
 if(S.sheet&&!S.sheet.tx)S.sheet=null;render();toast(ok?'Undone':'Could not undo. Try again.');
}
function drawSame(o){
 const y=$sheet.querySelector('.sheet')?.scrollTop||0,f=document.activeElement?.id,n=o.same.filter(x=>x.on).length;
 $sheet.innerHTML=`<div class="shade" data-act="shut"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="Sort these too?"><div class="sec" style="margin:0 0 6px"><h2>Sort these too?</h2><button class="lnk" data-act="shut">No thanks</button></div><p class="hint" style="margin-bottom:6px">Similar names. Untick any that aren't ${esc(catName(o.cat))}.</p>${o.same.map((x,i)=>`<label class="row"><span class="ck"><input type="checkbox" id="same-${i}" data-same="${i}" ${x.on?'checked':''}></span><span class="t"><b class="n">${esc(nice(x.g.L[0].n))}</b><small>${plural(x.g.L.length,'payment')}</small></span><span class="v">${money(sumA(x.g.L))}</span></label>`).join('')}<button class="btn pri" style="margin-top:14px" data-act="samesave">${n?`Sort ${n} as ${esc(catName(o.cat))}`:'Leave them'}</button></div>`;
 $sheet.querySelector('.sheet').scrollTop=y;if(f)document.getElementById(f)?.focus({preventScroll:true});
}
async function moveNew(){
 const n=document.getElementById('mvnew').value.trim();if(!n)return document.getElementById('mvnew').focus();
 const a=sameName(n)||newAcct(n);if(S.sheet.from.includes(a.id))return toast('That is the account it\'s already in.');
 if(!acct(a.id)&&!await store.put(a))return toast(FULL);
 answer(a.id);
}
/* A payment on the Payments screen that is really a transfer */
function payMove(){
 const p=store.items[S.draft.id],k=p.key||payee(p.name),A=[...new Set(book().filter(t=>t.a>0&&t.reg?.id===p.id).map(t=>t.acct))];if(!A.length)A.push(p.acct);
 sheet({acct:1,name:p.name,from:A.length===1?A:[],done(id){
  const L=book().filter(t=>t.a>0&&t.reg?.id===p.id);
  if(edit(id?`Now a transfer to ${acct(id).name}`:'Now a transfer',()=>{if(L.length)setKind({L,all:true,fix:p.fix?p.amount:0},'x',id);else if(id)patchCfg({links:[...links(),...A.map(f=>({k,f,a:p.fix?p.amount:0,to:id}))]});delete store.items[p.id];store.rev++;}))back();}});
}

async function addCat(){
 const n=S.ncv.trim();if(!n)return;if(!await makeCat(n))return toast(FULL);S.ncv='';render();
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
 if(S.per==='q'){const m=Math.floor(d.getUTCMonth()/3)*3+o*3;return [Date.UTC(y,m,1),Date.UTC(y,m+3,0)];}
 return [Date.UTC(y+o,0,1),Date.UTC(y+o,11,31)];
}
const rangeName=([a,b])=>{const A=new Date(a),B=new Date(b),y=A.getUTCFullYear(),far=y!==B.getUTCFullYear(),one=A.getUTCDate()===1&&new Date(b+DAY).getUTCDate()===1;
 if(one&&b-a<31*DAY)return ymName(iso(a).slice(0,7));if(one&&!far&&b-a>360*DAY)return String(y);
 return `${fmtD(a,{day:'numeric',...((far||A.getUTCMonth()!==B.getUTCMonth())&&{month:'short'}),...(far&&{year:'numeric'})})} to ${fmtD(b,{day:'numeric',month:'short',year:'numeric'})}`;};
const inRange=([a,b])=>book().filter(t=>t.day>=a&&t.day<=b);

/* ---------- Budget: a goal for any category, kept in the period it was typed in. It covers everything except regular payments. ---------- */
const goals=()=>(cfg().goals||[]).filter(g=>catName(g.k)&&PER[g.p]);
const goalIn=(g,k=S.per)=>g.a*PER[g.p].y/PER[k].y;
const setAside=()=>goals().reduce((s,g)=>s+goalIn(g),0)+total(live());
/* Spending a budget covers, by category, and the regular payments it leaves out */
const byCat=(L,f)=>{const m=new Map();L.forEach(t=>{if(t.ct&&f(t))m.set(t.cat,(m.get(t.cat)||0)+t.a);});return m;};
const flexOf=L=>byCat(L,t=>!t.reg),regOf=L=>byCat(L,t=>!!t.reg);
/* Before anything is imported there is no spending to show, so show what regular payments need */
function asideBox(cnt,sum){
 const P=PER[S.per];
 return `<section class="card sum"><div class="lbl" style="margin-top:0">Set aside each ${P.each}</div><div class="big">${money(setAside())}</div><div class="real"><span>Going out in the next ${P.next}<br>${plural(cnt,'payment')}</span><b>${money(sum)}</b></div></section>`;
}
/* ---------- Projected: a typical week, 2 weeks, month or year, from the history you pick ---------- */
const HIST={1:'1 month',3:'3 months',6:'6 months',12:'12 months'};
/* The last n months with every amount scaled to one period, leaving out one-offs. Each account is scaled by how much history it has itself, so one imported later isn't undercounted. */
let histRev=-1,histM=new Map();
function histOf(n,k){
 const B=book();if(histRev!==store.rev){histRev=store.rev;histM.clear();}const id=n+k;if(histM.has(id))return histM.get(id);
 let out=null;const z=B[0]?.day,first={};
 if(B.length){
  B.forEach(t=>first[t.acct]=Math.min(first[t.acct]??Infinity,t.day));
  const old=Math.min(...Object.values(first)),have=(z-old)/DAY+1;out={have,old,z};
  if(have>=14){
   const a=addMonths(z,-n)+DAY,base=Math.max(a,old),whole=base===a?n/12:have/365,f={},short=[];
   for(const c in first){const late=first[c]>base+10*DAY;f[c]=1/((late?Math.max(28,(z-first[c])/DAY+1)/365:whole)*PER[k].y);if(late&&B.some(t=>t.acct===c&&t.ct))short.push([c,first[c]]);}
   Object.assign(out,{R:[base,z],full:base-a<=Math.min(10,n*3)*DAY,short,L:B.filter(t=>t.day>=a&&t.s!=='of').map(t=>({...t,a:t.a*f[t.acct]}))});
  }
 }
 histM.set(id,out);return out;
}
/* Which of the choices there is really enough history for */
const covers=()=>Object.keys(HIST).filter(n=>histOf(+n,S.per)?.full);
function project(){
 const C=covers(),n=S.ph||C.filter(x=>+x<=3).at(-1)||'1',h=histOf(+n,S.per);
 return h&&{...h,n,C,ready:!!h.full};
}
/* The last 3 months, for averages */
const lately=(k=S.per)=>{const h=histOf(3,k);return h?.L?h:null;};
const overWhat=()=>{const h=lately();return !h||h.full?'the last 3 months':`only ${longName(h.have)} of history, so it's rough`;};
const longName=d=>d<56?plural(Math.max(1,Math.floor(d/7)),'week'):plural(Math.floor(d/30.4),'month');
const warn=(t,b,more='')=>`<div class="warn" role="status"><b>${t}</b>${b}${more}</div>`;
/* Asked for more history than there is: say so instead of guessing */
function projStop(P){
 const best=P.C.filter(n=>+n<+P.n).at(-1);
 return warn(`Not enough history for ${HIST[P.n]}`,`<p>SNOUT has about ${longName(P.have)}, from ${esc(fmtD(P.old,{day:'numeric',month:'short',year:'numeric'}))}. A projection from this wouldn't be reliable.</p>`,`<div class="two">${best?`<button class="btn" data-act="hist" data-k="${best}">Use ${HIST[best]}</button>`:''}<button class="btn" data-act="import">Import more</button></div>`);
}
/* Enough history overall, but something in it could throw the figures out */
function projNote(P,T,W){
 const N=[],day=d=>fmtD(d,{day:'numeric',month:'short'}),name=k=>esc(acct(k)?.name||'One account');
 if(W>.1*(T+W))N.push(`About ${money(W)} each ${PER[S.per].each} is still in Unsorted, so spending is really higher than this.`);
 P.short.forEach(([k,d])=>N.push(`${name(k)} only goes back to ${day(d)}, so its share is a guess from less.`));
 const last={};book().forEach(t=>(last[t.acct]??={d:t.day,n:0}).n++);
 for(const k in last)if(acct(k)&&last[k].n>7&&P.z-last[k].d>31*DAY)N.push(`${name(k)} has nothing after ${day(last[k].d)}. Import its latest transactions.`);
 if(S.per==='y'&&P.n!=='12')N.push(`A year guessed from ${HIST[P.n]} can miss bills you only pay once or twice a year.`);
 return N.length?warn('Treat this as a rough guide',`<ul>${N.map(x=>`<li>${x}</li>`).join('')}</ul>`):'';
}

/* What a category has averaged lately/* What a category has averaged lately, for one period: up to the last 3 months of transactions */
function usual(k,flex){const u={};lately(k)?.L.forEach(t=>{if(t.ct&&!(flex&&t.reg))u[t.cat]=(u[t.cat]||0)+t.a;});return u;}
const goalStr=(g,k)=>g?String(+goalIn(g,k).toFixed(2)):'';
/* Take what has been typed; goals that weren't touched keep their exact amount */
function goalsTyped(){
 const b=S.bd;
 for(const k in b.s){const v=b.s[k].trim();if(v===goalStr(b.g[k],b.p))continue;if(!v){delete b.g[k];continue;}const a=amountOf(v);if(isNaN(a))return `${catName(k)} needs an amount like 85 or 85.50.`;if(a)b.g[k]={k,a,p:b.p};else delete b.g[k];}
 b.s={};return '';
}
function vBudget(){
 const b=S.bd,u=usual(b.p,1),reg={};live().forEach(p=>{const c=payCat(p);reg[c]=(reg[c]||0)+per(p,b.p);});
 return bar('Budgets')+`<p class="hint" style="margin-bottom:12px">Fill in the ones you want and leave the rest blank. Regular payments aren't counted, so only budget for what's on top of them.</p>${seg('bper',Object.entries(PER).map(([k,p])=>[k,p.n]),b.p)}${S.err?`<p class="err" role="alert" style="margin-top:12px">${esc(S.err)}</p>`:''}
 <div class="card list" style="margin-top:12px">${b.order.map(k=>{const n=catName(k),h=[u[k]>0&&`Usually ${money(u[k])}`,reg[k]>0&&`${money(reg[k])} regular, not counted`].filter(Boolean);return `<label class="row"><span class="t"><b class="n">${esc(n)}</b>${h.map(x=>`<small>${x}</small>`).join('')}</span><span class="amt gin">$<input id="goal-${esc(k)}" data-goal="${esc(k)}" inputmode="decimal" autocomplete="off" placeholder="0" aria-label="${esc(n)} budget each ${PER[b.p].each}" value="${esc(b.s[k]??goalStr(b.g[k],b.p))}"></span></label>`;}).join('')}</div>${dock('Save budgets','goalsave')}`;
}
async function goalSave(){
 const e=goalsTyped();if(e)return fail(e);
 if(!await saveCfg({goals:Object.values(S.bd.g)}))return fail(FULL);
 back();toast('Budgets saved');
}

/* ---------- Spent: a pie of the biggest categories, with every category behind it ---------- */
/* Five colours. Each category asks for the same one every time, so it rarely changes between periods. */
function pieColors(G){
 const all=groups(book().filter(t=>t.ct)).map(g=>g.k),used=new Set(),C={};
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
 const I=incomeOf(L),any=L.some(t=>t.cat==='in'),ask=L.some(t=>t.wait&&t.a<0&&!t.ref),max=Math.max(I,T,1),d=I-T,w=v=>v>0?Math.max(1.5,v/max*100):0;
 return `<div class="vs"><button class="vsr" id="vsin" data-act="income" ${any?'':'disabled'}><span>Income${any?icon('fwd'):''}</span><b>${money(I)}</b></button><div class="vsb" aria-hidden="true"><i style="width:${w(I)}%"></i><u style="width:${w(T)}%"></u></div><div class="vsr"><span>Spent</span><b>${money(T)}</b></div>
 ${any?`<p class="vsd ${d<0?'over':''}">${d<0?`${money(-d)} more spent than came in`:`${money(d)} left over`}${W>0||L.some(t=>t.wait)?', before Unsorted':''}</p>`:`<p class="vsd">${ask?'Money in is waiting in Unsorted.':'No income in this time. Import the account your pay goes into.'}</p>`}</div>`;
}
/* One category: spent as the bar, its budget as the thin line under it, both on the same scale */
function catRow(g,c,max){
 const w=v=>v>0?Math.min(100,Math.max(1.5,v/max*100)):0,more=g.b&&g.v-g.b>.005,over=more&&!g.save;
 return `<button class="row acc" data-act="hcat" data-k="${esc(g.k)}"><span class="top"><span>${esc(g.n)}${g.c&&!S.proj?` <small style="display:inline;font-weight:400">${g.c}</small>`:''}</span><span class="v">${money(g.v)}</span></span><span class="track"><i style="width:${w(g.v)}%;background:${c}"></i></span>${g.b?`<span class="bl ${over?'over':''}" style="width:${w(g.b)}%"></span>`:''}${g.b||g.u&&!S.proj?`<span class="under"><span class="${over?'over':''}">${g.b?(over?`${money(g.v-g.b)} over ${money(g.b-(g.r||0))}`:more?`${money(g.v-g.b)} more than planned`:`${money(g.b-Math.max(g.r||0,g.v))} ${g.save?'to go':'left'} of ${money(g.b-(g.r||0))}`):''}</span><span>${g.u&&!S.proj?`Avg ${money(g.u)}`:''}</span></span>`:''}</button>`;
}
/* ---------- Budget profiles: Standard, or buckets that each get a share of average income ---------- */
const PROF={
 std:{n:'Standard',d:'Every category, with your own budgets'},
 bare:{n:'Barefoot',d:'60% Daily Expenses, 10% Splurge, 10% Smile, 20% Fire Extinguisher',B:[
  ['day','Daily Expenses',60,'Bills and everyday living'],['spl','Splurge',10,'Short-term fun'],['smi','Smile',10,'Holidays and longer-term goals'],['fir','Fire Extinguisher',20,'Paying off debt and saving']],
  C:{eat:'spl',sho:'spl',sub:'spl',fun:'spl',gif:'spl',tra:'smi',loa:'fir',sav:'fir'},own:[['spl',/splurge|\bfun\b|entertain|night out|booze|beer|wine|alcohol|drink|coffee|takeaway|treat|hobb|game/i],['smi',/holiday|trip|travel|wedding/i],['fir',/debt|saving|invest|emergency/i]]},
 fifty:{n:'50/30/20',d:'50% needs, 30% wants, 20% savings and debt',B:[
  ['nee','Needs',50,'What you have to pay'],['wan','Wants',30,'What you choose to spend'],['sav','Savings and debt',20,'Paying off debt and saving']],
  C:{eat:'wan',sho:'wan',sub:'wan',fun:'wan',gif:'wan',tra:'wan',loa:'sav',sav:'sav'},own:[['wan',/splurge|smile|\bfun\b|entertain|night out|booze|beer|wine|alcohol|drink|coffee|takeaway|treat|hobb|game|holiday|trip|travel|wedding/i],['sav',/debt|saving|invest|emergency/i]]}
};
const profK=()=>PROF[cfg().prof]?.B?cfg().prof:'std';
const pset=(k=profK())=>cfg().psets?.[k]||{};
/* Where a category goes unless you've said otherwise: one named after a bucket goes in it */
const bucketDef=(c,k=profK())=>{const Q=PROF[k],u=c.startsWith('u'),n=catName(c);return Q.C[c]||(u&&(Q.B.find(b=>norm(n).includes(norm(b[1])))||Q.own.find(([,x])=>x.test(n)))?.[0])||Q.B[0][0];};
/* Your choice first. Older versions saved every default as if it were a choice, so there the first bucket doesn't count as one for a category named after another. */
const bucketOf=(c,k=profK())=>{const Q=PROF[k],q=pset(k),m=q.m?.[c],d=bucketDef(c,k);return Q.B.some(x=>x[0]===m)&&(q.v===2||m!==Q.B[0][0]||!c.startsWith('u'))?m:d;};
const avgIncome=k=>{const J=S.proj&&S.view==='home'&&k===S.per&&project();if(J?.L)return Math.max(0,incomeOf(J.L));const l=lately(k);return l?Math.max(0,incomeOf(l.L)):0;};
/* Budgets only ever use money marked as income in SNOUT */
const profIncome=(k=S.per)=>avgIncome(k);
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
/* Which payments are behind one line in a bucket */
const subFit=k=>{const A=pset().a||{},on=id=>!!acct(id)&&PROF[profK()].B.some(b=>b[0]===A[id]);return t=>k[0]==='@'?t.cat==='x'&&t.other===k.slice(1)&&A[t.acct]!==A[t.other]:t.ct&&t.cat===k&&!on(t.acct);};
/* A month, 3 months or year that's over is judged on what really came in. The current one, projections, and single weeks (where pay often lands in only one of two) use your usual income. */
function bucketInc(){
 const R=homeRange(),over=!S.proj&&['m','q','y'].includes(S.per)&&R[1]<today(),L=over?inRange(R):[],real=over?incomeOf(L):0;
 return {inc:real>0?real:profIncome(),real:real>0,none:over&&!(real>0),R,wait:over?-sumA(L.filter(t=>t.wait&&t.a<0&&!t.ref)):0};
}
function bucketData(L){
 const now=bucketSum(L),l=lately(),was=l&&bucketSum(l.L),inc=bucketInc().inc,k0=profK(),RG=l?regOf(l.L):new Map(),GB=new Map(goals().map(g=>[g.k,goalIn(g)+Math.max(0,RG.get(g.k)||0)]));
 return PROF[k0].B.map(([k,n,pct,d],i)=>{
  const x=now.get(k),w=was?.get(k),s=new Map(x.s),b=inc*pct/100;w?.s.forEach((o,c)=>{if(!s.has(c))s.set(c,{...o,v:0,c:0});});
  GB.forEach((_,c)=>{if(bucketOf(c)===k&&!s.has(c))s.set(c,{k:c,n:catName(c),v:0,c:0});});
  /* Split by your own budgets, or by what each category usually costs, so the parts always add up to the bucket */
  const sub=[...s.values()].map(o=>{const u=Math.max(0,w?.s.get(o.k)?.v||0);return {...o,u,w:GB.get(o.k)||u,save:SAVES.has(k)};}),W=sub.reduce((t,o)=>t+o.w,0);
  return {k,n,d,pct,save:SAVES.has(k),c:`var(--p${i})`,v:x.v,b,u:w&&w.v>0?w.v:0,sub:sub.map(o=>({...o,b:W>0?b*o.w/W:0})).sort((a,b)=>b.v-a.v||b.b-a.b)};
 });
}
/* Money in that could be income, still waiting for an answer */
const incWait=()=>{const l=lately();return l?-sumA(l.L.filter(t=>t.wait&&t.a<0&&!t.ref)):0;};
function bucketList(D){
 const {inc,real,none,R,wait}=bucketInc(),max=Math.max(1,...D.map(g=>Math.max(g.v,g.b))),open=S.bkt,each=`${S.per==='q'?'every':'a'} ${S.per==='f'?'fortnight':PER[S.per].each}`,when=esc(rangeName(R)),
  note=(a,b)=>`<p class="hint" style="margin:4px 0"><span class="flag">${a}</span> ${b}</p>`;
 return `<div class="goals"><p class="hint" style="margin:4px 0">${inc>0?`${real?`Budgets come from the ${money(inc)} that came in during ${when}.`:`Budgets come from your average income, ${money(inc)} ${each}.`} Inside a bucket, the budget is split by your own budgets or what you usually spend.`:'Buckets get their budget from your average income. Nothing in SNOUT is marked as income yet, so there is nothing to budget.'}</p>${none&&inc>0?note('No income found.',`Nothing came in during ${when}, so this uses your average income instead.`):''}${wait>0?note('This may be too low.',`${money(wait)} that came in during ${when} is still in Unsorted.`):''}${!real&&inc>0&&lately()&&!lately().full?note('This is rough.',`It comes from only ${longName(lately().have)} of history.`):''}${!real&&!wait&&incWait()>0?note('This may be too low.',`About ${money(incWait())} ${each} of money in is still in Unsorted.`):''}${D.map(g=>{const on=open===g.k,row=catRow({...g,c:0},g.c,max).replace('data-act="hcat"',`data-act="bkt" id="bkt-${g.k}" aria-expanded="${on}"`).replace(`<span>${esc(g.n)}</span>`,`<span class="bn">${esc(g.n)} <small style="display:inline;font-weight:400">${g.pct}%</small>${icon('fwd')}</span>`);
  return row+(on?`<div class="subs"><p class="hint">${g.d}</p>${g.sub.length?g.sub.map(o=>catRow(o,g.c,max).replace('data-act="hcat"','data-act="bsub"')).join(''):'<p class="hint">Nothing here yet.</p>'}</div>`:'');}).join('')}</div>`;
}
const profBtn=()=>`<button class="chip pbtn" id="prof" data-act="prof" aria-haspopup="dialog">${PROF[profK()].n}${icon('fwd')}</button>`;
function drawProf(){
 $sheet.innerHTML=`<div class="shade" data-act="shut"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="Budget profile"><div class="sec" style="margin:0 0 6px"><h2>Budget profile</h2><button class="lnk" data-act="shut">Cancel</button></div>${Object.entries(PROF).map(([k,q])=>`<button class="row" id="pf-${k}" data-act="profset" data-k="${k}" aria-pressed="${k===profK()}"><span class="t"><b class="n" ${k===profK()?'style="color:var(--accent)"':''}>${q.n}${k===profK()?' ✓':''}</b><small>${q.d}</small></span></button>`).join('')}<p class="hint" style="margin-top:10px">Switching only changes this view. Your categories and budgets stay as they are.</p></div>`;
}
function vBuckets(){
 const b=S.bk,k=profK(),Q=PROF[k],opt=v=>Q.B.map(x=>`<option value="${x[0]}" ${v===x[0]?'selected':''}>${x[1]}</option>`).join(''),avg=avgIncome('m'),A=store.accts();
 return bar(Q.n+' buckets')+`${S.err?`<p class="err" role="alert">${esc(S.err)}</p>`:''}<p class="hint">Budgets come from the money marked as income in SNOUT: your average${avg>0?`, ${money(avg)} a month,`:''} for now and projections, and what really came in for months that are over.</p>
 <div class="sec"><h2>Categories</h2></div><div class="card list">${catList().map(c=>`<label class="row"><span class="t"><b class="n">${esc(c.name)}</b></span><select class="t-in bsel" id="bm-${esc(c.k)}" data-bm="${esc(c.k)}" aria-label="Bucket for ${esc(c.name)}">${opt(b.m[c.k])}</select></label>`).join('')}</div>
 ${A.length?`<div class="sec"><h2>Accounts</h2></div><p class="hint" style="margin-bottom:12px">If an account is only for one bucket, like holiday savings, choose it here. Money you move into it then counts towards that bucket, and spending from it isn't counted twice.</p><div class="card list">${A.map(a=>`<label class="row"><span class="t"><b class="n">${dot(a)}${esc(a.name)}</b></span><select class="t-in bsel" id="ba-${esc(a.id)}" data-ba="${esc(a.id)}" aria-label="Bucket for ${esc(a.name)}"><option value="">Everyday</option>${opt(b.a[a.id])}</select></label>`).join('')}</div>`:''}${dock('Save buckets','bsave')}`;
}
async function bucketSave(){
 const b=S.bk,k=profK();
 if(!await saveCfg({inc:null,psets:{...cfg().psets,[k]:{v:2,m:Object.fromEntries(Object.entries(b.m).filter(([c,x])=>x!==bucketDef(c,k))),a:Object.fromEntries(Object.entries(b.a).filter(x=>x[1]))}}}))return fail(FULL);
 back();toast('Buckets saved');
}
function spentBox(R,L,J){
 let PB='';const T=sumA(L.filter(t=>t.ct)),W=sumA(L.filter(t=>t.wait&&t.a>0)),G=groups(L.filter(t=>t.ct)),pos=G.filter(g=>g.v>0),C=pieColors(pos),PT=pos.reduce((s,g)=>s+g.v,0),rest=pos.slice(5),U=usual(S.per),B=new Map(goals().map(g=>[g.k,goalIn(g)])),RG=regOf(L),
 A=[...G,...[...B.keys()].filter(k=>!G.some(g=>g.k===k)).map(k=>({k,n:catName(k),v:0,c:0}))].map(g=>({...g,r:B.has(g.k)?Math.max(0,RG.get(g.k)||0):0,b:B.has(g.k)?B.get(g.k)+Math.max(0,RG.get(g.k)||0):0,u:!J&&U[g.k]>0?U[g.k]:0})),max=Math.max(1,...A.map(g=>Math.max(g.v,g.b))),
 P=[...pos.slice(0,5).map(g=>({n:g.n,v:g.v,c:C[g.k]})),...(rest.length?[{n:rest.length===1?rest[0].n:`${rest.length} others`,v:rest.reduce((s,g)=>s+g.v,0),c:'var(--c5)'}]:[])],pc=v=>{const x=v/PT*100;return x<1?'<1%':Math.round(x)+'%';};
 const D=profK()==='std'?null:bucketData(L);
 if(D){
  const inc=bucketInc().inc,Z=D.filter(g=>g.v>0),used=Z.reduce((s,g)=>s+g.v,0),ZT=Math.max(inc,used),pz=v=>{const x=v/inc*100;return x>0&&x<1?'<1%':Math.round(x)+'%';},ZP=inc-used>.005?[...Z,{v:inc-used,c:'var(--left)'}]:Z;PB=`${Z.length?`<div class="pieb" id="pieb">${pie(ZP,ZT)}<span class="leg">${(inc>0?D:Z).map(g=>`<span>${dotc(g.c)}<span class="ln">${esc(g.n)}</span><b class="${inc>0&&!g.save&&g.v-g.b>.005?'over':''}">${inc>0?`${pz(g.v)} <small>of ${g.pct}%</small>`:Math.round(g.v/ZT*100)+'%'}</b></span>`).join('')}${inc>0?`${inc-used>.005?`<span>${dotc('var(--left)')}<span class="ln">Not spent</span><b>${pz(inc-used)}</b></span>`:''}<small class="lk">Share of income</small>`:''}</span></div>`:'<p class="hint">Nothing sorted in this time.</p>'}${bucketList(D)}<button class="btn" style="margin-top:12px" data-act="buckets">Edit buckets</button>`;
 }
 return `<section class="card sum"><div class="boxt"><h2 class="boxh">${J?'Projected':'Spent'}</h2>${profBtn()}</div><div class="lbl" style="margin-top:10px">${J?`Typical ${S.per==='f'?'2 weeks':PER[S.per].each}`:esc(rangeName(R))}</div><div class="big">${money(T)}</div>${W>0?`<p class="hint" style="margin:-6px 0 12px">Plus ${J?'about ':''}${money(W)} still in Unsorted</p>`:''}${J?`<p class="hint" style="margin:-6px 0 12px">From ${esc(rangeName([R[0],R[1]]))}. Transfers, ignored and one-offs are left out.</p>${projNote(J,T,W)}`:''}${versus(L,T,W)}
 ${PB||`${P.length?`<button class="pieb" id="pieb" data-act="pietog" aria-expanded="${S.pieOpen}" aria-label="Spending by category">${pie(P,PT)}<span class="leg">${P.map(p=>`<span>${dotc(p.c)}<span class="ln">${esc(p.n)}</span><b>${pc(p.v)}</b></span>`).join('')}</span></button><button class="lnk pieh" data-act="pietog" tabindex="-1" aria-hidden="true">${S.pieOpen?'Hide categories':'Show every category'}</button>`:'<p class="hint">Nothing sorted in this time.</p>'}${A.length&&(S.pieOpen||!P.length)?`<div class="goals">${A.some(g=>g.b||g.u)?`<p class="hint" style="margin:4px 0">${A.some(g=>g.b)?`The thin line is your budget${A.some(g=>g.r)?' plus regular payments':''}. `:''}${J?'':`Avg is each ${PER[S.per].each} over ${overWhat()}.`}</p>`:''}${A.map(g=>catRow(g,C[g.k]||'var(--c5)',max)).join('')}</div>`:''}<button class="btn" style="margin-top:12px" data-act="budget">${B.size?'Edit budgets':'Set budgets'}</button>`}</section>`;
}

/* ---------- Budget against actual: only the categories you've set a budget for, without regular payments, whichever profile is on ---------- */
function budgetBox(R,L){
 const V=flexOf(L),RT=[...regOf(L).values()].reduce((s,v)=>s+v,0),W=sumA(L.filter(t=>t.wait&&t.a>0)),sum=(A,f)=>A.reduce((s,g)=>s+f(g),0),
 A=goals().map(g=>({k:g.k,n:catName(g.k),b:goalIn(g),v:V.get(g.k)||0,save:g.k==='sav'})).sort((a,b)=>b.v/b.b-a.v/a.b),
 head=`<section class="card sum"><h2 class="boxh">Budget</h2><div class="lbl" style="margin-top:10px">${esc(rangeName(R))}</div>`;
 if(!A.length)return head+`<p style="margin:12px 0">Pick the categories you want to keep an eye on and give each one a budget. Regular payments are left out, so you'll see what's left to spend.</p><button class="btn pri" data-act="budget">Set budgets</button></section>`;
 /* Putting away more than planned is good, so savings never count as overspending */
 const X=A.filter(g=>!g.save),B=sum(X,g=>g.b),T=sum(X,g=>g.v),d=B-T,over=d<-.005,
 rest=sum([...V].filter(([k])=>!A.some(g=>g.k===k)),x=>x[1]),
 days=Math.round((R[1]-today())/DAY)+1,end=esc(fmtD(R[1],{day:'numeric',month:'long'})),open=days>0&&R[0]<=today(),
 amt=v=>Math.abs(v)<1e5?money(v):money(v).replace(/\.\d\d$/,''),
 row=g=>{const more=g.v-g.b>.005,bad=more&&!g.save,p=g.v>0?Math.min(100,Math.max(1.5,g.v/g.b*100)):0;
  return `<button class="row acc" data-act="bcat" data-k="${esc(g.k)}"><span class="bva"><span class="n">${esc(g.n)}</span><span><span class="sr">Budget </span>${amt(g.b)}</span><b class="${bad?'over':''}"><span class="sr">Actual </span>${amt(g.v)}</b></span><span class="track"><i style="width:${p}%;background:var(${bad?'--danger':'--green'})"></i></span><span class="under"><span class="${bad?'over':''}">${more?`${money(g.v-g.b)} ${g.save?'more than planned':'over'}`:`${money(g.b-Math.max(0,g.v))} ${g.save?'to go':'left'}`}</span><span>${Math.max(0,Math.round(g.v/g.b*100))}%</span></span></button>`;};
 return head+`${X.length?`<div class="big ${over?'over':''}">${money(Math.abs(d))}</div><p class="hint" style="margin:-6px 0 12px">${over?`over your ${money(B)} target${open?'':` at ${end}`}`:open?`left to spend until ${end}`:`left at ${end}`}</p>${open&&!over&&days>1?`<p class="hint" style="margin:-6px 0 12px">${days} days to go, about ${money(d/days)} a day</p>`:''}<div class="real" style="margin-bottom:12px"><span>${money(T)} spent</span><span>${money(B)} target</span></div>`:''}${W>0?`<p class="hint" style="margin:0 0 12px"><span class="flag">This may be too low.</span> ${money(W)} is still in Unsorted.</p>`:''}
 <div class="goals"><div class="bva bvh" aria-hidden="true"><span></span><span>Budget</span><span>Actual</span></div>${A.map(row).join('')}</div><p class="hint" style="margin:12px 0 0;text-align:left">${RT>.005?`Regular payments of ${money(RT)} are left out. `:''}${rest>.005?`Another ${money(rest)} went on categories with no budget. `:''}${X.length&&X.length<A.length?'Savings aren\'t part of the target.':''}</p><button class="btn" style="margin-top:12px" data-act="budget">Edit budgets</button></section>`;
}

const upNext=()=>live().map(p=>({p,t:nextDate(p)})).filter(x=>x.t!=null).sort((a,b)=>a.t-b.t);
const inDays=t=>{const d=(t-today())/DAY;return d<1?'Today':d===1?'Tomorrow':`In ${d} days`;};
function vNext(){const up=upNext(),n=today();return bar('Next up')+(up.length?`<div class="card list">${up.map(({p,t})=>{const d=(t-n)/DAY;return `<button class="row" data-act="edit" data-k="${esc(p.id)}"><span class="day ${d<1?'now':''}"><b>${fmtD(t,{day:'numeric'})}</b><span>${fmtD(t,{month:'short'})}</span></span><span class="t"><b class="n">${esc(p.name)}</b><small>${inDays(t)} · ${esc(acctName(p))}</small>${howName(p)?`<small>${howName(p)}</small>`:''}</span><span class="v">${money(p.amount)}</span></button>`;}).join('')}</div>`:'<div class="empty">Nothing coming up.</div>');}
/* ---------- Goals for the saving and debt bucket: one job at a time ---------- */
/* Buckets where putting in more than planned is good, not overspending */
const SAVES=new Set(['fir','sav']);
const fireKey=()=>profK()==='std'?'':PROF[profK()].B.find(b=>SAVES.has(b[0]))?.[0]||'',fireName=()=>{const k=fireKey();return k?PROF[profK()].B.find(b=>b[0]===k)[1]:'Savings';};
const fires=()=>cfg().fire||[];
/* What's in an account now: the last known balance, plus anything that has moved since */
const balNow=a=>!a||balOf(a)==null?null:isLoan(a)?a.bal:a.bal-sumA(book().filter(t=>t.acct===a.id&&a.balAt&&t.day>parse(a.balAt)));
const atMonth=(o,f)=>{const old=[S.per,S.hp,S.proj];[S.per,S.hp,S.proj]=['m',o,false];try{return f();}finally{[S.per,S.hp,S.proj]=old;}};
/* How many months from the newest transaction's month to another one */
const monthOff=ym=>{const a=lastYm().split('-'),b=ym.split('-');return (b[0]-a[0])*12+ +b[1]-a[1];};
const thisYm=()=>iso(today()).slice(0,7);
function goalNow(g){
 const a=acct(g.acct),b=balNow(a),have=b==null?null:g.k==='loan'?g.s-b:b,done=have!=null&&have>=g.a-.005,left=have==null?null:Math.max(0,g.a-have);
 /* How fast it's going: what has really gone in lately, or the plan when it's too new to tell */
 let rate=0,real=false;const days=(today()-parse(g.d))/DAY;
 if(g.k==='loan'){if(have>0&&days>=28){rate=have/days*365/12;real=true;}}
 else{const L=book().filter(t=>t.acct===g.acct),z=book()[0]?.day,old=L.at(-1)?.day;if(L.length&&(z-old)/DAY>=28){const from=Math.max(old,z-90*DAY);rate=-sumA(L.filter(t=>t.day>=from))/((z-from)/DAY+1)*365/12;real=rate>0;}}
 const k=fireKey(),plan=k?atMonth(0,()=>avgIncome('m'))*PROF[profK()].B.find(x=>x[0]===k)[2]/100:0;if(!real)rate=plan;
 const m=left>0&&rate>0?left/rate:0;
 return {have,done,left,rate,real,when:m>0&&m<600?addMonths(today(),Math.ceil(m)):0,p:have==null?0:Math.max(0,Math.min(100,have/g.a*100))};
}
const goalBar=(g,n)=>`<span class="track"><i style="width:${n.p>0?Math.max(1.5,n.p):0}%;background:var(--p3)"></i></span>`;
const goalLine=(g,n)=>n.have==null?'Tap to add the balance':n.done?'Goal reached':!n.when?`${money(n.left)} to go`:`${n.real?'At this rate':`If you put in ${money(n.rate)} a month`}, you'll get there in ${fmtD(n.when,{month:'long',year:'numeric'})}`;
const curGoal=()=>fires().find(g=>!goalNow(g).done)||null;
/* The goal on the home screen */
function goalBox(){
 const F=fires(),k=fireKey();if(!F.length)return '';
 const g=curGoal();if(!g)return `<div class="card" id="goalbox"><h2 class="boxh">${esc(fireName())} goal</h2><p style="margin:8px 0 12px">You've reached every goal you set. Time to choose the next one.</p><button class="btn" data-act="fires">Choose the next goal</button></div>`;
 const n=goalNow(g),M=k?atMonth(monthOff(thisYm()),()=>bucketData(inRange(homeRange())).find(b=>b.k===k)):null;
 return `<button class="card goalb" id="goalbox" data-act="fires"><span class="boxh">${esc(fireName())} goal</span><span class="gtop"><b>${esc(g.n)}</b><span><b>${money(Math.max(0,n.have||0))}</b> of ${money(g.a)}</span></span>${goalBar(g,n)}<small>${esc(goalLine(g,n))}</small>${M&&M.b>0?`<small>${M.v>=M.b?`This month's share is in: ${money(M.v)}`:`${money(Math.max(0,M.v))} of this month's ${money(M.b)} is in so far`}</small>`:''}</button>`;
}
const goalBtn=()=>!fires().length&&fireKey()&&book().length?`<button class="mbtn" id="goalstart" data-act="fires">${icon('safe')}<span><b>Set a goal</b><span>Give your ${esc(fireName())} money a job</span></span></button>`:'';
/* Starting points, in the order the plan suggests. All can be changed. */
function goalIdeas(){
 const F=fires(),has=x=>F.some(g=>x(g)),out=[],cost=profK()==='std'?0:(usualDay()||0),loans=store.accts().filter(isLoan);
 if(!has(g=>/emergency|mojo/i.test(g.n)))out.push(['save','Starter emergency fund',2000]);
 loans.filter(a=>!isHome(a)&&!has(g=>g.acct===a.id)).forEach(a=>out.push(['loan',`Pay off ${a.name}`.slice(0,40),balOf(a)||0,a.id]));
 if(cost>0&&!has(g=>/3 months/i.test(g.n)))out.push(['save','3 months of everyday costs',Math.ceil(cost*3/100)*100]);
 loans.filter(a=>isHome(a)&&!has(g=>g.acct===a.id)).forEach(a=>out.push(['loan',`Take a chunk off ${a.name}`.slice(0,40),5000,a.id]));
 return out;
}
const usualDay=()=>{const l=lately('m');return l?bucketSum(l.L).get(PROF[profK()].B[0][0])?.v:0;};
function vFires(){
 const F=fires(),c=curGoal(),I=goalIdeas();
 return bar(`${fireName()} goals`)+`${F.length?`<p class="hint" style="margin-bottom:12px">One at a time, from the top. When one is reached, the next takes over.</p><div class="card list">${F.map((g,i)=>{const n=goalNow(g);return `<button class="row goalr" data-act="goaledit" data-k="${esc(g.i)}"><span class="gtop"><b class="n">${esc(g.n)}</b><span>${n.done?'Done':g===c?'Now':'Next'}</span></span>${goalBar(g,n)}<small>${money(Math.max(0,n.have||0))} of ${money(g.a)}. ${esc(g===c||n.done?goalLine(g,n):'Waiting its turn')}</small></button>`;}).join('')}</div>`:'<p class="hint" style="margin-bottom:12px">Saving works better when the money has a job. Pick one to start with, and change any of it.</p>'}
 ${I.length?`<div class="sec"><h2>${F.length?'Ideas':'Where to start'}</h2></div><div class="menu" style="margin-top:0">${I.map(([k,n,a],i)=>`<button class="mbtn" id="idea-${i}" data-act="goalidea" data-k="${i}">${icon(k==='loan'?'card':'safe')}<span><b>${esc(n)}</b><span>${a?money(a):'Set the amount'}</span></span></button>`).join('')}</div>`:''}<p class="hint" style="margin-top:14px">These are common starting points, not financial advice.</p>${dock('+ Add a goal','goalnew')}`;
}
/* The account most likely to hold the money */
const fireAcct=()=>{const A=store.accts().filter(a=>!isLoan(a)&&!isCard(a)),P=pset().a||{};return (A.find(a=>SAVES.has(P[a.id]))||A.find(a=>/fire|exting/i.test(a.name))||A.find(a=>/emergency|saving/i.test(a.name)))?.id||'';};
const goalDraft=(k='save',n='',a='',ac)=>{const id=ac??(k==='save'?fireAcct():store.accts().find(isLoan)?.id||'');return {i:'',k,n,a:a?String(a):'',acct:id,now:nowStr(id)};};
const nowStr=id=>{const b=balNow(acct(id));return b==null?'':(Math.round(b*100)/100).toFixed(2);};
function vGoal(){
 const d=S.gd,loan=d.k==='loan',cur=d.i&&fires().find(g=>g.i===d.i),A=store.accts().filter(a=>loan?isLoan(a):!isLoan(a)&&!isCard(a));
 return bar(d.i?'Edit goal':'New goal')+`${S.err?`<p class="err" role="alert">${esc(S.err)}</p>`:''}${d.i?'':seg('goalkind',[['save','Save up'],['loan','Pay down a loan']],d.k)}
 ${loan&&!A.length?'<div class="empty">Add the loan under Accounts first.</div>':`<label class="f" style="margin-top:12px"><span class="lbl">Goal</span><input class="t-in" id="gn" data-gd="n" maxlength="40" autocomplete="off" placeholder="${loan?'e.g. Extra off the home loan':'e.g. Emergency fund'}" value="${esc(d.n)}"></label>
 <label class="f"><span class="lbl">${loan?'How much to pay off':'How much you want in there'}</span><span class="amt">$<input id="ga" data-gd="a" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(d.a)}"></span></label>
 <label class="f"><span class="lbl">${loan?'Which loan?':'Which account is it in?'}</span><select class="t-in" id="gc" data-gd="acct"><option value="">Choose an account</option>${A.map(a=>`<option value="${esc(a.id)}" ${d.acct===a.id?'selected':''}>${esc(a.name)}</option>`).join('')}</select></label>
 ${d.acct?`<label class="f"><span class="lbl">${loan?'Owing now':'In there now'}</span><span class="amt">$<input id="gw" data-gd="now" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(d.now)}"></span><span class="hint">${acct(d.acct)?.feed?'Your live feed keeps this up to date after this.':'Check it against your bank app.'}</span></label>`:''}`}
 ${loan&&A.length?'<p class="hint">Progress counts everything that brings the loan down, normal repayments included.</p>':''}${cur?`<div class="end">${curGoal()!==cur&&!goalNow(cur).done?'<button class="btn" data-act="goalfirst">Do this one first</button>':''}${S.confirm?'<p class="hint">Delete this goal? Your accounts and transactions stay.</p><div class="two"><button class="btn" data-act="noconfirm">Keep</button><button class="btn dng" data-act="goaldel">Delete</button></div>':'<button class="btn dngo" data-act="confirm">Delete goal</button>'}</div>`:''}${loan&&!A.length?'':dock('Save goal','firesave')}`;
}
function fireSave(){
 const d=S.gd,loan=d.k==='loan',n=d.n.trim(),a=amountOf(d.a),t=String(d.now).trim(),neg=/^-/.test(t),w=t?amountOf(t.replace(/^-/,'')):NaN,A=acct(d.acct);
 if(!n)return fail('Give the goal a name.');if(!(a>0))return fail('Enter how much you\'re aiming for, like 2000.');if(!A)return fail(loan?'Choose the loan.':'Choose the account the money goes into.');
 if(!Number.isFinite(w))return fail(loan?'Enter what you owe now.':'Enter what\'s in there now. Use 0 if it\'s empty.');
 const old=fires().find(g=>g.i===d.i),now=neg?-w:w;if(loan&&!old&&a>now+.005)return fail(`That's more than the ${money(now)} you owe.`);
 if(!edit(old?'Goal saved':'Goal added',()=>{
  if(String(nowStr(A.id))!==now.toFixed(2)){store.items[A.id]={...A,bal:loan?Math.abs(now):now,balAt:iso(today())};store.rev++;}
  const g={i:d.i||'g'+uid(),k:d.k,n,a,acct:A.id,s:old&&old.acct===A.id?old.s:loan?now:0,d:old?.d||iso(today())},k=fireKey(),q=pset();
  patchCfg({fire:old?fires().map(x=>x.i===g.i?g:x):[...fires(),g],...(!loan&&k&&!q.a?.[A.id]&&{psets:{...cfg().psets,[profK()]:{v:2,...q,m:q.m||{},a:{...q.a,[A.id]:k}}}})});
 }))return;
 S.err='';S.stack.at(-1)==='fires'?back():(S.view='fires',render());
}

/* ---------- Monthly check-in: how the last month went, and one thing to try ---------- */
const prevYm=()=>ymAdd(thisYm(),-1);
function checkData(ym){
 const B=book();if(!B.some(t=>t.d.startsWith(ym)&&(t.ct||t.cat==='in')))return null;
 return atMonth(monthOff(ym),()=>{
  const R=homeRange(),L=inRange(R),out={ym,R,inc:incomeOf(L),spent:sumA(L.filter(t=>t.ct)),wait:sumA(L.filter(t=>t.wait&&t.a>0)),part:B.at(-1).day>R[0]+3*DAY?B.at(-1).day:0,stop:B[0].day<R[1]-3*DAY?B[0].day:0,rows:[]};
  if(profK()!=='std'){const I=bucketInc();out.none=I.none;if(I.inc>0)out.rows=bucketData(L).map(g=>({...g,save:SAVES.has(g.k),ok:SAVES.has(g.k)?g.v>=g.b*.95:g.v<=g.b*1.02}));}
  else{const G=flexOf(L);out.rows=goals().map(g=>({k:g.k,n:catName(g.k),v:G.get(g.k)||0,b:goalIn(g),sub:[]})).map(g=>({...g,ok:g.v<=g.b*1.02}));}
  return out;
 });
}
/* No account is linked to the saving bucket yet, so money moved there can't be counted */
const noHome=()=>{const A=pset().a||{};return fireKey()!==''&&!store.accts().some(a=>A[a.id]===fireKey());};
/* A round figure is easier to keep to */
const whole=n=>money(Math.round(n)).replace(/\.00$/,'');
/* Bills you can't easily cut, so they're never what it asks you to trim */
const FIXED=new Set(['hou','ln','loa','ins','pow','tel','hea','kid']);
/* The one change that would make the biggest difference */
function checkTip(c){
 const over=c.rows.filter(g=>!g.save&&!g.ok).sort((a,b)=>(b.v-b.b)-(a.v-a.b))[0],short=c.rows.find(g=>g.save&&!g.ok),low=short&&!noHome()?short:null;
 if(over&&(!low||over.v-over.b>=low.b-low.v)){
  const X=(over.sub||[]).filter(o=>o.k[0]!=='@'&&o.v>o.b).sort((a,b)=>(b.v-b.b)-(a.v-a.b)),s=X.find(o=>!FIXED.has(o.k)),f=!s&&X[0];
  if(f)return {t:`Leave room for ${f.n}`,d:`${over.n} went ${money(over.v-over.b)} over, mostly from ${f.n} at ${money(f.v)}. If that's a normal month, trim the rest of ${over.n} to fit it.`,k:'c:'+f.k};
  if(s&&s.b>=10)return {t:`Try keeping ${s.n} to ${whole(s.b)} this month`,d:`That's about ${whole(s.b*12/52)} a week. It was ${money(s.v)}, the biggest part of ${over.n} going over.`,k:'c:'+s.k};
  return {t:`Try keeping ${s?.n||over.n} down this month`,d:`${over.n} went ${money(over.v-over.b)} over.${s?` Most of it was ${s.n}, at ${money(s.v)}.`:''}`,k:s?'c:'+s.k:over.sub?.length?'':'c:'+over.k};
 }
 if(short&&!low)return {t:`Show SNOUT where your ${short.n} money goes`,d:'Set a goal and choose the account it\'s in. Money you move there then counts.',k:'goal'};
 if(low)return {t:`Move ${whole(low.b)} to ${low.n} on payday`,d:`Doing it first, before you spend, is the easiest way to keep up. ${money(Math.max(0,low.v))} went in last time.`,k:''};
 const left=c.inc-c.spent,g=curGoal();
 return c.rows.length?{t:'Keep doing what you\'re doing',d:left>1&&g?`Everything was on track, with ${money(left)} not spent. Some of it could go towards ${g.n}.`:'Everything was on track.',k:''}:null;
}
const checkSum=c=>{const n=c.rows.filter(g=>g.ok).length;return c.rows.length?`${n} of ${c.rows.length} ${profK()==='std'?'budgets':'buckets'} on track`:c.inc>0?(c.spent<=c.inc?`${money(c.inc-c.spent)} left over`:`${money(c.spent-c.inc)} more spent than came in`):`${money(c.spent)} spent`;};
/* On the home screen: a card until it's been opened, then a quiet button */
function checkBtn(top){
 const c=checkData(prevYm());if(!c)return '';const isNew=cfg().seen!==c.ym;if(isNew!==top)return '';
 const m=ymName(c.ym,{month:'long'});return top?`<button class="card goalb" id="checkin" data-act="check"><span class="boxh">${m} check-in</span><b>${esc(checkSum(c))}</b><small>See how it went, and one thing to try</small></button>`:`<button class="mbtn" id="checkin" data-act="check">${icon('cal')}<span><b>Check-in</b><span>${m}: ${esc(checkSum(c))}</span></span></button>`;
}
function vCheck(){
 const ym=S.ck,c=checkData(ym),old=book().at(-1)?.d.slice(0,7)||ym,nav=`<div class="mon hmon"><button class="back" id="ckprev" data-act="ckgo" data-k="-1" aria-label="Earlier" ${ym<=old?'disabled':''}>${icon('back')}</button><b>${esc(ymName(ym))}</b><button class="back" id="cknext" data-act="ckgo" data-k="1" aria-label="Later" ${ym>=prevYm()?'disabled':''}>${icon('fwd')}</button></div>`;
 if(!c)return bar('Check-in')+nav+'<div class="empty">Nothing in SNOUT for this month.</div>';
 const b=checkData(ymAdd(ym,-1)),t=ym===prevYm()?checkTip(c):null,g=curGoal(),n=g&&goalNow(g),good=c.rows.filter(x=>x.ok),bad=c.rows.filter(x=>!x.ok),d=b&&!b.part&&!c.part?c.spent-b.spent:null;
 const row=x=>`<div class="row ckr"><span class="tick ${x.ok?'yes':''}" aria-hidden="true">${x.ok?'✓':'!'}</span><span class="t"><b class="n">${esc(x.n)}</b><small>${x.save?(x.v>=x.b?`${money(x.v)} put away, ${x.v-x.b>.5?`${money(x.v-x.b)} more than planned`:'right on plan'}`:`${money(Math.max(0,x.v))} put away of ${money(x.b)}${noHome()?'. No account is linked yet':''}`):x.ok?`${money(x.v)} of ${money(x.b)}`:`${money(x.v-x.b)} over ${money(x.b)}`}</small></span><span class="v">${x.ok?'On track':x.save?'Short':'Over'}</span></div>`;
 return bar('Check-in')+nav+`<div class="card sum"><div style="font-size:22px;font-weight:600">${esc(checkSum(c))}</div><p class="hint" style="margin:6px 0 0">${c.inc>0?`${money(c.inc)} came in, ${money(c.spent)} went out.`:`${money(c.spent)} went out. No income was found.`}${d!=null&&Math.abs(d)>=1?` That's ${money(Math.abs(d))} ${d>0?'more':'less'} than you spent in ${ymName(ymAdd(ym,-1),{month:'long'})}.`:''}</p></div>
 ${c.wait>.1*(c.spent+c.wait)||c.part||c.stop||c.none?warn('Treat this as a rough guide',`<ul>${c.wait>.1*(c.spent+c.wait)?`<li>${money(c.wait)} is still in Unsorted, so spending was really higher.</li>`:''}${c.part?`<li>Your history only starts on ${fmtD(c.part,{day:'numeric',month:'short'})}.</li>`:''}${c.stop?`<li>Nothing newer than ${fmtD(c.stop,{day:'numeric',month:'short'})} is in SNOUT, so this month isn't all there.</li>`:''}${c.none?'<li>No income was found, so budgets use your average.</li>':''}</ul>`):''}
 ${t?`<div class="card tip"><span class="lbl" style="margin:0">One thing to try</span><b>${esc(t.t)}</b><p>${esc(t.d)}</p>${t.k==='goal'?'<button class="lnk" data-act="fires">Set a goal</button>':t.k?`<button class="lnk" data-act="ckshow" data-k="${esc(t.k)}">See those payments</button>`:''}</div>`:''}
 ${c.rows.length?`<div class="card list">${[...bad,...good].map(row).join('')}</div>`:'<p class="hint">Choose Barefoot or 50/30/20 on the home screen, or set budgets, to see what was on track.</p>'}
 ${g?`<button class="card goalb" data-act="fires"><span class="gtop"><b>${esc(g.n)}</b><span><b>${money(Math.max(0,n.have||0))}</b> of ${money(g.a)}</span></span>${goalBar(g,n)}<small>${esc(goalLine(g,n))}</small></button>`:''}${dock('Done','back')}`;
}

function vHome(){
 const L=live(),n=today(),end=windowEnd(S.per);
 let cnt=0,sum=0;L.forEach(p=>{const d=dates(p,n,end).length;cnt+=d;sum+=d*p.amount;});
 const up=upNext();
 const head=`<div class="top"><div class="date">${esc(fmtD(n,{weekday:'long',day:'numeric',month:'long'}))}</div><button class="back" id="gear" data-act="settings" aria-label="Settings">${icon('gear')}</button></div>${LOGO}<p class="slogan">Nose where it goes</p>`;
 const menu=`<div class="menu">${dupBtn()}${unBtn()}${goalBtn()}${checkBtn(false)}<button class="mbtn" data-act="txs">${icon('pie')}<span><b>Transactions</b><span>${book().length?'Find or change any of them':'See where all your money goes'}</span></span></button><button class="mbtn" data-act="payments">${icon('list')}<span><b>Payments</b><span>${store.pays().length?plural(store.pays().length,'recurring payment'):'Regular bills and subscriptions'}</span></span></button>${up.length?`<button class="mbtn" data-act="next">${icon('cal')}<span><b>Next up</b><span>${esc(up[0].p.name)}, ${inDays(up[0].t).toLowerCase()}</span></span></button>`:''}<button class="mbtn" data-act="accounts">${icon('card')}<span><b>Accounts</b><span>${store.accts().length?plural(store.accts().length,'account'):'Where the money comes from'}</span></span></button><button class="mbtn" data-act="import">${icon('pdf')}<span><b>Import</b><span>Transactions from your bank</span></span></button></div>`;
 if(!store.pays().length&&!book().length&&!goals().length)return head+`<div class="card empty"><b>This little piggy is empty</b>Add your rent, power, phone or subscriptions and SNOUT works out what they cost you each week, 2 weeks, month and year. Or import a CSV from your bank and it finds them for you.</div>${menu}`;
 const R=homeRange(),RL=inRange(R),old=book().at(-1),J=S.proj&&old?project():null;
 return head+checkBtn(true)+perSeg()+(old?`<div style="height:8px"></div>${seg('proj',[['','Actual'],['b','Budget'],['1','Projected']],J?'1':S.bud?'b':'')}`:'')+`${J?`<div class="f" style="margin:12px 0"><span class="lbl">Based on the last</span>${Object.keys(HIST).filter(n=>!J.C.includes(n)).reduce((h,n)=>h.replace(`id="hist-${n}"`,`id="hist-${n}" class="dim"`),seg('hist',Object.entries(HIST),J.n))}</div>`:old?`<div class="mon hmon"><button class="back" id="hprev" data-act="hper" data-k="-1" aria-label="Earlier" ${old.day>=R[0]?'disabled':''}>${icon('back')}</button><b>${esc(rangeName(R))}</b><button class="back" id="hnext" data-act="hper" data-k="1" aria-label="Later" ${S.hp>=0?'disabled':''}>${icon('fwd')}</button></div>`:'<div style="height:12px"></div>'}${J?(J.ready?spentBox(J.R,J.L,J):projStop(J)):old?(S.bud?budgetBox(R,RL):spentBox(R,RL)):asideBox(cnt,sum)}${goalBox()}${loanBox()}${menu}`;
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
 const P=PER[S.per],mv=moved(),on=L.filter(p=>!p.paused&&!mv.has(p.id));
 if(!all.length)return bar('Payments')+`<div class="empty"><b>No payments yet</b>Add the first one below.</div><button class="btn pri" id="addpay" data-act="new">+ Add payment</button>`;
 return bar('Payments')+`<button class="btn pri" style="margin-bottom:14px" id="addpay" data-act="new">+ Add payment</button>`+perSeg()+`<div class="chips" role="group" aria-label="Account">${chips.map(([k,n])=>`<button class="chip" id="filter-${esc(k)}" data-act="filter" data-k="${esc(k)}" aria-pressed="${k===S.filter}">${esc(n)}</button>`).join('')}</div>
 <div class="card real" style="padding:14px"><span>${plural(on.length,'payment')}, each ${P.each}</span><b>${money(total(on))}</b></div>
 <div class="sec"><h2>Sort by</h2></div>${seg('sort',[['due','Next due'],['amt','Biggest'],['name','Name']],S.sort)}
 ${L.length?`<div class="card list" style="margin-top:12px">${L.map(p=>`<button class="row ${p.paused||mv.has(p.id)?'off':''}" data-act="edit" data-k="${esc(p.id)}"><span class="t"><b class="n">${esc(p.name)}</b><small>${dot(acct(p.acct))}${esc(acctName(p))}${howName(p)?' · '+howName(p):''}</small><small>${mv.has(p.id)?'Transfer'+(acct(mv.get(p.id).to)?' to '+esc(acct(mv.get(p.id).to).name):'')+', not counted':p.paused?'Paused':'Next '+(nd.get(p)<Infinity?fmtD(nd.get(p),{weekday:'short',day:'numeric',month:'short'}):'date not set')}</small></span><span class="r"><span class="v">${money(per(p))}</span><small>${money(p.amount)} ${(FREQ[p.freq]?.n||'').toLowerCase()}</small></span></button>`).join('')}</div>`:'<div class="empty">No payments from this account.</div>'}`;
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
/* What's owing, on the home screen */
function loanBox(){
 const H=store.accts().filter(isLoan);if(!H.length)return '';const kn=H.filter(a=>balOf(a)!=null);
 return `<div class="card" id="loans"><h2 class="boxh">${H.length>1?'Loans':'Loan'}</h2>${H.map(a=>{const b=balOf(a);return `<button class="row" data-act="editacct" data-k="${esc(a.id)}"><span class="t"><b class="n">${dot(a)}${esc(a.name)}</b><small>${b==null?'Tap to add the balance':a.balAt?'Updated '+unDate(parse(a.balAt),1):'Owing'}</small></span>${b!=null?`<span class="v"><b>${money(b)}</b></span>`:''}</button>`;}).join('')}${kn.length>1?`<div class="row"><span class="t"><b class="n">Total owing</b></span><span class="v"><b>${money(owing())}</b></span></div>`:''}</div>`;
}
const balOf=a=>Number.isFinite(a.bal)?a.bal:null;
const owing=()=>store.accts().filter(a=>isLoan(a)&&balOf(a)!=null).reduce((s,a)=>s+a.bal,0);
function vAccounts(){
 const A=store.accts(),L=live(),P=PER[S.per],N={};book().forEach(t=>N[t.acct]=(N[t.acct]||0)+1);const B=A.filter(a=>!isLoan(a)),H=A.filter(isLoan),tn=a=>N[a.id]?plural(N[a.id],'transaction'):'No transactions yet',kn=H.filter(a=>balOf(a)!=null);
 return bar('Accounts')+(A.length?`${B.length?perSeg()+`<div class="card list" style="margin-top:12px">${B.map(a=>{const m=L.filter(p=>p.acct===a.id);return `<button class="row" data-act="editacct" data-k="${esc(a.id)}"><span class="t"><b class="n">${dot(a)}${esc(a.name)}</b><small>${tn(a)}</small>${m.length?`<small>${plural(m.length,'regular payment')}</small>`:''}</span>${m.length?`<span class="r"><span class="v">${money(total(m))}</span><small>each ${P.each}</small></span>`:''}</button>`;}).join('')}</div><p class="hint">Amounts are what each account needs for its regular payments.</p>`:''}
 ${H.length?`<div class="sec"><h2>Loans</h2></div><div class="card list">${H.map(a=>{const b=balOf(a);return `<button class="row" data-act="editacct" data-k="${esc(a.id)}"><span class="t"><b class="n">${dot(a)}${esc(a.name)}</b><small>${b!=null&&a.balAt?'Updated '+unDate(parse(a.balAt),1):tn(a)}</small></span><span class="r">${b!=null?`<span class="v">${money(b)}</span><small>owing</small>`:'<small>Add balance</small>'}</span></button>`;}).join('')}${kn.length>1?`<div class="row"><span class="t"><b class="n">Total owing</b></span><span class="v"><b>${money(owing())}</b></span></div>`:''}</div><p class="hint">Payments into a loan count as spending once, from the account they leave.</p>`:''}`:'<div class="empty"><b>No accounts yet</b>Add the bank accounts or cards your payments come from.</div>')+dock('+ Add account','newacct');
}
function vAcct(){
 const d=S.draft,n=store.pays().filter(p=>p.acct===d.id).length,tn=book().filter(t=>t.acct===d.id).length;
 return bar(d.id?'Edit account':'Add account')+`<form id="form" novalidate><label class="f"><span class="lbl">Account name</span><input class="t-in" id="name" data-f="name" maxlength="40" placeholder="e.g. Bills account" autocomplete="off" value="${esc(d.name)}"></label>
 <div class="f"><span class="lbl">Colour</span><div class="chips" style="margin:4px 0;gap:12px">${['Green','Blue','Pink','Red','Purple','Grey'].map((c,i)=>`<button type="button" class="sw" id="color-${i}" data-act="color" data-k="${i}" aria-label="${c}" aria-pressed="${+d.color===i}" style="background:var(--c${i})"></button>`).join('')}</div></div>
 ${/credit ?card/i.test(d.name)&&!isLoan(d)?'':`<div class="f"><span class="lbl">What kind?</span>${seg('kind',[['0','Bank account'],['1','Credit card'],['2','Loan']],isLoan(d)?'2':isCard(d)?'1':'0')}</div>`}${isLoan(d)?`<label class="f"><span class="lbl">Balance owing</span><input class="t-in" id="bal" data-f="balt" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(d.balt??(balOf(d)!=null?String(d.bal):''))}"></label><p class="hint">${d.feed?'Your live feed updates this when the bank shares it.':'Type it in from your bank app.'}</p>`:''}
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
  if(x.kind==='acct'&&str(x.name))out[id]={id,kind:'acct',name:str(x.name,40),color:(+x.color||0)%6,...(typeof x.card==='boolean'&&{card:x.card}),...(typeof x.loan==='boolean'&&{loan:x.loan}),...(Number.isFinite(x.bal)&&{bal:x.bal,...(day(x.balAt)&&{balAt:x.balAt})}),...(str(x.feed)&&day(x.feedFrom)&&{feed:str(x.feed),feedFrom:x.feedFrom,...(day(x.feedTo)&&{feedTo:x.feedTo})}),...(Array.isArray(x.refs)&&{refs:x.refs.filter(v=>/^\d{4,5}$/.test(v)).slice(0,20)})};
  else if(x.kind==='pay'&&str(x.name)&&+x.amount>0&&Object.hasOwn(FREQ,x.freq)&&day(x.date))out[id]={id,kind:'pay',name:str(x.name,60),amount:+x.amount,freq:x.freq,date:x.date,acct:str(x.acct),paused:!!x.paused,how:how(x.how),cat:str(x.cat),key:str(x.key),fix:!!x.fix,...(x.ok&&{ok:1})};
  else if(x.kind==='tx'&&Array.isArray(x.tx))out[id]={id,kind:'tx',acct:str(x.acct),ym:str(x.ym,7),tx:x.tx.filter(t=>t&&day(t.d)&&Number.isFinite(t.a)&&str(t.n)&&str(t.i)).map(t=>{const o={i:str(t.i),d:t.d,a:t.a,n:str(t.n),h:how(t.h)};if(str(t.y))o.y=str(t.y);if(str(t.c))o.c=str(t.c);if(Array.isArray(t.g))o.g=t.g.filter(v=>str(v)).map(v=>str(v,30)).slice(0,6);if(t.c&&t.p)o.p=1;if(how(t.o))o.o=t.o;if(t.r)o.r=1;if(t.one)o.one=1;if(str(t.to))o.to=str(t.to);if(str(t.f))o.f=str(t.f);if(t.s==='ig'||t.s==='of')o.s=t.s;return o;})};
  else if(x.kind==='cfg'&&id==='cfg')out.cfg={id,kind:'cfg',cats:(Array.isArray(x.cats)?x.cats:[]).filter(c=>str(c?.k)&&str(c.n)).map(c=>({k:str(c.k),n:str(c.n,30)})),rules:(Array.isArray(x.rules)?x.rules:[]).filter(q=>str(q?.k)).map(q=>({k:str(q.k),...(str(q.c)&&{c:str(q.c)}),...(how(q.h)&&{h:q.h}),...(['in','x'].includes(q.i)&&{i:q.i}),...(q.ia&&typeof q.ia==='object'&&{ia:Object.fromEntries(Object.entries(q.ia).filter(([a,b])=>/^[\w-]+$/.test(a)&&(b==='in'||b==='x')))})})),...(x.names&&typeof x.names==='object'&&{names:Object.fromEntries(Object.entries(x.names).filter(([k,v])=>k.length<=80&&str(v)).map(([k,v])=>[k,str(v,60)]))}),tags:(Array.isArray(x.tags)?x.tags:[]).filter(q=>str(q?.k)&&Array.isArray(q.g)&&(q.a==='in'||q.a==='out'||Number.isFinite(q.a))).map(q=>({k:str(q.k),a:q.a,g:q.g.filter(v=>str(v)).map(v=>str(v,30)).slice(0,6)})),...(x.kv===2&&{kv:2}),...(Array.isArray(x.fire)&&{fire:x.fire.filter(g=>/^[\w-]+$/.test(g?.i)&&str(g.n)&&+g.a>0&&str(g.acct)&&day(g.d)).map(g=>({i:str(g.i),n:str(g.n,40),k:g.k==='loan'?'loan':'save',a:+g.a,acct:str(g.acct),s:+g.s||0,d:g.d}))}),...(/^\d{4}-\d\d$/.test(x.seen)&&{seen:x.seen}),okdup:(Array.isArray(x.okdup)?x.okdup:[]).filter(v=>str(v)),fav:(Array.isArray(x.fav)?x.fav:[]).filter(v=>str(v)),csort:x.csort==='az'?'az':'n',...(CUT[x.cut?.p]&&{cut:{p:x.cut.p,...(day(x.cut.d)&&{d:x.cut.d})}}),prof:PROF[x.prof]?x.prof:'std',...('inc' in x&&{inc:+x.inc?.a>0&&Object.hasOwn(PER,x.inc.p)?{a:+x.inc.a,p:x.inc.p}:null}),psets:Object.fromEntries(Object.keys(PROF).filter(k=>PROF[k].B&&x.psets?.[k]).map(k=>{const q=x.psets[k],mp=o=>Object.fromEntries(Object.entries(o&&typeof o==='object'?o:{}).filter(([a,b])=>str(a)&&PROF[k].B.some(z=>z[0]===b)));return [k,{...(q.v===2&&{v:2}),m:mp(q.m),a:mp(q.a),...(+q.inc?.a>0&&Object.hasOwn(PER,q.inc.p)&&{inc:{a:+q.inc.a,p:q.inc.p}})}];})),goals:(Array.isArray(x.goals)?x.goals:[]).filter(g=>str(g?.k)&&+g.a>0&&Object.hasOwn(PER,g.p)).map(g=>({k:str(g.k),a:+g.a,p:g.p})),links:(Array.isArray(x.links)?x.links:[]).filter(l=>str(l?.k)&&str(l.f)&&str(l.to)).map(l=>({k:str(l.k),f:str(l.f),a:+l.a||0,to:str(l.to),...(l.in&&{in:1})})),no:(Array.isArray(x.no)?x.no:[]).filter(v=>typeof v==='string')};
 }
 return {...out};
}
async function readBackup(f){
 S.err='';try{const b=JSON.parse(await f.text());if(b?.app!=='snout'||!b.items)throw 0;const items=clean(b.items);if(!Object.keys(items).length)throw 0;const t=parse(String(b.saved).slice(0,10));S.restore={items,when:isNaN(t)?'an unknown date':fmtD(t,{day:'numeric',month:'long',year:'numeric'})};}
 catch(e){S.err="That isn't a SNOUT backup file.";}
 render();
}
function doRestore(){
 const old=store.items;store.items=moveKeys(S.restore.items);store.rev++;
 if(!store.local()){store.items=old;store.rev++;S.restore=null;return fail("That backup doesn't fit in this browser's storage. Nothing was changed.");}
 store.keepSafe();S.restore=null;back();toast('Backup restored');
}
/* ---------- Live feeds: read from Lunch Flow through your own private relay (see /feed) ---------- */
const FKEY='snout.feed',DEPLOY='https://deploy.workers.cloudflare.com/?url=https://github.com/Peshnz/SNOUT/tree/main/feed';
let feed={};try{feed=JSON.parse(localStorage.getItem(FKEY)||'{}')||{};}catch(e){}
const saveFeed=p=>{feed={...feed,...p};try{localStorage.setItem(FKEY,JSON.stringify(feed));return true;}catch(e){return false;}};
const fed=()=>store.accts().filter(a=>a.feed);
const FERR={code:"The connection code doesn't match. Copy it into Cloudflare again as SNOUT_CODE.",setup:'The relay is missing one of its two values. Check LUNCHFLOW_KEY and SNOUT_CODE in Cloudflare.',key:"Lunch Flow didn't accept the key. Check it in Cloudflare, and that your Lunch Flow plan hasn't ended.",reconnect:'The bank needs connecting again in Lunch Flow.',gone:"Lunch Flow isn't sharing this account any more. Check it's included in your API destination.",feed:"Lunch Flow isn't answering right now. Try again soon."};
async function relay(path){
 let q;try{q=await fetch(feed.url+path,{headers:{Authorization:'Bearer '+feed.code},cache:'no-store'});}catch(e){throw {say:"Couldn't reach your relay. Check the address and your connection."};}
 let j=null;try{j=await q.json();}catch(e){}
 if(!q.ok||!j)throw {say:FERR[j?.error]||"That address isn't answering like a SNOUT relay. Check it's right.",code:j?.error};
 return j;
}
const nzDay=t=>{const d=new Date(t);return isNaN(d)?'':d.toLocaleDateString('en-CA',{timeZone:'Pacific/Auckland'});};
const FHOW={'DIRECT DEBIT':'dd','STANDING ORDER':'ap',ATM:'ca',EFTPOS:'dc',PAYMENT:'bp',TRANSFER:'bp','CREDIT CARD':'cc'};
/* One live transaction in SNOUT's shape: money out is positive */
function feedTx(t,card){
 const d=nzDay(t.date),a=Math.round(-t.amount*100)/100,text=String(t.text||''),ty=String(t.type||''),n=mask(String(t.who||text||'Unknown')).replace(/\s+/g,' ').trim().slice(0,60);
 if(!d||!Number.isFinite(a)||!a||!n)return null;
 const o={d,a,n,h:card?'cc':FHOW[ty]||'',f:String(t.id??'')};
 if(a<0&&(/refund|revers/i.test(text)||(card&&!/payment|thank you|transfer|direct debit|autopay|\bpmt\b/i.test(ty+' '+text))))o.r=1;
 return o;
}
let syncing=false;
const small=s=>{let h=5381;for(const c of s)h=(h*33^c.codePointAt(0))>>>0;return h.toString(36);};
/* A bank often words things differently from its CSV. When the same payments show that two names are one shop, keep using the name you've already sorted. */
function learnNames(votes){
 const N={...cfg().names};let any=false;
 votes.forEach((V,k)=>{const all=[...V.values()].reduce((s,v)=>s+v.n,0),b=[...V.values()].sort((x,y)=>y.n-x.n)[0];if(k.length>3&&!N[k]&&b.n>1&&b.n>=all*.8){N[k]=b.name;any=true;}});
 return any?N:null;
}
/* all: read everything again, in case a bank was slow to send its older payments */
async function feedSync(all){
 if(syncing||!feed.url||!fed().length)return 0;syncing=true;
 try{
  let added=0,good=0,err=null;const bad=[],got1={...feed.got},no={say:'Could not save everything. This device may be out of space.'};
  /* Look back 10 days each time, since banks can post payments late */
  const since=a=>a.feedTo&&!all?Math.max(parse(a.feedFrom),parse(a.feedTo)-10*DAY):parse(a.feedFrom);
  for(const a of fed()){
   const from=iso(since(a));let items;
   try{items=(await relay('/transactions?acct='+encodeURIComponent(a.feed)+'&from='+iso(since(a)-DAY))).items;}
   catch(e){err=e;if(!['reconnect','gone','feed'].includes(e.code))throw e;bad.push([a.name,e.say]);continue;}
   if(!acct(a.id))continue;good++;
   const nth={},raw=items.map(t=>{const o=feedTx(t,isCard(a));if(o&&!o.f){const k=`${o.d}|${o.a}|${t.text||''}|${t.who||''}`;nth[k]=(nth[k]||0)+1;o.f='n'+small(k)+'-'+nth[k];}return o;}),got=raw.filter(o=>o&&o.d>=from).sort((x,y)=>x.d<y.d?-1:1);
   const docs=Object.values(store.items).filter(x=>x.kind==='tx'&&x.acct===a.id),have=new Map(),plain=[];docs.forEach(x=>x.tx.forEach(t=>t.f?have.set(t.f,t):plain.push({a:t.a,n:t.n,day:parse(t.d)})));
   const ids=new Set(got.map(o=>o.f)),lost=[...have.values()].filter(t=>!ids.has(t.f)&&t.d>=from),swap=new Map(),add=[],votes=new Map();
   for(const o of got){
    if(have.has(o.f))continue;
    /* The bank reworded it, so it has a new id: keep the one already sorted */
    const i=lost.findIndex(t=>t.d===o.d&&t.a===o.a);if(i>=0){swap.set(lost[i].f,o.f);lost.splice(i,1);continue;}
    /* Already here from a file: same amount within 4 days */
    const day=parse(o.d);let b=-1;plain.forEach((t,k)=>{if(t.a===o.a&&Math.abs(t.day-day)<=4*DAY&&(b<0||Math.abs(t.day-day)<Math.abs(plain[b].day-day)))b=k;});
    if(b>=0){const [p]=plain.splice(b,1),k=payee(o.n),q=payee(p.n);if(!votes.has(k))votes.set(k,new Map());const V=votes.get(k);V.has(q)?V.get(q).n++:V.set(q,{n:1,name:p.n});continue;}
    add.push(o);
   }
   if(swap.size)for(const x of docs)if(x.tx.some(t=>swap.has(t.f))&&!await store.put({...x,tx:x.tx.map(t=>swap.has(t.f)?{...t,f:swap.get(t.f)}:t)}))throw no;
   const N=learnNames(votes);if(N&&!await saveCfg({names:N}))throw no;
   const names=cfg().names||{};add.forEach(o=>{const k=payee(o.n);if(Object.hasOwn(names,k)&&payee(names[k])!==k)o.n=names[k];});
   if(!await addTx(a.id,add)||!await store.put({...store.items[a.id],feedTo:iso(today())}))throw no;
   added+=add.length;
   /* What's still owing, or saved towards a goal, if the bank shares it. Never holds up the payments. */
   if(isLoan(a)||fires().some(g=>g.acct===a.id))try{const b=(await relay('/balance?acct='+encodeURIComponent(a.feed))).balance;if(Number.isFinite(b)&&acct(a.id)&&!await store.put({...store.items[a.id],bal:Math.round((isLoan(a)?Math.abs(b):b)*100)/100,balAt:iso(today())}))throw no;}catch(e){if(e===no)throw e;}
   /* A note of what arrived, so the screen can say why nothing was added */
   if(all||!got1[a.id]||add.length)got1[a.id]={n:items.length,x:raw.filter(o=>!o).length,add:add.length,a:got[0]?.d||'',b:got.at(-1)?.d||''};
  }
  if(!good&&err)throw err;
  saveFeed({last:Date.now(),bad,got:got1});return added;
 }finally{syncing=false;}
}
const ago=t=>{const m=Math.round((Date.now()-t)/6e4);return m<2?'just now':m<60?m+' minutes ago':m<1440?plural(Math.round(m/60),'hour')+' ago':plural(Math.round(m/1440),'day')+' ago';};
/* On opening the app: pick up anything new, quietly */
async function autoSync(){
 if(!feed.url||!fed().length||Date.now()-(feed.last||0)<36e5||navigator.onLine===false)return;
 try{const n=await feedSync();if(S.view==='home'&&!S.sheet)render();if(n)toast(`${plural(n,'new transaction')}`);}catch(e){}
}
/* What the last full check brought in for one account */
const gotNote=id=>{const g=feed.got?.[id];if(!g)return '';const d=x=>fmtD(parse(x),{day:'numeric',month:'short',year:'numeric'});
 if(!g.n)return 'Lunch Flow sent nothing for this account';const old=g.n-g.x-g.add;
 return `Lunch Flow sent ${g.n}${g.a?`, ${d(g.a)} to ${d(g.b)}`:''}: ${[`${g.add} new`,old>0&&`${old} already here`,g.x&&`${g.x} couldn't be read`].filter(Boolean).join(', ')}`;};
const firstDay=id=>{const t=book().filter(t=>t.acct===id).at(-1);return t?'Goes back to '+esc(fmtD(t.day,{day:'numeric',month:'short',year:'numeric'})):'Nothing has arrived yet';};
function vFeeds(){
 const F=S.fd??={url:feed.url||'',acc:null,pick:{},back:'12',err:''},A=store.accts(),err=F.err?`<p class="err" role="alert">${esc(F.err)}</p>`:'';
 if(!feed.on)return bar('Live feeds')+`${err}<p class="hint" style="margin-bottom:14px">Your bank transactions arrive by themselves. You set this up once, and it takes about 15 minutes.</p>
  <div class="card"><h2 class="boxh">1. Lunch Flow</h2><p style="margin:8px 0">This is the service that reads your banks. Connect them there, then add an <b>API</b> destination with the accounts you want in SNOUT. It gives you a key, which is only shown once.</p><a class="btn drop" href="https://www.lunchflow.app" target="_blank" rel="noopener noreferrer">Open Lunch Flow</a></div>
  <div class="card"><h2 class="boxh">2. Your private relay</h2><p style="margin:8px 0">This keeps your key out of SNOUT. Cloudflare asks for two things: the Lunch Flow key as <b>LUNCHFLOW_KEY</b>, and this code as <b>SNOUT_CODE</b>.</p><div class="code" id="fcode">${esc(feed.code)}</div><button class="btn" data-act="fcopy">Copy code</button><a class="btn drop" style="margin-top:10px" href="${DEPLOY}" target="_blank" rel="noopener noreferrer">Set up on Cloudflare</a></div>
  <div class="card"><h2 class="boxh">3. Connect</h2><label class="f" style="margin:8px 0 0"><span class="lbl">Address Cloudflare gives you</span><input class="t-in" id="furl" data-fd="url" inputmode="url" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="snout-feed.yourname.workers.dev" value="${esc(F.url)}"></label></div>
  <p class="hint">Never put your Lunch Flow key in SNOUT or send it to anyone.</p>${dock('Connect','fconnect')}`;
 if(F.acc){
  const opt=(a)=>{const v=F.pick[a.id]||'';return `<option value="">Don't use</option>${A.map(x=>`<option value="${esc(x.id)}" ${v===x.id?'selected':''}>${esc(x.name)}</option>`).join('')}<option value="new" ${v==='new'?'selected':''}>+ New account</option>`;};
  return bar('Match accounts')+`${err}<p class="hint" style="margin-bottom:14px">Which SNOUT account is each of these?</p>${F.acc.map((a,i)=>`<div class="card"><b>${esc(a.name)}</b><p class="hint" style="margin-bottom:8px">${esc(a.bank||'')}</p><select class="t-in" id="fp-${i}" data-fp="${esc(a.id)}" aria-label="${esc(a.name)}">${opt(a)}</select></div>`).join('')||'<div class="empty">Lunch Flow has no accounts to share yet. Add them to your API destination there first.</div>'}
  <div class="f" style="margin-top:18px"><span class="lbl">How far back?</span>${seg('fback',[['3','3 months'],['12','1 year'],['24','2 years']],F.back)}</div><p class="hint">Some banks give less than this. Anything you've already imported is recognised and skipped, so nothing doubles up.</p>${dock('Start feeds','fstart')}`;
 }
 const L=fed();
 return bar('Live feeds')+`${err}<div class="card sum"><div class="lbl" style="margin-top:0">Last checked</div><div style="font-size:20px;font-weight:600;margin:4px 0 0">${feed.last?ago(feed.last):'Not yet'}</div></div>
 ${feed.bad?.length?warn('Some accounts didn\'t update',`<ul>${feed.bad.map(([n,w])=>`<li><b>${esc(n)}</b>: ${esc(w)}</li>`).join('')}</ul>`):''}${L.length?`<div class="card list">${L.map(a=>`<div class="row"><span class="t"><b class="n">${dot(a)}${esc(a.name)}</b><small>${firstDay(a.id)}</small>${gotNote(a.id)?`<small>${esc(gotNote(a.id))}</small>`:''}</span></div>`).join('')}</div>`:'<p class="note">No accounts are linked yet.</p>'}
 <p class="hint">SNOUT checks when you open it. Lunch Flow reads your banks about once a day, so today's payments can take until tomorrow.</p>
 <div class="end"><button class="btn" data-act="fmatch">Change accounts</button>${S.confirm==='feed'?`<p class="hint">Stop live feeds on this device? Your transactions stay.</p><div class="two"><button class="btn" data-act="noconfirm">Keep</button><button class="btn dng" data-act="foff">Stop</button></div>`:'<button class="btn dngo" data-act="fask">Stop live feeds</button>'}</div>${L.length?dock('Refresh now','frefresh'):''}`;
}
async function feedTry(go){const F=S.fd;S.busy=true;F.err='';render();try{await go(F);}catch(e){F.err=e?.say||'Something went wrong. Try again.';}S.busy=false;render();if(F.err)scrollTo(0,0);}
const feedCard=a=>a.type?a.type==='CREDITCARD':isCard({name:String(a.name||'')});
const loadAccts=async F=>{
 const acc=(await relay('/accounts')).items.filter(a=>!['KIWISAVER','INVESTMENT','REWARDS','TAX'].includes(a.type));F.pick={};
 const first=!fed().length,taken=new Set();acc.forEach(a=>{const g=byName(a.name),m=store.accts().find(x=>x.feed&&x.feed===a.id)||(first&&(store.accts().find(x=>norm(x.name)===norm(a.name))||acct(g)));if(m&&!taken.has(m.id)){F.pick[a.id]=m.id;taken.add(m.id);}});F.acc=acc;
};
const FEEDS={
 feeds(){if(!feed.code)saveFeed({code:[...crypto.getRandomValues(new Uint8Array(20))].map(b=>b.toString(16).padStart(2,'0')).join('')});S.fd=null;go('feeds');},
 async fcopy(){try{await navigator.clipboard.writeText(feed.code);toast('Code copied');}catch(e){getSelection().selectAllChildren(document.getElementById('fcode'));toast('Press and hold to copy');}},
 fconnect(){feedTry(async F=>{
  const m=/^(?:https:\/\/)?([a-z0-9-]+(?:\.[a-z0-9-]+)*\.workers\.dev)\/?$/i.exec(F.url.trim());if(!m)throw {say:'That should be an address ending in workers.dev.'};
  const was=feed.url;saveFeed({url:'https://'+m[1].toLowerCase()});try{await loadAccts(F);}catch(e){saveFeed({url:was||''});throw e;}saveFeed({on:1});});},
 fmatch(){feedTry(loadAccts);},fback(k){S.fd.back=k;render();},
 fstart(){feedTry(async F=>{
  const want=F.acc.filter(a=>F.pick[a.id]),used=want.map(a=>F.pick[a.id]).filter(v=>v!=='new'),no={say:FULL};
  if(!want.length)throw {say:'Match at least one account.'};if(new Set(used).size<used.length)throw {say:'Two feeds are matched to the same account. Pick a different one.'};
  for(const x of fed())if(!want.some(a=>F.pick[a.id]===x.id&&a.id===x.feed)){const {feed:_,feedFrom:__,feedTo:___,...k}=x;if(!await store.put(k))throw no;}
  const back=iso(addMonths(today(),-F.back));
  for(const a of want){
   let x=acct(F.pick[a.id]);if(!x){let nm=String(a.name||'Account').slice(0,36),i=2;const base=nm;while(sameName(nm))nm=`${base} ${i++}`;x={...newAcct(nm),card:feedCard(a),...(a.type==='LOAN'&&{loan:true})};}
   if(x.feed){if(x.feed!==a.id&&!await store.put({...x,feed:a.id}))throw no;continue;}
   const last=book().find(t=>t.acct===x.id)?.day;
   if(!await store.put({...x,card:x.card??feedCard(a),...(a.type==='LOAN'&&x.loan==null&&{loan:true}),feed:a.id,feedFrom:last?iso(Math.min(last-4*DAY,parse(back))):back}))throw no;F.pick[a.id]=x.id;
  }
  const was=matched(),n=await feedSync(),m=matched()-was;F.acc=null;toast(`${n?plural(n,'transaction')+' added':'Connected. Nothing new to add'}${m>0?`, ${plural(m,'transfer')} matched`:''}`);});},
 frefresh(){feedTry(async()=>{const n=await feedSync(true);toast(n?plural(n,'new transaction'):'Nothing new yet');});},
 fask(){S.confirm='feed';render();},
 async foff(){for(const x of fed()){const {feed:_,feedFrom:__,feedTo:___,...k}=x;if(!await store.put(k))return toast('Could not save. Try again.');}saveFeed({on:0,url:'',last:0,bad:[],got:{}});S.confirm=false;S.fd=null;render();toast('Live feeds stopped');}
};

/* ---------- Settings, and the ways to delete things ---------- */
const vendorCount=()=>(cfg().rules||[]).filter(q=>q.c).length;
/* What each choice leaves behind */
const LEAVE={
 /* Regular payments, how vendors are sorted and linked, and the accounts those use */
 pay(){
  const out={},add=id=>{const a=acct(id);if(a)out[a.id]=a;};
  store.pays().forEach(p=>{out[p.id]={...p,cat:payCat(p)};add(p.acct);});fires().forEach(g=>add(g.acct));links().forEach(l=>{add(l.f);add(l.to);});
  if(store.items.cfg)out.cfg=store.items.cfg;return out;
 },
 ven(){const c=cfg();return {...store.items,cfg:{...c,id:'cfg',kind:'cfg',rules:(c.rules||[]).filter(q=>q.h||q.i||q.ia).map(({c:_,...q})=>q)}};},
 all(){if(!S.keepV||!store.items.cfg)return {};const {links:_,no:__,goals:___,inc:____,...c}=cfg();if(c.psets)c.psets=Object.fromEntries(Object.entries(c.psets).map(([k,q])=>[k,{m:q.m||{}}]));return {cfg:c};}
};
const FRESH={pay:['All but regular payments','Also keeps your vendor categories'],ven:['Delete vendor categories','Vendors go back to Unsorted'],all:['Delete all','Start again from empty']};
function vSettings(){
 const has=Object.keys(store.items).length,show={pay:store.pays().length,ven:vendorCount(),all:has},b=(act,k,i,n,t)=>`<button class="mbtn" data-act="${act}" data-k="${k}">${icon(i)}<span><b>${n}</b><span>${esc(t)}</span></span></button>`;
 return bar('Settings')+`<div class="menu" style="margin-top:0">${b('feeds','','feed','Live feeds',feed.on&&fed().length?`${plural(fed().length,'account')}, checked ${feed.last?ago(feed.last):'soon'}`:'Get transactions automatically')}${b('backup','','safe','Back up',backupAge())}${b('cats','','pie','Categories','Add, star or delete')}</div>${has?`<div class="sec"><h2>Delete</h2></div><div class="menu" style="margin-top:0">${Object.keys(FRESH).filter(k=>show[k]).map(k=>b('freshask',k,k==='pay'?'list':k==='ven'?'sort':'bin',...FRESH[k])).join('')}</div>`:''}<p class="hint" style="margin-top:24px;text-align:center">SNOUT version ${VER}</p>`;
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
 S.err='';S.imp=S.un=S.tf=S.draft=null;S.filter='all';S.up={p:'all',ym:'',from:'',to:''};S.stack=[];S.view='home';render();scrollTo(0,0);
 toast(k==='pay'?'Transactions deleted':k==='ven'?'Vendor categories deleted':'Deleted',{items:old});
}
const VIEWS={fires:vFires,goal:vGoal,check:vCheck,backup:vBackup,budget:vBudget,buckets:vBuckets,feeds:vFeeds,fresh:vFresh,settings:vSettings,txs:vTxs,sort:vSort,cats:vCats,import:vImport,home:vHome,next:vNext,payments:vPayments,pay:vPay,accounts:vAccounts,acct:vAcct};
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
 if(isNew){const a=sameName(na)||newAcct(na);if(!acct(a.id)&&!await store.put(a))return fail(FULL);id=d.acct=a.id;}
 if(!await store.put({id:d.id||'p'+uid(),kind:'pay',name,amount,freq:d.freq,date:d.id&&d.date===d.was&&d.freq===d.wasF?d.anchor:d.date,acct:id,paused:!!d.paused,how:HOW[d.how]?d.how:isCard(acct(id))?'cc':'',cat:d.cat||guessCat(name),key:d.key||'',fix:!!d.fix&&amount===d.fixA,...(d.ok&&{ok:1})}))return fail(FULL);
 S.busy=false;back();toast('Payment saved');
}
async function saveAcct(){
 const d=S.draft,name=d.name.trim();
 if(!name)return fail('Give the account a name.');
 if(sameName(name,d.id))return fail('You already have an account with that name.');
 const loan=isLoan({...d,name}),x={...store.items[d.id],id:d.id||'a'+uid(),kind:'acct',name,color:+d.color,card:isCard({...d,name}),loan};
 if(loan&&d.balt!=null){const v=d.balt.trim(),b=Math.abs(numOf(v));if(v&&!Number.isFinite(b))return fail('Enter the balance as a number, or leave it blank.');if(v){x.bal=b;x.balAt=iso(today());}else{delete x.bal;delete x.balAt;}}
 if(d.id&&loan!==isLoan(store.items[d.id])&&!(loan&&d.balt?.trim())){delete x.bal;delete x.balAt;}
 S.busy=true;S.err='';render();
 if(!await store.put(x))return fail(FULL);
 S.busy=false;back();toast('Account saved');
}
async function remove(msg){S.busy=true;render();if(!await store.del(S.draft.id))return fail('Could not delete. This device may be out of space.');S.busy=false;back();toast(msg);}

/* ---------- Events ---------- */
const ACT={...FEEDS,
 backup(){go('backup');},savebackup:saveBackup,norestore(){S.restore=null;render();},dorestore:doRestore,
 txs(){openTxs({});},income(){openTxs({show:'in'});},hcat(k){openTxs({show:'c:'+k});},bcat(k){openTxs({show:'',fit:t=>t.ct&&t.cat===k&&!t.reg,name:catName(k)+', not regular'});},
 bsub(k){openTxs({show:'',fit:subFit(k),name:k[0]==='@'?`Moved to ${acct(k.slice(1))?.name||'account'}`:catName(k)});},
 more(){S.tf.max+=100;render();},tx(k){sheet({tx:k,all:false,ret:S.sheet?.tx?null:S.sheet});},gtag(k){const g=gOf(k);if(g)askTags(g);},tagpick(k){const s=S.sheet.sel;S.sheet.keep=document.getElementById('tgkeep')?.checked??true;s.has(k)?s.delete(k):s.add(k);render();},tagadd:tagAdd,tagsave:tagSave,scope(k){S.sheet.all=k==='1';render();},
 tkind(k){const i=k.indexOf('|'),g=gOf(k.slice(i+1));if(g)choose(g,k.slice(0,i));},gcat(k){const g=gOf(k);if(g)askCat(g);},gacct(k){const g=gOf(k);if(g)askAcct(g);},
 gref(k){const g=gOf(k);if(g)askCat(g);},gin(k){const g=gOf(k);if(g)choose(g,'in');},
 gok(k){const g=gOf(k);if(g?.x)edit(`${nice(g.L[0].n)} added to Payments`,()=>addPay(g.L[0],g.x,g.x.freq,same(g.L,t=>t.base)||''));},
 sortout(){S.un=null;go('sort');},cats(){go('cats');},ncadd:addCat,catset:answer,catnew:catNew,
 async star(k){const f=favs();f.has(k)?f.delete(k):f.add(k);if(!await saveCfg({fav:[...f]}))toast('Could not save. Try again.');render();},
 async csort(k){await saveCfg({csort:k});render();},
 catpay(){sheet({pick:1,name:S.draft.name||'New payment',v:S.draft.cat,none:guessCat(S.draft.name)?'Automatic':'None',done(c){S.draft.cat=c;}});},
 unsee(k){S.un.see=S.un.see===k?'':k;render();},cattick(){const G=ticked();if(G.length)sheet({pick:1,name:plural(G.length,'payee'),done(c){sortAs(G,c);}});},samesave:sameSave,undo:undoLast,unmore(){S.un.max+=40;render();},
 unall(){const G=readyReg();if(G.length)edit(`${plural(G.length,'payment')} added`,()=>G.forEach(g=>addPay(g.L[0],g.x,g.x.freq,same(g.L,t=>t.base)||'')));},
 up(k){const u=cu();u.p=k;u.ym='';render();},upmon(k){const u=cu(),n=ymAdd(u.ym||lastYm(),k*u.p);u.ym=n>=lastYm()?'':n;render();},
 async delcat(k){if(S.confirm!==k){S.confirm=k;return render();}S.confirm=false;if(!await saveCfg({cats:cfg().cats.filter(c=>c.k!==k)}))toast('Could not delete. Try again.');render();},
 dup(k){sheet({dup:k});},dupgo:dropCopies,async dupok(k){S.sheet=null;if(!await saveCfg({okdup:[...(cfg().okdup||[]),k]}))toast('Could not save. Try again.');render();},both(k){const f=S.imp.q[k];f.both=!f.both;render();},
 movepay:payMove,moveto:answer,movenew:moveNew,shut,fopen(k){const f=S.imp.q[k];f.open=!f.open;render();},
 csvcard(k){const [i,v]=k.split('|');S.imp.q[i].card=v==='1';render();},csvsave:csvSave,async cut(k){if(!await saveCfg({cut:{...cfg().cut,p:k}}))toast('Could not save. Try again.');render();},kind(k){S.draft.card=k==='1';S.draft.loan=k==='2';render();},
 asktx(){S.confirm='tx';render();},async deltx(){S.busy=true;for(const d of Object.values(store.items).filter(d=>d.kind==='tx'&&d.acct===S.draft.id))if(!await store.del(d.id))return fail('Could not remove them all. Try again.');S.busy=false;S.confirm=false;render();toast('Transactions removed');},
 oink(){const l=document.getElementById('logo');l.classList.remove('oink');void l.offsetWidth;l.classList.add('oink');toast('Oink!');},
 back,import(){S.imp={stage:'pick'};go('import');},impcancel(){S.imp={stage:'pick'};S.err='';render();scrollTo(0,0);},
 prof(){sheet({prof:1});},async profset(k){S.sheet=null;S.bkt='';if(PROF[k]&&!await saveCfg({prof:k}))toast('Could not save. Try again.');render();},
 fires(){go('fires');},goalnew(){S.gd=goalDraft();go('goal');},goalidea(k){const x=goalIdeas()[k];if(x){S.gd=goalDraft(...x);go('goal');}},
 goaledit(k){const g=fires().find(g=>g.i===k);if(g){S.gd={...g,a:String(g.a),now:nowStr(g.acct)};go('goal');}},goalkind(k){S.gd={...goalDraft(k),n:S.gd.n,a:S.gd.a};S.err='';render();},firesave:fireSave,
 goalfirst(){const g=fires().find(g=>g.i===S.gd.i);if(g&&edit('Goal moved to the top',()=>patchCfg({fire:[g,...fires().filter(x=>x!==g)]})))back();},goaldel(){if(edit('Goal deleted',()=>patchCfg({fire:fires().filter(g=>g.i!==S.gd.i)})))back();},
 check(){S.ck=prevYm();if(cfg().seen!==S.ck)saveCfg({seen:S.ck});go('check');},ckgo(k){S.ck=ymAdd(S.ck,+k);render();},ckshow(k){openTxs({show:k,u:{p:'1',ym:S.ck,from:'',to:''}});},
 bkt(k){S.bkt=S.bkt===k?'':k;render();},bsave:bucketSave,
 buckets(){const q=pset(),m={};allCats().forEach(c=>m[c[0]]=bucketOf(c[0]));S.bk={m,a:{...q.a}};go('buckets');},
 proj(k){if(k==='b'&&!S.bud&&S.per!=='m'){S.per='m';S.hp=0;}if(S.proj||k==='1')S.hp=0;S.proj=k==='1';S.bud=k==='b';render();},hist(k){S.ph=k;render();},
 hper(k){S.hp=Math.min(0,S.hp+ +k);render();},pietog(){S.pieOpen=!S.pieOpen;try{localStorage.setItem(OKEY,S.pieOpen?'1':'');}catch(e){}render();},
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
document.addEventListener('input',e=>{const t=e.target;
 if(t.dataset?.c&&S.imp?.stage==='csv'){S.imp.q[t.dataset.q][t.dataset.c]=t.type==='checkbox'?t.checked:t.value;if(t.type==='checkbox'||t.tagName==='SELECT')render();return;}
 if(t.dataset?.m&&S.imp?.stage==='csv'){const f=S.imp.q[t.dataset.q];f.map[t.dataset.m]=+t.value;f.open=true;render();return;}
 if(t.dataset?.reg){const g=gOf(t.dataset.reg);if(g)setReg(g,t.value);return;}
 if(t.dataset?.tf){S.tf[t.dataset.tf]=t.value;if(t.dataset.tf==='show')S.tf.fit=null;S.tf.max=100;render();return;}
 if(t.id==='q'){S.tf.q=t.value;render();return;}
 if(t.dataset?.goal){S.bd.s[t.dataset.goal]=t.value;return;}
 if(t.dataset?.fd){S.fd[t.dataset.fd]=t.value;return;}if(t.dataset?.fp){S.fd.pick[t.dataset.fp]=t.value;return;}
 if(t.dataset?.gd){const k=t.dataset.gd;S.gd[k]=t.value;if(k==='acct'){S.gd.now=nowStr(t.value);render();}return;}if(t.dataset?.bm){S.bk.m[t.dataset.bm]=t.value;return;}if(t.dataset?.ba){S.bk.a[t.dataset.ba]=t.value;return;}
 if(t.id==='keepv'){S.keepV=t.checked;return;}
 if(t.dataset?.tick!=null){const u=S.un;t.checked?u.sel.add(t.dataset.tick):u.sel.delete(t.dataset.tick);render();return;}
 if(t.dataset?.same&&S.sheet?.same){S.sheet.same[t.dataset.same].on=t.checked;render();return;}
 if(t.dataset?.up){cu()[t.dataset.up]=t.value;return;}
 if(t.id==='nc'){S.ncv=t.value;return;}
 const f=e.target.dataset?.f;if(f&&S.draft){S.draft[f]=e.target.value;if(f==='acct')render();}});
document.addEventListener('change',e=>{if(e.target.id==='cutd')saveCfg({cut:{p:'d',d:e.target.value}}).then(render);else if(e.target.dataset?.up)render();else if(e.target.id==='csvs'&&e.target.files.length)openCsv([...e.target.files]);else if(e.target.id==='restore'&&e.target.files.length)readBackup(e.target.files[0]);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&S.sheet)shut();else if(e.key==='Enter'&&e.target.id==='nc'){e.preventDefault();ACT.ncadd();}else if(e.key==='Enter'&&e.target.id==='tgnew'){e.preventDefault();tagAdd();}else if(e.key==='Enter'&&e.target.id==='mvnew'){e.preventDefault();moveNew();}else if(e.key==='Enter'&&e.target.id==='ncs'){e.preventDefault();catNew();}});
document.addEventListener('submit',e=>{e.preventDefault();if(!S.busy)S.view==='acct'?saveAcct():savePay();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)autoSync();if(!document.hidden&&!S.sheet&&!['pay','acct','import','cats','budget','buckets','goal','feeds'].includes(S.view))render();});

/* The phone's back button goes back one screen instead of leaving the app */
let guard=!!history.state?.g,skip=false;
const deep=()=>S.view!=='home'||!!S.sheet;
function syncBack(){if(deep()&&!guard){history.pushState({g:1},'');guard=true;}else if(!deep()&&guard){guard=false;skip=true;history.back();}}
addEventListener('popstate',()=>{if(skip){skip=false;if(deep()){guard=false;syncBack();}return;}guard=false;if(S.sheet)return shut();if(S.busy)return syncBack();if(S.view!=='home')back();});
/* Saved in another tab: pick it up here */
addEventListener('storage',e=>{if(e.key===KEY){store.load();if(!S.sheet&&!['pay','acct','import','cats','backup','budget','buckets','goal','feeds'].includes(S.view))render();}});
if('serviceWorker' in navigator){
 /* A new version has arrived: switch to it straight away if nothing is being filled in */
 if(navigator.serviceWorker.controller)navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!deep()&&!S.busy)location.reload();});
 navigator.serviceWorker.register('sw.js').catch(()=>{});
}
store.init();autoSync();
