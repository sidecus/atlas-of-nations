"use strict";
function experimentPlan(s,{best,ranked},copyIndex=null,percent=0){
  const counts=strategies.map(()=>0);
  for(const i of s.openingStrategies)counts[i]++;
  const base={counts,rules:s.rules,duration:s.duration,turns:s.duration||defaultDuration,seed:s.seed,runs:100};
  const worldAnswers=[tr('升高'),tr('降低'),tr('不变')];
  if(copyIndex!==null){
    const id=copyIndex,old=counts[id],name=strategies[id];
    const options=[50,90,100].map(p=>({p,n:Math.round(s.n*p/100)}));
    for(const opt of options)opt.disabled=opt.n<=old||(opt.p<100&&opt.n===s.n);
    const choice=options.find(o=>!o.disabled&&o.p===percent)||options.find(o=>!o.disabled);
    if(!choice)return {options,question:en?'Every nation already started with '+tr(name)+'. Try changing the error rate.':'开局时所有国家都已采用「'+name+'」，试试改变误会概率吧。'};
    const variant={...base,counts:allocateStrategy(s.n,counts,id,choice.n,true)};
    const question=en?`If the number of nations using ${tr(name)} rises from ${old} to ${choice.n}, what happens to average power across all nations?`:'如果采用「'+name+'」的国家从 '+old+' 国增加到 '+choice.n+' 国，所有国家的平均国力值会怎样？';
    return {base,variant,options,choice,id,question,answers:worldAnswers,kind:'copy',
      labels:en?[old,choice.n].map(n=>plural(n,'nation')):[old+' 国采用',choice.n+' 国采用']};
  }
  const chance=s.rules.randomChance,next=chance<=90?chance+10:chance-10;
  const variant={...base,rules:{...s.rules,randomChance:next}};
  const kind=ranked.length===1||s.edited?'world':best.length>1?'tie':'leader';
  const change=en?`If the error rate changes from ${chance}% to ${next}%, `:'如果把误会概率从 '+chance+'% '+(next>chance?'提高到 ':'降低到 ')+next+'%，';
  const question=change+(en?(kind==='world'?'what happens to average power across all nations?':
    kind==='tie'?'will the strategies tied for first stay tied?':`will ${tr(best[0].name)} rank first in average power over 100 games?`):kind==='world'?'所有国家的平均国力值会怎样？':
    kind==='tie'?'本局并列第一的策略还会同分吗？':'「'+best[0].name+'」在 100 局中的平均国力值能排第一吗？');
  const answers=kind==='world'?worldAnswers:kind==='tie'?[tr('仍然同分'),tr('分出高下')]:[tr('能排第一'),tr('排不到第一')];
  return {base,variant,kind,question,answers,leaders:best.map(r=>r.i),
    labels:en?[chance,next].map(n=>'Error rate '+n+'%'):['误会 '+chance+'%','误会 '+next+'%']};
}
function experimentOutcome(plan,before,after){
  const average=rows=>sum(rows.map(r=>r.totalHP))/sum(rows.map(r=>r.n));
  const old=average(before),now=average(after);
  const change=(a,b)=>formatAverage(a)+' → '+formatAverage(b)+(en?'':' 点')+
    (a!==b&&formatAverage(a)===formatAverage(b)?(en?' (less than 0.01 apart)':'（相差不到 0.01 点）'):'');
  const world=en?'Average power across all nations · '+change(old,now)+'.':'所有国家平均国力值 '+change(old,now)+'。';
  const score=(rows,i)=>rows.find(r=>r.i===i).average;
  let answer=now>old?0:now<old?1:2,detail=world;
  if(plan.kind==='copy'){
    const {id}=plan;
    detail=en?world+' Average for '+tr(strategies[id])+' · '+change(score(before,id),score(after,id))+'.':world+'「'+strategies[id]+'」平均国力值 '+change(score(before,id),score(after,id))+'。';
  }else if(plan.kind==='leader'){
    const id=plan.leaders[0];
    const rank=rows=>1+rows.filter(r=>r.average>score(rows,id)).length;
    answer=rank(after)===1?0:1;
    const top=after.filter(r=>r.average===after[0].average).map(r=>tr(r.name)).join(en?', ':'、');
    const movement=rank(before)===rank(after)?'stayed at rank '+rank(after):'moved from rank '+rank(before)+' to rank '+rank(after);
    detail=en?`${tr(strategies[id])} ${movement}. First place · ${top}.`:'「'+strategies[id]+'」在原设定下排第 '+rank(before)+' 名，改变后排第 '+rank(after)+' 名。新设定下第一名是'+top+'。';
  }else if(plan.kind==='tie'){
    const values=plan.leaders.map(i=>score(after,i));
    answer=new Set(values).size===1?0:1;
    detail=en?'After the change, '+plan.leaders.map((i,j)=>tr(strategies[i])+' averaged '+formatAverage(values[j])).join(', ')+'.':'改变后，'+plan.leaders.map((i,j)=>strategies[i]+' '+formatAverage(values[j])+' 点').join('，')+'。';
  }
  return {answer,detail};
}
function setupExperiments(report){
  const select=$('copyStrategy');
  select.innerHTML=report.best.map(r=>'<option value="'+r.i+'">'+tr(r.name)+'</option>').join('');
  select.value=report.best[0].i;
  $('copyChoice').hidden=report.best.length===1;
  function choose(copy,percent){
    const plan=experimentPlan(state,report,copy?+select.value:null,percent);
    $('testCopy').setAttribute('aria-pressed',copy);
    $('testChance').setAttribute('aria-pressed',!copy);
    $('copyOptions').hidden=!copy;
    $('nextExperiment').textContent=plan.question;
    if(copy){
      $('shares').innerHTML=plan.options.map(({p,n,disabled})=>'<button data-share="'+p+'" aria-pressed="'+(plan.choice?.p===p)+'"'+
        (disabled?' disabled':'')+'>'+(p===100?(en?'All':'全部'):(n*100===state.n*p?'':en?'≈':'约')+p+'%')+' · '+(en?plural(n,'nation'):n+' 国')+'</button>').join('');
    }
    $('labStart').disabled=!plan.variant;
    $('labGuess').innerHTML='';
    $('labNote').textContent='';
    if(!plan.variant)return;
    $('labNote').textContent=en?`Guess if you like. Each group plays the same 100 maps for up to ${plural(plan.base.turns,'year')} each.`+
      (state.edited?' Using the starting strategy mix.':''):'可先猜一猜。相同地图各跑 100 局，每局最多 '+plan.base.turns+' 年。'+
      (state.edited?'沿用开局策略分配。':'');
    let guess=null;
    $('labGuess').innerHTML=plan.answers.map((a,i)=>'<button data-guess="'+i+'" aria-pressed="false">'+a+'</button>').join('');
    $('labGuess').onclick=e=>{
      const button=e.target.closest('[data-guess]');
      if(!button)return;
      guess=guess===+button.dataset.guess?null:+button.dataset.guess;
      for(const b of $('labGuess').children)b.setAttribute('aria-pressed',+b.dataset.guess===guess);
    };
    $('labStart').onclick=()=>startExperiment(plan,guess);
  }
  $('testChance').onclick=()=>choose(false);
  $('testCopy').onclick=select.onchange=()=>choose(true);
  $('shares').onclick=e=>{
    const button=e.target.closest('[data-share]');
    if(button)choose(true,+button.dataset.share);
  };
  choose(false);
}
function startExperiment(plan,guess){
  const {base,variant,answers,labels,kind}=plan;
  $('guidedTitle').textContent=kind==='copy'?tr('如果人人都这样'):tr('改变误会概率');
  $('guidedQuestion').textContent=plan.question+(guess===null?'':en?' Your prediction · '+answers[guess]:'  你的预测是「'+answers[guess]+'」。');
  $('guidedAnswer').hidden=$('guidedMetric').hidden=$('guidedResults').hidden=true;
  $('guidedBack').textContent=en?'Stop and return to recap':'停止实验，返回复盘';
  $('guided').onclose=()=>{stopBatch();schedule()};
  openDialog('guided');
  $('guided').scrollTop=0;
  runBatch(base,variant,([before,after])=>{
    const {answer,detail}=experimentOutcome(plan,before,after);
    const verdict=guess===null?tr('实验结果'):guess===answer?tr('猜中了！'):tr('结果和预测不同');
    const prompt=kind==='copy'?tr('对第一名有利的做法，对大家也有利吗？'):
      kind==='world'?tr('误会会把合作变成交战，也可能让冲突停止。你能想到一个例子吗？'):tr('哪种策略的平均国力值变化最大？为什么？');
    $('guidedAnswer').innerHTML='<strong class="gold">'+verdict+' · '+answers[answer]+'</strong><p>'+detail+'</p><p>'+prompt+'</p>';
    $('guidedAnswer').hidden=$('guidedMetric').hidden=$('guidedResults').hidden=false;
    $('guidedBack').textContent=tr('返回复盘');
    const history=[base,variant].map((config,i)=>({...config,rows:i?after:before,number:i+1,label:labels[i],changes:[]}));
    let selected=1,mode='average';
    function render(){
      for(const b of $('guidedMetric').children)b.setAttribute('aria-pressed',b.dataset.view===mode);
      $('guidedResults').innerHTML=resultsTable(history,selected,mode);
    }
    $('guidedMetric').onclick=e=>{
      const button=e.target.closest('[data-view]');
      if(button){mode=button.dataset.view;render()}
    };
    $('guidedResults').onclick=e=>{
      const button=e.target.closest('[data-run]');
      if(!button)return;
      selected=+button.dataset.run;
      render();
      $('guidedResults').querySelector('[data-run="'+selected+'"]').focus({preventScroll:true});
    };
    render();
  });
}

let batchJob=0,batchConfig;
const batchHistory=[];
let batchMetric='average',selectedBatch=0;
function showBatchResults(index=batchHistory.length-1,mode=batchMetric){
  selectedBatch=index;
  batchMetric=mode;
  $('batchMetric').hidden=false;
  $('byAverage').setAttribute('aria-pressed',mode==='average');
  $('byWins').setAttribute('aria-pressed',mode==='wins');
  $('results').innerHTML=resultsTable(batchHistory,index,mode);
}
const workers=[];
function stopBatch(){
  for(const w of workers)w.terminate();
  workers.length=0;
  batchJob++;
  $('run').disabled=$('runs').disabled=$('turns').disabled=$('prediction').disabled=false;
  $('batchStatus').textContent='';
}
function refreshBatch(){
  const {counts,rules,seed}=batchConfig;
  const guess=$('prediction'),before=guess.value;
  guess.innerHTML='<option value="">'+tr('先不预测')+'</option>'+strategies.map((name,i)=>
    counts[i]?'<option value="'+i+'">'+tr(name)+'</option>':'').join('');
  guess.value=counts[before]?before:'';
  $('configNote').textContent=en?`${sum(counts)} nations · ${ruleMode(rules)} rules · Error rate ${rules.randomChance}% · Forgiveness ${rules.forgiveness}%`:'每局 '+sum(counts)+' 国 · '+ruleMode(rules)+'规则'+
    ' · 误会概率 '+rules.randomChance+'% · 原谅概率 '+rules.forgiveness+'%';
  $('restartNote').hidden=!worldChanges(currentWorldSettings(),batchConfig).length;
  const lastResult=batchHistory.at(-1);
  const sameMaps=lastResult&&lastResult.seed===seed&&sum(lastResult.counts)===sum(counts);
  $('seedValue').textContent=tr('随机种子')+' '+seed;
  $('seedHint').textContent=!lastResult?tr('连续模拟沿用同一组地图'):sameMaps?tr('沿用上次地图'):tr('使用新地图');
  const next=batchInputs();
  const changes=lastResult&&next?runChanges(lastResult,next):[];
  $('nextChanges').textContent=changes.length?(en?'Next batch · ':'下次模拟　')+changes.join(' · '):'';
  $('nextChanges').hidden=!changes.length;
}
function batchInputs(){
  const runs=+$('runs').value,turns=+$('turns').value;
  const guess=$('prediction').value;
  const prediction=batchConfig.counts[guess]?Number(guess):null;
  if(runs&&turns&&$('runs').validity.valid&&$('turns').validity.valid)return {...batchConfig,runs,turns,prediction};
}
// A Blob avoids file:// restrictions on loading a separate worker script.
function batchWorkerSource(){
  return `"use strict";
const {runTrials}=(${createEngine.toString()})();
self.onmessage=e=>postMessage(runTrials(...e.data));`;
}
function runBatch(config,variant,onDone){
  const {runs,seed}=config;
  const dialog=$(variant?'guided':'experiment'),status=$(variant?'guidedStatus':'batchStatus');
  const token=++batchJob,seeds=trialSeeds(seed,runs);
  const totals=variant?[newStats(),newStats()]:[newStats()];
  const pending=new Set(seeds.keys());
  $('run').disabled=$('runs').disabled=$('turns').disabled=$('prediction').disabled=true;
  status.innerHTML='<p>'+(en?'Generating worlds…':'正在生成世界…')+'</p><progress max="'+runs+'" value="0"></progress>';
  const args=index=>[seeds[index],config,variant];
  function receive(index,partials){
    if(token!==batchJob||!dialog.open||!pending.delete(index))return;
    partials.forEach((partial,i)=>{
      mergeStats(totals[i],partial);
      countWins(totals[i],partial);
    });
    const done=runs-pending.size;
    status.querySelector('progress').value=done;
    status.querySelector('p').textContent=en?`${done} / ${runs} ${variant?'pairs':'games'} complete · Close to stop`:'已完成 '+done+' / '+runs+(variant?' 组对照':' 局')+' · 关闭窗口可中止';
    if(!pending.size){
      stopBatch();
      status.textContent='';
      onDone(totals.map(metrics));
    }
  }
  // Workers may finish out of order. Retry only missing trial indices locally.
  function fallback(){
    if(token!==batchJob)return;
    for(const w of workers)w.terminate();
    workers.length=0;
    function chunk(){
      if(token!==batchJob||!dialog.open)return;
      const index=pending.values().next().value;
      receive(index,runTrials(...args(index)));
      if(pending.size)setTimeout(chunk,0);
    }
    setTimeout(chunk,0);
  }
  if(!window.Worker){fallback();return}
  let url,started=0;
  function send(w){
    if(started>=runs||token!==batchJob||!workers.includes(w))return;
    const index=started++;
    w.onmessage=e=>{
      if(!workers.includes(w))return;
      receive(index,e.data);
      send(w);
    };
    w.postMessage(args(index));
  }
  try{
    url=URL.createObjectURL(new Blob([batchWorkerSource()],{type:'text/javascript'}));
    const count=Math.min(3,runs,Math.max(1,(navigator.hardwareConcurrency||2)-1));
    for(let i=0;i<count;i++){
      const w=new Worker(url);
      workers.push(w);
      w.onerror=()=>{if(workers.includes(w))fallback()};
      send(w);
    }
  }catch{fallback()}
  finally{if(url)URL.revokeObjectURL(url)}
}

function bindExperiments(){
  const notice=document.getElementById('startup');
  if(!notice.hidden){
    if(typeof tr==='function')notice.textContent=tr('游戏文件加载失败。请刷新页面，或检查离线文件是否完整。');
    return;
  }
  $('byAverage').onclick=()=>showBatchResults(selectedBatch,'average');
  $('byWins').onclick=()=>showBatchResults(selectedBatch,'wins');
  $('results').onclick=e=>{
    const button=e.target.closest('button[data-run]');
    if(!button)return;
    const index=Number(button.dataset.run);
    showBatchResults(index);
    $('results').querySelector('[data-run="'+index+'"]').focus({preventScroll:true});
  };
  $('experiment').onclose=()=>{
    stopBatch();
    const {counts,rules,duration}=batchConfig;
    if(worldChanges(currentWorldSettings(),batchConfig).length)restart(counts,rules,duration,state.seed);
    else schedule();
  };
  $('batch').onclick=()=>{
    const current=currentWorldSettings();
    if(current.duration!==batchConfig?.duration)$('turns').value=current.duration||defaultDuration;
    batchConfig={...current,seed:batchConfig?.seed??randomSeed()};
    refreshBatch();
    openDialog('experiment');
  };
  $('runs').oninput=$('turns').oninput=()=>{
    $('batchStatus').textContent='';
    refreshBatch();
  };
  $('run').onclick=()=>{
    const config=batchInputs();
    if(!config){
      $('batchStatus').textContent=en?'Enter whole numbers for games (1–1,000) and years (1–10,000).':'请输入 1 – 1000 的整数局数与 1 – 10000 的整数年数。';return;
    }
    runBatch(config,null,([rows])=>{
      recordResult(batchHistory,config,rows);
      showBatchResults();
      $('prediction').value='';
      refreshBatch();
    });
  };

  $('batch').disabled=false;
  $('batch').title=tr('多局模拟');
  if($('recap').open)setupExperiments(recapStats(state));
  $('lab').hidden=false;
}

bindExperiments();
