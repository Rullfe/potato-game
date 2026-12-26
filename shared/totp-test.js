// 自包含 TOTP(RFC 6238) / SHA-1-HMAC，基于 WebCrypto，Worker 与浏览器通用
const enc = new TextEncoder();
function b32decode(s){s=(s||"").replace(/=+$/,'').replace(/\s/g,'').toUpperCase();
  let bits='',out=[];const A='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  for(const ch of s){const v=A.indexOf(ch);if(v<0)continue;bits+=v.toString(2).padStart(6,'0');}
  for(let i=0;i+8<=bits.length;i+=8)out.push(parseInt(bits.slice(i,i+8),2));return new Uint8Array(out);}
function b32encode(buf){let bits='';for(const b of buf)bits+=b.toString(2).padStart(8,'0');let s='';const A='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  for(let i=0;i+5<=bits.length;i+=5)s+=A[parseInt(bits.slice(i,i+5),2)];return s;}
async function hmacSha1(keyBuf,msgStr){
  const k=await crypto.subtle.importKey('raw',keyBuf,{name:'HMAC',hash:'SHA-1'},false,['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC',k,enc.encode(msgStr)));}
async function totpAt(secretB32,counter,digits=6){
  const buf=new ArrayBuffer(8);const dv=new DataView(buf);dv.setUint32(4,counter,false); // big-endian 64bit counter
  const high=Math.floor(counter/0x100000000);dv.setUint32(0,high,false);
  const mac=await hmacSha1(b32decode(secretB32),new Uint8Array(buf).reduce((a,b)=>a+String.fromCharCode(b),''));
  // 用 crypto.subtle.sign 需要 string：改用下面 hmacRaw
  return mac;}
