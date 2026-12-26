/* 前端引擎：只渲染；解锁一律由服务端 /api/step 裁决 */
(function(){
'use strict';
var TK=localStorage.getItem('pp_token')||'',OFF=!TK;
var S={uid:localStorage.getItem('pp_uid')||'',name:localStorage.getItem('pp_un')||'',troops:900,food:100,morale:60,renown:10,wins:0};
var M={},NODES={},CHS=[],ENTRY={},cur=null;
try{M=JSON.parse(localStorage.getItem('pp_marks')||'{}')}catch(e){}
var $=function(i){return document.getElementById(i)};
function toast(t){var e=$('toast');if(e){e.textContent=t;e.className='show';clearTimeout(e._t);e._t=setTimeout(function(){e.className=''},2400)}}
function api(p,b){return fetch('/api/'+p,{method:'POST',headers:{'content-type':'application/json','authorization':'Bearer '+TK},body:JSON.stringify(b||{})}).then(function(r){return r.json().then(function(j){return{st:r.status,j:j}})}).catch(function(){return{st:-1,j:{error:'网络中断'}}})}
var GATE=window.GATE||{};
function chainOK(k,m){return !!m[k]||((GATE[k]||[]).length>0&&(GATE[k]||[]).every(function(x){return chainOK(x,m)}))}
function hud(){var a=[['v_troops',S.troops],['v_food',S.food],['v_morale',S.morale],['v_renown',S.renown]];
 a.forEach(function(x){var e=$(x[0]);if(e)e.textContent=x[1]});
 [['bar_troops',Math.min(100,S.troops/40000*100)],['bar_food',Math.min(100,S.food/150*100)],['bar_morale',S.morale],['bar_renown',Math.min(100,(S.renown+50)/2.5)]].forEach(function(x){var e=$(x[0]);if(e)e.style.width=x[1]+'%'})}
var BDEF={nightRaid:{n:'夜袭 · 豆城',e:1200,w:4,cap:3000,def:1},firstSiege:{n:'第一战 · 守城',e:12000,w:6,cap:12000,def:1},lastNight:{n:'最后一夜',e:45000,w:7,cap:40000,def:1},chuanCity:{n:'攻坚 · 川城',e:15000,w:5,cap:25000},jingxing:{n:'决战 · 景行',e:60000,w:8,cap:22000},finalWar:{n:'终章 · 北伐',e:120000,w:10,cap:70000}};
var B=null,sel={A:0,I:0,C:0};

/* 核心：进入任何节点前，向服务端报备该节点的 req/set，403 就拒绝 */
function enter(id){
 var n=NODES[id];if(!n){toast('段落未载入');return}
 var payload={id:id,req:n.req||[],set:n.set||'',add:[]};
 if(OFF){var miss=(n.req||[]).filter(function(r){return !chainOK(r,M)});
  if(miss.length){toast('🔒 未解锁：'+miss.join('、'));return showMap()}
  if(n.set&&(GATE[n.set]||[]).every(function(x){return !!M[x]}))M[n.set]=1;
  localStorage.setItem('pp_marks',JSON.stringify(M));return render(n)}
 api('step',payload).then(function(r){
  if(r.st===403){toast('🔒 '+(r.j.error||'剧情未解锁')+(r.j.missing?('：'+r.j.missing.join('、')):''));setTimeout(showMap,1300);return}
  if(r.st!==200){toast(r.j.error||'服务器错误');return}
  if(r.j.marks){M=r.j.marks;localStorage.setItem('pp_marks',JSON.stringify(M))}
  render(n)});
}
function type(el,t,cb){el.textContent='';var i=0;function f(){if(i>=t.length)return cb();el.textContent+=t[i++];setTimeout(f,30)}f();el.onclick=function(){el.textContent=t;cb()}}
function render(n){
 cur=n;document.body.setAttribute('data-bg',n.bg==null?1:n.bg);hud();
 var box=$('narr'),ui=$('ui');ui.innerHTML='';box.innerHTML=(n.sp?'<span class="spk">'+n.sp+'</span>':'');
 var tx=document.createElement('div');tx.className='txt';box.appendChild(tx);
 type(tx,n.t||'',function(){actions(n,ui,box)});
}
function actions(n,ui,box){
 var mk=function(c,s,fn){var d=document.createElement('div');d.className=c;d.textContent=s;d.onclick=fn;ui.appendChild(d);return d};
 if(n.ty==='END'){return endScreen(n)}
 if(n.ty==='BATTLE'){return mk('cont','⚔ 进入'+((BDEF[n.bt[0]]||{}).n||'战斗')+' ▶',function(){startB(n)})}
 if(n.ty==='CHOICE'){return (n.g||[]).forEach(function(g){
   var d=document.createElement('div');d.className='choice';var dd=g[1]||[0,0,0,0],tip=[];
   ['兵','粮','气','望'].forEach(function(k,i){if(dd[i])tip.push(k+(dd[i]>0?'+':'')+dd[i])});
   d.innerHTML='<b>'+g[0]+'</b>'+(tip.length?'<div class="tip">'+tip.join('  ')+'</div>':'');
   d.onclick=function(){
    var p={id:n.id,req:n.req||[],set:n.set||'',add:g[4]?[g[4]]:[]};
    var ok=function(){S.troops=Math.max(0,S.troops+dd[0]);S.food=Math.max(0,S.food+dd[1]);S.morale=Math.max(0,Math.min(100,S.morale+dd[2]));S.renown=Math.max(-50,S.renown+dd[3]);hud();
      box.innerHTML='<span class="spk">结果</span><div class="txt">'+(g[2]||'')+'</div>';ui.innerHTML='';mk('cont','继续 ▶',function(){enter(g[3])})};
    if(OFF){if(g[4]&&(GATE[g[4]]||[]).every(function(x){return !!M[x]})){M[g[4]]=1;localStorage.setItem('pp_marks',JSON.stringify(M))}return ok()}
    api('step',p).then(function(r){if(r.st===403){toast('🔒 该选择尚未解锁');return}if(r.j.marks){M=r.j.marks;localStorage.setItem('pp_marks',JSON.stringify(M))}ok()})};
   ui.appendChild(d)})}
 mk('cont',n.go?'继续 ▶':'查看结算 ▸',function(){enter(n.go||'c8_end')});
}
/* 战斗 */
function startB(n){var d=BDEF[n.bt[0]];B={key:n.bt[0],d:d,to:n.bt[1],left:d.e,r:0,pt:Math.min(Math.max(S.troops,300),d.cap)};
 sel={A:0,I:0,C:0};$('battle').style.display='flex';$('bName').textContent='⚔ '+d.n;$('bWt').textContent=d.w;$('bMsg').textContent='分配兵种后出战。弓克骑、骑克步、步克弓'+(d.def?'；守城有城墙加成':'');updB()}
function updB(){['A','I','C'].forEach(function(k){$('v'+k).textContent=sel[k]});
 $('bE').textContent=B.left;$('bP').textContent=B.pt;$('bW').textContent=Math.min(B.r+1,B.d.w);
 $('bEf').style.width=Math.max(1,B.left/B.d.e*100)+'%';$('bPf').style.width=Math.max(1,B.pt/B.d.cap*100)+'%'}
function adj(k,v){var t=sel.A+sel.I+sel.C;if(v>0&&t+10>B.pt)return;sel[k]=Math.max(0,sel[k]+v);updB()}
function smart(){var p=Math.floor(B.pt/50)*50,a=Math.round(p*.4),i=Math.round(p*.4);sel={A:a,I:i,C:p-a-i};updB()}
function fight(){var t=sel.A+sel.I+sel.C;if(!t){$('bMsg').textContent='先分兵';return}
 B.r++;var dE=Math.min(B.left,Math.round((sel.A*1.15+sel.I+sel.C*1.3)*(0.8+S.morale/120)*(B.d.def?1.7:1)/1.2));
 var dU=Math.round(Math.min(t*.7,Math.max(t*.06,B.left/B.d.w*(B.d.def?.45:.9))));
 B.left=Math.max(0,B.left-dE);B.pt=Math.max(0,B.pt-dU);S.troops=B.pt;S.food=Math.max(0,S.food-Math.round(t/60));
 S.morale=Math.max(0,Math.min(100,S.morale+(dE>dU?1:-2)));hud();updB();sel={A:0,I:0,C:0};
 var m='第'+B.r+'波：歼敌'+dE+'，我损'+dU+'。敌余'+B.left+'，我余'+B.pt;
 if(B.left<=0){$('bMsg').textContent=m+' 敌军溃败！';return endB(1)}
 if(B.pt<=0){$('bMsg').textContent=m+' 全军覆没，回到本战前存档。';S.troops=Math.max(500,Math.round(B.d.cap*.3));return setTimeout(function(){startB(cur)},1400)}
 if(B.r>=B.d.w){$('bMsg').textContent=m+(B.left<B.pt*2?' 守住了！':' 敌退，代价惨重');return endB(B.left<B.pt*2?1:0)}
 $('bMsg').textContent=m}
function endB(w){var ui=$('ui');ui.innerHTML='';$('battle').style.display='none';
 var done=function(){enter(B.to)};
 if(!w)return done(); // 打满波次未全歼：按剧情继续
 S.wins++;S.morale=Math.min(100,S.morale+5);hud();
 var p={id:'battle:'+B.key,req:[],battle:B.key,win:1};
 if(OFF){var k={nightRaid:'b1',firstSiege:'b1_win',lastNight:'b2',chuanCity:'b3',jingxing:'b4',finalWar:'ongoing'}[B.key];
  if(k&&(GATE[k]||[]).every(function(x){return !!M[x]}))M[k]=1;localStorage.setItem('pp_marks',JSON.stringify(M));return done()}
 api('step',p).then(function(r){if(r.st===403){toast('🔒 '+r.j.error);showMap();return}if(r.j.marks){M=r.j.marks;localStorage.setItem('pp_marks',JSON.stringify(M))}done()})}
function showMap(){var e=$('map');if(!e)return;e.style.display='block';$('narr').innerHTML='';$('ui').innerHTML='';buildMap();}
function buildMap(){var e=$('map');if(!e)return;var mx=1;for(var c of [1,3,4,5,6,7,8])if(canCh(c,M))mx=c;
 var h='<div class="mapt">📜 编年 · 章节（🔒 = 未解锁）</div>';
 CHS.forEach(function(c){var ok=canCh(c.c,M);var d=document.createElement('div');d.className='ch'+(ok?' ok':'');
  d.innerHTML='<b>第'+c.c+'章 '+(c.title||'')+'</b><small>'+(ok?'已解锁 ✔':'🔒 需完成前置剧情')+'</small>';
  d.onclick=function(){if(!ok)return toast('🔒 该章尚未解锁');enter(ENTRY[c.c])};e.appendChild(d)});
 var st=$('uidTag');if(st)st.textContent=(TK?'UID '+S.uid+' · '+S.name:'游客 · 离线')+' · 第'+mx+'章'}
function canCh(c,m){var R={1:[],3:['c1_10x'],4:['first_win'],5:['b2'],6:['douyi'],7:['b3','b5'],8:['retreat']};return (R[c]||[]).every(function(r){return chainOK(r,m)})}
function endScreen(n){var sc=Math.round(S.troops+S.renown*300+S.morale*50+S.wins*800),rank=sc>60000?'青史留名':sc>25000?'乱世枭雄':sc>8000?'孤城残烛':'无名之辈';
 $('narr').innerHTML='<span class="spk">结局</span><div class="txt">'+(n.t||'').replace(/\n/g,'<br>')+'<br><br><b>'+rank+'　'+sc+' 分</b><br>兵'+S.troops+' 粮'+S.food+' 气'+S.morale+' 望'+S.renown+' 胜仗'+S.wins+'</div>';
 var ui=$('ui');ui.innerHTML='';var d=document.createElement('div');d.className='cont';d.textContent='上传排行并回编年';d.onclick=function(){if(!OFF)api('score',{score:sc,rank:rank,ending:n.end||'ongoing'});location.href='index.html#map'};ui.appendChild(d)}
window.__ui={adj:adj,smart:smart,fight:fight};
window.PP={boot:function(){var all=window.STORY_CHUNKS||[];
  all.forEach(function(c){(c.nodes||[]).forEach(function(n){NODES[n.id]=n});CHS.push({c:+c.c,title:c.title});ENTRY[c.c]=(c.nodes[0]||{}).id});
  hud();buildMap();
  if(!OFF)api('profile').then(function(r){if(r.j&&r.j.marks){M=r.j.marks;localStorage.setItem('pp_marks',JSON.stringify(M))}buildMap();start()});else start();
  function start(){var h=location.hash.replace('#','');var n=NODES[h];if(n&&(n.req||[]).every(function(r){return chainOK(r,M)}))enter(h);else if(location.hash==='#map')showMap();else enter(ENTRY[1]||'c1_1');}
 },getS:function(){return S},getM:function(){return M}};
})();
