// 서울 현지 날짜 기준. 게시일만 비교하고 접수기간으로 간주하지 않는다.
function monthWindow(now=new Date()){
 const end=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(now);
 const [y,m,d]=end.split('-').map(Number);
 const last=new Date(Date.UTC(y,m-1,0)).getUTCDate();
 const start=new Date(Date.UTC(y,m-2,Math.min(last,d)+1)).toISOString().slice(0,10);
 return {start,end};
}
function inMonth(n,range){return range.start<=n.day&&n.day<=range.end}
function tidy(s){
 return s.normalize('NFKC').replace(/\s+/g,' ').replace(/\([월화수목금토일]\)/g,'')
  .replace(/\b(20\d\d|2[0-9])\.\s*(1[0-2]|0?[1-9])\.\s*(3[01]|[12]\d|0?[1-9])(?!\d)\.?/g,(_,y,m,d)=>(y.length===2?'20':'')+y+'년 '+Number(m)+'월 '+Number(d)+'일')
  .replace(/\b(1[0-2]|0?[1-9])\.\s*(3[01]|[12]\d|0?[1-9])\.(?!\d)/g,(_,m,d)=>Number(m)+'월 '+Number(d)+'일')
  .replace(/\s*~\s*/g,'~').trim();
}
// 자주 나오는 공지 형식에서 원문으로 확인 가능한 정보만 골라 한 문장으로 줄인다.
function highlight(n){
 const t=tidy(n.title), b=tidy(n.body);
 const pick=(weight,key,text)=>({weight,key,text,n});
 const span=b.match(/(?:특별수거|신청접수|접수|모집|조사|납\s*부|공\s*고|추진|참여)\s*기\s*간\s*[:：]?\s*((?:20\d\d년 )?\d+월 \d+일(?:\s*\d+(?::\d+|시))?~(?:20\d\d년 )?(?:\d+월 )?\d+일(?:\s*\d+(?::\d+|시))?)/)?.[1];
 const period=span?.replace(/~(20\d\d년 )/, (all,year)=>span.startsWith(year)?'~':all);
 const short=t.replace(/^\[.*?\]\s*/,'').replace(/\s*(시행|운영일정|안내|공고|알림|실시)+$/,'').trim();
 if(/김장쓰레기/.test(t)&&period&&b.includes('특별수거'))return pick(10,'김장','김장쓰레기 특별 수거 기간은 '+period+'입니다.');
 if(/종이팩/.test(t)&&b.includes('의무화')&&b.match(/20\d\d년 \d+월 \d+일/))return pick(9,'종이팩',b.match(/20\d\d년 \d+월 \d+일/)[0]+'부터 공동주택에서는 종이팩을 따로 배출해야 해요.');
 if(/자동차세/.test(t)&&period&&/납\s*부\s*기/.test(b))return pick(10,'자동차세','자동차세 납부 기간은 '+period+'입니다.');
 if(/프로그램별 접수일자/.test(b)&&/현장 접수/.test(b))return pick(12,'강좌'+n.i,n.name+' 자치회관 강좌는 프로그램별 모집일에 맞춰 현장에서 신청하세요.');
 if(/정보화교육/.test(t)&&period&&b.includes('접수기간'))return pick(11,'정보화','구민 정보화교육은 '+period+(b.includes('선착순')?' 선착순으로':'에')+' 접수해요.');
 if(/50플러스센터/.test(t)&&b.includes('전화 접수 불가능')&&b.includes('홈페이지')){
  const start=b.match(/신청일시:\s*(\d+월 \d+일\s*\d+시)/);
  if(start)return pick(10,'50플러스','성동50플러스센터 교육은 '+start[1]+'부터 홈페이지에서 신청하세요. 전화 접수는 받지 않아요.');
 }
 if(/근력향상/.test(t)&&period&&b.includes('60세 이상 구민')&&b.includes('센터 방문 접수'))return pick(10,'운동','60세 이상 구민 대상 근력 운동은 '+period+' 센터에서 방문 접수해요.');
 if(/효사랑/.test(t)&&b.includes('65세 이상')&&b.includes('만성질환자'))return pick(10,'건강','65세 이상 구민과 만성질환자 등은 집에서 건강 상담을 받을 수 있는 효사랑 주치의 사업을 확인하세요.');
 if(/풍수해/.test(t)&&b.includes('세입자')&&b.includes('보험료 지원'))return pick(9,'보험','성동구 주택 세입자 등은 풍수해 보험료 지원 조건과 예산 잔여 여부를 확인하세요.');
 if(/성수공고/.test(t)&&period&&b.includes('엠보팅'))return pick(9,'설문','옛 성수공고 부지 활용에 관한 의견은 '+period+' 서울시 엠보팅에서 받아요.');
 if(/강사 채용/.test(t)&&period&&b.includes('공고기간'))return pick(8,'강사'+n.i,n.name+' 강사 채용 공고 기간은 '+period+'입니다. 지원 마감은 첨부 공고문을 확인하세요.');
 if(/우산수리/.test(t)&&b.includes('순회'))return pick(7,'수리','칼갈이·우산 수리는 동별로 순회해요. 방문 전 우리 동 운영 날짜를 확인하세요.');
 if(/통장\s*(공개)?모집|통장.*모집/.test(t))return pick(3,'통장'+n.i,n.name+' 통장 모집 대상 구역과 제출 서류를 공고문에서 확인하세요.');
 if(period){
  const label=b.slice(0,b.indexOf(span)).match(/(신청접수|접수|공고|모집|참여|추진|조사)기간\s*[:：]?\s*$/)?.[1];
  if(label)return pick(6,short,short+' · '+label+' 기간은 '+period+'입니다.');
 }
 const detail=b.split(/[□○❍※■★]|(?<=다\.)\s*/).map(s=>s.trim()).find(s=>/^(?:지원대상|신청방법|접수방법|운영대상|신청대상|모집대상|접수처|운영장소|교육장소)\s*[:：]/.test(s)&&s.length<70);
 if(detail)return pick(5,short,short+' · '+detail);
 const sentence=b.split(/[□○❍※■★]|(?<=다\.)\s*/).map(s=>s.trim()).find(s=>s.length>15&&s.length<92&&/다\.$/.test(s)&&!/안녕하세요|참고하시기|공고하고자/.test(s));
 return pick(sentence?4:1,short,sentence||short+'의 자세한 내용은 원문을 확인하세요.');
}
// 동 공지 우선, 비슷한 주제는 한 번만. 전체 목록은 각 카드 안에서 펼칠 수 있다.
function digest(items){
 const groups=new Map();
 for(const n of items){
  if(!groups.has(n.kind))groups.set(n.kind,[]);
  groups.get(n.kind).push(n);
 }
 return [...groups].map(([kind,rows])=>{
  const choices=rows.map(highlight).sort((a,b)=>(b.weight+Number(!!b.n.i)*2)-(a.weight+Number(!!a.n.i)*2)||b.n.day.localeCompare(a.n.day));
  const selected=[],keys=new Set();
  for(const c of choices){
   if(keys.has(c.key)||keys.has(c.text))continue;
   keys.add(c.key);keys.add(c.text);selected.push(c);
   if(selected.length===3)break;
  }
  return {kind,rows,selected};
 });
}
