const fs=require('fs'),p='/data/workspace/potato-game/src/story/';
global.window={};let N=[];
for(const f of ['ch1_prologue.js','ch4_siege.js','ch5_defect.js','ch6_8.js']){eval(fs.readFileSync(p+f,'utf8'));N=N.concat(window.STORY_CHUNKS)}
let nodes={};N.forEach(c=>c.nodes.forEach(n=>{if(nodes[n.id])console.log('重复id',n.id);nodes[n.id]=n}));
let err=0;const ids=Object.keys(nodes);console.log('节点数',ids.length);
ids.forEach(i=>{const n=nodes[i];(n.c||[]).forEach(c=>{if(c.go&&!nodes[c.go]){console.log('坏go',i,c.go);err++}if(c.set){(n.c||[]).forEach(x=>{if(x.set)n.set=(n.set||'')+','+x.set})}});
 if(n.ty==='BATTLE'){if(!n.bt||!nodes[n.bt[1]]){console.log('坏bt',i,n.bt);err++}}
 if(n.go&&!nodes[n.go]){console.log('坏go',i,'->',n.go);err++}});
const all=()=>{let s={};ids.forEach(i=>(nodes[i].set||'').split(',').forEach(x=>x&&(s[x]=i)));return s};
const S0=all();ids.forEach(i=>(nodes[i].c||[]).forEach(c=>{if(c.set)S0[c.set]=i}));
ids.forEach(i=>{const n=nodes[i];(n.reqAll||[]).forEach(r=>{if(!S0[r]){console.log('不可得标记',r,'@',i);err++}})});
let seen={},st=[ids[0]];while(st.length){let k=st.pop();if(seen[k]||!nodes[k])continue;seen[k]=1;const n=nodes[k];(n.c||[]).forEach(c=>c.go&&st.push(c.go));n.go&&st.push(n.go);if(n.bt)st.push(n.bt[1])}
ids.filter(i=>!seen[i]).forEach(i=>console.log('孤立',i));
console.log(err===0?'✅ 引用完整':'❌'+err, N.map(c=>c.chapter).join(','), '标记:',Object.keys(S0).join(' '));
