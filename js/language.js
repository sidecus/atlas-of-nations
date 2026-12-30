"use strict";
// Keep simulation data and worker results in their original language. Translate only for display.
const translations={
  "想想之列国志 · 外交与生存模拟":"Atlas of Nations · Diplomacy and Survival",
  "正在加载地图…":"Loading the map…",
  "想想之列国志":"Atlas of Nations",
  "年":"Year",
  "我要当国王":"Be King",
  "跳到下一次外交":"Next meeting",
  "返回观测":"Observe",
  "世界设定":"World settings",
  "多局模拟":"Simulations",
  "终局复盘":"Final recap",
  "随机选国":"Random nation",
  "存续":"Surviving",
  "同盟":"Alliance",
  "交战":"War",
  "互市友好":"Trade",
  "中立":"Neutral",
  "点击国家查看外交关系":"Select a nation to see its relations",
  "国力排行":"Power rankings",
  "全部国家 ›":"All nations ›",
  "国家":"Nation",
  "策略":"Strategy",
  "国力值":"Power",
  "外交纪事":"Diplomacy",
  "本局复盘":"Recap",
  "全部事件":"All events",
  "吞并":"Annexation",
  "世界":"World",
  "初次尝试 · 10 国 · 100 年":"Quick start · 10 nations · 100 years",
  "沿用世界设定":"Use world settings",
  "误会概率":"Error rate",
  "在地图上选":"Pick on map",
  "查看地图":"View map",
  "查看本次收益表":"Show payoffs for this meeting",
  "我方 / 对方":"You / Them",
  "对方示好":"They cooperate",
  "对方敌对":"They attack",
  "每格先看我方，再看对方。按实际行动结算，不含吞并。":"Your change in power comes first. Payoffs reflect actual moves and exclude annexation.",
  "示好":"Cooperate",
  "敌对":"Attack",
  "继续":"Continue",
  "下一次外交":"Next meeting",
  "国王复盘":"King’s recap",
  "继续观战":"Keep watching",
  "再当一次国王":"Play again",
  "结束这次执政？":"End your reign?",
  "返回之前的观测地图后，这次执政的进度将不会保留。":"You’ll return to your previous map and lose progress from this reign.",
  "继续当国王":"Keep ruling",
  "本局目标：最佳兵法":"Goal · Find the best strategy",
  "荣誉":"Award",
  "获胜者":"Winner",
  "成绩":"Result",
  "🔍 本局有趣的发现":"🔍 What happened?",
  "🧪 下一次实验":"🧪 Next experiment",
  "改变误会概率":"Change error rate",
  "如果人人都这样":"What if everyone did it?",
  "模仿":"Copy",
  "开始实验":"Run experiment",
  "策略排名、计分说明与领地转折":"Strategy rankings, scoring and conquests",
  "返回地图":"Back to map",
  "平均国力值":"Average power",
  "获胜局数":"Wins",
  "实验不会改变当前世界。":"Your current world stays the same.",
  "返回复盘":"Back to recap",
  "开局设置":"Starting conditions",
  "国家总数":"Nations",
  "游戏年限":"Duration",
  "100 年":"100 years",
  "200 年":"200 years",
  "500 年":"500 years",
  "1000 年":"1000 years",
  "无限":"Unlimited",
  "自定义":"Custom",
  "随机种子":"Seed",
  "换一个":"New seed",
  "策略分配":"Strategy mix",
  "自动平衡":"Auto-balance",
  "手动分配":"Manual",
  "平均分配":"Split evenly",
  "清空分配":"Clear all",
  "外交行为":"Diplomacy",
  "外交误会":"Misunderstanding",
  "宽容以待":"Forgiving",
  "原谅概率":"Forgiveness",
  "国力值规则":"Power rules",
  "恢复默认设定":"Reset defaults",
  "应用并重开":"Apply & restart",
  "全部国家":"All nations",
  "世界设定已更改，退出多局模拟后将自动重开世界。":"World settings have changed. Closing Simulations will restart the world.",
  "模拟局数":"Games",
  "每局年数":"Years per game",
  "猜一猜，哪种策略的平均国力值最高？":"Which strategy will have the highest average power?",
  "模拟设定":"Simulation settings",
  "开始模拟":"Run",
  "点击「开始模拟」比较各策略的平均国力值。":"Select Run to compare average power across strategies.",
  "观测指南":"How to play",
  "第一课 · 如果明年还会见面？":"Lesson one · What if we meet again?",
  "重开为两国实验":"Start two-nation lesson",
  "观察列国":"Watching the world",
  "外交与记忆":"Diplomacy and memory",
  "初次相遇或对方上次示好时，自己也示好。对方上次敌对时，有":"Cooperate at the first meeting and after the neighbor cooperates. After an attack, there’s a",
  "% 的机会原谅对方并示好，否则反击。原谅概率为 0% 时和「以牙还牙」一样，100% 时和「始终友善」一样。":"% chance of forgiving and cooperating. Otherwise, strike back. At 0% this works like Tit for Tat. At 100% it works like Friendly.",
  "记仇到底":"Grudger",
  "对从未攻击过自己的邻国示好。只要对方曾对自己敌对过一次，即使后来示好，也会一直反击。各国分别记住每个邻国的实际行动，切换策略后仍保留记忆。":"Cooperate until a neighbor attacks. From then on, always attack that neighbor, even if they later cooperate. Each nation remembers actual moves separately for each neighbor, even when it changes strategy.",
  "外交误会 · 误会概率":"Misunderstandings · Error rate",
  "行动与国力值":"Moves and power",
  "行动":"Move",
  "国力值变化":"Change in power",
  "双方各 +":"Each +",
  "缔结同盟":"Form alliance",
  "续盟":"Renew alliance",
  "主动攻击":"Attack first",
  "发难方":"Attacker",
  "遭受攻击":"Under attack",
  "受攻方":"Defender",
  "双方交战（互相敌对）":"Both attack",
  "双方各":"Each",
  "成功吞并":"Annex a nation",
  "胜方 +":"Winner +",
  "及剩余国力值奖励":"plus a share of remaining power",
  "吞并与共存":"Annexation and coexistence",
  "交战后较弱一方国力值 ≤":"After a battle, if the weaker nation’s power is at or below",
  "时有":"it has a",
  "% 概率被吞并，归零必被吞并。平手随机决定强弱。胜方接收全部领地，恢复":"% chance of being annexed. At zero, annexation is certain. Ties are broken at random. The winner takes all the land and gains",
  "点国力值，另加败方战后剩余国力值的":"power plus",
  "%（四舍五入），胜方至少保留 1 点国力值。吞并后立即按新边界更新邻国。":"% of the loser’s remaining power, rounded to the nearest point. The winner keeps at least 1 power. Borders and neighbors update immediately.",
  "游戏年限与胜负":"Duration and victory",
  "博弈小实验 · 下一次还会见面吗？":"Game theory · Will we meet again?",
  "第一次相遇 · 收益表":"First meeting · Payoff table",
  "我的选择":"Your move",
  "邻国示好":"They cooperate",
  "邻国敌对":"They attack",
  "下一次实验":"Next experiment",
  "ATLAS OF NATIONS":"DIPLOMACY & SURVIVAL",
  霜原:"Frostlea",云泽:"Cloudfen",溪岚:"Brookveil",赤岩:"Redcrag",碧潮:"Jadewave",
  苍岚:"Bluehaze",星汀:"Starbank",晴沙:"Sunstrand",暮松:"Duskpine",潮谷:"Tidevale",
  松庭:"Pinehall",澄湾:"Clearbay",月港:"Moonport",金崖:"Goldcliff",雾砾:"Mistrock",
  青涟:"Tealrill",风屿:"Windisle",寒汀:"Icebank",晴麓:"Sunhill",落霞:"Glowfall",
  岚谷:"Mistvale",朔林:"Northfir",岛岚:"Isleveil",青藤:"Greenivy",锦汀:"Silkbank",
  永昼:"Daysky",沧溟:"Deepsea",雨庭:"Rainhall",玄汀:"Darkbank",鹤鸣:"Cranesong",
  烟罗:"Smokelace",晓岚:"Dawnveil",芦湾:"Reedbay",星潭:"Starpool",凌霄:"Skyspire",
  夜阑:"Nightfall",碧渊:"Jadepool",晨屿:"Dawnisle",云阶:"Cloudstep",浮光:"Gleam",
  弦月:"Crescent",流云:"Skyflow",紫苔:"Mauvemoss",银湾:"Silverbay",远岫:"Farpeak",
  雾湾:"Mistbay",雪岭:"Snowpeak",霁原:"Fairlea",云汀:"Cloudbank",晨潮:"Dawntide",
  松渡:"Pineford",泉岚:"Wellmist",芦庭:"Reedhall",星涧:"Starrill",玉汀:"Jadebank",
  青崖:"Ivycrag",镜潭:"Glassmere",潮岬:"Tidecape",苍杉:"Bluefir",夏汀:"Sunbank",
  萤泽:"Glowfen",晴岫:"Sunpeak",望潮:"Tidewatch",鹤汀:"Cranebank",烟雨:"Rainveil",
  玄霜:"Darkfrost",晓汀:"Dawnbank",云瀑:"Skyfalls",白露:"Dewdrop",萤谷:"Glowvale",
  暮岭:"Duskhill",长风:"Farwind",雨岬:"Raincape",竹汀:"Canebank",澜屿:"Waveisle",
  雪庭:"Snowhall",苔原:"Mosslea",玉岬:"Jadecape",星罗:"Starfield",泉屿:"Wellisle",
  月苔:"Moonmoss",翠谷:"Jadevale",绿汀:"Leafbank",霜湖:"Frostmere",霞湾:"Glowbay",
  雾涧:"Mistrill",赤涟:"Redwave",凌波:"Wavecrest",锦岚:"Silkveil",琥岩:"Amberock",
  潮庭:"Tidehall",银涧:"Silverill",暮湾:"Duskbay",松雪:"Snowpine",蓬羽:"Plume",
  桃汀:"Rosebank",晨溪:"Dawnrill",宁岫:"Stillpeak",风潭:"Windpool",琼屿:"Gemisle",
  "暂停（空格）":"Pause (Space)", "单步推进（→）":"Advance one year (→)", 模拟速度:"Simulation speed",
  随机重开:"Restart with a new seed", 玩法与规则:"How to play", "正在加载多局模拟…":"Loading simulations…",
  "世界地图，点击国家查看详情，滚轮缩放，拖动平移":"World map. Select a nation for details, scroll to zoom and drag to pan.",
  中立时不连线:"Neutral nations have no links", 隐藏关系线:"Hide links", 显示关系线:"Show links",
  放大:"Zoom in", 地图复位:"Reset map", 缩小:"Zoom out", 筛选事件:"Filter events",
  关闭:"Close", 关闭国王复盘:"Close king’s recap", 关闭复盘:"Close recap", 本局荣誉:"Awards",
  选择实验:"Choose an experiment", 选择并列策略:"Choose a tied strategy", 采用比例:"Share of nations",
  "猜一猜（可选）":"Make a prediction (optional)", 关闭实验:"Close experiment",
  实验比较方式:"Experiment metric", 自定义年数:"Custom years", 分配方式:"Allocation mode", 比较方式:"Comparison metric",
  始终友善:"Friendly", 始终敌对:"Hostile", 以牙还牙:"Tit for Tat", 我行我素:"Random",
  每次都示好:"Always cooperate.", 每次都发起交战:"Always attack.",
  "初次示好，此后模仿对方上次行动":"Cooperate first, then copy this neighbor’s last move.",
  "示好与敌对各 50%":"Cooperate or attack with equal probability.",
  "初次示好，此后模仿对方上次的行动，但可能原谅对方":"Copy this neighbor’s last move, starting with cooperation. Sometimes forgive an attack.",
  "初次示好，永远反击曾攻击自己的邻国":"Cooperate until this neighbor attacks, then always attack them.",
  友好:"Friendly", 变更:"Change", 由你决定:"You decide", 未知:"Unknown", 领地:"Land",
  我的记录:"My log", 点击国家查看往来记录:"Select a nation to see its history",
  处理外交:"Decide", 查看结果:"See result", 取消选国:"Cancel", 策略未知:"Hidden strategy",
  "这张地图没有接壤的国家。请再试一次。":"No nations share a border. Try again.",
  "该国没有陆地邻国，请重新选择":"No land neighbors. Pick another nation.",
  "点击领土或国名，选择你的国家":"Select your nation on the map",
  查看国王复盘:"See king’s recap", 邻国的秘密:"Neighbors’ strategies", 外交往来:"Meetings",
  本国纪事:"Nation log", 已被吞并:"Annexed", 暂无相关事件:"No matching events",
  返回全局:"Overview", 单国策略:"Nation strategy", 外交关系:"Relations", 邻国:"Border", 未接触:"No contact",
  统一全境:"World united", 游戏结束:"Game over", 和平共存:"Lasting peace",
  暂无:"None", "🏆 最佳策略":"🏆 Best strategy", "👑 最强国家":"👑 Most power", "💰 领地最多":"💰 Most land",
  "🤝 最佳伙伴":"🤝 Best partner", "🕊️ 和平之邦":"🕊️ Most peaceful", 无正收益:"No net gain", 尚无互相示好:"No cooperation yet",
  默认:"Default", 应用设定:"Apply settings", 输入有误:"Invalid input",
  "调整一项，其余策略按比例分配。":"Change one count and the rest adjust proportionally.",
  "把剩余国家分给任意策略。":"Assign the remaining nations to any strategy.",
  "先减少一种策略，再增加另一种。":"Reduce one count before increasing another.",
  合作收益:"Cooperation rewards", "互相示好时，双方各自增加的国力值（0–100 点）。":"Power gained by each side when both cooperate (0–100).",
  交战得失:"War payoffs", "国力值变化（−100 至 100 点），正数增加，负数扣除。":"Power change from −100 to 100. Positive values add power and negative ones subtract it.",
  互攻时各方:"Both attack (each)", 吞并条件:"Annexation rules", "战后弱国的国力值 ≤ 门槛时可能被吞并，归零必被吞并。":"After battle, the weaker nation can be annexed at or below the threshold. At zero it always falls.",
  "国力值门槛（点）":"Power threshold", "吞并概率（%）":"Annexation chance (%)",
  吞并奖励:"Annexation rewards", "胜方除基础奖励外，还按比例获得败方剩余的国力值。":"The winner gains a base reward and a share of the loser’s remaining power.",
  "基础奖励（点）":"Base reward", "转化比例（%）":"Share (%)",
  更换种子:"New seed", 设定相同:"Same settings", 初始设定:"Initial settings", 先不预测:"No guess",
  连续模拟沿用同一组地图:"Batches reuse the same maps", 沿用上次地图:"Same maps", 使用新地图:"New maps",
  升高:"Higher", 降低:"Lower", 不变:"No change",
  仍然同分:"Still tied", 分出高下:"Different scores", 能排第一:"First", 排不到第一:"Below first",
  实验结果:"Result", "猜中了！":"Correct!", 结果和预测不同:"Different from your prediction",
  "对第一名有利的做法，对大家也有利吗？":"Does the winning strategy also help everyone else?",
  "误会会把合作变成交战，也可能让冲突停止。你能想到一个例子吗？":"A mistake can start a war or end a conflict. Can you think of an example?",
  "哪种策略的平均国力值变化最大？为什么？":"Which strategy’s average power changed the most? Why?",
  "游戏文件加载失败。请刷新页面，或检查离线文件是否完整。":"Game files failed to load. Refresh or check your offline files.",
  "多局模拟和复盘实验加载失败，请刷新页面重试":"Simulations and recap experiments failed to load. Refresh to retry.",
  模拟加载失败:"Load failed"
};
const languageKey='atlas.language';
function preferredLanguage(){
  try{
    const saved=localStorage.getItem(languageKey);
    if(saved==='zh'||saved==='en')return saved;
  }catch{} // Some browsers disable storage on file URLs.
  const languages=navigator.languages?.length?navigator.languages:[navigator.language];
  return languages.map(tag=>tag.split('-')[0].toLowerCase()).find(code=>code==='zh'||code==='en')||'en';
}
let en=false;
function tr(text){return en?translations[text]??text:text}
function plural(n,word,pluralForm=word+'s'){return n+' '+(n===1?word:pluralForm)}

// Capture static text once, before the game inserts icons or builds dynamic lists.
// Updating text nodes preserves controls, selected options and live rule values.
function bindLanguage(){
  const labels=[];
  const walker=document.createTreeWalker(document.documentElement,NodeFilter.SHOW_TEXT);
  while(walker.nextNode()){
    const node=walker.currentNode,zh=node.data,key=zh.trim();
    const translation=node.parentElement.dataset.en??translations[key];
    if(translation)labels.push(()=>node.data=en?zh.replace(key,translation):zh);
  }
  for(const el of document.querySelectorAll('[title],[aria-label]')){
    for(const attr of ['title','aria-label']){
      const zh=el.getAttribute(attr);
      if(translations[zh])labels.push(()=>el.setAttribute(attr,tr(zh)));
    }
  }
  const button=document.getElementById('language');
  function render(){
    document.documentElement.lang=en?'en':'zh-CN';
    for(const update of labels)update();
    button.title=en?'切换到中文':'Switch to English';
    button.setAttribute('aria-label',button.title);
    button.lang=en?'zh-CN':'en';
    button.querySelector('span').textContent=en?'中文':'EN';
  }
  en=preferredLanguage()==='en';
  render();
  button.onclick=()=>{
    en=!en;
    try{localStorage.setItem(languageKey,en?'en':'zh')}catch{}
    render();
    refreshLanguage();
  };
}

bindLanguage();
