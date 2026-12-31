"use strict";
const paths={
  globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2c6 5 6 15 0 20-6-5-6-15 0-20',
  step:'M5 5l11 7-11 7zM19 5v14',play:'M6 4l13 8-13 8z',pause:'M7 5h2v14H7zM15 5h2v14h-2z',
  redo:'M3 4v6h6M3.5 10a9 9 0 1 1 1.3 7',
  tune:'M3 6h5m4 0h9M3 18h10m4 0h4M3 12h1m4 0h13M8 4h4v4H8zM4 10h4v4H4zM13 16h4v4h-4z',
  chart:'M4 20V10h3v10zm7 0V4h3v16zm7 0v-7h3v7z',
  flag:'M5 22V3c5-4 9 4 15 0v11c-6 4-10-4-15 0',
  ally:'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
  war:'M3 3l4 1 13 16M21 3l-4 1L4 20M3 14l7 7M14 21l7-7M3 3l1 4 4 4M21 3l-1 4-4 4',
  eye:'M2 12Q12-4 22 12 12 28 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  hidden:'M3 3l18 18M5 8l-3 4q6 9 14 6M9 5q7-2 13 7l-3 4',
  plus:'M5 12h14M12 5v14',minus:'M5 12h14',fit:'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
  crown:'M3 6l5 5 4-7 4 7 5-5-2 12H5zM6 21h12',
  book:'M3 4q5-2 9 1 4-3 9-1v15q-5-2-9 1-4-3-9-1ZM12 5v15',
  mail:'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2ZM3 6l9 7 9-7',
  help:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2l-2 2v1m0 3v.2',
  close:'M5 5l14 14M5 19L19 5',
  leaf:'M4 20L16 8M6 18C-1 4 14 6 21 3c-1 7-1 20-15 15Z',
  mirror:'M3 8h17l-5-5M21 16H4l5 5',
  dice:'M6 3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3V6q0-3 3-3ZM8 8h.1M12 12h.1M16 16h.1',
  guard:'M12 22C4 18 4 15 4 5l8-3 8 3c0 10 0 13-8 17ZM12 7v5m0 3v.1',
  friend:'M12 20L3 11C-1 4 8 0 12 7 16 0 25 4 21 11Z',
  arrow:'M4 12h16M14 6l6 6-6 6'
};
function icon(key,size=18){
  return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="'+(['play','pause','step'].includes(key)?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg>';
}
function shield(c,size=21){
  const motifs=['M6 6h12v4H6z','M10 3h4v16l-2 1-2-1z','M6 12l6-6 6 6-6 5z','M5 6l13 9-2 3L5 10z','M6 14l6-7 6 7-2 2-4-4-4 4z','M6 8h12v3H6zM10 4h4v14h-4z'];
  return '<svg width="'+size+'" height="'+(size+2)+'" viewBox="0 0 24 24"><path d="M3 3Q12 5 21 3V12Q20 18 12 22 4 18 3 12Z" fill="'+palette[c.color]+'" stroke="#ffefcd99"/><path d="'+motifs[c.id%motifs.length]+'" fill="#fff2cfcc"/></svg>';
}
function bar(c){
  const color=powerColor(c.hp),leaderPower=Math.max(...state.alive.map(n=>n.hp));
  return '<div class="health"><span class="track"><i style="background:'+color+';width:'+(100*c.hp/leaderPower)+'%"></i></span><strong style="color:'+color+'">'+c.hp+'</strong></div>';
}
function countryRow(c,_,list){
  const place=list.findIndex(n=>n.hp===c.hp)+1;
  return '<button class="country" data-id="'+c.id+'"><span class="place">'+place+'</span><span class="row">'+shield(c)+tr(c.name)+'</span><small>'+strategyLabel(c).text+'</small>'+(c.dead?'<small style="text-align:right">'+tr('已被吞并')+'</small>':bar(c))+'</button>';
}
function ranked(){return state.nations.slice().sort((a,b)=>b.hp-a.hp)}
function countryLink(id){return '<button data-id="'+id+'">'+tr(state.nations[id].name)+'</button>'}
const era=turn=>en?'Year '+turn:'列国纪元'+turn+'年';
const signed=n=>n>0?'+'+n:''+n;
function renderEvent(e){
  const {kind,a,b,detail}=e;
  const title=en?['','traded',e.renewal?'renewed their alliance':'formed an alliance','went to war'][kind]:['','互市友好',e.renewal?'续盟':'缔结同盟','爆发冲突'][kind];
  const style='style="color:'+relColors[kind]+'"';
  let text=countryLink(a);
  if(kind===5)text+=(en?' switched to ':' 改用 ')+tr(strategies[detail]);
  else if(kind===4)text+=' <span '+style+'>'+(en?'annexed':'吞并')+'</span> '+countryLink(b)+(en?' and took all its land':'，接收其全部领地');
  else{
    text+=(en?' and ':' 与 ')+countryLink(b)+' <span '+style+'>'+title+'</span>';
    text+='<br><small>'+tr('国力值')+' · '+e.choices.map((choice,i)=>tr(actions[choice])+' '+signed(detail[i])).join(' / ')+'</small>';
    if(e.planned)e.planned.forEach((plan,i)=>{
      if(state.king&&!state.king.finished&&(i?b:a)!==state.king.id)return;
      if(plan!==e.choices[i])text+='<br><small class="gold">'+tr('外交误会')+' · '+tr(state.nations[i?b:a].name)+(en?' · ':'从')+tr(actions[plan])+(en?' → ':'改为')+tr(actions[e.choices[i]])+'</small>';
    });
    for(const id of e.forgave||[])text+='<br><small class="positive">'+tr(state.nations[id].name)+(en?' forgave the last attack and cooperated.':'原谅了对方上次的攻击，选择示好。')+'</small>';
    for(const id of e.grudge||[])text+='<br><small class="gold">'+tr(state.nations[id].name)+(en?' remembered a past attack and struck back.':'记得对方曾经攻击过自己，选择反击。')+'</small>';
    if(e.mirror!==undefined){
      const other=e.mirror===a?b:a;
      text+='<br><small class="gold">'+tr(state.nations[e.mirror].name)+(en?' copied ':'模仿了')+tr(state.nations[other].name)+(en?'’s last move against it.':'上次对它的选择。')+'</small>';
    }
  }
  return '<div class="event"><span class="badge" '+style+'>'+icon(['','friend','ally','war','flag','tune'][kind],15)+'</span><div>'+text+'</div></div>';
}
function updateFeed(reset=false){
  const c=state.nations[selected],list=c?c.events:state.events,filter=+$('eventFilter').value,feed=$('feed');
  const y=reset?0:feed.scrollTop,old=feed.scrollHeight;
  let last=-1,html='';
  for(const e of list){
    if(filter&&e.kind!==filter)continue;
    if(e.turn!==last){html+='<div class="stamp">'+era(e.turn)+'</div>';last=e.turn}
    html+=renderEvent(e);
  }
  feed.innerHTML=html||'<div class="empty">'+tr('暂无相关事件')+'</div>';
  feed.scrollTop=y>10?Math.max(0,y+feed.scrollHeight-old):0;
}
function selectCountry(id,refresh=false){
  if(state.king?.id===-1&&id>=0)return takeCrown(id);
  selected=id;hideTip();
  $('leaders').hidden=id!==-1;$('details').hidden=id===-1;
  if(!refresh)$('eventFilter').value='';
  $('feedTitle').textContent=id===-1?tr('外交纪事'):tr('本国纪事');
  if(id>=0){
    const c=state.nations[id];
    $('details').innerHTML='<div class="sectionHead"><h2 class="row">'+shield(c,29)+tr(c.name)+'</h2><button id="back" class="flat">'+tr('返回全局')+' '+icon('close',15)+'</button></div>'+
      '<div class="line"><span id="area"></span>'+(state.king?'<small id="policyLabel"></small>':
        '<select id="strategy" aria-label="'+tr('单国策略')+'">'+strategies.map((name,i)=>'<option value="'+i+'">'+tr(name)+'</option>').join('')+'</select>')+'</div>'+
      '<div class="row" style="margin-top:12px"><small>'+tr('国力值')+'</small><div id="hp" style="flex:1"></div><small id="powerChange"></small></div><svg id="history" viewBox="0 0 260 55" preserveAspectRatio="none"></svg>'+
      '<div class="line"><b id="relationsTitle"></b><small id="relationNote"></small></div><div id="pairs" class="scroll"></div>';
    $('back').onclick=()=>selectCountry(-1);
    if(!state.king){
      $('strategy').value=c.strategy;
      $('strategy').onchange=e=>{
        const wasEnded=state.ended;
        c.strategy=+e.target.value;record(state,5,c,null,c.strategy);
        checkEnd(state);updateUI(true);syncOutcome(wasEnded);
      };
    }
    $('details').scrollTop=0;
  }
  if(!refresh)atlas.paint(id);
  updateUI(!refresh);
}
function updateDetails(){
  const c=state.nations[selected];
  if(state.king)$('policyLabel').textContent=strategyLabel(c).text;
  else{
    $('strategy').disabled=!!c.dead||(state.ended&&!!state.duration);
    $('strategy').title=tr(descriptions[c.strategy]);
  }
  $('area').textContent=c.dead?(en?'Fell in year '+c.dead:era(c.dead)+'灭亡'):en?plural(c.areas,'territory','territories')+' · '+plural(state.turn,'year'):c.areas+' 块领地 · 存续 '+state.turn+' 年';
  $('hp').innerHTML=bar(c);
  $('powerChange').textContent=(en?'Since start ':'较开局 ')+signed(c.hp-initialHP);
  const peak=Math.max(1,state.rules.threshold,...c.history);
  const y=hp=>52-hp*49/peak;
  const line=c.history.map((v,i)=>i*260/Math.max(1,c.history.length-1)+','+y(v)).join(' ');
  $('history').innerHTML='<title>'+(en?'Power over the last '+plural(c.history.length,'turn'):'最近 '+c.history.length+' 次国力值记录')+'</title><path d="M0 '+y(state.rules.threshold)+'H260" stroke="#ff797463" stroke-dasharray="3 4"/><polygon points="0,55 '+line+' 260,55" fill="#62d7b31a"/><polyline points="'+line+'" stroke-width="1.7" stroke="#62d7b3" fill="none"/>';
  $('relationsTitle').textContent=c.dead?(en?'Annexed by '+tr(state.nations[c.by].name):'已被 '+state.nations[c.by].name+' 吞并'):tr('外交关系');
  $('relationNote').textContent=c.dead?'':en?plural(c.neighbors.size,'neighbor')+' · Us / Them':'接壤 '+c.neighbors.size+' 国 · 我方 / 对方';
  const pairs=c.dead?[]:state.alive.filter(b=>b!==c).map(b=>({b,k:relation(c.id,b.id)?.kind||0})).sort((a,b)=>b.k-a.k);
  $('pairs').innerHTML=pairs.map(({b,k})=>{
    const x=state.memory[c.id*state.n+b.id],y=state.memory[b.id*state.n+c.id];
    return '<button class="pair" data-id="'+b.id+'"><span class="row">'+shield(b,16)+tr(b.name)+(c.neighbors.has(b)?'<small class="gold">'+tr('邻国')+'</small>':'')+'</span><small>'+(x?tr(actions[x])+' / '+tr(actions[y]):tr('未接触'))+'</small><span style="color:'+relColors[k]+'">'+tr(relNames[k])+'</span></button>';
  }).join('');
}
function updateUI(reset=false){
  if(state.king)updateKingBar();
  $('round').textContent=state.turn+(state.duration?' / '+state.duration:'');
  $('alive').textContent=state.alive.length;$('total').textContent='/ '+state.n;
  const relations=[...state.relations.values()];
  $('allies').textContent=relations.filter(r=>r.kind===2).length;
  $('wars').textContent=relations.filter(r=>r.kind===3).length;
  if(selected<0)$('top').innerHTML=ranked().filter(c=>!c.dead).slice(0,5).map(countryRow).join('');
  else updateDetails();
  updateFeed(reset);dirty=true;
}
let running=true,speed=1,timer;
function tick(skip=false){
  const old=state.revision,previousEvent=state.events[0];
  const king=state.king;
  if(king&&(king.id<0||king.pending||king.result))return;
  do{advance(state)}while(skip&&king&&!king.pending&&!state.ended&&!state.nations[king.id].dead);
  if(king?.pending){
    selectCountry(king.id);
    openMeeting();
    return;
  }
  if(old!==state.revision)atlas.paint(selected);
  const reignEnded=king&&!king.finished&&(state.ended||state.nations[king.id].dead);
  if(reignEnded){
    king.finished=true;
    running=false;
    king.endYear=state.turn;
  }
  if(state.events[0]!==previousEvent)startScenes();
  if(hover>=0)tooltip(pointerX,pointerY);
  updateUI();
  if(state.ended||reignEnded)review();
}
// A new world or a strategy change can end the game without a timer tick.
function syncOutcome(wasEnded=false){
  if(state.ended&&!wasEnded)review();
  else schedule();
}
function schedule(){
  clearInterval(timer);
  if(state.ended)running=false;
  $('ending').hidden=!state.ended;
  if(state.ended){
    const reason=state.alive.length===1?tr('统一全境'):state.duration?tr('游戏结束'):tr('和平共存');
    $('reason').textContent=era(state.turn)+' · '+reason;
  }
  const waiting=state.king&&(state.king.id<0||state.king.pending||state.king.result);
  $('play').disabled=$('next').disabled=state.ended||!!waiting;
  if(running&&!waiting&&!document.querySelector('dialog[open]'))timer=setInterval(tick,1800/speed);
  $('play').innerHTML=icon(running?'pause':'play');
  $('play').title=state.ended?tr('游戏结束'):en?(running?'Pause':'Resume')+' (Space)':(running?'暂停':'继续')+'（空格）';
  $('status').classList.toggle('paused',!running||!!waiting);
}
function showWorld(world,focus=-1,until=1){
  state=world;
  // Color the opening borders before fast-forwarding changes the neighbor graph.
  atlas=makeAtlas(state);
  while(!state.ended&&state.turn<until)advance(state);
  setZoom(1);running=focus<0;
  selectCountry(focus);syncOutcome();
  startScenes();
}
function restart(counts,rules=state?.rules ?? defaultRules,duration=state?.duration ?? defaultDuration,seed=randomSeed()){
  const world=createWorld(counts,seed,true,rules,duration);
  showWorld(world);
}
function formatAverage(n){return Number(n.toFixed(2))}
function honorRow(label,items,result,featured=false){
  let winners='<span class="muted">'+tr('暂无')+'</span>';
  if(items.length){
    const names=items.map(c=>tr(c.name)).join(en?', ':'、');
    winners=items.length===1?names:'<details><summary>'+items.length+(en?(featured?' strategies tied':' nations tied'):(featured?' 种策略':' 国')+'并列')+'</summary>'+names+'</details>';
  }
  return '<tr'+(featured?' class="featured"':'')+'><th scope="row">'+tr(label)+'</th><td>'+winners+'</td><td>'+result+'</td></tr>';
}
function discovery(s,{strongest,leaders,best,ranked,largest,highest}){
  const top=strongest[0],owner=leaders[0];
  if(s.alive.length===1){
    if(en)return [`${tr(top.name)} united all ${largest} territories. Its power went from ${initialHP} to ${highest}.`,'Judging by power alone, was the expansion worth it?'];
    return [top.name+'统一了全部 '+largest+' 块领地，国力值从 '+initialHP+' 点变成了 '+highest+' 点。','如果只看国力值，你觉得这场扩张值得吗？'];
  }
  if(largest>1&&!leaders.some(c=>c.hp===highest)){
    if(en)return [`${tr(owner.name)} holds ${largest} territories. ${tr(top.name)} holds only ${top.areas} but has ${highest-owner.hp} more power.`,'Which nation do you think was more successful?'];
    return [owner.name+'拥有 '+largest+' 块领地，'+top.name+'只有 '+top.areas+' 块，国力值却比'+owner.name+'高 '+(highest-owner.hp)+' 点。','你觉得哪个国家更成功？'];
  }
  const opening=s.openingStrategies[top.id];
  if(strongest.length===1&&!best.some(r=>r.i===opening)){
    const group=ranked.find(r=>r.i===opening);
    if(en)return [`${tr(top.name)} started with ${tr(group.name)} and led with ${highest} power. Nations that started with the same strategy averaged only ${formatAverage(group.average)}.`,'Why didn’t the strongest nation’s starting strategy come first?'];
    return [top.name+'以「'+group.name+'」开局，拿到最高的 '+highest+' 点。同样开局的国家平均只有 '+formatAverage(group.average)+' 点。','为什么最强国家的开局策略没排第一？'];
  }
  if(largest===1){
    const low=s.alive.reduce((a,b)=>a.hp<b.hp?a:b);
    if(en)return low.hp<highest?
      [`Every nation has one territory, yet ${tr(top.name)} has ${highest-low.hp} more power than ${tr(low.name)}.`,'Compare their logs. Which meetings opened up the gap?']:
      [`Every nation kept its territory and has ${highest} power.`,'Would the tie last if one nation changed strategy?'];
    if(low.hp<highest)return ['每国都只有一块领地，'+top.name+'的国力值却比'+low.name+'高 '+(highest-low.hp)+' 点。','看看两国的外交纪事，哪些相遇拉开了差距？'];
    return ['各国都守住了一块领地，国力值也都是 '+highest+' 点。','如果有一国换了策略，平局还会持续吗？'];
  }
  const leader=leaders.find(c=>c.hp===highest);
  if(en)return [`${tr(leader.name)} has both the most power and the most land. Of the original ${s.n} nations, ${s.alive.length} remain.`,'Did power help this nation expand, or did expansion make it stronger?'];
  return [leader.name+'同时拿下最强国家和领地最多两项荣誉。开局的 '+s.n+' 国中，还有 '+s.alive.length+' 国存续。','你觉得是国力强才有机会扩张，还是扩张让国家变强了？'];
}
function review(){
  if(state.king)return showKingReport();
  const report=recapStats(state);
  const {strongest,highest,best,leaders,largest,partners,gain,peaceful,peace,ranked,milestones}=report;
  $('recapTitle').textContent='🏆 '+era(state.turn)+' · '+(state.ended?tr('终局复盘'):tr('本局复盘'));
  const delta=formatAverage(best[0].average-initialHP);
  $('honorRows').innerHTML=
    honorRow('🏆 最佳策略',best,(en?'Avg. gain ':'平均收益 ')+'<strong class="'+(delta<0?'negative':'positive')+'">'+signed(delta)+(en?'':' 点')+'</strong>',true)+
    honorRow('👑 最强国家',strongest,en?highest:highest+' 点')+
    honorRow('💰 领地最多',leaders,en?plural(largest,'territory','territories'):largest+' 块领地')+
    honorRow('🤝 最佳伙伴',partners,gain?(en?'+'+gain+' for neighbors':'为邻国带来 +'+gain+' 点'):'<span class="muted">'+tr('无正收益')+'</span>')+
    honorRow('🕊️ 和平之邦',peaceful,peace?formatAverage(peace*100)+(en?'% mutual cooperation':'% 互相示好'):'<span class="muted">'+tr('尚无互相示好')+'</span>');
  const [fact,question]=discovery(state,report);
  $('discovery').innerHTML=fact+'<br><strong>'+question+'</strong>';
  if(typeof setupExperiments==='function')setupExperiments(report);
  $('reviewDetails').open=false;
  $('reviewStats').innerHTML=(en?'<table><thead><tr><th>Starting strategy</th><th>Nations</th><th>Average power</th></tr></thead><tbody>':
    '<table><thead><tr><th>开局策略</th><th>国家数</th><th>平均国力值</th></tr></thead><tbody>')+
    ranked.map(r=>'<tr><td>'+tr(r.name)+'</td><td>'+r.n+'</td><td>'+formatAverage(r.average)+'</td></tr>').join('')+
    '</tbody></table><p>'+(en?
    (state.edited?'Some strategies changed during play. Nations are grouped by starting strategy. ':'')+
    'Average gain is average power minus the starting '+initialHP+'. Annexed nations count as zero.</p>'+
    '<p>Best partner measures the net power gained by neighbors in all meetings, before annexation rewards. Most peaceful measures the share of meetings where both sides cooperated. Both awards include meetings before a nation was annexed.</p>'+
    '<h3>Conquests</h3><p>'+(milestones.map(e=>era(e.turn)+' · '+tr(e.winner)+' annexed '+tr(e.loser)+' and gained '+plural(e.size,'territory','territories')).join('<br>')||'No annexations yet.')+'</p>':
    (state.edited?'本局中途改过策略，仍按开局分组。':'')+
    '平均收益等于平均国力值减去初始的 '+initialHP+' 点。被吞并的国家按 0 点计入平均国力值。</p>'+
    '<p>最佳伙伴看每次相遇给邻国带来的国力值净变化之和，不计吞并结算。和平之邦看互相示好的次数占该国全部相遇的比例。两项都计入各国被吞并前的表现。</p>'+
    '<h3>领地转折</h3><p>'+(milestones.map(e=>era(e.turn)+' · '+e.winner+' 吞并 '+e.loser+'，获得 '+e.size+' 块领地').join('<br>')||'尚未发生吞并。')+'</p>');
  openDialog('recap');
  $('summary').scrollTop=0;
}
function step(){if($('next').disabled)return;running=false;schedule();tick()}
function openDialog(id){$(id).showModal();schedule()}
const strategyIcons=['friend','war','mirror','dice','leaf','guard'];
let countRows,ruleInputs,draftCounts,autoBalance=true,editSource;
const combatKeys=['attack','defend','mutual'];
function readRules(){
  return Object.fromEntries(ruleInputs.map(f=>[f.name,f.valueAsNumber]));
}
function ruleMode(rules){return Object.keys(defaultRules).every(k=>rules[k]===defaultRules[k])?tr('默认'):tr('自定义')}
function draftDuration(){return $('duration').value==='custom'?+$('customYears').value:+$('duration').value}
function fillRules(rules){
  for(const f of ruleInputs)f.value=rules[f.name];
  checkSettings();
}
function checkSettings(){
  const n=+$('size').value,total=sum(draftCounts);
  const sizeValid=$('size').validity.valid;
  const custom=$('duration').value==='custom';
  $('customYears').hidden=!custom;
  const yearsValid=!custom||$('customYears').validity.valid;
  const seedValid=$('seed').checkValidity();
  const invalidRule=$('settings').querySelector('#gameRules input:invalid,#behavior input:invalid');
  const invalidCount=countRows.some(({number})=>!number.validity.valid);
  let message=en?total+' / '+n+' assigned':'已分配 '+total+' / '+n+' 国';
  if(!sizeValid)message=en?'Enter 2–100 nations.':'国家总数请填 2–100 的整数';
  else if(!yearsValid)message=en?'Enter 1–10,000 whole years.':'年数请填 1–10000 的整数';
  else if(!seedValid)message=en?'Enter a whole seed from 0 to 4294967295.':'种子请填 0–4294967295 的整数';
  else if(invalidCount)message=en?'Use nonnegative whole counts.':'策略国家数请填非负整数';
  else if(invalidRule)message=invalidRule.labels[0].textContent.trim()+(en?' · Enter a whole number from '+invalidRule.min+' to '+invalidRule.max:' 请填 '+invalidRule.min+' 至 '+invalidRule.max+' 的整数');
  else if(total>n)message=en?'Remove '+plural(total-n,'nation'):'超出 '+(total-n)+' 国，请减少分配';
  else if(total<n)message=en?plural(n-total,'nation')+' left':'还有 '+(n-total)+' 国未分配';
  $('apply').disabled=!sizeValid||invalidCount||total!==n||!!invalidRule||!yearsValid||!seedValid;
  const changed=ruleInputs.filter(f=>$('gameRules').contains(f)&&f.valueAsNumber!==defaultRules[f.name]).length;
  $('ruleStatus').textContent=$('gameRules').querySelector('input:invalid')?tr('输入有误'):changed?(en?changed+' changed':'已修改 '+changed+' 项'):tr('默认');
  $('sum').textContent=message;
  $('sum').className=!$('apply').disabled?'positive':sizeValid&&yearsValid&&seedValid&&!invalidCount&&!invalidRule&&total<n?'gold':'negative';
  $('even').disabled=$('clearCounts').disabled=!sizeValid;
  $('autoCounts').setAttribute('aria-pressed',autoBalance);
  $('manualCounts').setAttribute('aria-pressed',!autoBalance);
  $('autoCounts').disabled=!sizeValid;
  $('allocationHint').textContent=autoBalance?tr('调整一项，其余策略按比例分配。'):
    total<n?tr('把剩余国家分给任意策略。'):tr('先减少一种策略，再增加另一种。');
  countRows.forEach(({slider,number,share,minus,plus},i)=>{
    slider.disabled=number.disabled=!sizeValid;
    const count=draftCounts[i];
    minus.disabled=!sizeValid||!count;
    plus.disabled=!sizeValid||(autoBalance?count>=n:total>=n);
    slider.max=sizeValid?Math.max(n,count):100;
    slider.value=count;
    slider.style.setProperty('--fill',100*count/slider.max+'%');
    share.textContent=sizeValid?+(count*100/n).toFixed(1)+'%':'—';
    slider.setAttribute('aria-valuetext',(en?plural(count,'nation')+', ':count+' 国，占比 ')+share.textContent);
  });
  $('mix').innerHTML=sizeValid?draftCounts.map((count,i)=>'<i style="width:'+(100*count/n)+'%;background:'+strategyColors[i]+'"></i>').join(''):'';
}
function fillCounts(counts){
  editSource=null;
  draftCounts=counts;
  countRows.forEach(({number},i)=>number.value=counts[i]);
  checkSettings();
}
// Keep a stable ratio through a drag, repeated steps or multi-digit input.
// Rounding each intermediate result would gradually erase small strategies.
function editCounts(index,value){
  const n=+$('size').value;
  if(editSource?.index!==index)editSource={index,counts:draftCounts};
  const base=editSource.counts;
  if(index==='size')draftCounts=distribute(n,base);
  else draftCounts=allocateStrategy(n,base,index,value,autoBalance);
  countRows.forEach(({number},i)=>{
    if(number.valueAsNumber!==draftCounts[i])number.value=draftCounts[i];
  });
  checkSettings();
}
function fillWorld({counts,duration,rules}){
  $('size').value=sum(counts);
  $('duration').value=String(duration);
  if(!$('duration').value){$('duration').value='custom';$('customYears').value=duration}
  fillCounts(counts.slice());
  fillRules(rules);
  $('settings').querySelector('.settingsBody').scrollTop=0;
}
function currentWorldSettings(){
  return {counts:policyCounts(state),duration:state.duration,rules:state.rules};
}
function openSettings(simulation){
  $('settingsTitle').textContent=simulation?tr('模拟设定'):tr('世界设定');
  $('gameRules').open=false;
  autoBalance=true;
  $('apply').textContent=simulation?tr('应用设定'):tr('应用并重开');
  $('seed').valueAsNumber=simulation?batchConfig.seed:state.seed;
  fillWorld(simulation?batchConfig:currentWorldSettings());
  openDialog('settings');
}
function bindGuide(){
  const topics=$('rules').querySelector('[role="tablist"]');
  const tabs=[...topics.children];
  function selectTopic(tab){
    for(const item of tabs){
      const active=item===tab;
      item.setAttribute('aria-selected',active);
      item.tabIndex=active?0:-1;
      $(item.getAttribute('aria-controls')).hidden=!active;
    }
    $(tab.getAttribute('aria-controls')).scrollTop=0;
  }
  for(const tab of tabs)tab.onclick=()=>selectTopic(tab);
  topics.onkeydown=e=>{
    const index=tabs.indexOf(e.target);
    const next={ArrowUp:index-1,ArrowDown:index+1,ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:tabs.length-1}[e.key];
    if(next===undefined)return;
    e.preventDefault();
    const tab=tabs[(next+tabs.length)%tabs.length];
    selectTopic(tab);
    tab.focus();
  };
  $('help').onclick=()=>{
    for(const el of $('rules').querySelectorAll('[data-rule]')){
      const key=el.dataset.rule;
      el.textContent=combatKeys.includes(key)?signed(state.rules[key]):state.rules[key];
    }
    selectTopic(state.king?$('kingTab'):$('observeTab'));
    openDialog('rules');
  };
}
function bindControls(){
  $('review').onclick=$('endReview').onclick=review;
  $('play').onclick=()=>{running=!running;schedule()};
  $('next').onclick=step;
  $('restart').onclick=()=>restart(policyCounts(state));
  $('eventFilter').onchange=()=>updateFeed(true);
  document.querySelectorAll('.speeds button').forEach(button=>button.onclick=()=>{
    document.querySelector('.speeds .active').classList.remove('active');button.classList.add('active');
    speed=parseInt(button.textContent);dirty=true;schedule();
  });
  document.addEventListener('keydown',e=>{
    if(document.querySelector('dialog[open]')||['INPUT','SELECT'].includes(e.target.tagName))return;
    if(e.key==='Escape')selectCountry(-1);
    if(e.code==='Space'){e.preventDefault();$('play').click()}
    if(e.key==='ArrowRight'){e.preventDefault();step()}
  });
  document.querySelectorAll('dialog').forEach(dialog=>dialog.onclose=schedule);
  document.addEventListener('click',e=>{
    const close=e.target.closest('[data-close]'),target=e.target.closest('[data-id]');
    if(close)close.closest('dialog').close();
    if(target){
      if($('countries').open)$('countries').close();
      selectCountry(+target.dataset.id);
    }
  });
  $('lesson').onclick=()=>{
    $('rules').close();
    const world=createWorld([1,1,0,0,0,0],2,true);
    showWorld(world,world.nations.find(c=>c.strategy===0).id,2);
  };
  $('all').onclick=()=>{$('roster').innerHTML=ranked().map(countryRow).join('');openDialog('countries');$('roster').scrollTop=0};
}

function bindSettings(){
  $('counts').innerHTML=strategies.map(tr).map((name,i)=>
    '<div class="setting" style="--color:'+strategyColors[i]+'">'+
    '<button class="strategyName" aria-describedby="strategyHint'+i+'"><i>'+icon(strategyIcons[i],17)+'</i>'+name+'</button>'+
    '<small class="strategyHint" id="strategyHint'+i+'">'+tr(descriptions[i])+'</small>'+
    '<input type="range" min="0" step="1" aria-label="'+name+(en?' nations':'国家数')+'">'+
    '<span class="share"></span><div class="stepper">'+
    '<button aria-label="'+(en?'Decrease ':'减少')+name+'">'+icon('minus',15)+'</button>'+
    '<input type="number" inputmode="numeric" min="0" required aria-label="'+name+(en?' nations':'国家数')+'">'+
    '<button aria-label="'+(en?'Increase ':'增加')+name+'">'+icon('plus',15)+'</button></div></div>'
  ).join('');
  countRows=[...$('counts').children].map(row=>({
    slider:row.querySelector('input[type=range]'),
    number:row.querySelector('input[type=number]'),share:row.querySelector('.share'),
    minus:row.querySelector('.stepper button'),plus:row.querySelector('.stepper button:last-child')
  }));
  $('forgiveRule').style.setProperty('--color',strategyColors[strategies.indexOf('宽容以待')]);
  $('ruleFields').innerHTML=ruleGroups.map(([group,hint,labels])=>
    '<div class="ruleGroup"><h4>'+tr(group)+'</h4><p>'+tr(hint)+'</p><div class="ruleGrid">'+
    Object.entries(labels).map(([key,label])=>
      '<label>'+tr(label)+'<input name="'+key+'" type="number" min="'+(combatKeys.includes(key)?-100:0)+'" max="100" required></label>'
    ).join('')+'</div></div>').join('');
  ruleInputs=[...$('settings').querySelectorAll('input[name]')];
  $('gameRules').oninput=$('behavior').oninput=checkSettings;
  countRows.forEach(({slider,number,minus,plus},i)=>{
    minus.onclick=()=>editCounts(i,draftCounts[i]-1);
    plus.onclick=()=>editCounts(i,draftCounts[i]+1);
    slider.oninput=number.oninput=({target})=>{
      if(!target.validity.valid)return checkSettings();
      editCounts(i,target.valueAsNumber);
    };
    number.onblur=()=>{
      if(!number.validity.valid){number.value=draftCounts[i];checkSettings()}
    };
  });
  $('size').oninput=()=>{
    if(!autoBalance)editSource=null;
    if(autoBalance&&$('size').validity.valid)editCounts('size');
    else checkSettings();
  };
  $('autoCounts').onclick=()=>{
    if(autoBalance)return;
    autoBalance=true;
    fillCounts(distribute(+$('size').value,draftCounts));
  };
  $('manualCounts').onclick=()=>{autoBalance=false;editSource=null;checkSettings()};
  $('clearCounts').onclick=()=>{
    autoBalance=false;
    fillCounts(strategies.map(()=>0));
  };
  $('gameRules').ontoggle=()=>{
    if($('gameRules').open)$('gameRules').scrollIntoView({block:'start'});
  };

  bindSettingsActions();
}
function bindSettingsActions(){
  $('setup').onclick=()=>openSettings(false);
  $('batchSetup').onclick=()=>openSettings(true);
  $('newSeed').onclick=()=>{
    $('seed').valueAsNumber=randomSeed();
    checkSettings();
  };
  $('resetSettings').onclick=()=>{autoBalance=true;fillWorld(defaultWorld)};
  $('duration').onchange=$('customYears').oninput=$('seed').oninput=checkSettings;
  $('even').onclick=()=>fillCounts(distribute(+$('size').value,strategies.map(()=>1)));
  $('apply').onclick=()=>{
    const duration=draftDuration(),rules=readRules(),seed=$('seed').valueAsNumber;
    $('settings').close();
    if(!$('experiment').open)return restart(draftCounts,rules,duration,seed);
    const next={counts:draftCounts,rules,duration,seed};
    if(seed!==batchConfig.seed||worldChanges(batchConfig,next).length)stopBatch();
    if(duration!==batchConfig.duration)$('turns').value=duration||defaultDuration;
    batchConfig=next;
    refreshBatch();
  };
}

function refreshLanguage(){
  setKingMode(!!state.king);
  selectCountry(selected,true);
  $('links').title=tr(showLinks?'隐藏关系线':'显示关系线');
  bindSettings();
  if(typeof bindExperiments==='function'&&batchHistory.length)showBatchResults(selectedBatch);
  updateBatchLabel();
  schedule();
}
function updateBatchLabel(loaded=document.readyState==='complete'){
  const failed=$('batch').disabled&&loaded;
  $('batch').title=failed?tr('多局模拟和复盘实验加载失败，请刷新页面重试'):tr('多局模拟');
  $('batch').querySelector('span').textContent=failed?tr('模拟加载失败'):tr('多局模拟');
}
// This deferred script runs after the core scripts and before the optional experiments.
// Nothing should receive input until the map has a world to display.
function startGame(){
  const notice=document.getElementById('startup');
  if(typeof bindLanguage!=='function'){
    notice.textContent='游戏文件加载失败。请刷新页面，或检查离线文件是否完整。';
    return;
  }
  if(typeof createEngine!=='function'||typeof planScenes!=='function'||typeof bindKing!=='function'||
     typeof makeTabletop!=='function'||typeof makeAtlas!=='function'||typeof ruleGroups==='undefined'){
    notice.textContent=tr('游戏文件加载失败。请刷新页面，或检查离线文件是否完整。');
    return;
  }
  document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));
  resize();
  restart(initialCounts);
  bindMapControls();
  bindControls();
  bindGuide();
  bindSettings();
  bindKing();
  new ResizeObserver(()=>{resize();dirty=true}).observe(canvas);
  requestAnimationFrame(animate);
  document.querySelector('header').inert=document.querySelector('main').inert=false;
  notice.hidden=true;
  document.addEventListener('DOMContentLoaded',()=>updateBatchLabel(true));
}
startGame();
