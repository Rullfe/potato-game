import {createHmac} from 'node:crypto';import fs from 'node:fs';
const {default:W}=await import('../dist/_worker.js');
const KV=(()=>{let m={};return{get:async k=>k in m?m[k]:null,put:async(k,v)=>{m[k]=v},delete:async k=>{delete m[k]}}})();
const env={POTATO_KV:KV,ASSETS:{fetch:async()=>new Response('static')}};
const req=(p,b,t)=>new Request('https://x.pages.dev/api/'+p,{method:'POST',headers:{'content-type':'application/json',...(t?{authorization:'Bearer '+t}:{})},body:JSON.stringify(b||{})});
const A=async(p,b,t)=>{const r=await W.fetch(req(p,b,t),env);return[r.status,await r.json()]};
const B32='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const b32=s=>{let bits='';for(const c of s)bits+=B32.indexOf(c).toString(2).padStart(5,'0');let r=[];for(let i=0;i+8<=bits.length;i+=8)r.push(parseInt(bits.slice(i,i+8),2));return Buffer.from(r)};
const totp=(s,ts)=>{const c=Buffer.alloc(8);c.writeBigUInt64BE(BigInt(ts));const h=createHmac('sha1',b32(s)).update(c).digest();const o=h[19]&15;return String(((h[o]&127)<<24|h[o+1]<<16|h[o+2]<<8|h[o+3])%1e6).padStart(6,'0')};
let r=await A('register',{username:'土豆王',password:'abc123'});const R=r[1];console.log('注册',r[0],'UID',R.uid,'纯数字',/^\d+$/.test(String(R.uid)));
const t=r[0]==200?R.tmpToken:null;const code=totp(R.totpSecret,Math.floor(Date.now()/30000));
let v=await A('verify-2fa',{tmpToken:t,code});console.log('2FA',v[0],v[1].error||'');const TK=v[1].token;
const N=JSON.parse(fs.readFileSync('tools/story.json','utf8'));const M={};N.forEach(n=>M[n.id]=n);
const BMAP={nightRaid:'b1',firstSiege:'b1_win',lastNight:'b2',chuanCity:'b3',jingxing:'b4',finalWar:'ongoing'};
async function step(n,extra){return A('step',Object.assign({id:n.id,req:n.req||[],set:n.set||'',add:[]},extra||{}),TK)}
async function walk(start,pick){let id=start,g=0;while(g++<300){const n=M[id];if(!n)return'缺失'+id;
 const s=await step(n);if(s[0]===403)return'🔒拒绝 '+id+' '+s[1].missing;
 if(n.end)return'END '+id+' / '+n.end;
 if(n.bt){const w=await A('step',{id:'battle:'+n.bt[0],battle:n.bt[0],win:1,req:[],set:''},TK);if(w[0]===403)return'🔒战斗拒绝 '+n.bt[0];id=n.bt[1];continue}
 if(n.g&&n.g.length){const o=n.g[pick(id)||0];const c=await step(n,{add:o[4]?[o[4]]:[]});if(c[0]===403)return'🔒选择拒绝 '+id;id=o[3];continue}
 id=n.go}return'循环'}
console.log('主线:',await walk('c1_1',id=>0));
const p=await A('profile',{},TK);console.log('服务端 marks='+Object.keys(p[1].marks).length,'maxChapter='+p[1].maxChapter);
// 反例1：新账号直接跳第8章
const r2=await A('register',{username:'跳章怪',password:'abc123'});const c2=totp(r2[1].totpSecret,Math.floor(Date.now()/30000));
const v2=await A('verify-2fa',{tmpToken:r2[1].tmpToken,code:c2});const T2=v2[1].token;
const skip=await A('step',{id:'c8_1',req:['retreat'],set:''},T2);console.log('反例·空号跳第8章:',skip[0],skip[1].error,skip[1].missing||'');
const fake=await A('step',{id:'c4_12',req:[],set:'b4'},T2);console.log('反例·伪造通关标记:',fake[0],'marks=',JSON.stringify(fake[1].marks||{}));
// 反例2：忍辱线可继续
console.log('忍辱线:',await walk('c1_1',id=>id==='c5_3'?1:0));
// 反例3：宁死不降结局
console.log('愚忠线:',await walk('c1_1',id=>id==='c5_5'?1:0));
