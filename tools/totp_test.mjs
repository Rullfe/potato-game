import {createHmac} from 'node:crypto';
const {default:W}=await import('../dist/_worker.js');
const KV=(()=>{let m={};return{get:async k=>k in m?m[k]:null,put:async(k,v,o)=>{m[k]=v},delete:async k=>{delete m[k]}}})();
const env={POTATO_KV:KV,ASSETS:{fetch:async()=>new Response('static')}};
const req=(p,b,t)=>new Request('https://x.pages.dev/api/'+p,{method:'POST',headers:{'content-type':'application/json',...(t?{authorization:'Bearer '+t}:{})},body:JSON.stringify(b||{})});
const A=async(p,b,t)=>{const r=await W.fetch(req(p,b,t),env);return[r.status,await r.json()]};
const B32='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const b32=s=>{let bits='';for(const c of s)bits+=B32.indexOf(c).toString(2).padStart(5,'0');let r=[];for(let i=0;i+8<=bits.length;i+=8)r.push(parseInt(bits.slice(i,i+8),2));return Buffer.from(r)};
const totp=(s,ts)=>{const c=Buffer.alloc(8);c.writeBigUInt64BE(BigInt(ts));const h=createHmac('sha1',b32(s)).update(c).digest();const o=h[19]&15;return String(((h[o]&127)<<24|h[o+1]<<16|h[o+2]<<8|h[o+3])%1e6).padStart(6,'0')};
const now=()=>Math.floor(Date.now()/30000);
let pass=0,fail=0;const ck=(n,c)=>{console.log((c?'✅':'❌')+' '+n);c?pass++:fail++};
let r=await A('register',{username:'甲用户',password:'pw123456'});const R=r[1];
let r2=await A('register',{username:'乙用户',password:'pw123456'});const R2=r2[1];
ck('注册成功且UID纯数字递增',r[0]===200&&r2[0]===200&&/^\d+$/.test(String(R.uid))&&R2.uid===R.uid+1);
ck('一人一码：两人密钥不同',R.totpSecret!==R2.totpSecret);
ck('otpauth 绑定各自 UID 且含标准参数',R.otpauth.includes('UID'+R.uid)&&R2.otpauth.includes('UID'+R2.uid)&&R.otpauth.includes('algorithm=SHA1&digits=6&period=30'));
ck('secret 为 32 位标准 Base32',/^[A-Z2-7]{32}$/.test(R.totpSecret)&&b32(R.totpSecret).length===20);
const code=totp(R.totpSecret,now());
ck('标准 RFC6238 动态码绑定通过',(await A('verify-2fa',{tmpToken:R.tmpToken,code}))[0]===200);
// 全角 + 空格 + 横线归一化
let l=await A('login',{id:String(R.uid),password:'pw123456'});
const full=code.replace(/\d/g,c=>String.fromCharCode(c.charCodeAt(0)+0xFEE0));
ck('全角数字+空格归一化后通过',(await A('login-2fa',{tmpToken:l[1].tmpToken,code:full.slice(0,3)+' '+full.slice(3)}))[0]===200);
// 恢复码一次性
let l2=await A('login',{id:String(R.uid),password:'pw123456'});
ck('恢复码可登录',(await A('login-2fa',{tmpToken:l2[1].tmpToken,code:R.recoveryCodes[0]}))[0]===200);
let l3=await A('login',{id:String(R.uid),password:'pw123456'});
ck('恢复码用过后失效',(await A('login-2fa',{tmpToken:l3[1].tmpToken,code:R.recoveryCodes[0]}))[0]===401);
// 错码提示与剩余次数
let l4=await A('login',{id:String(R.uid),password:'pw123456'});
let bad=await A('login-2fa',{tmpToken:l4[1].tmpToken,code:'000000'});
ck('错码返回401+提示+服务器时间',bad[0]===401&&!!bad[1].hint&&!!bad[1].serverTime&&bad[1].triesLeft===7);
// 用甲的码登乙的号必失败（一人一码）
let l5=await A('login',{id:String(R2.uid),password:'pw123456'});
ck('用他人动态码无法登录',(await A('login-2fa',{tmpToken:l5[1].tmpToken,code:totp(R.totpSecret,now())}))[0]===401);
// ±2 容差
for(const d of [-2,-1,0,1,2]){const q=await A('login',{id:String(R2.uid),password:'pw123456'});const z=await A('login-2fa',{tmpToken:q[1].tmpToken,code:totp(R2.totpSecret,now()+d)});ck('时钟偏移 '+d+' 周期',z[0]===200)}
// 剧情锁
const TK=(await A('verify-2fa',{tmpToken:R2.tmpToken,code:totp(R2.totpSecret,now())}))[1].token;
ck('未登录不可写进度',(await A('step',{id:'c1_1'},''))[0]===401);
ck('空号跳第8章拒绝',(await A('step',{id:'c8_1',req:['retreat'],set:''},TK))[0]===403);
ck('伪造通关标记拒绝',(await A('step',{id:'c4_12',req:[],set:'b4'},TK))[0]===403);
ck('正常进第1章允许',(await A('step',{id:'c1_1',req:[],set:''},TK))[0]===200);
console.log('\n结果：'+pass+' 通过 / '+fail+' 失败');process.exit(fail?1:0)
