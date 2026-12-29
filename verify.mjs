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
const {createWorld,advance,encounter,act,distribute,allocateStrategy,policyCounts,newStats,accumulate,metrics,canFight,checkEnd,initialCounts,strategies,trial,mergeStats,recapStats} =
  new Function(scripts.engine+';return {createWorld,advance,encounter,act,distribute,allocateStrategy,policyCounts,newStats,accumulate,metrics,canFight,checkEnd,initialCounts,strategies,trial,mergeStats,recapStats}')();
assert.deepEqual(strategies,['始终友善','始终敌对','以牙还牙','纯随机','宽容以待','记仇到底']);
assert.deepEqual(initialCounts,[8,8,8,10,8,8]);
// Exercise map placement without a DOM. The boxes cover the full animation,
// not just the first frame, and use the same dimensions as the canvas labels.
const {countryLabel,planScenes}=new Function(scripts.engine+scripts.motion+';return {countryLabel,planScenes}')();
{
  const nations=[[70,180],[280,180],[500,180],[735,180]].map(([x,y],id)=>({id,x,y,name:'测试'}));
  const trade={turn:2,kind:1,a:0,b:1,choices:[1,1]};
  const alliance={...trade,kind:2,a:2,b:3};
  const attack={...trade,kind:3,choices:[3,1]};
  const s={turn:2,nations,n:4,events:[trade,alliance]};
  const atlas={crossings:(a,b)=>[{x:(nations[a].x+nations[b].x)/2,y:155}]};
  const layout=(speed=1,focus=-1,links=true,reduced=false,extra=[])=>{
    const labels=nations.filter(c=>!c.dead).map(c=>countryLabel(c,c.x,c.y,c.id===focus?18:14)).concat(extra);
    const scenes=planScenes(s,atlas,labels,c=>c.x,c=>c.y,800,400,speed,focus,links,reduced);
    const reserved=[];
    for(const l of labels){
      // Independently check the name, bar and strategy, including their outlines.
      assert.ok(l.box.top<=l.py+6&&l.box.bottom>=l.by+6+l.detailSize+3);
      assert.ok(l.box.left<=l.bx-1&&l.box.right>=l.bx+l.bw+1);
      assert.ok(l.box.left<=l.px-l.detailSize*2-2&&l.box.right>=l.px+l.detailSize*2+2);
      reserved.push(l.box);
    }
    for(const sc of scenes)for(const r of [sc.box,sc.captionBox].filter(Boolean)){
      assert.ok(r.left>=0&&r.top>=0&&r.right<=800&&r.bottom<=400);
      assert.ok(reserved.every(b=>r.left>=b.right||r.right<=b.left||r.top>=b.bottom||r.bottom<=b.top));
      reserved.push(r);
    }
    return scenes;
  };
  assert.deepEqual(layout().map(sc=>sc.e),[trade,alliance]);
  assert.ok(layout().every(sc=>!sc.pulse));
  assert.equal(layout(2).length,1);
  assert.deepEqual(layout(1,3).map(sc=>sc.e),[alliance]);
  for(const speed of [4,8])assert.equal(layout(speed)[0].pulse,true);
  assert.equal(layout(1,-1,false).length,0);
  assert.equal(layout(1,-1,true,true).length,0);
  s.events=[{...alliance,renewal:true},trade];
  assert.equal(layout().find(sc=>sc.e.renewal).pulse,true);
  s.events=[attack,trade,{...alliance,turn:1}];
  assert.deepEqual(layout().map(sc=>sc.e),[attack]);
  const crowded=[100,145,190].map(y=>countryLabel({},175,y,18));
  assert.equal(layout(1,-1,true,false,crowded).length,0);
  s.events=[attack,alliance];
  assert.equal(layout(2,-1,true,false,crowded)[0].e,alliance);
  nations[2].x=200;nations[3].x=365;
  assert.equal(layout().length,1);
  nations[2].x=500;nations[3].x=735;
  nations[1].dead=2;
  s.events=[{...trade,kind:4},attack];
  const [flag]=layout();
  assert.ok(!flag.pulse&&flag.captionBox);
  assert.equal(flag.link,undefined);
  assert.equal(layout(1,-1,true,true)[0].pulse,true);
  const above=countryLabel({},280,82,18);
  const [shifted]=layout(1,-1,true,false,[above]);
  assert.ok(shifted.captionBox&&shifted.captionBox.top>180);
  const [noRoom]=layout(1,-1,true,false,[above,countryLabel({},280,207,18)]);
  assert.ok(!noRoom.captionBox&&!noRoom.pulse);
}
// Pause on a trade. At 8× the last frame can fall within the 32 ms draw throttle.
{
  const noop=()=>{};
  const lines=[];
  const ctx=new Proxy({
    fillRect(x,y){if(x===0&&y===0)lines.length=0},
    quadraticCurveTo(){lines.push(this.globalAlpha)}
  },{get:(obj,key)=>obj[key]??noop});
  const document={getElementById:()=>({getContext:()=>ctx}),hidden:false};
  const window={innerWidth:1200,matchMedia:()=>({matches:false,addEventListener:noop})};
  const renderer=scripts.atlas.slice(0,scripts.atlas.indexOf('function locate('));
  const frame=new Function('document','window','requestAnimationFrame',scripts.engine+scripts.motion+renderer+`
    const speed=8,powerScale=()=>80;
    vw=1200;vh=880;sceneStart=0;
    const a={id:0,x:300,y:400,hp:80},b={id:1,x:900,y:400,hp:80};
    state={n:2,turn:1,nations:[a,b],alive:[a,b],events:[{turn:1,kind:1,a:0,b:1}],
      relations:new Map([[1,{a,b,kind:1}]])};
    atlas={crossings:()=>[]};
    return animate;
  `)(document,window,noop);
  frame(100);
  assert.deepEqual(lines,[1]);
  frame(190);
  assert.ok(lines.length===1&&lines[0]>0&&lines[0]<1);
  frame(207);
  assert.deepEqual(lines,[]);
}
const {worldPresets,matchingPreset,defaultRules,defaultWorld}=new Function(scripts.engine+';return {worldPresets,matchingPreset,defaultRules,defaultWorld}')();
assert.deepEqual(worldPresets.map(p=>p.name),['恩怨分明','偶有误会','误会频发']);
assert.equal(matchingPreset(initialCounts,200,defaultRules),undefined);
assert.deepEqual(defaultWorld,{counts:initialCounts,duration:200,rules:defaultRules});
assert.match(html,/id="resetSettings"[^>]*>恢复默认设定<\/button>/);
assert.doesNotMatch(html,/默认世界|恢复默认规则/);
for(const [i,chance] of [0,1,3].entries()){
  const preset=worldPresets[i];
  const counts=[5,5,12,6,17,5];
  const rules={...defaultRules,defend:-10,mutual:-6,forgiveness:60,randomEnabled:chance>0,randomChance:chance};
  assert.equal(matchingPreset(counts,1000,rules),preset);
  assert.equal(matchingPreset(initialCounts,1000,rules),undefined);
  assert.equal(matchingPreset(counts,200,rules),undefined);
  assert.equal(matchingPreset(counts,1000,{...rules,mutual:-5}),undefined);
}
// The shared preset buttons must leave all other simulation inputs untouched.
{
  const fields={presets:{append(){}},experiment:{open:true},randomEnabled:{},randomChance:{}};
  const worldDrafts=[];
  const handlers=scripts.interface.slice(scripts.interface.indexOf('const presetButtons='),
    scripts.interface.indexOf("$('gameRules').oninput"));
  const buttons=new Function('$','document','worldPresets','fillWorld','checkSettings',handlers+';return presetButtons')(
    id=>fields[id],{createElement:()=>({append(){}})},worldPresets,p=>worldDrafts.push(p),()=>{});
  for(const [i,chance] of [0,1,3].entries()){
    buttons[i].onclick();
    assert.equal(fields.randomEnabled.checked,chance>0);
    assert.equal(fields.randomChance.value,chance);
  }
  assert.deepEqual(worldDrafts,[]);
  fields.experiment.open=false;
  buttons[2].onclick();
  assert.deepEqual(worldDrafts,[worldPresets[2]]);
}
assert.deepEqual(distribute(20,[2,3,0,0,0,0]),[8,12,0,0,0,0]);
// A strategy can spend only its own count and the unassigned pool.
const partialMix=[15,10,20,0,0,0];
assert.deepEqual(allocateStrategy(50,partialMix,3,10),[15,10,20,5,0,0]);
assert.deepEqual(allocateStrategy(50,partialMix,2,0),[15,10,0,0,0,0]);
assert.deepEqual(allocateStrategy(40,partialMix,0,12),[12,10,20,0,0,0]);
assert.deepEqual(allocateStrategy(40,partialMix,1,12),partialMix);
for(let n=2;n<=100;n++){
  const counts=distribute(n,initialCounts);
  assert.equal(counts.reduce((a,b)=>a+b),n);
  for(const i of counts.keys()){
    const cleared=allocateStrategy(n,counts,i,0);
    assert.equal(cleared[i],0);
    assert.deepEqual(allocateStrategy(n,cleared,i,n),counts);
    assert.deepEqual(allocateStrategy(n,counts,i,n),counts);
  }
}
assert.equal(act(3,0,()=>.499),1);
assert.equal(act(3,0,()=>.5),3);
const noRoll=()=>assert.fail('A deterministic decision should not draw a random number');
for(const previous of [0,1])assert.equal(act(4,previous,noRoll),1);
assert.equal(act(4,3,()=>.199),1);
assert.equal(act(4,3,()=>.2),3);
assert.equal(act(4,3,noRoll,0),3);
assert.equal(act(4,3,noRoll,100),1);

assert.doesNotMatch(html,/生命|平行世界|重演/);
assert.match(html,/列国纪元/);
const recap=html.match(/<dialog id="recap"[\s\S]*?<\/dialog>/)[0];
assert.match(recap,/修改游戏规则/);
assert.match(recap,/多局模拟/);
const experiment=html.match(/<dialog id="experiment"[\s\S]*?<\/dialog>/)[0];
assert.match(experiment,/id="batchSetup"[^>]*>模拟设定<\/button>\s*<button id="run"/);
const {worldChanges,runChanges,trialSeeds,recordResult,resultsTable}=new Function('mixColors','formatAverage','signed',
  scripts.engine+scripts.comparison+';return {worldChanges,runChanges,trialSeeds,recordResult,resultsTable}'
)([],n=>Number(n.toFixed(2)),n=>n>0?'+'+n:String(n));
{
  const base={...defaultWorld,turns:200,runs:10,seed:0};
  const controls={...base,turns:300,runs:12,seed:23};
  assert.deepEqual(worldChanges(base,controls),[]);
  assert.equal(runChanges(base,controls).length,3);
  const reversed=Object.fromEntries(Object.entries(defaultRules).reverse());
  assert.deepEqual(worldChanges(base,{...base,counts:base.counts.slice(),rules:reversed}),[]);
  for(const key of Object.keys(defaultRules)){
    const rules={...defaultRules,[key]:key==='randomEnabled'?true:defaultRules[key]+1};
    assert.equal(worldChanges(base,{...base,rules}).length,key==='randomChance'?0:1,key);
  }
  const enabled={...base,rules:{...defaultRules,randomEnabled:true}};
  assert.deepEqual(worldChanges(enabled,{...enabled,rules:{...enabled.rules,randomChance:5}}),['反转概率 10% → 5%']);
  assert.ok(worldChanges(base,{...base,duration:0}).length);
  const mix=[7,9,8,10,8,8];
  assert.equal(worldChanges(base,{...base,counts:mix}).length,2);
  const seeds=trialSeeds(0,3);
  assert.deepEqual(seeds,trialSeeds(0,6).slice(0,3));
  assert.notDeepEqual(seeds,trialSeeds(4294967295,3));
  const positions=w=>w.nations.map(c=>[c.x,c.y]);
  const a=createWorld(initialCounts,seeds[0]),b=createWorld(initialCounts,seeds[0],false,enabled.rules);
  assert.deepEqual(positions(a),positions(createWorld(mix,seeds[0])));
  assert.deepEqual(positions(a),positions(b));
  assert.deepEqual(a.openingStrategies,b.openingStrategies);
  const row=(i,average)=>({i,average,n:10});
  const history=[];
  const order=table=>Array.from(table.matchAll(/<tr><td[^>]*>([^<]+)/g),m=>strategies.indexOf(m[1]));
  const averages=table=>Array.from(table.matchAll(/<strong>([^<]+)<\/strong>/g),m=>m[1]);
  recordResult(history,base,[row(0,12),row(1,10),row(2,7)]);
  assert.deepEqual(order(resultsTable(history)),[0,1,2]);
  assert.match(resultsTable(history),/初始设定/);
  recordResult(history,enabled,[row(1,20),row(0,9),row(3,5)]);
  const table=resultsTable(history);
  assert.match(table,/始终敌对.*?\+10<\/small>/);
  assert.match(table,/始终友善.*?-3<\/small>/);
  assert.match(table,/以牙还牙<small>样本 0<\/small>/);
  assert.deepEqual(averages(table),['10','20','12','9','—','5','7','—']);
  recordResult(history,{...enabled,turns:300},[row(2,30),row(0,20),row(1,10)]);
  assert.deepEqual(order(resultsTable(history)),[2,0,1,3]);
  assert.deepEqual(order(resultsTable(history,0)),[0,1,2,3]);
  assert.deepEqual(order(resultsTable(history,1)),[1,0,3,2]);
  assert.deepEqual(averages(resultsTable(history,1)),['10','20','10','12','9','20','—','5','—','7','—','30']);
  assert.match(resultsTable(history,1),/aria-sort="descending"><button data-run="1"/);
  recordResult(history,{...enabled,turns:300},[row(0,0)]);
  assert.deepEqual(history.map(r=>r.number),[2,3,4]);
  assert.match(resultsTable(history,0),/第2次 ↓<small>反转概率 关闭 → 10%/);
  recordResult(history,controls,[row(0,0)]);
  assert.match(resultsTable(history),/与第 4 次相比.*反转概率 10% → 关闭.*模拟局数 10 → 12.*随机种子 0 → 23/);
  assert.match(resultsTable(history),/设定相同/);
  assert.doesNotMatch(resultsTable(history),/NaN|Infinity/);
}
// Exercise the real apply/close handlers with a paused world and no browser.
{
  const elements={},restarts=[],drafts=[];
  const $=id=>elements[id]??={validity:{valid:true},close(){this.open=false;this.onclose?.()}};
  const state={duration:200,rules:defaultRules,nations:initialCounts.flatMap((n,strategy)=>Array(n).fill({strategy}))};
  const handlers=scripts.interface.slice(scripts.interface.indexOf('function currentWorldSettings('),
    scripts.interface.indexOf('new ResizeObserver('));
  const apply=new Function('$','state','restart','fillWorld',scripts.engine+scripts.comparison+handlers+`
    function openDialog(id){$(id).open=true}
    function schedule(){}
    function checkSettings(){}
    function randomStatus(){}
    function ruleMode(){}
    const draftCounts=policyCounts(state),draftDuration=()=>state.duration;
    let rules;
    function readRules(){return rules}
    return next=>{rules=next;$('apply').onclick()};
  `)($,state,(...args)=>restarts.push(args),draft=>drafts.push(draft));
  const changed={...defaultRules,trade:7};
  $('batch').onclick();
  $('runs').value=4;
  $('turns').value=17;
  $('batchSeed').valueAsNumber=0;
  $('resetSettings').onclick();
  assert.deepEqual(drafts,[defaultWorld]);
  assert.equal($('batchSeed').valueAsNumber,0);
  assert.deepEqual(restarts,[]);
  apply(changed);
  assert.equal($('restartNote').hidden,false);
  assert.equal($('turns').value,17);
  apply({...defaultRules});
  assert.equal($('restartNote').hidden,true);
  $('experiment').close();
  assert.deepEqual(restarts,[]);
  $('batch').onclick();
  apply(changed);
  assert.deepEqual(restarts,[]);
  $('experiment').close();
  assert.deepEqual(restarts,[[initialCounts,changed,200]]);
}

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
// A grudge outlasts friendly contact, policy changes and expired relations.
const memoryWorld=createWorld(initialCounts,141,true);
const [attacker,keeper,innocent]=[a,b,c].map(n=>memoryWorld.nations[n.id]);
memoryWorld.turn=1;
memoryWorld.rng=noRoll;
attacker.strategy=1;keeper.strategy=innocent.strategy=0;
encounter(memoryWorld,attacker,keeper);
attacker.strategy=0;
encounter(memoryWorld,keeper,attacker);
memoryWorld.relations.clear();
keeper.strategy=5;
assert.equal(memoryWorld.memory[attacker.id*memoryWorld.n+keeper.id],1);
encounter(memoryWorld,keeper,innocent);
assert.deepEqual(memoryWorld.events[0].choices,[1,1]);
encounter(memoryWorld,attacker,keeper);
assert.deepEqual(memoryWorld.events[0].choices,[1,3]);
assert.deepEqual(memoryWorld.events[0].grudge,[keeper.id]);
world.turn=1;
a.strategy=b.strategy=c.strategy=0;
encounter(world,a,c);encounter(world,c,a);
assert.deepEqual([world.events.length,world.relations.size,a.hp,c.hp],[0,0,80,80]);
encounter(world,a,b);assert.equal(world.events[0].kind,1);
assert.deepEqual([a.hp,b.hp],[83,83]);
encounter(world,b,a);assert.equal(world.events[0].kind,2);
assert.deepEqual([a.hp,b.hp],[87,87]);
assert.equal(world.events[0].renewal,false);
encounter(world,a,b);
assert.equal(world.events[0].renewal,true);
assert.deepEqual(world.events[0].detail,[3,3]);
assert.deepEqual([a.hp,b.hp],[90,90]);
a.strategy=1;a.hp=100;b.hp=1;
encounter(world,a,c);encounter(world,c,a);
assert.deepEqual([a.hp,c.hp,world.events.length,world.memory[a.id*world.n+c.id]],[100,80,3,0]);
encounter(world,a,b);
assert.equal(a.hp,115);assert.equal(hit(b.x,b.y),a.id);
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
assert.deepEqual(lesson.events[0].detail,[-2,-2]);
assert.deepEqual(student.history,[80,77,74,72]);
assert.deepEqual(lesson.nations.find(c=>c!==student).history,[80,85,90,88]);
assert.deepEqual(recapStats(lesson).ranked.map(r=>r.i),[1,0]);

// A reversal is independent for each side. Tit-for-tat sees the actual choice.
const noisy={...lesson.rules,randomEnabled:true,randomChance:10};
const mistakes=createWorld([0,0,2,0,0,0],2,true,noisy);
const [first,second]=mistakes.alive;
const rolls=[.099,.1,.1,.1,.1,.099];
mistakes.rng=()=>rolls.shift();
mistakes.turn=1;
first.hp=99;
encounter(mistakes,first,second);
assert.deepEqual(mistakes.events[0].planned,[1,1]);
assert.deepEqual(mistakes.events[0].choices,[3,1]);
assert.deepEqual(mistakes.events[0].detail,[5,-3]); // Attack rewards can also cross 100.
encounter(mistakes,first,second);
assert.deepEqual(mistakes.events[0].choices,[1,3]);
assert.equal(mistakes.events[0].planned,undefined);
encounter(mistakes,first,second);
assert.deepEqual(mistakes.events[0].planned,[3,1]);
assert.deepEqual(mistakes.events[0].choices,[3,3]);
assert.equal(rolls.length,0);

const friendly=[2,0,0,0,0,0];
const calm=createWorld(friendly,2,true,noisy);
calm.rng=()=>.8;
advance(calm);
assert.ok(!calm.ended); // Two friendly nations can still make mistakes.
for(const rules of [{...noisy,randomEnabled:false},{...noisy,randomChance:0}]){
  calm.rules=rules;
  calm.rng=()=>assert.fail('Disabled reversals must not consume random draws');
  encounter(calm,...calm.alive);
  assert.ok(!canFight(calm));
}
const reversed={...noisy,randomChance:100};
calm.rules=reversed;
calm.rng=()=>.99;
for(let i=0;i<strategies.length;i++){
  calm.everHostile.fill(0);
  for(const c of calm.alive)c.strategy=i;
  assert.equal(canFight(calm),i!==1);
  encounter(calm,...calm.alive);
  const e=calm.events[0];
  assert.deepEqual(e.choices,e.planned.map(x=>x===1?3:1));
  assert.equal(e.mirror,undefined);
}
for(const c of calm.alive)c.neighbors.clear();
assert.ok(!canFight(calm));
const customNoise={...noisy,forgiveness:73};
const liveNoise=createWorld(initialCounts,99,true,customNoise,300);
while(!liveNoise.ended&&liveNoise.turn<300)advance(liveNoise);
const noiseStats=newStats();
accumulate(noiseStats,liveNoise);
assert.deepEqual(trial(initialCounts,300,99,customNoise),noiseStats);
assert.notDeepEqual(trial(initialCounts,300,99,noisy),noiseStats);

// With forgiveness off, copy the other country's last move even when our own differed.
const response=createWorld([0,1,0,0,1,0],2,true,{...lesson.rules,forgiveness:0});
const forgiving=response.nations.find(c=>c.strategy===4);
const hostile=response.nations.find(c=>c.strategy===1);
encounter(response,forgiving,hostile);
assert.deepEqual(response.events[0].choices,[1,3]);
encounter(response,forgiving,hostile);
assert.deepEqual(response.events[0].choices,[3,3]);

// Only the action actually received can trigger a grudge or forgiveness.
const pairMemory=createWorld(friendly,2,true,reversed,0);
const [kind,strict]=pairMemory.alive;
pairMemory.turn=1;
kind.strategy=1;strict.strategy=5;
encounter(pairMemory,kind,strict);
assert.deepEqual(pairMemory.events[0].choices,[1,3]);
assert.ok(canFight(pairMemory)); // The reversed attack on strict was friendly.
kind.strategy=0;
encounter(pairMemory,kind,strict);
assert.deepEqual(pairMemory.events[0].choices,[3,3]);
kind.strategy=5;
assert.ok(!canFight(pairMemory)); // Both now plan hostility, reversed to peace.
pairMemory.rules=lesson.rules;
assert.ok(canFight(pairMemory));
kind.strategy=4;strict.strategy=0;
assert.ok(canFight(pairMemory));
pairMemory.rules={...lesson.rules,forgiveness:100};
assert.ok(!canFight(pairMemory));
encounter(pairMemory,kind,strict);
assert.deepEqual(pairMemory.events[0].forgave,[kind.id]);
assert.deepEqual(pairMemory.events[0].choices,[1,1]);
strict.strategy=5;
assert.ok(canFight(pairMemory));
encounter(pairMemory,strict,kind);
assert.deepEqual(pairMemory.events[0].choices,[3,1]);
pairMemory.rules={...reversed,forgiveness:100};
encounter(pairMemory,strict,kind);
assert.deepEqual(pairMemory.events[0].planned,[3,1]);
assert.deepEqual(pairMemory.events[0].choices,[1,3]);
assert.equal(pairMemory.events[0].forgave,undefined);
assert.equal(pairMemory.events[0].grudge,undefined);

// Only the last act *received* from another living nation can trigger retaliation.
const peace=createWorld(friendly,9,true,undefined,0);
advance(peace);advance(peace);
assert.ok(peace.ended);assert.equal(peace.turn,1);
const [mirror,other]=peace.alive;
// A deadline keeps peaceful play going. The last encounter counts exactly once.
for(const years of [1,10,100,200,500,1000]){
  const timed=createWorld(friendly,2,true,undefined,years);
  for(let i=1;i<=years;i++){
    assert.ok(!timed.ended);
    advance(timed);
  }
  assert.ok(timed.ended);
  advance(timed);
  assert.equal(timed.turn,years);
  const points=years===1?83:80+3+4+3*(years-2);
  assert.deepEqual(timed.alive.map(c=>c.hp),[points,points]);
  assert.equal(recapStats(timed).strongest.length,2);
  assert.equal(metrics(trial(friendly,years,2))[0].average,points);
}
const contest=createWorld([2,1,1,0,0,0],2,true);
const [king,fallen]=contest.nations.filter(c=>c.strategy===0);
const landlord=contest.nations.find(c=>c.strategy===1);
const rival=contest.nations.find(c=>c.strategy===2);
king.hp=180;fallen.hp=0;fallen.dead=2;fallen.areas=0;
contest.alive=contest.alive.filter(c=>c!==fallen);
landlord.hp=rival.hp=95;landlord.areas=2;
const ranking=recapStats(contest);
assert.deepEqual(ranking.strongest,[king]);
assert.deepEqual(ranking.leaders,[landlord]);
assert.deepEqual(ranking.best.map(r=>r.i),[1,2]);
assert.deepEqual(ranking.ranked.map(r=>r.average),[95,95,90]);
assert.equal(ranking.highest,180);

for(const strategy of [2,4,5]){
  other.strategy=strategy;checkEnd(peace);
  assert.ok(peace.ended); // No hostile history to react to.
}
for(const strategy of [1,3]){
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
// Reward uses post-combat HP before annexation clears it.
for(const [remaining,reward] of [[0,10],[5,13],[10,15],[15,18],[20,20]]){
  const battle=createWorld([0,2,0,0,0,0],2,true);
  battle.turn=1;
  battle.rng=()=>0;
  const [winner,loser]=battle.alive;
  loser.hp=remaining-battle.rules.mutual;
  encounter(battle,winner,loser);
  assert.equal(loser.dead,1);
  assert.equal(winner.hp,80+battle.rules.mutual+reward);
}
const custom={...lesson.rules,trade:4,alliance:5,renew:6,attack:-2,defend:-7,mutual:-100,bonus:0,conversion:25,threshold:40,chance:100};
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
assert.equal(report.best[0].average,.5);
assert.equal(report.best[0].n,2);
assert.ok(sudden.ended);
assert.equal(sudden.turn,1);
assert.deepEqual(sudden.events[1].choices,[3,3]);
assert.equal(sudden.alive[0].hp,1);
const expected=newStats();
accumulate(expected,sudden);
assert.deepEqual(trial(pair,100,2,custom),expected);
const duel=createWorld([0,2,0,0,0,0],2,true);
for(let i=0;i<80;i++)advance(duel);
assert.ok(duel.ended);assert.equal(duel.alive.length,1);
assert.equal(duel.alive[0].areas,2);
assert.equal(duel.relations.size,0);
for(const nation of world.alive)nation.strategy=2;
assert.ok(!canFight(world)); // Memories of annexed A and B are irrelevant.

const isolated=createWorld([0,2,0,0,0,0],2,false,undefined,0);
for(const nation of isolated.alive)nation.neighbors.clear();
advance(isolated);
assert.ok(isolated.ended);
assert.equal(isolated.relations.size,0);

const stats=newStats();
let ended=0;
for(let seed=0;seed<100;seed++){
  const s=createWorld(initialCounts,seed,seed<5);
  assert.deepEqual(policyCounts(s),initialCounts);
  assert.equal(s.duration,200);
  while(!s.ended&&s.turn<200){
    advance(s);
    for(const nation of s.nations){
      assert.ok(nation.hp>=0&&Number.isSafeInteger(nation.hp));
    }
    for(const r of s.relations.values()){
      assert.ok(!r.a.dead&&!r.b.dead&&r.until>s.turn);
      assert.ok(r.a.neighbors.has(r.b)&&r.b.neighbors.has(r.a));
    }
  }
  assert.ok(s.ended);
  if(s.turn===200)ended++;
  else assert.equal(s.alive.length,1);
  if(s.live){
    verifyBorders(s);
    const replay=createWorld(initialCounts,seed);
    while(!replay.ended&&replay.turn<200)advance(replay);
    const snapshot=w=>w.nations.map(c=>[c.hp,c.dead,c.areas]);
    assert.deepEqual(snapshot(s),snapshot(replay));
    assert.deepEqual(s.owners,replay.owners);
  }
  for(const c of s.nations){
    assert.equal(c.areas,s.owners.filter(id=>id===c.id).length);
    assert.equal(c.hp===0,!!c.dead);
  }
  const partial=newStats();
  accumulate(partial,s);
  for(const r of metrics(partial)){
    const group=s.nations.filter(c=>c.strategy===r.i);
    assert.equal(r.average,group.reduce((v,c)=>v+c.hp,0)/group.length);
  }
  if(s.live){
    assert.deepEqual(trial(initialCounts,200,seed),partial);
    assert.deepEqual(recapStats(s).ranked,metrics(partial));
  }
  mergeStats(stats,partial);
}
const rows=metrics(stats);
assert.equal(rows.reduce((n,r)=>n+r.n,0),5000);
assert.equal(rows.length,6);
assert.ok(rows.every((r,i)=>r.average>=0&&(!i||rows[i-1].average>=r.average)));
console.table(rows.map(r=>({策略:r.name,样本:r.n,平均国力值:r.average.toFixed(2)})));
console.log('通过：接壤、结盟、吞并、年限、随机行动、敌意记忆、实时与批量一致性、终局排名。100 局中到期结束',ended,'局。');
