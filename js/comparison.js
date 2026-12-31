"use strict";
const ruleGroups=[
  ['合作收益','互相示好时，双方各自增加的国力值（0–100 点）。',{trade:'互市友好',alliance:'缔结同盟',renew:'续盟'}],
  ['交战得失','国力值变化（−100 至 100 点），正数增加，负数扣除。',{attack:'主动攻击',defend:'遭受攻击',mutual:'互攻时各方'}],
  ['吞并条件','战后弱国的国力值 ≤ 门槛时可能被吞并，归零必被吞并。',{threshold:'国力值门槛（点）',chance:'吞并概率（%）'}],
  ['吞并奖励','胜方除基础奖励外，还按比例获得败方剩余的国力值。',{bonus:'基础奖励（点）',conversion:'转化比例（%）'}]
];
function worldChanges(before,after){
  const changes=[];
  function compare(label,a,b){
    if(a!==b)changes.push(tr(label)+' '+a+' → '+b);
  }
  compare('游戏年限',before.duration||tr('无限'),after.duration||tr('无限'));
  compare('国家总数',sum(before.counts),sum(after.counts));
  strategies.forEach((name,i)=>compare(name,before.counts[i],after.counts[i]));
  const a=before.rules,b=after.rules;
  compare('误会概率',a.randomChance+'%',b.randomChance+'%');
  compare('原谅概率',a.forgiveness+'%',b.forgiveness+'%');
  for(const [,,labels] of ruleGroups){
    for(const [key,label] of Object.entries(labels))compare(label,a[key],b[key]);
  }
  return changes;
}
function runChanges(before,after){
  const changes=worldChanges(before,after);
  if(before.runs!==after.runs)changes.push(tr('模拟局数')+' '+before.runs+' → '+after.runs);
  if(before.turns!==after.turns)changes.push(tr('每局年数')+' '+before.turns+' → '+after.turns);
  if(before.seed!==after.seed)changes.push(tr('随机种子')+' '+before.seed+' → '+after.seed);
  return changes;
}
function trialSeeds(seed,runs){
  const rng=randomGenerator(seed);
  return Array.from({length:runs},()=>Math.floor(rng()*4294967296));
}
function countWins(stats,partial){
  // Count the leaders of this world before rounding, independent of batch totals.
  const rows=metrics(partial);
  for(const row of rows){
    const running=stats[row.i];
    running.wins=(running.wins??0)+Number(row.average===rows[0].average);
  }
}
function recordResult(history,config,rows){
  const previous=history.at(-1);
  // Retain just the previous settings so the comparison survives a language
  // switch even when the previous column has dropped out of the table.
  const baseline=previous&&{counts:previous.counts,rules:previous.rules,duration:previous.duration,
    seed:previous.seed,runs:previous.runs,turns:previous.turns};
  history.push({...config,rows,number:(previous?.number??0)+1,baseline});
  if(history.length>3)history.shift();
}
function describeRun(run){
  if(run.label)return run; // Guided experiments supply their own labels.
  const changes=run.baseline?runChanges(run.baseline,run):[];
  const main=changes[0]?.startsWith(tr('随机种子'))?tr('更换种子'):changes[0];
  const label=main?main+(changes.length>1?(en?' + more':' 等'):''):tr(run.baseline?'设定相同':'初始设定');
  return {...run,changes,label};
}
function batchNumber(n){return en?'Batch '+n:'第'+n+'次'}
function predictionResult(run){
  const row=run.rows.find(r=>r.i===run.prediction);
  if(!row)return '';
  const rank=1+run.rows.filter(r=>r.average>row.average).length;
  const tie=run.rows.some(r=>r!==row&&r.average===row.average);
  const gap=run.rows[0].average-row.average;
  if(en){
    const message=rank===1?'Correct!':(formatAverage(gap)||'Less than 0.01')+' behind first place.';
    return `<p class="guessResult">Batch ${run.number} · Your pick, ${tr(strategies[row.i])}, ${tie?'tied at':'ranked'} #${rank} by average power. ${message}</p>`;
  }
  const message=rank===1?'，猜中了！':'，距离第一名还差 '+(formatAverage(gap)||'不足 0.01')+' 点。';
  return '<p class="guessResult">第 '+run.number+' 次预测 · 「'+strategies[row.i]+'」的平均国力值'+(tie?'并列':'')+'第 '+rank+' 名'+message+'</p>';
}
function resultsTable(history,selected=history.length-1,mode='average'){
  history=history.map(describeRun);
  const current=history[selected];
  const wins=mode==='wins';
  const headers=history.map(({number,label},index)=>{
    const active=index===selected;
    return '<th scope="col"'+(active?' aria-sort="descending"':'')+'><button data-run="'+index+'">'+
      batchNumber(number)+(active?' ↓':'')+'<small>'+label+'</small>'+(wins?'<small>'+(en?plural(history[index].runs,'game'):'共 '+history[index].runs+' 局')+'</small>':'')+'</button></th>';
  }).join('');
  // Keep the original average ranking for predictions and switching back.
  const sorted=wins?current.rows.slice().sort((a,b)=>b.wins-a.wins):current.rows;
  const order=new Set(sorted.map(r=>r.i));
  for(const run of history)for(const row of run.rows)order.add(row.i);
  const body=[...order].map(i=>{
    const rows=history.map(run=>run.rows.find(r=>r.i===i));
    const cells=rows.map((row,index)=>{
      const active=index===selected;
      const old=rows[index-1];
      const comparable=row&&old&&(!wins||history[index].runs===history[index-1].runs);
      const delta=comparable?formatAverage(row[mode]-old[mode]):null;
      const color=delta>0?'positive':delta<0?'negative':'';
      const change=index?'<small class="'+color+'">'+(delta===null?'—':signed(delta))+'</small>':'';
      const width=active&&row?100*row[mode]/(wins?current.runs:sorted[0].average||1):0;
      const bar=active&&row?'<span class="track"><i style="width:'+width+'%"></i></span>':'';
      return '<td'+(active?' class="selected"':'')+'><strong>'+(row?formatAverage(row[mode]):'—')+'</strong>'+change+bar+'</td>';
    }).join('');
    const prediction=i===current.prediction;
    return '<tr'+(prediction?' class="predicted"':'')+'><td style="color:'+strategyColors[i]+'">'+tr(strategies[i])+(prediction?'<small class="gold">'+(en?'Your pick':'你的预测')+'</small>':'')+'<small>'+(en?'Sample ':'样本 ')+(rows[selected]?.n??0)+'</small></td>'+cells+'</tr>';
  }).join('');
  const hint=history.length>1?(en?' · Select a column to sort. Small numbers show the change from the previous batch.':' · 点击列标题排序，小字为相邻两次之差'):'';
  const explanation=wins?(en?'The strategy with the highest average power wins each game. Tied leaders each get one win, so total wins can exceed games played.'+
    (history.some(r=>r.runs!==current.runs)?' Win counts are compared only for batches of equal size.':''):'每局平均国力值最高的策略获胜。并列第一各记 1 胜，总胜数可能超过局数。'+
    (history.some(r=>r.runs!==current.runs)?'局数不同时不比较胜数变化。':'')):'';
  const details=current.changes.length&&current.label!==current.changes[0]?
    '<p class="comparison">'+(en?'Changes since batch '+(current.number-1)+' · ':'与第 '+(current.number-1)+' 次相比　')+current.changes.join(' · ')+'</p>':'';
  return predictionResult(current)+(explanation?'<p>'+explanation+'</p>':'')+'<p>'+(wins?tr('获胜局数'):tr('平均国力值'))+hint+'</p><table><thead><tr><th>'+tr('策略')+'<small>'+(en?batchNumber(current.number):'第 '+current.number+' 次')+'</small></th>'+headers+
    '</tr></thead><tbody>'+body+'</tbody></table><p>'+(en?`Batch ${current.number} · ${plural(current.runs,'game')} · up to ${plural(current.turns,'year')} each · Seed `:'第 '+current.number+' 次 · '+current.runs+' 局，每局最多 '+current.turns+' 年 · 种子 ')+current.seed+'</p>'+details;
}
