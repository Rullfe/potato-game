/* 背景：渐变 + 月/城垛 + 火星粒子，随 body[data-bg] 0夜1城2战3营4宫 切换 */
(function(){var cv=document.createElement('canvas');cv.id='bg';document.body.insertBefore(cv,document.body.firstChild);var x=cv.getContext('2d');var W,H;function r(){W=cv.width=innerWidth;H=cv.height=innerHeight}r();addEventListener('resize',r);
var T=[[[13,10,5],[42,28,8]],[[58,36,16],[107,69,28]],[[43,13,8],[122,28,16]],[[28,36,16],[63,74,28]],[[42,16,48],[92,32,80]]];var t=0;
function loop(){t+=.016;var b=document.body.getAttribute('data-bg')|0,p=T[b]||T[0];var g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'rgb('+p[0]+')');g.addColorStop(1,'rgb('+p[1]+')');x.fillStyle=g;x.fillRect(0,0,W,H);
 if(b===0){x.globalAlpha=.16;x.fillStyle='#fff';x.beginPath();x.arc(W*.78,110,44,0,7);x.fill()}
 if(b===1||b===2){x.fillStyle='rgba(0,0,0,.4)';var y=H*.52;for(var i=0;i<=11;i++){var xx=i*W/11;x.fillRect(xx,y,W/18,H-y)}}
 for(var i=0;i<22;i++){var px=(i*61+Math.sin(t*1.3+i)*50+W)%W,py=H-((t*(20+i%4*18)+i*37)%H);x.globalAlpha=.55;x.fillStyle=b===2?'#ff7a22':'#ffdd88';x.beginPath();x.arc(px,py,1.5+i%3,0,7);x.fill()}
 x.globalAlpha=1;requestAnimationFrame(loop)}loop()})();
