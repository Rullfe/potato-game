import {createHmac} from 'node:crypto';
const {default:W}=await import('../dist/_worker.js');
const KV=(()=>{let m={};return{get:async k=>k in m?m[k]:null,put:async(k,v)=>{m[k]=v},delete:async k=>{delete m[k]}}})();
const env={POTATO_KV:KV,ASSETS:{fetch:async()=>new Response('static')}};
const req=(p,b,t)=>new Request('https://x.pages.dev/api/'+p,{method:'POST',headers:{'content-type':'application/json',...(t?{authorization:'Bearer '+t}:{})},body:JSON.stringify(b||{})});
const A=async(p,b,t)=>{const r=await W.fetch(req(p,b,t),env);return[r.status,await r.json()]};
const B32='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const b32=s=>{let bits='';for(const c of s)bits+=B32.indexOf(c).toString(2).padStart(5,'0');let r=[];for(let i=0;i+8<=bits.length;i+=8)r.push(parseInt(bits.slice(i,i+8),2));return Buffer.from(r)};
// 标准 RFC6238 / 与 Google-Microsoft Authenticator 一致
const totp=(s,ts)=>{const c=Buffer.alloc(8);c.writeBigUInt64BE(BigInt(ts));const h=createHmac('sha1',b32(s)).update(c).digest();const o=h[19]&15;return String(((h[o]&127)<<24|h[o+1]<<16|h[o+2]<<8|h[o+3])%1e6).padStart(6,'0')};
const now=()=>Math.floor(Date.now()/30000);
let r=await A('register',{username:'复现用户',password:'pw123456'});const R=r[1];
console.log('注册',r[0],'UID',R.uid,'secret',R.totpSecret,'otpauth',R.otpauth.slice(0,90));
console.log('secret长度',R.totpSecret.length,'解码字节',b32(R.totpSecret).length);
const c1=totp(R.totpSecret,now());
console.log('标准TOTP(当前)',c1);
let v=await A('verify-2fa',{tmpToken:R.tmpToken,code:c1});console.log('绑定验证',v[0],v[1].error||'OK token='+v[1].token);
// 登录第二步
let l=await A('login',{id:String(R.uid),password:'pw123456'});console.log('登录第一步',l[0],l[1].error||('tmp='+l[1].tmpToken));
const c2=totp(R.totpSecret,now());console.log('标准TOTP(登录时)',c2);
let l2=await A('login-2fa',{tmpToken:l[1].tmpToken,code:c2});console.log('登录第二步',l2[0],l2[1].error||'OK');
// 用用户名登录
let l3=await A('login',{id:'复现用户',password:'pw123456'});console.log('用户名登录第一步',l3[0],l3[1].error||'OK');
let l4=await A('login-2fa',{tmpToken:l3[1].tmpToken,code:totp(R.totpSecret,now())});console.log('用户名登录第二步',l4[0],l4[1].error||'OK');
// 前后周期容差
for(const d of [-2,-1,0,1,2]){const q=await A('login',{id:String(R.uid),password:'pw123456'});const z=await A('login-2fa',{tmpToken:q[1].tmpToken,code:totp(R.totpSecret,now()+d)});console.log('偏移',d,z[0],z[1].error||'OK')}
