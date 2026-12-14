"""지역 통계 계산과 신문 편집을 분리하고, 같은 자료로 만든 판은 재사용한다."""
import hashlib
import json
import re
from datetime import datetime
from zoneinfo import ZoneInfo

import briefing

FIELDS = ['analysis', 'title', 'intro', 'related']
SCHEMA = dict(briefing.SCHEMA, required=['items', *FIELDS],
              properties=dict(briefing.SCHEMA['properties'], **{k: {'type':'string'} for k in FIELDS}))
RULES = """
성동구 동네신문 편집자 겸 인구 분석관입니다. 위 기사 규칙에 따라 items를 작성하세요.
추가로 아래 통계에서 특히 눈에 띄는 연령 구성과 인구 변화를 쉬운 말로 해석하고
주민이 어떤 공공 서비스를 살펴보면 좋을지 analysis에 세 문장으로 쓰세요.
통계의 원인이나 미래, 개인 자격, 수요를 추정하지 마세요. 구 전체 판에서는 동과 비교하지 마세요.
related에는 분석과 연결되는 기사 한 건의 id를 넣고 적합한 기사가 없으면 빈 문자열로 두세요.
title은 주요 기사 내용을 담은 신문 표제 한 줄, intro는 기사들을 잇는 구체적인 도입 한 문장입니다.
analysis, title, intro에는 숫자나 날짜를 쓰지 마세요. 정확한 수치는 지면에 별도로 표시됩니다.
"""


def facts(pop, area):
    stats = pop['stats']
    row = stats[area]
    total, _, senior, delta = row['table']
    district = stats['성동구']['table']
    ages = row['ages']
    peak = ages.index(max(ages))
    return dict(area=area, start=pop['months'][0], end=pop['months'][-1],
                total=total, delta=delta, change=total-row['trend'][0],
                senior=senior, seniorPct=round(100*senior/total, 2),
                districtPct=round(100*district[2]/district[0], 2),
                largest=f'{peak*10}대' if peak<9 else '90세 이상', count=ages[peak])


def generate(boards, dong, pop, create=False):
    key, _, picks = briefing.prepare(boards, dong, [])
    f = facts(pop, boards[dong]['name'] if dong else '성동구')
    now = datetime.now(ZoneInfo('Asia/Seoul'))
    payload = {'오늘':now.date().isoformat(), '통계':f, '공지':picks}
    message = briefing.PROMPT + RULES + """
delta는 전월 대비 증감 인원, change는 start월 말 대비 end월 말 증감 인원,
seniorPct는 지역 만 65세 이상 비율, districtPct는 성동구 같은 비율,
largest와 count는 가장 인구가 많은 연령 구간과 그 인원입니다.
""" + json.dumps(payload,ensure_ascii=False)
    file = briefing.CACHE / ('edition-'+hashlib.sha256((key+message).encode()).hexdigest()+'.json')
    if file.exists():
        return json.loads(file.read_text(encoding='utf-8'))
    if not create:
        return dict(facts=f)
    if not briefing.LOCK.acquire(blocking=False):
        return dict(facts=f,busy=True)
    try:
        if not picks:
            message += '\n공지가 없으니 items는 빈 배열, 인구 통계만으로 작성하세요.'
        data = briefing.codex(message, SCHEMA)
        items = briefing.verified(data, picks) if picks else []
        # 검증에서 탈락한 기사에 의존하는 표제와 도입부는 사용하지 않는다.
        if len(items)!=len(data['items']):
            data.update(title='이달의 동네 소식',intro='')
        if data['related'] not in [i['id'] for i in items]:
            data['related']=''
        for field in ('analysis','title','intro'):
            if re.search(r'https?://|[0-9]',data[field].replace(f['area'],'')) or len(data[field])>500:
                raise ValueError('통계 해설 검증 실패')
        result = dict(facts=f,items=items,stamp=now.strftime('%Y.%m.%d %H:%M'),
                      **{k:data[k] for k in FIELDS})
        file.parent.mkdir(exist_ok=True)
        tmp=file.with_suffix('.tmp')
        tmp.write_text(json.dumps(result,ensure_ascii=False),encoding='utf-8')
        tmp.replace(file)
        return result
    finally:
        briefing.LOCK.release()
