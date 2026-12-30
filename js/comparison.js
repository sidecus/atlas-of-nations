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
    if(a!==b)changes.push(label+' '+a+' → '+b);
  }
  compare('游戏年限',before.duration||'无限',after.duration||'无限');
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
  if(before.runs!==after.runs)changes.push('模拟局数 '+before.runs+' → '+after.runs);
  if(before.turns!==after.turns)changes.push('每局年数 '+before.turns+' → '+after.turns);
  if(before.seed!==after.seed)changes.push('随机种子 '+before.seed+' → '+after.seed);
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
  // Keep the changes even after the preceding run drops out of the table.
  const changes=previous?runChanges(previous,config):[];
  const main=changes[0]?.startsWith('随机种子')?'更换种子':changes[0];
  const label=main?(main+(changes.length>1?' 等':'')):(previous?'设定相同':'初始设定');
  history.push({...config,rows,number:(previous?.number??0)+1,changes,label});
  if(history.length>3)history.shift();
}
function predictionResult(run){
  const row=run.rows.find(r=>r.i===run.prediction);
  if(!row)return '';
  const rank=1+run.rows.filter(r=>r.average>row.average).length;
  const tie=run.rows.some(r=>r!==row&&r.average===row.average);
  const gap=run.rows[0].average-row.average;
  const message=rank===1?'，猜中了！':'，距离第一名还差 '+(formatAverage(gap)||'不足 0.01')+' 点。';
  return '<p class="guessResult">第 '+run.number+' 次预测 · 「'+strategies[row.i]+'」的平均国力值'+(tie?'并列':'')+'第 '+rank+' 名'+message+'</p>';
}
function resultsTable(history,selected=history.length-1,mode='average'){
  const current=history[selected];
  const wins=mode==='wins';
  const headers=history.map(({number,label},index)=>{
    const active=index===selected;
    return '<th scope="col"'+(active?' aria-sort="descending"':'')+'><button data-run="'+index+'">'+
      '第'+number+'次'+(active?' ↓':'')+'<small>'+label+'</small>'+(wins?'<small>共 '+history[index].runs+' 局</small>':'')+'</button></th>';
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
    return '<tr'+(prediction?' class="predicted"':'')+'><td style="color:'+mixColors[i]+'">'+strategies[i]+(prediction?'<small class="gold">你的预测</small>':'')+'<small>样本 '+(rows[selected]?.n??0)+'</small></td>'+cells+'</tr>';
  }).join('');
  const hint=history.length>1?' · 点击列标题排序，小字为相邻两次之差':'';
  const explanation=wins?'每局平均国力值最高的策略获胜。并列第一各记 1 胜，总胜数可能超过局数。'+
    (history.some(r=>r.runs!==current.runs)?'局数不同时不比较胜数变化。':''):'';
  const details=current.changes.length&&current.label!==current.changes[0]?
    '<p class="comparison">与第 '+(current.number-1)+' 次相比　'+current.changes.join(' · ')+'</p>':'';
  return predictionResult(current)+(explanation?'<p>'+explanation+'</p>':'')+'<p>'+(wins?'获胜局数':'平均国力值')+hint+'</p><table><thead><tr><th>策略<small>第 '+current.number+' 次</small></th>'+headers+
    '</tr></thead><tbody>'+body+'</tbody></table><p>第 '+current.number+' 次 · '+current.runs+' 局，每局最多 '+current.turns+' 年 · 种子 '+current.seed+'</p>'+details;
}
