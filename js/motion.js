"use strict";
// Use the same rounded coordinates for drawing and reserving label space.
function countryLabel(c,px,py,size){
  const bw=Math.round(size*(en?5.2:4.3)),bx=Math.round(px-bw/2),by=Math.round(py+size+12);
  const detailSize=Math.max(10,size-2);
  return {c,px,py,size,bw,bx,by,detailSize,
    // Canvas text fits the bar with two pixels of padding per side.
    box:{left:bx-4,right:bx+bw+4,top:py+4,bottom:by+detailSize+11}};
}
function overlaps(a,b){
  return a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
}
function centeredBox(x,y,w,h){
  return {left:x-w/2,right:x+w/2,top:y-h/2,bottom:y+h/2};
}
function linkControl(ax,ay,bx,by){
  return {mx:(ax+bx)/2-clamp((by-ay)*.22,-46,46),my:(ay+by)/2+clamp((bx-ax)*.22,-46,46)};
}
function planScenes(world,atlas,labels,X,Y,width,height,speed,focus,links,reduced){
  const blocked=labels.flatMap(l=>l.hidden?[l.marker]:[l.box,l.marker??centeredBox(l.px,l.py,20,20)]);
  const scenes=[],seen=new Set();
  const fits=box=>box.left>=2&&box.top>=2&&box.right<=width-2&&box.bottom<=height-2&&
    !blocked.some(other=>overlaps(box,other));
  const fresh=[];
  for(const e of world.events){
    if(e.turn!==world.turn)break;
    if(e.kind===5||e.kind!==4&&(!links||reduced))continue;
    if(focus>=0&&e.a!==focus&&e.b!==focus)continue;
    const key=Math.min(e.a,e.b)*world.n+Math.max(e.a,e.b);
    if(seen.has(key))continue;
    seen.add(key);
    if(e.kind===4||!world.nations[e.a].dead&&!world.nations[e.b].dead)fresh.push(e);
  }
  // Keep annexations ahead of ordinary encounters, and renewals last.
  const priority=e=>e.kind===4?2:e.renewal?0:1;
  fresh.sort((a,b)=>priority(b)-priority(a));
  const candidates=[];
  for(const e of fresh){
    candidates.push({e,pulseOnly:speed>=4||reduced||e.renewal});
  }
  for(const {e,pulseOnly} of candidates){
    if(scenes.length>=(speed===1?2:1))break;
    const a=world.nations[e.a],b=world.nations[e.b];
    const ax=X(a),ay=Y(a),bx=X(b),by=Y(b),{mx,my}=linkControl(ax,ay,bx,by);
    const annex=e.kind===4;
    const cx=annex?bx:(ax+bx+2*mx)/4,cy=annex?by:(ay+by+2*my)/4;
    const apart=(x,y)=>scenes.every(s=>Math.hypot(s.x-x,s.y-y)>Math.max(120,Math.min(width,height)*.2));
    const points=annex?[{x:cx,y:cy}]:atlas.crossings(e.a,e.b).map(p=>({x:X(p),y:Y(p)}));
    const distance=p=>(p.x-cx)**2+(p.y-cy)**2;
    points.sort((a,b)=>distance(a)-distance(b));
    let scene;
    // Check the entire swept area once, including outstretched swords and sparks.
    if(!pulseOnly){
      const dx=bx-ax,dy=by-ay,length=Math.hypot(dx,dy)||1;
      const tx=e.kind===1?dx/length*21:0,ty=e.kind===1?dy/length*21:0;
      for(const scale of annex?[1]:[1,.8,.65]){
        for(const p of points){
          // Shift the ground line slightly when a nearby label blocks the crossing.
          for(const offset of annex?[0]:[0,10,-10,19,-19]){
            const x=p.x,y=p.y+offset;
            if(!apart(x,y))continue;
            const box=annex?centeredBox(x,y-15,44,44):
              centeredBox(x,y-15*scale,(76+2*Math.abs(tx))*scale,(40+2*Math.abs(ty))*scale);
            if(!fits(box))continue;
            scene={e,x,y,box,scale,tx,ty,dir:dx<0?-1:1};
            break;
          }
          if(scene)break;
        }
        if(scene)break;
      }
    }
    if(!scene&&!pulseOnly&&!annex){
      // Try other full scenes before spending a slot on a fallback.
      candidates.push({e,pulseOnly:true});
      continue;
    }
    if(!scene){
      // On a busy border use a small pulse, or leave the event in the feed alone.
      for(const size of [32,20]){
        for(const {x,y} of [{x:cx,y:cy},...points]){
          const box=centeredBox(x,y,size,size);
          if(apart(x,y)&&fits(box)){scene={e,x,y,box,pulse:true};break}
        }
        if(scene)break;
      }
    }
    if(!scene)continue;
    if(!annex)scene.link={ax,ay,bx,by};
    blocked.push(scene.box);
    if(annex&&speed<=2){
      scene.caption=en?tr(a.name)+' annexed '+tr(b.name):b.name+' 被 '+a.name+' 吞并';
      for(const offset of [-56,26,-24,58]){
        const box=centeredBox(cx,cy+offset,156,32);
        if(fits(box)){scene.captionBox=box;blocked.push(box);break}
      }
    }
    scenes.push(scene);
  }
  return scenes;
}
