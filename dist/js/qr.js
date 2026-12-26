/* 本地 QR 编码（byte mode / ECC-L / v1-8 / 自动掩码），MIT 算法精简版
   目的：otpauth 二维码完全离线生成，不依赖任何第三方图床或 API */
(function(root){
'use strict';
var EXP=new Uint8Array(512),LOG=new Uint8Array(256);
(function(){var x=1;for(var i=0;i<255;i++){EXP[i]=x;LOG[x]=i;x<<=1;if(x&0x100)x^=0x11d}for(var i=255;i<512;i++)EXP[i]=EXP[i-255]})();
function gexp(n){return EXP[n%255]}
function glog(n){return LOG[n]}
function pmul(a,b){var r=new Uint8Array(a.length+b.length-1);for(var i=0;i<a.length;i++){if(!a[i])continue;var ai=glog(a[i]);for(var j=0;j<b.length;j++)r[i+j]^=gexp(ai+glog(b[j]))}return r}
function rsPoly(n){var p=new Uint8Array([1]);for(var i=0;i<n;i++)p=pmul(p,new Uint8Array([1,gexp(i)]));return p}
function rsEnc(data,ec){var g=rsPoly(ec),r=new Uint8Array(data.length+ec);r.set(data);for(var i=0;i<data.length;i++){if(!r[i])continue;var f=glog(r[i]);for(var j=0;j<g.length;j++)r[i+j]^=gexp(glog(g[j])+f)}return r.slice(data.length)}
function bchDigit(d){var n=0;while(d){n++;d>>>=1}return n}
function bchType(data){var G=0x537,d=data<<10;while(bchDigit(d)-bchDigit(G)>=0)d^=G<<(bchDigit(d)-bchDigit(G));return ((data<<10)|d)^0x5412}
function bchVer(v){var G=0x1f25,d=v<<12;while(bchDigit(d)-bchDigit(G)>=0)d^=G<<(bchDigit(d)-bchDigit(G));return (v<<12)|d}
// [总码字, 数据码字] × 块数；ECC-L
var RS=[[26,19,1],[44,34,1],[70,55,1],[100,80,1],[134,108,1],[86,68,2],[98,78,2],[121,97,2]];
var PAT=[[],[6,18],[6,22],[6,26],[6,30],[6,34],[6,22,38],[6,24,42]];
function utf8(s){var a=[];for(var i=0;i<s.length;i++){var c=s.charCodeAt(i);if(c<0x80)a.push(c);else if(c<0x800){a.push(0xc0|c>>6,0x80|c&63)}else if(c<0xd800||c>0xdfff){a.push(0xe0|c>>12,0x80|(c>>6)&63,0x80|c&63)}else{c=0x10000+((c&0x3ff)<<10)+(s.charCodeAt(++i)&0x3ff);a.push(0xf0|c>>18,0x80|(c>>12)&63,0x80|(c>>6)&63,0x80|c&63)}}return a}
function bits(bytes,dc){var b=[],put=function(n,l){for(var i=0;i<l;i++)b.push((n>>>(l-i-1))&1)};
 put(4,4);put(bytes.length,8);for(var i=0;i<bytes.length;i++)put(bytes[i],8);
 var cap=dc*8;for(var i=0;i<4&&b.length<cap;i++)b.push(0);while(b.length%8)b.push(0);
 var out=[];for(var i=0;i<b.length;i+=8){var v=0;for(var j=0;j<8;j++)v=v*2+b[i+j];out.push(v)}
 var pad=[0xec,0x11],k=0;while(out.length<dc){out.push(pad[k++%2])}return out}
function encode(text){
 var bytes=utf8(text),ver=0,dc=0,blocks=0;
 for(var v=1;v<=8;v++){var r=RS[v-1],d=r[1]*r[2];if(d*8-12>=bytes.length*8){ver=v;dc=d;blocks=r[2];break}}
 if(!ver)throw new Error('内容过长');
 var data=bits(bytes,dc),ec=(RS[ver-1][0]-RS[ver-1][1]),bl=[],off=0;
 for(var i=0;i<blocks;i++){var part=data.slice(off,off+RS[ver-1][1]);off+=RS[ver-1][1];bl.push({d:part,e:rsEnc(part,ec)})}
 var all=[];for(var i=0;i<RS[ver-1][1];i++)for(var b=0;b<blocks;b++)all.push(bl[b].d[i]);
 for(var i=0;i<ec;i++)for(var b=0;b<blocks;b++)all.push(bl[b].e[i]);
 return {ver:ver,data:all};
}
function blank(s){var m=[];for(var i=0;i<s;i++){m.push(new Array(s).fill(null))}return m}
function finder(m,r,c){for(var i=-1;i<=7;i++)for(var j=-1;j<=7;j++){var rr=r+i,cc=c+j;if(rr<0||rr>=m.length||cc<0||cc>=m.length)continue;m[rr][cc]=(i>=0&&i<=6&&j>=0&&j<=6&&(i===0||i===6||j===0||j===6||(i>=2&&i<=4&&j>=2&&j<=4)))}}
function align(m,r,c){for(var i=-2;i<=2;i++)for(var j=-2;j<=2;j++)m[r+i][c+j]=(i===-2||i===2||j===-2||j===2||(i===0&&j===0))}
function setup(m,ver){var s=m.length;finder(m,0,0);finder(m,s-7,0);finder(m,0,s-7);
 for(var i=8;i<s-8;i++){if(m[6][i]===null)m[6][i]=(i%2===0);if(m[i][6]===null)m[i][6]=(i%2===0)}
 var P=PAT[ver-1];for(var a=0;a<P.length;a++)for(var b=0;b<P.length;b++){if((a===0&&b===0)||(a===0&&b===P.length-1)||(a===P.length-1&&b===0))continue;align(m,P[a],P[b])}
 // 预留格式区（值稍后写）
 for(var i=0;i<9;i++){if(m[8][i]===null)m[8][i]=false;if(m[i][8]===null)m[i][8]=false}
 for(var i=0;i<8;i++){if(m[8][s-1-i]===null)m[8][s-1-i]=false;if(m[s-1-i][8]===null)m[s-1-i][8]=false}
 if(ver>=7){for(var i=0;i<18;i++){}for(var r=0;r<6;r++)for(var c=0;c<3;c++){if(m[r][s-11+c]===null)m[r][s-11+c]=false;if(m[s-11+c][r]===null)m[s-11+c][r]=false}}
 m[s-8][8]=true;}
function maskFn(p,i,j){switch(p){case 0:return(i+j)%2===0;case 1:return i%2===0;case 2:return j%3===0;case 3:return(i+j)%3===0;case 4:return(Math.floor(i/2)+Math.floor(j/3))%2===0;case 5:return(i*j)%2+(i*j)%3===0;case 6:return((i*j)%2+(i*j)%3)%2===0;default:return((i*j)%3+(i+j)%2)%2===0}}
function mapData(m,data,p){var s=m.length,inc=-1,row=s-1,bi=7,byteIndex=0;
 for(var col=s-1;col>0;col-=2){if(col===6)col--;while(true){for(var c=0;c<2;c++){if(m[row][col-c]===null){var dark=byteIndex<data.length?(((data[byteIndex]>>>bi)&1)===1):false;if(maskFn(p,row,col-c))dark=!dark;m[row][col-c]=dark;bi--;if(bi===-1){byteIndex++;bi=7}}}row+=inc;if(row<0||row>=s){row-=inc;inc=-inc;break}}}}
function typeInfo(m,test,p){var b=bchType((1<<3)|p);for(var i=0;i<15;i++){var v=!test&&((b>>i)&1)===1;if(i<6)m[i][8]=v;else if(i<8)m[i+1][8]=v;else m[m.length-15+i][8]=v;
 if(i<8)m[8][m.length-i-1]=v;else if(i<9)m[8][15-i-1+1]=v;else m[8][15-i-1]=v;}m[m.length-8][8]=!test;}
function verInfo(m,ver){var b=bchVer(ver),s=m.length;for(var i=0;i<18;i++){var v=((b>>i)&1)===1;m[Math.floor(i/3)][i%3+s-8-3]=v;m[i%3+s-8-3][Math.floor(i/3)]=v}}
function penalty(m){var s=m.length,n=0;
 for(var r=0;r<s;r++)for(var c=0;c<s;c++){var v=m[r][c],run=1;
  // 简化：横纵连续同色 + 2x2
  if(c+1<s&&m[r][c+1]===v){var k=c;while(k<s&&m[r][k]===v)k++;run=k-c;if(run>=5)n+=3+(run-5)}else n+=0;
  if(r===0&&c+1<s){var k=c,l=0;while(k<s&&m[0][k]===v){l++;k++}if(l>=5)n+=3+(l-5)}
  if(c===0&&r+1<s){var k=r,l=0;while(k<s&&m[k][0]===v){l++;k++}if(l>=5)n+=3+(l-5)}
  if(r+1<s&&c+1<s&&v===m[r+1][c]&&v===m[r][c+1]&&v===m[r+1][c+1])n+=3;
 }
 // 黑白比例
 var dark=0;for(var r=0;r<s;r++)for(var c=0;c<s;c++)if(m[r][c])dark++;
 n+=Math.floor(Math.abs(dark*100/(s*s)-50)/5)*10;return n}
function matrix(text){var e=encode(text),s=4*e.ver+17,best=null,bp=0;
 for(var p=0;p<8;p++){var m=blank(s);setup(m,e.ver);typeInfo(m,true,p);mapData(m,e.data,p);typeInfo(m,false,p);if(e.ver>=7)verInfo(m,e.ver);
  var sc=penalty(m);if(best===null||sc<bp){best=m;bp=sc}}
 return best;}
function svg(text,scale){var m=matrix(text),s=m.length,q=4,S=(s+q*2)*(scale||4),o=['<svg xmlns="http://www.w3.org/2000/svg" width="'+S+'" height="'+S+'" viewBox="0 0 '+(s+q*2)+' '+(s+q*2)+'" shape-rendering="crispEdges">','<rect width="100%" height="100%" fill="#fff"/>'];
 var d='';for(var r=0;r<s;r++)for(var c=0;c<s;c++)if(m[r][c])d+='M'+(c+q)+' '+(r+q)+'h1v1h-1z';o.push('<path d="'+d+'" fill="#000"/>');o.push('</svg>');return o.join('')}
var API={matrix:matrix,svg:svg};
if(typeof module!=='undefined'&&module.exports)module.exports=API;
root.QR=API;
})(typeof window!=='undefined'?window:globalThis);
