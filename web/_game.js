/* ===== 土豆：豆城守卫战 v3 · 暗金国风 ===== */
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const esc = s => (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');
const toast = t => { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('on'), 1900); };

/* ---------- 音效：全部用 WebAudio 合成，不依赖音频素材 ---------- */
const Sfx = {
  on: 1, ctx: null,
  C() { if (this.on) { if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)(); return this.ctx; } },
  beep(f, d, t = 'square', v = .08) { const c = this.C(); if (!c) return; const o = c.createOscillator(), g = c.createGain(); o.type = t; o.frequency.value = f; g.gain.setValueAtTime(v, c.currentTime); g.gain.exponentialRampToValueAtTime(.0008, c.currentTime + d); o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + d); },
  tap() { this.beep(720, .05, 'square', .035); }, type() { this.beep(1500 + Math.random() * 500, .018, 'square', .012); },
  hit() { this.beep(120, .2, 'sawtooth', .1); }, atk() { this.beep(80, .35, 'sawtooth', .13); setTimeout(() => this.beep(200, .25, 'square', .06), 130); },
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.beep(f, .3, 'triangle', .09), i * 130)); },
  lose() { [330, 247, 196, 130].forEach((f, i) => setTimeout(() => this.beep(f, .4, 'sawtooth', .08), i * 170)); }
};

/* ---------- 屏幕切换 ---------- */
const SCREENS = ['s-start', 's-login', 's-reg', 's-2fa', 's-verify', 's-game', 's-battle', 's-end'];
let theme = 0, shake = 0;
function go(id) {
  SCREENS.forEach(s => { const e = $(s); if (e) e.style.display = s === id ? (id === 's-start' || id === 's-end' ? 'flex' : 'block') : 'none'; });
  if (id === 's-start') theme = 0;
  location.hash = id === 's-game' ? '' : id;
}

/* ---------- Canvas 背景：月夜 / 城墙火把 / 战场 / 军营 / 皇宫 ---------- */
const cv = $('cv'), ctx = cv.getContext('2d');
let W, H;
function rs() { W = cv.width = innerWidth; H = cv.height = innerHeight; }
rs(); addEventListener('resize', rs);
const THEMES = [['#05070f', '#16213a', '#3b2a12', 0], ['#2a1c08', '#6b451c', '#c98a2e', 2], ['#1e0a05', '#7a1c10', '#e2541c', 2], ['#141a08', '#3f4a1c', '#8a9a3a', 2], ['#1a0b22', '#5c2050', '#d4af37', 1]];
let tt = 0, flash = 0;
const parts = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), s: .4 + Math.random(), v: .2 + Math.random() * .8, ph: Math.random() * 9 }));
function drawBg() {
  tt += .016;
  const c = clamp(theme, 0, 4), T = THEMES[c], k = Math.sin(tt * .5) * .5 + .5;
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, T[0]); g.addColorStop(.6, T[1]); g.addColorStop(1, T[2]);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.beginPath(); ctx.moveTo(0, H * .58);
  for (let x = 0; x <= W; x += 36) ctx.lineTo(x, H * .58 + Math.sin(x * .006 + tt * .25) * H * .06 - Math.abs(Math.cos(x * .011)) * H * .05);
  ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
  if (c === 0 || c === 2 || c === 4) {
    const R = Math.min(W, H) * .075; ctx.globalAlpha = .22 + .18 * k; ctx.fillStyle = '#fdf6dd';
    ctx.beginPath(); ctx.arc(W * .8, H * .15, R, 0, 7); ctx.fill(); ctx.globalAlpha = .1;
    ctx.beginPath(); ctx.arc(W * .8, H * .15, R + 5 + 4 * k, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  }
  if (T[3] === 2) { // 城墙 + 火把
    const y = H * .5; ctx.fillStyle = '#0b0703'; ctx.fillRect(0, y, W, H - y); ctx.fillStyle = '#1c1206';
    const bw = W / 8.5; for (let x = -bw; x < W; x += bw) ctx.fillRect(x, y - 15, bw * .75, 17);
    ctx.fillStyle = 'rgba(120,60,15,.35)'; ctx.fillRect(0, y - 3, W, 4);
    for (let x = bw * .38; x < W; x += bw) { const f = .55 + .45 * Math.sin(tt * 3.1 + x * .7);
      ctx.shadowColor = '#ff8a1f'; ctx.shadowBlur = 22 * f; ctx.fillStyle = 'rgba(255,' + (120 + f * 90 | 0) + ',35,' + (.75 * f) + ')';
      ctx.beginPath(); ctx.ellipse(x, y - 24, 2.5 + f * 3.5, 7 + f * 6, 0, 0, 7); ctx.fill(); ctx.shadowBlur = 0; }
  }
  if (c === 3) { ctx.fillStyle = 'rgba(0,0,0,.5)'; for (let i = 0; i < 5; i++) { const x = W * (i + .5) / 5; ctx.beginPath(); ctx.moveTo(x, H * .72); ctx.lineTo(x - W * .06, H); ctx.lineTo(x + W * .06, H); ctx.closePath(); ctx.fill(); }
    ctx.strokeStyle = 'rgba(255,190,80,.28)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, H * .6); ctx.lineTo(W, H * .6); ctx.stroke(); }
  if (c === 4) { ctx.textAlign = 'center'; ctx.shadowColor = '#d4af37'; ctx.shadowBlur = 16;
    ctx.fillStyle = 'rgba(246,223,139,' + (.16 + .12 * Math.sin(tt * 2.2)) + ')'; ctx.font = (H * .3 | 0) + 'px serif'; ctx.fillText('帝', W / 2, H * .62);
    ctx.strokeStyle = 'rgba(212,175,55,.25)'; ctx.lineWidth = 3; for (let i = 0; i < 5; i++) { const y = H * (.25 + i * .1); ctx.beginPath(); ctx.moveTo(W, y); ctx.lineTo(0, y + 26); ctx.stroke(); } ctx.shadowBlur = 0; }
  // 火星 / 灰烬
  parts.forEach(p => { const y = (H - (p.y * H + tt * 34 * p.v) % H) | 0, x = ((p.x * W + Math.sin(tt * p.s + p.ph) * 34 + W) % W) | 0;
    ctx.globalAlpha = .22 + .4 * Math.abs(Math.sin(tt * 2 + p.ph)); ctx.fillStyle = c === 2 ? '#ff7a22' : c === 4 ? '#f0d060' : '#ffd977';
    ctx.beginPath(); ctx.arc(x, y, p.s * 2.1, 0, 7); ctx.fill(); }); ctx.globalAlpha = 1;
  if (flash > 0) { ctx.fillStyle = 'rgba(255,60,20,' + flash + ')'; ctx.fillRect(0, 0, W, H); flash *= .84; if (flash < .02) flash = 0; }
  if (shake > .3) { ctx.setTransform(1, 0, 0, 1, (Math.random() - .5) * shake, (Math.random() - .5) * shake); shake *= .86; }
  requestAnimationFrame(drawBg);
}
drawBg();

/* ================= 账号系统 ================= */
let Sess = null, Reg = null, Login = null, Me = null;
const AL = /^[A-Za-z0-9_\u4e00-\u9fa5]{2,16}$/;
const L = () => { try { return JSON.parse(localStorage.getItem('pt_local') || '{}'); } catch (e) { return {}; } };
const LS = o => localStorage.setItem('pt_local', JSON.stringify(o));
const rndHex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => x.toString(16).padStart(2, '0')).join('');
async function hashPw(p, saltHex) { const salt = new Uint8Array(saltHex.match(/../g).map(h => parseInt(h, 16))); const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(p), 'PBKDF2', false, ['deriveBits']); return [...new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 120000, hash: 'SHA-256' }, k, 256))].map(x => x.toString(16).padStart(2, '0')).join(''); }
const bA32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function b32enc(b) { let s = '', bits = ''; for (const x of b) bits += x.toString(2).padStart(8, '0'); for (let i = 0; i < bits.length; i += 5) s += bA32[parseInt(bits.slice(i, i + 5).padEnd(5, '0'), 2)]; return s; }
const recCode = () => { const a = new Uint8Array(6); crypto.getRandomValues(a); return [...a].map(x => '0123456789ABCDEFGHJKLMNPQRSTUVWXYZ'[x % 32]).join(''); };
/* 本地 TOTP（与 Worker 端算法一致：RFC 6238 / SHA1 / 30s / 6位） */
async function totpLocal(sec, ctr) { let bits = ''; for (const ch of sec.replace(/=+$/, '')) { const v = bA32.indexOf(ch); if (v >= 0) bits += v.toString(2).padStart(5, '0'); } const key = new Uint8Array(Math.floor(bits.length / 8)); for (let i = 0; i < key.length; i++) key[i] = parseInt(bits.slice(i * 8, i * 8 + 8).padEnd(8, '0'), 2) || 0;
  const c = new ArrayBuffer(8); new DataView(c).setBigUint64(0, BigInt(ctr)); const m = new Uint8Array(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']), c));
  const o = m[m.length - 1] & 0xf; return ((m[o] & 0x7f) << 24 | m[o + 1] << 16 | m[o + 2] << 8 | m[o + 3]) % 1000000 + ''; }
function pad6(n) { return ('' + n).padStart(6, '0'); }
async function checkTotp(sec, code, win) { const c = Math.floor(Date.now() / 30000); for (let d = -win; d <= win; d++) if (await totpLocal(sec, c + d) === code) return true; return false; }
const otpUri = (name, sec) => `otpauth://totp/PotatoGame:${encodeURIComponent(name)}?secret=${sec}&issuer=PotatoGame&algorithm=SHA1&digits=6&period=30`;
/* QR：qrcode-generator（已内联为 __QR__） */
function drawQR(id, txt) { const q = qrcode(0, 'L'); q.addData(txt); q.make(); const n = q.getModuleCount(), d = $(id), x = d.getContext('2d'), cw = d.width / n; x.fillStyle = '#fff'; x.fillRect(0, 0, d.width, d.height); x.fillStyle = '#000'; for (let r = 0; r < n; r++)for (let c = 0; c < n; c++)if (q.isDark(r, c)) x.fillRect(Math.floor(c * cw), Math.floor(r * cw), Math.ceil(cw) + 1, Math.ceil(cw) + 1); }
const J = (url, body) => fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json()).catch(e => ({ error: { key: 'net' } }));

/* --- 注册 --- */
$('btnReg').onclick = async () => {
  Sfx.tap(); const n = $('rName').value.trim(), p = $('rPw').value, e1 = $('rErr');
  if (!AL.test(n)) return e1.textContent = '用户名 2–16 位（中英文/数字/下划线）';
  if (p.length < 6) return e1.textContent = '密码至少 6 位';
  if (p !== $('rPw2').value) return e1.textContent = '两次输入不一致';
  $('btnReg').disabled = 1;
  let r = await J('/api/register', { username: n, password: p });
  const o = L();
  if (!r.ok) {
    if (r.error && (r.error.key === 'name_taken' || /exist/i.test(r.error.msg || ''))) { e1.textContent = '用户名已存在'; $('btnReg').disabled = 0; return; }
    // 云端不可用 → 离线账号（同样有 UID + 2FA）
    if (o[n]) { e1.textContent = '该用户名已在本地存在'; $('btnReg').disabled = 0; return; }
    const uid = 10001 + Object.values(o).reduce((m, a) => Math.max(m, a.uid - 10000), 0);
    o[n] = { uid, name: n, salt: rndHex(16), ph: await hashPw(p, rndHex(16)), sec: b32enc(crypto.getRandomValues(new Uint8Array(20))), rec: Array.from({ length: 8 }, recCode), ena: 0 };
    LS(o); r = { ok: true, cloud: false, uid, username: n, totpSecret: o[n].sec, recovery: o[n].rec };
  }
  Reg = { ...r, cloud: !!r.cloud }; Me = Reg;
  $('qr').width = 236; $('qr').height = 236; setTimeout(() => drawQR('qr', r.otpauthUri || otpUri(n, r.totpSecret)), 30);
  $('tfaSecret').textContent = (r.totpSecret.match(/.{4}/g) || []).join(' ');
  $('tfaRec').innerHTML = (r.recovery || []).map(x => `<span class="rk">${x}</span>`).join(' ');
  $('tfaName').textContent = `UID ${r.uid || '—'} · ${n} · ${Reg.cloud ? '☁ 云端存档' : '📱 离线存档（服务器不可用）'}`;
  go('s-2fa'); Sfx.win(); $('btnReg').disabled = 0;
};
$('tfaDone').onclick = async () => {
  const c = $('tfaCode').value.trim().replace(/\s/g, ''); Sfx.tap(); const e = $('tfaErr'); e.textContent = '核验中…';
  const isRec = /^[A-Za-z2-7]{10}$/.test(c), cu = c.toUpperCase();
  let ok = false;
  if (Reg.cloud) {
    if (isRec) { const r = await J('/api/verify-2fa', { username: Reg.n || Reg.username, recovery: cu }); ok = r.ok && r.stage === 'done'; }
    else { const r = await J('/api/verify-2fa', { username: Reg.n || Reg.username, totp: c }); ok = r.ok && r.stage === 'done'; }
  } else {
    const o = L(), a = o[Reg.username || Reg.n];
    if (isRec) { if (a.rec.includes(cu)) { ok = true; a.rec = a.rec.filter(x => x !== cu); } }
    else ok = /^\d{6}$/.test(c) && await checkTotp(a.sec, c, 2);
    if (ok) { a.ena = 1; LS(o); }
  }
  if (!ok) { e.innerHTML = '✗ 验证码不对（时间差 ±60s 内均可）'; Sfx.lose(); return; }
  Sess = { name: Reg.username || Reg.n, uid: Reg.uid, cloud: !!Reg.cloud }; localStorage.setItem('pt_me', JSON.stringify(Sess));
  Sfx.win(); e.textContent = ''; toast('2FA 绑定成功'); setTimeout(() => Game.init(), 800);
};
/* --- 登录 --- */
$('btnLogin').onclick = async () => {
  Sfx.tap(); const id = $('lId').value.trim(), p = $('lPw').value, e = $('lErr'); e.textContent = '';
  if (!id || !p) return e.textContent = '请填写 UID/用户名 和密码';
  let r = await J('/api/login', { username: id, password: p });
  if (r.ok && r.stage === '2fa_required') { Login = { cloud: true, u: id, tmp: r.tmpToken, uid: r.uid }; $('vMsg').textContent = `UID ${r.uid || '?'} · ${id} —— 打开 Authenticator 输入当前 6 位码`; $('vErr2').textContent = ''; return go('s-verify'); }
  if (r.error && r.error.key === 'bad_password') return e.textContent = `密码错误，还剩 ${r.error.left ?? '?'} 次`;
  if (r.error && r.error.key === 'locked') return e.textContent = '错误过多，账号已锁定 10 分钟';
  if (r.error && r.error.key === 'not_bound') { e.innerHTML = '该账号尚未绑定 2FA，请重新注册'; return; }
  // 离线
  const o = L(); const k = /^\d+$/.test(id) ? Object.keys(o).find(k => o[k].uid == id) : (o[id] ? id : null); const a = k && o[k];
  if (!a || a.lock) { if (!r.error) e.textContent = r.error ? (r.error.msg || '登录失败') : 'UID 或密码错误'; if (a && a.lock) e.textContent = '离线账号已锁定，稍后再试'; return; }
  if (await hashPw(p, a.salt) !== a.ph) { a.f = (a.f || 0) + 1; if (a.f >= 5) { a.lock = 1; localStorage.setItem('pt_until', Date.now() + 6e5); } LS(o); return e.textContent = '密码错误'; }
  if (!a.ena) return e.textContent = '此账号未通过 2FA 验证';
  a.f = 0; LS(o); Login = { cloud: false, n: k, a }; $('vMsg').textContent = `UID ${a.uid} · ${a.name} —— 请批准`; $('vErr2').textContent = ''; go('s-verify');
};
$('btnVerify').onclick = async () => {
  const raw = $('vCode').value.trim(); Sfx.tap(); const e = $('vErr2');
  if (Login.cloud) {
    const b = { username: Login.u, tmpToken: Login.tmp }; /^\d{6}$/.test(raw) ? b.totp = raw : (b.recovery = raw.toUpperCase());
    const r = await J('/api/verify-2fa', b);
    if (!r.ok) { e.textContent = r.error && r.error.left != null ? `失败，还能试 ${r.error.left} 次` : '验证码/恢复码错误'; Sfx.lose(); return; }
    Sess = { name: r.username, uid: r.uid, cloud: true };
  } else {
    const o = L(), a = o[Login.n]; let ok = false;
    if (/^[A-Za-z2-7]{10}$/.test(raw)) { ok = a.rec.includes(raw.toUpperCase()); if (ok) a.rec = a.rec.filter(x => x !== raw.toUpperCase()); }
    else ok = /^\d{6}$/.test(raw) && await checkTotp(a.sec, raw, 2);
    if (!ok) { a.f = (a.f || 0) + 1; if (a.f >= 5) a.lock = 1; LS(o); e.textContent = '验证失败'; Sfx.lose(); return; }
    a.f = 0; LS(o); Sess = { name: a.name, uid: a.uid, cloud: false };
  }
  localStorage.setItem('pt_me', JSON.stringify(Sess)); Sfx.win(); toast('✅ 身份已批准'); setTimeout(() => Game.init(), 600);
};
const bindNav = (btn, dst, sb) => { const el = $(btn); if (el) el.onclick = () => { Sfx.tap(); go(dst); }; };
bindNav('bGoLogin', 's-login'); bindNav('bGuest', null); bindNav('bBackStart', 's-start'); bindNav('bToReg', 's-reg'); bindNav('bRegBack', 's-start'); bindNav('vBack', 's-login'); bindNav('bSkip2fa', 's-login');
$('bGuest').onclick = () => { Sfx.tap(); Sess = { name: '游客', uid: 0, cloud: false }; Game.init(); };

/* ================= 游戏 ================= */
const Game = {
  g: null, i: 0, typing: 0, seen: new Set(),
  async init() {
    $('stUser').textContent = `${Sess.name}${Sess.uid ? ' · UID ' + Sess.uid : ''}${Sess.cloud ? ' ☁' : ''}`;
    this.loadCloud = null;
    if (Sess.cloud) { try { const r = await (await fetch('/api/me')).json(); if (r.auth) this.loadCloud = r.save; } catch (e) {} }
    const g = this.g = this.loadCloud || JSON.parse(localStorage.getItem('pt_save_' + (Sess.uid || 0)) || 'null') || { troops: 900, food: 100, morale: 60, renown: 10, node: 0, battles: [], cleared: [] };
    theme = 0; go('s-game'); this.render(g.node ?? 0); this.hud();
    if (g.node > 0 && !g.cleared) g.cleared = [];
  },
  hud() { const g = this.g; $('hT').textContent = g.troops; $('hF').textContent = g.food; $('hM').textContent = g.morale; $('hR').textContent = g.renown;
    $('fT').style.width = clamp(g.troops / 20000 * 100, 1.5, 100) + '%'; $('fF').style.width = clamp(g.food / 150 * 100, 2, 100) + '%'; $('fM').style.width = clamp(g.morale, 2, 100) + '%'; $('fR').style.width = clamp((g.renown + 50) / 250 * 100, 2, 100) + '%'; },
  save() { if (Sess.uid) localStorage.setItem('pt_save_' + Sess.uid, JSON.stringify(this.g)); if (Sess.cloud) J('/api/save', { node: this.i, ...this.g }); },
  render(idx) {
    this.i = idx; const n = STORY[idx]; if (!n) return End.show(); theme = n.bg ?? 0;
    if (n.ch) { const c = $('narr'); c.insertAdjacentHTML('afterbegin', ''); toast(n.ch); }
    const box = $('narr'); box.innerHTML = ''; this.typing = 1; Sfx.type();
    const mt = document.createElement('div'); mt.innerHTML = (n.sp ? `<span class="spk">${esc(n.sp)}</span>` : '') + '<span id="tt"></span><span class="cur">▍</span>';
    box.appendChild(mt); const full = (n.t || '').replace(/\n/g, '<br>'); let p = 0; clearInterval(this._t);
    const skip = () => { if (!this.typing) return; this.typing = 0; clearInterval(this._t); box.innerHTML = '<div class="res">' + (n.sp ? `<span class="spk">${esc(n.sp)}</span>` : '') + full + '</div>'; this.buttons(n, true); };
    box.onclick = skip; window.__skip = skip;
    this._t = setInterval(() => { p += 2; $('tt').innerHTML = full.slice(0, p); Sfx.type(); if (p >= full.length) { clearInterval(this._t); this.typing = 0; box.querySelector('.cur')?.remove(); this.buttons(n, false); } }, 28);
    this.renderAct(n, false);
  },
  renderAct(n, show) {
    const a = $('act'); a.innerHTML = '';
    if ((n.ty === 'STORY' || n.ty === 'BATTLE' || n.ty === 'END') && show) {
      const d = document.createElement('div'); d.className = 'cb';
      d.textContent = n.ty === 'END' ? '看结局' : n.ty === 'BATTLE' ? '进入战斗 ▶' : '继续 ▶';
      d.onclick = () => { Sfx.tap(); if (n.ty === 'BATTLE') { Bt.start(n.bt[0], n.bt[1]); return; } if (n.ty === 'END') return End.show(); this.g.node = this.i + 1; this.save(); this.render(this.i + 1); };
      a.appendChild(d);
    }
  },
  buttons(n, showAll) { if (n.ty === 'CHOICE') this.renderAct(n, true); else this.renderAct(n, !!showAll || n.ty !== 'STORY'); },
  choice(c) {
    Sfx.atk(); const g = this.g; g.troops += c.d[0]; g.food = clamp(g.food + c.d[1], 0, 999); g.morale = clamp(g.morale + c.d[2], 0, 100); g.renown = clamp(g.renown + c.d[3], -50, 200);
    const df = [['兵', c.d[0]], ['粮', c.d[1]], ['气', c.d[2]], ['望', c.d[3]]].filter(x => x[1]).map(x => x[0] + (x[1] > 0 ? '+' : '') + x[1]).join(' ');
    const box = $('narr'); clearInterval(this._t); this.typing = 0;
    box.innerHTML = `<div class="res"><b>▶ ${esc(c.x)}</b><br>${df ? '<span style="color:#9fe0a0">' + df + '</span><br>' : ''}${esc(c.r || '')}</div>`;
    box.onclick = null; this.hud(); this.save(); shake = 4; theme = 2; setTimeout(() => theme = STORY[this.i] ? STORY[this.i].bg : 0, 500);
    const a = $('act'); a.innerHTML = ''; const d = document.createElement('div'); d.className = 'cb'; d.textContent = '继续 ▶';
    d.onclick = () => {
      Sfx.tap();
      if (c.bt) return Bt.start(c.bt[0], c.bt[1]);
      (c.r || '').includes('宁死不降') || (c.x || '').includes('宁死') ? null : null;
      const nx = (c.g != null) ? c.g : this.i + 1;
      if ((c.x || '').includes('宁死')) { const gg = this.g; gg.troops = Math.max(100, Math.round(gg.troops * .18)); gg.morale = clamp(gg.morale - 50, 0, 100); gg.endNameOverride = '孤城愚忠'; gg.endDescOverride = '你拒绝投降，带着残兵死守到最后。（隐藏结局：孤城愚忠）'; gg.battles = (gg.battles || []).concat([['孤城死战', false]]); gg.cleared = (gg.cleared || []).concat(['孤城死战']); gg.node = 23; this.save(); return this.render(23); }
      this.g.node = nx; this.save(); this.render(nx);
    }; a.appendChild(d);
  }
};
STORY.forEach((n, i) => { if (n.c) n.c.forEach(c => { if (!c.x) c.x = ''; }); });
// 用闭包重建 CHOICE 按钮
const __renderAct = Game.renderAct.bind(Game);
Game.renderAct = function (n, show) {
  const a = $('act'); a.innerHTML = '';
  if (n.ty === 'CHOICE' && show) {
    n.c.slice(0, 4).forEach((c, k) => {
      const locked = c.req && !(this.g.cleared || []).includes(c.req);
      const d = document.createElement('div'); d.className = 'ch'; d.style.animationDelay = k * .08 + 's';
      const dd = [['兵', c.d[0]], ['粮', c.d[1]], ['气', c.d[2]], ['望', c.d[3]]].filter(x => x[1]).map(x => `<i>${x[0]}${x[1] > 0 ? '+' : ''}${x[1]}</i>`).join(' ');
      d.innerHTML = `<b>${k + 1}. ${esc(c.x)}</b><small>${dd || '&nbsp;'}</small>`;
      if (locked) d.style.opacity = .45;
      d.onclick = () => { if (locked) return toast('🔒 ' + c.req + ' 通关后解锁（二周目）'), Sfx.hit(); Game.choice(c); };
      a.appendChild(d);
    }); return;
  }
  if ((n.ty === 'STORY' || n.ty === 'BATTLE' || n.ty === 'END') && show) {
    const d = document.createElement('div'); d.className = 'cb';
    d.textContent = n.ty === 'END' ? '看结局' : n.ty === 'BATTLE' ? '进入战斗 ▶' : '继续 ▶';
    d.onclick = () => { Sfx.tap(); if (n.ty === 'BATTLE') { Bt.start(n.bt[0], n.bt[1]); return; } if (n.ty === 'END') return End.show(); Game.g.node = Game.i + 1; Game.save(); Game.render(Game.i + 1); };
    a.appendChild(d);
  }
};

/* ================= 战斗 ================= */
const CTK = { A: 'C', I: 'A', C: 'I' }, KNAME = { A: '弓克骑', I: '步克弓', C: '骑克步' };
const Bt = {
  B: null, next: 0,
  start(key, next) {
    const b = BATTLES[key] || { n: key, e: 5000, w: 4, def: false }; theme = b.def ? 2 : 2;
    const avail = Math.min(Game.g.troops, key === 'chuanCity' ? 20000 : key === 'finalWar' ? Math.max(Game.g.troops, 40000) : key === 'jingxing' ? 18000 : Game.g.troops);
    this.B = { key, ...b, left: b.e, total: b.e, r: 0, pt: Math.max(avail, 500), A: 0, I: 0, C: 0 }; this.next = next;
    go('s-battle'); $('bT').innerHTML = `⚔ ${b.n}<b>${b.note || (b.def ? '守 城 战' : '野 战')}</b>`;
    this.logs = []; this.upd(); Sfx.atk(); shake = 14; flash = .35;
    this.lg(`黑大麾下 ${b.e.toLocaleString()} 人压境，共 ${b.w} 波。<br>守城有城墙加成（战力 ×1.35）；兵种克制再 ×1.3。`, 1);
  },
  lg(s, w) { const d = document.createElement('div'); d.className = 'lg' + (w ? ' wb' : ''); d.innerHTML = s; const L2 = $('bLog'); L2.insertBefore(d, L2.firstChild); if (L2.children.length > 5) L2.lastChild.remove(); },
  maxAvail() { return Math.min(this.B.pt, Game.g.troops + 20000 * (Game.g.cleared || []).length * 0 + (Game.g.troops > 20000 ? 0 : 0)); },
  adj(u, d) { const B = this.B; if (B.over) return; const k = Math.round((B['_' + u] || 0) / 10) * 10; const nv = clamp(k + d, 0, B.pt); B['_' + u] = nv; B[u] = nv; Sfx.tap(); this.upd(); },
  smart() { const B = this.B, p = B.pt; const enemyCrazy = !B.def; B._A = Math.round(p * (B.def ? .45 : .35) / 10) * 10; B._I = Math.round(p * (B.def ? .35 : .3) / 10) * 10; B._C = p - B._A - B._I; B.A = B._A; B.I = B._I; B.C = B._C; Sfx.win(); this.upd(); toast('已按“弓多步稳骑突击”配兵'); },
  upd() {
    const B = this.B; if (!B) return;
    B.A = B._A | 0; B.I = B._I | 0; B.C = B._C | 0;
    ['A', 'I', 'C'].forEach(u => { $({ A: 'vA', I: 'vI', C: 'vC' }[u]).textContent = B['_' + u] || 0; });
    const pow = u => Math.round((B['_' + u] || 0) * { A: 1.25, I: 1, C: 1.3 }[u]);
    $('aA').textContent = KNAME.A + ' · 战力 ' + pow('A'); $('aI').textContent = KNAME.I + ' · 战力 ' + pow('I'); $('aC').textContent = KNAME.C + ' · 战力 ' + pow('C');
    $('bBars').innerHTML = `<div style="color:#D32F2F">敌军 <b>${Math.max(0, Math.round(B.left)).toLocaleString()}</b></div><div class="tk2"><div class="fl" style="height:100%;background:#D32F2F;width:${clamp(B.left / B.total * 100, 1, 100)}%"></div></div><div style="color:#2E7D32">我军 <b>${Math.max(0, Math.round(B.pt)).toLocaleString()}</b> · 第 ${Math.min(B.r + 1, B.w)}/${B.w} 波</div><div class="tk2"><div class="fl" style="height:100%;background:#2E7D32;width:${clamp(B.pt / B.total * 100, 1, 100)}%"></div></div>`;
    $('bAv').textContent = `可投入兵力 ${Math.max(0, Math.round(B.pt)).toLocaleString()} / 粮 ${Game.g.food}`;
    ['ma', 'pa', 'mi', 'pi', 'mc', 'pc', 'bGo2', 'bSmart'].forEach(id => { const e = $(id); if (!e) return; e.disabled = !!B.over; e.style.opacity = B.over ? .5 : 1; });
  },
  round() {
    const B = this.B, g = Game.g; const tot = (B._A | 0) + (B._I | 0) + (B._C | 0);
    if (!tot) return toast('先分配兵力（±）');
    if (tot > B.pt + .001) { B._A = B._I = B._C = 0; return toast('超出可用兵力！已清零'); }
    B.r++; Sfx.atk(); shake = 16; flash = .4;
    const moraleK = .7 + g.morale / 100 * .5, defK = B.def ? 1.35 : 1;
    const raw = B.A * 1.25 + B.I * 1 + B.C * 1.3;
    let pow = raw * moraleK * defK;
    // 克制：主流兵种克住敌方本波主打兵种
    const hero = [['A', B.A], ['I', B.I], ['C', B.C]].sort((x, y) => y[1] - x[1])[0][0];
    const foe = ['A', 'I', 'C'][B.r % 3]; const ctk = CTK[hero] === foe ? 1.3 : 1;
    pow *= ctk; pow *= .85 + Math.random() * .3;
    const share = B.r === B.w ? 1 : .55 / B.w + .45 / Math.pow(B.w - B.r + 1, .8);
    let dE = Math.min(B.left, Math.round(B.total * Math.min(share, .45) + pow * .35));
    const waveSize = B.total * (B.r === B.w ? .3 : .18 + .04 * B.r);
    let dU = Math.round(waveSize * (B.def ? .5 : .85) * (.9 + Math.random() * .3) / (1 + pow / Math.max(200, waveSize * .8)) * 1.6);
    dU = Math.min(dU, Math.round(tot * .8));
    B.left -= dE; B.pt -= dU; g.food = clamp(g.food - Math.round(tot / 25), 0, 999); Game.hud();
    this.lg(`第 <b>${B.r}</b> 波：投 ${tot.toLocaleString()} 兵（${B.A / 1000 | 0}k/${B.I / 1000 | 0}k/${B.C / 1000 | 0}k）${ctk > 1 ? '<span style="color:#ffd766">·克制!</span>' : ''}<br>歼敌 <span style="color:#ff6a3c">${dE.toLocaleString()}</span>，我损 <span style="color:#7CFC00">${dU.toLocaleString()}</span>${B.def ? '（城墙加成）' : ''}`, 0);
    B._A = B._I = B._C = 0; this.upd(); Sfx.hit();
    if (B.left <= 1) return this.end(true);
    if (B.pt <= 0) return this.end(false);
    if (B.r >= B.w) return this.end(B.pt * (B.def ? 1 : 1.4) > B.left);
    $('bMsg').innerHTML = `第 ${B.r + 1} 波来袭……敌军还剩 <b style="color:#ff5a2c">${Math.round(B.left).toLocaleString()}</b>`;
    setTimeout(() => { const m = $('bMsg'); if (m) m.innerHTML = '调整兵力，再点出战！'; }, 1400);
  },
  end(won) {
    const B = this.B; B.over = 1; const g = Game.g; g.battles = g.battles || []; g.cleared = g.cleared || [];
    const keep = Math.max(won ? Math.round(B.pt) : Math.round(B.pt + B.total * .05), 2000 * (g.cleared.length + (won ? 1 : 0)) * 0 + 800);
    g.troops = clamp(won ? Math.max(keep, Math.round(g.troops * .5) + 2000) : Math.max(800, Math.round(B.pt) || 800), 500, 99999);
    g.morale = clamp(g.morale + (won ? 8 : -12), 0, 100); if (won) g.renown = clamp(g.renown + 6, -50, 200);
    g.battles.push([B.n, won]); if (won) g.cleared.push(B.key); Game.save(); Game.hud();
    won ? Sfx.win() : Sfx.lose(); flash = won ? .25 : .5; shake = won ? 6 : 22; theme = 2;
    const a = $('bAct'); a.innerHTML = ''; const c = document.createElement('div'); c.className = 'cb'; c.textContent = '继续剧情 ▶';
    c.onclick = () => { go('s-game'); Game.render(this.next); }; a.appendChild(c);
    const m = $('bMsg'); m.innerHTML = won ? `🏆 <b>${B.n}</b> 胜利！残兵 ${g.troops.toLocaleString()}，士气 +8` : `💀 <b>${B.n}</b> 惨胜/失利……残兵 ${g.troops.toLocaleString()}，士气 -12`;
  }
};
const unitOf = u => ({ A: '弓', I: '步', C: '骑' }[u]);
$('bSmart').onclick = () => Bt.smart(); $('bGo2').onclick = () => Bt.round();
[['ma', -10], ['pa', 10], ['mi', -10], ['pi', 10], ['mc', -10], ['pc', 10]].forEach(([id, d]) => $(id).onclick = () => { const u = id[1] === 'a' ? 'A' : id[1] === 'i' ? 'I' : 'C'; Bt.adj(u, id[0] === 'p' ? 10 : -10); });

/* ================= 结局 ================= */
const End = {
  show() {
    const g = Game.g; go('s-end'); theme = 4; const score = Math.round(g.troops + g.renown * 300 + g.morale * 50 + (g.cleared || []).length * 800);
    const r = rankOf(g); $('eT').textContent = g.endNameOverride || r.t; $('eT').style.color = g.endNameOverride ? '#c8a46a' : r.c;
    $('eD').textContent = g.endDescOverride || r.d;
    $('eS').innerHTML = `兵 <b>${g.troops}</b> · 粮 <b>${g.food}</b> · 气 <b>${g.morale}</b> · 望 <b>${g.renown}</b><br>战役：${(g.battles || []).map(b => (b[1] ? '✅' : '☠') + b[0]).join(' ')}<br><span style="color:#d4af37;font-size:26px;font-family:var(--f)">${score}</span> 分`;
    $('totN').textContent = STORY.length;
    $('eStory').innerHTML = '<b style="color:#d4af37">—— 结局 ——</b><br>南北分界线上，刀光仍烈。豆义军的旗子还在，土豆的一生才写到最惊心动魄处。（原著连载中 · 未完待续）';
    localStorage.removeItem('pt_save_' + (Sess.uid || 0)); if (g.cleared) localStorage.setItem('pt_cleared', JSON.stringify(g.cleared));
    Sfx.win();
    if (Sess.cloud) J('/api/save', { node: 999, troops: g.troops, food: g.food, morale: g.morale, renown: g.renown, battles: g.battles, score }).then(() => J('/api/leaderboard')).then(r2 => lb(r2)).catch(() => lb());
    else lb();
  }
};
function lb(r) {
  let rows = (r && r.list) || JSON.parse(localStorage.getItem('pt_lb') || '[]');
  if (!r) { const g = Game.g; const me = { name: Sess.name, score: Math.round(g.troops + g.renown * 300 + g.morale * 50) }; const all = JSON.parse(localStorage.getItem('pt_lb') || '[]'); all.push(me); all.sort((a, b) => b.score - a.score); localStorage.setItem('pt_lb', JSON.stringify(all.slice(0, 20))); rows = all.slice(0, 8); }
  $('lb').innerHTML = rows.slice(0, 8).map((x, i) => `${i + 1}. ${esc(x.name || ('UID' + x.uid))} — <b>${x.score}</b>`).join('<br>') || '—';
}
$('bAgain').onclick = () => { Sfx.tap(); localStorage.removeItem('pt_save_' + (Sess.uid || 0)); Game.g = { troops: 900, food: 100, morale: 60, renown: 10, node: 0, battles: [], cleared: JSON.parse(localStorage.getItem('pt_cleared') || '[]') }; Game.i = 0; go('s-game'); Game.render(0); toast('二周目：带 ★ 的支线选项已解锁'); };
$('bLogout').onclick = () => { localStorage.removeItem('pt_me'); location.reload(); };

/* 启动：URL 直接进游戏（已登录） */
(function boot() {
  const h = location.hash.replace('#', '');
  if (h === 's-login' || h === 's-reg') go(h); else go('s-start');
  const me = JSON.parse(localStorage.getItem('pt_me') || 'null');
  if (me && sessionStorage.getItem('autologin') === '1') { Sess = me; Game.init(); }
})();
