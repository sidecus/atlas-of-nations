"use strict";
const $=id=>document.getElementById(id);
const canvas=$('world'),ctx=canvas.getContext('2d');
const palette=['#558c88','#af775e','#7473a1','#a08858','#527c9c','#9e6574','#7d965e','#4a969e','#917559','#718ba8','#739484','#986f94','#be925d','#7e8199','#6381a0','#a45e53','#6b9271','#658297','#999361','#726395'];
const strategyColors=['#60c8a7','#ed827c','#b8a1e1','#d9ba76','#7dd3fc','#c88662'];
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
const paletteRGB=palette.map(rgb);
function assignColors(s){
  const order=shuffle(palette.map((_,i)=>i),randomGenerator(s.seed+3));
  for(const c of s.nations){
    const neighbors=[...c.neighbors].filter(b=>b.color!==undefined);
    let best=-1;
    for(const i of order){
      let score=1e6;
      neighbors.forEach((b,k)=>{
        const distance=paletteRGB[i].reduce((v,n,j)=>v+(n-paletteRGB[b.color][j])**2,0);
        score=Math.min(score,distance*(1+k*.65));
      });
      if(score>best){c.color=i;best=score}
    }
    order.push(order.shift());
  }
}
function makeAtlas(s){
  assignColors(s);
  const {pixels,shade,data,w,h,N,hit}=s.grid;
  const base=document.createElement('canvas');base.width=w;base.height=h;
  const pen=base.getContext('2d'),image=new ImageData(data,w,h);
  const edges=new Map();
  function edge(p,q,x,y,dx,dy){
    let a=pixels[p],b=pixels[q];
    if(a===b)return;
    if(a<b)[a,b]=[b,a];
    const key=a*101+b;
    if(!edges.has(key))edges.set(key,{a,b,path:new Path2D(),samples:[],count:0});
    const border=edges.get(key);
    border.path.moveTo(x,y);border.path.lineTo(x+dx,y+dy);
    // Keep a few actual crossing points, even for borders far from the capitals.
    if(b>=0&&border.count++%12===0)border.samples.push({x:x*W/w,y:y*H/h});
  }
  for(let j=1;j<h;j++)for(let i=1;i<w;i++){
    const p=j*w+i;
    edge(p,p-1,i,j,0,1);edge(p,p-w,i,j,1,0);
  }
  let relief;
  function paint(selected){
    if(tabletop){
      relief??=makeTabletop(s,pen,edges);
      return relief.paint(selected);
    }
    for(let p=0;p<N;p++){
      if(pixels[p]<0)continue;
      const id=s.owners[pixels[p]],color=paletteRGB[s.nations[id].color],light=shade[p]+(id===selected?23:0);
      for(let ch=0;ch<3;ch++)data[4*p+ch]=color[ch]+light;
    }
    pen.putImageData(image,0,0);
    pen.lineCap='round';
    for(const {a,b,path} of edges.values()){
      if(s.owners[a]===s.owners[b])continue;
      const coast=b<0,chosen=s.owners[a]===selected||s.owners[b]===selected;
      pen.strokeStyle=coast?'#061925af':'#12202ba8';pen.lineWidth=coast?5:3.7;pen.stroke(path);
      pen.strokeStyle=chosen?'#ffe7a7':coast?'#dedec9cc':'#efe7caaa';pen.lineWidth=chosen?3.5:coast?1.6:1.1;pen.stroke(path);
    }
  }
  function crossings(a,b){
    const points=[];
    for(const edge of edges.values()){
      const left=s.owners[edge.a],right=s.owners[edge.b];
      if(left===a&&right===b||left===b&&right===a)points.push(...edge.samples);
    }
    return points;
  }
  return {base,paint,hit:(x,y)=>tabletop?relief.hit(x,y):hit(x,y),crossings};
}
let tabletop=false;
let state,atlas,selected=-1,hover=-1,showLinks=true,zoom=1,panX=0,panY=0,vw=0,vh=0,dpr=1;
function view(){
  // The lowest capital may be at y=788. Reserve room for its label above the legend.
  const safeHeight=(vh-2*(window.innerWidth<=900?84:106))/(2*788/H-1);
  const width=Math.min(vw,vh*1.88),height=Math.min(vh,Math.max(200,safeHeight),Math.max(vw*.88,Math.min(420,vh)))*(tabletop ? .73 : 1);
  return {sx:width/W*zoom,sy:height/H*zoom,x:(vw-width*zoom)/2+panX,y:(vh-height*zoom)/2+panY};
}
function resize(){
  vw=canvas.clientWidth;vh=canvas.clientHeight;dpr=Math.min(2,window.devicePixelRatio||1);
  canvas.width=Math.round(vw*dpr);canvas.height=Math.round(vh*dpr);
  constrain();
}
function constrain(){
  const v=view(),dx=Math.max(0,(W*v.sx-vw)/2),dy=Math.max(0,(H*v.sy-vh)/2);
  panX=clamp(panX,-dx,dx);panY=clamp(panY,-dy,dy);
}
function setZoom(z,x=vw/2,y=vh/2){
  z=clamp(z,1,4);
  panX=(panX+vw/2-x)*z/zoom+x-vw/2;
  panY=(panY+vh/2-y)*z/zoom+y-vh/2;
  zoom=z;constrain();hideTip();
}
function relation(a,b){
  return state.relations.get(Math.min(a,b)*state.n+Math.max(a,b));
}
function strategyLabel(c){
  const k=state.king;
  if(c.id===k?.id)return {text:tr('由你决定')};
  if(k&&!k.finished)return {text:tr('未知')};
  return {text:tr(strategies[c.strategy]),color:strategyColors[c.strategy]};
}
function drawLink({ax,ay,bx,by},kind){
  const {mx,my}=linkControl(ax,ay,bx,by);
  ctx.beginPath();ctx.moveTo(ax,ay);ctx.quadraticCurveTo(mx,my,bx,by);
  ctx.strokeStyle='#08132198';ctx.lineWidth=4.2;ctx.stroke();
  ctx.strokeStyle=relColors[kind];ctx.lineWidth=kind===1?1.8:2.2;
  if(kind===1)ctx.setLineDash([5,5]);
  ctx.stroke();ctx.setLineDash([]);
  if(kind===1)return;
  ctx.save();ctx.translate((ax+bx+2*mx)/4,(ay+by+2*my)/4);
  ctx.fillStyle=kind===2?'#214870':'#732f39';
  ctx.lineWidth=1.2;ctx.beginPath();ctx.arc(0,0,8,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.lineWidth=1.5;ctx.strokeStyle=kind===2?'#cbeaff':'#ffe1d8';ctx.beginPath();
  if(kind===2){ctx.arc(-2,0,3,0,Math.PI*2);ctx.moveTo(5,0);ctx.arc(2,0,3,0,Math.PI*2)}
  else{ctx.moveTo(-3.5,-3.5);ctx.lineTo(3.5,3.5);ctx.moveTo(-3.5,3.5);ctx.lineTo(3.5,-3.5)}
  ctx.stroke();ctx.restore();
}
// Original miniature figures, in local coordinates with the ground at y=0.
const paintScene=(()=>{
  const paths=new Map();
  const ink='#121727',gold='#ffcf6d',skin='#ffcea0',cream='#fff5d6',steel='#c4dcee';
  const pi=Math.PI, sin=Math.sin,cos=Math.cos,unit=x=>clamp(x,0,1),smooth=t=>unit(t)**2*(3-2*unit(t));
  function shape(d,color,width=1.3,edge=ink){
   let p=paths.get(d);
   if(!p){p=new Path2D(d);paths.set(d,p)}
   if(color){ctx.fillStyle=color;ctx.fill(p)}
   if(width){ctx.lineWidth=width;ctx.strokeStyle=edge;ctx.stroke(p)}
  }
  function oval(x,y,w,h,color,stroke=0,edge=ink){
   ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,2*pi);ctx.fillStyle=color;ctx.fill();
   if(stroke){ctx.lineWidth=stroke;ctx.strokeStyle=edge;ctx.stroke()}
  }
  function line(points,color,w=1.3){
   ctx.beginPath();ctx.moveTo(points[0],points[1]);
   for(let i=2;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1]);
   ctx.lineWidth=w;ctx.strokeStyle=color;ctx.stroke()
  }
  function limb(pts,c,w){line(pts,ink,w+2);line(pts,c,w)}
  function glint(x,y,k){
   if(k<=0)return;
   ctx.save();ctx.translate(x,y);ctx.scale(k,k);shape('M0 -6L1.4 -1.4L5 0L1.4 1.4L0 6L-1.4 1.4L-5 0L-1.4 -1.4Z',cream,.7,gold);ctx.restore()
  }
  function person(x,y,dir,role,t,walk,action,defend=false){
   ctx.save();ctx.translate(x,y);ctx.scale(dir,1);
   const step=sin(t*pi*8)*walk, env=role===2,war=role===3;
   const coat=war?(defend?'#598ed0':'#eb5544'):env?(dir===1?'#50b5fa':'#efad46'):'#38c597';
   oval(0,0,8,1.7,'#0b122968');
   for(const side of [-1,1]){
     const x=side*(2.3+step*2.6);
     limb([side*1.9,-6,x,-1,x+1.3,-1],'#623a34',1.7)
   }
   ctx.translate(0,-Math.abs(step)*1.3);
   if(war)ctx.rotate(action*.12);
   shape('M-3 -15L-7 -5L-3 -6L2 -14Z',war?'#933741':coat);
   shape('M-3 -15L3 -15L5 -5Q0 -3 -5 -5Z',coat);
   line([-3,-9,3,-9],ink,1.7);line([-1,-9,1,-9],gold,1.2);
   if(env){line([-2,-14,1,-11,3,-14],cream,1.5);line([0,-10,0,-5],gold,.9)}
   if(war)shape('M-4 -15H4L3 -10H-3Z',steel);
   oval(.6,-18.5,4.5,4.4,skin,1.5);oval(3,-18.4,.7,.9,ink);
   if(role===1){
     shape('M-7 -20L-1 -25L7 -20Z',gold);shape('M-4 -13Q-9 -16 -8 -8L-4 -8Z','#b36a39');
     limb([2,-12,5,-9,7,-12],coat,2);line([8,-15,7,-1],'#54352c',1.5);
   }else if(env){
     shape('M-5 -20L-4 -24H3L4 -20L6 -19.8H-6Z',ink);line([-3,-21,3,-21],gold,1.2);
     const h=-8-3*action+1.7*sin((t-.34)*pi*10)*action;
     limb([2,-12,5,-8,5+4.4*action,h],coat,3.2);oval(5+4.4*action,h,1.8,1.65,skin,.85)
   }else{
     shape('M-2 -22Q-2 -30 -10 -24Q-6 -25 -6 -21Z',coat);
     shape('M-5 -16Q-6 -25 1 -24Q5 -24 5 -20H6V-19H-1L-2 -15Z',steel);
     line([-4,-20,4,-20],gold,1);
     limb([2,-12,5,-9,7,-11],coat,2.7);
     if(defend){
       ctx.translate(8,-10);ctx.rotate(-.1+action*.19);
       shape('M-4 -5L0 -7L5 -5V1Q4 5 0 7Q-4 5 -4 1Z','#315c97',1.3,ink);
       shape('M-3 -4L0 -5L4 -4V1L0 5L-3 1Z',null,1,gold);oval(.5,0,1.6,1.6,gold)
     }else{
       ctx.translate(7,-11);ctx.rotate(-.35+1.51*action);
       shape('M-1.4 -2L-1.3 -13L0 -16L1.4 -13L1.4 -2Z',cream,1.1);
       line([-3,-2,3,-2],gold,1.9);oval(0,.3,1.5,1.5,skin,1)
     }
   }
   ctx.restore()
  }
  function caravan(x,y,t){
   ctx.save();ctx.translate(x,y);
   const phase=t*8*pi;
   oval(-7,0,20,1.7,'#07142155');
   line([-20,-10,4,-8],'#56392b',2);
   for(const s of [-1,1])for(const j of [-1,1]){
    const u=s*4,dx=sin(phase)*j*s;
    limb([u,-8,u+dx*1.6,-4,u+dx*2.8,-1-Math.max(0,cos(phase)*j*s)*1.6],'#b86738',1.5)
   }
   ctx.save();ctx.translate(0,-Math.abs(sin(phase)));
   shape('M-6 -12Q-11 -13 -11 -6',null,2.8,'#53362b');
   shape('M-7 -7Q-10 -14 -3 -13L4 -13L7 -19L7 -22L10 -19L14 -15Q14 -12 9 -14L7 -8Q5 -5 -7 -7Z','#d08a50');
   oval(10.5,-16.8,.85,.85,ink);line([5,-15,7,-19],ink,2);
   shape('M-5 -13H3V-8L-4 -9Z','#e5583a',.9);line([-3,-9,2,-8],gold,1);
   line([10,-14,15,-10,21,-11],'#523325',1);
   ctx.restore();
   shape('M-28 -14H-13L-15 -6H-26Z','#b16034');
   shape('M-28 -13Q-29 -23 -21 -22Q-13 -23 -13 -13Z','#ffe4aa');
   line([-26,-13,-26,-17,-24,-21],'#b87b46',1.4);line([-18,-13,-18,-18,-20,-21],'#b87b46',1.4);
   oval(-21,-5,5,5,'#98522f',1.4);
   for(let i=0;i<3;i++){const a=phase*.6+i*pi/3;line([-21-4*cos(a),-5-4*sin(a),-21+4*cos(a),-5+4*sin(a)],gold,1)}
   oval(-21,-5,1.4,1.4,cream,.7);person(23,0,1,1,t,1,0);ctx.restore();
  }
  function battle(e,t,walk){
    const hit=smooth(1-Math.min(Math.abs(t-.4),Math.abs(t-.7))/.135);
    const d=16+walk*9;
    const [left,right]=e.choices.map(choice=>choice===1);
    person(-d+(left?-1.5:3)*hit,0,1,3,t,walk,hit,left);
    person(d-(right?-1.5:3)*hit,0,-1,3,t,walk,hit,right);
    const r=(t<.58?t-.375:t-.675)/.15;
    if(r<0||r>1)return;
    const x=left?-6:right?6:0;
    glint(x,-15,1.45*(1-r));
    for(let n=0;n<5;n++){
      const a=pi*(1+n*.25),v=6+8*r;
      line([x+v*cos(a),-15+v*sin(a),x+(v+4)*cos(a),-15+(v+4)*sin(a)],'#ffed9b',1.8*(1-r));
    }
  }
  function flag(t){
    oval(0,0,8,2,'#0b122968');
    limb([-5,0,-5,-30],cream,1.7);
    oval(-5,-31,2,2,gold,1);
    ctx.translate(-5,-14-14*smooth(t/.55));
    shape('M0 0Q5 -3 11 0L22 1L17 6L21 12Q16 13 10 11Q5 9 0 12Z',gold);
    shape('M8 2L11 6L8 9L5 6Z','#8b4932',0);
  }
  return function({e,x,y,scale,tx,ty,dir,pulse,box,caption,captionBox,link},t,reduced){
    ctx.save();
    ctx.globalAlpha=reduced?1:Math.min(smooth(t/.08),smooth((1-t)/.15));
    if(link)drawLink(link,e.kind);
    if(captionBox){
      ctx.font='bold 14px "PingFang SC",sans-serif';ctx.textBaseline='middle';
      ctx.fillStyle='#261c19';ctx.strokeStyle='#ffe3a0';ctx.lineWidth=1;
      ctx.beginPath();ctx.roundRect(captionBox.left+2,captionBox.top+2,152,28,8);ctx.fill();ctx.stroke();
      ctx.fillStyle='#ffe3a0';ctx.fillText(caption,x,captionBox.top+16,142);
    }
    // Also clip to the reserved area so future sprite changes cannot leak onto labels.
    ctx.beginPath();ctx.rect(box.left,box.top,box.right-box.left,box.bottom-box.top);ctx.clip();
    ctx.translate(x,y);
    if(pulse){
      const r=reduced?8:5+(box.right-x-7)*sin(t*pi);
      oval(0,0,r,r,relColors[e.kind]+'40',2,relColors[e.kind]);
    }else if(e.kind===4)flag(t);
    else{
      ctx.scale(scale*dir,scale);
      const a=smooth(t/.34)-smooth((t-.76)/.24);
      if(e.kind===1)caravan((2*t-1)*tx*dir,(2*t-1)*ty,t);
      if(e.kind===2){
        const d=9.4+(1-a)*15;
        for(const side of [-1,1])person(side*d,0,-side,2,t,1-a,a);
        glint(0,-23,sin(unit((t-.36)/.32)*pi));
      }
      if(e.kind===3)battle(e,t,1-a);
    }
    ctx.restore();
  };
})();
const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
let scenes=[],sceneStart=null;
function startScenes(){
  sceneStart=performance.now();dirty=true;
}
function drawScenes(t,labels,X,Y,focus){
  if(sceneStart===null)return;
  if(dirty)scenes=planScenes(state,atlas,labels,X,Y,vw,vh,speed,focus?selected:-1,showLinks,reducedMotion.matches);
  for(const scene of scenes)paintScene(scene,t,reducedMotion.matches);
}
reducedMotion.addEventListener('change',()=>{dirty=true});
function labelSize(){return clamp(Math.min(vw/74,vh/51)*Math.sqrt(zoom)*Math.sqrt(60/state.n),10,16)}
function atAnnexationThreshold(hp){return hp<=state.rules.threshold}
function powerColor(hp){
  if(atAnnexationThreshold(hp))return '#ff726b';
  if(hp<initialHP)return '#f4ca76';
  return hp<2*initialHP?'#73e4b1':'#56dfff';
}
// On narrow maps, keep every capital clickable without drawing names over
// one another. Hover and selection take priority over ordinary labels.
let hiddenLabels=new Set();
function crowdedLabels(labels,priority){
  const hidden=new Set(),taken=[];
  const capitals=labels.map(({px,py,marker})=>marker??centeredBox(px,py,8,8));
  for(const label of labels){
    if(priority.includes(label.c.id))taken.push(label.box);
  }
  for(const label of labels){
    const {c,box,marker}=label;
    if(priority.includes(c.id))continue;
    const crowded=()=>taken.some(other=>overlaps(box,other))||capitals.some(dot=>dot!==marker&&overlaps(box,dot));
    if(marker&&crowded()){
      // Retain the name and power bar wherever a full strategy line won't fit.
      label.compact=true;
      label.bw=Math.round(label.size*(en?4.15:2.8));
      label.bx=Math.round(label.px-label.bw/2);
      box.left=label.bx-3;box.right=label.bx+label.bw+3;
      box.bottom=label.by+5;
    }
    if(crowded()){
      hidden.add(c.id);
      if(marker)label.hidden=true;
    }
    else taken.push(box);
  }
  return hidden;
}
let tableLabels=[];
function draw(progress){
  const {sx,sy,x,y}=view();
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#0b2133';ctx.fillRect(0,0,vw,vh);
  ctx.drawImage(atlas.base,x,y,W*sx,H*sy);
  if(!tabletop){
    ctx.beginPath();
    for(let j=0;j<H;j+=110){ctx.moveTo(0,y+j*sy);ctx.lineTo(vw,y+j*sy)}
    for(let i=0;i<W;i+=120){ctx.moveTo(x+i*sx,0);ctx.lineTo(x+i*sx,vh)}
    ctx.strokeStyle='#a1cbea17';ctx.lineWidth=.8;ctx.stroke();
  }
  const focus=selected>=0&&!state.nations[selected].dead;
  const X=c=>x+(tabletop?tableX(c):c.x)*sx,Y=c=>y+(tabletop?tableY(c):c.y)*sy;
  ctx.lineCap='round';ctx.lineJoin='round';
  const fs=labelSize();
  const labels=tabletop&&!dirty?tableLabels:state.alive.map(c=>countryLabel(c,X(c),Y(c),fs+(c.id===selected||c.id===hover?2:0)));
  const king=state.king,visitor=king?.pending?.other.id??king?.result?.other;
  if(tabletop&&dirty){
    for(const label of labels)capitalLayout(label,zoom,label.c.id===king?.id,fs,labels);
    tableLabels=labels.sort((a,b)=>a.py-b.py);
  }
  if(dirty)hiddenLabels=tabletop||en&&vw<700?crowdedLabels(labels,[selected,hover,king?.id,visitor]):new Set();
  ctx.textAlign='center';ctx.textBaseline='top';
  drawScenes(progress,labels,X,Y,focus);
  if(king?.pending){
    const {a,b}=king.pending;
    ctx.save();ctx.setLineDash([6,5]);ctx.strokeStyle='#ffe09e';ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(X(a),Y(a));ctx.lineTo(X(b),Y(b));ctx.stroke();ctx.restore();
  }
  const foreground=[];
  for(const label of labels){
    const {c,px,py,capital}=label;
    const margin=Math.max(50,(capital?.width??0)/2+10);
    if(px<-margin||py<-80||px>vw+margin||py>vh+25+(capital?.height??0))continue;
    const mine=c.id===king?.id;
    const self=c.id===selected,active=self||c.id===hover||mine||c.id===visitor;
    if(mine){
      ctx.save();ctx.translate(px,py-(capital?capital.height+10:17));ctx.lineWidth=2;ctx.strokeStyle='#493417';ctx.fillStyle='#ffda82';
      ctx.beginPath();ctx.moveTo(-10,-5);ctx.lineTo(-4,0);ctx.lineTo(0,-8);ctx.lineTo(4,0);
      ctx.lineTo(10,-5);ctx.lineTo(8,5);ctx.lineTo(-8,5);ctx.closePath();ctx.stroke();ctx.fill();ctx.restore();
    }
    const r=focus&&!self?relation(selected,c.id)?.kind||0:-1;
    const color=active?'#ffe19e':r>=0?relColors[r]:'#fff3d8';
    const vulnerable=atAnnexationThreshold(c.hp);
    const ring=vulnerable?'#ff6556':active||r>0?color:null;
    if(capital)drawCapital(ctx,label,ring);
    else{
      if(ring){
        ctx.beginPath();ctx.arc(px,py,active?9:7,0,Math.PI*2);ctx.lineWidth=1.7;
        ctx.strokeStyle=ring;ctx.stroke();
      }
      ctx.fillStyle=palette[c.color];ctx.strokeStyle='#111c2a';ctx.lineWidth=1.6;
      ctx.beginPath();ctx.arc(px,py,active?5:3.6,0,Math.PI*2);ctx.fill();ctx.stroke();
    }
    if(hiddenLabels.has(c.id))continue;
    if(capital&&active)foreground.push({label,r});
    else drawCountryText(label,r,active);
  }
  for(const {label,r} of foreground)drawCountryText(label,r,true);
}
function drawCountryText(label,r,active){
  const {c,px,py,size,bw,bx,by,detailSize,capital}=label;
  if(capital&&active){
    ctx.fillStyle='#0b192bc9';
    ctx.beginPath();ctx.roundRect(bx-5,py+6+capital.offset,bw+10,size+detailSize+16,5);ctx.fill();
  }
  ctx.font='600 '+size+'px "PingFang SC","Microsoft YaHei",sans-serif';
  ctx.fillStyle=active?'#ffedbd':r===0?'#c3cbd6':'#fffcf2';ctx.strokeStyle='#0a1323aa';ctx.lineWidth=3.3;
  const nameY=py+9+(capital?.offset??0);
  ctx.strokeText(tr(c.name),px,nameY,bw+4);ctx.fillText(tr(c.name),px,nameY,bw+4);
  ctx.fillStyle='#081423ed';ctx.fillRect(bx-1,by-1,bw+2,5);
  // Starting power is always half a bar, regardless of the current leader.
  const fill=c.hp/(c.hp+initialHP);
  ctx.fillStyle=powerColor(c.hp);
  ctx.fillRect(bx,by,Math.max(1,Math.round(bw*fill)),3);
  ctx.fillStyle='#fff4d4';ctx.fillRect(bx+Math.floor(bw/2),by-1,1,5);
  if(label.compact)return;
  const strategy=strategyLabel(c);
  ctx.font='600 '+detailSize+'px "PingFang SC","Microsoft YaHei",sans-serif';
  ctx.fillStyle=strategy.color??(r===0?'#aeb8c4':'#dce5ef');
  ctx.strokeStyle='#071321e6';
  ctx.strokeText(strategy.text,px,by+6,bw+4);ctx.fillText(strategy.text,px,by+6,bw+4);
}
let lastFrame=0,dirty=true;
function animate(t){
  const progress=sceneStart===null?0:Math.max(0,(t-sceneStart)*speed/1650);
  // Clear the final frame even when the next tick is less than 32 ms away.
  if(progress>=1){sceneStart=null;scenes=[];dirty=true}
  if(dirty||!document.hidden&&scenes.length&&t-lastFrame>=32){
    draw(progress);dirty=false;lastFrame=t;
  }
  requestAnimationFrame(animate);
}
function locate(x,y){
  const v=view(),mx=(x-v.x)/v.sx,my=(y-v.y)/v.sy;
  if(tabletop){
    const inside=b=>x>=b.left&&x<=b.right&&y>=b.top&&y<=b.bottom;
    const capital=tableLabels.findLast(l=>inside(l.marker));
    const label=capital??tableLabels.findLast(l=>!hiddenLabels.has(l.c.id)&&inside(l.box));
    const point=groundPoint(mx,my);
    return label?.c.id??atlas.hit(point.x,point.y);
  }
  const fs=labelSize();
  // A visible capital takes precedence over nearby text on a crowded map.
  if(hiddenLabels.size){
    for(const c of state.alive){
      if(Math.hypot((mx-c.x)*v.sx,(my-c.y)*v.sy)<=6)return c.id;
    }
  }
  // In overlapping labels the last country drawn is on top.
  for(let i=state.alive.length-1;i>=0;i--){
    const c=state.alive[i],dx=Math.abs(mx-c.x)*v.sx,dy=(my-c.y)*v.sy;
    const size=fs+(c.id===selected||c.id===hover?2:0),detail=Math.max(10,size-2);
    if(dy>=7&&hiddenLabels.has(c.id))continue;
    if(dy>=-6&&dy<=19+size+detail&&dx<=(dy<7?9:en?size*2.6+2:dy<18+size?size*2.2:detail*2+2))return c.id;
  }
  return atlas.hit(mx,my);
}
let pointerX,pointerY;
function hideTip(){hover=-1;$('tip').style.display='none';dirty=true}
function tooltip(x,y){
  const id=locate(x,y);
  if(id<0){hideTip();canvas.style.cursor='grab';return}
  const c=state.nations[id],tip=$('tip');
  pointerX=x;pointerY=y;hover=id;dirty=true;canvas.style.cursor='pointer';
  tip.innerHTML='<b>'+tr(c.name)+'</b>　<small>'+strategyLabel(c).text+'</small><div class="line">'+tr('国力值')+' '+c.hp+'<small>'+tr('领地')+' '+c.areas+'</small></div>'+
    (selected>=0&&selected!==id&&!state.nations[selected].dead?'<div>'+(en?'With ':'与')+tr(state.nations[selected].name)+' · '+tr(relNames[relation(id,selected)?.kind||0])+'</div>':'');
  tip.style.display='block';tip.style.left=clamp(x+15,5,vw-tip.offsetWidth-5)+'px';tip.style.top=clamp(y+16,5,vh-tip.offsetHeight-5)+'px';
}
function bindMapControls(){
  let drag;
  function setTabletop(enabled){
    if(tabletop===enabled)return;
    const before=view(),x=(vw/2-before.x)/before.sx,y=(vh/2-before.y)/before.sy;
    const center=tabletop?groundPoint(x,y):{x,y};
    tabletop=enabled;
    tableLabels=[];
    const after=view();
    panX=(W/2-(enabled?tableX(center):center.x))*after.sx;
    panY=(H/2-(enabled?tableY(center):center.y))*after.sy;
    constrain();hideTip();
    atlas.paint(selected);
    $('flatView').setAttribute('aria-pressed',!enabled);
    $('tableView').setAttribute('aria-pressed',enabled);
  }
  $('flatView').onclick=()=>setTabletop(false);
  $('tableView').onclick=()=>setTabletop(true);
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);
    drag={x:e.offsetX,y:e.offsetY,panX,panY};hideTip();
  };
  canvas.onpointermove=e=>{
    if(!drag){if(e.pointerType==='mouse')tooltip(e.offsetX,e.offsetY);return}
    panX=drag.panX+e.offsetX-drag.x;panY=drag.panY+e.offsetY-drag.y;
    constrain();dirty=true;canvas.style.cursor='grabbing';
  };
  canvas.onpointerup=e=>{
    if(drag&&Math.hypot(e.offsetX-drag.x,e.offsetY-drag.y)<5){
      const id=locate(e.offsetX,e.offsetY);selectCountry(id===selected?-1:id);
    }
    drag=null;canvas.style.cursor='grab';
  };
  canvas.onpointercancel=()=>{drag=null};
  canvas.onpointerleave=hideTip;
  canvas.addEventListener('wheel',e=>{e.preventDefault();setZoom(zoom*Math.exp(-e.deltaY*.002),e.offsetX,e.offsetY)},{passive:false});
  $('plus').onclick=()=>setZoom(zoom*1.35);
  $('minus').onclick=()=>setZoom(zoom/1.35);
  $('home').onclick=()=>setZoom(1);
  $('links').onclick=()=>{
    showLinks=!showLinks;dirty=true;
    $('links').innerHTML=icon(showLinks?'eye':'hidden');
    $('links').title=showLinks?tr('隐藏关系线'):tr('显示关系线');
    $('links').setAttribute('aria-pressed',showLinks);
  };
}
