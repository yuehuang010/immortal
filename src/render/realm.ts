import { fbm, type Biome } from '../sim/mapgen';
import { hash2 } from '../sim/rng';
import type { PlayerId } from '../sim/types';
import { HIGH, WIDE, type Geography } from '../world/geography';
import type { Realm } from '../world/types';
import { sheet, pen, stamp, type Brush } from './atlas';

const unit=20;
const flags=['#2068bc','#bc2426','#86502a'];
const ground:Record<Biome,number[]>={vale:[186,173,81],forest:[99,128,59],highland:[178,143,99],marsh:[142,153,78]};
const dyes=[[30,104,202],[199,34,33],[119,70,34]];
const sat=(x:number)=>Math.max(0,Math.min(1,x));
const smooth=(x:number)=>sat(x)**2*(3-2*sat(x));

// Two chamfer sweeps measure distance to the nearest change of territory.
// All unknown cells are identical to open water before computing any edges.
function relief(geo:Geography,seen:boolean[],wide:number,high:number){
  const w=wide*unit/2,h=high*unit/2;
  const id=new Int16Array(w*h),dist=new Float32Array(w*h),noise=new Float32Array(w*h);
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
    const c=geo.at((x+.5)/10,(y+.5)/10);
    id[i]=seen[c]?c:-1;
    noise[i]=fbm(x/31,y/21,74)+.38*fbm(x/9,y/6,15);
    dist[i]=9999;
  }
  for(const step of [1,-1]){
    for(let i=step===1?0:id.length-1;i>=0&&i<id.length;i+=step){
      const j=i-step,k=i-w*step;
      if(i%w!==(step===1?0:w-1))dist[i]=Math.min(dist[i],id[j]!==id[i]?.5:dist[j]+1);
      if(k>=0&&k<id.length){
        dist[i]=Math.min(dist[i],id[k]!==id[i]?.5:dist[k]+1);
        if(i%w>0&&i%w<w-1)dist[i]=Math.min(dist[i],Math.min(dist[k-1],dist[k+1])+1.414);
      }
    }
  }
  // Filter signed distances across each shared edge so cell corners round
  // off without softening the line of ink. Keep the cells at junctions.
  const rounded=dist.slice(),labels=id.slice();
  for(let y=4;y<h-4;y++)for(let x=4;x<w-4;x++){
    const i=y*w+x;
    if(dist[i]>13)continue;
    let sum=0,other=-2,junction=false;
    for(let v=-4;v<=4;v++)for(let u=-4;u<=4;u++){
      const j=i+v*w+u,weight=(5-Math.abs(u))*(5-Math.abs(v));
      if(id[j]===id[i])sum+=dist[j]*weight;
      else{
        sum-=dist[j]*weight;
        if(other!==-2&&other!==id[j])junction=true;
        other=id[j];
      }
    }
    const signed=sum/625;
    if(!junction&&signed<0)labels[i]=other;
    rounded[i]=junction?dist[i]:Math.abs(signed);
  }
  return {w,h,id:labels,dist:rounded,noise};
}
type Relief=ReturnType<typeof relief>;
const pool=(x:number,y:number,n:number)=>fbm(x/26+n*.7,y/11+n,52)+n*.32;

function pigment(map:Relief,realm:Realm,own:PlayerId[],all:boolean){
  const {w,h,id,dist,noise}=map,b=sheet(w,h),img=b.createImageData(w,h),data=img.data;
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
    const c=id[i],d=dist[i],n=noise[i]-.69;
    const tooth=(hash2(x,y,90)-.5)*21;
    const slope=(noise[i+w+1]-noise[i-w-1]||0);
    let r,g,b;
    if(c<0){
      const shoal=Math.exp(-d/17), surf=d+2*n;
      const foam=148*sat(1.95-surf)+(1.1+1.6*n)*(
        75*sat(1.15-Math.abs(surf-4.3))+44*sat(1.1-Math.abs(surf-9.2)));
      const v=foam+n*66+27*(fbm(x/13,y/1.9,81)-.5);
      r=24+shoal*79+v;g=71+shoal*118+v;b=88+shoal*90+v*.81;
      if(!all){
        const warp=fbm(x/57,y/47,107);
        const cloud=fbm(x/34+warp*3,y/24+warp*2,82);
        const fog=smooth((d+warp*46+cloud*17-37)/36);
        const l=17+warp*44+cloud*41+n*26+smooth((cloud-.48)*4)*22+28*(1-smooth((d-20)/70));
        r+=(l*.89-13-r)*fog;g+=(l*.96-5-g)*fog;b+=(l+3-b)*fog;
      }
    }else{
      const biome=realm.regions[c].biome, base=ground[biome], dye=dyes[own[c]];
      const land=n*135+slope*175+32*(fbm(x/6,y/3,80)-.5);
      r=base[0]+land;g=base[1]+land*.83;b=base[2]+land*.58;
      if(biome==='marsh'){
        const level=pool(x,y,n);
        if(level<.49){
          const glint=fbm(x/6,y*1.6,76);
          const water=level*156+glint*34+(level>.45?47:0)+sat((glint-.73)*8)*63;
          r=water-14;g=water+58;b=water+49;
        }else if(level<.54){r+=42;g+=39;b+=28}
      }
      const tint=.48*Math.exp(-d/10)+.49*sat(4-d);
      r+=(dye[0]-r)*tint;g+=(dye[1]-g)*tint;b+=(dye[2]-b)*tint;
      const line=sat(1.55-d),trim=sat(1.1-Math.abs(d-4.3));
      r=r*(1-.72*line)+trim*73;g=g*(1-.74*line)+trim*61;b=b*(1-.69*line)+trim*39;
    }
    data[i*4]=r+tooth;data[i*4+1]=g+tooth;data[i*4+2]=b+tooth;data[i*4+3]=255;
  }
  b.putImageData(img,0,0);
  return b.canvas;
}

function landscape(g:Brush,map:Relief,realm:Realm,seen:boolean[],all:boolean){
  const {w,id,dist,noise}=map,width=map.w*2,height=map.h*2;
  const towns=realm.regions.filter((_,i)=>seen[i]);
  const paths=new Path2D(), road=new Uint8Array(id.length);
  for(const [a,b] of realm.links){
    const u=towns.find(t=>t.id===a),v=towns.find(t=>t.id===b);
    if(!u||!v)continue;
    const dx=v.x-u.x,dy=v.y-u.y,len=Math.hypot(dx,dy);
    paths.moveTo(u.x*unit,u.y*unit);
    for(let j=0;j<=100;j++){
      const t=j/100,offset=(fbm(t*4,u.seed,v.seed)-.5)*Math.sin(t*Math.PI)*3/len;
      const x=(u.x+t*dx+offset*dy)*unit,y=(u.y+t*dy-offset*dx)*unit;
      paths.lineTo(x,y);
      const a=Math.floor(x/2),b=Math.floor(y/2);
      for(let k=Math.max(0,b-7);k<=Math.min(map.h-1,b+7);k++)
        road.fill(1,k*w+Math.max(0,a-7),k*w+Math.min(w,a+8));
    }
  }
  const marks:{kind:Parameters<typeof stamp>[1],x:number,y:number,s:number,seed:number}[]=[];
  const mills=new Set<number>();
  const openSlope=(x:number,y:number,size:number)=>{
    if(y<115*size+7)return false;
    for(let v=0;v<110*size;v+=10){
      const radius=(67-v/size*.5)*size;
      for(let u=-radius;u<=radius;u+=9){
        const i=((y-v)>>1)*w+((x+u)>>1);
        if(road[i]||id[i]<0&&v>75*size)return false;
      }
    }
    return true;
  };
  for(let j=0;j<height;j+=10)for(let l=0;l<=width-12;l+=12){
    const rand=(k:number)=>hash2(l,j,k);
    const x=l+rand(0)*12,y=j+rand(1)*10,i=(y>>1)*w+(x>>1),c=id[i],d=dist[i]*2;
    const put=(kind:Parameters<typeof stamp>[1],s:number)=>marks.push({kind,x,y,s,seed:rand(9)});
    if(c<0){
      if(d>26&&(all||d<53)&&rand(2)<.017)put('wave',.42+rand(3)*.6);
      continue;
    }
    if(d<16||road[i]||towns.some(t=>Math.abs(x-t.x*unit)<68&&y>t.y*unit-65&&y<t.y*unit+91))continue;
    const biome=realm.regions[c].biome,f=noise[i],chance=rand(3),s=.52+rand(4)*.48;
    if(biome==='highland'&&d>32&&chance<.084&&f>.51){
      let size=Math.min(d/78,s*1.14);
      if(!openSlope(x,y,size))size*=.65;
      if(size>.33&&openSlope(x,y,size)&&!towns.some(t=>Math.abs(x-t.x*unit)<109&&Math.abs(y-42-t.y*unit)<85))put('peak',size);
    }else if(biome==='forest'&&chance<.64+(.68-f)*1.3){
      put(rand(5)<.8?'fir':'oak',Math.min(s,d/32));
    }else if(biome==='vale'&&!mills.has(c)&&d>55&&chance<.08&&openSlope(x,y,.59)
      &&!towns.some(t=>Math.abs(x-t.x*unit+60)<65&&Math.abs(y-t.y*unit+37)<72)){
      put('mill',.91);mills.add(c);
    }else if(biome==='marsh'){
      const level=pool(x>>1,y>>1,f-.69);
      if(level>.46&&level<.68&&chance<.25)put('rush',s);
      else if(level<.39&&chance<.06)put('wave',s*.7);
      else if(level>.73&&chance<.19)put('oak',s*.76);
    }else if(biome==='vale'&&f>.8&&chance<.15&&d>27)put('field',s);
    else if(f<.56&&chance<.33)put(biome==='vale'?'oak':'fir',s*.78);
    else if(chance<.18)put('grass',s);
  }
  marks.sort((a,b)=>a.y-b.y);
  for(const m of marks)stamp(g,m.kind,m.x,m.y,m.s,m.seed);
  for(const [color,size] of [['#42231059',15],['#542f1e',9],['#c28a4d',6],['#ffecad',4]] as const){
    g.lineWidth=size;g.strokeStyle=color;
    if(size===4)g.setLineDash([10,7]);
    g.stroke(paths);
  }
  g.setLineDash([]);
}

function compass(g:Brush){
  g.save();g.scale(.5,.5);
  const p=pen(g),gold='#efd297',dark='#34221a';
  for(let j=0;j<16;j++){
    g.rotate(Math.PI/8);
    p('#ffe4aa26',1,0,80,0,2100);
  }
  for(const [r,color,l] of [[73,gold,1],[63,dark,12],[68,gold,2],[58,gold,2],[43,gold,1]] as const){
    g.beginPath();g.arc(0,0,r,0,7);g.strokeStyle=color;g.lineWidth=l;g.stroke();
  }
  for(let j=0;j<64;j++){
    g.rotate(Math.PI/32);p(gold,j%4?1:3,0,67,0,j%4?63:59);
  }
  for(let j=0;j<8;j++){
    g.rotate(Math.PI/4);
    const len=j%2?90:56;
    p(dark,0,-13,0,0,-len,13,0,0,12);p(gold,1.6,-13,0,0,-len,13,0);
    p(gold,0,-12,0,0,-len,0,4);
  }
  g.beginPath();g.arc(0,0,10,0,7);g.fillStyle='#913420';g.fill();g.stroke();
  g.fillStyle=gold;g.font='bold 22px Georgia';g.textAlign='center';g.fillText('N',0,-96);
  g.restore();
}
function banner(g:Brush,x:number,y:number,owner:PlayerId){
  g.save();g.translate(x-38,y-14);
  const p=pen(g);
  p('#372112',5,0,11,0,-67);p('#ffd480',2,-1,9,-1,-67);
  if(owner===0){
    const cloth=[0,-60,-19,-63,-47,-57,-37,-44,-48,-29,-19,-35,0,-32,0,-60];
    p('#381812',6,...cloth);p(flags[owner],0,...cloth);p('#ffd883',2,...cloth);
    p('#210f174f',0,-19,-61,-12,-59,-12,-35,-19,-36);
    p('#ffeba8',0,-23,-58,-20,-51,-14,-49,-20,-46,-23,-39,-26,-46,-32,-49,-26,-51);
  }else{
    // Land still to be fought for has a hanging shield of cloth with crossed swords, so that shape tells it apart as well as colour.
    const cloth=[0,-62,-42,-62,-42,-34,-21,-20,0,-34,0,-62];
    p('#381812',6,...cloth);p(flags[owner],0,...cloth);p('#ffd883',2,...cloth);
    for(const s of [-1,1]){const at=(a:number,b:number)=>[-21+s*a,b];
      p('#ffefc0',4,...at(-11,-56),...at(8,-35));p('#ffefc0',3,...at(1,-35),...at(9,-42));p('#ffefc0',4,...at(8,-35),...at(11,-31));}
  }
  p('#ffcf64',0,-5,-66,0,-74,5,-66,0,-60);
  g.restore();
}

function paintBase(land:Realm,shores:Geography,own:PlayerId[],seen:boolean[],sea:Sea){
  // The same world moved right and down, with open water all round it.
  const {left,top,wide,high}=sea,width=wide*unit,height=high*unit;
  const realm:Realm={...land,regions:land.regions.map(r=>({...r,x:r.x+left,y:r.y+top}))};
  const geo:Geography={...shores,at:(x,y)=>shores.at(x-left,y-top)};
  const map=relief(geo,seen,wide,high),g=sheet(width,height),all=seen.every(Boolean);
  g.drawImage(pigment(map,realm,own,all),0,0,width,height);
  landscape(g,map,realm,seen,all);

  realm.regions.forEach((t,i)=>{if(seen[i])banner(g,t.x*unit,t.y*unit,own[i])});
  // Fine paper grain unifies the pen work and washes.
  const img=g.getImageData(0,0,width,height),a=img.data;
  for(let y=0,i=0;y<height;y++)for(let x=0;x<width;x++,i+=4){
    const v=(hash2(x,y,131)-.5)*17;
    a[i]+=v;a[i+1]+=v;a[i+2]+=v;
  }
  g.putImageData(img,0,0);
  return {map,canvas:g.canvas};
}

/** Water painted round the world, and the size of it all, in the world's units. */
interface Sea { left: number; top: number; wide: number; high: number }
/** Where the world's corner is on the canvas, and how many of its pixels make one unit. */
export interface RealmView { x: number; y: number; scale: number }
const kept=new WeakMap<Geography,ReturnType<typeof paintBase>&{key:string;sea:Sea}>();
/** Paints the world to fill the canvas. `free` is the width and height the panel leaves open. */
export function paintRealm(canvas: HTMLCanvasElement, realm: Realm, geo: Geography, owners: Record<string, PlayerId>, sight: Set<string>, chosen: string | null, view: RealmView, free: { w: number; h: number }): void {
  const seen=realm.regions.map(t=>sight.has(t.id)),own=realm.regions.map(t=>owners[t.id]);
  const key=JSON.stringify([realm.regions.map(({id,x,y,biome,seed})=>[id,x,y,biome,seed]),realm.links,seen,own]);
  let base=kept.get(geo);
  const {x,y,scale}=view,left=Math.max(0,x/scale),top=Math.max(0,y/scale),right=(canvas.width-x)/scale,bottom=(canvas.height-y)/scale;
  const had=base?.sea,fits=had&&had.left>=left&&had.top>=top&&had.wide-had.left>=right&&had.high-had.top>=bottom;
  if(!base||base.key!==key||!fits){
    // Some water to spare, so that small changes of the window need no new painting.
    const l=Math.ceil(left/8+.5)*8,t=Math.ceil(top/8+.5)*8;
    const sea={left:l,top:t,wide:l+Math.ceil(Math.max(WIDE,right)/8+.5)*8,high:t+Math.ceil(Math.max(HIGH,bottom)/8+.5)*8};
    base={key,sea,...paintBase(realm,geo,own,seen,sea)};
    kept.set(geo,base);
  }
  const g=canvas.getContext('2d')!,pick=realm.regions.findIndex(t=>t.id===chosen&&sight.has(t.id));
  g.save();g.resetTransform();g.globalAlpha=1;g.filter='none';g.shadowColor='transparent';g.globalCompositeOperation='source-over';
  const {sea}=base,place=(c:HTMLCanvasElement)=>g.drawImage(c,x-sea.left*scale,y-sea.top*scale,sea.wide*scale,sea.high*scale);
  g.imageSmoothingQuality='high';
  place(base.canvas);
  if(pick>=0){
    const {w,h,dist,id}=base.map;
    const b=sheet(w,h),glow=b.createImageData(w,h),a=glow.data;
    for(let i=0;i<id.length;i++)if(id[i]===pick){
      const d=dist[i],rim=Math.exp(-Math.abs(d-4)*.23);
      a[i*4]=255;a[i*4+1]=172+rim*90;a[i*4+2]=35+rim*130;
      a[i*4+3]=39+rim*216;
    }
    b.putImageData(glow,0,0);
    g.globalCompositeOperation='screen';place(b.canvas);
  }
  g.globalCompositeOperation='source-over';
  const {w,h,id}=base.map,size=Math.min(free.w,free.h)*.16,pad=size*.72;
  // The compass takes the first corner without land under it.
  const spot=[[pad,pad],[pad,free.h-pad],[free.w-pad,pad],[free.w-pad,free.h-pad]].find(([u,v])=>{
    for(let j=-1;j<=1;j+=.25)for(let i=-1;i<=1;i+=.25){
      const a=Math.floor(((u+i*pad-x)/scale+sea.left)*unit/2),b=Math.floor(((v+j*pad-y)/scale+sea.top)*unit/2);
      if(a>=0&&b>=0&&a<w&&b<h&&id[b*w+a]>=0)return false;
    }
    return true;
  });
  if(spot){g.translate(spot[0],spot[1]);g.scale(size/100,size/100);compass(g);}
  g.restore();
}
