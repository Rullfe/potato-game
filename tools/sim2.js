// 模拟引擎逻辑：按 GATE 严格校验，跑三条路线
const fs=require('fs');const {D}=require('./_bundle.json');const N={};D.forEach(x=>N[x.id]=x);
const GATE=JSON.parse(fs.readFileSync('progress_g.js','utf8').match(/const GATE=(\{.*?\});/s)[1]);
const BCFG={nightRaid:[4,1200],firstSiege:[6,12000],lastNight:[7,45000],chuanCity:[5,15000],jingxing:[8,60000],finalWar:[10,120000]};
function chainOK(k,ms){const d=GATE[k];if(!d)return !!ms[k];return !!ms[k]||d.every(p=>chainOK(p,ms))}
function play(choiceFn,verbose){
  let ms={},id='c1_1',troops=900,morale=60,log=[];
  for(let s=0;s<500;s++){const n=N[id];if(!n){log.push('缺失'+id);break}
    if((n.req||[]).some(r=>!chainOK(r,ms))){log.push('🔒'+id+' '+n.req.filter(r=>!chainOK(r,ms)));break}
    if(n.set&&chainOK(n.set,ms)===false||n.set)ms[n.set]=1;
    if(n.end){log.push('END_'+n.end);break}
    if(n.ty==='BATTLE'){const [w,e]=BCFG[n.bt[0]];let pt=Math.min(Math.max(troops,300),{nightRaid:3e3,firstSiege:12e3,lastNight:4e4,chuanCity:25e3,jingxing:22e3,finalWar:7e4}[n.bt[0]]);
      for(let r=1;r<=w;r++){const we=e/w*(0.6+r/w*.9);const dE=Math.min(pt?1e9:0,Math.round(we*1.3*1.45));let dU=Math.round(we*.42/(1+pt*.4/4000));pt-=dU;}
      troops=Math.round(pt*.9+300);const k=n.bt[0]==='firstSiege'?'b1_win':n.bt[0]==='lastNight'?'b2':n.bt[0]==='chuanCity'?'b3':'x';ms[k]=1;log.push(n.bt[0]+'→'+n.bt[1]+'(兵'+troops+')');id=n.bt[1];continue}
    if(n.ty==='CHOICE'){const o=n.g[choiceFn(id,n.g)]||n.g[0];if(o[4])ms[o[4]]=1;troops+=o[1][0];morale+=o[1][2];if(verbose)log.push(id+' «'+o[0].slice(0,10));id=o[3];continue}
    id=n.go}
  return{ms:Object.keys(ms),log,end:id}}
const routes={'主线':(()=>0),'忍辱线':((id)=>id==='c5_3'?1:0),'全第二项':(()=>1)};
for(const k in routes){const r=play(routes[k]);console.log(k,r.log.filter(x=>x.startsWith('END')||x.includes('🔒')||x.includes('缺失')),r.log.length)}
// 每章入口在“只玩前面章节”下是否可进：斩旨官线
const r=play((id)=>id==='c5_3'?1:0);console.log('章8可进',chainOK('ongoing',r.ms.reduce((a,k)=>(a[k]=1,a),{})));
// 单元测试：只打夜袭，不应能进第4章
let ms={c1_10x:1,first_win:1,b1_win:1,b1:1};console.log('只过前三章→章4可进?',chainOK('biao_died',ms),'章5?',chainOK('b2',ms));
