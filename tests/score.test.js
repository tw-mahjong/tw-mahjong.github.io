// 算台驗算：node tests/score.test.js
// 另外寫一套獨立的算台程式（照使用者定案的規則，不共用遊戲的程式），隨機產生胡牌，跟遊戲逐把比對台數和分數。南部、北部各用自己的規則。
// 南部：無花、見字有台（東南西北中發白每組 1 台，不看圈風、門風）。北部：圈風、門風、三元台、花牌。
// 規則改了要先跟使用者確認，再同時改遊戲和這裡。
const fs=require('fs'),path=require('path');const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
eval('{'+html.match(/<script>\n\{([\s\S]*)<\/script>/)[1]);
const M=globalThis.__MJ;M.setMode('host');
const R=n=>Math.floor(Math.random()*n),pick=a=>a[R(a.length)];
const isH=t=>t>=27;
// ---- 獨立算台（照規則文件重寫，不共用遊戲程式） ----
function splits(tiles,need){ // 回傳所有 [pair, sets]
  const out=[];const cnt={};tiles.forEach(t=>cnt[t]=(cnt[t]||0)+1);
  const go=(c,sets,pair)=>{const ks=Object.keys(c).map(Number).filter(k=>c[k]>0);if(!ks.length){if(sets.length===need&&pair!==null)out.push([pair,sets]);return;}
    const k=Math.min(...ks);
    if(pair===null&&c[k]>=2)go({...c,[k]:c[k]-2},sets,k);
    if(c[k]>=3)go({...c,[k]:c[k]-3},[...sets,['T',k]],pair);
    if(k<27&&k%9<=6&&c[k+1]>0&&c[k+2]>0)go({...c,[k]:c[k]-1,[k+1]:c[k+1]-1,[k+2]:c[k+2]-1},[...sets,['S',k]],pair);};
  go(cnt,[],null);return out;}
const lig=t=>{const c={};t.forEach(x=>c[x]=(c[x]||0)+1);const v=Object.values(c);return t.length===17&&v.filter(x=>x===3).length===1&&v.every(x=>x>=2);};
function oracle(o){ // o:{hand(含胡牌),melds,flowers,ting,tsumo,win,wallEnd,ling,qg,south,lg,rw,sw}
  const need=5-o.melds.length,cl=o.melds.every(m=>m.type==='agang');const wins=h=>splits(h,need).length>0||(!o.south&&o.lg&&o.melds.length===0&&lig(h));
  const h16=o.hand.slice();h16.splice(h16.indexOf(o.win),1);
  const inHand=k=>h16.filter(x=>x===k).length;
  const waits=[...Array(34).keys()].filter(k=>inHand(k)<4&&wins([...h16,k])).length;
  const base={};const add=(m,n,t)=>{m[n]=t;};
  if(!o.south)for(const g of[0,1]){const f=o.flowers.filter(x=>Math.floor((x-34)/4)===g);if(f.length===4)add(base,'花槓'+g,2);else if(f.includes(34+4*g+o.sw))add(base,'花牌'+g,1);}
  if(o.ting==='migi'){add(base,'咪幾',8);if(o.tsumo)add(base,'自摸',1);}
  else if(cl&&o.tsumo)add(base,'門清自摸',3);else{if(cl)add(base,'門清',1);if(o.tsumo)add(base,'自摸',1);}
  if(o.wallEnd){if(o.tsumo)add(base,'海底撈月',1);else if(!o.qg)add(base,'海底撈魚',1);}
  if(o.tsumo&&o.ling)add(base,'槓上開花',1);if(o.qg)add(base,'搶槓',1);
  const all=o.hand.concat(...o.melds.map(m=>m.tiles));const su=new Set(all.filter(t=>!isH(t)).map(t=>Math.floor(t/9)));
  if(!su.size)add(base,'字一色',8);else if(su.size===1)add(base,all.some(isH)?'混一色':'清一色',all.some(isH)?4:8);
  const tot=m=>Object.values(m).reduce((a,b)=>a+b,0);let best=null;const cons=m=>{if(!best||tot(m)>tot(best))best=m;};
  for(const[pair,sets]of splits(o.hand,need)){const m={...base};
    const trips=sets.filter(s=>s[0]==='T').map(s=>s[1]),runs=sets.filter(s=>s[0]==='S').map(s=>s[1]);
    const mt=o.melds.filter(x=>x.type!=='chi'),mr=o.melds.filter(x=>x.type==='chi');
    const allT=trips.concat(mt.map(x=>x.tiles[0]));
    let dark=trips.length+mt.filter(x=>x.type==='agang').length;
    if(!o.tsumo&&trips.includes(o.win)&&pair!==o.win&&!runs.some(r=>o.win>=r&&o.win<=r+2))dark--;
    if(allT.length===5)m['碰碰胡']=4;
    if(runs.length+mr.length===5&&!o.flowers.length&&!isH(pair)&&!o.tsumo&&waits>=2)m['平胡']=2;
    const dr=allT.filter(t=>t>=31),wi=allT.filter(t=>t>=27&&t<=30);
    if(dr.length===3)m['大三元']=8;else if(dr.length===2&&pair>=31)m['小三元']=4;else dr.forEach(t=>m[(o.south?'見字':'三元台')+t]=1);
    if(wi.length===4)m['大四喜']=16;else if(wi.length===3&&pair>=27&&pair<=30)m['小四喜']=8;else if(o.south)wi.forEach(t=>m['見字'+t]=1);else{if(wi.includes(27+o.rw))m['圈風台']=1;if(wi.includes(27+o.sw))m['門風台']=1;}
    if(dark===5)m['五暗坎']=8;else if(dark===4)m['四暗坎']=5;else if(dark===3)m['三暗坎']=2;
    if(o.melds.length===5&&o.melds.every(x=>x.type!=='agang')&&!o.tsumo)m['全求']=2;else if(waits===1)m['獨聽']=1;
    cons(m);}
  if(!o.south&&o.lg&&!o.melds.length&&lig(o.hand)){const m={...base};if(m['門清自摸']){delete m['門清自摸'];m['自摸']=1;}delete m['門清'];m['嚦咕嚦咕']=8;cons(m);}
  return best;}
// ---- 隨機產生胡牌 ----
function gen(){
  for(;;){const c=new Array(34).fill(0),sets=[];const mode=R(8);const suit=R(3);const pool=mode===0?[27,28,29,30,31,32,33]:mode===1?[...Array(9).keys()].map(x=>x+suit*9):mode===2?[...Array(9).keys()].map(x=>x+suit*9).concat([27,28,29,30,31,32,33]):mode===3?[27,28,29,30,31,32,33,R(27),R(27)]:[...Array(34).keys()];
    const pt=mode<=3?.9:mode===4?1:mode===5?.05:.5;let ok=true;
    if(mode===7&&R(3)===0){const s=[];const ks=[...Array(34).keys()].sort(()=>Math.random()-.5).slice(0,8);ks.forEach((k,i)=>{s.push(k,k);if(!i)s.push(k);});return{hand:s,melds:[]};}
    for(let i=0;i<5&&ok;i++){let g=0;for(;;){if(++g>60){ok=false;break;}const k=pick(pool);if(Math.random()<pt||mode===0){if(c[k]<=1){c[k]+=3;sets.push(['T',k]);break;}}else if(k<27&&k%9<7&&c[k]<4&&c[k+1]<4&&c[k+2]<4){c[k]++;c[k+1]++;c[k+2]++;sets.push(['S',k]);break;}}}
    if(!ok)continue;let p,g=0;do{p=pick(pool);}while(c[p]>2&&++g<60);if(c[p]>2)continue;
    const nm=pick([0,0,1,2,3,4,5]);sets.sort(()=>Math.random()-.5);const melds=[],hand=[p,p];
    sets.forEach(([t,k],i)=>{if(i<nm){if(t==='S')melds.push({type:'chi',tiles:[k,k+1,k+2],from:0});else{const four=c[k]===3&&Math.random()<.4;if(four)c[k]++;const ty=four?pick(['mgang','agang','agang']):'pong';melds.push({type:ty,tiles:four?[k,k,k,k]:[k,k,k],from:0});}}else hand.push(...(t==='S'?[k,k+1,k+2]:[k,k,k]));});
    return{hand,melds};}}
const N=+process.env.N||40000;let bad=0,seen={},wx=0,miss=0,dbl=0,southN=0;const norm=n=>n.replace(/ .*/,'');
const cfgs=[];for(const south of[0,1])for(const cap of[0,4,8])for(const lilgu of[true,false])cfgs.push({base:pick([50,100,300]),per:pick([10,20,100]),rounds:4,cap,south,lilgu,eye:true});
const pays={bad:0};
for(let n=0;n<N;n++){const cfg=pick(cfgs),{hand,melds}=gen();M.newMatch(cfg,[0,1,2,3].map(i=>({type:'human',nick:'P'+i,key:'k'+i})));const G=M.G;if(M.canWin(hand,melds.length)!==(splits(hand,5-melds.length).length>0||(!cfg.south&&cfg.lilgu&&!melds.length&&lig(hand)))){bad++;console.log('能不能胡不同',hand,melds);}if(!M.canWin(hand,melds.length)){n--;continue;}
  G.S.dealer=R(4);G.S.moves=R(16);G.S.lian=pick([0,0,0,1,2,5]);const w=R(4);const rw=Math.floor(G.S.moves/4)%4,sw=(w-G.S.dealer+4)%4;
  G.players.forEach(p=>{p.hand=[];p.melds=[];p.flowers=[];p.river=[1,2];p.ting=null;p.draws=3;});G.noClaim=false;
  const cl=melds.length===0,tsumo=Math.random()<.5,win=pick(hand),end=Math.random()<.15,ling=tsumo&&Math.random()<.2,qg=!tsumo&&Math.random()<.1;
  const flowers=cfg.south?[]:[34,35,36,37,38,39,40,41].filter(()=>Math.random()<.3).slice(0,6);
  const ting=cl&&Math.random()<.2?'migi':Math.random()<.1?'eye':null;G.wall=new Array(end?16:50).fill(0);
  const p=G.players[w];p.melds=JSON.parse(JSON.stringify(melds));p.flowers=flowers;p.ting=ting;const h=hand.slice().sort((a,b)=>a-b);
  const o={hand:h,melds,flowers,ting,tsumo,win,wallEnd:end,ling,qg,south:cfg.south,lg:cfg.lilgu,rw,sw};
  let payer=null;p.hand=h.slice();if(!tsumo){payer=(w+1+R(3))%4;p.hand.splice(p.hand.indexOf(win),1);}
  const eyes=[0,1,2,3].filter(q=>q!==w&&Math.random()<.15);eyes.forEach(q=>G.players[q].ting='eye');
  M.settle(w,payer,win,{lingshang:ling,qianggang:qg});const r=G.result,exp=oracle(o);
  const et=Object.values(exp).reduce((a,b)=>a+b,0);
  r.res.items.forEach(([a])=>seen[(cfg.south?'南':'北')+norm(a)]=(seen[(cfg.south?'南':'北')+norm(a)]||0)+1);
  if(r.res.total!==et||r.res.items.reduce((a,b)=>a+b[1],0)!==et){if(bad++<5)console.log('台數不同',JSON.stringify({o,game:r.res,exp}));}
  // 付錢
  const S=G.S.scores;let ex=[0,0,0,0];const di=q=>(w===G.S.dealer||q===G.S.dealer)?1+2*G.S.lian:0;
  for(const q of(payer===null?[0,1,2,3].filter(x=>x!==w):[payer])){let t;if(cfg.south){t=(cfg.cap?Math.min(cfg.cap,et):et)+di(q);}else{t=et+di(q);if(cfg.cap)t=Math.min(cfg.cap,t);}
    if(eyes.includes(q)&&(cfg.south||!(cfg.cap&&t>=cfg.cap)))t++;const a=cfg.base+t*cfg.per;ex[q]-=a;ex[w]+=a;}
  for(const q of eyes)if(payer!==null&&q!==payer){ex[q]-=cfg.per;ex[w]+=cfg.per;}
  if(S.some((v,i)=>v!==ex[i])||S.reduce((a,b)=>a+b,0)!==0){if(pays.bad++<4)console.log('分數不同',JSON.stringify({S,ex,cfg,pays:r.pays,et,lian:G.S.lian,dealer:G.S.dealer,w,payer,eyes}));}
  if(cfg.south){southN++;const T=h.filter((t,i)=>t>=27&&t<=30&&h.filter(x=>x===t).length===3).concat(melds.filter(m=>m.tiles[0]>=27&&m.tiles[0]<=30).map(m=>m.tiles[0]));const u=[...new Set(T)];if(u.some(t=>t!==27+rw&&t!==27+sw)&&!exp['大四喜']&&!exp['小四喜'])miss++;}
}
const ok=(c,m)=>console.log(c?'PASS':'FAIL',m);
ok(bad===0,`${N} 把隨機胡牌：能不能胡、台數都和獨立驗算相同（不同 ${bad}）`);ok(pays.bad===0,`${N} 把隨機胡牌：四家分數都對（不同 ${pays.bad}）`);
ok(!Object.keys(seen).some(k=>/^南(圈風|門風|三元台|花|嚦咕|八仙|七搶)/.test(k)),'南部不會出現圈風台、門風台、花牌、嚦咕嚦咕');ok(!Object.keys(seen).some(k=>/^北見字/.test(k)),'北部不會出現見字');
// 固定例子：東風圈（莊家＝0 號），碰 k，看有沒有台
const one=(south,k,w)=>{M.newMatch({base:100,per:20,rounds:4,cap:0,south,lilgu:!south,eye:true},[0,1,2,3].map(i=>({type:'human',nick:'P'+i,key:'k'+i})));const G=M.G;G.S.dealer=0;G.S.moves=0;G.S.lian=0;G.players.forEach(p=>{p.flowers=[];p.ting=null;p.river=[1];p.draws=3;});G.noClaim=false;G.wall=new Array(50).fill(0);
 const p=G.players[w];p.melds=[{type:'pong',tiles:[k,k,k],from:1},{type:'chi',tiles:[0,1,2],from:1}];p.hand=[3,4,5,9,10,11,13,14,20,20];M.settle(w,(w+1)%4,12,{});return G.result.res.total;};
ok([27,28,29,30,31,32,33].every(k=>one(1,k,2)===1),'南部西家：東南西北中發白各碰一組都是 1 台');ok(one(1,27,0)===1,'南部東風圈莊家碰東＝1 台（不疊加）');
ok(one(0,27,0)===2&&one(0,28,2)===0&&one(0,29,2)===1&&one(0,31,2)===1,'北部照舊：圈風門風同一張 2 台、不對位的風 0 台');
// ---- 使用者 2026-12-25 定案：南部眼牌不受封頂限制、七搶一不管先後、結算算例 ----
const mk=(c={})=>{M.newMatch({base:100,per:20,rounds:4,cap:0,south:0,lilgu:true,eye:true,forceWin:false,...c},[0,1,2,3].map(i=>({type:'human',nick:'P'+i,key:'k'+i})));const G=M.G;G.S.dealer=0;G.S.moves=0;G.S.lian=0;G.S.hands=1;G.players.forEach(p=>{p.hand=[0,2,4,6,8,9,11,13,15,17,18,20,22,24,26,27];p.melds=[];p.flowers=[];p.river=[1];p.ting=null;p.draws=3;});G.noClaim=false;G.wall=new Array(60).fill(33);G.ctx={};G.allow=true;return G;};
const pong=(...ks)=>ks.map(k=>({type:'pong',tiles:[k,k,k],from:0})),amt=(G,q)=>(G.result.pays.find(x=>x.q===q)||{}).amt,sum0=G=>G.S.scores.reduce((a,b)=>a+b,0)===0;
{const G=mk({south:1,cap:4,lilgu:false});G.S.lian=2;G.players[0].melds=pong(28,3,12,20);G.players[0].hand=[5,5,5,7,7];M.settle(0,null,5,{});ok([1,2,3].every(q=>amt(G,q)===280)&&sum0(G),'算例：南部封 4、莊家連 2 拉 2 自摸，三家各付 280');}
{const G=mk({cap:8});G.players[3].ting='eye';G.players[2].melds=pong(29,3,12,20);G.players[2].hand=[5,5,7,7];M.settle(2,1,5,{});ok(amt(G,1)===200&&amt(G,3)===20&&sum0(G),'算例：北部封 8，放槍付 200、沒放槍的眼牌付 20');}
// 牌型 big：碰碰胡等超過 4 台；small：見字 1 台。放槍的是 1 號
const eyeCase=(south,cap,big,dealer,lian,eyes)=>{const G=mk({south,cap,lilgu:false});G.S.dealer=dealer;G.S.lian=lian;eyes.forEach(q=>G.players[q].ting='eye');G.players[2].melds=big?pong(31,3,12,20):[{type:'chi',tiles:[0,1,2],from:1},{type:'chi',tiles:[3,4,5],from:1},...pong(31)];G.players[2].hand=big?[5,5,7,7]:[9,10,11,13,14,20,20];M.settle(2,1,big?5:12,{});if(!sum0(G))ok(false,'分數總和不是 0');return G;};
ok(amt(eyeCase(1,4,1,0,0,[1]),1)===200,'南部封 4：牌型已滿，放槍的人報眼牌＝5 台 200');ok(amt(eyeCase(1,4,0,1,1,[1]),1)===200,'南部封 4：牌型 1＋莊家連 1 拉 1 共 3＋眼牌 1＝5 台 200');
{const G=eyeCase(1,4,1,0,0,[3]);ok(amt(G,1)===180&&amt(G,3)===20,'南部封 4：沒放槍的人報眼牌付 20，放槍的付 180');}{const G=eyeCase(1,8,1,1,2,[1,3]);ok(amt(G,1)===100+20*(5+1+4+1)&&amt(G,3)===20,'南部封 8：放槍的莊家連 2 拉 2、兩個人都報眼牌');}
ok(amt(eyeCase(0,4,1,0,0,[1]),1)===180&&amt(eyeCase(0,4,0,1,1,[1]),1)===180,'北部封 4：眼牌照舊算在封頂裡');
const fl=(mine,other,draw,who)=>{const G=mk();G.players[2].flowers=mine;G.players[1].flowers=other;G.players[3].ting='eye';G.cur=who;G.phase='draw';G.wall=[draw].concat(new Array(50).fill(33));M.stepPhase();const r=G.result;return r?{n:r.res.items.map(x=>x[0]).join(),w:r.w,p:r.pays.map(x=>x.q).join(),t:r.res.total,z:sum0(G)}:null;};
{const a=fl([34,35,36,37,38,39,40],[],41,1),b=fl([34,35,36,37,38,39],[41],40,2);ok(a&&a.n==='七搶一'&&a.w===2&&a.p==='1'&&a.t===8&&a.z,'七搶一：先有 7 張，別人才摸到另外 1 張');ok(b&&b.n==='七搶一'&&b.w===2&&b.p==='1'&&b.t===8&&b.z,'七搶一：別人先有 1 張，自己後來湊到 7 張，由有那 1 張的人付（不加配牌花胡、眼牌不用多付）');}
ok(fl([34,35,36,37,38],[41],40,2)===null,'只有 6 張花：不能胡');{const G=mk();G.players[2].flowers=[34,35,36,37,38,39];G.cur=2;G.phase='draw';G.wall=[40].concat(new Array(50).fill(33));M.stepPhase();ok(!G.result,'有 7 張、另外 1 張還沒人摸到：先不能胡');}
{const a=fl([34,35,36,37,38,39,40],[],41,2);ok(a&&a.n==='八仙過海'&&a.p==='0,1,3','八仙過海：三家都付');}
{const G=mk();G.S.dealer=0;G.phase='flower';G.fi=0;G.players[2].hand.splice(0,7,34,35,36,37,38,39,40);G.players[1].hand.splice(0,1,41);G.wall=new Array(80).fill(33);let n=0;while(!G.result&&n++<60){const w=G.wait;if(w){for(const s of w.seats)if(!w.ans[s])w.ans[s]=w.kind==='turn'?{type:'discard',k:G.players[s].hand[0]}:{type:'pass'};M.resolveWait();}else M.stepPhase();}
 ok(G.result&&G.result.w===2&&G.result.payer===1&&G.result.res.total===12,'配牌補完花就是 7 張對 1 張：七搶一 8＋配牌花胡 4');}
