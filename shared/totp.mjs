// @ts-nocheck
/* ===== TOTP (RFC 6238 / RFC 4226) 自包含实现 —— Worker 与浏览器共用 =====
 * 只用 WebCrypto(SubtleCrypto) + 纯 JS Base32，无第三方依赖。
 * Compatible with Google Authenticator / Microsoft Authenticator / 1Password / Authy。
 */
const A32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function b32Encode(bytes){
  let bits=''; for(let i=0;i<bytes.length;i++) bits+=(bytes[i]&0xff).toString(2).padStart(8,'0');
  let s=''; for(let i=0;i<bits.length;i+=5) s+=A32[parseInt(bits.slice(i,i+5).padEnd(5,'0'),2)];
  return s;
}
export function b32Decode(str){
  str=(str||'').replace(/[=.\s-]/g,'').toUpperCase();
  let bits=''; for(const ch of str){const v=A32.indexOf(ch); if(v<0) continue; bits+=v.toString(2).padStart(5,'0');}
  const len=Math.floor(bits.length/8); const out=new Uint8Array(len>0?len:0);
  for(let i=0;i<out.length;i++) out[i]=parseInt(bits.slice(i*8,i*8+8).padEnd(8,'0'),2)||0;
  return out;
}
// HMAC-SHA1，签名输入是字节串 → 用 sign 传 Uint8Array（SubtleCrypto 支持 BufferSource）
export async function hmacSHA1(keyBytes, dataBytes){
  const k = await crypto.subtle.importKey('raw', keyBytes, {name:'HMAC', hash:{name:'SHA-1'}}, false, ['sign']);
  const r = await crypto.subtle.sign('HMAC', k, dataBytes); return new Uint8Array(r);
}
// counter → 6 位动态码
export async function totpCode(secretB32, counter, digits=6){
  const key = b32Decode(secretB32);
  const c = new Uint8Array(8); const dv = new DataView(c.buffer);
  dv.setUint32(0, Math.floor(counter/4294967296), false); dv.setUint32(4, counter>>>0, false);
  const mac = await hmacSHA1(key, c);
  const off = mac[mac.length-1] & 0x0f;
  const bin = ((mac[off]&0x7f)<<24)|((mac[off+1]&0xff)<<16)|((mac[off+2]&0xff)<<8)|(mac[off+3]&0xff);
  return (bin % Math.pow(10,digits)).toString().padStart(digits,'0');
}
export function nowCounter(period=30, at=Date.now()){return Math.floor(Math.floor(at/1000)/period);}
// 校验：允许前后各 1 个时间窗（±30s 漂移）
export async function verifyTotp(secretB32, input, {window=1, digits=6, period=30, at=Date.now()}={}){
  if(!/^\d{6}$/.test(String(input))) return false;
  const c0 = nowCounter(period, at);
  for(let d=-window; d<=window; d++){
    const code = await totpCode(secretB32, c0+d, digits);
    // 恒定时间比较
    let diff=0; for(let i=0;i<code.length;i++) diff |= code.charCodeAt(i)^String(input).charCodeAt(i);
    if(diff===0) return true;
  } return false;
}
export function otpauthURI({label, issuer, secretB32, digits=6, period=30}){
  return `otpauth://totp/${encodeURIComponent(label)}?secret=${secretB32}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=${digits}&period=${period}`;
}
export async function genSecret(bytes=20){const b=new Uint8Array(bytes);crypto.getRandomValues(b);return b32Encode(b);}
export async function genRecoveryCodes(n=8){const a=[];const b=new Uint8Array(4);for(let i=0;i<n;i++){crypto.getRandomValues(b);a.push(b32Encode(b).replace(/=/g,'').slice(0,8));}return a;}
