"use strict";
// A reign runs in a fresh world. Keep the observer's map and clock intact.
let savedObserver;
function kingSettings(){
  const quick=$('kingWorld').value==='quick';
  const source=savedObserver?.state??state;
  return quick?{counts:distribute(10,initialCounts),duration:100,rules:defaultRules}:
    {counts:policyCounts(source),duration:source.duration||defaultDuration,rules:source.rules};
}
function prepareReign(){
  const config=kingSettings();
  $('kingChance').value=config.rules.randomChance;
  $('kingHint').textContent=en?`${sum(config.counts)} nations · ${plural(config.duration,'year')}. A misunderstanding reverses a move. Try 0% first, then 5%. Your original map will be saved.`:sum(config.counts)+' 国 · '+config.duration+' 年。误会会让行动反转。建议先试 0%，再试 5%。原观测地图会保留。';
  $('kingRandom').disabled=$('kingPick').disabled=false;
}
function setKingMode(active){
  for(const id of ['king','batch','setup','restart','lesson'])$(id).hidden=active;
  $('kingBar').hidden=$('leaveKing').hidden=!active;
  $('skip').hidden=!active;
  $('review').textContent=active?tr('我的记录'):tr('本局复盘');
  $('endReview').textContent=active?tr('国王复盘'):tr('终局复盘');
  $('hint').textContent=active?tr('点击国家查看往来记录'):tr('点击国家查看外交关系');
}
function startReign(random){
  if(!$('kingChance').reportValidity())return;
  const {counts,duration,rules}=kingSettings();
  const world=createWorld(counts,randomSeed(),true,{...rules,randomChance:+$('kingChance').value},duration);
  if(!world.alive.some(c=>c.neighbors.size)){
    $('kingHint').textContent=tr('这张地图没有接壤的国家。请再试一次。');
    return;
  }
  savedObserver??={state,atlas,selected,running,zoom,panX,panY,speed,filter:$('eventFilter').value};
  $('kingSetup').close();
  world.king={id:-1,finished:false};
  setKingMode(true);
  showWorld(world,-1,0);
  running=false;
  schedule();
  if(random)randomCrown();
}
function randomCrown(){
  const choices=state.alive.filter(c=>c.neighbors.size);
  takeCrown(choices[Math.floor(Math.random()*choices.length)].id);
}
function takeCrown(id){
  if(state.king?.id!==-1)return;
  if(!state.nations[id].neighbors.size){
    $('kingName').textContent=tr('该国没有陆地邻国，请重新选择');
    return;
  }
  beginReign(state,id);
  selectCountry(id);
  running=true;
  schedule();
}
function returnToObserver(){
  if(!savedObserver)return;
  for(const id of ['abdicate','kingReport'])if($(id).open)$(id).close();
  const old=savedObserver;
  savedObserver=null;
  ({state,atlas,running,zoom,panX,panY,speed}=old);
  document.querySelectorAll('.speeds button').forEach(b=>b.classList.toggle('active',parseInt(b.textContent)===speed));
  setKingMode(false);
  $('chooseRandom').hidden=true;
  $('review').disabled=false;
  scenes=[];sceneStart=null;
  constrain();
  selectCountry(old.selected);
  $('eventFilter').value=old.filter;
  updateFeed(true);
  schedule();
}
function updateKingBar(){
  const k=state.king,me=state.nations[k.id];
  $('kingBar').hidden=state.ended;
  $('kingName').textContent=me?tr(me.name)+(en?' · You':' · 我国'):tr('点击领土或国名，选择你的国家');
  $('kingPower').textContent=me?tr('国力值')+' '+me.hp:'';
  $('chooseRandom').hidden=!!me;
  $('skip').hidden=!me||k.finished;
  $('skip').textContent=k.pending?tr('处理外交'):k.result?tr('查看结果'):tr('跳到下一次外交');
  $('review').disabled=!me;
  $('review').textContent=k.finished?tr('国王复盘'):tr('我的记录');
  $('leaveKing').textContent=me?tr('返回观测'):tr('取消选国');
}
function moveText(action){
  return '<span class="'+(action===1?'positive':'negative')+'">'+tr(actions[action])+'</span>';
}
function actualHistory(entries,other,reveal){
  const rows=entries.map(r=>{
    const action=(actual,plan)=>moveText(actual)+(plan!==actual?(en?' (error)':'（误会）'):'');
    return '<tr><td>'+r.turn+(en?'':' 年')+'</td><td>'+action(r.mine,r.choice)+'</td><td>'+
      action(r.theirs,reveal?r.theirsPlanned:r.theirs)+'</td><td>'+signed(r.after[0]-r.before[0])+'</td></tr>';
  }).join('');
  return '<table class="kingHistory"><thead><tr><th>'+(en?'Year':'年份')+'</th><th>'+(en?'You':'我国')+'</th><th>'+tr(other.name)+
    '</th><th>'+(en?'Net gain':'我方得失')+'</th></tr></thead><tbody>'+rows+'</tbody></table>';
}
function openMeeting(){
  const k=state.king;
  const me=state.nations[k.id],result=k.result,other=k.pending?.other??state.nations[result.other];
  const history=k.log.filter(r=>r.other===other.id);
  const number=history.length+(result?0:1);
  const rel=relation(me.id,other.id)?.kind||0;
  $('visitNumber').textContent=era(state.turn)+(en?' · Meeting '+number:' · 第 '+number+' 次相遇');
  $('meetingTitle').textContent=en?(result?(me.dead?'Your nation was annexed':other.dead?'You annexed '+tr(other.name):
    result.renewal?'Alliance renewed':tr(relNames[result.kind])):'Meeting with '+tr(other.name)):
    result?(me.dead?'我国被吞并':other.dead?'吞并了'+other.name:
    result.renewal?'续盟':relNames[result.kind]):'与'+other.name+'的外交';
  $('delegates').innerHTML=[me,other].map((c,i)=>{
    const change=result?'<small>'+result.before[i]+' → </small>':'';
    const decision=result?moveText(i?result.theirs:result.mine)+'　'+signed(c.hp-result.before[i]):i?tr('策略未知'):tr('由你决定');
    return '<div><b class="row">'+shield(c,20)+tr(c.name)+(i?'':en?' · You':' · 我国')+'</b><div>'+change+'<strong>'+c.hp+'</strong>'+(en?' power':' 点')+'</div><div>'+decision+'</div></div>';
  }).join('');
  const last=history.at(-1);
  let note=en?(last?`Last time you chose ${tr(actions[last.mine])} and they chose ${tr(actions[last.theirs])}.`:'This is your first meeting.'):last?'上次我国'+actions[last.mine]+'，对方'+actions[last.theirs]+'。':'这是你们第一次相遇。';
  if(result){
    note=en?(result.choice!==result.mine?`A misunderstanding! You chose ${tr(actions[result.choice])}, but they saw ${tr(actions[result.mine])}.`:
      result.kind===3?'War broke out.':'You both cooperated.'):result.choice!==result.mine?'发生了误会！你选择了'+actions[result.choice]+'，对方看到的却是'+actions[result.mine]+'。':
      result.kind===3?'这次发生了冲突。':'你们都选择了示好。';
    if(me.dead||other.dead)note+=en?' Power includes annexation.':'国力值已计入吞并结算。';
  }else{
    note=en?tr(relNames[rel])+' · '+note+' What do you think they’ll do?':'当前关系 · '+relNames[rel]+'。'+note+'你觉得对方会怎么选？';
  }
  $('meetingNote').textContent=note;
  $('meetingHistory').innerHTML=history.length?
    '<h3>'+(en?'Recent meetings':'最近的相遇')+'</h3>'+actualHistory(history.slice(-5),other,false)+
      (history.length>5?'<details><summary>'+(en?'Earlier meetings ('+(history.length-5)+')':'更早的 '+(history.length-5)+' 次')+'</summary>'+actualHistory(history.slice(0,-5),other,false)+'</details>':''):'';
  $('kingPayoffs').hidden=!!result;
  $('kingPayoffs').open=false;
  if(!result){
    const r=state.rules,gain=rel===2?r.renew:rel===1?r.alliance:r.trade;
    const pair=(a,b)=>'<td>'+signed(a)+' / '+signed(b)+'</td>';
    $('payoffRows').innerHTML='<tr><td>'+tr('示好')+'</td>'+pair(gain,gain)+pair(r.defend,r.attack)+'</tr>'+
      '<tr><td>'+tr('敌对')+'</td>'+pair(r.attack,r.defend)+pair(r.mutual,r.mutual)+'</tr>';
  }
  $('kingChoices').hidden=!!result;
  $('kingContinue').hidden=!result;
  const lastTurn=me.dead||state.alive.length===1||(state.turn===state.duration&&k.remaining===0);
  $('returnPlay').textContent=lastTurn?tr('查看国王复盘'):tr('继续');
  $('skipAgain').hidden=lastTurn;
  if(!$('meeting').open)openDialog('meeting');
  $('meeting').scrollTop=0;
}
function giveOrder(choice){
  if(!decide(state,choice))return;
  if(state.events[0].kind===4)atlas.paint(selected);
  updateUI(true);
  startScenes();
  openMeeting();
}
function continueReign(skip){
  if(!state.king.result)return;
  $('meeting').close();
  state.king.result=null;
  running=true;
  tick(skip);
  schedule();
}
function royalLesson(s){
  const {log}=s.king;
  if(!log.length)return en?'You had no meetings. Try a nation with more neighbors.':'这次没有与邻国相遇。换一个邻国更多的国家试试？';
  const mistake=log.find(r=>r.theirs!==r.theirsPlanned);
  if(mistake&&en)return `In year ${mistake.turn}, ${tr(s.nations[mistake.other].name)} meant to choose ${tr(actions[mistake.theirsPlanned])}, but a misunderstanding turned that into ${tr(actions[mistake.theirs])}. What would you have done if you’d known?`;
  if(mistake)return era(mistake.turn)+'，'+s.nations[mistake.other].name+'原本想'+actions[mistake.theirsPlanned]+
    '，却因误会变成了'+actions[mistake.theirs]+'。如果当时知道真相，你会怎么做？';
  const last=new Map();
  for(const visit of log){
    const prior=last.get(visit.other),name=s.nations[visit.other].name;
    if(prior?.mine===3&&prior.theirs===1&&visit.theirs===3){
      if(en)return `In year ${prior.turn}, you attacked while ${tr(name)} cooperated. At your next meeting, they attacked you. Can their strategy explain why?`;
      return era(prior.turn)+'，'+name+'示好时你发起了攻击。下次相遇时，它也攻击了你。看一看它的策略，你能解释原因吗？';
    }
    last.set(visit.other,visit);
  }
  const friendly=log.filter(r=>r.mine===1&&r.theirs===1);
  if(en)return friendly.length?
    `You gained ${sum(friendly.map(r=>r.after[0]-r.before[0]))} power from ${plural(friendly.length,'meeting')} where both sides cooperated. Who would you like to work with again?`:
    'You never both cooperated. Looking at your neighbors’ strategies, who might cooperate first?';
  if(friendly.length)return '双方互相示好 '+friendly.length+' 次，我国从中获得 '+sum(friendly.map(r=>r.after[0]-r.before[0]))+' 点国力值。你最想继续和谁合作？';
  return '这次没有一次双方都示好。看看邻国的策略，和谁最有可能先达成合作？';
}
function showKingReport(){
  const k=state.king,me=state.nations[k.id],reveal=k.finished;
  if(!me)return;
  const rank=1+state.nations.filter(c=>c.hp>me.hp).length;
  const tied=state.nations.some(c=>c!==me&&c.hp===me.hp);
  const place=en?(me.dead?'Annexed by '+tr(state.nations[me.by].name):(tied?'Tied at ':'Rank ')+rank+' / '+state.n):
    me.dead?'被'+state.nations[me.by].name+'吞并':(tied?'并列':'')+'第 '+rank+' 名 / '+state.n+' 国';
  $('kingReportTitle').textContent=tr(me.name)+' · '+(reveal?tr('国王复盘'):tr('我的记录'));
  const reflection=reveal?royalLesson(state):en?'Look at how your neighbors treated you before deciding what to do next.':'先观察邻国怎样对待你，再决定下一次怎么做。';
  $('kingSummary').innerHTML='<p>'+era(k.endYear??state.turn)+(en?' · '+plural(k.log.length,'decision'):' · 你做了 '+k.log.length+' 次决定')+'</p>'+
    '<div class="line"><strong class="gold">'+place+'</strong><b>'+tr('国力值')+' '+initialHP+' → '+me.hp+'</b></div>'+
    '<p>'+reflection+'</p><h3>'+(reveal?tr('邻国的秘密'):tr('外交往来'))+'</h3>';
  const rows=[];
  for(const other of state.nations){
    if(other===me)continue;
    const visits=k.log.filter(r=>r.other===other.id);
    if(!visits.length)continue;
    const mistakes=visits.filter(r=>r.theirs!==r.theirsPlanned).length;
    const gain=sum(visits.map(r=>r.after[0]-r.before[0]));
    const secret=reveal?tr(strategies[other.strategy])+(en?' · '+plural(mistakes,'error'):' · 对方误会 '+mistakes+' 次'):tr('策略未知');
    rows.push('<details><summary>'+tr(other.name)+' · '+secret+'<br><small>'+(en?plural(visits.length,'meeting')+' · Your net gain '+signed(gain):'相遇 '+visits.length+' 次　我方净收益 '+signed(gain)+' 点')+'</small></summary>'+
      actualHistory(visits,other,reveal)+'</details>');
  }
  $('kingRecords').innerHTML=rows.join('')||(en?'<p>No meetings yet.</p>':'<p>还没有相遇记录。</p>');
  $('watchOn').hidden=!me.dead||state.ended;
  $('kingAgain').hidden=$('kingReturn').hidden=!reveal;
  $('kingReport').querySelector('.footer').hidden=!reveal;
  openDialog('kingReport');
  $('kingReport').scrollTop=0;
}
function bindKing(){
  $('king').onclick=()=>{
    $('kingWorld').value='quick';
    prepareReign();
    openDialog('kingSetup');
  };
  $('kingWorld').onchange=prepareReign;
  $('kingChance').oninput=()=>{$('kingPick').disabled=$('kingRandom').disabled=!$('kingChance').validity.valid};
  $('kingPick').onclick=()=>startReign(false);
  $('kingRandom').onclick=()=>startReign(true);
  $('chooseRandom').onclick=randomCrown;
  $('leaveKing').onclick=()=>{
    if(state.king.finished||state.king.id===-1)returnToObserver();
    else openDialog('abdicate');
  };
  $('confirmLeave').onclick=$('kingReturn').onclick=returnToObserver;
  $('kingAgain').onclick=()=>{
    $('kingReport').close();
    prepareReign();
    openDialog('kingSetup');
  };
  $('skip').onclick=()=>{
    if(state.king.pending||state.king.result)return openMeeting();
    tick(true);
  };
  $('offer').onclick=()=>giveOrder(1);
  $('strike').onclick=()=>giveOrder(3);
  $('returnPlay').onclick=()=>continueReign(false);
  $('skipAgain').onclick=()=>continueReign(true);
  $('watchOn').onclick=()=>{$('kingReport').close();running=true;schedule()};
}
