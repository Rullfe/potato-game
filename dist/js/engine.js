/* 《土豆：豆城守卫战》前端引擎 v4
   原则：客户端只负责渲染；任何节点的进入都要过服务端 /api/step 校验。
   服务端返回 {ok, marks} 才渲染；offline 模式用本地 GATE 校验 + 离线队列。 */
(function(){
'use strict';
var LS=localStorage;
var TK=LS.getItem('pp_token')||''; var OFFLINE=!TK||TK==='offline';
var S={uid:+(LS.getItem('pp_uid')||0)||null,username:LS.getItem('pp_un')||'',troops:900,food:100,morale:60,renown:10};
var MARKS={};try{MARKS=JSON.parse(LS.getItem('pp_marks')||'{}')}catch(e){MARKS={}}
var queue=[];try{queue=JSON.parse(LS.getItem('pp_mq')||'[]')}catch(e){queue=[]}
var NODES={},CHUNK={},cur=null,gCurChapter=1;
var $=function(id){return document.getElementById(id)};
function toast(m){var t=$('toast');if(!t)return;t.textContent=m;t.style.opacity=1;clearTimeout(t._t);t._t=setTimeout(function(){t.style.opacity=0},2200)}
function api(path,body){return fetch('/api/'+path,{method:'POST',headers:{'content-type':'application/json','authorization':'Bearer '+TK},body:JSON.stringify(body||{})}).then(function(r){return r.json().then(function(j){return{st:r.status,j:j}})}).catch(function(){return{st:-1,j:{error:'网络中断'}}})}

/* ---------- 战斗定义 ---------- */
var BDEF={
 nightRaid:{name:'夜袭 · 豆城',enemy:1200,waves:4,cap:3000,def:true,after:'b1'},
 firstSiege:{name:'第一战 · 守城',enemy:12000,waves:6,cap:12000,def:true,after:'b1_win'},
 lastNight:{name:'最后一夜',enemy:45000,waves:7,cap:40000,def:true,after:'b2'},
 chuanCity:{name:'攻坚 · 川城',enemy:15000,waves:5,cap:25000,def:false,after:'b3'},
 jingxing:{name:'决战 · 景行',enemy:60000,waves:8,cap:22000,def:false,after:'b4'},
 finalWar:{name:'终章 · 北伐',enemy:120000,waves:10,cap:70000,def:false,after:'ongoing'}};
var B=null,sel={a:0,i:0,c:0};

/* ---------- 渲染 ---------- */
function hud(){['T','F','M','R'].forEach(function(k){var e=$('v'+k);if(e)e.textContent=({T:S.troops,F:S.food,M:S.morale,R:S.renown})[k]});
 set2('vT',S.troops);set2('vF',S.food);set2('vM',S.morale);set2('vR',S.renown);
 $('fT').style.width=Math.min(100,S.troops/40000*100)+'%';$('fF').style.width=Math.min(100,S.food/150*100)+'%';
 $('fM').style.width=S.morale+'%';$('fR').style.width=Math.min(100,(S.renown+50)/250*100)+'%';}
function set2(id,v){var e=$(id);if(e)e.textContent=v}
function typewriter(el,txt,cb){el.textContent='';var i=0;el._sk=false;function step(){if(el._sk){el.textContent=txt.replace(/\\n/g,'\n');cb();return}if(i>=txt.length){cb();return}el.textContent+=txt[i++];if(txt[i-1]==='\n'){setTimeout(step,260);return}setTimeout(step,38)}step();
 el.onclick=function(){el._sk=true;step()}}

/* ---------- 关键：进入/推进节点，一律服务端说了算 ---------- */
function enter(id,silent){
 var n=NODES[id];if(!n){toast('章节尚未载入');return}
 if(OFFLINE){
   var miss=(n.req||[]).filter(function(r){return !window.chainOK||!window.chainOK(r,MARKS)});
   if(miss.length){if(!silent)toast('🔒 未完成前置：'+miss.join('、'));return setMap()}
   post(id,function(){render(n)});return
 }
 post(id,function(){ // 本地先写再补传
  api('step',{c:gCurChapter,id:id}).then(function(r){
   if(r.st===403){toast('🔒 '+((r.j.missing||[]).join('、')||r.j.error||'未解锁'));setTimeout(setMap,1400);return post(id)}
   if(r.st!==200){toast(r.j.error||'服务器错误');return}
   if(r.j.marks){MARKS=r.j.marks;LS.setItem('pp_marks',JSON.stringify(MARKS))}
   LS.setItem('pp_max',r.j.maxChapter||1);buildMap();render(n)});
 });
}
function post(id,done){
 if(OFFLINE&&id){var m=(window.NODE_BY_ID||{})[id];var set=(m&&m.set)||'';var off=JSON.parse(LS.getItem('pp_offline_marks')||'{}');
  if(set&&!chainOK(set,off)&&(window.GATE&&GATE[set]||[]).every(function(x){return chainOK(x,off)})){off[set]=1;LS.setItem('pp_offline_marks',JSON.stringify(off));queue.push(set);flush()}}
 done&&done();
}
function flush(){if(!queue.length||OFFLINE&&TK==='offline'){LS.setItem('pp_mq',JSON.stringify(queue));return}
 api('marks',{marks:{},batch:queue}).then(function(r){if(r.st===200){if(r.j.marks)LS.setItem('pp_marks',JSON.stringify(r.j.marks));queue=[]}LS.setItem('pp_mq',JSON.stringify(queue))})}
setInterval(flush,4000);

function render(n){
 cur=n;$('narr').className='flash';void $('narr').offsetWidth;$('narr').className='';
 document.body.setAttribute('data-bg',n.bg==null?0:n.bg);
 var u=$('ui');u.innerHTML='';
 $('narr').innerHTML='';typewriter($('narr'),(n.sp?'【'+n.sp+'】\n':'')+n.t,function(){post(n.id)});
 var con=function(label,fn){var b=document.createElement('div');b.className='cont';b.textContent=label;b.onclick=function(){$('narr')._sk=true;$('narr').textContent=n.t.replace(/\\n/g,'\n');fn()};u.appendChild(b)};
 if(n.ty==='CHOICE'){
   (n.g||[]).forEach(function(g){
     var d=document.createElement('div');d.className='choice';var dd=g[1]||[0,0,0,0];
     d.innerHTML=g[0]+'<div class="tip">'+(dd.map(function(x,k){return x?'兵粮气望'[k]+(x>0?'+':'')+x:''}).filter(Boolean).join(' ')||'—')+'</div>';
     d.onclick=function(){
       S.troops=Math.max(0,S.troops+dd[0]);S.food=Math.max(0,S.food+dd[1]);S.morale=Math.max(0,Math.min(100,S.morale+dd[2]));S.renown=Math.max(-50,S.renown+dd[3]);hud();
       var r=g[2]||'';var g2=[];(g[4]||'').split(',').forEach(function(x){if(x)g2.push(x)});
       if(!OFFLINE){api('step',{c:gCurChapter,id:n.id,choice:g[0]}).then(function(res){if(res.st===403){toast('🔒 该选择尚未解锁');return}
         if(res.j.marks)MARKS=res.j.marks;afterChoice(r,g[3],g[4]))})}else{var off=JSON.parse(LS.getItem('pp_offline_marks')||'{}');g2.forEach(function(x){off[x]=1});LS.setItem('pp_offline_marks',JSON.stringify(off));g2.forEach(function(x){queue.push(x)});flush();afterChoice(r,g[3],g[4])}
     };u.appendChild(d)});
 }else if(n.ty==='BATTLE'){
   con('⚔ 进入'+(BDEF[n.bt[0]]?BDEF[n.bt[0]].name:'战斗'),function(){startB(n)});
 }else if(n.ty==='END'){
   var rank=(S.troops+S.renown*300+S.morale*50)>80000?(MARKS.martyr_done||MARKS.b4?'青史留名':'乱世枭雄'):(MARKS.martyr_done?'孤城残烛':'无名之辈');
   endScreen(rank);
 }else con('继续 ▶',function(){enter(n.go)});
}
function afterChoice(r,go,sets){
 var u=$('ui');u.innerHTML='';$('narr').textContent=r.replace(/\\n/g,'\n');
 var b=document.createElement('div');b.className='cont';b.textContent='继续 ▶';b.onclick=function(){
  if(sets){var set=sets.split(',')[0];if(set==='kill_envoy'){enter('c5_4');return}if(set==='spared'){enter('spared_1');return}if(set==='defected'){enter('c5_6');return}if(set==='martyr'){enter('martyr_1');return}}
  enter(typeof go==='string'&&/^[a-z]/.test(go)?go:go);};u.appendChild(b);buildMap();
}

/* ---------- 战斗 ---------- */
function startB(n){var d=BDEF[n.bt[0]];B={k:n.bt[0],d:d,left:d.enemy,r:0,pt:Math.min(S.troops,d.cap)};
 $('battle').style.display='flex';$('bName').textContent='⚔ '+d.name+' ⚔';sel={a:0,i:0,c:0};bMsg('分配兵马，点「出战」。弓克骑、骑克步、步克弓，守城有城墙加成。');updB();hud()}
function cap(){return Math.min(B.pt,S.troops)}
function adj(u,d){var t=sel.a+sel.i+sel.c;if(d>0&&t+10>cap()){toast('无兵可调');return}sel[u]=Math.max(0,sel[u]+d);updB()}
function updB(){vA.textContent=sel.a;vI.textContent=sel.i;vC.textContent=sel.c;$('bE').textContent=B.left;$('bP').textContent=B.pt;$('bW').textContent=Math.min(B.r+1,B.d.waves);$('bWt').textContent=B.d.waves;
 $('bEf').style.width=Math.max(1,B.left/B.d.enemy*100)+'%';$('bPf').style.width=Math.max(1,B.pt/cap()*100)+'%'}
function smart(){var n=Math.floor(cap()/50)*50;var w=B.d.def?[.5,.3,.2]:[.4,.35,.25];sel.a=Math.round(n*w[0]);sel.i=Math.round(n*w[1]);sel.c=n-sel.a-sel.i;updB()}
function bMsg(m){$('bMsg').textContent=m}
window.adj=adj;window.smart=smart;window.fight=function(){doF()};
function doF(){
 var tot=sel.a+sel.i+sel.c;if(!tot)return bMsg('先分兵');
 var eLeft=Math.round(B.d.enemy*Math.pow(1-(B.r+1)/B.d.waves,1.5));var dE=Math.max(1,B.d.enemy/B.d.waves*(B.r===B.d.waves-1?1.2:.8));
 var power=sel.a*1.15*(B.d.def?1:1)+sel.i*1.0+sel.c*1.3*(B.d.def?1:1);
 var bonus=B.d.def?1.7:1.0;var dE2=Math.round(Math.min(B.left,Math.max(dE,power*(.8+S.morale/120)*bonus/1.2)));
 var eLeftR=Math.round(B.d.enemy*(1-(B.r+1)/B.d.waves));
 var enemyPow=(B.r===0?B.d.enemy/B.d.waves:Math.max(200,B.left/B.d.waves))*0.9;
 var myPow=Math.max(1,power*bonus);var dU=Math.round(Math.min(tot*(B.d.def?.9:1.4),Math.max(tot*(B.r===0?.05:.1),enemyPow*(enemyPow/myPow)*.8+tot*.05)));
 B.left=Math.max(0,B.left-dE2);B.pt=Math.max(0,B.pt-dU);B.r++;sel={a:0,i:0,c:0};
 S.troops=B.pt;S.food=Math.max(0,S.food-Math.round(tot/50));hud();updB();
 var m='第'+B.r+'波：歼敌'+dE2+'，我损'+dU+'。敌剩'+B.left+'，我剩'+B.pt;
 if(B.left<=0){bMsg(m+' 敌军溃败！');return endB(true)}
 if(B.pt<=0){bMsg(m+' 全军覆没……');S.troops=Math.max(500,Math.round(B.d.cap*.2));var u=$('ui');u.style.display='block';u.innerHTML='';var b=document.createElement('div');b.className='cont';b.textContent='重打此战（读档）';b.onclick=function(){startB(cur)};u.appendChild(b);setTimeout(function(){$('bZone').style.display='block'},1500);return}
 if(B.r>=B.d.waves){var won=B.left<B.pt*1.2;bMsg(m+(won?' 你守住了！':' 敌退，代价惨重'));return endB(won)}bMsg(m)
}
function endB(won){
 var set=B.d.after;var u=$('ui');u.style.display='block';u.innerHTML='';
 if(won){S.morale=Math.min(100,S.morale+8);S.renown+=6;var off=JSON.parse(LS.getItem('pp_offline_marks')||'{}');off[set]=1;LS.setItem('pp_offline_marks',JSON.stringify(off));queue.push(set);flush()}
 else S.morale=Math.max(0,S.morale-12);hud();
 var b=document.createElement('div');b.className='cont';b.textContent=(won?'胜利！':'苦战')+' 继续 ▶';
 b.onclick=function(){$('bZone').style.display='none';if(!won&&B.r>=1&&B.pt===0){startB(cur);return}
  if(!OFFLINE)api('step',{c:gCurChapter,id:'battle:'+B.k,win:won?1:0}).then(function(r){if(r.j.marks)MARKS=r.j.marks;finishB(won)});else finishB(won)};u.appendChild(b);b.click&&0
}
function finishB(won){ // 回到战斗节点之后
 var n=cur;var to=n.bt[1];$('bZone').style.display='none';enter(to,true);
}
/* ---------- 章节地图 ---------- */
var CHS=[];
function buildMap(){
 var mx=+(LS.getItem('pp_max')||1);var list=$('map');if(!list)return;list.innerHTML='';
 CHS.forEach(function(c){var ok=c.c<=mx;var d=document.createElement('div');d.className='choice'+(ok?'':' lock');d.innerHTML=(ok?'第'+c.c+'章 · '+(c.title||'')+' ▶':'🔒 第'+c.c+'章 · '+(c.title||''));
  d.onclick=function(){if(!ok)return toast('该章未解锁');gCurChapter=c.c;enter(CH_ENTRY.local||('c'+c.c+'_1'),true);var e=CH_ENTRY[c.c]||('c'+c.c+'_1');enter(e)};list.appendChild(d)});
 var st=$('stat');if(st)st.textContent='UID '+(S.uid||'游客')+' · 已解锁标记 '+Object.keys(MARKS).length+' 个';
}
function setMap(){$('narr').textContent='选择章节';$('ui').innerHTML='';buildMap()}
function endScreen(rank){
 $('narr').textContent='';$('ui').innerHTML='';var d=document.createElement('div');d.className='choice';d.innerHTML='<b>'+rank+'</b><br>兵'+S.troops+' 粮'+S.food+' 气'+S.morale+' 望'+S.renown;d.onclick=function(){location.href='index.html#map'};$('ui').appendChild(d);
 if(!OFFLINE)api('score',{score:Math.round(S.troops+S.renown*300+S.morale*50),rank:rank,ending:MARKS.martyr_done?'martyr':'ongoing'})
}
/* ---------- 启动 ---------- */
window.PP={enter:enter,toast:toast,NODES:NODES};
var files=window.CHAPTER_FILES||[];var loaded=0;
function boot2(){loaded++;if(loaded<files.length)return;
 // 合并所有分块
 var all=window.STORY_CHUNKS||[];var byid={};all.forEach(function(c){(c.nodes||[]).forEach(function(n){byid[n.id]=n;NODES[n.id]=n})});
 window.NODE_BY_ID=byid;CHS=all.map(function(c){return{c:+c.c,title:c.title}});
 CH_ENTRY={};all.forEach(function(c){CH_ENTRY[c.c]=(c.nodes[0]||{}).id});
 if(OFFLINE){api=function(){return Promise.resolve({st:-1,j:{}})}}
 api('profile').then(function(r){if(r.j&&r.j.marks){MARKS=r.j.marks;LS.setItem('pp_marks',JSON.stringify(MARKS));LS.setItem('pp_max',r.j.maxChapter||1)}buildMap();
  if(location.hash==='#map')setMap();else{var first='c1_1';enter(first,true);enter(first)}});
}
if(!files.length)boot2();files.forEach(function(c){var s=document.createElement('script');s.src='story/ch'+c+'.js';s.onload=boot2;s.onerror=function(){toast('章节ch'+c+'载入失败');boot2()};document.head.appendChild(s)});
})();
