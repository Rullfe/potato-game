// 共享后端核心：密码哈希、令牌、TOTP（Worker 与 Pages Functions 共用）
const json=(d,status=200,extra={})=>new Response(JSON.stringify(d),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store',...extra}});
const withCors=(r)=>{r.headers.set('access-control-allow-origin','*');r.headers.set('access-control-allow-headers','content-type, cookie');r.headers.set('access-control-allow-credentials','true');return r}

/* ---------- 密码 ---------- */
async function pbkdfb(pass,saltHex,iter=120000){
  const enc=new TextEncoder();const key=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveBits']);
  const b=await crypto.subtle.deriveBits({name:'PBKDF2',salt:hex2buf(saltHex),iterations:iter,hash:'SHA-256'},key,256);return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')
}
function hex2buf(h){const a=new Uint8Array(h.length/2);for(let i=0;i<a.length;i++)a[i]=parseInt(h.slice(i*2,i*4),16);return a}
function buf2hex(b){return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
const hashPw=async(p,salt)=>({salt,hash:await pbkdfb(p,salt)})
const rndHex=(n=16)=>buf2hex(crypto.getRandomValues(new Uint8Array(n)))

/* ---------- 签名令牌（JWT-lite） ---------- */
async function signToken(payload,secret,ttlSec){
  const h=b64url(JSON.stringify({alg:'HS256',typ:'JWT'}));const body=b64url(JSON.stringify({...payload,exp:Math.floor(Date.now()/1000)+ttlSec}));
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return h+'.'+body+'.'+b64url(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(h+'.'+body)))
}
async function verifyToken(t,secret){
  try{const[p,s]=t.split('.');const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
    const ok=await crypto.subtle.verify('HMAC',key,b64dec(s),new TextEncoder().encode(p));if(!ok)return null;
    const d=JSON.parse(new TextDecoder().decode(b64dec(p)));if(d.exp&&d.exp<Date.now()/1000)return null;return d}catch(e){return null}
}
function b64url(str){const b=new TextEncoder().encode(str);let s='';b.forEach(x=>s+=String.fromCharCode(x));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function b64dec(s){s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';const bin=atob(s);const a=new Uint8Array(bin.length);for(let i=0;i<a.length;i++)a[i]=bin.charCodeAt(i);return a}

/* ---------- TOTP（RFC 6238, SHA1, 30s, 6 位） ---------- */
const B32='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
function b32Encode(buf){let bits='';for(const b of new Uint8Array(buf))bits+=b.toString(2).padStart(8,'0');let s='';for(let i=0;i<bits.length;i+=5)s+=B32[parseInt(bits.slice(i,i+5).padEnd(5,'0'),2)];return s}
function b32Decode(str){str=str.replace(/=+$/,'').replace(/ /g,'').toUpperCase();let bits='';for(const c of str){const v=B32.indexOf(c);if(v<0)continue;bits+=v.toString(5).padStart(5,'0')}const n=Math.floor(bits.length/8);const a=new Uint8Array(n);for(let i=0;i<n;i++)a[i]=parseInt(bits.slice(i*8,i*8+8),2);return a}
async function totpAt(b32,counter){
  const key=await crypto.subtle.importKey('raw',b32Decode(b32),{name:'HMAC',hash:'SHA-1'},false,['sign']);
  const buf=await crypto.subtle.sign('HMAC',key,new Uint8Array(8));const v=new DataView(buf);const o=v.getUint32(v.byteLength-4)%1000000;return String(o).padStart(6,'0')
}
async function verifyTotp(b32,code,win=1){if(!/^\d{6}$/.test(code))return false;const c=Math.floor(Date.now()/30000);for(let d=-win;d<=win;d++)if(await totpAt(b32,c+d)===code)return true;return false}
function genSecret(){return b32Encode(crypto.getRandomValues(new Uint8Array(20)))} // 32 字符
function genRecCodes(n=8){return Array.from({length:n},()=>{let s='';const r=crypto.getRandomValues(new Uint8Array(6));for(let i=0;i<6;i++){const v=r[i]%32;s+=B32[v]}return s.match(/.{5}/g).join('-')})}
function otpUri(acc,secret,issuer='土豆·豆城守卫战'){return `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(acc)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`}

export {json,withCors,hashPw,rndHex,signToken,verifyToken,b32Encode,b32Decode,totpAt,verifyTotp,genSecret,genRecCodes,otpUri,hex2buf,buf2hex}
