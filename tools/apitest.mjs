const {webcrypto:W}=await import('node:crypto');Object.defineProperty(globalThis,'crypto',{value:W,configurable:true})
const KV=()=>{let m={};return{get:async k=>k in m?m[k]:null,put:async(k,v)=>{m[k]=v;return{}},delete:async k=>{delete m[k]}}};
const {createRequire}=await import('module');const require=createRequire(import.meta.url);const {onRequest}=await import('../functions/api/[[all]].js');const kv=KV();
const H=(p,b,s)=>onRequest({request:new Request('http://x/api/'+p,{method:'POST',body:JSON.stringify(b),headers:s?{authorization:'Bearer '+s}:{}}),env:{POTATO_KV:kv}}).then(async r=>[r.status,await r.json()]);
// 注册（不需要 2FA 真码：直接手动写 marks 也行，这里走 register 拿 uid）
let r=await H('register',{username:'测试君',password:'p1'});const uid=r[1].uid;console.log('UID',uid,'纯数字:',/^\d+$/.test(String(uid)));
await kv.put('p:'+uid,JSON.stringify({username:'测试君',marks:{}}));const t='TOK';await kv.put('sess:'+t,JSON.stringify({username:'测试君',uid,exp:Date.now()+1e8}));
const d=JSON.parse(require('fs').readFileSync('web/story_all.json','utf8'));
const N=d.nodes||d;const idmap={};N.forEach(n=>idmap[n.id]=n);
// 客户端模拟：本地 marks 必须过服务端；走“全第一选项”+关键节点
function pick(n){if(n.g&&n.g.length){const g=n.g[0];return g}return null}
let marks={},log=[];
async function step(n,setExtra){const node={req:n.req||[],set:n.set||'',add:(n.g||[]).map(g=>g[4]).filter(Boolean)};const res=await H('step',{c:n.c,id:n.id,node},t);return res}
async function walk(start,choices){let id=start,guard=0;while(guard++<300){const n=idmap[id];if(!n)return'MISSING '+id;
  const s=await step(n);if(s[0]===403){return'LOCKED '+id+' '+s[1].missing}
  if(s[1].marks)marks=s[1].marks;
  if(n.ty==='END')return'END '+id+'('+(n.end||'')+')';
  if(n.bt){const w=await H('step',{c:n.c,id:'battle:'+n.bt[0],win:1},t);if(w[1].marks)marks=w[1].marks;if(w[0]===403)return'BLOCK '+n.bt[0];id=n.bt[1];continue}
  if(n.g&&n.g.length){const k=choices[id]??0;const g=n.g[k];const sr=await H('step',{c:n.c,id:n.id,choice:n.g.indexOf(g),set:g[4]||'',node:{req:n.req||[],set:n.set||'',add:[g[4]].filter(Boolean)}},t);if(sr[0]===403){return'CHOICELOCK '+n.id}if(sr[1].marks)marks=sr[1].marks;id=g[3];continue}
  id=n.go}}
console.log('主线',await walk('c1_1',{}),JSON.stringify(marks).length);
// 串起来：每次进入新章节都重新 walk
for(const [st,c] of [['c1_1',{}],['c3_1',{}],['c4_1',{}],['c5_1',{}],['c6_1',{}],['c7_1',{}],['c8_1',{}]])console.log(st,await walk(st,c));
// 未解锁直接跳章 8？
console.log('直跳c8_1（无标记账号）',(await H('step',{id:'c8_1',node:{req:(await import('../shared/progress.js')).CH_REQ[8]||['retreat'],set:''}},t))[0]);
