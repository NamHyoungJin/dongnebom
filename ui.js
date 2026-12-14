// 개인 설정은 이 브라우저에만 저장한다.
const $ = id => document.getElementById(id);
const esc = v => String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths = {
 paper:'M3 4h14v16H5a2 2 0 0 1-2-2ZM17 8h4v10a2 2 0 0 1-4 0M7 9h6m-6 4h6m-6 4h3',
 home:'M3 10 12 3l9 7v11h-6v-7H9v7H3Z',
 pin:'M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',

 prefs:'M3 7h7m4 0h7M3 17h10m4 0h4M10 5h4v4h-4zM13 15h4v4h-4z',
 next:'m9 6 6 6-6 6',back:'M20 12H4m7-7-7 7 7 7',
 search:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0m-2 6 6 6',
 audio:'M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8M19 5q7 7 0 14',
 leaf:'M20 3C16 7 2 1 4 16c12 8 18-1 16-13ZM2 22 14 10',
 book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 heart:'M12 21 3 12C-2 4 7 0 12 7c5-7 14-3 9 5Z',
 bell:'M3 18h18l-2-4v-4a7 7 0 0 0-14 0v4ZM10 21h4',
 chat:'M3 4h18v14H9l-6 4ZM7 9h10M7 13h6',
 refresh:'M20 10a8 8 0 1 0-1 7M20 4v6h-6',
 down:'m6 9 6 6 6-6'
};
function icon(n){return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[n]+'"/></svg>'}
const key='dongnebom.sd.v1', topics=['생활·환경','교육·문화','복지·일자리','기타 소식'];
let state={dong:15,topics:[],big:false};
try{Object.assign(state,JSON.parse(localStorage.getItem(key)))}catch{}
function persist(){try{localStorage.setItem(key,JSON.stringify(state))}catch{toast('이 브라우저에서는 기록을 저장할 수 없어요.')}}
let timer;
function toast(text){$('toast').textContent=text;clearTimeout(timer);timer=setTimeout(()=>$('toast').textContent='',3200)}
const posts=boards.flatMap((b,i)=>b.items.map(n=>({...n,i,name:b.name})));
const byId=id=>posts.find(n=>n.id===id);

let voiceButton;
let page='home',current,filter=state.topics.length?'관심 분야':'전체',query='',draft,playing;
const server=location.protocol==='http:';
const source=n=>'<a href="'+esc(n.link)+'" target="_blank" rel="noopener noreferrer">'+esc(n.name)+' 원문 보기 ↗</a>';
const btn=(action,text,cls='outline')=>'<button class="'+cls+'" data-act="'+esc(action)+'">'+text+'</button>';
function relevant(){
 const period=monthWindow();
 return posts.filter(n=>inMonth(n,period)&&(!state.dong||!n.i||n.i===state.dong)).sort((a,b)=>
  Number(state.topics.includes(b.kind))-Number(state.topics.includes(a.kind))||
  b.day.localeCompare(a.day)||b.id.localeCompare(a.id));
}
function match(n){
 const normalize=t=>t.toLowerCase().replace(/\s/g,'');
 return (filter==='전체'||(filter==='관심 분야'&&state.topics.includes(n.kind))||filter===n.kind||(filter==='수정됨'&&n.previous))&&normalize(n.title+n.name+n.body).includes(normalize(query));
}
function row(n){
 const i=topics.indexOf(n.kind);
 return '<button class="line" data-act="open:'+n.id+'"><span class="tile c'+i+'">'+icon(['leaf','book','heart','bell'][i])+'</span><span><span class="meta"><b>'+n.kind+'</b> · '+n.name+(n.previous?' · 수정됨':'')+'</span><strong>'+esc(n.title)+'</strong><small>'+n.day.replaceAll('-','.')+' 게시</small></span>'+icon('next')+'</button>';
}
function card({kind,rows,selected}){
 const i=topics.indexOf(kind);
 const summaries=selected.map(({n,text})=>`<div class="story">
 <a class="summary-link" href="${esc(n.link)}" target="_blank" rel="noopener noreferrer" title="${esc(n.title)}"><span>${esc(text)}</span><small>${n.name} · ${n.day.slice(5).replace('-','.')} 게시 <b>원문 ↗</b></small></a>
 <button class="more" data-act="open:${n.id}" aria-label="${esc(n.title)} 상세 보기" title="상세 보기 · 공지에 질문하기">${icon('next')}</button></div>`).join('');
 return `<article class="digest"><div class="bar"><h2 class="flex"><span class="tile c${i}">${icon(['leaf','book','heart','bell'][i])}</span>${kind}</h2><small>공지 ${rows.length}건</small></div>
 <div class="highlights">${summaries}</div>
 <details><summary>관련 공지 ${rows.length}건 모두 보기</summary>${rows.map(row).join('')}</details></article>`;
}
function list(){
 const items=relevant().filter(match),groups=digest(items).sort((a,b)=>Number(state.topics.includes(b.kind))-Number(state.topics.includes(a.kind))||topics.indexOf(a.kind)-topics.indexOf(b.kind));
 $('count').textContent='공지 '+items.length+'건 기준';
 $('feed').innerHTML=groups.map(card).join('')||'<div class="box">이 기간에 조건과 맞는 소식을 찾지 못했어요.'+btn('clear','전체 분야 보기')+'</div>';
}
function issue(b){
 if(b.error==='일부 조회')return '<div class="note">'+b.name+' · 한 달 자료를 모두 받지 못해 일부 공지만 반영했어요.</div>';
 return '<div class="note">'+b.name+' · '+(b.error==='지역 불일치'?'다른 동으로 연결되어 동 소식을 보류했어요.':'조회 실패. '+(b.stamp?b.stamp+' 저장본을 보여드려요.':'저장된 공지가 없어요.'))+' '+(b.url?'<a target="_blank" rel="noopener" href="'+esc(b.url)+'">공식 게시판 ↗</a>':'')+'</div>';
}
// 상단 집계는 동과 기간을 기준으로 고정하고 아래 요약만 분야와 검색어로 좁힌다.
function distribution(items){
 let start=0;
 const slices=[],keys=[];
 topics.forEach((t,i)=>{
  const total=items.filter(n=>n.kind===t).length;
  const end=start+total/(items.length||1)*100;
  slices.push('var(--d'+i+') '+start+'% '+end+'%');
  start=end;
  keys.push(`<button data-act="filter:${t}" aria-pressed="${filter===t}"><i style="background:var(--d${i})"></i>${t}<b>${total}건</b></button>`);
 });
 return `<section class="panel"><h2>분야별 공지</h2><div class="dist">
 <button class="ring" data-act="filter:전체" aria-label="전체 ${items.length}건 보기" style="background:${items.length?'conic-gradient('+slices.join(',')+')':'var(--line)'}">
 <span><strong>${items.length}</strong>전체 공지</span></button>
 <div class="keys">${keys.join('')}</div></div></section>`;
}
// 결과가 있으면 저장본만 조회한다. 사용자가 직접 요청할 때만 Codex를 실행한다.
let briefSeq=0, activeBrief='',pendingBrief='';
function briefOption(){return '<label class="check sub"><input type="checkbox" id="auto-brief" '+(state.autoBrief?'checked':'')+'>하루 첫 방문 시 자동 생성 · 공개 공지 전송 및 Codex 사용량 차감 가능</label>'}
function briefingPanel(){
 const area=state.dong?boards[state.dong].name:'성동구 전체';
 return `<section class="ai-box" aria-label="AI 동네 브리핑">
 <div class="bar"><h2 class="flex"><span class="spark">✦</span> AI 동네 브리핑</h2><small>${area} · ${state.topics.map(esc).join(' / ')||'전체 분야'}</small></div>
 <div id="briefing" aria-live="polite">저장된 브리핑 확인 중…</div></section>`;
}
async function loadBrief(create=false){
 const box=$('briefing');if(!box)return;
 const seq=++briefSeq,choice=JSON.stringify([state.dong,state.topics]);
 const action=btn('generate','Codex로 브리핑 만들기','primary');
 const note='<small>공개 공지 후보를 Codex로 전송하며 로그인 계정의 사용량이 차감될 수 있어요.</small>';
 if(!server){box.textContent='브리핑은 동네봄 로컬 서버에서 이용할 수 있어요.';return}
 if(pendingBrief===choice&&!create)return box.textContent='Codex가 브리핑을 작성 중입니다…';
 if(create){
  pendingBrief=choice;
  box.innerHTML='<p class="writing">최근 한 달 공지를 바탕으로 Codex가 브리핑을 작성하고 있어요…</p>';
 }
 try{
  const res=await fetch('/briefing',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({dong:state.dong,topics:state.topics,create})});
  const data=await res.json();
  if(seq!==briefSeq)return;
  if(data.error)throw Error(data.error);
  if(data.busy){box.innerHTML='다른 브리핑을 작성 중이에요. 잠시 후 다시 시도하세요.'+action+briefOption();return}
  if(data.empty){box.textContent='이 기간과 관심 분야에 요약할 공지 본문이 없어요.';return}
  if(!data.items){
   if(!create&&state.autoBrief&&state.lastAttempt!==monthWindow().end&&!pendingBrief){
    state.lastAttempt=monthWindow().end;persist();return loadBrief(true);
   }
   box.innerHTML='<p>주민이 챙길 신청과 생활 변화를 세 가지까지 골라드려요.</p><div class="bar">'+note+action+'</div>'+briefOption();
   return;
  }
  const items=data.items.filter(x=>byId(x.id));
  if(!items.length)throw Error('공지를 새로 가져온 뒤 확인하세요.');
  activeBrief=items.map(x=>x.headline+'. '+x.summary).join(' ');
  box.innerHTML=`<div class="ai-grid">${items.map((x,i)=>{
   const n=byId(x.id);
   return `<article><small>0${i+1} · ${esc(n.kind)}</small><h3>${esc(x.headline)}</h3><p>${esc(x.summary)}</p>
   <details><summary>근거 문장</summary><blockquote>${esc(x.evidence)}</blockquote></details>
   <div class="bar">${source(n)}${btn('open:'+n.id,'상세 '+icon('next'),'manage')}</div></article>`;
  }).join('')}</div><div class="bar"><small>Codex · ${esc(data.stamp)} 생성 · 후보 ${data.candidates}건 중 ${items.length}건<br>일정과 신청 조건은 공식 원문을 확인하세요.</small>
  ${btn('brief-audio',icon('audio')+'브리핑 듣기','soft')}</div>${briefOption()}`;
 }catch(err){
  if(seq===briefSeq)box.innerHTML='<p>'+esc(err.message)+'</p>'+note+action+briefOption();
 }finally{
  if(create){
   pendingBrief='';
   if(seq!==briefSeq&&page==='home')loadBrief();
  }
 }
}

function home(){
 const dong=boards[state.dong],items=relevant(),valid=boards.filter((b,i)=>!i||!state.dong||i===state.dong);

 const times=valid.filter(b=>!b.error).map(b=>b.stamp).sort();
 const range=monthWindow();
 const choices=[...(state.topics.length?['관심 분야']:[]),'전체',...topics];if(items.some(n=>n.previous))choices.push('수정됨');
 const name=state.dong?dong.name:'성동구', localCount=items.filter(n=>n.i).length;
 return `<div class="bar board-title"><div><h1>${name} 생활 대시보드</h1>
 <p class="sub">최근 한 달 · ${range.start.replaceAll('-','.')} ~ ${range.end.replaceAll('-','.')} 게시</p></div>
 <div class="actions">${btn('prefs',icon('prefs')+'관심 설정')}${btn('listen',icon('audio')+'요약 듣기','primary')}</div></div>
 ${valid.filter(b=>b.error).map(issue).join('')}
 <div class="overview">
 <section class="land"><div class="sky">${$('scene').innerHTML}</div><h2>우리 동네 소식</h2>
 <strong>${items.length}<em>건</em></strong>
 <div class="sources"><span>${state.dong?name:'주민센터'} <b>${localCount}</b></span><span>성동구청 <b>${items.length-localCount}</b></span></div></section>
 ${distribution(items)}
 ${agePie()}

 </div>
 ${briefingPanel()}
 <section class="ai-box"><div class="bar"><h2>AI 지역 인구 분석관</h2>${btn('paper','AI 신문 보기 '+icon('next'))}</div><div id="edition" aria-live="polite"></div></section>
 ${population()}
 <div class="bar focus-head"><h2>분야별 핵심 요약 <small id="count" aria-live="polite"></small></h2>
 <label class="search">${icon('search')}<input id="q" type="search" value="${esc(query)}" aria-label="소식 검색" placeholder="요약할 소식 검색"></label></div>
 <div class="chips">${choices.map(t=>btn('filter:'+t,t,t===filter?'on':'')).join('')}</div>
 <div id="feed" class="digest-grid"></div>
 <section class="status"><div class="bar"><div><h3>공지 업데이트</h3><small>${times.at(-1)||'조회 대기'} · 일부 행정공고 제외</small></div>
 ${server?btn('sync',icon('refresh')+'새로 가져오기'):'<small>저장된 자료를 보고 있어요.</small>'}</div>
 <details><summary>수집 현황 · ${boards.filter(b=>!b.error).length}/18</summary>${boards.map(b=>'<p class="sub">'+b.name+' · '+(b.error||b.stamp)+'</p>').join('')}</details></section>`;
}
function prefs(){
 return `<h1>우리 동네 설정</h1><section class="box"><h2>어느 동에 사세요?</h2><label for="dong">서울특별시 성동구</label>
 <select id="dong" class="wide">${boards.map((b,i)=>'<option value="'+i+'" '+(draft.dong===i?'selected':'')+'>'+(i?b.name:'성동구 전체')+'</option>').join('')}</select>
 <div id="warning"></div><p class="sub">선택한 동과 구청 소식을 함께 보여드려요. 상세 주소는 필요 없어요.</p></section>
 <section class="box"><h2>내 관심 분야</h2><p class="sub">고른 분야만 먼저 보여드려요. 선택하지 않으면 모든 분야를 볼 수 있어요.</p>
 ${topics.map(t=>'<label class="check"><input type="checkbox" value="'+t+'" name="topic" '+(draft.topics.includes(t)?'checked':'')+'>'+t+'</label>').join('')}</section>
 ${btn('apply','저장하고 소식 보기','primary')}`;
}
// 원문에서 질문과 관련된 문장을 찾는다.
function lines(n){
 return n.body.replace(/([.다])(?=[가-힣]\.\s|[가-힣]{2,})/g,(m,idx,s)=>m==='.'&&s[idx-1]==='다'?m+'\n':m)
 .split(/\n|[□○▣※★]|(?=-\s*(?:신청|교육|접수|운영|문의|모집))|(?<=다\.)\s*/).map(s=>s.trim()).filter(s=>s.length>2);
}
function local(n,q){
 const arr=lines(n);
 if(!arr.length)return '본문이 제공되지 않았어요. 공식 원문을 확인하세요.';
 const rules=[[/준비|서류|지참/,/제출서류|준비물|지참|구비서류|신분증/],[/온라인|인터넷/,/온라인|홈페이지|인터넷/],[/어디|장소|위치/,/장소|주민센터|주소|방문|현장/],[/언제|일정|날짜|마감|오늘|기간/,/기간|모집일|접수일|일시|시간|마감/],[/대상|자격|누가/,/대상|자격|거주/],[/비용|요금|얼마/,/비용|무료|수강료|유료/],[/전화|연락|문의/,/문의|전화|02-/],[/방법|어떻게|신청/,/방법|신청|접수|방문/]];
 const rule=rules.find(([r])=>r.test(q));
 const words=q.split(/\s+/).filter(w=>w.length>1);
 const found=arr.filter(s=>rule?rule[1].test(s):words.some(w=>s.includes(w)));
 return found.length?'관련 원문\n'+found.slice(0,3).join('\n'):'관련 문장을 찾지 못했어요. 원문과 첨부 안내문을 확인하세요.';
}
function brief(n){
 const a=lines(n);if(!a.length)return '본문이 제공되지 않았어요. 원문에서 확인하세요.';
 const essential=a.filter(s=>/접수|신청|모집일|운영기간|배출|장소|문의|대상/.test(s));
 return [...new Set([a[0],...essential])].slice(0,4).map(x=>x.length>240?x.slice(0,240)+'…':x).join('\n');
}

function detail(n){
 return btn('home',icon('back')+'한 달 요약','back')+`
 <div class="meta"><b>${n.name}</b> · ${n.kind} · ${n.day} 게시</div><h1>${esc(n.title)}</h1>
 ${n.previous?'<details class="note"><summary>'+n.changed+' 수정 감지 · 이전 글 보기</summary><p class="letter">'+esc(n.previous.title+'\n'+n.previous.body)+'</p></details>':''}
 <section class="box"><div class="bar"><h2 id="heading">원문 핵심 문장</h2>${btn('listen',icon('audio')+'듣기','soft')}</div>
 <div class="letter" id="brief">${esc(brief(n))}</div>
 <div class="sub">게시일과 접수일은 달라요. 세부 조건과 첨부파일은 원문에서 확인하세요.</div>
 ${source(n)}</section>
 <div class="actions">${btn('ask',icon('chat')+'공지에 질문하기','primary')}</div>

 <details class="box"><summary>공지 본문 전체</summary><p class="letter">${esc(n.body||'원문을 확인해 주세요.')}</p></details>
`;
}
function ask(n){
 return btn('detail',icon('back')+'공지로 돌아가기','back')+`<h1>공지에 물어보세요</h1>
 <section class="box"><h3>${esc(n.title)}</h3>${source(n)}</section>
 <p class="sub">원문 검색 · 질문과 관련된 공지 문장을 찾아드려요.</p>
 <div class="chips">${['접수 일정은 언제인가요?','온라인 신청이 가능한가요?','준비물은 뭔가요?'].map(q=>btn('question:'+q,q)).join('')}</div>
 <form id="askform" class="flex"><input type="text" aria-label="질문" maxlength="300" placeholder="궁금한 내용을 입력하세요" required><button class="primary">질문</button></form>
 <div class="answer" id="answer" aria-live="polite">이 공지에 대해 질문해 주세요.</div>
`;
}

function draw(){
 document.documentElement.style.fontSize=state.big?'120%':'100%';
 $('size').classList.toggle('on',state.big);
 $('size').setAttribute('aria-pressed',state.big);
 $('place').innerHTML=icon('pin')+(state.dong?boards[state.dong].name:'성동구 전체')+icon('down');
 $('nav').innerHTML=[['home','대시보드'],['paper','AI 신문'],['prefs','동네 설정']].map(([id,label])=>btn(id,icon(id)+label,(page===id||id==='home'&&current&&['ask','detail'].includes(page))?'on':'')).join('');
 $('app').innerHTML=page==='paper'?paper():page==='home'?home():'<div class="narrow">'+({prefs,detail,ask}[page])(current)+'</div>';
 if(page==='home'){list();loadBrief()}
 if($('edition'))loadEdition();
 if(page==='prefs')warn();
}
function warn(){
 const b=boards[draft.dong];$('warning').innerHTML=b.error?issue(b):'';
}
function stop(){
 if(playing){window.speechSynthesis.cancel();playing=null;if(voiceButton)voiceButton.innerHTML=voiceButton.dataset.voice}
}
function navigate(p){
 stop();page=p;
 if(p==='prefs')draft={dong:state.dong,topics:[...state.topics]};
 draw();window.scrollTo(0,0);
}
function listen(el,override){
 if(!window.speechSynthesis)return toast('음성 읽기를 지원하는 브라우저에서 이용하세요.');
 if(playing){const same=voiceButton===el;stop();if(same)return}
 voiceButton=el;el.dataset.voice=el.innerHTML;
 const text=override||(page==='home'?digest(relevant().filter(match)).map(g=>g.kind+'. '+g.selected.map(c=>c.text).join(' ')).join(' '):$('brief').textContent);
 if(!text)return toast('읽어 드릴 공지가 없어요.');
 const speech=new SpeechSynthesisUtterance(text);
 speech.lang='ko-KR';speech.rate=.92;playing=speech;
 el.innerHTML=icon('audio')+'읽기 중지';
 speech.onend=speech.onerror=e=>{
  if(playing!==speech)return;
  playing=null;el.innerHTML=el.dataset.voice;
  if(e.type==='error')toast('기기의 한국어 음성 설정을 확인하세요.');
 };
 window.speechSynthesis.speak(speech);
}
function askQuestion(q){
 $('answer').textContent=local(current,q);
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.id==='size'){state.big=!state.big;persist();document.documentElement.style.fontSize=state.big?'120%':'100%';b.classList.toggle('on',state.big);b.setAttribute('aria-pressed',state.big);return}
 if(b.dataset.page)return navigate(b.dataset.page);
 if(!b.dataset.act)return;
 const [cmd,arg]=b.dataset.act.split(':');
 if(['home','paper','prefs','ask','detail'].includes(cmd))return navigate(cmd);
 if(cmd==='open'){current=byId(arg);navigate('detail')}
 if(cmd==='apply'){Object.assign(state,draft);persist();filter=state.topics.length?'관심 분야':'전체';query='';navigate('home')}
 if(cmd==='clear'||cmd==='filter'){filter=arg||'전체';if(!arg)query='';const chart=b.closest('.dist');stop();draw();if(chart)$('feed').scrollIntoView({block:'start'})}

 if(cmd==='age-details'){
  graphArea=state.dong?boards[state.dong].name:'성동구';
  $('graph-area').value=graphArea;
  $('graphs').innerHTML=graphs();
  $('population').open=true;
  $('graph-area').focus({preventScroll:true});
  $('population').scrollIntoView({block:'start'});
 }
 if(cmd==='listen')listen(b);
 if(cmd==='issue')loadEdition(true);
 if(cmd==='print')window.print();
 if(cmd==='generate')loadBrief(true);
 if(cmd==='brief-audio')listen(b,activeBrief);
 if(cmd==='question'){$('askform').querySelector('input').value=arg;askQuestion(arg)}
 if(cmd==='sync'){
  b.disabled=true;b.textContent='18개 게시판 확인 중…';
  try{const res=await fetch('/sync',{method:'POST'});if(!res.ok)throw Error();location.reload()}
  catch{toast('조회에 실패했어요. 기존 공지를 유지합니다.');b.disabled=false;b.textContent='다시 시도'}
 }
});
document.addEventListener('input',e=>{if(e.target.id==='q'){query=e.target.value;list()}});
document.addEventListener('change',e=>{
 const el=e.target;
 if(el.id==='auto-brief'){state.autoBrief=el.checked;state.lastAttempt=monthWindow().end;persist();toast(el.checked?'내일부터 첫 방문 시 브리핑을 만들어요.':'자동 생성을 해제했어요.')}
 if(el.id==='dong'){draft.dong=Number(el.value);warn()}
 if(el.name==='topic')draft.topics=Array.from(document.querySelectorAll('[name=topic]:checked'),t=>t.value);

});
document.addEventListener('submit',e=>{
 e.preventDefault();const f=e.target,text=f.querySelector('input').value.trim();if(!text)return;
 if(f.id==='askform')askQuestion(text);

});
draw();
