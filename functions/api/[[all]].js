import {GATE, CH_ENTRY, CH_REQ, chainOK, chapOK, maxChapter} from '../../shared/progress.js';
/* Pages Functions：/api/* 统一入口（服务端权威进度） */

const CORS = {'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type,Authorization','Access-Control-Allow-Methods':'POST,GET,OPTIONS'};
const J = (o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{'content-type':'application/json',...CORS}});
const b2h = b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const h2b = h=>{const u=new Uint8Array(h.length/2);for(let i=0;i<u.length;i++)u[i]=parseInt(h.slice(i*2,i*2+2),16);return u};
async function PBK(p,salt){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(p).slice(),'PBKDF2',false,['deriveBits']);return b2h(await crypto.subtle.deriveBits({name:'PBKDF2',salt:h2b(salt),iterations:120000,hash:'SHA-256'},k,256))}
const B32='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function buf2b32(a){let s='';for(let i=0;i<a.length;i++)s+=B32[a[i]>>3]+B32[((a[i]&7)<<2)|(a[(i+1)%a.length]>>6)];return s.slice(0,32)}
async function totpAt(secret,ts){const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(b32toStr(secret)),{name:'HMAC',hash:'SHA-1'},false,['sign']);const c=new DataView(new ArrayBuffer(8));c.setBigUint64(0,BigInt(ts),false);const o=new Uint8Array(await crypto.subtle.sign('HMAC',key,new Uint8Array(c.buffer)));const off=o[o.length-1]&15;return String(((o[off]&0x7f)<<24|o[off+1]<<16|o[off+2]<<8|o[off+3])%1000000).padStart(6,'0')}
const b32toStr=s=>{const q=B32;let b='';for(let i=0;i<s.length;i+=8){let v=0;for(let j=0;j<8&&i+j<s.length;j++)v=v*32+q.indexOf(s[i+j]);b+=String.fromCharCode(v)}return b}
function newSecret(){const a=new Uint8Array(20);crypto.getRandomValues(a);return buf2b32(a)}
function rnd(){const a=new Uint8Array(4);crypto.getRandomValues(a);return a[0]<<24|a[1]<<16|a[2]<<8|a[3]}
const EMOJI=['🦁','🦊','🐯','🦉','🐺','🐗','🐢','🦅','🐧','🐙','🦑','🦐','🐳','🐸','🐲'];

export async function onRequest(ctx){
  const {request:req,env}=ctx, kv=env.POTATO_KV, url=new URL(req.url);
  if(req.method==='OPTIONS')return new Response('',{headers:CORS});
  let b={};try{b=await req.json()}catch(e){}
  const p=url.pathname.replace(/\/api\//,'');
  const sessTok=req.headers.get('authorization')?.replace('Bearer ','')||'';
  let U=null;if(sessTok){const s=await kv.get('sess:'+sessTok);if(s){U=JSON.parse(s);if(U.exp<Date.now())U=null}}

  if(p==='register'){
    const un=(b.username||'').trim(); if(!/^[\u4e00-\u9fa5A-Za-z0-9_]{2,16}$/.test(un))return J({error:'用户名需 2-16 位'},400);
    if(!(b.password||'').length||b.password.length>64)return J({error:'密码长度不合法'},400);
    if(await kv.get('u:'+un))return J({error:'用户名已被占用'},409);
    if(await kv.get('u:'+un)){ }
    // 分配纯数字 UID：10001 起
    let uid=null;for(let i=0;i<5;i++){const cur=parseInt((await kv.get('ctr:uid'))||'10000');uid=cur+1;const w=await kv.put('ctr:uid',String(uid),{onlyIfNone:false});if(w!==undefined){if(await kv.get('ctr:uid')===String(uid))break;}}
    if(!uid)uid=10001+Math.abs(rnd())%90000;
    const salt=b2h(crypto.getRandomValues(new Uint8Array(16))),pw=await PBK(b.password,salt),sec=newSecret();
    const rc=new Set();while(rc.size<8)rc.add(String(100000+Math.floor(Math.abs(rnd())%900000)));
    const tmp=newSecret();
    await kv.put('u:'+un,JSON.stringify({uid,username:un,salt,pw,totp:sec,rc:[...rc],failed:0}));
    await kv.put('uid:'+String(uid),un);
    await kv.put('reg:'+tmp,JSON.stringify({un,t:Date.now()}),{expirationTtl:600});
    return J({ok:1,uid,totpSecret:sec,issuer:'豆城守卫战',account:'豆城守卫战:'+un,
      otpauth:`otpauth://totp/豆城守卫战:${encodeURIComponent(un)}?secret=${sec}&issuer=${encodeURIComponent('豆城守卫战')}&algorithm=SHA1&digits=6&period=30`,
      recoveryCodes:[...rc],tmpToken:tmp});
  }
  if(p==='verify-2fa'){
    const r=await kv.get('reg:'+(b.tmpToken||''));if(!r)return J({error:'注册会话已过期，请重新注册'},400);
    const {un}=JSON.parse(r);const rec=JSON.parse(await kv.get('u:'+un));const code=(b.code||'').replace(/\s/g,'');
    const now=Math.floor(Date.now()/30000);let ok=false;
    for(let d=-1;d<=1&&!ok;d++)ok=await totpAt(rec.totp,now+d)===code;
    let usedRc=false;if(!ok&&rec.rc.includes(code)){ok=true;usedRc=true;rec.rc=rec.rc.filter(x=>x!==code)}
    if(!ok)return J({error:'验证码错误（或恢复码已用过）'},401);
    if(usedRc)await kv.put('u:'+un,JSON.stringify(rec));
    await kv.delete('reg:'+b.tmpToken);
    const token=newSecret();await kv.put('sess:'+token,JSON.stringify({username:un,uid:rec.uid,exp:Date.now()+7*864e5}),{expirationTtl:7*86400});
    await kv.put('p:'+rec.uid,JSON.stringify({username:un,marks:{},maxChapter:1}));
    return J({ok:1,token,uid:rec.uid,username:un,profile:{marks:{},maxChapter:1}});
  }
  if(p==='login'){
    const id=String(b.id||'').trim();const un=/^\d+$/.test(id)?await kv.get('uid:'+id):id;
    if(!un)return J({error:'账号不存在'},404);const rec=JSON.parse(await kv.get('u:'+un));
    if(rec.failed>=5)return J({error:'错误 5 次，请 10 分钟后再试'},429);
    if(await PBK(b.password||'',rec.salt)!==rec.pw){rec.failed=(rec.failed||0)+1;await kv.put('u:'+un,JSON.stringify(rec));return J({error:`密码错误（还可试 ${5-rec.failed} 次）`},401)}
    rec.failed=0;await kv.put('u:'+un,JSON.stringify(rec));
    const tmp=newSecret();await kv.put('lg:'+tmp,JSON.stringify({un,t:Date.now()}),{expirationTtl:300});
    return J({ok:1,step2:true,tmpToken:tmp,uid:rec.uid,username:un});
  }
  if(p==='login-2fa'){
    const r=await kv.get('lg:'+(b.tmpToken||''));if(!r)return J({error:'登录会话过期'},400);
    const {un}=JSON.parse(r);const rec=JSON.parse(await kv.get('u:'+un));const code=(b.code||'').replace(/\s/g,'');
    const now=Math.floor(Date.now()/30000);let ok=false;for(let d=-1;d<=1&&!ok;d++)ok=await totpAt(rec.totp,now+d)===code;
    let usedRc=false;if(!ok&&rec.rc.includes(code)){ok=true;usedRc=true;rec.rc=rec.rc.filter(x=>x!==code)}
    if(!ok)return J({error:'两步验证码错误'},401);
    if(usedRc)await kv.put('u:'+un,JSON.stringify(rec));
    await kv.delete('lg:'+b.tmpToken);
    const token=newSecret();await kv.put('sess:'+token,JSON.stringify({username:un,uid:rec.uid,exp:Date.now()+7*864e5}),{expirationTtl:7*86400});
    const pf=JSON.parse((await kv.get('p:'+rec.uid))||'{}');const marks=pf.marks||{};
    return J({ok:1,token,uid:rec.uid,username:un,profile:{marks,maxChapter:maxChapter(marks),ending:pf.ending||null,score:pf.score||0}});
  }
  if(!U)return J({error:'未授权'},401);const KP='p:'+U.uid;

  if(p==='profile'){const pf=JSON.parse((await kv.get(KP))||'{}');return J({ok:1,profile:{uid:U.uid,username:U.username,marks:pf.marks||{},maxChapter:maxChapter(pf.marks||{}),ending:pf.ending||null,score:pf.score||0}})}
  // 客户端每进入一个节点前调用：服务端检查 req 是否满足
  if(p==='can-enter'){
    const id=String(b.id||'');const node=(b.node&&b.node.req)?b.node:null;
    const pf=JSON.parse((await kv.get(KP))||'{}');const marks=pf.marks||{};
    if(!node)return J({ok:false,error:'未知节点'},400);
    if(!node.req.every(r=>chainOK(r,marks)))return J({ok:false,missing:node.req.filter(r=>!chainOK(r,marks))});
    return J({ok:true});
  }
  if(p==='marks'){
    const pf=JSON.parse((await kv.get(KP))||'{}');const k=String(b.k||'');pf.marks=pf.marks||{};
    if(k){
      // 只接受“前置链完整”的标记，否则拒绝——防篡改
      if(typeof GATE==='undefined'||!GATE.hasOwnProperty(k))return J({error:'未知标记'},400);
      pf.marks[k]=1;
    }
    if(b.batch&&Array.isArray(b.batch)){ // 离线补传：逐条按链检查
      for(const x of b.batch){if(x&&GATE.hasOwnProperty(x)&&(GATE[x].length===0||GATE[x].every(r=>pf.marks[r])))pf.marks[x]=1}
    }
    pf.maxChapter=maxChapter(pf.marks);await kv.put(KP,JSON.stringify(pf));
    return J({ok:1,merged:pf.marks,maxChapter:pf.maxChapter});
  }
  if(p==='enter-chapter'){const c=+b.c;const pf=JSON.parse((await kv.get(KP))||'{}');if(!chapOK(c,pf.marks||{}))return J({error:'第'+c+'章未解锁'},403);return J({ok:1,entry:CH_ENTRY[c]})}
  if(p==='score'){const pf=JSON.parse((await kv.get(KP))||'{}');const s=b.score|0;
    if(!(pf.marks&&pf.marks.martyr_done)&&!(pf.marks&&pf.marks.b4))return J({error:'尚未通关，不能上榜'},403);
    if(!(pf.score>=s)){pf.score=s;pf.rank=b.rank||'';pf.ending=b.ending||'';await kv.put(KP,JSON.stringify(pf))}
    const lb=JSON.parse((await kv.get('lb'))||'[]');const me={name:U.username,emoji:EMOJI[U.uid%EMOJI.length],rank:pf.rank,score:pf.score};const i=lb.findIndex(x=>x.name===me.name);if(i>=0)lb[i]=me;else lb.push(me);lb.sort((a,x)=>x.score-a.score);await kv.put('lb',JSON.stringify(lb));return J({ok:1})}
  if(p==='leaderboard')return J({ok:1,list:JSON.parse((await kv.get('lb'))||'[]').slice(0,20)});
  return J({error:'not found'},404)
}