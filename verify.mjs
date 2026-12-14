// Run “node verify.mjs” to test the shipped rules and the atlas's land grid.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const html = readFileSync(new URL('index.html', import.meta.url), 'utf8');
const scripts = Object.fromEntries([...html.matchAll(/<script id="(\w+)">([\s\S]*?)<\/script>/g)].map(m=>[m[1],m[2]]));
new Function(Object.values(scripts).join('\n'));
assert.doesNotMatch(html, /<(script|link|img)\b[^>]*(src|href)=|主动结盟|始终同盟/);
// Offline play must never request the hosted analytics script.
const loadAnalytics = new Function('location','window','document',scripts.analytics);
loadAnalytics({protocol:'file:'},{},{});
const sources = [];
loadAnalytics({protocol:'https:'},{},{
  createElement:()=>({}), head:{appendChild:script=>sources.push(script.src)}
});
assert.deepEqual(sources,['/_vercel/insights/script.js']);
const {createWorld,advance,encounter,act,distribute,policyCounts,newStats,accumulate,metrics,canFight,checkEnd,initialCounts,strategies,trial,mergeStats,recapStats} =
  new Function(scripts.engine+';return {createWorld,advance,encounter,act,distribute,policyCounts,newStats,accumulate,metrics,canFight,checkEnd,initialCounts,strategies,trial,mergeStats,recapStats}')();
assert.deepEqual(strategies,['始终友善','始终敌对','以牙还牙','纯随机','偏善随机','偏恶随机']);
assert.deepEqual(initialCounts,[8,8,8,10,8,8]);
assert.deepEqual(distribute(20,[2,3,0,0,0,0]),[8,12,0,0,0,0]);
for(let n=2;n<=100;n++)assert.equal(distribute(n,initialCounts).reduce((a,b)=>a+b),n);
for(const [strategy,p] of [[3,.5],[4,.75],[5,.25]]){
  assert.equal(act(strategy,0,()=>p-.001),1);
  assert.equal(act(strategy,0,()=>p),3);
}

assert.doesNotMatch(html,/生命|平行世界|重演/);
assert.match(html,/列国纪元/);
const recap=html.match(/<dialog id="recap"[\s\S]*?<\/dialog>/)[0];
assert.match(recap,/修改游戏规则/);
assert.match(recap,/多局模拟/);

// Independently rescan shared horizontal/vertical edges using current ownership.
function verifyBorders(s){
  const {pixels,w,h}=s.grid,expected=s.nations.map(()=>new Set());
  function visit(a,b){
    if(a===b||a<0||b<0)return;
    const x=s.owners[a],y=s.owners[b];
    if(x!==y){expected[x].add(y);expected[y].add(x)}
  }
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const k=j*w+i;
    if(i+1<w)visit(pixels[k],pixels[k+1]);
    if(j+1<h)visit(pixels[k],pixels[k+w]);
  }
  for(const c of s.nations)assert.deepEqual(new Set([...c.neighbors].map(b=>b.id)),expected[c.id]);
}
const labels=createWorld([100,0,0,0,0,0],141).nations.map(c=>c.name);
assert.equal(new Set(labels).size,100);
for(const label of labels){
  assert.match(label,/^\p{Script=Han}{2}$/u);
  assert.doesNotMatch(label,/扶桑|南越|金陵|朔方|琉球|长安/);
}
assert.match(html,/<div id="map">\s*<div id="ending" role="status" hidden>/);
// The end notice must never take space away from the map.
assert.match(html,/#ending\{[^}]*position:absolute/);
const world=createWorld(initialCounts,141,true);
const opening=recapStats(world);
assert.equal(opening.best.length,6);
assert.equal(opening.leaders.length,50);
assert.deepEqual(opening.milestones,[]);
const {hit,pixels}=world.grid;
assert.equal(new Set(pixels).size,51);
assert.equal(hit(0,0),-1);
for(const c of world.nations)assert.equal(hit(c.x,c.y),c.id);
verifyBorders(world);

// Choose an actual A–B–C chain, with no shared A–C border.
const a=world.nations.find(x=>[...x.neighbors].some(y=>[...y.neighbors].some(z=>z!==x&&!x.neighbors.has(z))));
const b=[...a.neighbors].find(y=>[...y.neighbors].some(z=>z!==a&&!a.neighbors.has(z)));
const c=[...b.neighbors].find(z=>z!==a&&!a.neighbors.has(z));
world.turn=1;
a.strategy=b.strategy=c.strategy=0;
encounter(world,a,c);encounter(world,c,a);
assert.deepEqual([world.events.length,world.relations.size,a.hp,c.hp],[0,0,80,80]);
encounter(world,a,b);assert.equal(world.events[0].kind,1);
assert.deepEqual([a.hp,b.hp],[81,81]);
encounter(world,b,a);assert.equal(world.events[0].kind,2);
assert.deepEqual([a.hp,b.hp],[84,84]);
assert.equal(world.events[0].renewal,false);
encounter(world,a,b);
assert.equal(world.events[0].renewal,true);
assert.deepEqual([a.hp,b.hp],[86,86]);
a.strategy=1;a.hp=100;b.hp=1;
encounter(world,a,c);encounter(world,c,a);
assert.deepEqual([a.hp,c.hp,world.events.length,world.memory[a.id*world.n+c.id]],[100,80,3,0]);
encounter(world,a,b);
assert.equal(a.hp,100);assert.equal(hit(b.x,b.y),a.id);
assert.equal(world.relations.size,0);assert.ok(a.neighbors.has(c));
verifyBorders(world);
a.strategy=0;encounter(world,c,a);encounter(world,a,c);
assert.equal(world.events[0].kind,2);
c.strategy=1;a.hp=1;encounter(world,c,a);
assert.equal(c.areas,3);assert.equal(hit(b.x,b.y),c.id);
assert.equal(world.events[0].kind,4);
verifyBorders(world);

// Switching during the lesson must preserve memory and the opening groups.
const lesson=createWorld([1,1,0,0,0,0],2,true);
const student=lesson.nations.find(c=>c.strategy===0);
advance(lesson);advance(lesson);
student.strategy=2;
advance(lesson);
assert.deepEqual(student.history,[80,70,60,52]);
assert.deepEqual(recapStats(lesson).ranked.map(r=>r.i),[0,1]);

// Only the last act *received* from another living nation can trigger retaliation.
const peace=createWorld([2,0,0,0,0,0],9,true);
advance(peace);advance(peace);
assert.ok(peace.ended);assert.equal(peace.turn,1);
const [mirror,other]=peace.alive;
const early=newStats();accumulate(early,peace,1000);
assert.equal(metrics(early)[0].life,1000);assert.equal(early[0].observed,2);
for(const strategy of [1,3,4,5]){
  other.strategy=strategy;checkEnd(peace);
  assert.ok(!peace.ended); // No active wars, but one is still possible.
}
other.strategy=1;mirror.strategy=2;
encounter(peace,other,mirror);
assert.equal(peace.memory[other.id*2+mirror.id],3);
assert.equal(peace.memory[mirror.id*2+other.id],1);
other.strategy=0;peace.relations.clear();
assert.ok(canFight(peace)); // Diplomatic status expired. The memory did not.
advance(peace);
assert.equal(peace.events[0].kind,3);
assert.equal(peace.events[0].mirror,mirror.id);
assert.equal(peace.memory[mirror.id*2+other.id],3);
assert.ok(peace.ended);assert.equal(peace.relations.size,0);
other.strategy=2;checkEnd(peace);advance(peace);advance(peace);
assert.ok(!peace.ended); // Two mirrors can take turns retaliating.
// Reward uses post-combat HP before annexation clears it. Mutual attacks cost 8.
for(const [remaining,reward] of [[0,10],[5,13],[10,15],[15,18],[20,20]]){
  const battle=createWorld([0,2,0,0,0,0],2,true);
  battle.turn=1;
  battle.rng=()=>0;
  const [winner,loser]=battle.alive;
  loser.hp=remaining+8;
  encounter(battle,winner,loser);
  assert.equal(loser.dead,1);
  assert.equal(winner.hp,80-8+reward);
}
const custom={trade:4,alliance:5,renew:6,attack:2,defend:7,mutual:100,bonus:0,conversion:25,threshold:40,chance:100};
const testWorld=createWorld([2,0,0,0,0,0],2,true,custom);
testWorld.turn=1;
const [left,right]=testWorld.alive;
for(const hp of [84,89,95]){
  encounter(testWorld,left,right);
  assert.deepEqual([left.hp,right.hp],[hp,hp]);
}
left.strategy=1;
left.hp=50;right.hp=48;
encounter(testWorld,left,right);
assert.deepEqual([left.hp,right.hp],[48,41]);
testWorld.rules={...custom,chance:0};
encounter(testWorld,left,right);
assert.deepEqual([left.hp,right.hp],[46,34]);
testWorld.rules=custom;
encounter(testWorld,left,right);
assert.deepEqual([left.hp,right.hp],[51,0]);
const pair=[0,2,0,0,0,0];
const sudden=createWorld(pair,2,true,custom);
advance(sudden);
assert.equal(sudden.alive.length,1);
const report=recapStats(sudden);
assert.equal(report.largest,2);
assert.equal(report.milestones.length,1);
assert.equal(report.best[0].survived,1);
assert.equal(report.best[0].total,2);
assert.deepEqual(sudden.events[1].choices,[3,3]);
assert.equal(sudden.alive[0].hp,1);
const expected=newStats();
accumulate(expected,sudden,100);
assert.deepEqual(trial(pair,100,2,custom),expected);
const duel=createWorld([0,2,0,0,0,0],2,true);
for(let i=0;i<20;i++)advance(duel);
assert.ok(duel.ended);assert.equal(duel.alive.length,1);
assert.equal(duel.alive[0].areas,2);
assert.equal(duel.relations.size,0);
for(const nation of world.alive)nation.strategy=2;
assert.ok(!canFight(world)); // Memories of annexed A and B are irrelevant.

const isolated=createWorld([0,2,0,0,0,0],2);
for(const nation of isolated.alive)nation.neighbors.clear();
advance(isolated);
assert.ok(isolated.ended);
assert.equal(isolated.relations.size,0);

const stats=newStats();
let ended=0;
for(let seed=0;seed<100;seed++){
  const s=createWorld(initialCounts,seed,seed<5);
  assert.deepEqual(policyCounts(s),initialCounts);
  const trace=s.nations.map(()=>[]);
  while(!s.ended&&s.turn<1000){
    advance(s);
    for(const nation of s.nations){
      assert.ok(nation.hp>=0&&nation.hp<=100);
      if(seed===0&&(!nation.dead||nation.dead===s.turn))trace[nation.id].push(nation.hp);
    }
    for(const r of s.relations.values()){
      assert.ok(!r.a.dead&&!r.b.dead&&r.until>s.turn);
      assert.ok(r.a.neighbors.has(r.b)&&r.b.neighbors.has(r.a));
    }
  }
  if(s.ended)ended++;
  if(s.live){
    verifyBorders(s);
    const replay=createWorld(initialCounts,seed);
    while(!replay.ended&&replay.turn<1000)advance(replay);
    const snapshot=w=>w.nations.map(c=>[c.hp,c.turns,c.dead,c.areas,c.m2,c.danger]);
    assert.deepEqual(snapshot(s),snapshot(replay));
    assert.deepEqual(s.owners,replay.owners);
  }
  for(const c of s.nations){
    assert.equal(c.areas,s.owners.filter(id=>id===c.id).length);
    assert.equal(c.turns,c.dead||s.turn);
    assert.equal(c.hp===0,!!c.dead);
    if(!seed){
      const xs=trace[c.id],mean=xs.reduce((a,b)=>a+b)/xs.length;
      assert.ok(Math.abs(c.m2-xs.reduce((a,b)=>a+(b-mean)**2,0))<1e-6);
      assert.equal(c.danger,xs.filter(h=>h<=20).length);
    }
  }
  const partial=newStats();
  accumulate(partial,s,1000);
  if(s.live)assert.deepEqual(trial(initialCounts,1000,seed),partial);
  mergeStats(stats,partial);
}
const rows=metrics(stats);
assert.equal(rows.reduce((n,r)=>n+r.n,0),5000);
assert.equal(rows.length,6);
assert.ok(rows.every(r=>r.rate>=0&&r.rate<=100&&r.life<=1000&&r.risk>=0&&r.risk<=100&&r.volatility>=0));
console.table(rows.map(r=>({策略:r.name,样本:r.n,生存率:r.rate.toFixed(2)+'%',平均存活:r.life.toFixed(1),国力波动:r.volatility.toFixed(2),濒危频率:r.risk.toFixed(3)+'%'})));
console.log('通过：接壤、结盟、吞并、停局、敌意记忆、实时与批量一致性、统计复算。100 局中自动结束',ended,'局。');
