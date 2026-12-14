"""서울 열린데이터광장 공개 표를 읽는다. 응답을 코드로 실행하지 않는다."""
import calendar
import json
import re
from datetime import date, datetime, timedelta
from urllib.request import urlopen
from zoneinfo import ZoneInfo


def period(today):
    # 직전 달 같은 날 다음 날부터 오늘까지. 말일이 짧은 달은 마지막 날로 맞춘다.
    last = today.replace(day=1) - timedelta(days=1)
    return last.replace(day=min(today.day, last.day)) + timedelta(days=1), today


def parse_sheet(text):
    # 공개 표의 객체 키는 따옴표가 없다. 고정 열 경계만 읽고 문자열은 JSON으로 해제한다.
    pattern = (r'\{RONUM:"\d+",LISTNO:"(\d+)",SUBJECT:"(.*?)",DESCRIPTION:"(.*?)",'
               r'LINKURL:"([^"]+)",PUBDATE:"(\d{4}-\d{2}-\d{2})"\}')
    def decode(value):
        try:
            return json.loads('"' + value + '"', strict=False)
        except ValueError:
            return value
    rows = [dict(listNo=num, subject=decode(title), description=decode(body),
                 linkUrl=decode(link), pubDate=day)
            for num,title,body,link,day in re.findall(pattern, text, re.S)]
    if not rows or len(rows) != text.count('{RONUM:'):
        raise ValueError('공개 표 형식 변경')
    return rows


def month_rows(i):
    dataset = 12659 + i if i else 12658
    url = ('https://data.seoul.go.kr/dataList/dataView.do?onepagerow=100&srvType=S'
           f'&infId=OA-{dataset}&serviceKind=0&gridTotalCnt=&ssUserId=SAMPLE_VIEW'
           '&strWhere=&strOrderby=&filterCol=&txtFilter=&pageNo=')
    start, end = period(datetime.now(ZoneInfo('Asia/Seoul')).date())
    result = []
    for page in range(1, 11):
        with urlopen(url + str(page), timeout=10) as response:
            rows = parse_sheet(response.read().decode('utf-8'))
        for row in rows:
            if start <= date.fromisoformat(row['pubDate']) <= end:
                result.append(row)
        if len(rows) < 100 or min(r['pubDate'] for r in rows) < start.isoformat():
            return result
    raise ValueError('월간 범위 초과')
