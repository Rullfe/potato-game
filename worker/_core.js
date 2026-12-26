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

export {hashPw,rndHex,signToken,verifyToken,b32Encode,b32Decode,totpAt,verifyTotp,genSecret,genRecCodes,otpUri}
