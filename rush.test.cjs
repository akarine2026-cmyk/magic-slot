// Runs the actual game's script with a minimal DOM. No dependency installation.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(__dirname+'/index.html','utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
function game(saved){
 const elements=new Map(),timers=[];let stored=saved;
 const element=()=>({hidden:false,disabled:false,dataset:{},style:{setProperty(){}},classList:{add(){},remove(){},toggle(){},contains(){return true}},textContent:'',innerHTML:'',offsetWidth:100,offsetHeight:67,append(){},replaceChildren(){},setAttribute(){},removeAttribute(){},remove(){},querySelector(){return element()},querySelectorAll(){return []},cloneNode(){return element()},getBoundingClientRect(){return {width:300,height:200,left:0,top:0}},animate(){return {finished:Promise.resolve(),cancel(){}}}});
 const buttons=[element(),element(),element()];
 const ctx=vm.createContext({console,Math:Object.create(Math),performance:{now:()=>0},setTimeout:(f,t)=>{timers.push({f,t});},requestAnimationFrame(){},matchMedia:()=>({matches:false}),localStorage:{getItem:()=>stored,setItem:(k,v)=>stored=v},window:{addEventListener(){}},document:{body:element(),getElementById:id=>{if(!elements.has(id))elements.set(id,element());return elements.get(id)},querySelectorAll:s=>s==='.stops button'?buttons:[],querySelector:()=>null,createElement:element,createElementNS:element,addEventListener(){}}});
 vm.runInContext(script,ctx);
 return {run:s=>vm.runInContext(s,ctx),saved:()=>stored,flush:()=>{for(const x of timers.splice(0).sort((a,b)=>a.t-b.t))x.f()},el:id=>elements.get(id)};
}
const g=game();
assert.deepEqual(JSON.parse(g.run('JSON.stringify(drawRushReward((()=>{let a=[0,.8];return ()=>a.shift()})()))')),{multiplier:1,outcome:'end'});
for(const [n,outcome] of [[0,'continue'],[.799999,'continue'],[.8,'end'],[.949999,'end'],[.95,'revival'],[.999999,'revival']]){
 assert.equal(g.run(`drawRushReward(()=>${n}).outcome`),outcome);
}
for(let i=0;i<10;i++)assert.equal(g.run(`drawRushReward(()=>${(i+.5)/10}).multiplier`),i+1);
g.run('wasRush=true');
for(let i=0;i<10000;i++){
 assert.equal(g.run(`(()=>{const p=planRound();return p.assisted&&p.strips.every(s=>new Set(s).size===7)&&evaluateLines(p.strips.map(s=>{const k=mod(landing(Math.random()*7,7,true),7);return [-1,0,1].map(d=>s[mod(k+d,7)])}),3).length>0})()`),true);
}
// Defeating the fourth boss hit enters a free RUSH using the current stake.
g.run(`free=1;bossHits=3;bossHP=1;coins=1000;start();const p=(()=>{wasRush=true;const p=planRound();wasRush=false;return p})();reels.forEach((r,i)=>{r.seq=p.strips[i];r.pos=1;r.state='idle'});finish()`);
assert.equal(g.run('rushActive&&rushBet===3&&free===0'),true);g.flush();
const before=g.run('coins');g.run('start()');assert.equal(g.run('coins'),before);assert.equal(g.run('wasRush&&assisted'),true);
g.run(`reels.forEach(r=>{r.pos=mod(landing(r.pos,7,true),7);r.state='idle'});finish()`);
assert.equal(g.run('!!rushPending&&!busy'),true);
assert.equal(g.run('coins'),before);
const saved=g.saved();const restored=game(saved);assert.equal(restored.el('rushChest').hidden,false);
const win=restored.run('rushPending.win');restored.run('openRushChest();openRushChest()');assert.equal(restored.run('coins'),before+win);assert.equal(restored.run('rushPending'),null);
const after=game(restored.saved());after.run('openRushChest()');assert.equal(after.run('coins'),before+win);
for(const outcome of ['continue','end','revival']){
 const t=game();t.run(`rushActive=true;rushPending={multiplier:10,outcome:'${outcome}',win:100,g:1,a:'test'};openRushChest()`);
 assert.equal(t.run('coins'),1100);assert.equal(t.run('rushActive'),outcome!=='end');assert.equal(t.run('locked'),true);
 assert.equal(t.el('rushImage').src,outcome==='continue'?'rush-continue.png':'rush-end.png');
 t.flush();assert.equal(t.run('locked'),false);assert.equal(t.el('rushOverlay').hidden,true);
 if(outcome==='revival')assert.equal(t.el('rushImage').src,'rush-revival.png');
}
// A normal paid spin is still charged and is not routed to RUSH.
const normal=game();normal.run('start()');assert.equal(normal.run('coins'),997);assert.equal(normal.run('wasRush'),false);
// Reproducible distribution smoke test (not a claim about the whole game's RTP).
g.run('let seed=123456;function seeded(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}');
const stats=JSON.parse(g.run(`JSON.stringify((()=>{const counts=Array(10).fill(0),out={continue:0,end:0,revival:0};for(let i=0;i<100000;i++){const r=drawRushReward(seeded);counts[r.multiplier-1]++;out[r.outcome]++;}return {counts,out}})())`));
for(const n of stats.counts)assert.ok(Math.abs(n-10000)<500);
for(const [key,p] of Object.entries({continue:.8,end:.15,revival:.05}))assert.ok(Math.abs(stats.out[key]/100000-p)<.005);
console.log('PASS: 10,000 guaranteed wins; boss entry; free spins; reload/duplicate payout; all outcomes; normal-spin regression.');console.log(JSON.stringify(stats));
