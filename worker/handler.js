// Cloudflare Pages Functions / Worker 入口：/api/*
import {json,withCors,hashPw,rndHex,signToken,verifyToken,totpAt,verifyTotp,genSecret,genRecCodes,otpUri} from './core.js'

const S='SESSION_SECRET_X';
const sess=(env,tok)=>verifyToken(tok,env.SESSION_SECRET||'potato-dev-secret-change-me')
const NAME=/^[\u4e00-\u9fa5A-Za-z0-9_]{2,16}$/
function cookie(req,name){const c=req.headers.get('cookie')||'';const m=c.match(new RegExp(name+'=([^;]+)'));return m?m[1]:null}
const setC=(name,v,max)=>`${name}=${v}; Path=/; Max-Age=${max}; SameSite=Lax; Secure; HttpOnly`

async function register(req,env){
  const b=await req.json().catch(()=>({}));const name=(b.username||'').trim();
  if(!NAME.test(name))return json({ok:false,error:'用户名需 2-16 位中英文/数字/下划线'});
  if(!b.password||b.password.length<6)return json({ok:false,error:'密码至少 6 位'});
  const K=env.POTATO_KV;const nk='user:name:'+name;
  if(await K.get(nk))return json({ok:false,error:'用户名已存在'});
  const uid=String(await nextId(K));const salt=rndHex();const pw=await hashPw(b.password,salt);const sec=genSecret();const rec=genRecCodes(8);
  const user={uid,name,pw,sec,enabled:false,rec,recUsed:[],created:Date.now()};
  await K.put('user:u:'+uid,JSON.stringify(user));await K.put(nk,uid);
  const tmp=await signToken({uid,stage:'2fa'},env.SESSION_SECRET,300);
  return withCors(json({ok:true,uid:Number(uid),totpSecret:sec,otpauthUri:otpUri(name,sec),recovery:rec,tmpToken:tmp},{headers:{'set-cookie':setC('pt_tmp',tmp,300)}}))
}
async function nextId(K){let ok=false;let v=10000;for(let i=0;i<5&&!ok;i++){const cur=await K.get('counter:uid');v=Math.max(Number(cur)||10000,10000)+1;ok=await K.put('counter:uid',String(v),{onlyIfNone:cur===null})}return v}
async function getUser(env,key){const s=await env.POTATO_KV.get(key);return s?JSON.parse(s):null}

async function login(req,env){
  const b=await req.json().catch(()=>({}));const id=(b.username||'').trim();
  let u=await getUser(env,'user:name:'+id);if(!u&&/^\d+$/.test(id))u=await getUser(env,'user:u:'+id);
  if(!u)return json({ok:false,error:'账号不存在'});
  const fl=Number(await env.POTATO_KV.get('fail:'+u.uid)||0);if(fl>=5)return json({ok:false,error:'失败 5 次，账号锁定 10 分钟',locked:true});
  const pw=await hashPw(b.password||'',u.pw.salt);
  if(pw.hash!==u.pw.hash){await env.POTATO_KV.put('fail:'+u.uid,String(fl+1),{expirationTtl:600});return json({ok:false,error:'密码错误，还可试 '+(4-fl)+' 次',left:4-fl})}
  await env.POTATO_KV.delete('fail:'+u.uid);
  if(!u.enabled){const tmp=await signToken({uid:u.uid,stage:'2fa'},env.SESSION_SECRET,300);return json({ok:true,stage:'2fa_required',bind:true,uid:Number(u.uid),tmpToken:tmp},{headers:{'set-cookie':setC('pt_tmp',tmp,300)}})}
  const tmp=await signToken({uid:u.uid,stage:'2fa'},env.SESSION_SECRET,300);
  return json({ok:true,stage:'2fa_required',uid:Number(u.uid),tmpToken:tmp},{headers:{'set-cookie':setC('pt_tmp',tmp,300)}})
}
async function verify2fa(req,env){
  const b=await req.json().catch(()=>({}));let tmp=b.tmpToken||cookie(req,'pt_tmp');
  if(!b.username&&tmp){const d=await verifyToken(tmp,env.SESSION_SECRET);if(d)await req.__populateHost?.();}
  let u;const s=await env.POTATO_KV.get('sess:tmp'+tmp).catch(()=>null);
  // 通过 tmp 令牌解析 uid
  let d=tmp?await verifyToken(tmp,env.SESSION_SECRET):null;if(!d||d.stage!=='2fa')return json({ok:false,error:'验证会话过期，请重新登录',restart:true});
  u=await getUser(env,'user:u:'+d.uid);if(!u)return json({ok:false,error:'账号不存在'});
  if(/^[A-Za-z2-7]{10}$/.test((b.totp||'').replace(/-/g,''))){
    const code=b.totp.replace(/-/g,'');let i=u.rec.findIndex(x=>x.replace(/-/g,'').toUpperCase()===code);
    if(i>=0){u.recUsed=u.recUsed||[];if(u.recUsed.includes(i))return json({ok:false,error:'这个恢复码已用过'});u.recUsed.push(i);u.enabled=true;await env.POTATO_KV.put('user:u:'+u.uid,JSON.stringify(u));
      const ss=await signToken({uid:u.uid,stage:'session'},env.SESSION_SECRET,7*86400);return json({ok:true,stage:'done',recUsed:true,recLeft:u.rec.length-u.recUsed.length,uid:Number(u.uid),username:u.name},{headers:{'set-cookie':setC('pt_sess',ss,7*86400)}})}
  }
  const fl=Number(await env.POTATO_KV.get('fa:'+u.uid)||0);if(fl>=5)return json({ok:false,error:'验证码错 5 次，请重新登录',locked:true});
  if(!await verifyTotp(u.sec,b.totp||'',2)){await env.POTATO_KV.put('fa:'+u.uid,String(fl+1),{expirationTtl:600});return json({ok:false,error:'验证码不对，还可试 '+(4-fl)+' 次'})}
  await env.POTATO_KV.delete('fa:'+u.uid);if(!u.enabled){u.enabled=true;await env.POTATO_KV.put('user:u:'+u.uid,JSON.stringify(u))}
  const ss=await signToken({uid:u.uid,stage:'session'},env.SESSION_SECRET,7*86400);
  return json({ok:true,stage:'done',uid:Number(u.uid),username:u.name,recLeft:(u.rec.length-(u.recUsed||[]).length)},{headers:{'set-cookie':setC('pt_sess',ss,7*86400)}})
}
async function me(req,env){const d=await sess(env,cookie(req,'pt_sess'));if(!d||d.stage!=='session')return json({auth:false});const u=await getUser(env,'user:u:'+d.uid);if(!u)return json({auth:false});const sv=await env.POTATO_KV.get('save:'+u.uid);return json({auth:true,uid:Number(u.uid),username:u.name,enabled:!!u.enabled,save:sv?JSON.parse(sv):null})}
async function save(req,env){const d=await sess(env,cookie(req,'pt_sess')||req.headers.get('authorization')?.slice(7));if(!d||d.stage!=='session')return json({ok:false,error:'未登录'},401);const b=await req.json();const u=await getUser(env,'user:u:'+d.uid);const sc=b.score??(b.troops+b.renown*300+b.morale*50);const data={...b,at:Date.now(),uid:d.uid,name:u?.name};await env.POTATO_KV.put('save:'+d.uid,JSON.stringify(data));await env.POTATO_KV.put('score:'+d.uid,String(sc));await bump(env,u,d.uid,sc,b);return json({ok:true,score:sc})}
async function bump(env,u,uid,sc,b){try{const lb=JSON.parse(await env.POTATO_KV.get('leaderboard')||'[]');const row={uid:Number(uid),name:u?.name||'无名',score:sc,rank:b?.rank||'',at:Date.now()};const i=lb.findIndex(x=>String(x.uid)===String(uid));if(i>=0)lb[i]={...lb[i],...row};else lb.push(row);lb.sort((a,b)=>b.score-a.score);await env.POTATO_KV.put('leaderboard',JSON.stringify(lb.slice(0,50)))}catch(e){}}
async function leaderboard(env){return json({ok:true,list:JSON.parse(await env.POTATO_KV.get('leaderboard')||'[]').slice(0,10)})}

export async function handle(req,env){
  const url=new URL(req.url);const p=url.pathname.replace(/^\/api\/functions(\/|$)?/,'/').replace(/^\/api\/api/,'/api');const m=req.method;
  try{
    if(p==='/api/register'&&m==='POST')return await register(req,env)
    if(p==='/api/login'&&m==='POST')return await login(req,env)
    if(p==='/api/verify-2fa'&&m==='POST')return await verify2fa(req,env)
    if(p==='/api/me')return withCors(await me(req,env))
    if(p==='/api/logout')return withCors(json({ok:true},{headers:{'set-cookie':setC('pt_sess','',0)+', Path=/; Max-Age=0'}}))
    if(p==='/api/save'&&m==='POST')return await save(req,env)
    if(p==='/api/load'){const d=await sess(env,cookie(req,'pt_sess'));if(!d)return json({ok:false},401);return withCors(json({ok:true,save:JSON.parse(await env.POTATO_KV.get('save:'+d.uid)||'null')}))}
    if(p==='/api/leaderboard')return withCors(await leaderboard(env))
    if(p.startsWith('/api/'))return json({ok:false,error:'Not Found',p},404)
    return null
  }catch(e){return withCors(json({ok:false,error:String(e&&e.message||e)},500))}
}
export default {async fetch(req,env,ctx){const r=await handle(req,env);return r||env.ASSETS.fetch(req)}}
