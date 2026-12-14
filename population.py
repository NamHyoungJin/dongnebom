"""행정안전부 주민등록 인구통계에서 성동구 행정동별 월간 공개 CSV를 받는다."""
import csv
import io
import json
import re
from datetime import datetime
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent
CACHE = ROOT / 'population-cache.json'
SEED = ROOT / 'population-data.json'
SEOUL = ZoneInfo('Asia/Seoul')


def shift(month, offset):
    year, number = map(int, month.split('-'))
    y, m = divmod(year * 12 + number - 1 + offset, 12)
    return f'{y:04}-{m+1:02}'


def download(end, age):
    start = end if age else shift(end, -11)
    fields = dict(sltOrgType=2, sltOrgLvl1='1100000000', sltOrgLvl2='1120000000',
                  gender='gender', sltUndefType='', category='month',
                  searchYearStart=start[:4], searchMonthStart=start[-2:],
                  searchYearEnd=end[:4], searchMonthEnd=end[-2:],
                  sltOrderType=1, sltOrderValue='ASC')
    if age:
        fields.update(sum='sum', sltArgTypes=5, sltArgTypeA=0, sltArgTypeB=100)
    else:
        fields.update(generation='generation', genderPer='genderPer')
    name = 'downloadCsvAge' if age else 'downloadCsv'
    url = f'https://jumin.mois.go.kr/{name}.do?searchYearMonth=month&xlsStats=1'
    with urlopen(url, data=urlencode(fields).encode(), timeout=18) as response:
        return response.read().decode('cp949')


def read_rows(text):
    rows = {}
    for row in csv.DictReader(io.StringIO(text)):
        name = re.fullmatch(r'서울특별시 성동구\s*(.*?)\s*\(1120\d{6}\)',row['행정구역'])
        if not name:
            raise ValueError('다른 지역의 자료')
        area = name[1].replace('.', '·') or '성동구'
        if area in rows:
            raise ValueError('동 이름 중복')
        rows[area] = row
    return rows


def parse(month, totals, ages, names):
    months = [shift(month, n) for n in range(-11, 1)]
    prefix = [m.replace('-', '년')+'월_' for m in months]
    base, dist = read_rows(totals), read_rows(ages)
    if set(base) != set(names) | {'성동구'} or set(dist) != set(base):
        raise ValueError('행정동 누락')
    def num(v):
        if not v.replace(',', '').isdigit():
            raise ValueError('숫자 누락')
        return int(v.replace(',', ''))
    stats = {}
    for area, row in base.items():
        trend = [num(row[p+'총인구수']) for p in prefix]
        households = num(row[prefix[-1]+'세대수'])
        # 5세 단위 합계로 65세 이상을 먼저 구한 뒤 10세 단위와 90세 이상으로 묶는다.
        cols = [f'{n}~{n+4}세' for n in range(0,100,5)] + ['100세 이상']
        counts = [num(dist[area][prefix[-1]+'계_'+c]) for c in cols]
        if sum(counts) != trend[-1] or min(trend) <= 0:
            raise ValueError('연령별 합계 오류')
        bins = [sum(counts[n:n+2]) for n in range(0,18,2)] + [sum(counts[18:])]
        stats[area] = dict(trend=trend, ages=bins,
                           table=[trend[-1], households, sum(counts[13:]), trend[-1]-trend[-2]])
    for field in ['trend','ages','table']:
        summed = list(map(sum, zip(*(stats[n][field] for n in names))))
        if summed != stats['성동구'][field]:
            raise ValueError('구 전체 합계 오류')
    return dict(months=months, stats=stats)


def saved():
    for file in (CACHE, SEED):
        try:
            return json.loads(file.read_text(encoding='utf-8'))
        except (OSError, ValueError):
            continue
    raise ValueError('인구통계 기본 자료 없음')


def refresh(names, today=None):
    """지난달 말 자료가 공개될 때까지 하루에 한 번 재시도하고 기존 자료를 보존한다."""
    today = today or datetime.now(SEOUL).date()
    data = saved()
    target = shift(today.strftime('%Y-%m'), -1)
    if data['months'][-1] >= target or data.get('checked') == today.isoformat():
        return
    try:
        data = parse(target, download(target, False), download(target, True), names)
    except Exception as exc:
        print('인구통계 갱신 대기, 기존 자료 유지', type(exc).__name__, flush=True)
    data['checked'] = today.isoformat()
    temp = CACHE.with_suffix('.tmp')
    temp.write_text(json.dumps(data, ensure_ascii=False), encoding='utf-8')
    temp.replace(CACHE)
