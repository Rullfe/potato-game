/* 剧情解锁链 —— 服务端与前端唯一事实源（单一来源：tools/story.json 的 set/req） */
const GATE={
  c1_10x:[],            // 第一章“十万守军”达成
  first_win:['c1_10x'], // 夜袭守住
  b1_win:['first_win'], // 第一战守城胜利
  b1:['b1_win'],        // 石块堆满城头
  biao_died:['b1'],     // 苦守一个半月（秦鹏/彪哥牺牲线）
  b2:['biao_died'],     // 最后一夜守住
  kill_envoy:['b2'], spared:['b2'],
  defected:['kill_envoy'], martyr:['spared'], martyr_done:['martyr'],
  douyi:['defected'],   // 豆义军成立
  duel:['douyi'],       // 彪哥斩闯王
  b3:['douyi'],         // 川城攻下
  b5:['b3'],            // 凌川伏击
  b4:['b5'],            // 景行突围
  retreat:['b4'], start2:['retreat'], b6b:['start2'], ongoing:['b6b'] // 二次北伐（连载中）
};
const CH_ENTRY={1:'c1_1',3:'c3_1',4:'c4_1',5:'c5_1',6:'c6_1',7:'c7_1',8:'c8_1'};
const CH_REQ={1:[],3:['c1_10x'],4:['first_win'],5:['b2'],6:['douyi'],7:['duel'],8:['retreat']};
const CH_TITLE={1:'少年从军',3:'血战豆城',4:'三月之期',5:'斩旨投黑',6:'豆义军·川城',7:'景行血战',8:'二次北伐'};
import {GATE_GEN} from './gate_gen.js';for(const k in GATE_GEN)if(!GATE[k])GATE[k]=GATE_GEN[k];
const has=(m,r)=>!!m[r];
const chainOK=(r,m)=>Array.isArray(r)&&r.every(x=>Array.isArray(x)?x.some(y=>has(m,y)):has(m,x));
const chapOK=(c,m)=>(CH_REQ[c]||[]).every(r=>chainOK(r,m));
function maxChapter(m){let k=1;for(const c of [1,3,4,5,6,7,8])if(chapOK(c,m))k=c;return k}
const mergeMarks=(a,b)=>{const o={...a};for(const k in b)if(b[k])o[k]=1;return o};
if(typeof module!=='undefined'&&module.exports)module.exports={GATE,CH_ENTRY,CH_REQ,CH_TITLE,chainOK,chapOK,maxChapter,mergeMarks};
export {GATE,CH_ENTRY,CH_REQ,CH_TITLE,chainOK,chapOK,maxChapter,mergeMarks};
