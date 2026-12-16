// Each figure standing, then its four steps, falling and fallen, to judge size. node scripts/walk-cells.mjs out.png footman wolf
import sharp from 'sharp';
import {readFileSync} from 'node:fs';
const R='src/render/assets/',p=JSON.parse(readFileSync(R+'poses.json')),host='captain footman spearman shieldbearer lancer archer mage priest militia settler wolf brigand ogre'.split(' ');
const [out,...names]=process.argv.slice(2),t=[],C=220;
for(const [r,n] of names.entries()){const i=host.indexOf(n);
 if(i>=0){const g=i===10?.85:(i===8||i===9)?.93:.96;t.push({input:await sharp(R+'host.webp').extract({left:Math.floor(i%4*313.5)+2,top:Math.floor((i>>2)*313.5)+1,width:309,height:310}).resize(88,88).png().toBuffer(),left:66,top:r*C+176-Math.round(88*g)})}
 const ks=[...(i<0?[n+'Guard']:[]),...['StepA','PassA','StepB','PassB','Falling','Fallen'].map(k=>n+k)];
 for(const [j,k] of ks.entries()){const [x,y,w,h,l,tp]=p[k];t.push({input:await sharp(R+'poses.webp').extract({left:x,top:y,width:w,height:h}).png().toBuffer(),left:Math.max(0,(j+(i<0?0:1))*C+l),top:Math.max(0,r*C+tp)})}}
for(let r=0;r<names.length;r++)t.push({input:Buffer.from(`<svg width="${7*C}" height="3"><rect width="100%" height="1" fill="#000"/></svg>`),left:0,top:r*C+176});
await sharp({create:{width:7*C,height:names.length*C,channels:3,background:'#7d8a5c'}}).composite(t).png().toFile(out);
