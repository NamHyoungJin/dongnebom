// 실행용 앱과 별개로 Node에서 월말 경계와 공지 요약을 검증한다.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {monthWindow,highlight,inMonth,digest}=require('node:vm').runInNewContext(
 fs.readFileSync('digest.js','utf8')+';({monthWindow,highlight,inMonth,digest})');
const range=monthWindow(new Date('2026-12-13T15:00:00Z'));
assert.equal(range.start,'2026-11-15');
assert.equal(range.end,'2026-12-14');
assert.equal(monthWindow(new Date('2024-03-31')).start,'2024-03-01');
assert.equal(inMonth({day:'2026-11-14'},range),false);
assert.equal(inMonth({day:'2026-12-15'},range),false);
const n={day:range.end,kind:'생활·환경',title:'자동차세',body:'납 부 기 간: 2026. 12. 16. ~ 12. 31. 23:59'};
assert.match(highlight(n).text,/12월 31일 23:59/);
assert.equal(digest([n,n])[0].selected.length,1);
console.log('월간 요약 검증 완료');
