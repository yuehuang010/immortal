import { hash2 } from '../sim/rng';

export type Brush = CanvasRenderingContext2D;
export function sheet(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.lineJoin = g.lineCap = 'round';
  return g;
}

export function pen(g: Brush) {
  return (color: string, width: number, ...pts: number[]) => {
    g.beginPath();
    for (let i=0; i<pts.length; i+=2) g[i ? 'lineTo':'moveTo'](pts[i],pts[i+1]);
    if (width) { g.strokeStyle=color; g.lineWidth=width; g.stroke(); }
    else { g.fillStyle=color; g.fill(); }
  };
}

type Mark = 'fir'|'oak'|'peak'|'rush'|'field'|'mill'|'grass'|'wave';
const ink='#342e23';
const cache = new Map<string, HTMLCanvasElement>();
// Make small families of brush stamps. The local origin is the foot of the motif.
export function stamp(g: Brush, kind: Mark, x:number, y:number, s:number, seed:number) {
  const variant=Math.floor(seed*16), key=kind+variant;
  let img=cache.get(key);
  if (!img) {
    const b=sheet(192,152), p=pen(b);
    b.translate(88,128);
    let i=0;
    const r=()=>hash2(variant,i++,73);
    const oval=(color:string,u:number,v:number,w:number,h:number)=>{
      b.beginPath(); b.ellipse(u,v,w,h,0,0,7); b.fillStyle=color; b.fill();
    };
    if(kind==='peak'){
      const height=64+r()*47, top=r()*32-16;
      const ridge=[top,-height];
      for(let j=1;j<=6;j++) ridge.push(top*(1-j/6)+r()*14-6,-height*(1-j/6)-r()*7);
      const side=(sign:number)=>{
        const edge=[top,-height];
        for(let j=1;j<=10;j++){
          const t=j/10;
          edge.push(top*(1-t)+sign*(t*63+r()*8),-height*(1-t)-r()*10);
        }
        const rev=[];
        for(let j=ridge.length-2;j>=0;j-=2) rev.push(ridge[j],ridge[j+1]);
        const wash=b.createLinearGradient(0,-height,0,2);
        wash.addColorStop(0,sign<0?'#ffeab9':'#77777c');
        wash.addColorStop(.72,sign<0?'#c99459':'#564848');
        wash.addColorStop(1,sign<0?'#bd8b5500':'#58473500');
        b.beginPath();
        const face=[...edge,...rev];
        for(let j=0;j<face.length;j+=2)b.lineTo(face[j],face[j+1]);
        b.fillStyle=wash;b.fill();
        b.save();b.clip();
        for(let j=0;j<27;j++){
          const u=top+sign*(r()*49-9),v=-height*r();
          const len=r()*32+9;
          p(sign<0?(j%3?'#74402265':'#fff4b990'):(j%3?'#24233166':'#e3b78266'),0,u,v,u-sign*4,v+12,u+sign*len*.75,v+len,u+sign*4,v+6);
        }
        const snow=-height*.7;
        p(sign<0?'#fff6d9':'#b6c2c1',0,top-45,-height-1,top+45,-height-1,top+sign*33,snow+13,top+sign*19,snow-4,top+sign*18,snow+9,top+sign*10,snow,top+sign*14,snow+19,top+sign*2,snow-5,top-sign*9,snow+8,top-sign*24,snow);
        b.restore();
        p('#392d2a',2.5,...edge.slice(0,-4));
        p('#49312699',1.4,...edge.slice(-6));
      };
      side(1);side(-1);
      p('#403137aa',1.4,...ridge.slice(2,-2));
    } else if(kind==='fir'||kind==='oak'){
      oval('#21251b51',6,0,16,4); oval('#22231ab0',2,-1,9,3);
      p(ink,4,0,0,0,-21);
      p('#d19955',1,-1,-1,-1,-20);
      if(kind==='fir'){
        const h=37+r()*21;
        const light=['#a7b95d','#81a659','#c0bd63','#8ab273'][variant%4];
        for(let j=0;j<4;j++){
          const v=-6-j*(h-24)/3,w=15-j*2.6;
          const edge=[0,v-20,-w*.54,v-9,-w*.36,v-10,-w,v-2,-w*.67,v-3,-w*.8,v+1,-2,v-1,2,v+2,w*.65,v-1,w,v,w*.56,v-7,w*.81,v-6,0,v-20];
          p('#203e32',0,...edge);p('#20291e',1.6,...edge);
          p('#49703e',0,0,v-19,-w*.86,v-2,-3,v-5,2,v,-1,v-9,5,v-5);
          p(light,0,0,v-20,-w*.8,v-4,-4,v-8,-3,v-5,1,v-12,3,v-10);
        }
      }else{
        const gold=variant%3===0;
        for(let j=0;j<8;j++){
          const u=[0,9,-9,6,-6,0,-7,2][j],v=[-18,-21,-20,-28,-28,-34,-25,-27][j];
          oval('#34361d',u,v,11,10);
          oval(gold?'#976224':'#546729',u,v,9.7,8.7);
          oval(gold?'#da9934':'#94a33b',u-2,v-2,7.7,6);
          for(let l=0;l<7;l++)oval(gold?'#ffda70':'#d8cf61',u-7+r()*9,v-7+r()*5,1+r()*2,1.5);
        }
      }
    }else if(kind==='rush'||kind==='grass'){
      const wet=kind==='rush';
      if(wet){p('#fff4b8aa',1.6,-23,2,5,2,17,1);p('#253b31',3,-12,0,13,0)}
      for(let j=0;j<12;j++){
        const u=r()*21-10,h=r()*(wet?24:7)+3;
        p(j%2?'#414022':'#c9ac42',0,u-2,0,u*1.65,-h,u+2,0);
        if(wet&&j%4===0)p('#653814',3,u*1.65,-h,u*1.7,-h-5);
      }
    }else if(kind==='field'){
      const u=r()*24-12,v=r()*13-6;
      p(['#c68129','#f6ce59','#ab7835','#d8b045'][variant%4],0,-32,0,-32+u,-23,26+u,v-23,26,v);
      for(let j=0;j<11;j++){
        const a=-32+j*5.3,d=j*v/11;
        p('#74401f9c',2,a,d,a+u,d-23);
        p('#ffe296cc',1.6,a+2,d,a+u+2,d-23);
      }
      p('#674425',2,-32,0,26,v,26+u,v-23);
    }else if(kind==='mill'){
      oval('#432c2066',8,0,24,5);
      p(ink,0,-15,0,-10,-36,0,-52,10,-36,15,0);
      p('#ffe4a7',0,-12,-2,-8,-35,8,-35,12,-2);
      p('#a66036',0,4,-35,9,-35,12,-2,6,-2);
      p('#993919',0,-14,-35,0,-50,14,-35);
      p(ink,5,0,-3,0,-10);
      b.translate(0,-32);b.rotate(.35+r()*.6);
      for(let j=0;j<4;j++){
        b.rotate(Math.PI/2);p(ink,3,0,0,0,-32);
        p(ink,0,0,-33,9,-33,5,-10,0,-10);
        p('#fff1c2',0,1,-31,7,-31,4,-12,1,-12);
      }
      oval(ink,0,0,4,4);
    }else{
      for(let j=0;j<3;j++){
        const u=j*15-22,v=r()*3;
        p('#14374788',2,u,v,u+7,v-4,u+15,v);
        p('#eafac595',1.7,u,v-2,u+7,v-6,u+15,v-2);
      }
    }
    img=b.canvas;cache.set(key,img);
  }
  g.drawImage(img,x-88*s,y-128*s,192*s,152*s);
}
