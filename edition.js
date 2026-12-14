// 정적 사본에서는 서버 없이도 기본 통계를 볼 수 있다.
const cover='data:image/jpeg;base64,__IMAGE__';
const editionArea=()=>state.dong?boards[state.dong].name:'성동구';
function paper(){
 return `<div class="bar press-tools"><span>최근 한 달 공지 · 전체 분야</span>${btn('print','인쇄 / PDF 저장')}</div>
 <article class="press"><div class="mast"><span>성동구 생활지</span><h1>동네봄 신문</h1><b>${esc(editionArea())}판</b></div>
 <img src="${cover}" alt="한강 다리와 강변을 걷는 이웃들"><small>성동구의 강변 풍경을 그린 AI 삽화</small>
 <div id="edition" aria-live="polite"></div>
 <small>동네봄 편집실 · AI가 작성한 내용은 성동구청과 동주민센터 원문에서 확인하세요. 성동구 공식 간행물이 아닙니다.</small></article>`;
}
function demographics(data){
 const area=editionArea(),{months,stats}=populationData,{table:t,ages,trend}=stats[area],d=stats['성동구'].table;
 const peak=ages.indexOf(Math.max(...ages));
 const f=data.facts||{total:t[0],delta:t[3],start:months[0],end:months.at(-1),change:t[0]-trend[0],
  senior:t[2],seniorPct:(100*t[2]/t[0]).toFixed(2),districtPct:(100*d[2]/d[0]).toFixed(2),
  largest:peak===9?'90세 이상':peak*10+'대',count:ages[peak]};
 const n=data.related&&byId(data.related);
 const line=trend.map((v,i)=>[i*300/(trend.length-1),53-46*(v-Math.min(...trend))/(Math.max(...trend)-Math.min(...trend)||1)].join(',')).join(' ');
 return `<div class="figs">
 <div>${esc(area)} · ${monthName(f.end)} 말<strong>${formatNum(f.total)}명</strong>전월 대비 ${signed(f.delta)}명</div>
 <div>가장 많은 연령대<strong>${esc(f.largest)}</strong>${formatNum(f.count)}명</div>
 <div>65세 이상 ${formatNum(f.senior)}명<strong>${f.seniorPct}%</strong>${state.dong?'성동구 전체 '+f.districtPct+'%':'성동구 전체 기준'}</div>
 <div>${f.start} → ${f.end}<svg viewBox="-3 0 306 60" role="img" aria-label="월별 인구 추이"><polyline points="${line}" stroke="currentColor" stroke-width="4" fill="none"/></svg>기간 중 ${signed(f.change)}명</div></div>
 <small>비중은 각 지역 주민등록인구 중 65세 이상 인구의 비율입니다. · 행정안전부 <a href="https://jumin.mois.go.kr/statMonth.do" target="_blank" rel="noopener">인구</a> / <a href="https://jumin.mois.go.kr/ageStatMonth.do" target="_blank" rel="noopener">연령 통계 ↗</a></small>
 ${data.analysis?`<p>${esc(data.analysis)}</p>`:''}
 ${n?`<div class="related">함께 볼 공지 · <a href="${esc(n.link)}" target="_blank" rel="noopener">${esc(n.title)} ↗</a></div>`:''}`;
}
function articles(data){
 const stories=data.items.map(i=>{
  const n=byId(i.id);
  return n?`<section><small>${esc(n.kind)} · 게시 ${esc(n.day)}</small><h3>${esc(i.headline)}</h3>
   <p>${esc(i.summary)}</p><details><summary>근거 문장</summary>${esc(i.evidence)}</details>${source(n)}</section>`:'';
 }).join('');
 return `<h2>${esc(data.title)}</h2>
 ${data.intro?'<p>'+esc(data.intro)+'</p>':''}<div class="stories">${stories||'확인 가능한 최근 공지가 없습니다.'}</div>`;
}
// 화면 전환 중에도 같은 동의 생성 요청을 공유한다.
const issuing=new Map();
async function loadEdition(create=false){
 const el=$('edition'),dong=state.dong,news=page==='paper';
 function render(data={},status=''){
  el.innerHTML=(news&&data.stamp?articles(data):'')+(news?'<h3>AI 지역 인구 분석관</h3>':'')+demographics(data)+
    (data.stamp?'<small>Codex 작성 · '+esc(data.stamp)+'</small>':status);
 }
 if(!server)return render({},'<p>AI 분석과 신문 발행은 로컬 서버에서 이용하세요.</p>');
 if(create||issuing.has(dong))render({},'<p class="writing">Codex가 통계를 분석하고 신문을 편집하고 있어요…</p>');
 const request=()=>fetch('/edition',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({dong,create})}).then(r=>r.json());
 if(create&&!issuing.has(dong))issuing.set(dong,request().finally(()=>issuing.delete(dong)));
 let data;
 try{data=await (issuing.get(dong)||request())}catch{data={error:'서버 연결을 확인해 주세요.'}}
 if(el!==$('edition')||dong!==state.dong)return;
 if(data.facts&&data.facts.end!==populationData.months.at(-1)||data.items?.some(i=>!byId(i.id))){
  return render({},'<p>자료가 변경됐습니다. 페이지를 새로 고쳐 주세요.</p>');
 }
 render(data,`<div class="issue">${btn('issue','AI 분석과 신문 만들기','primary')}<small>${esc(data.error||(data.busy?'다른 작업이 끝난 뒤 다시 시도하세요.':'공개 공지와 인구 집계를 Codex로 보내며 로그인 계정의 사용량이 차감될 수 있어요.'))}</small></div>`);
}
