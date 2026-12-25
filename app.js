/* SNOUT: runs entirely in the browser. No server, no tracking, no build step. */
'use strict';
/* ---------- Setup ---------- */
const $app=document.getElementById('app'),$layer=document.getElementById('layer');
const KEY='snout.items',PKEY='snout.period',BKEY='snout.backup';
/* How often a payment repeats: d = every n days, m = every n months, y = times a year */
const FREQ={w1:{n:'Weekly',d:7,y:52},w2:{n:'2 weekly',d:14,y:26},w4:{n:'4 weekly',d:28,y:13},m1:{n:'Monthly',m:1,y:12},m2:{n:'2 monthly',m:2,y:6},m3:{n:'3 monthly',m:3,y:4},m6:{n:'6 monthly',m:6,y:2},y1:{n:'Yearly',m:12,y:1}};
/* Views the summary can switch between */
const PER={w:{n:'Weekly',y:52,each:'week',next:'7 days',d:7},f:{n:'2 weekly',y:26,each:'2 weeks',next:'14 days',d:14},m:{n:'Monthly',y:12,each:'month',next:'month',m:1},y:{n:'Yearly',y:1,each:'year',next:'12 months',m:12}};
const ICON={back:'<path d="M15 5l-7 7 7 7"/>',list:'<circle cx="9" cy="12" r="6"/><path d="M9 9.500v5M18 8l4 4-4 4M17 12h5"/>',fwd:'<path d="M9 5l7 7-7 7"/>',sort:'<path d="M4 7h11M4 12h8M4 17h5M18 6v12M15 15l3 3 3-3"/>',pie:'<circle cx="12" cy="12" r="9"/><path d="M12 3v9l7 5.500"/>',safe:'<path d="M12 3v11M8 10l4 4 4-4M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',pdf:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M12 11v6M9.500 14.500L12 17l2.500-2.500"/>',card:'<path d="M4 12.500C4 9 7.500 7 11.500 7c1.500 0 2.800.2 4 .7L18.500 5.500V9.500c.8.7 1.300 1.400 1.600 2.200H22v4h-2.200c-.5.9-1.200 1.600-2.100 2.100V20.500h-3v-1.700c-1.900.3-3.800.3-5.700 0v1.700H6v-3c-1.300-1.200-2-2.900-2-5zM9.500 10.300q2-.6 4 0M16.500 12h.01M4 12.500C2.500 12.500 2 11.500 2 10.500"/>'};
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
const S={view:'home',stack:[],per:'w',filter:'all',sort:'due',draft:null,err:'',confirm:false,busy:false,by:'acct',sp:{ym:'',n:1,by:'cat'},tf:null,tx:null,nc:null,ncv:''};
try{const p=localStorage.getItem(PKEY);if(PER[p])S.per=p;}catch(e){}
const live=()=>store.pays().filter(p=>!p.paused);
const acct=id=>{const a=store.items[id];return a&&a.kind==='acct'?a:null;};
const color=a=>a?`var(--c${(+a.color||0)%6})`:'var(--c5)';
const acctName=p=>acct(p.acct)?.name||'No account';
const yearly=p=>(+p.amount||0)*(FREQ[p.freq]?.y||0);
const per=(p,k=S.per)=>yearly(p)/PER[k].y;
const total=(L,k)=>L.reduce((s,p)=>s+per(p,k),0);
function go(v){S.stack.push(S.view);S.view=v;S.err='';S.confirm=false;S.nc=null;S.ncv='';render();scrollTo(0,0);}
function back(){S.restore=null;if(S.view==='import')S.imp=null;S.view=S.stack.pop()||'home';S.draft=null;S.err='';S.confirm=false;S.nc=null;S.ncv='';render();scrollTo(0,0);}
let toastT;function toast(m){$layer.textContent='';const t=document.createElement('div');t.className='toast';t.textContent=m;$layer.append(t);clearTimeout(toastT);toastT=setTimeout(()=>t.remove(),2600);}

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
function payRows(){
 const L=live(),T=total(L),G=new Map();L.forEach(p=>{const [k,n,c]=PBY[S.by](p),g=G.get(k);g?g.v+=per(p):G.set(k,{k,n,c,v:per(p)});});
 return [...G.values()].sort((a,b)=>b.v-a.v).map(g=>barRow('byacct',g.k,g.n,g.c,g.v,T)).join('');
}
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
const catName=k=>k==='x'?'Transfer':k==='in'?'Money in':allCats().find(c=>c[0]===k)?.[1]||'';
const saveCfg=p=>store.put({...cfg(),...p,id:'cfg',kind:'cfg'});
const setRule=(k,p)=>{const L=(cfg().rules||[]).filter(r=>r.k!==k),o=(cfg().rules||[]).find(r=>r.k===k);return saveCfg({rules:[...L,{...o,...p,k}]});};
const catOpts=(v,more=[])=>[...allCats(),...more].map(([k,n])=>`<option value="${esc(k)}" ${k===v?'selected':''}>${esc(n)}</option>`).join('');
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
 /* Money that leaves one of your accounts and lands in another is a move, not spending */
 const ins=new Map();L.forEach(t=>{if(t.a<0){const c=Math.round(-t.a*100);ins.has(c)?ins.get(c).push(t):ins.set(c,[t]);}});
 L.forEach(t=>{if(t.a>0){const m=ins.get(Math.round(t.a*100))?.find(i=>!i.pair&&!i.r&&i.acct!==t.acct&&Math.abs(i.day-t.day)<=4*DAY);if(m)m.pair=t.pair=true;}});
 for(const t of L){
  t.reg=t.a>0&&!t.one?pays.find(({p,k,s})=>(!p.fix||Math.abs(p.amount-t.a)<.01)&&(p.key?k===t.key:s.length>2&&!k.startsWith('raw ')&&((' '+t.key+' ').includes(' '+k+' ')||norm(t.key).startsWith(s))))?.p||null:null;
  const pick=(...c)=>c.find(k=>k&&ok.has(k))||'';
  t.cat=t.a>0?pick(t.c,t.rule?.c,t.pair&&'x',OWN.test(`${t.y||''} ${t.n}`)&&'x',t.reg?.cat,guessCat(t.n)):pick(t.c,t.r&&!t.pair?pick(t.rule?.c,guessCat(t.n)):'in');
  t.how=t.o||t.rule?.h||t.h||'';t.on=t.cat!=='x'&&t.cat!=='in';
 }
 bookRev=store.rev;return bookL=L.sort((a,b)=>b.day-a.day);
}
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
 return {head,body,W,map};
}
const HOWS=[['dd',/direct debit|\bd\/d\b/i],['ap',/automatic payment|\ba\/p\b|standing order/i],['ca',/\batm\b|cash withdrawal/i],['dc',/eft-?pos|\bpos\b|purchase|debit card|paywave|contactless/i],['bp',/bill pay|payment|transfer|internet|online|\btfr\b/i]];
const CODE={DD:'dd',AP:'ap',ATM:'ca',POS:'dc',EFTPOS:'dc',BP:'bp',FT:'bp',TFR:'bp'};
const howOf=(y,n,card)=>card?'cc':CODE[y.toUpperCase()]||HOWS.find(([,r])=>r.test(y))?.[0]||(/\bDD$|^DD\b/.test(n)?'dd':/\bAP$|^AP\b/.test(n)?'ap':'')||HOWS.slice(0,4).find(([,r])=>r.test(n))?.[0]||'';
/* Rows as transactions: money out is positive, money in is negative */
function csvRead(f,card,flip){
 const {body,map,head}=f,out=[];let bad=0;
 const D=body.map(r=>/^(\d{1,2})[-\/.](\d{1,2})[-\/.]\d/.exec(r[map.date]||'')).filter(Boolean),mdy=D.some(m=>+m[2]>12)&&!D.some(m=>+m[1]>12);
 const ty=map.type>=0?body.map(r=>r[map.type]||''):[],dc=ty.length&&ty.filter(v=>/^(d|c|dr|cr|debit|credit)$/i.test(v)).length>=ty.length*.95;
 const vals=map.amt>=0?body.map(r=>numOf(r[map.amt])).filter(n=>n):[],posOut=!dc&&card&&vals.filter(n=>n>0).length>vals.length/2;
 const texts=head?head.map((c,i)=>[c,i]).filter(([c,i])=>/code|reference|ref$|particulars|details|description|memo|party|payee|narrative/i.test(c)&&!/acc(oun)?t|transaction code/i.test(c)&&i!==map.name&&i!==map.type).sort((a,b)=>/^code$/i.test(b[0])-/^code$/i.test(a[0])).map(x=>x[1]):[];
 const real=s=>/[a-z]{3}|^[a-z]{2}\b/i.test(s||'')&&(s.match(/[\d*x]/gi)||[]).length<8;
 body.forEach((r,i)=>{
  const d=dateOf(r[map.date],mdy);let a;
  if(map.amt>=0){a=numOf(r[map.amt]);a=dc?(/^d/i.test(ty[i])?Math.abs(a):-Math.abs(a)):posOut?a:-a;}
  else a=Math.abs(numOf(r[map.out])||0)-Math.abs(numOf(r[map.inn])||0);
  if(!d||isNaN(a)){bad++;return;}if(!a)return;if(flip)a=-a;a=Math.round(a*100)/100;
  const y=dc?'':(ty[i]||'').slice(0,30);let n=r[map.name]||'';if(!real(n))n=texts.map(k=>r[k]).find(real)||n||y||'Unknown';
  n=mask(n).replace(/\s+/g,' ').trim().slice(0,60);
  const t={d,a,n,h:howOf(y,n,card)};if(y)t.y=y;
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
async function openCsv(files){
 const q=[];
 try{for(const f of files)q.push({name:f.name,...csvSetup(csvRows(await f.text()))});}catch(e){S.imp={stage:'pick',err:"That file couldn't be opened."};return render();}
 if(q.some(f=>!f.body.length)){S.imp={stage:'pick',err:'That file has no transactions in it.'};return render();}
 S.imp={stage:'csv',q,i:0,added:0,dups:0,...csvFor(q[0])};S.err='';render();scrollTo(0,0);
}
const csvFor=f=>{const A=store.accts();return {acct:A.length===1?A[0].id:'',newAcct:'',card:/card/i.test((f.head||[]).join())||/visa|master|credit/i.test(f.name),flip:false};};
const csvCard=m=>acct(m.acct)?isCard(acct(m.acct)):m.card;
function vCsv(m){
 const f=m.q[m.i],A=store.accts(),card=csvCard(m),isNew=m.acct==='new'||!A.length,ready=f.map.date>=0&&(f.map.amt>=0||f.map.out>=0);
 const r=ready?csvRead(f,card,m.flip):{tx:[],bad:0},nw=fresh(r.tx,acct(m.acct)?m.acct:''),dup=r.tx.length-nw.length,o=nw.filter(t=>t.a>0),D=r.tx.map(t=>t.d).sort();
 const col=(k,l,none)=>`<label class="f"><span class="lbl">${l}</span><select class="t-in" id="map-${k}" data-m="${k}"><option value="-1">${none}</option>${Array.from({length:f.W},(_,i)=>`<option value="${i}" ${f.map[k]===i?'selected':''}>${esc(f.head?.[i]||'Column '+(i+1))} (${esc((f.body.find(b=>b[i])?.[i]||'empty').slice(0,18))})</option>`).join('')}</select></label>`;
 return bar(m.q.length>1?`File ${m.i+1} of ${m.q.length}`:'Check file')+`<p class="hint" style="margin-bottom:14px;overflow-wrap:anywhere">${esc(f.name)}</p>
 ${A.length?`<label class="f"><span class="lbl">Which account is this?</span><select class="t-in" id="csv-acct" data-c="acct"><option value="">Choose an account</option>${A.map(a=>`<option value="${esc(a.id)}" ${m.acct===a.id?'selected':''}>${esc(a.name)}</option>`).join('')}<option value="new" ${m.acct==='new'?'selected':''}>+ New account</option></select></label>`:''}
 ${isNew?`<label class="f"><span class="lbl">Account name</span><input class="t-in" id="csv-new" data-c="newAcct" maxlength="40" placeholder="e.g. Everyday or Visa" autocomplete="off" value="${esc(m.newAcct)}"></label><div class="f"><span class="lbl">What kind?</span>${seg('csvcard',[['0','Bank account'],['1','Credit card']],m.card?'1':'0')}</div>`:''}
 ${S.err?`<p class="err" role="alert">${esc(S.err)}</p>`:''}
 ${r.tx.length?`<div class="card sum"><div class="lbl" style="margin-top:0">Money out</div><div class="big">${money(sumA(o))}</div><div class="real"><span>${plural(o.length,'payment')}${nw.length-o.length?`, ${nw.length-o.length} money in`:''}<br>${esc(fmtD(parse(D[0]),{day:'numeric',month:'short',year:'numeric'}))} to ${esc(fmtD(parse(D.at(-1)),{day:'numeric',month:'short',year:'numeric'}))}${dup?`<br>${plural(dup,'transaction')} already imported, skipped`:''}${r.bad?`<br>${plural(r.bad,'line')} couldn't be read`:''}</span></div></div>
 <div class="sec"><h2>First few</h2></div><div class="card list">${r.tx.slice(0,5).map(t=>txRow(t,1)).join('')}</div>`:'<p class="err">SNOUT can\'t tell which columns to use. Pick them below.</p>'}
 <label class="chk"><input type="checkbox" id="csv-flip" data-c="flip" ${m.flip?'checked':''}>Money in and out are the wrong way round</label>
 <details id="cols" ${r.tx.length&&!m.cols?'':'open'}><summary>Something else look wrong? Pick the columns</summary>${col('date','Date','Choose')}${col('name','Paid to','Choose')}${col('amt','Amount','Separate columns')}${f.map.amt<0?col('out','Money out','None')+col('inn','Money in','None'):''}${col('type','Payment type','None')}</details>
 <button class="btn" style="margin-top:18px" data-act="impcancel">Choose different files</button>
 ${dock(nw.length?`Import ${plural(nw.length,'transaction')}`:r.tx.length?(m.i+1<m.q.length?'Nothing new, next file':'Nothing new, finish'):'Nothing to import','csvsave')}`;
}
async function csvSave(){
 const m=S.imp,f=m.q[m.i],nm=m.newAcct.trim(),isNew=m.acct==='new'||!store.accts().length;
 if(isNew?!nm:!acct(m.acct))return fail('Choose which account this file is from.');
 const same=isNew&&sameName(nm),card=isNew&&!same?m.card:isCard(same||acct(m.acct)),r=csvRead(f,card,m.flip);if(!r.tx.length)return fail('Pick the date and amount columns first.');
 S.busy=true;S.err='';render();const bad='Could not save everything. This device may be out of space. Anything saved already will be skipped if you import again.';
 let id=same?same.id:m.acct;
 if(isNew&&!same){const a={...newAcct(nm),card:m.card};if(!await store.put(a))return fail(bad);id=a.id;}
 m.acct=id;const L=fresh(r.tx,id),by={};L.forEach(t=>(by[t.d.slice(0,7)]??=[]).push(t));
 for(const ym in by){let left=by[ym].map(t=>({...t,i:uid()}));
  for(let n=1;left.length;n++){const did=`m-${id}-${ym}-${n}`,old=store.items[did]?.tx||[],room=800-old.length;if(room<=0)continue;
   if(!await store.put({id:did,kind:'tx',acct:id,ym,tx:[...old,...left.slice(0,room)]}))return fail(bad);left=left.slice(room);}}
 m.added+=L.length;m.dups+=r.tx.length-L.length;S.busy=false;
 if(m.i+1<m.q.length){Object.assign(m,csvFor(m.q[++m.i]),{cols:0});if(store.accts().length===1)m.acct='';render();scrollTo(0,0);return;}
 finish(`${plural(m.added,'transaction')} imported.`);
}
function finish(msg){const items=detect();S.sp.ym='';if(!items.length){toSpend();return toast(msg);}S.imp={stage:'review',items,open:-1,src:'csv',msg};render();scrollTo(0,0);}
function toSpend(){S.imp=null;S.err='';S.view='spend';S.stack=['home'];render();scrollTo(0,0);}

/* ---------- Spot payments that repeat ---------- */
const GAPS=[['w1',6,8],['w2',12,16],['m1',26,35],['m2',56,66],['m3',84,98],['m6',174,190],['y1',355,375]];
const EVERYDAY=['gro','eat','car','cas','sho'];
function freqOf(L){const g=L.slice(1).map((t,i)=>Math.round((t.day-L[i].day)/DAY)).filter(x=>x);if(!g.length)return '';if(g.length>1&&g.every(x=>x===28))return 'w4';return GAPS.find(([,lo,hi])=>g.filter(x=>x>=lo&&x<=hi).length>=g.length*.75)?.[0]||'';}
const nice=n=>{let s=n.replace(/^(pos w\/d|eft-?pos|direct debit|automatic payment|bill payment|visa purchase|ap|dd)\b[\s\-:]*(?=\S)/i,'').replace(/-?\d\d:\d\d\s*;?\s*$|\s*;\s*$/,'').replace(/\b\d{3,}\b/g,' ').replace(/\s+(DD|AP)$/,'').replace(/\s+/g,' ').trim()||n;return s===s.toUpperCase()?s.toLowerCase().replace(/(^|[\s\-\/&(])([a-z])/g,(m,a,b)=>a+b.toUpperCase()):s;};
function detect(){
 const G=new Map(),out=[],no=new Set(cfg().no||[]),end={},P=store.pays();
 [...book()].reverse().forEach(t=>{end[t.acct]=Math.max(end[t.acct]||0,t.day);if(t.a>0&&t.on&&!t.reg&&!t.one){const k=t.acct+'|'+t.key;G.has(k)?G.get(k).push(t):G.set(k,[t]);}});
 const add=(L,freq,fix)=>{
  const z=L.at(-1),A=L.map(t=>t.a),varies=Math.max(...A)-Math.min(...A)>.02*z.a,settled=L.length>2&&A.at(-1)===A.at(-2),amount=varies&&!settled&&freq?sumA(L)/L.length:z.a,flags=[];let on=!!freq;
  if(no.has(z.key+(fix?'|'+z.a:'')))return;
  if(varies&&!settled&&freq)flags.push('Amount varies, this is the average');
  if(!freq)flags.push(L.length>1?'Check how often':'Only seen once, check how often');
  if(freq&&(end[z.acct]-z.day)/DAY>366/FREQ[freq].y*1.6){on=false;flags.push('May have stopped, last paid '+fmtD(z.day,{day:'numeric',month:'short'}));}
  const twin=P.find(p=>Math.abs(p.amount-z.a)<.01&&(!freq||p.freq===freq));if(twin){on=false;flags.push(`Same amount as ${twin.name}, which you already have`);}
  out.push({name:nice(z.n),amount:amount.toFixed(2),freq:freq||'m1',date:z.d,acct:acct(z.acct)?z.acct:'',how:z.how,cat:z.cat,key:z.key,fix:!!fix,orig:amount.toFixed(2),on,was:on,seen:L.length,flags});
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
const txRow=(t,plain)=>{const i=`<span class="day"><b>${fmtD(parse(t.d),{day:'numeric'})}</b><span>${fmtD(parse(t.d),{month:'short'})}</span></span><span class="t"><b class="n">${esc(nice(t.n))}</b><small>${plain?(HOW[t.h]||(t.a<0?'Money in':'Payment')):`${t.cat?esc(catName(t.cat)):'<span class="flag">Not sorted</span>'}${t.how?' · '+HOW[t.how]:''}${t.reg?' · Regular':''}`}</small></span><span class="v ${t.a<0?'plus':''}">${t.a<0?'+':''}${money(Math.abs(t.a))}</span>`;return plain?`<div class="row">${i}</div>`:`<button class="row" data-act="tx" data-k="${esc(t.i)}">${i}</button>`;};
const GROUP={cat:t=>[t.cat,catName(t.cat)||'Not sorted'],who:t=>[t.key,nice(t.n)],acct:t=>[acct(t.acct)?t.acct:'',acct(t.acct)?.name||'No account'],how:t=>[t.how,HOW[t.how]||'Not known']};
function groups(L,by){const G=new Map();L.forEach(t=>{const [k,n]=GROUP[by](t),g=G.get(k);g?(g.v+=t.a,g.c++):G.set(k,{k,n,v:t.a,c:1});});return [...G.values()].sort((a,b)=>b.v-a.v);}
const unsorted=()=>book().filter(t=>t.on&&!t.cat);
function vSpend(){
 if(!book().length)return bar('Spending')+`<div class="empty"><b>Nothing to sniff yet</b>Download your transactions as a CSV from your bank's website, then import them to see where all your money goes.</div>${dock('Import transactions','import')}`;
 const all=inSpan(),L=all.filter(t=>t.on),T=sumA(L),R=sumA(L.filter(t=>t.reg)),[a,b]=span(),U=unsorted(),off=all.filter(t=>!t.on),G=groups(L,S.sp.by),show=S.sp.by==='who'?G.slice(0,20):G,max=Math.max(0,...G.map(g=>g.v));
 return bar('Spending')+`<div class="mon"><button class="back" id="prev" data-act="mon" data-k="-1" aria-label="Earlier">${icon('back')}</button><b>${esc(a===b?ymName(b):ymName(a,{month:'short',year:'numeric'})+' to '+ymName(b,{month:'short',year:'numeric'}))}</b><button class="back" id="next" data-act="mon" data-k="1" aria-label="Later" ${b>=lastYm()?'disabled':''}>${icon('fwd')}</button></div>
 <section class="card sum">${seg('range',[['1','Month'],['3','3 months'],['12','12 months']],String(S.sp.n))}<div class="lbl">Total spent</div><div class="big">${money(T)}</div>${S.sp.n>1?`<p class="hint" style="margin:-8px 0 14px">${money(T/Math.max(1,new Set(all.map(t=>t.d.slice(0,7))).size))} a month on average</p>`:''}
 <div class="split"><i style="flex:${Math.max(0,R)}"></i><u style="flex:${Math.max(0,T-R)}"></u></div><div class="two"><button class="half" data-act="list" data-k="reg|1"><span><i class="dot" style="background:var(--c0)"></i>Regular</span><b class="v">${money(R)}</b></button><button class="half" data-act="list" data-k="reg|0"><span><i class="dot" style="background:var(--c2)"></i>One-off</span><b class="v">${money(T-R)}</b></button></div></section>
 ${U.length?`<button class="mbtn" data-act="sortout">${icon('sort')}<span><b>Sort ${plural(groups(U,'who').length,'payee')}</b><span>${money(sumA(U))} doesn't have a category yet</span></span></button>`:''}
 <div class="sec"><h2>Where it went</h2></div>${seg('by',[['cat','Category'],['who','Paid to'],['acct','Account'],['how','How']],S.sp.by)}
 ${G.length?`<div class="card list" style="margin-top:12px">${show.map(g=>barRow('list',S.sp.by+'|'+g.k,g.n,S.sp.by==='acct'?color(acct(g.k)):'var(--c0)',g.v,max,String(g.c))).join('')}</div>`:'<div class="empty">Nothing spent in this time.</div>'}
 ${G.length>show.length?`<p class="hint">Showing the biggest 20 of ${G.length}. The full list has the rest.</p>`:''}
 <button class="btn" style="margin-top:14px" data-act="list" data-k="all|">See all transactions</button>
 ${off.length?`<button class="lnk" data-act="list" data-k="off|">${plural(off.length,'transaction')} not counted (money in and transfers)</button>`:''}
 <div class="end"><button class="btn" data-act="detect">Find regular payments</button><button class="btn" data-act="cats">Categories</button></div>${dock('Import transactions','import')}`;
}
function vTxs(){
 const f=S.tf,q=f.q.trim().toLowerCase(),by=f.t,L=inSpan().filter(t=>(by==='all'||(by==='off'?!t.on:t.on&&(by==='reg'?!!t.reg===(f.k==='1'):GROUP[by](t)[0]===f.k)))&&(!q||(t.n+' '+catName(t.cat)+' '+Math.abs(t.a).toFixed(2)).toLowerCase().includes(q))),[a,b]=span();
 return bar(f.title)+`<input class="t-in" id="q" placeholder="Search name, category or amount" autocomplete="off" value="${esc(f.q)}" aria-label="Search">
 <div class="card real" style="padding:14px;margin-top:12px"><span>${plural(L.length,'transaction')}<br>${esc(a===b?ymName(b):ymName(a,{month:'short'})+' to '+ymName(b,{month:'short',year:'numeric'}))}</span><b>${by==='off'?'':money(sumA(by==='all'?L.filter(t=>t.on):L))}</b></div>
 ${L.length?`<div class="card list">${L.slice(0,f.max).map(t=>txRow(t)).join('')}</div>${L.length>f.max?`<button class="btn" data-act="more">Show more</button>`:''}`:'<div class="empty">Nothing here.</div>'}`;
}
const catChips=(on,more=[])=>`<div class="chips" style="margin:0" role="group" aria-label="Category">${[...allCats(),...more].map(([k,n])=>`<button type="button" class="chip" id="cat-${esc(k)}" data-act="txcat" data-k="${esc(k)}" aria-pressed="${on===k}">${esc(n)}</button>`).join('')}<button type="button" class="chip" id="cat-new" data-act="ncopen" data-k="tx">+ New</button></div>${S.nc==='tx'?ncBox():''}`;
const ncBox=()=>`<div class="ncb"><input class="t-in" id="nc" maxlength="30" placeholder="New category name" aria-label="New category name" autocomplete="off" value="${esc(S.ncv)}"><button type="button" class="btn pri" data-act="ncadd">Add</button></div>`;
function vTx(){
 const t=S.tx,n=book().filter(x=>x.key===t.key&&x.a>0).length,out=t.a>0;
 return bar(out?'Payment':'Money in')+`<div class="card sum"><b class="n" style="overflow-wrap:anywhere">${esc(t.n)}</b><div class="big" style="margin-bottom:4px">${money(Math.abs(t.a))}</div><p class="hint">${esc(fmtD(parse(t.d),{weekday:'long',day:'numeric',month:'long',year:'numeric'}))}<br>${esc(acct(t.acct)?.name||'No account')}</p></div>
 <div class="f"><span class="lbl">What was it for?</span>${catChips(t.cat,out?[['x','Transfer, don\'t count']]:[['in','Money in, don\'t count'],['x','Transfer, don\'t count']])}</div>
 <div class="f"><span class="lbl">How was it paid?</span><div class="chips" style="margin:0" role="group" aria-label="How it was paid">${Object.entries(HOW).map(([k,h])=>`<button class="chip" id="how-${k}" data-act="txhow" data-k="${k}" aria-pressed="${t.how===k}">${h}</button>`).join('')}</div></div>
 ${out&&n>1?`<div class="f"><span class="lbl">Change</span>${seg('txall',[['1',`All ${n} from here`],['0','Just this one']],t.all?'1':'0')}</div>`:''}
 ${out?`<label class="f"><span class="lbl">Regular payment</span><select class="t-in" id="txreg" data-x="regId"><option value="">No, it's a one-off</option>${store.pays().sort((a,b)=>a.name.localeCompare(b.name)).map(p=>`<option value="${esc(p.id)}" ${t.regId===p.id?'selected':''}>${esc(p.name)}, ${FREQ[p.freq]?.n.toLowerCase()||''}</option>`).join('')}<option value="new" ${t.regId==='new'?'selected':''}>+ Make it a new regular payment</option></select></label>`:''}
 ${S.err?`<p class="err" role="alert">${esc(S.err)}</p>`:''}${dock('Save','savetx')}`;
}
async function saveTx(){
 const t=S.tx,o=book().find(x=>x.i===t.i);if(!o)return back();
 const bad='Could not save. This device may be out of space.',all=t.all&&t.a>0,cat=t.cat!==o.cat,how=t.how!==o.how,reg=t.regId!==(o.reg?.id||'');
 S.busy=true;S.err='';render();
 if(all&&(cat||how)&&!await setRule(t.key,{...(cat&&{c:t.cat}),...(how&&{h:t.how})}))return fail(bad);
 const n={...store.items[t.doc].tx.find(x=>x.i===t.i)},was=JSON.stringify(n);
 if(cat)all?delete n.c:n.c=t.cat;if(how)all?delete n.o:n.o=t.how;
 if(reg){if(t.regId)delete n.one;else n.one=1;}
 if(JSON.stringify(n)!==was){const d=store.items[t.doc];if(!await store.put({...d,tx:d.tx.map(x=>x.i===t.i?n:x)}))return fail(bad);}
 const p=reg&&store.items[t.regId];if(p&&!await store.put({...p,key:t.key,fix:false}))return fail(bad);
 S.busy=false;
 if(reg&&t.regId==='new'){S.view=S.stack.pop()||'spend';S.draft={id:'',name:nice(t.n),amount:t.a.toFixed(2),freq:'m1',date:t.d,acct:acct(t.acct)?t.acct:'',newAcct:'',paused:false,how:t.how,cat:t.cat==='x'?'':t.cat,key:t.key};go('pay');return;}
 back();toast('Saved');
}
function vSort(){
 const G=groups(unsorted(),'who');
 return bar('Sort payees')+(G.length?`<p class="hint" style="margin-bottom:14px">Pick a category once and SNOUT uses it for that payee from now on. Biggest first.</p>${G.slice(0,40).map(g=>`<div class="card"><div class="real" style="border:0;padding:0 0 10px"><span><b class="n" style="font:600 16px var(--body);white-space:normal;overflow-wrap:anywhere">${esc(g.n)}</b><br>${plural(g.c,'payment')}</span><b>${money(g.v)}</b></div>${S.nc===g.k?ncBox():`<select class="t-in" id="s-${esc(g.k.replace(/ /g,'-'))}" data-sort="${esc(g.k)}" aria-label="Category for ${esc(g.n)}"><option value="">Choose a category</option>${catOpts('')}<option value="x">Transfer, don't count</option><option value="new">+ New category</option></select>`}</div>`).join('')}${G.length>40?`<p class="hint">${G.length-40} more after these.</p>`:''}`:'<div class="empty"><b>All sorted</b>Every payment has a category.</div>')+(G.length?'':dock('Done','back'));
}
async function addCat(){
 const n=S.ncv.trim();if(!n)return;let k=allCats().find(c=>c[1].toLowerCase()===n.toLowerCase())?.[0];
 if(!k){k='u'+uid();if(!await saveCfg({cats:[...(cfg().cats||[]),{k,n}]}))return toast('Could not save. Try again.');}
 const w=S.nc;S.nc=null;S.ncv='';if(w==='tx')S.tx.cat=k;else if(w!=='cats'&&!await setRule(w,{c:k}))toast('Could not save. Try again.');render();
}
function vCats(){const C=cfg().cats||[];
 return bar('Categories')+`<div class="sec" style="margin-top:0"><h2>Yours</h2></div>${C.length?`<div class="card list">${C.map(c=>`<div class="row"><span class="t"><b class="n">${esc(c.n)}</b></span><button class="lnk" style="color:var(--danger)" data-act="delcat" data-k="${esc(c.k)}">${S.confirm===c.k?'Tap again to delete':'Delete'}</button></div>`).join('')}</div><p class="hint" style="margin-bottom:14px">Payments in a deleted category go back to be sorted.</p>`:'<p class="hint" style="margin-bottom:14px">Add your own if the built-in ones don\'t fit.</p>'}${ncBox()}
 <div class="sec"><h2>Built in</h2></div><p>${CATS.map(c=>esc(c[1])).join(', ')}</p>`;}

/* ---------- Screens ---------- */
/* Piggy bank mark; the O of the name is its snout. Tapping it drops the coin in. */
const LOGO=`<button class="logo" id="logo" data-act="oink" aria-label="SNOUT piggy bank"><svg class="pig" viewBox="0 0 120 94" aria-hidden="true"><path d="M20 50c-9 1-13-6-8-10s9 3 4 6-10 1-12-3" fill="none" stroke="#6CCB8B" stroke-width="3" stroke-linecap="round"/><g class="coin"><circle cx="56" cy="16" r="12" fill="#DDF5E4"/><path d="M59.500 11.500c-1.500-2-7-2-7 1.300s7 2.200 7 5.500-5.500 3.300-7 1.200M56 8.500v15" fill="none" stroke="#1E6B3B" stroke-width="2" stroke-linecap="round"/></g><path d="M34 70h13v17a3 3 0 0 1-3 3h-7a3 3 0 0 1-3-3zM68 70h13v17a3 3 0 0 1-3 3h-7a3 3 0 0 1-3-3z" fill="#46A567"/><ellipse cx="57" cy="54" rx="40" ry="28" fill="#6CCB8B"/><path d="M70 31c1-8 8-13 16-12-1 7-2 12-6 17z" fill="#46A567"/><path d="M45 29.500q11-3 22 0" fill="none" stroke="#06180D" stroke-width="4" stroke-linecap="round"/><circle cx="81" cy="46" r="3" fill="#06180D"/><path d="M76 66q5 4 10 1" fill="none" stroke="#06180D" stroke-width="2.500" stroke-linecap="round"/><ellipse cx="99" cy="55" rx="10" ry="12" fill="#A9E8BD"/><ellipse cx="96" cy="55" rx="1.900" ry="3.600" fill="#06180D"/><ellipse cx="102.500" cy="55" rx="1.900" ry="3.600" fill="#06180D"/></svg><span class="word">SN<svg viewBox="0 0 34 26" aria-hidden="true"><rect x="1.500" y="1.500" width="31" height="23" rx="11.500" fill="none" stroke="#6CCB8B" stroke-width="2.600"/><ellipse cx="12.500" cy="13" rx="2.200" ry="4.200" fill="#6CCB8B"/><ellipse cx="21.500" cy="13" rx="2.200" ry="4.200" fill="#6CCB8B"/></svg>UT</span></button>`;
function vHome(){
 const P=PER[S.per],L=live(),n=today(),end=windowEnd(S.per);
 let cnt=0,sum=0;L.forEach(p=>{const d=dates(p,n,end).length;cnt+=d;sum+=d*p.amount;});
 const up=L.map(p=>({p,t:nextDate(p)})).filter(x=>x.t!=null).sort((a,b)=>a.t-b.t).slice(0,5);
 const head=`<div class="date">${esc(fmtD(n,{weekday:'long',day:'numeric',month:'long'}))}</div>${LOGO}<p class="slogan">Nose where it goes</p>`;
 const TL=book().filter(t=>t.on&&t.d.startsWith(lastYm())),ts=sumA(TL),tr=sumA(TL.filter(t=>t.reg));
 const spend=TL.length?`<button class="mbtn" style="display:block" data-act="spend"><span class="lbl">Spent in ${esc(ymName(lastYm(),{month:'long'}))}</span><span class="big" style="display:block;color:var(--fg);font-size:34px;margin-bottom:8px">${money(ts)}</span><span class="split"><i style="flex:${Math.max(0,tr)}"></i><u style="flex:${Math.max(0,ts-tr)}"></u></span><span style="display:flex;justify-content:space-between;gap:10px"><span>${dotc('var(--c0)')}Regular ${money(tr)}</span><span>${dotc('var(--c2)')}One-off ${money(ts-tr)}</span></span></button>`:'';
 const menu=`<div class="menu">${spend||`<button class="mbtn" data-act="spend">${icon('pie')}<span><b>Spending</b><span>See where all your money goes</span></span></button>`}<button class="mbtn" data-act="payments">${icon('list')}<span><b>Payments</b><span>${store.pays().length?plural(store.pays().length,'recurring payment'):'Regular bills and subscriptions'}</span></span></button><button class="mbtn" data-act="accounts">${icon('card')}<span><b>Accounts</b><span>${store.accts().length?plural(store.accts().length,'account'):'Where the money comes from'}</span></span></button><button class="mbtn" data-act="import">${icon('pdf')}<span><b>Import</b><span>Transactions from your bank</span></span></button><button class="mbtn" data-act="backup">${icon('safe')}<span><b>Back up</b><span>${esc(backupAge())}</span></span></button></div>`;
 if(!store.pays().length)return head+`<div class="card empty"><b>This little piggy is empty</b>Add your rent, power, phone or subscriptions and SNOUT works out what they cost you each week, 2 weeks, month and year. Or import a CSV from your bank and it finds them for you.</div>${menu}${dock('+ Add payment','new')}`;
 return head+`<section class="card sum">${perSeg()}<div class="lbl">Set aside each ${P.each}</div><div class="big">${money(total(L))}</div><div class="real"><span>Going out in the next ${P.next}<br>${plural(cnt,'payment')}</span><b>${money(sum)}</b></div></section>
 ${L.length?`<div class="sec"><h2>Regular payments</h2><span class="hint">each ${P.each}</span></div>${seg('pby',[['acct','Account'],['how','How paid'],['cat','Category']],S.by)}<div class="card list" style="margin-top:12px">${payRows()}</div>
 <div class="sec"><h2>Next up</h2></div><div class="card list">${up.map(({p,t})=>{const d=(t-n)/DAY;return `<button class="row" data-act="edit" data-k="${esc(p.id)}"><span class="day ${d<1?'now':''}"><b>${fmtD(t,{day:'numeric'})}</b><span>${fmtD(t,{month:'short'})}</span></span><span class="t"><b class="n">${esc(p.name)}</b><small>${d===0?'Today':d===1?'Tomorrow':`In ${d} days`} · ${esc(acctName(p))}</small>${p.how?`<small>${HOW[p.how]||''}</small>`:''}</span><span class="v">${money(p.amount)}</span></button>`;}).join('')}</div>`:'<p class="note">All your payments are paused.</p>'}
 ${menu}${dock('+ Add payment','new')}`;
}
function vPayments(){
 const all=store.pays(),chips=[['all','All']],seen=new Set(['all']);
 for(const by of ['acct','how'])all.forEach(p=>{const [k,n]=PBY[by](p);if(!seen.has(k)&&k!=='how:'){seen.add(k);chips.push([k,n]);}});
 const hit=(p,f)=>f==='all'||['acct','how','cat'].some(b=>PBY[b](p)[0]===f);
 if(!all.some(p=>hit(p,S.filter)))S.filter='all';
 if(!seen.has(S.filter))chips.push([S.filter,S.filter==='how:'?'Not set':PBY.cat(all.find(p=>hit(p,S.filter)))[1]]);
 const L=all.filter(p=>hit(p,S.filter));
 const nd=new Map(L.map(p=>[p,nextDate(p)??Infinity]));
 L.sort((a,b)=>(!!a.paused-!!b.paused)||(S.sort==='amt'?yearly(b)-yearly(a):S.sort==='name'?String(a.name).localeCompare(String(b.name)):nd.get(a)-nd.get(b)));
 const P=PER[S.per],on=L.filter(p=>!p.paused);
 if(!all.length)return bar('Payments')+`<div class="empty"><b>No payments yet</b>Add the first one below.</div>${dock('+ Add payment','new')}`;
 return bar('Payments')+perSeg()+`<div class="chips" role="group" aria-label="Account">${chips.map(([k,n])=>`<button class="chip" id="filter-${esc(k)}" data-act="filter" data-k="${esc(k)}" aria-pressed="${k===S.filter}">${esc(n)}</button>`).join('')}</div>
 <div class="card real" style="padding:14px"><span>${plural(on.length,'payment')}, each ${P.each}</span><b>${money(total(on))}</b></div>
 <div class="sec"><h2>Sort by</h2></div>${seg('sort',[['due','Next due'],['amt','Biggest'],['name','Name']],S.sort)}
 ${L.length?`<div class="card list" style="margin-top:12px">${L.map(p=>`<button class="row ${p.paused?'off':''}" data-act="edit" data-k="${esc(p.id)}"><span class="t"><b class="n">${esc(p.name)}</b><small>${dot(acct(p.acct))}${esc(acctName(p))}${HOW[p.how]?' · '+HOW[p.how]:''}</small><small>${p.paused?'Paused':'Next '+(nd.get(p)<Infinity?fmtD(nd.get(p),{weekday:'short',day:'numeric',month:'short'}):'date not set')}</small></span><span class="r"><span class="v">${money(p.amount)}</span><small>${FREQ[p.freq]?.n||''}</small>${FREQ[p.freq]?.y===P.y?'':`<small>${money(per(p))} a ${S.per==='f'?'fortnight':P.each}</small>`}</span></button>`).join('')}</div>`:'<div class="empty">No payments from this account.</div>'}${dock('+ Add payment','new')}`;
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
 <label class="f"><span class="lbl">Category</span><select class="t-in" id="cat" data-f="cat"><option value="">${guessCat(d.name)&&!d.cat?'Automatic':'None'}</option>${catOpts(d.cat)}</select></label>
 ${S.err?`<p class="err" role="alert">${esc(S.err)}</p>`:''}</form>
 ${d.id?`<div class="end">${S.confirm?`<p class="hint">Delete ${esc(d.name)||'this payment'} for good?</p><div class="two"><button class="btn" data-act="noconfirm">Keep</button><button class="btn dng" data-act="delpay">Delete</button></div>`:`<button class="btn" data-act="pause">${d.paused?'Resume payment':'Pause payment'}</button><button class="btn dngo" data-act="confirm">Delete payment</button>`}</div>`:''}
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
const impAcct=k=>k.startsWith('new:')?k.slice(4)+' (new)':acct(k)?.name||'No account chosen';
function vImport(){
 const m=S.imp||(S.imp={stage:'pick'});
 if(m.stage==='csv')return vCsv(m);
 if(m.stage==='pick')return bar('Import')+`${m.err?`<p class="err" role="alert">${esc(m.err)}</p>`:''}<ol class="steps"><li>On your bank's website, download your transactions as a <b>CSV</b>. Get 3 months or more, and do each account and credit card.</li><li>Choose the files here. SNOUT reads them on this device. Nothing is uploaded.</li><li>Check they look right, then sort anything it doesn't recognise.</li></ol>
 <label class="btn pri drop">Choose CSV files<input class="sr" type="file" id="csvs" accept=".csv,.txt,text/csv,text/plain,text/comma-separated-values,application/vnd.ms-excel" multiple></label>`;
 const on=m.items.filter(x=>x.on),A=store.accts(),news=[...new Set(m.items.map(x=>x.acct).filter(k=>k.startsWith('new:')))];
 const opts=v=>`<option value="">Choose an account</option>${[...A.map(a=>[a.id,a.name]),...news.map(k=>[k,k.slice(4)+' (new)'])].map(([k,n])=>`<option value="${esc(k)}" ${k===v?'selected':''}>${esc(n)}</option>`).join('')}`;
 return bar('Regular payments')+`<p class="hint" style="margin-bottom:14px">${m.msg?esc(m.msg)+' ':''}Found ${plural(m.items.length,'payment')} that ${m.items.length===1?'looks':'look'} regular. Untick any you don't want, and tap one to change it.${m.src?' Unticked ones still count in your spending.':''}</p>${S.err?`<p class="err" role="alert">${esc(S.err)}</p>`:''}
 ${m.items.map((x,i)=>`<div class="card imp ${x.on?'':'off'}"><div class="row"><label class="ck"><input type="checkbox" id="imp-on-${i}" data-i="${i}" data-f="on" ${x.on?'checked':''} aria-label="Add ${esc(x.name)}"></label><button class="t lnk" style="color:inherit;text-align:left;font-weight:400" id="imp-open-${i}" data-act="impopen" data-k="${i}" aria-expanded="${m.open===i}"><b class="n">${esc(x.name)}</b><small>${FREQ[x.freq].n} · ${esc(impAcct(x.acct))}${HOW[x.how]?' · '+HOW[x.how]:''}</small>${x.flags.map(f=>`<small class="flag">${esc(f)}</small>`).join('')}</button><span class="v">${isNaN(amountOf(x.amount))?'?':money(amountOf(x.amount))}</span></div>
 ${m.open===i?`<div class="edit"><label class="f"><span class="lbl">Name</span><input class="t-in" id="imp-name" data-i="${i}" data-f="name" maxlength="60" autocomplete="off" value="${esc(x.name)}"></label><label class="f"><span class="lbl">Amount</span><span class="amt">$<input id="imp-amount" data-i="${i}" data-f="amount" inputmode="decimal" autocomplete="off" value="${esc(x.amount)}"></span></label>
 <label class="f"><span class="lbl">How often</span><select class="t-in" id="imp-freq" data-i="${i}" data-f="freq">${Object.entries(FREQ).map(([k,f])=>`<option value="${k}" ${k===x.freq?'selected':''}>${f.n}</option>`).join('')}</select></label>
 <label class="f"><span class="lbl">Last paid or due date</span><input class="t-in" type="date" id="imp-date" data-i="${i}" data-f="date" value="${esc(x.date)}"></label>
 <label class="f"><span class="lbl">Paid from</span><select class="t-in" id="imp-acct" data-i="${i}" data-f="acct">${opts(x.acct)}</select></label><label class="f"><span class="lbl">How it's paid</span><select class="t-in" id="imp-how" data-i="${i}" data-f="how"><option value="">Not set</option>${Object.entries(HOW).map(([k,n])=>`<option value="${k}" ${k===x.how?'selected':''}>${n}</option>`).join('')}</select></label><label class="f"><span class="lbl">Category</span><select class="t-in" id="imp-cat" data-i="${i}" data-f="cat"><option value="">None</option>${catOpts(x.cat)}</select></label></div>`:''}</div>`).join('')}
 ${on.some(x=>!x.acct)?`<label class="f" style="margin-top:18px"><span class="lbl">Account for the rest</span>${A.length||news.length?`<select class="t-in" id="imp-rest" data-rest="1">${opts('')}</select>`:`<input class="t-in" id="imp-restnew" maxlength="40" placeholder="e.g. Bills account" autocomplete="off" value="${esc(m.rest||'')}">`}<span class="hint">${plural(on.filter(x=>!x.acct).length,'payment')} with no account yet.</span></label>`:''}
 <button class="btn" style="margin-top:18px" data-act="impskip">Skip for now</button>
 ${dock(on.length?'Add '+plural(on.length,'payment'):'Nothing ticked','impsave')}`;
}
async function impSave(){
 const m=S.imp,on=m.items.filter(x=>x.on);if(!on.length)return fail('Tick at least one payment to add.');
 const rest=(m.rest||'').trim();
 for(const x of on){const w=!x.name.trim()?'needs a name':!(amountOf(x.amount)>0)?'needs an amount like 85.50':isNaN(parse(x.date))?'needs a date':!x.acct&&!rest?'needs an account':'';if(w){m.open=x.acct||w!=='needs an account'?m.items.indexOf(x):m.open;return fail(`${x.name.trim()||'A payment'} ${w}.`);}}
 S.busy=true;S.err='';render();const made={};let n=0;
 for(const x of on){
  let k=x.acct||'new:'+rest;
  if(k.startsWith('new:')){const nm=k.slice(4);if(!made[k]){const a=sameName(nm)||newAcct(nm);if(!acct(a.id)&&!await store.put(a))break;made[k]=a.id;}k=made[k];}
  if(!await store.put({id:'p'+uid(),kind:'pay',name:x.name.trim(),amount:amountOf(x.amount),freq:x.freq,date:x.date,acct:k,paused:false,how:HOW[x.how]?x.how:isCard(acct(k))?'cc':'',cat:x.cat||'',key:x.key||'',fix:!!x.fix&&amountOf(x.amount)===+x.orig}))break;
  m.items.splice(m.items.indexOf(x),1);n++;
 }
 if(n<on.length){m.open=-1;return fail(`Added ${n} of ${on.length}, then ran out of space. The ones still listed haven't been added.`);}
 const no=m.src?m.items.filter(x=>x.was&&!x.on).map(x=>x.key+(x.fix?'|'+(+x.orig):'')):[];if(no.length)await saveCfg({no:[...new Set([...(cfg().no||[]),...no])]});
 S.busy=false;if(m.src)toSpend();else back();toast(`Added ${plural(n,'payment')}`);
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
 ${has?`<div class="card"><p style="margin:0 0 14px">Saves ${counts(store.items)}, plus your categories, to one file. ${esc(backupAge())}.</p><button class="btn pri" data-act="savebackup">Save backup file</button></div><p class="hint" style="margin-bottom:20px">The file holds your transactions, so keep it somewhere private.</p>`:''}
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
  if(x.kind==='acct'&&str(x.name))out[id]={id,kind:'acct',name:str(x.name,40),color:(+x.color||0)%6,...(typeof x.card==='boolean'&&{card:x.card})};
  else if(x.kind==='pay'&&str(x.name)&&+x.amount>0&&Object.hasOwn(FREQ,x.freq)&&day(x.date))out[id]={id,kind:'pay',name:str(x.name,60),amount:+x.amount,freq:x.freq,date:x.date,acct:str(x.acct),paused:!!x.paused,how:how(x.how),cat:str(x.cat),key:str(x.key),fix:!!x.fix};
  else if(x.kind==='tx'&&Array.isArray(x.tx))out[id]={id,kind:'tx',acct:str(x.acct),ym:str(x.ym,7),tx:x.tx.filter(t=>t&&day(t.d)&&Number.isFinite(t.a)&&str(t.n)&&str(t.i)).map(t=>{const o={i:str(t.i),d:t.d,a:t.a,n:str(t.n),h:how(t.h)};if(str(t.y))o.y=str(t.y);if(str(t.c))o.c=str(t.c);if(how(t.o))o.o=t.o;if(t.r)o.r=1;if(t.one)o.one=1;return o;})};
  else if(x.kind==='cfg'&&id==='cfg')out.cfg={id,kind:'cfg',cats:(Array.isArray(x.cats)?x.cats:[]).filter(c=>str(c?.k)&&str(c.n)).map(c=>({k:str(c.k),n:str(c.n,30)})),rules:(Array.isArray(x.rules)?x.rules:[]).filter(q=>str(q?.k)).map(q=>({k:str(q.k),...(str(q.c)&&{c:str(q.c)}),...(how(q.h)&&{h:q.h})})),no:(Array.isArray(x.no)?x.no:[]).filter(v=>typeof v==='string')};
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
const VIEWS={backup:vBackup,spend:vSpend,txs:vTxs,tx:vTx,sort:vSort,cats:vCats,import:vImport,home:vHome,payments:vPayments,pay:vPay,accounts:vAccounts,acct:vAcct};
function render(){
 const el=document.activeElement,f=el?.id;let pos=null;try{pos=el.selectionStart;}catch(e){}
 if(store.mode==='loading'){$app.innerHTML=`<div class="date"></div>${LOGO}<div class="empty">Sniffing out your payments…</div>`;return;}
 $app.innerHTML=(VIEWS[S.view]||vHome)();
 const n=f&&document.getElementById(f);if(n){n.focus({preventScroll:true});if(pos!=null)try{n.setSelectionRange(pos,pos);}catch(e){}}
 syncBack();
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
 if(!await store.put({id:d.id||'p'+uid(),kind:'pay',name,amount,freq:d.freq,date:d.id&&d.date===d.was&&d.freq===d.wasF?d.anchor:d.date,acct:id,paused:!!d.paused,how:HOW[d.how]?d.how:isCard(acct(id))?'cc':'',cat:d.cat||guessCat(name),key:d.key||'',fix:!!d.fix&&amount===d.fixA}))return fail('Could not save. This device may be out of space.');
 S.busy=false;back();toast('Payment saved');
}
async function saveAcct(){
 const d=S.draft,name=d.name.trim();
 if(!name)return fail('Give the account a name.');
 if(sameName(name,d.id))return fail('You already have an account with that name.');
 S.busy=true;S.err='';render();
 if(!await store.put({id:d.id||'a'+uid(),kind:'acct',name,color:+d.color,card:isCard({...d,name})}))return fail('Could not save. This device may be out of space.');
 S.busy=false;back();toast('Account saved');
}
async function remove(msg){S.busy=true;render();if(!await store.del(S.draft.id))return fail('Could not delete. This device may be out of space.');S.busy=false;back();toast(msg);}

/* ---------- Events ---------- */
const ACT={
 backup(){go('backup');},savebackup:saveBackup,norestore(){S.restore=null;render();},dorestore:doRestore,
 spend(){go('spend');},pby(k){S.by=k;render();},range(k){S.sp.n=+k;render();},by(k){S.sp.by=k;render();},
 mon(k){const n=ymAdd(S.sp.ym||lastYm(),k*S.sp.n);S.sp.ym=n>=lastYm()?'':n;render();},
 list(k){const i=k.indexOf('|'),t=k.slice(0,i),v=k.slice(i+1);S.tf={t,k:v,q:'',max:100,title:t==='all'?'All transactions':t==='off'?'Not counted':t==='reg'?(v==='1'?'Regular':'One-off'):groups(inSpan().filter(x=>x.on),t).find(g=>g.k===v)?.n||'Transactions'};go('txs');},
 more(){S.tf.max+=100;render();},tx(k){const t=book().find(x=>x.i===k);if(t){S.tx={i:t.i,doc:t.doc,d:t.d,a:t.a,n:t.n,key:t.key,acct:t.acct,cat:t.cat,how:t.how,regId:t.reg?.id||'',all:!t.c&&t.a>0};go('tx');}},
 txcat(k){S.tx.cat=k;render();},txhow(k){S.tx.how=k;render();},txall(k){S.tx.all=k==='1';render();},savetx:saveTx,
 sortout(){go('sort');},cats(){go('cats');},ncopen(k){S.nc=k;render();document.getElementById('nc')?.focus();},ncadd(){if(S.view==='cats')S.nc='cats';addCat();},
 async delcat(k){if(S.confirm!==k){S.confirm=k;return render();}S.confirm=false;if(!await saveCfg({cats:cfg().cats.filter(c=>c.k!==k)}))toast('Could not delete. Try again.');render();},
 detect(){const items=detect();if(!items.length)return toast('No new regular payments found');S.imp={stage:'review',items,open:-1,src:'csv'};go('import');},impskip:toSpend,
 csvcard(k){S.imp.card=k==='1';render();},csvsave:csvSave,kind(k){S.draft.card=k==='1';render();},
 asktx(){S.confirm='tx';render();},async deltx(){S.busy=true;for(const d of Object.values(store.items).filter(d=>d.kind==='tx'&&d.acct===S.draft.id))if(!await store.del(d.id))return fail('Could not remove them all. Try again.');S.busy=false;S.confirm=false;render();toast('Transactions removed');},
 oink(){const l=document.getElementById('logo');l.classList.remove('oink');void l.offsetWidth;l.classList.add('oink');toast('Oink!');},
 back,import(){S.imp={stage:'pick'};go('import');},impcancel(){S.imp={stage:'pick'};S.err='';render();scrollTo(0,0);},impopen(k){S.imp.open=S.imp.open===+k?-1:+k;render();},impsave:impSave,
 payments(){S.filter='all';go('payments');},accounts(){go('accounts');},
 per(k){S.per=k;try{localStorage.setItem(PKEY,k);}catch(e){}render();},
 filter(k){S.filter=k;render();},sort(k){S.sort=k;render();},
 byacct(k){S.filter=k;go('payments');},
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
document.addEventListener('input',e=>{const t=e.target,x=S.imp?.items?.[t.dataset?.i];
 if(x){const f=t.dataset.f;x[f]=f==='on'?t.checked:t.value;if(f==='amount'||f==='freq'||f==='date')x.flags=x.flags.filter(g=>!(f==='amount'?/amount/i:f==='freq'?/how often/:/date/).test(g));if(f==='on'||t.tagName==='SELECT')render();return;}
 if(t.dataset?.rest){S.imp.items.forEach(y=>{if(y.on&&!y.acct)y.acct=t.value;});render();return;}
 if(t.dataset?.c&&S.imp?.stage==='csv'){S.imp[t.dataset.c]=t.type==='checkbox'?t.checked:t.value;if(t.type==='checkbox'||t.tagName==='SELECT')render();return;}
 if(t.dataset?.m&&S.imp?.stage==='csv'){S.imp.q[S.imp.i].map[t.dataset.m]=+t.value;S.imp.cols=1;render();return;}
 if(t.dataset?.x&&S.tx){S.tx[t.dataset.x]=t.value;return;}
 if(t.id==='q'){S.tf.q=t.value;render();return;}
 if(t.id==='nc'){S.ncv=t.value;return;}
 if(t.dataset?.sort){const k=t.dataset.sort,v=t.value;if(v==='new'){S.nc=k;render();document.getElementById('nc')?.focus();}else if(v)setRule(k,{c:v}).then(ok=>{render();toast(ok?`Sorted as ${catName(v)}`:'Could not save. Try again.');});return;}
 if(t.id==='imp-restnew'){S.imp.rest=t.value;return;}
 const f=e.target.dataset?.f;if(f&&S.draft){S.draft[f]=e.target.value;if(f==='acct')render();}});
document.addEventListener('change',e=>{if(e.target.id==='csvs'&&e.target.files.length)openCsv([...e.target.files]);else if(e.target.id==='restore'&&e.target.files.length)readBackup(e.target.files[0]);else if(/^imp-(name|amount|date)$/.test(e.target.id))setTimeout(render,150);});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='nc'){e.preventDefault();ACT.ncadd();}});
document.addEventListener('submit',e=>{e.preventDefault();if(!S.busy)S.view==='acct'?saveAcct():savePay();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!['pay','acct','import','tx','sort','cats'].includes(S.view))render();});

/* The phone's back button goes back one screen instead of leaving the app */
let guard=!!history.state?.g,skip=false;
function syncBack(){if(S.view!=='home'&&!guard){history.pushState({g:1},'');guard=true;}else if(S.view==='home'&&guard){guard=false;skip=true;history.back();}}
addEventListener('popstate',()=>{if(skip){skip=false;return;}guard=false;if(S.busy)return syncBack();if(S.view!=='home')back();});
/* Saved in another tab: pick it up here */
addEventListener('storage',e=>{if(e.key===KEY){store.load();if(!['pay','acct','import','tx','sort','cats','backup'].includes(S.view))render();}});
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
store.init();
