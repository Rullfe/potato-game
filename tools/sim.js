const {D,GATE,CH}=require('../tools/_bundle.json');const NODES={};D.forEach(x=>NODES[x.id]=x);
const chainOK=(g,k,ms)=>{const d=g[k];if(!d)return !!ms[k];return !!ms[k]||d.every(p=>chainOK(g,p,ms))};
const cN=(ms,id)=>{const x=NODES[id];return x&&(x.req||[]).every(r=>chainOK(GATE,r,ms))};
function play(branch,verbose){let ms={},cur='c1_1',seen=0;const L=[];
 while(seen++<300){const x=NODES[cur];if(!x){L.push('??'+cur);break}
  if(!cN(ms,cur)){L.push('🔒BLOCKED@'+cur);break}
  if(x.req)x.req.forEach(r=>ms[r]=1);if(x.set)ms[x.set]=1;
  if(x.end){L.push('END '+x.end);break}
  if(x.ty==='BATTLE'){const key=x.bt[0];ms[key+'_win']=1;ms[key==='firstSiege'?'first_win':key==='lastNight'?'b2':key==='chuanCity'?'b3':key==='jingxing'?'b4':key==='finalWar'?'ongoing':'b1']=1;cur=x.bt[1];L.push('W'+key+'→'+cur);continue}
  if(x.ty==='CHOICE'){const go=branch(x.id,x.g);const o=x.g[go<0?0:go];if(o[4])ms[o[4]]=1;cur=o[3];L.push(x.id+'#'+(go<0?0:go)+'→'+cur);continue}
  cur=x.go;L.push(cur?'':'');}
 // 检查每个节点可选性
 const reach=[];for(const id in NODES){/**/}
 return {ms:Object.keys(ms).sort(),last:cur,ok:!L.some(s=>s.includes('BLOCKED')||s.startsWith('??')),L};}
const all=[[0],[1],[0,0,1],[1,1],[0,1],[1,0]];
all.forEach(b=>{const r=play(id=>{const n=NODES[id].g.length;return id==='c5_3'?(b[0]==1?1:0):id==='c5_5'?(b[0]==1&&b[2]===1?1:0):0});console.log(JSON.stringify(b),r.ok,r.last,r.ms.join(','))});
// 每个 CHOICE 每个选项都走一遍，目标节点在战后能否解锁
let bad=0;D.filter(x=>x.ty==='CHOICE').forEach(x=>x.g.forEach((o,i)=>{const fake={};GATE._=fake;}));
for(const id in NODES){const x=NODES[id];if(x.ty!=='CHOICE')continue;x.g.forEach((o,i)=>{const t=NODES[o[3]];if(!t){console.log('坏',id,o[3]);bad++}})}
// 关键：每章入口在“全选同一策略”下是否可进
const r=play(()=>0);[1,3,4,5,6,7,8].forEach(c=>console.log('章',c,can(c)));function can(c){const x=NODES[CH[c]];return x&&(x.req||[]).every(r=>r==='x'||chainOK(GATE,r,r2()))}
function r2(){return play(()=>0).ms.reduce((a,k)=>(a[k]=1,a),{})}
console.log('bad',bad);
