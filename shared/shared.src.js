const NODES=[
{s:"",t:"【序章 · 少年土豆】\n公元1131年，土豆降生于世。自小便不爱耕读，独爱舞刀弄武。",ty:"STORY",bg:0},
{s:"",t:"十九岁，土豆乡试中举，年少有为。可他心中真正向往的，是沙场。",ty:"STORY",bg:0},
{s:"土豆",t:"“功名不过是纸，刀枪才是命。我要去当兵。”",ty:"STORY",bg:0},
{s:"",t:"二十三岁，土豆授豆城守备，麾下九百精锐。上任仅两月，噩耗传来——",ty:"STORY",bg:1},
{s:"探马",t:"“报！反贼黑大举兵五十万，黑衣军已逼近豆城！边民四散逃难！”",ty:"STORY",bg:2},
{s:"",t:"朝廷急派一万精兵，彪将军（彪哥）驰援，七月八日抵达。当夜如何备战？",ty:"CHOICE",bg:3,c:[{x:"连夜加固城防、囤积滚木礌石",d:[0, -5, 8, 5],r:"你令士卒昼夜搬运石块上墙，城墙巍然，士气大振。",go:6},{x:"按兵不动，静待彪将军",d:[0, 0, -3, 0],r:"你未做准备，军中隐隐不安。",go:6}]},
{s:"",t:"七月八日深夜。黑衣军偷袭豆城！——夜袭·豆城",ty:"BATTLE",bg:0,bt:["nightRaid", 7]},
{s:"",t:"因你早有防备，黑衣军未能入城。次日，秦鹏将军（鹏哥）率五万精兵到任。",ty:"STORY",bg:1},
{s:"",t:"豆城桃园。三人焚香结拜——大哥土豆，二哥彪哥，三弟秦鹏。随后兵力重整约十万：你主城内，彪哥守城墙，秦鹏督后方粮道。",ty:"CHOICE",bg:1,c:[{x:"“不求同年同月生，但愿同心守此城！”",d:[0, 0, 12, 10],r:"异姓兄弟，歃血为盟，全军动容。",go:9}]},
{s:"",t:"九月一日清晨，敌先锋来犯，彪哥及时布防，城头无恙。",ty:"STORY",bg:2},
{s:"探马",t:"“不好！敌人绕后，偷袭了秦鹏将军的后勤营！”",ty:"STORY",bg:2},
{s:"",t:"秦鹏臂中一箭，只身逃回，随军尽没，大批粮草落入敌手。你如何处置？",ty:"CHOICE",bg:2,c:[{x:"亲率骑兵出城接应",d:[-300, -20, 5, 8],r:"你杀出一条血路救回数十伤兵，折损了不少骑兵。",go:12},{x:"紧闭城门，保存实力",d:[0, -10, -5, -3],r:"你忍痛闭门，城中将士默然。",go:12}]},
{s:"",t:"次日，万余黑衣军呐喊冲城！箭如雨下，投石车轰鸣。——第一战·守城",ty:"BATTLE",bg:2,bt:["firstSiege", 13]},
{s:"",t:"激战一个时辰，敌死伤千人，我伤亡两百余。你心有余悸，下令遍寻石块堆满城头。",ty:"STORY",bg:1},
{s:"",t:"苦守一个半月。最惨一役，敌连攻三天两夜，我方死伤逾万，粮草仅余一月。",ty:"STORY",bg:2},
{s:"",t:"粮尽。彪哥率三十亲兵出城寻粮，被黑衣军重重包围。",ty:"CHOICE",bg:0,c:[{x:"冲入重围，救出彪哥",d:[0, 0, -3, 10],r:"⚠ 你赶到时，彪哥已力竭自刎。你带回他的大刀。",go:17},{x:"含泪下令：全军为彪哥复仇！",d:[0, 0, 8, 6],r:"三弟秦鹏已在粮道失守那夜战死；二哥又去。你誓为兄弟复仇。",go:17}]},
{s:"",t:"距三月之期只余一夜，守军三万，敌已备总攻。靠着商人送来的粮草，你撑到了今夜。——最后一夜",ty:"BATTLE",bg:2,bt:["lastNight", 17]},
{s:"",t:"两度血战，城墙尸横遍野，敌暂退。你清点人马——仅余不足万人。",ty:"STORY",bg:2},
{s:"传旨人",t:"“圣旨到——再守十日，援军必至！”\n（他压低声音）你看我跑这么远……不得表示表示？",ty:"CHOICE",bg:4,c:[{x:"拔刀，一刀斩了这狗官",d:[0, 0, 15, -20],r:"刀光一闪，人头落地。“你也别说了。”",go:19},{x:"忍怒打赏，敷衍过去",d:[0, -30, -10, -5],r:"你赔了粮饷，心中寒透，将士更寒。",go:19}]},
{s:"土豆",t:"“我们用命守了三个月，换来的却是这般！谁愿随我投黑大，另寻天下太平？”",ty:"CHOICE",bg:0,c:[{x:"“愿随将军！推翻这昏聩朝廷！”",d:[0, 0, 20, 10],r:"众人齐声呐喊。残部一万，改编为——豆义军。",go:21},{x:"“……我宁死不降。”",d:[0, 0, 0, 0],r:"你转身独守城头，提刀而立。",go:20}]},
{s:"",t:"【悲剧结局 · 孤城愚忠】\n土豆独守城头，力战而亡，豆城陷落。\n史书一笔：守将愚忠，城破人亡。",ty:"END",bg:0,bt:["lastStand", 21]},
{s:"",t:"黑大素与土豆有交情，接纳投降，改编“豆义军”：土豆队长，彪哥副帅，共一万人。",ty:"STORY",bg:3},
{s:"",t:"十日后朝廷援军过谷，豆义军两侧伏击，主帅被石头砸死，两千降卒编入。皇帝掀桌，急调三十万——大将“四眼钢牙笑”、谋士侯北九出征。",ty:"STORY",bg:2},
{s:"",t:"中路军进逼川城。闯王连斩石将军、赵将军！小黑悬赏二百两：“谁能斩了闯王？”",ty:"CHOICE",bg:2,c:[{x:"“我愿一试！”彪哥出阵",d:[0, 0, 5, 8],r:"片刻后，彪哥提回闯王首级！众人欢呼。",go:24},{x:"按兵不动，先探虚实",d:[0, -5, -2, 0],r:"闯王连斩两将，军心惶惶。",go:24}]},
{s:"",t:"彪哥提着一颗人头归来——正是闯王！他谢绝赏银，请命攻城。",ty:"STORY",bg:2},
{s:"",t:"川城城下。彪哥五千正面强攻，你五千绕袭后门，前后夹击！——攻坚·川城",ty:"BATTLE",bg:2,bt:["chuanCity", 26]},
{s:"",t:"川城守军杀了城主，献城投降！降兵编入豆义军，现有约两万人。",ty:"STORY",bg:3},
{s:"",t:"景行原地：笑将军二十五万对小黑二十万。次日敌自背后杀出，黑衣军两面受夹，小黑力战身亡。",ty:"STORY",bg:2},
{s:"",t:"豆义军必须接应溃退的中路军！——决战·景行",ty:"BATTLE",bg:2,bt:["jingxing", 29]},
{s:"",t:"惨胜撤出：中路精锐仅剩九万，豆义军余一万八千。黑大南撤，起义暂败。",ty:"STORY",bg:3},
{s:"",t:"退守南方，招兵买马。两年后，豆义军已有五万人。",ty:"CHOICE",bg:3,c:[{x:"严格练兵，积蓄力量",d:[0, 30, 10, 5],r:"两年磨一剑，豆义军焕然一新。",go:31}]},
{s:"",t:"黑大二次北伐！王建国闪电突袭中路；你率豆义军沿东路长驱直入，歼敌八万。皇帝再调五十万，共七十万压境。——终章·北伐",ty:"BATTLE",bg:4,bt:["finalWar", 32]},
{s:"",t:"【尾声 · 未完待续】\n南北分界线上，刀光仍烈。土豆的一生，才写到最惊心动魄处……\n——感谢游玩《土豆：豆城守卫战》——",ty:"END",bg:1},
];
const BCFG={nightRaid:{n:"夜袭·豆城",e:1200,w:4},firstSiege:{n:"第一战·守城",e:12000,w:6},lastNight:{n:"最后一夜",e:45000,w:7},
 chuanCity:{n:"攻坚·川城",e:15000,w:5},jingxing:{n:"决战·景行",e:60000,w:8},finalWar:{n:"终章·北伐",e:120000,w:10},lastStand:{n:"孤城·死战",e:20000,w:5}};
const UPG={arch:4500,inf:4000,cav:5500};
function ptFor(key,S){const m={"nightRaid":()=>S.troops,"firstSiege":()=>Math.min(S.troops,10000),"lastNight":()=>Math.min(S.troops,30000),
 "chuanCity":()=>20000,"jingxing":()=>Math.min(S.troops,18000),"finalWar":()=>Math.max(S.troops,40000),"lastStand":()=>S.troops};return m[key]();}
function ptFor(key,S){const m={"nightRaid":()=>S.troops,"firstSiege":()=>Math.min(S.troops,10000),"lastNight":()=>Math.min(S.troops,30000),
 "chuanCity":()=>20000,"jingxing":()=>Math.min(S.troops,18000),"finalWar":()=>Math.max(S.troops,40000),"lastStand":()=>S.troops};return m[key]();}
module.exports={NODES,BCFG,ptFor};

function simRound(key,S,A,I,C,rnd,roundsDone){ // roundsDone 从0开始
  const b=BCFG[key];const pt=Math.min(ptFor(key,S),A+I+C);const scale=Math.max(1,pt/10000);
  const aret=b.e*(1+0.03*(b.w))-roundsDone*0;const remain0=Math.max(0,b.e-b.e*(1-(0.6+0.4*(1-1/b.w)))*(roundsDone/Math.max(1,b.w-1)));
  const left=Math.max(0,Math.round(b.e*Math.pow(roundsDone/b.w,1.4)));
  const Power=Math.round((A*1.1+I*1.0+C*1.3)*(.75+S.morale/140));
  const dE=Math.round(Math.min(b.e-b.e*Math.pow((roundsDone+1)/b.w,1.4), b.e/b.w*2)*0+Power*(0.9+rnd()*0.35));
  const dU=Math.round(left/b.w/ (Power/Math.max(1,pt)) * 0.9 + roundsDone*scale*8);
  const def=(key==="nightRaid"||key==="firstSiege"||key==="lastNight"||key==="lastStand");
  return {dE:Math.max(1,Math.round(dE*(def?1.25:1))),dU:Math.max(0,Math.round(dU*(def?0.9:1.45)))};
}
// ---- 统一战斗模型（Java/JS 共用逻辑）----
function initB(key,S){const b=BCFG[key];return {key,left:b.e,pt:ptFor(key,S),r:0,w:b.w,def:/nightRaid|firstSiege|lastNight|lastStand/.test(key)};}
function forceVictory(pt){return Math.max(300,Math.round(pt*0.45));}
function stepB(B,alloc,rnd){ // alloc:{a,i,c} 本回合出战
  const b=BCFG[B.key];B.r++;const leftStart=B.left;
  const needLeft=Math.round(b.e*Math.pow(1-(B.r/B.w),1.6)); // 本回合后敌人应剩
  const mine=(alloc.a|0)*1.1+(alloc.i|0)*1.0+(alloc.c|0)*1.3;
  const defBonus=B.def?1.6:1.0;
  const expect=Math.round(mine*(0.7+0.01*60)*defBonus);
  // 期望每回合进度
  const perRound=b.e*Math.pow(1-0.999,0); const targetLeft=Math.max(0,b.e - b.e*Math.pow(0.5+ (B.r-1)/Math.max(1,b.w) *0.5,1.3));
  let dE=Math.round(b.e/b.w*0.6+expect/1.5);
  if(B.r>=b.w)dE=Math.round(B.left); // 最后一回合必须能打完（靠士气/防御）
  dE=Math.min(dE,B.left);
  const enemyPow=Math.pow(leftStart,0.85)*0.55;
  let dU=Math.round(enemyPow/(mine/B.w?Math.max(0.3,mine/(b.e/b.w/10+1)):1)*0.02+ (B.def?6:12)*Math.min(1,B.r/b.w)*Math.min(1,mine/5000+3));
  dU=clamp(dU,0,Math.round(mine*0.6));
  B.left-=dE;B.pt-=dU;
  return {dE,dU,left:B.left,pt:B.pt};
}
function clamp(x,a,b){return x<a?a:x>b?b:x}
module.exports={NODES,BCFG,ptFor,initB,stepB,UPG};
