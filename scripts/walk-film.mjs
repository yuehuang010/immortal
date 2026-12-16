// Films units close up: eight pictures of walking, then four of dying. node scripts/walk-film.mjs out.png old footman wolf   (new for elites, assassins, troll, settler)
import { chromium } from 'playwright';
import sharp from 'sharp';
const [out,set,...types]=process.argv.slice(2),Z=130;
const b=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:1440,height:900}});p.on('pageerror',e=>console.log('PAGEERROR',e.message));
await p.goto(`http://localhost:5180/motion.html?scene=walk&manual&zoom=${Z}${set==='new'?'&set=new':''}`);await p.waitForFunction(()=>window.__motion);
const tiles=[];
// The company's crest would cover the legs, so it is held out of the picture.
const W=200,H=180;
for(const [r,t] of types.entries()){
 await p.evaluate((t)=>{const m=window.__motion,l=m.lane=m.lanes.find(l=>l.type===t),c=l.c,s=m.follow=c.soldiers[0];m.world.companies=[c];c.path=[{x:s.x+30,y:s.y}];c.order={type:'march',x:s.x+30,y:s.y};c.state='marching';m.advance(0.5);},t);
 for(let i=0;i<12;i++){
  await p.evaluate((i)=>{const m=window.__motion,c=m.lane.c;if(i===8)m.kill(m.lane);m.advance(i<8?0.07:[0.06,0.2,0.4,1.6][i-8]);m.view.camera.x=m.follow.x;m.view.camera.y=m.follow.y-0.3;const y=c.y,py=c.py;c.y-=9;if(py!==undefined)c.py-=9;m.advance(0);c.y=y;if(py!==undefined)c.py=py;},i);
  const q=await p.screenshot({clip:{x:720-150,y:450-135,width:300,height:270}});
  tiles.push({input:await sharp(q).resize(W,H).toBuffer(),left:(i%12)*W,top:r*H});}}
await sharp({create:{width:12*W,height:types.length*H,channels:3,background:'#222'}}).composite(tiles).png().toFile(out);await b.close();
