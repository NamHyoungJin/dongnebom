// 인구 수치는 월간 공식 CSV를 검증한 후 한꺼번에 교체한다.
let populationData=__POP_DATA__;
const popFields=['주민등록인구','세대 수','65세 이상 인구'];
const formatNum=n=>n.toLocaleString('ko-KR');
const monthName=m=>m.slice(0,4)+'년 '+Number(m.slice(5))+'월';
const pct=(num,base)=>(100*num/base).toFixed(1)+'%';
const signed=n=>(n>0?'+':'')+formatNum(n);
let popMetric=0, popOpen=false, graphArea='성동구';
function population(){
 const {months,stats}=populationData;
 const area=boards[state.dong].name,selected=stats[area]?.table,total=stats['성동구'].table;
 const info=selected?area+' <strong>'+formatNum(selected[0])+'명</strong> · 구 인구의 '+pct(selected[0],total[0]):'17개 행정동';
 return `<details class="population" id="population" ${popOpen?'open':''}>
 <summary><span class="pop-heading"><span>성동구 주민등록인구 <strong>${formatNum(total[0])}명</strong></span>
 <span>${info}</span><small>${monthName(months.at(-1))} 말 기준</small></span><span class="pop-toggle"><span class="closed">인구 그래프 · 동별 분포표</span><span class="opened">접기</span>${icon('down')}</span></summary>
 <div class="pop-body"><div class="bar"><h2>연령과 월별 변화</h2>
 <select id="graph-area" aria-label="그래프 지역">${Object.keys(stats).map(name=>'<option '+(name===graphArea?'selected':'')+'>'+name+'</option>').join('')}</select></div>
 <div id="graphs" aria-live="polite">${graphs()}</div>
 <div class="bar"><h2>17개 동 인구 분포</h2>
 <select id="metric" aria-label="동별 비교 항목">${popFields.map((field,i)=>'<option value="'+i+'" '+(popMetric===i?'selected':'')+'>'+field+'</option>').join('')}</select></div>
 <div id="pop-table" aria-live="polite">${populationTable()}</div>
 <small>전월 대비는 직전 달 말과 비교한 주민등록인구 증감입니다. 비중은 소수점 둘째 자리에서 반올림해 표시하므로 합계가 100%와 다를 수 있어요.</small>
 <small>출처 · 행정안전부 <a href="https://jumin.mois.go.kr/statMonth.do" target="_blank" rel="noopener">주민등록 인구 및 세대현황 ↗</a> · <a href="https://jumin.mois.go.kr/ageStatMonth.do" target="_blank" rel="noopener">연령별 인구현황 ↗</a> · ${monthName(months.at(-1))} 말 기준</small></div></details>`;
}

function graphs(){
 const {stats,months}=populationData, {ages,trend}=stats[graphArea];
 const total=trend.at(-1), delta=total-trend[0]
 const ageRows=ages.map((v,i)=>{
  const label=i===0?'0~9세':i===9?'90세 이상':(i*10)+'대';
  return `<div class="age-row"><span>${label}</span><div><i style="width:${pct(v,total)}"></i></div><span>${formatNum(v)}명</span><b>${pct(v,total)}</b></div>`;
 }).join('');
 const high=Math.max(...trend),low=Math.min(...trend),step=Math.max(1,Math.ceil((high-low)/4));
 const x=i=>4+i*32, y=v=>10+140*(high-v)/(step*4);
 const points=trend.map((v,i)=>x(i)+','+y(v)).join(' ');
 const ticks=[0,1,2,3,4].map(i=>high-i*step);
 return `<div class="plot-grid"><section><h3>${graphArea} 연령별 인구</h3>
 <p class="sub">비중 = 해당 연령대 인구 ÷ ${graphArea} 전체 인구 ${formatNum(total)}명 × 100</p>
 <div class="age-rows">${ageRows}</div></section>
 <section><h3>${graphArea} 월별 인구 추이</h3>
 <p class="sub">${months[0].replace('-','.')} ~ ${months.at(-1).replace('-','.')} · 매월 말 주민등록인구</p>
 <div class="trend-total"><b>${formatNum(total)}명</b> 첫 달 대비 ${signed(delta)}명</div>
 <div class="plot-line">
 <div class="tick-labels">${ticks.map(v=>'<span>'+formatNum(v)+'</span>').join('')}</div>
 <svg viewBox="0 0 360 160" preserveAspectRatio="none" role="img" aria-label="${graphArea} 12개월 인구 변화, 아래 월별 수치 참고">
 ${ticks.map(v=>`<path d="M0 ${y(v)}H360" stroke="#d6e4de"/>`).join('')}
 <polygon points="4,155 ${points} 356,155" fill="#10825e" opacity=".09"/>
 <polyline fill="none" stroke="#087358" stroke-width="3" points="${points}" vector-effect="non-scaling-stroke"/>
 ${trend.map((v,i)=>`<circle cx="${x(i)}" cy="${y(v)}" r="3.5" fill="white" stroke="#087358" stroke-width="2"><title>${months[i]} · ${formatNum(v)}명</title></circle>`).join('')}</svg>
 <div class="month-labels">${months.map((m,i)=>`<span style="left:${x(i)/3.6}%">${i%2===0||i===11?Number(m.slice(5))+'월':''}</span>`).join('')}</div></div>
 <details class="monthly-values"><summary>12개월 수치 보기</summary><table><thead><tr><th>기준월</th><th>인구</th><th>전월 대비</th></tr></thead><tbody>
 ${trend.map((v,i)=>`<tr><th>${months[i]}</th><td>${formatNum(v)}명</td><td>${i?signed(v-trend[i-1])+'명':'—'}</td></tr>`).reverse().join('')}</tbody></table></details>
 </section></div>`;
}
function populationTable(){
 const col=popMetric,unit=col===1?'세대':'명',field=popFields[col],stats=populationData.stats;
 const sorted=Object.entries(stats).filter(([n])=>n!=='성동구').map(([n,s])=>[n,s.table]).sort((a,b)=>b[1][col]-a[1][col]);
 const total=stats['성동구'].table,area=boards[state.dong].name;
 const [example,values]=sorted.find(([n])=>n===area)||sorted[0];
 const row=(name,v,sum=false)=>{
  const selected=name===area;
  return `<tr ${selected?'class="chosen" aria-current="true"':''}><th scope="row">${name}</th>
  <td class="pop-bars">${sum?'':'<div style="width:'+100*v[col]/sorted[0][1][col]+'%"></div>'}</td>
  <td>${formatNum(v[col])}${unit}</td><td>${pct(v[col],total[col])}</td>
  ${col===0?'<td>'+signed(v[3])+'명</td>':''}</tr>`;
 };
 return `<div class="pop-explain"><b>비중 = 해당 동 ${field} ÷ 성동구 전체 ${field} × 100</b>
 <div>${example} · ${formatNum(values[col])}${unit} ÷ ${formatNum(total[col])}${unit} × 100 ≈ ${pct(values[col],total[col])}</div>
 ${col===2?'<div>동 주민 중 65세 이상인 비율과는 다른 수치입니다.</div>':''}
 <small class="bar-note">막대 길이는 ${field} 1위인 ${sorted[0][0]}을 기준으로 비교합니다.</small></div>
 <table aria-label="성동구 동별 ${field} 내림차순"><thead><tr><th scope="col">행정동</th><th class="pop-bars"></th>
 <th scope="col" aria-sort="descending">${['인구','세대 수','65세 이상'][col]}</th><th scope="col">구 내 비중</th>${col===0?'<th scope="col">전월 대비</th>':''}</tr></thead>
 <tbody>${sorted.map(([name,v])=>row(name,v)).join('')}</tbody><tfoot>${row('성동구',total,true)}</tfoot></table>`;
}
document.addEventListener('change',e=>{
 if(e.target.id==='metric'){
  popMetric=Number(e.target.value);
  $('pop-table').innerHTML=populationTable();
 }
 if(e.target.id==='graph-area'){
  graphArea=e.target.value;
  $('graphs').innerHTML=graphs();
 }
});
document.addEventListener('toggle',e=>{
 if(e.target.id==='population')popOpen=e.target.open;
},true);
// 열린 탭도 새 통계가 있으면 공지 검색을 방해하지 않고 통계만 교체한다.
async function updatePopulation(){
 if(location.protocol!=='http:'||document.hidden)return;
 try{
  const next=await (await fetch('/population')).json();
  if(next.months.at(-1)>populationData.months.at(-1)){
   populationData=next;
   if($('age-card'))$('age-card').outerHTML=agePie();
   if($('edition'))loadEdition();
   if($('population'))$('population').outerHTML=population();
  }
 }catch{/* 연결이 끊겨도 마지막으로 검증한 통계를 유지한다. */}
}
setInterval(updatePopulation,3600000);
document.addEventListener('visibilitychange',updatePopulation);

// 원자료의 10세 단위 구간을 합친다. 원의 면적은 반올림 전 비율로 나눈다.
function agePie(){
 const area=state.dong?boards[state.dong].name:'성동구';
 const {months,stats}=populationData,{ages,table:[total]}=stats[area];
 const labels=['0~19세','20~39세','40~59세','60세 이상'];
 const colors=['#e8ac40','#4491c8','#087358','#9b79b6'];
 let end=0;
 const stops=[];
 const legend=labels.map((label,i)=>{
  const count=ages.slice(i*2,i===3?ages.length:i*2+2).reduce((a,b)=>a+b,0);
  const start=end;
  end+=count;
  stops.push(colors[i]+' '+(100*start/total)+'% '+(100*end/total)+'%');
  return `<li title="${formatNum(count)}명"><i style="background:${colors[i]}"></i>${label}<b>${pct(count,total)}</b></li>`;
 }).join('');
 return `<section class="panel age-card" id="age-card">
 <div class="bar"><h2>${area} 연령별 인구</h2><small>${months.at(-1).replace('-','.')} 말</small></div>
 <div class="age-body"><button class="age-pie" data-act="age-details" style="background:conic-gradient(${stops.join(',')})" aria-label="${area} 연령별 인구와 월별 추이 자세히 보기" title="연령별 인구 자세히 보기"></button>
 <ul>${legend}</ul></div><small>전체 주민등록인구 ${formatNum(total)}명 기준</small></section>`;
}
