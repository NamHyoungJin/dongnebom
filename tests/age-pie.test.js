// 전체 행정동의 원그래프 비율과 인원수를 원자료와 대조한다.
const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const pop=JSON.parse(fs.readFileSync('population-data.json','utf8'));
const state={dong:0},boards=[{name:'성동구청'},...Object.keys(pop.stats).filter(n=>n!=='성동구').map(name=>({name}))];
const agePie=vm.runInNewContext(fs.readFileSync('population.js','utf8')+';agePie',{
 __POP_DATA__:pop,document:{addEventListener(){}},setInterval(){},state,boards
});
boards.forEach(({name},i)=>{
 state.dong=i;
 const area=i?name:'성동구',html=agePie();
 const {ages,table:[total]}=pop.stats[area];
 assert.ok(html.includes(area+' 연령별 인구'));
 const counts=[ages[0]+ages[1],ages[2]+ages[3],ages[4]+ages[5],ages.slice(6).reduce((a,b)=>a+b)];
 assert.equal(counts.reduce((a,b)=>a+b),total);
 assert.deepEqual([...html.matchAll(/<b>([\d.]+)%<\/b>/g)].map(m=>m[1]),counts.map(c=>(100*c/total).toFixed(1)));
 assert.ok(html.includes(' 100%)'));
});
console.log(boards.length+'개 지역 인구 원그래프 검증 완료');
