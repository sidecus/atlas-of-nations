"use strict";
function randomSeed(){return Math.floor(Math.random()*4294967296)}

// Keep the complete simulation self-contained so offline workers can use the same code.
function createEngine(){
  const strategies=['始终友善','始终敌对','以牙还牙','我行我素','宽容以待','记仇到底'];
  const defaultRules=Object.freeze({trade:3,alliance:4,renew:3,attack:5,defend:-3,mutual:-2,bonus:10,conversion:50,threshold:20,chance:45,
    randomChance:0,forgiveness:20});
  const initialCounts=[8,8,8,10,8,8];
  const descriptions=['每次都示好','每次都发起交战','初次示好，此后模仿对方上次行动','示好与敌对各 50%','初次示好，此后模仿对方上次的行动，但可能原谅对方','初次示好，永远反击曾攻击自己的邻国'];
  // Use fictional landscape names. Avoid real polities, historical aliases and political symbols.
  const names=`霜原 云泽 溪岚 赤岩 碧潮 苍岚 星汀 晴沙 暮松 潮谷
松庭 澄湾 月港 金崖 雾砾 青涟 风屿 寒汀 晴麓 落霞
岚谷 朔林 岛岚 青藤 锦汀 永昼 沧溟 雨庭 玄汀 鹤鸣
烟罗 晓岚 芦湾 星潭 凌霄 夜阑 碧渊 晨屿 云阶 浮光
弦月 流云 紫苔 银湾 远岫 雾湾 雪岭 霁原 云汀 晨潮
松渡 泉岚 芦庭 星涧 玉汀 青崖 镜潭 潮岬 苍杉 夏汀
萤泽 晴岫 望潮 鹤汀 烟雨 玄霜 晓汀 云瀑 白露 萤谷
暮岭 长风 雨岬 竹汀 澜屿 雪庭 苔原 玉岬 星罗 泉屿
月苔 翠谷 绿汀 霜湖 霞湾 雾涧 赤涟 凌波 锦岚 琥岩
潮庭 银涧 暮湾 松雪 蓬羽 桃汀 晨溪 宁岫 风潭 琼屿`.split(/\s+/);
  const relNames=['中立','友好','同盟','交战','吞并','变更'];
  const relColors=['#a6b6c6','#62edba','#78c8ff','#ff7974','#efc379','#bc9afc'];
  const actions=['','示好','','敌对'];
  const durations=[0,7,12,4];
  const sum=xs=>xs.reduce((a,b)=>a+b,0);
  const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
  function randomGenerator(seed){
    return ()=>{
      seed=(seed+0x6D2B79F5)|0;
      let x=Math.imul(seed^(seed>>>15),1|seed);
      x^=x+Math.imul(x^(x>>>7),61|x);
      return ((x^(x>>>14))>>>0)/4294967296;
    };
  }
  function distribute(n,weights){
    if(!sum(weights))weights=weights.map(()=>1);
    const total=sum(weights), exact=weights.map(w=>n*w/total), counts=exact.map(Math.floor);
    const order=counts.map((v,i)=>i).sort((a,b)=>(exact[b]-counts[b])-(exact[a]-counts[a]));
    for(let i=0,left=n-sum(counts);i<left;i++) counts[order[i]]++;
    return counts;
  }
  function allocateStrategy(n,counts,index,value,autoBalance=false){
    if(autoBalance){
      const count=clamp(value,0,n);
      const others=distribute(n-count,counts.filter((_,i)=>i!==index));
      others.splice(index,0,count);
      return others;
    }
    const next=counts.slice();
    const available=Math.max(0,n-sum(counts));
    next[index]=clamp(value,0,counts[index]+available);
    return next;
  }
  function shuffle(xs,rng){
    for(let i=xs.length-1;i>0;i--){
      const j=Math.floor(rng()*(i+1));
      [xs[i],xs[j]]=[xs[j],xs[i]];
    }
    return xs;
  }
  // Both the atlas and headless experiments sample the same land field.
  const W=1200,H=880;
  function landscape(seed){
    const rand=randomGenerator(seed^0xc4f7a), lut=Float32Array.from({length:65536},()=>rand()*2-1);
    function noise(x,y){
      let i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;
      a*=a*(3-2*a); b*=b*(3-2*b);
      let p=(i+256*j)&65535;
      return (lut[p]*(1-a)+lut[(p+1)&65535]*a)*(1-b)+(lut[(p+256)&65535]*(1-a)+lut[(p+257)&65535]*a)*b;
    }
    // Overlapping basins leave a central strait, peninsulas and offshore islands.
    const lobes=[
      [192,267,120,133],[365,229,189,121],[490,322,131,132],
      [308,385,209,144],[175,504,111,99],[432,511,148,116],
      [345,673,161,100],[168,704,77,57],[533,729,74,66],
      [764,202,123,109],[930,241,175,139],[806,364,161,144],
      [1040,424,97,145],[892,509,202,116],[755,631,126,152],
      [960,693,134,92],[594,565,58,60],[603,160,44,55]
    ].map(([x,y,w,h])=>[x+rand()*30-15,y+rand()*30-15,1/(w*w),1/(h*h),Math.min(w,h)/2]);
    function height(x,y){
      let d=-1000;
      for(let i=0;i<lobes.length;i++){
        const e=lobes[i],u=x-e[0],v=y-e[1];
        d=Math.max(d,(1-u*u*e[2]-v*v*e[3])*e[4]);
      }
      d+=noise(x/105,y/105)*49+noise(x/44,y/44)*29+noise(x/17,y/17)*16+noise(x/7,y/7)*8+noise(x/3,y/3)*4+noise(x,y)*1.9;
      return Math.min(d,x-30,W-30-x,y-44,H-46-y);
    }
    return {noise,height};
  }
  function sites(n,land,rng){
    const pts=[];
    for(let i=0;i<n;i++){
      let best=-Infinity,point;
      for(let j=0;j<27;j++){
        let x,y,h;
        do{x=60+rng()*(W-120);y=108+rng()*(H-200);h=land.height(x,y)}while(h<14);
        let dist=Infinity;
        for(const c of pts)dist=Math.min(dist,(c.x-x)**2+(c.y-y)**2);
        let score=pts.length?Math.sqrt(dist)+Math.min(45,h)*.38:h;
        if(score>best){best=score;point={x,y}}
      }
      pts.push(point);
    }
    return shuffle(pts,rng);
  }
  // Store a province index per land pixel. Conquests only reassign owners,
  // so coastlines and the shape of every uninvolved province stay fixed.
  function provinceGrid(s){
    const scale=1.5,w=W*scale,h=H*scale,N=w*h;
    const data=s.live?new Uint8ClampedArray(N*4):null;
    const pixels=new Int16Array(N).fill(-1),shade=s.live?new Int8Array(N):null;
    function shared(id,other){
      if(other<0||id===other)return;
      const a=s.nations[id],b=s.nations[other];
      a.neighbors.add(b);b.neighbors.add(a);
    }
    const {height,noise}=s.land,rand=randomGenerator(s.seed+1);
    const ridge=(x,y)=>Math.abs(noise(x/53,y/53)+.47*noise(x/24,y/24)+.22*noise(x/10,y/10)+.105*noise(x/4,y/4)+.045*noise(x/1.9,y/1.9));
    const last=new Float32Array(w);
    for(let j=0;j<h;j++){
      const y=j/scale;
      let left=0;
      for(let i=0;i<w;i++){
        const x=i/scale,p=j*w+i,d=height(x,y),grain=(rand()-.5)*9;
        if(s.live)data[p*4+3]=255;
        else if(d<0)continue;
        if(d<0){
          const shelf=Math.exp(d/23),contour=Math.abs(d+9)<.68||Math.abs(d+22)<.7||Math.abs(d+40)<.72;
          const light=grain*.45+noise(x/146,y/146)*4+(contour?9:0);
          data[4*p]=11+shelf*19+light;data[4*p+1]=33+shelf*38+light;data[4*p+2]=51+shelf*41+light;
          continue;
        }
        const xx=x+noise(x/47,y/47+63)*15+noise(x/15,y/15)*6+noise(x/4,y/4)*2.8+grain*.22;
        const yy=y+noise(x/56+38,y/56)*15+noise(x/13+52,y/13)*6+noise(x/5+22,y/5)*3+grain*.2;
        let min=Infinity,id=0;
        for(let k=0;k<s.n;k++){
          const c=s.nations[k],dist=(xx-c.x)**2+(yy-c.y)**2;
          if(dist<min){min=dist;id=k}
        }
        pixels[p]=id;
        // Land never reaches the outer grid edge. Only horizontal/vertical borders count.
        shared(id,pixels[p-1]);shared(id,pixels[p-w]);
        if(!s.live)continue;
        const z=ridge(x,y);
        const slope=clamp((last[i]+left-2*z)*310,-36,39);
        const relief=clamp((noise(x/122+23,y/122)+.6)*1.1,.22,1);
        shade[p]=clamp(grain+slope*relief+noise(x/85,y/85)*9+noise(x/14,y/14)*4+Math.min(d,20)*.52-8,-55,62);
        last[i]=left=z;
      }
    }
    function hit(x,y){
      if(x<0||x>=W||y<0||y>=H)return -1;
      return s.owners[pixels[Math.floor(y*scale)*w+Math.floor(x*scale)]]??-1;
    }
    return {pixels,shade,data,w,h,N,hit};
  }
  const defaultDuration=200,initialHP=80;
  const defaultWorld={counts:initialCounts,duration:defaultDuration,rules:defaultRules};
  function createWorld(counts,seed,live=false,rules=defaultRules,duration=defaultDuration,borders=null){
    const rng=randomGenerator(seed),n=sum(counts),land=landscape(seed);
    const policies=shuffle(counts.flatMap((k,i)=>Array(k).fill(i)),rng);
    const labels=shuffle(names.slice(),rng);
    const nations=sites(n,land,rng).map((p,i)=>({...p,id:i,name:labels[i],strategy:policies[i],hp:initialHP,
      neighbors:new Set(),areas:1,dead:0,by:-1,history:[initialHP],events:[],
      encounters:0,friendly:0,neighborGain:0}));
    const s={rules,duration,seed,rng,n,land,live,nations,openingStrategies:policies,alive:nations.slice(),turn:0,owners:nations.map(c=>c.id),
      memory:new Uint8Array(n*n),everHostile:new Uint8Array(n*n),relations:new Map(),events:[],revision:0,ended:false};
    if(borders){
      // Copy only the opening borders. Each trial owns its memory, RNG and nations.
      for(const c of borders)for(const b of c.neighbors)nations[c.id].neighbors.add(nations[b.id]);
    }else{
      const grid=provinceGrid(s);
      if(live){s.grid=grid;s.conquests=[]}
    }
    return s;
  }
  function recapStats(s){
    const largest=Math.max(...s.alive.map(c=>c.areas));
    const highest=Math.max(...s.alive.map(c=>c.hp));
    const stats=newStats();
    accumulate(stats,s);
    const ranked=metrics(stats);
    const best=ranked.filter(r=>r.average===ranked[0].average);
    const gain=Math.max(0,...s.nations.map(c=>c.neighborGain));
    const peace=Math.max(0,...s.nations.map(c=>c.encounters?c.friendly/c.encounters:0));
    const events=s.conquests??[];
    const biggest=events.reduce((top,e)=>!top||e.size>top.size?e:top,null);
    return {highest,strongest:s.alive.filter(c=>c.hp===highest),
      largest,leaders:s.alive.filter(c=>c.areas===largest),best,ranked,
      partners:s.nations.filter(c=>gain>0&&c.neighborGain===gain),
      peaceful:s.nations.filter(c=>c.friendly>0&&c.friendly/c.encounters===peace),
      gain,peace,
      milestones:[...new Set([events[0],biggest,events.at(-1)].filter(Boolean))]};
  }
  function policyCounts(s){const counts=strategies.map(()=>0);for(const c of s.nations)counts[c.strategy]++;return counts}
  function act(strategy,previous,rng,forgiveness=defaultRules.forgiveness,everHostile=false){
    switch(strategy){
      case 0:return 1;
      case 1:return 3;
      case 2:return previous||1;
      case 3:return rng()<.5?1:3;
      case 4:
        if(previous!==3||forgiveness===100)return 1;
        return forgiveness>0&&rng()<forgiveness/100?1:3;
      case 5:return everHostile?3:1;
    }
  }
  function resolveAction(planned,chance,rng){
    return chance>0&&rng()<chance/100?(planned===1?3:1):planned;
  }
  function canFight(s){
    if(s.alive.length<2)return false;
    const chance=s.rules.randomChance;
    for(const a of s.alive){
      if(!a.neighbors.size)continue;
      if(a.id===s.king?.id)return true;
      if(chance>0&&chance<100)return true;
      // A grudge is permanent, so even at 100% reversal we can decide per pair.
      if(a.strategy===5){
        for(const b of a.neighbors)if(!!s.everHostile[b.id*s.n+a.id] !== (chance===100))return true;
        continue;
      }
      if(chance===100){
        // A reversed mirror attacks after receiving a friendly action.
        if(a.strategy!==1)return true;
        continue;
      }
      if(a.strategy===0||(a.strategy===4&&s.rules.forgiveness===100))continue;
      if(a.strategy===1||a.strategy===3)return true;
      for(const b of a.neighbors)if(s.memory[b.id*s.n+a.id]===3)return true;
    }
    return false;
  }
  function checkEnd(s){
    // In a timed game peaceful neighbors can keep earning until the last year.
    s.ended=s.alive.length===1||(s.duration?s.turn>=s.duration:!canFight(s));
    if(s.ended&&!s.duration)for(const [key,r] of s.relations)if(r.kind===3)s.relations.delete(key);
  }
  function mergeBorders(winner,loser){
    winner.neighbors.delete(loser);
    for(const other of loser.neighbors){
      other.neighbors.delete(loser);
      if(other===winner)continue;
      other.neighbors.add(winner);
      winner.neighbors.add(other);
    }
    loser.neighbors.clear();
  }
  function record(s,kind,a,b,detail,renewal=false){
    const event={turn:s.turn,kind,a:a.id,b:b?.id,detail,renewal};
    if(kind===5)s.edited=true;
    for(const list of [s.events,a.events,b?.events])if(list){
      list.unshift(event);
      if(list.length>(list===s.events?400:80))list.pop();
    }
    return event;
  }
  function encounter(s,a,b,choice){
    if(!a.neighbors.has(b))return;
    const ab=a.id*s.n+b.id,ba=b.id*s.n+a.id;
    const lastB=s.memory[ba],lastA=s.memory[ab];
    const grudgeA=s.everHostile[ba],grudgeB=s.everHostile[ab];
    // Neither decision can use the other side's current choice.
    const planA=a.id===s.king?.id?choice:act(a.strategy,lastB,s.rng,s.rules.forgiveness,grudgeA);
    const planB=b.id===s.king?.id?choice:act(b.strategy,lastA,s.rng,s.rules.forgiveness,grudgeB);
    const chance=s.rules.randomChance;
    const x=resolveAction(planA,chance,s.rng),y=resolveAction(planB,chance,s.rng);
    const war=x===3||y===3;
    const key=Math.min(ab,ba),previous=s.relations.get(key);
    const kind=war?3:previous&&previous.kind!==3?2:1;
    s.memory[ab]=x;s.memory[ba]=y;
    if(x===3)s.everHostile[ab]=1;
    if(y===3)s.everHostile[ba]=1;
    const oldA=a.hp,oldB=b.hp,r=s.rules;
    if(kind===3){
      a.hp=Math.max(0,a.hp+(x===y?r.mutual:x===3?r.attack:r.defend));
      b.hp=Math.max(0,b.hp+(x===y?r.mutual:y===3?r.attack:r.defend));
    }else{
      const gain=kind===1?r.trade:previous.kind===2?r.renew:r.alliance;
      a.hp+=gain;b.hp+=gain;
    }
    s.relations.set(key,{a,b,kind,until:s.turn+durations[kind]});
    let event;
    if(s.live){
      // Keep full-game totals before annexation. The event lists only retain recent encounters.
      a.encounters++;b.encounters++;
      if(!war){a.friendly++;b.friendly++}
      a.neighborGain+=b.hp-oldB;b.neighborGain+=a.hp-oldA;
      event=record(s,kind,a,b,[a.hp-oldA,b.hp-oldB],kind===2&&previous.kind===2);
      event.choices=[x,y];
      if(x!==planA||y!==planB)event.planned=[planA,planB];
      if(!s.king){
        if(a.strategy===4&&lastB===3&&planA===1&&x===1)(event.forgave??=[]).push(a.id);
        if(b.strategy===4&&lastA===3&&planB===1&&y===1)(event.forgave??=[]).push(b.id);
        if(a.strategy===5&&grudgeA&&x===3)(event.grudge??=[]).push(a.id);
        if(b.strategy===5&&grudgeB&&y===3)(event.grudge??=[]).push(b.id);
        if(a.strategy===2&&lastB&&x===planA)event.mirror=a.id;
        else if(b.strategy===2&&lastA&&y===planB)event.mirror=b.id;
      }
    }
    if(kind!==3||Math.min(a.hp,b.hp)>r.threshold)return event;
    const [winner,loser]=a.hp>b.hp||(a.hp===b.hp&&s.rng()<.5)?[a,b]:[b,a];
    if(loser.hp>0&&s.rng()>=r.chance/100)return event;
    const reward=r.bonus+Math.round(loser.hp*r.conversion/100);
    loser.dead=s.turn;loser.by=winner.id;loser.hp=0;
    s.alive.splice(s.alive.indexOf(loser),1);
    if(s.live)s.conquests.push({turn:s.turn,winner:winner.name,loser:loser.name,size:loser.areas});
    winner.areas+=loser.areas;loser.areas=0;
    winner.hp=Math.max(1,winner.hp+reward);
    for(let i=0;i<s.n;i++)if(s.owners[i]===loser.id)s.owners[i]=winner.id;
    mergeBorders(winner,loser);
    s.revision++;
    for(const [key,r] of s.relations)if(r.a===loser||r.b===loser)s.relations.delete(key);
    if(s.live)record(s,4,winner,loser);
    return event;
  }
  function beginReign(s,id){
    if(s.turn||!s.live||!s.nations[id]?.neighbors.size)return;
    s.king={id,log:[],pending:null,result:null,finished:false};
  }
  function decide(s,choice){
    const k=s.king;
    if(!k?.pending||![1,3].includes(choice))return;
    const {a,b}=k.pending,me=s.nations[k.id],other=a===me?b:a;
    const mine=k.id*s.n+other.id,theirs=other.id*s.n+k.id;
    const before=[me.hp,other.hp];
    const event=encounter(s,a,b,choice);
    const theirsPlanned=event.planned?.[a===me?1:0]??s.memory[theirs];
    k.result={turn:s.turn,other:other.id,kind:event.kind,renewal:event.renewal,
      mine:s.memory[mine],theirs:s.memory[theirs],choice,theirsPlanned,
      before,after:[me.hp,other.hp]};
    k.log.push(k.result);
    k.pending=null;
    return k.result;
  }
  function advance(s){
    if(s.ended)return;
    const k=s.king;
    if(k?.pending||k?.result||k?.id===-1)return;
    // A decision can interrupt even the final encounter of a year. Zero
    // remaining encounters still means we owe that year's history and end check.
    let remaining=k?.remaining;
    if(remaining===undefined){
      s.turn++;
      for(const [key,r] of s.relations)if(r.until<=s.turn)s.relations.delete(key);
      remaining=Math.max(1,Math.round(s.alive.length/(s.turn===1?4:13)));
    }
    while(remaining>0&&s.alive.length>1){
      remaining--;
      const a=s.alive[Math.floor(s.rng()*s.alive.length)];
      if(!a.neighbors.size)continue;
      let index=Math.floor(s.rng()*a.neighbors.size);
      for(const b of a.neighbors){
        if(index--!==0)continue;
        if(k&&(a.id===k.id||b.id===k.id)){
          k.remaining=remaining;
          k.pending={a,b,other:a.id===k.id?b:a};
          return;
        }
        encounter(s,a,b);
        break;
      }
    }
    if(k)k.remaining=undefined;
    if(s.live)for(const c of s.nations){
      if(c.dead&&c.dead!==s.turn)continue;
      c.history.push(c.hp);
      if(c.history.length>60)c.history.shift();
    }
    checkEnd(s);
  }
  function newStats(){return strategies.map((name,i)=>({name,i,n:0,totalHP:0}))}
  function accumulate(stats,s){
    // Include annexed countries (zero points) in their original strategy group.
    for(const c of s.nations){
      const row=stats[s.openingStrategies[c.id]];
      row.n++;
      row.totalHP+=c.hp;
    }
  }
  function finishTrial(world){
    while(!world.ended&&world.turn<world.duration)advance(world);
    const stats=newStats();
    accumulate(stats,world);
    return stats;
  }
  function trial(counts,turns,seed,rules=defaultRules){
    return finishTrial(createWorld(counts,seed,false,rules,turns));
  }
  function runTrials(seed,base,variant){
    if(!variant)return [trial(base.counts,base.turns,seed,base.rules)];
    // Both experiments keep the same country count and positions. Build the
    // second world before conquests in the first one can change the borders.
    const first=createWorld(base.counts,seed,false,base.rules,base.turns);
    const second=createWorld(variant.counts,seed,false,variant.rules,variant.turns,first.nations);
    return [finishTrial(first),finishTrial(second)];
  }
  function mergeStats(stats,partial){
    for(const r of partial){
      stats[r.i].n+=r.n;
      stats[r.i].totalHP+=r.totalHP;
    }
  }
  function metrics(stats){
    return stats.filter(r=>r.n).map(r=>({...r,average:r.totalHP/r.n})).sort((a,b)=>b.average-a.average);
  }

  return {
    strategies,defaultRules,initialCounts,descriptions,relNames,relColors,actions,
    sum,clamp,randomGenerator,distribute,allocateStrategy,shuffle,W,H,
    defaultDuration,initialHP,defaultWorld,createWorld,recapStats,policyCounts,
    checkEnd,record,advance,beginReign,decide,newStats,runTrials,mergeStats,metrics,
    act,encounter,canFight,accumulate,trial
  };
}

const {
  strategies,defaultRules,initialCounts,descriptions,relNames,relColors,actions,
  sum,clamp,randomGenerator,distribute,allocateStrategy,shuffle,W,H,
  defaultDuration,initialHP,defaultWorld,createWorld,recapStats,policyCounts,
  checkEnd,record,advance,beginReign,decide,newStats,runTrials,mergeStats,metrics
}=createEngine();
