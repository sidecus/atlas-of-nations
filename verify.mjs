// Run “node verify.mjs” to test the shipped rules and the atlas's land grid.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const readSource = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const html = readSource('index.html');
assert.match(html,/<button id="setup"[^>]*>.*?<\/button>\s*<button id="king"/);
const css = readSource('styles.css');
// Direct file:// play requires local assets and ordered classic scripts.
const tags = [...html.matchAll(/<script (async|defer) src="js\/(\w+)\.js"><\/script>/g)];
assert.deepEqual(tags.filter(m=>m[1]==='async').map(m=>m[2]),['analytics']);
assert.deepEqual(tags.filter(m=>m[1]==='defer').map(m=>m[2]),['language','engine','motion','tabletop','atlas','comparison','king','interface','experiments']);
assert.equal(html.match(/<(?:script|link|img)\b/g).length,tags.length+2);
assert.match(html,/<link rel="icon" [^>]*href="favicon\.svg">/);
assert.match(readSource('favicon.svg'),/<svg\b/);
assert.match(html,/<link rel="stylesheet" href="styles.css">/);
const scripts = Object.fromEntries(tags.map(m=>[m[2],readSource('js/'+m[2]+'.js')]));
const language = scripts.language.split('\nbindLanguage();')[0];
const core = language+scripts.engine;
const experiments = scripts.experiments.split('\nbindExperiments();')[0];
new Function(Object.values(scripts).join('\n'));
const gameSource = [html,css,...Object.values(scripts)].join('\n');
assert.doesNotMatch(gameSource, /主动结盟|始终同盟/);
// Browser preferences use the first supported language. Explicit choices
// survive reloads, but blocked storage must not prevent offline play.
{
  const choose=new Function('navigator','localStorage',language+';return preferredLanguage()');
  assert.equal(choose({languages:['fr','zh-Hant','en-US']}),'zh');
  assert.equal(choose({languages:['en-GB','zh-CN']}),'en');
  assert.equal(choose({language:'fr'}),'en');
  assert.equal(choose({language:'zh-CN'},{getItem(){throw Error('blocked')}}),'zh');
  assert.equal(choose({language:'zh-CN'},{getItem:()=> 'en'}),'en');
  const {tr,world,labels}=new Function(core+`
    en=true;
    return {tr,world:createWorld([100,0,0,0,0,0],2,true),labels:[...strategies,...descriptions,...actions,...relNames]};
  `)();
  const names=world.nations.map(c=>tr(c.name));
  assert.equal(new Set(names).size,100);
  assert.doesNotMatch([...names,...labels.map(tr)].join(' '),/\p{Script=Han}/u);
}
// Batches recorded in one language can be compared in the other without
// rerunning the trials or changing their numeric results.
{
  const render=new Function(core+scripts.comparison+experiments+`
    const strategyColors=[],formatAverage=x=>+x.toFixed(2),signed=String;
    const history=[],config={...defaultWorld,turns:2,runs:1,seed:0,prediction:0};
    const world=createWorld(initialCounts,0,true,defaultRules,2);
    advance(world);
    const report=recapStats(world),rows=report.ranked;
    recordResult(history,config,rows);
    recordResult(history,{...config,turns:3},rows);
    return english=>{
      en=english;
      const plan=experimentPlan(world,report,report.best[0].i);
      return resultsTable(history)+plan.question+experimentOutcome(plan,rows,rows).detail;
    };
  `)();
  const original=render(false);
  assert.match(original,/每局年数 2 → 3/);
  const translated=render(true);
  assert.match(translated,/Years per game 2 → 3/);
  assert.doesNotMatch(translated,/\p{Script=Han}/u);
  assert.equal(render(false),original);
}
// Offline play must never request the hosted analytics script.
const loadAnalytics = new Function('location','window','document',scripts.analytics);
loadAnalytics({protocol:'file:'},{},{});
const sources = [];
loadAnalytics({protocol:'https:'},{},{
  createElement:()=>({}), head:{appendChild:script=>sources.push(script.src)}
});
assert.deepEqual(sources,['/_vercel/insights/script.js']);
const {createWorld,advance,beginReign,decide,encounter,act,distribute,allocateStrategy,policyCounts,newStats,accumulate,metrics,canFight,checkEnd,initialCounts,strategies,trial,mergeStats,recapStats} =
  new Function(core+';return createEngine()')();
assert.deepEqual(strategies,['始终友善','始终敌对','以牙还牙','我行我素','宽容以待','记仇到底']);
assert.deepEqual(initialCounts,[8,8,8,10,8,8]);
// The king's choice replaces only one action, even with several meetings in a year.
{
  const testRules={...new Function(core+';return defaultRules')(),randomChance:10};
  const counts=[12,0,0,0,0,0];
  const normal=createWorld(counts,141,true,testRules,10);
  const played=createWorld(counts,141,true,testRules,10);
  const player=played.alive.find(c=>c.neighbors.size);
  beginReign(played,player.id);
  // Force all three encounters in year 1 to involve the same player.
  for(const w of [normal,played]){
    const rng=w.rng;
    const rolls=Array.from({length:3},()=>[(player.id+.5)/12,0,.099,.10]).flat();
    w.rng=()=>rolls.length?rolls.shift():rng();
  }
  for(let year=1;year<=10;year++){
    advance(normal);advance(played);
    while(played.king.pending){
      const pending=played.king.pending;
      const before=played.alive.map(c=>c.hp);
      advance(played);
      assert.equal(played.king.pending,pending);
      assert.equal(decide(played,2),undefined);
      assert.deepEqual(played.alive.map(c=>c.hp),before);
      const result=decide(played,1);
      if(year===1)assert.deepEqual([result.choice,result.mine,result.theirs],[1,3,1]);
      assert.equal(decide(played,3),undefined);
      advance(played);
      assert.equal(played.king.result,result);
      played.king.result=null;
      advance(played);
    }
    if(year===1)assert.equal(played.king.log.length,3);
    assert.equal(played.turn,year);
    assert.deepEqual(played.memory,normal.memory);
    assert.deepEqual(played.alive.map(c=>c.history),normal.alive.map(c=>c.history));
  }
  assert.ok(played.ended);
}
{
  const w=createWorld([0,0,2,0,0,0],2,true,undefined,3);
  beginReign(w,1);
  w.rng=()=>0; // Player is on the receiving side.
  for(const [mine,theirs] of [[3,1],[1,3],[1,1]]){
    advance(w);
    assert.equal(w.king.pending.b.id,1);
    const result=decide(w,mine);
    assert.equal(result.theirs,theirs); // Mirrors the previous order, never the current one.
    w.king.result=null;
    advance(w);
  }
  assert.equal(w.turn,3);
  assert.ok(w.ended);
  assert.equal(w.king.log.length,3);
}
{
  const w=createWorld([2,0,0,0,0,0],2,true,undefined,100);
  beginReign(w,0);
  for(let i=0;i<100;i++){
    advance(w);decide(w,1);w.king.result=null;advance(w);
  }
  assert.equal(w.king.log.length,100);
  assert.equal(w.nations[0].events.length,80); // The full recap does not rely on this capped list.
  assert.equal(w.king.log[99].after[0],381);
}
{
  const w=createWorld([0,2,0,0,0,0],2,true);
  beginReign(w,1);
  w.nations[1].hp=1;
  advance(w);
  const result=decide(w,1);
  assert.deepEqual(result.after,[0,95]);
  assert.equal(w.king.log.length,1);
  w.king.result=null;
  advance(w);
  assert.ok(w.ended);
  assert.equal(w.nations[1].dead,1);
}
// Exercise map placement without a DOM. The boxes cover the full animation,
// not just the first frame, and use the same dimensions as the canvas labels.
const {countryLabel,planScenes}=new Function(core+scripts.motion+';return {countryLabel,planScenes}')();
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
  const lines=[],labels=new Map(),bars=[];
  const ctx=new Proxy({
    fillRect(x,y,w,h){
      if(x===0&&y===0)lines.length=bars.length=0;
      if(h===5&&w>1)bars.push({x:x+1,width:w-2});
      if(h===3)Object.assign(bars.at(-1),{fill:w,color:this.fillStyle});
      if(h===5&&w===1)bars.at(-1).tick=x;
    },
    fillText(text){labels.set(text,this.fillStyle)},
    quadraticCurveTo(){lines.push(this.globalAlpha)}
  },{get:(obj,key)=>obj[key]??noop});
  const document={getElementById:()=>({getContext:()=>ctx}),hidden:false};
  const window={innerWidth:1200,matchMedia:()=>({matches:false,addEventListener:noop})};
  const renderer=scripts.atlas.slice(0,scripts.atlas.indexOf('function locate('));
  const sidebar=scripts.interface.slice(0,scripts.interface.indexOf('function countryRow('));
  const {frame,renderLabels,colors}=new Function('document','window','requestAnimationFrame',core+scripts.motion+renderer+sidebar+`
    const speed=8;
    vw=1200;vh=880;sceneStart=0;
    const a={id:0,x:300,y:400,hp:80},b={id:1,x:900,y:400,hp:80};
    state={n:2,turn:1,rules:defaultRules,nations:[a,b],alive:[a,b],events:[{turn:1,kind:1,a:0,b:1}],
      relations:new Map([[1,{a,b,kind:1}]])};
    atlas={crossings:()=>[]};
    function renderLabels(king,powers=[],threshold=defaultRules.threshold){
      state.king=king;
      state.rules={...defaultRules,threshold};
      state.alive=strategies.map((name,id)=>({id,name:'Nation '+id,strategy:id,x:200+id*180,y:400,hp:powers[id]??80}));
      draw(0);
      return state.alive.map(bar);
    }
    return {frame:animate,renderLabels,colors:strategyColors};
  `)(document,window,noop);
  frame(100);
  assert.deepEqual(lines,[1]);
  frame(190);
  assert.ok(lines.length===1&&lines[0]>0&&lines[0]<1);
  frame(207);
  assert.deepEqual(lines,[]);
  // Map bars use starting power as their midpoint. Sidebar bars track the leader.
  const rows=renderLabels(null,[40,41,79,80,159,160],40);
  assert.deepEqual(bars.map(b=>b.color),['#ff726b','#f4ca76','#f4ca76','#73e4b1','#73e4b1','#56dfff']);
  bars.forEach(({x,width,tick},i)=>{
    assert.ok(Math.abs(tick-x-width/2)<=.5);
    assert.ok(rows[i].includes(bars[i].color));
  });
  assert.equal(bars[0].fill,Math.round(bars[0].width/3));
  assert.equal(bars[3].fill,Math.round(bars[3].width/2));
  assert.equal(bars[5].fill,Math.round(bars[5].width*2/3));
  assert.match(rows[3],/width:50%/);
  assert.match(rows[5],/width:100%/);
  const startingBar=bars[3];
  const stronger=renderLabels(null,[40,41,79,80,159,320]);
  assert.deepEqual(bars[3],startingBar);
  assert.equal(bars[0].color,'#f4ca76');
  assert.match(stronger[3],/width:25%/);
  // The map shares the settings palette, but must never disclose a hidden strategy.
  labels.clear();
  renderLabels(null);
  assert.deepEqual(strategies.map(name=>labels.get(name)),colors);
  assert.equal(new Set(colors).size,strategies.length);
  assert.equal(labels.get('宽容以待'),'#7dd3fc');
  labels.clear();
  renderLabels({id:0,finished:false});
  assert.equal(labels.get('未知'),'#dce5ef');
  assert.equal(labels.get('由你决定'),'#dce5ef');
  assert.ok([...labels.values()].every(color=>!colors.includes(color)));
  labels.clear();
  renderLabels({id:0,finished:true});
  assert.equal(labels.get('由你决定'),'#dce5ef');
  assert.equal(labels.get('宽容以待'),'#7dd3fc');
}
// Exercise both map projections against a real province grid without a browser.
{
  const noop=()=>{},pen=new Proxy({},{get:(obj,key)=>obj[key]??noop});
  const element=()=>({style:{},getContext:()=>pen,addEventListener:noop,setAttribute:noop});
  const controls={},document={createElement:element,getElementById:id=>controls[id]??=element()};
  const window={innerWidth:1200,matchMedia:element};
  class ImageData{
    constructor(data,height){this.data=typeof data==='number'?new Uint8ClampedArray(4*data*height):data}
  }
  class Path2D{moveTo(){} lineTo(){}}
  const run=new Function('document','window','ImageData','Path2D','assert',core+scripts.motion+scripts.tabletop+scripts.atlas+`
    vw=1000;vh=780;zoom=2;panY=60;selected=3;
    state=createWorld(initialCounts,314,true);
    atlas=makeAtlas(state);atlas.paint(selected);bindMapControls();
    const original=state,flat=view(),pixels=state.grid.data.slice();
    state.rng=()=>{throw Error('Renderer used simulation RNG')};
    $('tableView').onclick();draw(0);
    assert.ok(tabletop&&view().sy<flat.sy*.8);
    const center=groundPoint((vw/2-view().x)/view().sx,(vh/2-view().y)/view().sy);
    assert.ok(Math.abs(center.y-(vh/2-flat.y)/flat.sy)<1e-9);
    for(const p of [{x:0,y:0},{x:W,y:H},...state.nations]){
      const back=groundPoint(tableX(p),tableY(p));
      assert.ok(Math.hypot(p.x-back.x,p.y-back.y)<1e-9);
    }
    for(const {c,px,py,capital} of tableLabels){
      assert.equal(locate(px,py-capital.height/2),c.id);
    }
    for(const [hp,tier] of [[39,0],[40,1],[79,1],[80,2],[119,2],[120,3],[239,3],[240,4]]){
      const label=countryLabel({hp,y:H/2,color:0},50,50,14);
      capitalLayout(label,1,false);
      assert.equal(label.capital.tier,tier);
      if(hp===80)assert.ok(label.capital.width>30);
      drawCapital(ctx,label,null);
    }
    const small=state.alive.map(c=>countryLabel(c,tableX(c)*.26,tableY(c)*.25,10));
    for(const l of small)capitalLayout(l,1,false,10,small);
    for(const l of small){
      const mid=l.py-l.capital.height/2;
      assert.ok(!small.some(b=>b!==l&&l.px>b.marker.left&&l.px<b.marker.right&&mid>b.marker.top&&mid<b.marker.bottom));
    }
    const {pixels:land,w}=state.grid;
    const shore=land.findIndex((v,p)=>v>=0&&land[p-1]===v&&land[p+w]<0);
    assert.ok(shore>=0);
    const x=(shore%w+.5)*W/w,y=(Math.floor(shore/w)+1.5)*W/w;
    assert.equal(atlas.hit(x,y),land[shore]);
    state.owners[land[shore]]=(land[shore]+1)%state.n;
    assert.equal(atlas.hit(x,y),state.owners[land[shore]]);
    state.owners[land[shore]]=land[shore];
    $('flatView').onclick();draw(0);
    assert.equal(atlas.hit(x,y),-1);
    assert.equal(state,original);
    assert.equal(selected,3);
    assert.ok(Math.abs(view().y-flat.y)<1e-9);
    assert.equal(view().x,flat.x);
    assert.equal(view().sy,flat.sy);
    assert.deepEqual(state.grid.data,pixels);
  `);
  run(document,window,ImageData,Path2D,assert);
}
const {defaultRules,defaultWorld}=new Function(core+';return {defaultRules,defaultWorld}')();
assert.deepEqual(defaultWorld,{counts:initialCounts,duration:200,rules:defaultRules});
assert.equal(defaultRules.randomChance,0);
assert.match(html,/<input id="randomChance" name="randomChance"[^>]*required aria-describedby="randomHint">/);
assert.match(html,/id="resetSettings"[^>]*>恢复默认设定<\/button>/);
assert.doesNotMatch(html,/默认世界|恢复默认规则/);
assert.match(html,/<details id="gameRules">/);
assert.match(html,/id="autoCounts" aria-pressed="true"/);
assert.deepEqual(distribute(20,[2,3,0,0,0,0]),[8,12,0,0,0,0]);
// Automatic allocation preserves the chosen count and apportions the rest by weight.
assert.deepEqual(allocateStrategy(50,[10,20,0,5,15,0],0,18,true),[18,16,0,4,12,0]);
assert.deepEqual(allocateStrategy(50,[50,0,0,0,0,0],0,25,true),[25,5,5,5,5,5]);
// In manual mode a strategy can spend only its own count and the unassigned pool.
const partialMix=[15,10,20,0,0,0];
assert.deepEqual(allocateStrategy(50,partialMix,3,10),[15,10,20,5,0,0]);
assert.deepEqual(allocateStrategy(50,partialMix,2,0),[15,10,0,0,0,0]);
assert.deepEqual(allocateStrategy(40,partialMix,0,12),[12,10,20,0,0,0]);
assert.deepEqual(allocateStrategy(40,partialMix,1,12),partialMix);
for(let n=2;n<=100;n++){
  const counts=distribute(n,initialCounts);
  assert.equal(counts.reduce((a,b)=>a+b),n);
  for(const i of counts.keys()){
    for(const target of [0,counts[i],Math.floor(n/2),n,n+1]){
      const next=allocateStrategy(n,counts,i,target,true);
      assert.equal(next[i],Math.min(target,n));
      assert.equal(next.reduce((a,b)=>a+b),n);
      assert.ok(next.every(v=>Number.isInteger(v)&&v>=0));
      if(target===counts[i])assert.deepEqual(next,counts);
    }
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

assert.doesNotMatch(gameSource,/生命|平行世界|重演/);
assert.match(scripts.interface,/列国纪元/);
const recap=html.match(/<dialog id="recap"[\s\S]*?<\/dialog>/)[0];
const recapFooter=recap.match(/<div class="footer">([\s\S]*?)<\/div>/)[1];
assert.equal(recapFooter.match(/<button\b/g).length,1);
assert.match(recapFooter,/data-close>返回地图/);
assert.equal(recap.match(/<table id="honors"[\s\S]*?<\/table>/)[0].match(/<tbody\b/g).length,1);
// Run the real end-of-turn and dialog handlers. Closing must never start another review.
{
  const elements={};
  const $=id=>elements[id]??={classList:{toggle(){}},setAttribute(k,v){this[k]=v},showModal(){this.open=true},close(){this.open=false;this.onclose()}};
  const document={querySelectorAll:selector=>selector==='dialog'?[$('recap')]:[],addEventListener(){}};
  const handlers=scripts.interface.slice(scripts.interface.indexOf('let running='),
    scripts.interface.indexOf('const strategyIcons='))+scripts.interface.slice(scripts.interface.indexOf('function bindControls('),
    scripts.interface.indexOf('function bindSettings('))+experiments;
  const {showWorld,tick,discovery,experimentPlan,experimentOutcome,runTrials}=new Function('$','document',core+handlers+`
    let state,atlas;
    const hover=-1,icon=()=>'',era=n=>'列国纪元'+n+'年',signed=n=>n>0?'+'+n:String(n);
    function makeAtlas(){} function setZoom(){} function selectCountry(){}
    function startScenes(){} function updateUI(){}
    bindControls();
    return {showWorld,tick,discovery,experimentPlan,experimentOutcome,runTrials};
  `)($,document);
  const game=createWorld([1,1,0,0,0,0],2,true,defaultRules,2);
  showWorld(game,0);
  assert.ok(!$('recap').open);
  tick();
  assert.ok($('recap').open);
  assert.match($('recapTitle').textContent,/列国纪元2年 · 终局复盘/);
  const honors=$('honorRows').innerHTML;
  assert.equal(honors.match(/<tr\b/g).length,5);
  assert.match(honors,/最佳策略.*始终敌对.*\+10 点.*最强国家.*领地最多/);
  assert.match(honors,/最佳伙伴.*\+10 点.*和平之邦.*尚无互相示好/);
  assert.match($('nextExperiment').textContent,/0% 提高到 10%.*始终敌对/);
  $('recap').close();
  assert.ok(!$('recap').open&&!$('ending').hidden&&$('play').disabled&&$('next').disabled);
  assert.equal($('reason').textContent,'列国纪元2年 · 游戏结束');
  assert.equal(game.turn,2);
  $('endReview').onclick();
  assert.ok($('recap').open);
  $('recap').close();
  // A second game may end immediately, before its first timer tick.
  const quick=createWorld([0,2,0,0,0,0],2,true,{...defaultRules,randomChance:100},1);
  showWorld(quick);
  assert.ok($('recap').open);
  assert.match($('recapTitle').textContent,/列国纪元1年/);
  assert.match($('honorRows').innerHTML,/和平之邦.*2 国并列.*100% 互相示好/);
  assert.match($('nextExperiment').textContent,/100% 降低到 90%.*平均国力值/);
  $('recap').close();
  const [owner,king]=game.nations;
  owner.areas=3;owner.hp=90;king.hp=137;
  const [fact,question]=discovery(game,recapStats(game));
  assert.ok(fact.includes(owner.name)&&fact.includes(king.name)&&fact.includes('47 点'));
  assert.match(question,/哪个国家更成功/);
  king.hp=90;
  const tie=experimentPlan(game,recapStats(game));
  assert.match(tie.question,/并列第一/);
  const split=[{i:0,average:120,n:1,totalHP:120},{i:1,average:80,n:1,totalHP:80}];
  const same=[{i:0,average:100,n:1,totalHP:100},{i:1,average:100,n:1,totalHP:100}];
  assert.equal(experimentOutcome(tie,same,split).answer,1);
  assert.equal(experimentOutcome(tie,split,same).answer,0);
  const all=experimentPlan(game,recapStats(game),0,90);
  assert.equal(all.choice.p,100); // On a two-country map 90% would duplicate 100%.
  assert.deepEqual(all.variant.counts,[2,0,0,0,0,0]);
  assert.equal(experimentPlan(quick,recapStats(quick),1).variant,undefined);
  const start=createWorld(initialCounts,7,true,defaultRules,0);
  start.nations[0].strategy=0;
  const report=recapStats(start);
  const plan=experimentPlan(start,report,2,50);
  assert.equal(plan.base.runs,100);
  assert.equal(plan.base.turns,200);
  assert.equal(plan.base.seed,7);
  assert.deepEqual(plan.base.counts,initialCounts);
  assert.deepEqual(plan.variant.counts,[5,5,25,6,5,4]);
  assert.equal(experimentPlan(start,report,2,90).variant.counts[2],45);
  assert.equal(experimentPlan(start,report,2,100).variant.counts[2],50);
  const before=metrics(trial(initialCounts,200,7));
  // Execute the worker payload in isolation. A broken worker can otherwise go
  // unnoticed because runBatch retries failed jobs on the main thread.
  const source=new Function(core+experiments+';return batchWorkerSource()')();
  const worker={},replies=[];
  new Function('self','postMessage',source)(worker,result=>replies.push(result));
  worker.onmessage({data:[7,plan.base,null]});
  assert.deepEqual(replies.shift(),runTrials(7,plan.base,null));
  for(const test of [plan,experimentPlan(start,report)]){
    const {base,variant}=test;
    const pair=runTrials(7,base,variant);
    worker.onmessage({data:[7,base,variant]});
    assert.deepEqual(replies.shift(),pair);
    assert.deepEqual(metrics(pair[0]),before);
    assert.deepEqual(pair[1],trial(variant.counts,200,7,variant.rules));
    assert.deepEqual(base.rules,defaultRules);
    assert.equal(start.turn,0);
  }
  const uneven=[{i:0,n:9,totalHP:990,average:110},{i:1,n:1,totalHP:50,average:50}];
  // Country-weighted mean is 104, not the unweighted strategy mean of 80.
  assert.equal(experimentOutcome(all,same,uneven).answer,0);
  assert.equal(experimentOutcome(all,uneven,same).answer,1);
  assert.equal(experimentOutcome(all,same,split).answer,2);
  const leader={kind:'leader',leaders:[1]};
  assert.equal(experimentOutcome(leader,split,same).answer,0); // A tie for first counts.
  assert.equal(experimentOutcome(leader,same,split).answer,1);
}
const experiment=html.match(/<dialog id="experiment"[\s\S]*?<\/dialog>/)[0];
const batchRowIds=name=>experiment.split('<div class="row '+name+'">')[1].split('</div>')[0]
  .match(/id="[^"]+"/g).map(id=>id.slice(4,-1));
assert.deepEqual(batchRowIds('batchParams'),['runs','turns','seedNote','seedValue','seedHint']);
assert.deepEqual(batchRowIds('batchActions'),['guessLabel','prediction','batchSetup','run']);
const {worldChanges,runChanges,trialSeeds,recordResult,resultsTable,countWins}=new Function('strategyColors','formatAverage','signed',
  core+scripts.comparison+';return {worldChanges,runChanges,trialSeeds,recordResult,resultsTable,countWins}'
)([],n=>Number(n.toFixed(2)),n=>n>0?'+'+n:String(n));
{
  const base={...defaultWorld,turns:200,runs:10,seed:0};
  const controls={...base,turns:300,runs:12,seed:23};
  assert.deepEqual(worldChanges(base,controls),[]);
  assert.equal(runChanges(base,controls).length,3);
  const reversed=Object.fromEntries(Object.entries(defaultRules).reverse());
  assert.deepEqual(worldChanges(base,{...base,counts:base.counts.slice(),rules:reversed}),[]);
  for(const key of Object.keys(defaultRules)){
    const rules={...defaultRules,[key]:defaultRules[key]+1};
    assert.equal(worldChanges(base,{...base,rules}).length,1,key);
  }
  const enabled={...base,rules:{...defaultRules,randomChance:10}};
  assert.deepEqual(worldChanges(enabled,{...enabled,rules:{...enabled.rules,randomChance:5}}),['误会概率 10% → 5%']);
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
  assert.match(resultsTable(history,0),/第2次 ↓<small>误会概率 0% → 10%/);
  recordResult(history,controls,[row(0,0)]);
  assert.match(resultsTable(history),/与第 4 次相比.*误会概率 10% → 0%.*模拟局数 10 → 12.*随机种子 0 → 23/);
  assert.match(resultsTable(history),/设定相同/);
  assert.doesNotMatch(resultsTable(history),/NaN|Infinity/);
}
// Two modest wins and one large loss can beat another strategy by win count
// while trailing on average. Use unequal population sizes to catch total-HP ranking.
{
  const config={...defaultWorld,counts:[2,1,0,0,0,0],turns:200,runs:3,seed:0};
  const stats=newStats(),history=[];
  function world(a,b){
    const part=newStats();
    part[0].n=2;part[0].totalHP=a*2;
    part[1].n=1;part[1].totalHP=b;
    mergeStats(stats,part);
    countWins(stats,part);
  }
  world(110,90);world(110,90);world(110,180);
  const rows=metrics(stats);
  assert.deepEqual(rows.map(r=>[r.i,r.average,r.wins]),[[1,120,1],[0,110,2]]);
  recordResult(history,{...config,prediction:0},rows);
  const avg=resultsTable(history);
  assert.match(avg,/始终友善.*第 2 名.*10 点/);
  assert.match(avg,/class="predicted".*始终友善.*你的预测/);
  const wins=resultsTable(history,0,'wins');
  assert.match(wins,/始终友善.*<strong>2<\/strong>.*始终敌对.*<strong>1<\/strong>/);
  assert.match(wins,/平均国力值第 2 名/);
  assert.equal(resultsTable(history),avg);
  world(130,100);
  assert.equal(metrics(stats)[0].average,metrics(stats)[1].average);
  recordResult(history,{...config,prediction:1,runs:4},metrics(stats));
  assert.match(resultsTable(history),/始终敌对.*并列第 1 名.*猜中了/);
  assert.match(resultsTable(history,0,'wins'),/局数不同时不比较胜数变化/);
  assert.match(resultsTable(history,0),/第 1 次预测.*始终友善/);
  world(100,100);
  assert.deepEqual(metrics(stats).map(r=>r.wins),[4,2]); // Each tied leader receives a win.
  recordResult(history,{...config,runs:5,prediction:null},metrics(stats));
  assert.doesNotMatch(resultsTable(history),/你的预测|第 3 次预测/);
  assert.match(resultsTable(history,2,'wins'),/并列第一各记 1 胜/);
}
// A prediction is optional, can use strategy 0, and cannot target an absent strategy.
{
  const elements={};
  const $=id=>elements[id]??={validity:{valid:true}};
  const handlers=experiments.slice(experiments.indexOf('function refreshBatch('),
    experiments.indexOf('function batchWorkerSource('));
  const read=new Function('$',core+scripts.comparison+handlers+`
    const batchHistory=[],batchConfig={seed:0,rules:defaultRules};
    function currentWorldSettings(){return batchConfig}
    function ruleMode(){return '默认'}
    return counts=>{batchConfig.counts=counts;refreshBatch();return batchInputs().prediction}
  `)($);
  $('runs').value=3;
  $('turns').value=200;
  assert.equal(read(initialCounts),null);
  $('prediction').value='0';
  assert.equal(read(initialCounts),0);
  assert.equal(read([0,2,0,0,0,0]),null);
  assert.doesNotMatch($('prediction').innerHTML,/始终友善/);
  assert.match($('prediction').innerHTML,/先不预测.*始终敌对/);
}
// Exercise the real apply/close handlers with a paused world and no browser.
{
  const elements={},restarts=[],drafts=[];
  const $=id=>elements[id]??={validity:{valid:true},close(){this.open=false;this.onclose?.()}};
  const state={seed:4294967295,duration:200,rules:defaultRules,nations:initialCounts.flatMap((n,strategy)=>Array(n).fill({strategy}))};
  const handlers=scripts.interface.slice(scripts.interface.indexOf('function currentWorldSettings('),
    scripts.interface.indexOf('function bindControls('))+scripts.interface.slice(scripts.interface.indexOf('function bindSettingsActions('),
    scripts.interface.indexOf('function startGame('))+experiments;
  const apply=new Function('$','state','restart','fillWorld',core+scripts.comparison+handlers+`
    function openDialog(id){$(id).open=true}
    function schedule(){}
    function checkSettings(){}
    function ruleMode(){}
    const draftCounts=policyCounts(state),draftDuration=()=>state.duration;
    let rules,autoBalance;
    function readRules(){return rules}
    const document={getElementById:()=>({hidden:true})};
    bindSettingsActions();
    bindExperiments();
    return next=>{rules=next;$('apply').onclick()};
  `)($,state,(...args)=>restarts.push(args),draft=>drafts.push(draft));
  const changed={...defaultRules,trade:7};
  $('batch').onclick();
  $('runs').value=4;
  $('turns').value=17;
  $('batchSetup').onclick();
  const originalSeed=$('seed').valueAsNumber;
  $('seed').valueAsNumber=-1;
  $('newSeed').onclick();
  const generated=$('seed').valueAsNumber;
  assert.ok(Number.isInteger(generated)&&generated>=0&&generated<=4294967295);
  $('settings').close();
  $('batchSetup').onclick();
  assert.equal($('seed').valueAsNumber,originalSeed);
  $('seed').valueAsNumber=0;
  $('resetSettings').onclick();
  assert.deepEqual(drafts.at(-1),defaultWorld);
  assert.equal($('seed').valueAsNumber,0);
  assert.deepEqual(restarts,[]);
  apply(defaultRules);
  assert.equal($('seedValue').textContent,'随机种子 0');
  assert.equal($('seedHint').textContent,'连续模拟沿用同一组地图');
  assert.equal($('restartNote').hidden,true);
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
  assert.deepEqual(restarts,[[initialCounts,changed,200,state.seed]]);
  $('setup').onclick();
  assert.equal($('seed').valueAsNumber,state.seed);
  $('seed').valueAsNumber=0;
  apply(defaultRules);
  assert.deepEqual(restarts[1],[initialCounts,defaultRules,200,0]);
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
assert.match(html,/<button id="endReview">终局复盘<\/button>\s*<\/div>\s*<\/div>/);
// The end notice must never take space away from the map.
assert.match(css,/#ending\{[^}]*position:absolute/);
const world=createWorld(initialCounts,141,true);
const opening=recapStats(world);
assert.equal(opening.best.length,6);
assert.equal(opening.leaders.length,50);
assert.deepEqual(opening.milestones,[]);
assert.deepEqual(opening.partners,[]);
assert.deepEqual(opening.peaceful,[]);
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
assert.deepEqual(recapStats(lesson).partners,[student]);
assert.equal(recapStats(lesson).gain,8); // The neighbor received +5, +5, -2.
assert.deepEqual(recapStats(lesson).peaceful,[]);

// A reversal is independent for each side. Tit-for-tat sees the actual choice.
const noisy={...lesson.rules,randomChance:10};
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
calm.rules={...noisy,randomChance:0};
calm.rng=()=>assert.fail('Zero reversal probability must not consume random draws');
encounter(calm,...calm.alive);
assert.ok(!canFight(calm));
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
  const review=recapStats(timed);
  assert.equal(review.strongest.length,2);
  assert.equal(review.gain,points-80); // Includes encounters beyond the 400-event log.
  assert.deepEqual(review.partners,timed.nations);
  assert.equal(review.peace,1);
  assert.deepEqual(review.peaceful,timed.nations);
  assert.equal(timed.nations[0].encounters,years);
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
console.log('通过：接壤、结盟、吞并、年限、外交误会、敌意记忆、实时与批量一致性、终局排名。100 局中到期结束',ended,'局。');
