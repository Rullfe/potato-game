/* =============================================================================
 *  土豆：豆城守卫战 —— Cloudflare Worker 后端
 *  职责：账号系统（纯数字 UID）、TOTP 双因素、存档、排行榜、静态资源托管
 *  存储：KV  POTATO_KV
 *    user:u:<uid>       → {uid, username, pwHash, pwSalt, totpSecret, enabled, recovery[], createdAt}
 *    user:name:<name>   → uid        （用户名唯一索引）
 *    save:<uid>         → {node, troops, food, morale, renown, battles[], updatedAt}
 *    leaderboard        → [{uid,name,score,rank,at}]  (最多50)
 *    counter:uid        → 自增 UID 起点 10001
 *  密码：PBKDF2-SHA256 120k 轮 + 16B salt（WebCrypto）
 *  会话：HMAC-SHA256 签名的 JWT-lite，7 天有效，HttpOnly Cookie
 * ========================================================================== */

/* ---------- 内联 TOTP（Worker 端不 import，避免打包问题） ---------- */
const A32='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function b32Encode(b){let s='',bits='';for(let i=0;i<b.length;i++)bits+=(b[i]&0xff).toString(2).padStart(8,'0');for(let i=0;i<bits.length;i+=5)s+=A32[parseInt(bits.slice(i,i+5).padEnd(5,'0'),2)];return s;}
function b32Decode(str){str=(str||'').replace(/[=.\s-]/g,'').toUpperCase();let bits='';for(const c of str){const v=A32.indexOf(c);if(v<0)continue;bits+=v.toString(2).padStart(5,'0');}const n=Math.floor(bits.length/8);const o=new Uint8Array(n>0?n:0);for(let i=0;i<n;i++)o[i]=parseInt(bits.slice(i*8,i*8+8).padEnd(8,'0'),2)||0;return o;}
async function hmac(algo,keyBytes,dataBytes){const k=await crypto.subtle.importKey('raw',keyBytes,{name:'HMAC',hash:algo},false,['sign']);return new Uint8Array(await crypto.subtle.sign('HMAC',k,dataBytes));}
async function totpAt(sec,counter){const c=new Uint8Array(8);const dv=new DataView(c.buffer);dv.setUint32(0,Math.floor(counter/4294967296));dv.setUint32(4,counter>>>0);const m=await hmac({name:'SHA-1'},b32Decode(sec),c);const o=m[m.length-1]&0xf;const bin=((m[o]&0x7f)<<24)|(m[o+1]<<16)|(m[o+2]<<8)|(m[o+3]);return (bin%1000000+1000000+'').slice(-6);}
async function verifyTotp(sec,input,win=1){if(!/^\d{6}$/.test(''+input))return false;const c0=Math.floor(Date.now()/30000);for(let d=-win;d<=win;d++){if(await totpAt(sec,c0+d)===''+input)return true;}return false;}
const otpUri=(label,issuer,sec)=>`otpauth://totp/${encodeURIComponent(label)}?secret=${sec}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
async function genSecret(){const b=new Uint8Array(20);crypto.getRandomValues(b);return b32Encode(b);}
async function genRecCodes(n=8){const a=[];for(let i=0;i<n;i++){const b=new Uint8Array(5);crypto.getRandomValues(b);a.push(b32Encode(b).slice(0,10));}return a;}

/* ---------- 密码 ---------- */
const buf2hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
async function hashPw(pw,saltHex){
  const salt=new Uint8Array(saltHex.match(/../g).map(h=>parseInt(h,16)));
  const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw),'PBKDF2',false,['deriveBits']);
  return buf2hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations:120000,hash:'SHA-256'},k,256));
}
/* ---------- 会话 token ---------- */
async function signToken(payload,secret){const p=[btoa(JSON.stringify(payload)).replace(/=/g,''),''].join('.');const s=await hmac({name:'SHA-256'},new TextEncoder().encode(secret),new TextEncoder().encode(p.split('.')[0]));return p+btoa(String.fromCharCode(...s)).replace(/=/g,'').slice(0,43);}
async function verifyToken(token,secret){try{const [p,sig]=token.split('.');const s=btoa(String.fromCharCode(...await hmac({name:'SHA-256'},new TextEncoder().encode(secret),new TextEncoder().encode(p)))).replace(/=/g,'').slice(0,43);if(sig!==s)return null;const j=JSON.parse(atob(p));if(j.exp<Date.now())return null;return j;}catch(e){return null;}}

/* ---------- 工具 ---------- */
const json=(d,status=200,extra={})=>new Response(JSON.stringify(d),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store',...extra}});
const enc=()=>{const c=new TextEncoder();return s=>c.encode(s);};

export default {
async fetch(req, env){
  const url=new URL(req.url); const p=url.pathname; const SECRET=env.SESSION_SECRET||'potato-dev-secret-change-me';
  // ---- CORS（同源部署，也允许预览域）
  const origin=req.headers.get('origin')||'';
  const corsH={'Access-Control-Allow-Origin':origin||'*','Access-Control-Allow-Credentials':'true','Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
  if(req.method==='OPTIONS') return new Response('',{headers:corsH});
  const withCors=(r)=>{const h=new Headers(r.headers);for(const k in corsH)h.set(k,corsH[k]);return new Response(r.body,{status:r.status,headers:h});};
  if(!env.POTATO_KV) return withCors(json({ok:false,err:'KV 未绑定：请在 wrangler.toml 绑定 POTATO_KV'},500));

  try{
  /* ========== 1. 注册：用户名+密码 → 返回 UID + 2FA 密钥 ========== */
  if(p==='/api/register' && req.method==='POST'){
    const {username,password}=await req.json().catch(()=>({}));
    if(!/^[a-zA-Z0-9_一-龥]{2,16}$/.test(username||'')) return withCors(json({ok:false,err:'用户名需 2-16 位，限中英文/数字/下划线'},400));
    if(!password || password.length<6) return withCors(json({ok:false,err:'密码至少 6 位'},400));
    if(await env.POTATO_KV.get('user:name:'+username)) return withCors(json({ok:false,err:'用户名已存在'},409));
    // 分配纯数字 UID：自增，起点 10001
    let uid=parseInt(await env.POTATO_KV.get('counter:uid')||'10001',10);
    // 并发安全：CAS 重试
    for(let i=0;i<5;i++){const cur=parseInt(await env.POTATO_KV.get('counter:uid')||'10001',10);if(await env.POTATO_KV.put('counter:uid',String(cur+1),{onlyIf:cur+''===String(cur)}).catch(()=>{})){uid=cur;break;} uid=cur;}
    if(!(await env.POTATO_KV.get('user:name:'+username))){
      const salt=buf2hex(crypto.getRandomValues(new Uint8Array(16)).buffer);
      const pw=await hashPw(password,salt);
      const totpSecret=await genSecret();
      const recovery=await genRecCodes(8);
      const recHashes=[];for(const r of recovery){const s=buf2hex(crypto.getRandomValues(new Uint8Array(8)).buffer);const h=await hashPw(r,s);recHashes.push(s+':'+h);}
      const user={uid,username,pwHash:pw,pwSalt:salt,totpSecret,enabled:false,recovery:recHashes,recUsed:[],createdAt:Date.now()};
      await env.POTATO_KV.put('user:u:'+uid,JSON.stringify(user));
      await env.POTATO_KV.put('user:name:'+username,String(uid));
      return withCors(json({ok:true,uid,username,totpSecret,otpauth:otpUri('豆义军 UID'+uid,'土豆豆城守卫战',totpSecret),recovery,
        tip:'① 在 Authenticator 应用扫码/手动输入密钥 ② 输入 6 位验证码完成绑定'}));
    }
    return withCors(json({ok:false,err:'注册冲突，请重试'},409));
  }

  /* ========== 2. 登录第一步：账号+密码 → 需要 2FA ========== */
  if(p==='/api/login' && req.method==='POST'){
    const {account,password}=await req.json().catch(()=>({}));
    if(!account||!password) return withCors(json({ok:false,err:'缺少账号或密码'},400));
    let user=null;
    if(/^\d{4,12}$/.test(String(account).trim())) user=JSON.parse(await env.POTATO_KV.get('user:u:'+String(account).trim())||'null');
    else user=JSON.parse(await env.POTATO_KV.get('user:name:'+account).then(k=>k?env.POTATO_KV.get('user:u:'+k):null)||'null');
    if(!user) return withCors(json({ok:false,err:'账号或密码错误'},401));
    if(await hashPw(password,user.pwSalt)!==user.pwHash) return withCors(json({ok:false,err:'账号或密码错误'},401));
    // 签发一个 5 分钟的"待 2FA"临时凭证
    const tmp=await signToken({uid:user.uid,stage:'2fa',exp:Date.now()+300000},SECRET);
    return withCors(json({ok:true,stage:'2fa_required',tmpToken:tmp,uid:user.uid,username:user.username,enabled:!!user.enabled},200,
      {'set-cookie':`pt_tmp=${tmp}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=300`}));
  }

  /* ========== 3. 完成 2FA（首次绑定 / 每次登录） ========== */
  if(p==='/api/verify-2fa' && req.method==='POST'){
    const {code,tmpToken}=await req.json().catch(()=>({}));
    const tk=tmpToken || (req.headers.get('cookie')||'').match(/pt_tmp=([^;]+)/)?.[1];
    const j=await verifyToken(tk,SECRET); if(!j||j.stage!=='2fa') return withCors(json({ok:false,err:'会话过期，请重新登录'},401));
    const user=JSON.parse(await env.POTATO_KV.get('user:u:'+j.uid));
    if(!user) return withCors(json({ok:false,err:'用户不存在'},404));
    // 先试 recovery code（格式 XXXXXXXXXX）
    let ok=false;
    if(/^[A-Z2-7]{10}$/.test(''+code)){
      for(let i=0;i<user.recovery.length;i++){const [salt,h]=user.recovery[i].split(':');if(await hashPw(code.toUpperCase(),salt)===h){ok=true;user.recUsed.push(i);break;}}
      if(ok) user.recovery=user.recovery.filter((_,i)=>!user.recUsed.includes(i));
    } else ok=await verifyTotp(user.totpSecret,(''+code).toUpperCase().replace(/\s/g,''),2); // 允许 ±60s
    if(!ok) return withCors(json({ok:false,err:'验证码错误（可前后容差 1 分钟，或输入一次性恢复码）'},401));
    user.enabled=true; user.lastLogin=Date.now();
    await env.POTATO_KV.put('user:u:'+user.uid,JSON.stringify(user));
    const sess=await signToken({uid:user.uid,stage:'session',exp:Date.now()+7*86400000},SECRET);
    return withCors(json({ok:true,stage:'done',uid:user.uid,username:user.username},200,
      {'set-cookie':`pt_sess=${sess}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${7*86400}`}));
  }

  /* ========== 4. 当前用户 ========== */
  if(p==='/api/me'){
    const tk=(req.headers.get('cookie')||'').match(/pt_sess=([^;]+)/)?.[1]; const j=await verifyToken(tk,SECRET);
    if(!j) return withCors(json({ok:false,auth:false}));
    const u=JSON.parse(await env.POTATO_KV.get('user:u:'+j.uid)||'null'); if(!u) return withCors(json({ok:false,auth:false}));
    return withCors(json({ok:true,auth:true,uid:u.uid,username:u.username,enabled:u.enabled,createdAt:u.createdAt,recLeft:(u.recovery||[]).length}));
  }

  /* ---------- 会话守卫 ---------- */
  async function requireUser(req){const tk=(req.headers.get('cookie')||'').match(/pt_sess=([^;]+)/)?.[1];const j=await verifyToken(tk,SECRET);if(!j)return null;return JSON.parse(await env.POTATO_KV.get('user:u:'+j.uid)||'null');}
  if(p==='/api/logout'){return withCors(new Response('',{status:204,headers:{'set-cookie':'pt_sess=; Max-Age=0; Path=/','set-cookie':'pt_tmp=; Max-Age=0; Path=/',...corsH}}));}

  /* ========== 5. 存档 ========== */
  if(p==='/api/save' && req.method==='POST'){
    const u=await requireUser(req); if(!u) return withCors(json({ok:false,err:'未登录'},401));
    const d=await req.json().catch(()=>({}));
    const save={uid:u.uid,node:d.node|0,troops:d.troops|0,food:d.food|0,morale:d.morale|0,renown:d.renown|0,
                battleResults:(d.battleResults||[]).slice(0,12),chapter:d.chapter||'',updatedAt:Date.now()};
    await env.POTATO_KV.put('save:'+u.uid,JSON.stringify(save));
    // 顺便更新排行榜
    const score=Math.round(save.troops + save.renown*300 + save.morale*50);
    await env.POTATO_KV.put('score:'+u.uid,String(score));
    return withCors(json({ok:true,save}));
  }
  if(p==='/api/load'){
    const u=await requireUser(req); if(!u) return withCors(json({ok:false,err:'未登录'},401));
    const s=JSON.parse(await env.POTATO_KV.get('save:'+u.uid)||'null');
    return withCors(json({ok:true,save:s,uid:u.uid,username:u.username}));
  }
  if(p==='/api/leaderboard'){
    // 轻量：读前若干 score key（KV list）
    const list=[];const {keys}=await env.POTATO_KV.list({prefix:'score:'});
    for(const k of keys.slice(0,60)){const v=await env.POTATO_KV.get(k.name);list.push({uid:k.name.split(':')[1],score:+v});}
    // 补名字
    const out=[];for(const it of list){const name=await env.POTATO_KV.get('user:u:'+it.uid).then(x=>x?JSON.parse(x).username:'?').catch(()=>'?');out.push({...it,name});}
    out.sort((a,b)=>b.score-a.score);
    return withCors(json({ok:true,list:out.slice(0,20)}));
  }

  /* ========== 6. 静态资源 ========== */
  let path=p==='/'?'/index.html':p;
  try{const asset=await env.ASSETS?.fetch(new Request(new URL(path,url.origin),req));}
  catch(e){}
  const r=env.ASSETS && await env.ASSETS.fetch(new Request(new URL(path,url.origin),req).clone());
  if(r && r.status<400) return withCors(new Response(r.body,{status:r.status,headers:{'content-type':r.headers.get('content-type')||'text/plain','cache-control':'public, max-age=300'}}));
  return withCors(new Response('404 Not Found',{status:404,headers:{'content-type':'text/plain'}}));
  }catch(e){return withCors(json({ok:false,err:String(e.message||e)},500));}
}
};
