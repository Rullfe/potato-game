/* 豆城守卫战 · Cloudflare Pages Advanced Mode Worker
   服务端权威：全部剧情解锁状态存 KV，客户端不能自己写进度
   2FA：一人一码（每账号独立 160bit 密钥 + 绑定 UID 的 otpauth），标准 RFC6238 TOTP */
const GATE={"b1": [], "grit": [], "prepared": [], "c1_10x": ["b1"], "b1_win": ["c1_10x"], "first_win": ["b1_win"], "merchant": ["first_win"], "biao_died": ["first_win"], "b2": ["biao_died"], "kill_envoy": ["b2"], "spared": ["b2"], "defected": ["b2"], "martyr": ["b2"], "martyr_done": ["martyr"], "douyi": ["defected"], "duel": ["douyi"], "b3": ["douyi"], "b5": ["b3"], "b4": ["b5"], "retreat": ["b4"], "ongoing": ["retreat"]};
const CH_REQ={1:[],3:['c1_10x'],4:['first_win'],5:['b2'],6:['douyi'],7:['b3','b5'],8:['retreat']};
const BSET={nightRaid:'b1',firstSiege:'b1_win',lastNight:'b2',chuanCity:'b3',jingxing:'b4',finalWar:'ongoing'};
const B32='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const J=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{'content-type':'application/json;charset=utf-8','access-control-allow-origin':'*','access-control-allow-headers':'Content-Type,Authorization'}});
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const u82b32=a=>{let bits='',s='';for(const x of a)bits+=x.toString(2).padStart(8,'0');for(let i=0;i<bits.length;i+=5)s+=B32[parseInt(bits.slice(i,i+5).padEnd(5,'0'),2)];return s.slice(0,32)};
const b32raw=s=>{let bits='';for(const c of s){const v=B32.indexOf(c);if(v<0)continue;bits+=v.toString(2).padStart(5,'0')}let r=[];for(let i=0;i+8<=bits.length;i+=8)r.push(parseInt(bits.slice(i,i+8),2));return new Uint8Array(r)};
const sec=()=>u82b32(crypto.getRandomValues(new Uint8Array(20)));
// 验证码归一化：全角数字转半角、去掉空格/横线/分隔符，只留 6 位数字
const normCode=v=>String(v==null?'':v).replace(/[\uFF10-\uFF19]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xFEE0)).replace(/[^\d]/g,'').slice(0,6);
async function pbk(p,salt){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(p),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:Uint8Array.from(salt.match(/../g),x=>parseInt(x,16)),iterations:100000,hash:'SHA-256'},k,256))}
async function totp(s,ts){const k=await crypto.subtle.importKey('raw',b32raw(s),{name:'HMAC',hash:'SHA-1'},false,['sign']);const c=new DataView(new ArrayBuffer(8));c.setBigUint64(0,BigInt(ts));const o=new Uint8Array(await crypto.subtle.sign('HMAC',k,new Uint8Array(c.buffer)));const f=o[19]&15;return String(((o[f]&127)<<24|o[f+1]<<16|o[f+2]<<8|o[f+3])%1e6).padStart(6,'0')}
const chainOK=(r,m)=>!!m[r]||((GATE[r]||[]).length>0&&(GATE[r]||[]).every(x=>chainOK(x,m)));
function maxCh(m){let k=1;for(const c of [1,3,4,5,6,7,8])if((CH_REQ[c]||[]).every(r=>chainOK(r,m)))k=c;return k}
const CORS=()=>new Response('',{headers:{'access-control-allow-origin':'*','access-control-allow-headers':'Content-Type,Authorization','access-control-allow-methods':'POST,GET,OPTIONS'}});
const nowSec=()=>Math.floor(Date.now()/1000);
const ISSUER='DouCheng';
function otpauth(uid,s){return `otpauth://totp/${ISSUER}%3AUID${uid}?secret=${s}&issuer=${ISSUER}&algorithm=SHA1&digits=6&period=30`}

async function api(req,env){
 const u=new URL(req.url),p=u.pathname.replace(/^\/api\/?/,'');
 let b={};try{b=await req.json()}catch(e){}
 const tk=(req.headers.get('authorization')||'').replace('Bearer ','');let U=null;
 if(tk){const s=await env.POTATO_KV.get('s:'+tk);if(s){U=JSON.parse(s);if(U.exp<Date.now())U=null}}
 const kv=env.POTATO_KV,now=Math.floor(Date.now()/30000);
 if(p==='clock')return J({serverTime:nowSec(),period:30,digits:6,algorithm:'SHA1'});
 if(p==='register'){
  const un=(b.username||'').trim();if(!/^[\u4e00-\u9fa5A-Za-z0-9_]{2,16}$/.test(un))return J({error:'用户名 2-16 位'},400);
  if(!b.password||String(b.password).length>64)return J({error:'密码不合法'},400);
  if(await kv.get('u:'+un))return J({error:'用户名已存在'},409);
  const cur=parseInt((await kv.get('ctr'))||'10000');const uid=cur+1;await kv.put('ctr',String(uid));
  const salt=hex(crypto.getRandomValues(new Uint8Array(16))),pw=await pbk(b.password,salt);
  // 一人一码：20 字节随机密钥，且确保不与已有账号重复
  let s,guard=0;do{s=sec();guard++}while(await kv.get('secret:'+s)&&guard<5);
  await kv.put('secret:'+s,String(uid));
  const rc=new Set();while(rc.size<8)rc.add(String(100000+Math.floor(Math.random()*900000)));
  const rec={uid,salt,pw,totp:s,rc:[...rc],fail:0};
  const tmp=sec();await kv.put('u:'+un,JSON.stringify(rec));
  await kv.put('uid:'+uid,un);
  // 会话内含用户快照：避免注册后立刻读 u: 遇到 KV 最终一致性延迟
  await kv.put('reg:'+tmp,JSON.stringify({un,rec,tries:0}),{expirationTtl:600});
  return J({uid,totpSecret:s,otpauth:otpauth(uid,s),recoveryCodes:[...rc],tmpToken:tmp,serverTime:nowSec()});
 }
 if(p==='verify-2fa'||p==='login-2fa'){
  const pre=p==='verify-2fa'?'reg:':'lg:';
  const raw=await kv.get(pre+(b.tmpToken||''));
  if(!raw)return J({error:'会话过期，请重新注册或登录'},400);
  let sess;try{sess=JSON.parse(raw)}catch(e){return J({error:'会话已失效'},400)}
  const rec=sess.rec,code=normCode(b.code);
  if(code.length!==6)return J({error:'请输入 6 位数字动态码'},400);
  if((sess.tries||0)>=8){await kv.delete(pre+b.tmpToken);return J({error:'尝试次数过多，请重新操作'},429)}
  // ±2 个 30 秒周期（前后各 60 秒）容忍手机与服务器时钟偏差
  let ok=false,usedT=-1;
  for(let d=-2;d<=2;d++){if(await totp(rec.totp,now+d)===code){ok=true;usedT=now+d;break}}
  let usedRc=false;
  if(!ok&&rec.rc.includes(code)){ok=true;usedRc=true;rec.rc=rec.rc.filter(x=>x!==code)}
  if(!ok){
   sess.tries=(sess.tries||0)+1;await kv.put(pre+b.tmpToken,JSON.stringify(sess),{expirationTtl:600});
   return J({error:'动态码不正确',hint:'请确认扫描的是 UID '+rec.uid+' 专属二维码，并在手机设置里开启「时间自动同步」；也可用恢复码登录。',uid:rec.uid,serverTime:nowSec(),triesLeft:8-sess.tries},401);
  }
  if(usedRc||p==='login-2fa'){await kv.put('u:'+sess.un,JSON.stringify(rec));}
  await kv.delete(pre+b.tmpToken);
  const t=sec();await kv.put('s:'+t,JSON.stringify({un:sess.un,uid:rec.uid,exp:Date.now()+7*864e5}),{expirationTtl:604800});
  if(p==='verify-2fa')await kv.put('p:'+rec.uid,JSON.stringify({marks:{},maxChapter:1}));
  const pf=JSON.parse((await kv.get('p:'+rec.uid))||'{}'),m=pf.marks||{};
  return J({token:t,uid:rec.uid,username:sess.un,marks:m,maxChapter:maxCh(m),serverTime:nowSec()});
 }
 if(p==='login'){
  const id=String(b.id||'').trim(),un=/^\d+$/.test(id)?await kv.get('uid:'+id):id;
  if(!un)return J({error:'账号不存在'},404);
  const raw=await kv.get('u:'+un);if(!raw)return J({error:'账号数据同步中，请稍后重试'},503);
  const rec=JSON.parse(raw);
  if(rec.fail>=5)return J({error:'错误过多，10 分钟后再试'},429);
  if(await pbk(b.password||'',rec.salt)!==rec.pw){rec.fail=(rec.fail||0)+1;await kv.put('u:'+un,JSON.stringify(rec));return J({error:'密码错误，还可试 '+(5-rec.fail)+' 次'},401)}
  rec.fail=0;await kv.put('u:'+un,JSON.stringify(rec));
  const t=sec();await kv.put('lg:'+t,JSON.stringify({un,rec,tries:0}),{expirationTtl:300});
  return J({step2:true,tmpToken:t,uid:rec.uid,username:un,serverTime:nowSec()});
 }
 if(!U)return J({error:'未登录'},401);
 const KP='p:'+U.uid,pf=JSON.parse((await kv.get(KP))||'{}'),m=pf.marks||{};
 if(p==='profile')return J({uid:U.uid,username:U.un||U.username,marks:m,maxChapter:maxCh(m),score:pf.score||0});
 if(p==='step'){
  // 严格解锁：① 节点 req 必须满足；② 只允许写入前置已实际达成的标记
  const reqs=Array.isArray(b.req)?b.req:[],add=Array.isArray(b.add)?b.add:[];
  const miss=reqs.filter(r=>!(m[r]||chainOK(r,m)));
  if(miss.length)return J({ok:false,error:'剧情尚未解锁',missing:miss},403);
  const trySet=k=>{if(k&&GATE.hasOwnProperty(k)&&(GATE[k]||[]).every(x=>!!m[x]))m[k]=1;else if(k)throw k};
  if(b.win&&b.battle){const k=BSET[b.battle];if(!k)return J({error:'未知战役'},400);
    if(!(GATE[k]||[]).every(x=>!!m[x]))return J({ok:false,error:'前置战役未完成',missing:GATE[k]},403);m[k]=1}
  try{trySet(b.set);add.forEach(trySet)}catch(k){return J({ok:false,error:'前置剧情未完成，拒绝解锁',missing:[k]},403)}
  pf.marks=m;pf.maxChapter=maxCh(m);await kv.put(KP,JSON.stringify(pf));
  return J({ok:true,marks:m,maxChapter:pf.maxChapter});
 }
 if(p==='score'){
  if(!m.martyr_done&&!m.b4&&!m.ongoing)return J({error:'尚未通关，不能上榜'},403);
  const sc=Math.round(Number(b.score)||0);if(!(pf.score>=sc)){pf.score=sc;pf.rank=b.rank||'';pf.ending=b.ending||'';await kv.put(KP,JSON.stringify(pf))}
  const lb=JSON.parse((await kv.get('lb'))||'[]');const e={name:U.un||U.username,score:pf.score,rank:pf.rank};
  const i=lb.findIndex(x=>x.name===e.name);if(i>=0)lb[i]=e;else lb.push(e);lb.sort((a,x)=>x.score-a.score);await kv.put('lb',JSON.stringify(lb));return J({ok:true});
 }
 if(p==='leaderboard')return J({list:JSON.parse((await kv.get('lb'))||'[]').slice(0,20)});
 return J({error:'not found'},404);
}
export default {async fetch(request,env,ctx){
 const u=new URL(request.url);
 if(request.method==='OPTIONS')return CORS();
 if(u.pathname.startsWith('/api/'))return api(request,env);
 return env.ASSETS.fetch(request);
}};
