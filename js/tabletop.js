"use strict";
// The far edge is narrower. The same perspective divide places the ground,
// capitals and diplomacy scenes. Inverting it gives the original land pixel.
const tableTaper=.27;
function tableScale(y){return (1-tableTaper)/(1-tableTaper*y/H)}
function tableX(p){return W/2+(p.x-W/2)*tableScale(p.y)}
function tableY(p){return p.y*tableScale(p.y)}
function groundPoint(x,y){
  const scale=1-tableTaper+tableTaper*y/H;
  return {x:W/2+(x-W/2)/scale,y:y/scale};
}

// Oblique map. Build the shoreline and scenery once per world, independently
// of the simulation's random stream. Keep the original grid intact for 2D.
function makeTabletop(world,screen,edges){
  const {w,h,pixels,shade,data}=world.grid,scale=w/W;
  const ground=document.createElement('canvas');
  ground.width=w;ground.height=h;
  const pen=ground.getContext('2d');
  const image=new ImageData(w,h),rgba=image.data;
  const random=randomGenerator(world.seed^0x3472b1),{noise}=world.land;
  const depth=37;
  // Scan down each column. Land hides any cliff behind it. Store the source
  // province of exposed rock so even a narrow island's front face is clickable.
  const surface=pixels.slice();
  const last=new Int32Array(w).fill(-100),cliff=new Uint8Array(w);
  for(let j=0;j<h;j++){
    for(let i=0;i<w;i++){
      const p=j*w+i,k=p*4;
      rgba[k+3]=255;
      if(pixels[p]>=0){
        last[i]=j;
        // Tiny specks of land should form rocks, not needle-shaped pillars.
        if(pixels[p+w]<0){
          const support=[-5,5,-4*w,-4*w-4,-4*w+4].filter(d=>pixels[p+d]>=0).length;
          cliff[i]=Math.min(depth,5+support*11);
        }
        continue;
      }
      const drop=j-last[i];
      if(drop<=cliff[i]){
        surface[p]=pixels[p-drop*w];
        const strata=noise(i/13,drop/21)*23+noise(i/3,0)*9-drop*1.42;
        const sand=drop<=6;
        rgba[k]=(sand?222:139)+strata;
        rgba[k+1]=(sand?187:106)+strata;
        rgba[k+2]=(sand?119:85)+strata;
      }else{
        // The flat map's sea already encodes the depth of the coastal shelf.
        const shelf=Math.max(0,data[k+1]-33);
        const fade=Math.min(1,i/60,j/60,(w-i)/60,(h-j)/60);
        const light=fade*(shelf*2.45+noise(i/120,j/33)*4+Math.max(0,1-(drop-cliff[i])/52)*45);
        const foam=drop<=cliff[i]+3?57:drop<=cliff[i]+12?-21:0;
        rgba[k]=11+light*.23+foam;
        rgba[k+1]=33+light+foam;
        rgba[k+2]=51+light*1.03+foam;
      }
    }
  }
  function hit(x,y){
    if(x<0||y<0||x>=W||y>=H)return -1;
    return world.owners[surface[Math.floor(y*scale)*w+Math.floor(x*scale)]]??-1;
  }
  const scenery=document.createElement('canvas');
  scenery.width=w;scenery.height=h;
  const brush=scenery.getContext('2d');
  brush.scale(scale,scale);
  const {poly,oval}=miniatureShapes(brush);
  // Broken reflections, with the open sea fading into the viewport.
  for(let i=0;i<1550;i++){
    const x=40+random()*(W-80),y=40+random()*(H-80);
    if(hit(x,y)>=0||hit(x+8,y)>=0)continue;
    const width=2+random()*8;
    poly('#92e2e842',x,y,x+width,y-.7,x+width*.65,y+1);
    if(random()<.23){
      brush.fillStyle='#ccf8ee55';brush.fillRect(x-2,y+3,width*.6,.9);
    }
  }
  // Small clusters read as forests and mountain ranges when zoomed out.
  const props=[];
  for(let i=0;i<500;i++){
    const x=random()*W,y=random()*H;
    if(hit(x,y)<0)continue;
    const peak=random()<.21,count=peak?3:4+Math.floor(random()*7);
    for(let n=0;n<count;n++){
      const px=x+(random()-.5)*46,py=y+(random()-.5)*30;
      const size=peak?14+random()*23:6+random()*10;
      if(world.land.height(px,py)<size*.67||world.nations.some(c=>Math.hypot(px-c.x,py-c.y)<28+size))continue;
      if(peak&&[[-1,0],[1,0],[0,-1]].some(([u,v])=>hit(px+u*size,py+v*size)!==hit(px,py)))continue;
      props.push({px,py,size,peak});
    }
  }
  for(const {px,py,size,peak} of props.sort((a,b)=>a.py-b.py)){
    brush.save();brush.translate(px,py);brush.scale(size,size*1.45);
    if(peak){
      poly('#21263751',-1,0,.9,-.15,1.6,.35,.36,.29);
      poly('#c4b996',-1,0,-.09,-1,.12,.14);
      poly('#746f69',-.09,-1,.46,-.54,.95,0,.12,.14);
      poly('#504e52',-.09,-1,.12,.14,.39,.09);
      poly('#ebe8cf',-.51,-.54,-.09,-1,.26,-.71,.09,-.6,-.06,-.68,-.19,-.52,-.29,-.63);
      poly('#a7bac3',-.09,-1,.26,-.71,.09,-.6,-.06,-.68);
    }else{
      oval('#122c3647',.23,0,.6,.17);
      brush.fillStyle='#503b2c';brush.fillRect(-.06,-.3,.12,.36);
      poly('#184b45',-.42,-.16,0,-1.18,.42,-.16,0,-.06);
      poly(random()<.5?'#659458':'#80a55d',-.42,-.16,0,-1.18,0,-.06);
      poly('#2c6350',-.32,-.5,0,-1.28,.32,-.5,0,-.4);
      poly('#9fbb65',-.32,-.5,0,-1.28,0,-.4);
    }
    brush.restore();
  }
  function paint(selected){
    for(let p=0;p<pixels.length;p++){
      if(pixels[p]<0)continue;
      const id=world.owners[pixels[p]],color=paletteRGB[world.nations[id].color];
      const light=shade[p]*.48+(id===selected?43:9);
      rgba[4*p]=color[0]*1.12+light;
      rgba[4*p+1]=color[1]*1.12+light;
      rgba[4*p+2]=color[2]+light;
    }
    pen.putImageData(image,0,0);
    pen.lineCap='round';
    for(const {a,b,path} of edges.values()){
      const left=world.owners[a],right=world.owners[b];
      if(left===right)continue;
      const chosen=left===selected||right===selected;
      pen.strokeStyle=b<0?'#ffe6ad':'#332c36ad';pen.lineWidth=b<0?3.5:4;pen.stroke(path);
      if(chosen||b>=0){
        pen.strokeStyle=chosen?'#fff0a2':'#ffefcdca';pen.lineWidth=chosen?4:1.6;pen.stroke(path);
      }
    }
    pen.drawImage(scenery,0,0);
    // Project the static terrain once per repaint, never per animation frame.
    screen.fillStyle='#0b2133';screen.fillRect(0,0,w,h);
    for(let row=0;row<h;row++){
      const f=1-tableTaper+tableTaper*(row+.5)/h;
      const sourceY=(row+.5)/f-.5;
      screen.drawImage(ground,0,sourceY,w,1,w*(1-f)/2,row,w*f,1);
    }
  }
  return {paint,hit};
}

function miniatureShapes(pen){
  function poly(color,x,y,...points){
    pen.fillStyle=color;pen.beginPath();pen.moveTo(x,y);
    for(let i=0;i<points.length;i+=2)pen.lineTo(points[i],points[i+1]);
    pen.closePath();pen.fill();
  }
  function oval(color,x,y,w,h){
    pen.fillStyle=color;pen.beginPath();pen.ellipse(x,y,w,h,0,0,Math.PI*2);pen.fill();
  }
  return {poly,oval};
}

// A common building scale keeps masonry and windows consistent as a town
// adds walls and towers. The footprint also reserves space for names and events.
const fortSizes=[[46,27],[52,44],[76,62],[90,76],[108,94]];
const capitalThresholds=[40,80,120,240];
function capitalLayout(label,zoom,king,fontSize=label.size,neighbors=[]){
  const {c,px,py}=label;
  const tier=capitalThresholds.filter(power=>c.hp>=power).length;
  const distance=tableScale(c.y)/tableScale(H/2);
  let scale=Math.min(2,fontSize/31*zoom**.72)*distance;
  // Leave room for nearby gates even along the foreshortened north coast.
  for(const other of neighbors){
    if(other===label)continue;
    const spacing=Math.max(Math.abs(px-other.px),Math.abs(py-other.py));
    scale=Math.min(scale,spacing/(fortSizes[tier][0]*.92));
  }
  const width=fortSizes[tier][0]*scale,height=fortSizes[tier][1]*scale;
  const front=width*.16,offset=Math.max(0,Math.ceil(front-5));
  label.capital={tier,scale,width,height,offset};
  label.marker={left:px-width/2-1,right:px+width/2+1,top:py-height-(king?19:1),bottom:py+front+1};
  label.by+=offset;label.box.top+=offset;label.box.bottom+=offset;
}

const fortSprites=new Map();
function drawCapital(pen,label,ring){
  const {px,py,c,capital:{tier,scale,width,height}}=label;
  const color=c.color%4,key=tier*4+color;
  if(!fortSprites.has(key))fortSprites.set(key,makeFort(tier,color));
  if(ring){
    pen.strokeStyle=ring;pen.lineWidth=2.5;
    pen.beginPath();pen.ellipse(px,py,width*.51+2,width*.16+2,0,0,Math.PI*2);pen.stroke();
  }
  pen.imageSmoothingQuality='high';
  pen.drawImage(fortSprites.get(key),px-width*.55,py-height,width*1.35,height+width*.21);
  pen.imageSmoothingQuality='low';
}

// Original miniature buildings, lit from the upper left. Bake the detailed
// stonework into a small set of reusable sprites for the moving map.
function makeFort(tier,color){
  const [w,h]=fortSizes[tier],sprite=document.createElement('canvas');
  sprite.width=Math.ceil(w*1.35*3);sprite.height=Math.ceil((h+w*.21)*3);
  const p=sprite.getContext('2d'),{poly,oval}=miniatureShapes(p);
  p.scale(3,3);p.translate(w*.55,h);p.lineJoin='round';
  const ink='#2a2021',gold='#ffcf61',light='#fff1c7',stone='#ddbc92',dark='#947259';
  const fabric=['#246eb2','#b22728','#197664','#713b9e'][color];
  const roof=tier===4?['#688db6','#305184','#182b53']:['#f59847','#bb4624','#712519'];
  function face(fill,...points){
    poly(fill,...points);p.strokeStyle=ink;p.lineWidth=1.3;p.stroke();
  }
  function rect(fill,x,y,width,height){
    p.fillStyle=fill;p.fillRect(x,y,width,height);
  }
  function banner(x,y){
    rect(ink,x-1,y-13,2,15);rect(gold,x-.6,y-13,.8,14);
    face(fabric,x,y-13,x+8,y-14,x+17,y-11,x+13,y-8,x+16,y-5,x+7,y-7,x,y-6);
    poly(gold,x+3,y-10,x+6,y-13,x+9,y-10,x+6,y-8);
    oval(gold,x,y-14,1.5,1.5);
  }
  function arch(x,y,r,fill){
    p.beginPath();p.moveTo(x-r,y);p.arc(x,y-r*1.5,r,Math.PI,2*Math.PI);
    p.lineTo(x+r,y);p.fillStyle=fill;p.fill();
  }
  function hut(x,y,size){
    p.save();p.translate(x,y);p.scale(size,size);
    face('#b79063',-9,-2,-9,-10,1,-17,10,-10,10,-2,1,1);
    poly('#735043',1,0,1,-12,10,-10,10,-2);
    rect(ink,-6,-7,4,7);rect(ink,5,-7,2,3);
    // Uneven thatch, a patched roof and exposed rafters.
    face('#a8753c',-12,-9,-5,-19,5,-21,13,-10,7,-10,5,-8,1,-9,-1,-7);
    poly('#ebc480',-11,-10,-5,-19,5,-20,-1,-8);
    poly('#765137',-2,-15,2,-16,0,-11,-4,-11);
    poly('#583523',5,-20,7,-18,11,-10,9,-10);
    p.restore();
  }
  // Angled curtain wall, with lit merlons and staggered courses of stone.
  function wall(x,y,endX,endY,height){
    p.save();p.translate(x,y);p.transform(1,(endY-y)/(endX-x),0,1,0,0);
    const span=endX-x,lit=endY>y;
    face(lit?stone:dark,0,0,span,0,span,-height,0,-height);
    for(let j=4;j<height;j+=4){
      rect('#50302363',0,-j,span,.65);
      for(let i=j%8;i<span;i+=8)rect('#50302363',i,-j,.65,4);
    }
    rect('#61402d',0,-height,span,2);
    rect(light,0,-height-1,span,1);
    for(let i=1;i<span-2;i+=6){
      rect(ink,i-1,-height-5,5,5);
      rect(lit?light:stone,i,-height-4,3.5,4);
    }
    p.restore();
  }
  function tower(x,y,r,rise,style){
    p.save();p.translate(x,y);
    const timber=style==='wood',top=-rise;
    face(timber?'#aa6132':stone,-r,-2,-r,top,r,top,r,-2,0,1);
    poly(timber?'#67351d':dark,0,0,0,top,r-1,top,r-1,-2);
    rect(timber?'#e3a353':light,-r+1,top,2,rise-3);
    for(let j=top+5;j<-3;j+=5){
      rect('#472a2352',-r+1,j,2*r-2,.8);
      rect('#4731235c',(j-top)%10?-r*.5:r*.5,j,1,4);
    }
    if(timber){
      for(const i of [-r+2,0,r-2])rect(ink,i,top,1.8,rise-2);
      poly('#56301e',-r,top+3,-r,top+7,r,-2,r,-6);
    }
    for(const i of [-.5,.48])arch(i*r,top+10,Math.min(1.5,r*.18),ink);
    rect(ink,-r-1,top-1,r*2+2,3);
    p.translate(0,top);
    if(style==='keep'){
      face(stone,-r-1,-4,0,-8,r+1,-4,0,0);
      poly(ink,-r+2,-4,0,-6,r-2,-4,0,-2);
      for(let i=-r;i<=r;i+=r/2){
        const j=-Math.abs(i)*.35;
        rect(ink,i-2.6,j-5,5.2,6);rect(i<=0?light:stone,i-1.8,j-4,3.6,4.5);
      }
    }else{
      const peak=style==='spire'?2.5*r:1.43*r;
      const colors=timber?['#ffe08f','#c98a3c','#81502b']:roof;
      face(colors[1],-r-2,-2,0,-peak,r+2,-2,0,1);
      poly(colors[0],-r,-2,0,-peak,-r*.35,-1);
      poly(colors[2],0,-peak,r+1,-2,1,0);
      for(let j=1;j<=3;j++){
        const t=j/4;
        poly('#4b1e1652',-r*t,-peak*(1-t)-2,0,-peak*(1-t),0,-peak*(1-t)+1);
      }
      if(style==='spire')oval(gold,0,-peak,1.6,1.6);
    }
    p.restore();
  }
  function gate(x,y,r){
    face(dark,x-r,y,x-r,y-15,x+r,y-15,x+r,y);
    rect(light,x-r,y-15,r*2,3);
    for(const i of [-1,0,1])rect(stone,x+i*(r-1)-1.5,y-19,3,5);
    arch(x,y,5.3,light);arch(x,y,4,ink);
    for(let i=-2;i<=2;i+=2)rect('#92532f',x+i,y-7,1,7);
    poly('#e7c18b',x-4,y,x+4,y,x+10,y+4,x+2,y+4);
    rect(fabric,x-r+1,y-13,2.5,7);rect(fabric,x+r-3,y-13,2.5,7);
  }
  oval('#18112357',w*.1,1,w*.55,w*.14);
  poly('#22182852',-w*.4,0,w*.22,-w*.19,w*.78,-1,w*.25,w*.14);
  if(tier===0){
    oval('#9f7750',0,0,21,5);
    poly('#e1b97d',-6,0,3,-6,6,-5,-2,1,4,7,-1,7);
    hut(10,-5,.82);hut(-10,1,1);
    poly(ink,7,0,19,-2,19,0,7,2);
    rect('#5b3c26',8,-3,2,8);rect('#5b3c26',16,-4,2,6);
  }else if(tier===1){
    tower(-7,-4,10,12,'wood');tower(10,-1,7,9,'wood');
    for(let i=-22;i<=22;i+=4){
      const j=7-Math.abs(i)*.34;
      if(Math.abs(i)<5)continue;
      face('#9b592d',i-2,j,i-2,j-9,i,j-12,i+2,j-9,i+2,j);
      rect('#ffc465',i-1,j-9,1,9);
    }
    banner(-7,-28);
  }else{
    const flank=6+tier*8,front=tier*2+4;
    if(tier===2){
      tower(-4,-7,13,21,'tile');
      banner(-4,-46);
    }else{
      tower(-flank*.62,-11,8,25,'spire');
      tower(flank*.62,-13,8,27,'spire');
      if(tier===4){
        tower(-10,-14,10,39,'spire');tower(9,-16,9,34,'spire');
        banner(-10,-78);banner(9,-72);
      }
      tower(0,-8,15,tier===3?42:37,'keep');
      if(tier===3)banner(0,-59);
      rect(fabric,-3,-39,7,16);poly(gold,-3,-34,.5,-38,4,-34,.5,-30);
    }
    wall(-flank,-3,5,front,11+tier*2);
    wall(5,front,flank,-6,11+tier*2);
    tower(-flank,-3,8,12+tier*3,tier===4?'spire':'keep');
    tower(flank,-6,8,13+tier*3,tier===4?'spire':'keep');
    if(tier===4){
      tower(-14,7,7,23,'keep');tower(21,4,7,23,'keep');
    }
    gate(5,front,9);
  }
  return sprite;
}
