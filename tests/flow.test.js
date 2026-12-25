// 牌局流程驗算：node tests/flow.test.js（N=幾局，預設 1200）
// 1. 固定例子：能胡的下家改按吃，要先問別人碰不碰；北部封頂時的眼牌標示。
// 2. 隨機亂按整將：每一步用另外寫的規則核對（能不能胡、吃碰槓該不該給、過水、優先順序、牌數、分數、統計、連莊、存檔讀回）。
const fs=require('fs'),path=require('path');const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');eval('{'+html.match(/<script>\n\{([\s\S]*)<\/script>/)[1]);
const M=globalThis.__MJ;M.setMode('host');const R=n=>Math.floor(Math.random()*n),pick=a=>a[R(a.length)],ok=(c,m)=>console.log(c?'PASS':'FAIL',m);
const seats=()=>[0,1,2,3].map(i=>({type:'human',nick:'P'+i,key:'k'+i}));
const junk=[0,3,6,9,12,15,18,21,24,27,28,29,30,31,32,33];
function mk(c){M.newMatch({base:100,per:20,rounds:4,cap:0,south:1,lilgu:false,eye:true,forceWin:false,...c},seats());const G=M.G;G.S.dealer=0;G.S.hands=1;G.players.forEach(p=>{p.hand=junk.slice();p.draws=3;p.river=[33]});G.noClaim=false;G.wall=new Array(60).fill(33);G.ctx={};G.cur=0;return G;}
function chiCase(two){const G=mk();G.players[0].hand=junk.slice(0,15).concat([4,33]);G.players[1].hand=[3,5,9,10,11,12,13,14,18,19,20,21,22,23,26,26];if(two)G.players[2].hand=[4,4,9,12,15,18,21,24,27,28,29,30,31,32,33,1];
 G.wait={id:++G.wid,kind:'turn',seats:[0],opts:[],allow:true,ans:{0:{type:'discard',k:4}}};M.resolveWait();const w=M.G.wait;w.ans[1]={type:'chi',s0:3};M.resolveWait();return M.G;}
{let G=chiCase(true);ok(G.wait.kind==='claim'&&G.wait.seats.join()==='2'&&!G.players[1].melds.length,'能胡的下家按吃：先問對家要不要碰');
 const s=JSON.stringify(M.pack());M.G=Object.assign(M.unpack(JSON.parse(s)));G=M.G;G.wait.ans[2]={type:'pong'};M.resolveWait();ok(M.G.players[2].melds.length===1&&!M.G.players[1].melds.length,'對家碰：吃作廢（存檔讀回後也一樣）');
 G=chiCase(true);G.wait.ans[2]={type:'pass'};M.resolveWait();ok(M.G.players[1].melds.length===1&&M.G.players[1].melds[0].type==='chi'&&M.G.cur===1,'對家不碰：下家照樣吃到');
 G=chiCase(false);ok(G.players[1].melds.length===1,'沒有人能碰：直接吃');}
{const f=(south,big)=>{const G=mk({south,cap:4});G.S.dealer=0;G.players[1].ting='eye';G.players[2].melds=[31,3,12,20].slice(0,big?4:1).map(k=>({type:'pong',tiles:[k,k,k],from:0}));G.players[2].hand=big?[5,5,7,7]:[0,1,2,9,10,11,18,19,20,13,14,24,24];M.settle(2,1,big?5:12,{});return G.result.pays.find(x=>x.q===1);};
 const a=f(0,1),b=f(0,0);ok(a.tai===4&&a.capped,'北部封頂後沒加眼牌：畫面會標封頂');ok(b.tai===2&&!b.capped,'北部沒到封頂：眼牌照加');}
function sets(c,need){const i=c.findIndex(x=>x>0);if(i<0)return need===0;if(!need)return false;
 if(c[i]>=3){c[i]-=3;const r=sets(c,need-1);c[i]+=3;if(r)return true}
 if(i<27&&i%9<7&&c[i+1]&&c[i+2]){c[i]--;c[i+1]--;c[i+2]--;const r=sets(c,need-1);c[i]++;c[i+1]++;c[i+2]++;if(r)return true}return false}
function win(h,m,lg){if(h.some(x=>x>=34)||h.length!==17-3*m)return false;const c=Array(34).fill(0);h.forEach(x=>c[x]++);if(lg&&!m){const v=c.filter(x=>x);if(v.every(x=>x>1)&&v.filter(x=>x===3).length===1)return true}
 for(let i=0;i<34;i++)if(c[i]>=2){c[i]-=2;const r=sets(c,5-m);c[i]+=2;if(r)return true}return false}
{const W=[0,1,2,3,4,5,9,10,11,18,19,20,22,23,26,26],go=(ctx)=>{const G=mk();G.players[0].hand=[...W,24];G.lastDraw[0]=24;G.ctx=ctx||{};const opts=M.turnOptions(0,true);G.wait={id:++G.wid,kind:'turn',seats:[0],opts,allow:true,ans:{0:{type:'discard',k:24}}};M.resolveWait();return[G,opts.some(o=>o.type==='tsumo')];};
 let [G,ts]=go();ok(ts&&!(M.claimOpts(0,24,1)||{}).win&&!(M.claimOpts(0,21,2)||{}).win,'能自摸卻打掉：自己再摸牌前，別人打的都不能胡');
 G.wait=null;G.phase='draw';G.cur=0;G.ctx={};G.wall=new Array(60).fill(33);M.stepPhase();G.players[0].hand.splice(G.players[0].hand.indexOf(33),1);ok((M.claimOpts(0,24,1)||{}).win===true,'再摸一張之後：可以胡');
 [G,ts]=go({back:true,noTsumo:true});ok(!ts&&(M.claimOpts(0,24,1)||{}).win===true,'明槓補牌本來就不能自摸：不算放過');}
const err={},cov={};let hands=0;const bad=(k,o)=>{if(!err[k])console.log('  ',k,JSON.stringify(o===undefined?null:o).slice(0,500));err[k]=(err[k]||0)+1},C=k=>cov[k]=(cov[k]||0)+1;
const nz=x=>JSON.stringify(x??null,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).filter(e=>e[1]!==undefined&&!(e[0]==='from'&&e[1]===-1)).sort()):v);
const N=+process.env.N||1200;
while(hands<N){const south=R(2),cfg={base:pick([50,100]),per:pick([10,20]),rounds:pick([1,2,4]),cap:pick([0,4,8]),south,lilgu:!south&&R(2)===1,eye:R(4)>0,forceWin:R(4)===0,manual:false};
 M.newMatch(cfg,seats());const mix=pick([0,.9,.97,1,1]),claimP=Math.random()*.9,winP=pick([.2,.7,1]);
 const h0=hands;let steps=0,pw,pc,st=[0,1,2,3].map(()=>[0,0,0]),score=[0,0,0,0],dealer=M.G.S.dealer,lian=0,moves=0,turn=null;
 while(M.G.phase!=='over'&&steps<400&&hands-h0<60){const mark=M.G.wall.length+'|'+M.G.S.hands;   // 亂打容易一直流局連莊，打滿 60 局就換下一將
let G=M.G;
  if(R(40)===0){const u=M.unpack(JSON.parse(JSON.stringify(M.pack())));for(const k of['wall','players','wait','ctx','phase','cur','S','noClaim','peiHua','drawn','lastDraw','forbid','allow'])if(nz(u[k])!==nz(G[k]))bad('存檔讀回不同 '+k,k);M.G=u;G=u;}
  if(G.players[0].hand.length&&G.phase!=='result'){const c=Array(42).fill(0);G.wall.forEach(x=>c[x]++);G.players.forEach(p=>{[...p.hand,...p.flowers,...p.river].forEach(x=>c[x]++);p.melds.forEach(m=>m.tiles.forEach(x=>c[x]++))});if(c.some((x,i)=>x!==(i<34?4:south?0:1)))bad('每種牌的張數',G.phase)}
  if(!G.wait){if(G.phase==='draw'){pw[G.cur]=false;pc[G.cur]=[]}if(G.phase==='deal'){pw=[0,0,0,0].map(()=>false);pc=[[],[],[],[]]}M.stepPhase();}
  else{const w=G.wait;
   if(w.kind==='turn'){turn=null;const s=w.seats[0],p=G.players[s],real=win(p.hand,p.melds.length,cfg.lilgu),ts=w.opts.some(o=>o.type==='tsumo');if(ts!==(real&&!!w.allow&&!(G.ctx&&G.ctx.noTsumo)))bad('自摸判斷',G.ctx);if(p.hand.length!==17-3*p.melds.length)bad('出牌時張數');
     for(const o of w.opts)if(o.type!=='tsumo'&&(p.ting||!w.allow||G.wall.length<=16))bad('槓不該給',o)}
   if(w.kind==='claim')for(const s of w.seats){const o=w.opts[s],p=G.players[s],down=s===(w.from+1)%4,n=p.hand.filter(x=>x===w.k).length,blk=!!p.ting||G.wall.length<=20||pc[s].includes(w.k);
     if(!!o.win!==(win([...p.hand,w.k],p.melds.length,cfg.lilgu)&&!pw[s])&&!w.held&&!w._l)bad('胡別人判斷',o);if(!!o.pong!==(!blk&&n>=2))bad('碰判斷',o);if(!!o.gang!==(!blk&&n>=3&&!down))bad('明槓判斷',o);if(o.chis&&(!down||blk))bad('吃判斷',o)}
   for(const s of w.seats){if(w.ans[s])continue;const p=G.players[s];let a;if(mix&&Math.random()<mix)a=M.aiAnswer(w,s);
     else if(w.kind==='turn'){if(w.opts.some(o=>o.type==='tsumo')&&(cfg.forceWin||p.ting==='eye'))bad('強制胡沒自動');const o=w.opts.length&&R(4)?pick(w.opts):null;if(o)a={...o};else{const f=(w.forbid||[]).filter(x=>p.hand.includes(x));let ch=p.ting?[G.lastDraw[s]]:p.hand.filter(x=>!f.includes(x));if(!ch.length)ch=p.hand;const to=[...new Set(ch)].filter(x=>M.tingOption(s,x)),k=pick(to.length?to:ch);a={type:'discard',k};const t=M.tingOption(s,k);if(t&&R(2))a.ting=t}}
     else if(w.kind==='claim'){const o=w.opts[s],L=[];if(o.win&&(cfg.forceWin||p.ting==='eye'))bad('強制胡沒自動(放槍)');if(o.pong)L.push({type:'pong'});if(o.gang)L.push({type:'gang'});(o.chis||[]).forEach(x=>L.push({type:'chi',s0:x}));a=o.win&&Math.random()<winP?{type:'win'}:L.length&&Math.random()<claimP?pick(L):{type:'pass'}}
     else a=w.kind==='rob'?(R(2)?{type:'win'}:{type:'pass'}):w.kind==='ting0'?{type:pick(['ting','pass'])}:{type:'ready'};
     if(!M.validAns(w,s,a))bad('合法動作被拒 '+w.kind,a);w.ans[s]=a}
   const pre={kind:w.kind,from:w.from,k:w.k,seats:w.seats,ans:w.ans,opts:w.opts},pl0=G.players.map(p=>p.melds.length);
   if(w.kind==='claim'){turn=turn||{asked:new Set(),can:[1,2,3].map(i=>(w.from+i)%4).filter(q=>{const o=M.claimOpts(q,w.k,w.from);return o&&(o.pong||o.gang)})};w.seats.forEach(q=>turn.asked.add(q))}
   M.resolveWait();
   if(pre.kind==='turn'&&pre.ans[pre.seats[0]].type==='discard'&&pre.opts.some(o=>o.type==='tsumo')){pw[pre.seats[0]]=true;C('放過自摸')}
   if(pre.kind==='claim'||pre.kind==='rob'){const ord=[1,2,3].map(i=>(pre.from+i)%4),wn=ord.find(q=>pre.ans[q]&&pre.ans[q].type==='win');
     if(wn!==undefined){const r=M.G.result;if(!r||r.w!==wn||r.payer!==pre.from)bad('胡的人或放槍的人',wn);if(pre.kind==='rob'){C('搶槓');if(!r.res.items.some(x=>x[0]==='搶槓'))bad('搶槓沒台')}}
     else{for(const q of pre.seats){if(pre.opts[q].win)pw[q]=true;if(pre.ans[q].type==='pass'&&pre.kind==='claim'&&(pre.opts[q].pong||pre.opts[q].chis||pre.opts[q].gang))pc[q].push(pre.k)}
       if(pre.kind==='claim'){const g=M.G.players.findIndex((p,i)=>p.melds.length>pl0[i]);if(g>=0){const t=M.G.players[g].melds.at(-1).type;C(t);if(t==='chi'){if(turn.can.some(q=>q!==g&&!turn.asked.has(q)))bad('吃搶在碰前面',g)}turn=null}else if(M.G.wait&&M.G.wait.kind==='claim')M.G.wait._l=1;else turn=null}}}
   else turn=null;
  }
  G=M.G;if(G.phase==='result'&&G.result&&!G.result._c){const r=G.result;r._c=1;hands++;if(G.S.dealer!==dealer||G.S.lian!==lian||G.S.moves!==moves)bad('莊家、連莊、圈數');
   if(r.draw){C('流局');lian++}else{const p=G.players[r.w];C(r.special?'花胡':r.payer===null?'自摸':'胡');if(!r.special&&!win(p.hand,p.melds.length,cfg.lilgu))bad('假胡');if(r.res.items.reduce((a,b)=>a+b[1],0)!==r.res.total)bad('明細加總');
    const e=[0,0,0,0];for(let q=0;q<4;q++)if(q!==r.w){const pay=r.payer===null||q===r.payer,dl=r.w===dealer||q===dealer?1+2*lian:0,ey=!r.special&&G.players[q].ting==='eye'?1:0;let a=ey*cfg.per;if(pay){let t=south?(cfg.cap?Math.min(cfg.cap,r.res.total):r.res.total)+dl+ey:r.res.total+dl+ey;if(!south&&cfg.cap)t=Math.min(t,cfg.cap);a=cfg.base+t*cfg.per}e[q]-=a;e[r.w]+=a}
    e.forEach((v,q)=>score[q]+=v);if(G.S.scores.some((v,q)=>v!==score[q])||G.S.hist.at(-1).x.some((v,q)=>v!==e[q]))bad('分數');if(r.payer===null)st[r.w][0]++;else{st[r.w][1]++;if(!r.special)st[r.payer][2]++}if(JSON.stringify(st)!==JSON.stringify(G.S.st))bad('自摸／胡／放槍次數');
    if(r.w===dealer)lian++;else{dealer=(dealer+1)%4;lian=0;moves++}}}
  steps=M.G.wall.length+'|'+M.G.S.hands===mark?steps+1:0;}
 if(M.G.phase!=='over'){if(steps>=400)bad('卡住',M.G.phase)}else if(M.G.S.moves!==cfg.rounds*4)bad('一將的圈數')}
ok(!Object.keys(err).length,`隨機 ${hands} 局，每一步都符合規則 ${JSON.stringify(err)}`);console.log('  出現次數',JSON.stringify(cov));process.exit(Object.keys(err).length?1:0);
