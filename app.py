"""동네봄 성동구판. 서울 열린데이터광장 공개 샘플을 검증하고 로컬 화면을 만든다."""
import argparse
import briefing
import edition
import base64
import subprocess
import population
from monthly import month_rows
import sqlite3
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
import re
from datetime import date, datetime
from html import unescape
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from urllib.request import urlopen
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent
# 서울시 서비스 번호 순서. 원문 홈페이지 경로와 게시판 번호는 별도로 대조한다.
BOARDS = [
    ("성동구청", "main", 183),
    ("금호1가동", "geumho1ga", 277),
    ("금호2·3가동", "geumho23ga", 280),
    ("금호4가동", "geumho4ga", 283),
    ("마장동", "majang", 292),
    ("사근동", "sageun", 298),
    ("성수1가제1동", "seongsu1ga1", 301),
    ("성수1가제2동", "seongsu1ga2", 304),
    ("성수2가제1동", "seongsu2ga1", 307),
    ("성수2가제3동", "seongsu2ga3", 310),
    ("송정동", "songjeong", 313),
    ("옥수동", "oksu", 295),
    ("왕십리도선동", "wangsimnidoseon", 319),
    ("왕십리제2동", "wangsimni2", 316),
    ("용답동", "yongdap", 322),
    ("응봉동", "eungbong", 274),
    ("행당제1동", "haengdang1", 286),
    ("행당제2동", "haengdang2", 289),
]


def service(i):
    return f"SeongdongNewsList{i:02}" if i else "SeongdongNewsNoticeList"


def fetch(i):
    # 공개 샘플 전용. 인증키와 사용자 정보를 전송하지 않는다.
    url = f"http://openapi.seoul.go.kr:8088/sample/json/{service(i)}/1/5/"
    with urlopen(url, timeout=8) as response:
        payload = json.load(response)
    # 최근 API 자료를 우선하며, 공개 표에서 한 달치 누락 공지를 보완한다.
    try:
        older = month_rows(i)
        latest = payload[service(i)]['row']
        ids = {int(row['listNo']) for row in latest}
        latest.extend(row for row in older if int(row['listNo']) not in ids)
    except (OSError, ValueError, KeyError, TypeError) as exc:
        print(BOARDS[i][0], '공개 표 조회 실패', exc, flush=True)
        payload['limited'] = True
    return payload


def category(title):
    # 제목 기준 분류는 신청 가능 여부나 주민의 지원 자격을 판단하지 않는다.
    for name, pattern in [
        ("행정공고", "거주불명|주민등록|공시송달|직권조치|최고공고|반송|민방위"),
        ("복지·일자리", "복지|희망온돌|일자리|채용|자원관리|장애인|건강|주치의|헬스케어|보험|취업|창업보육|창업가|제설기동반"),
        ("교육·문화", "강좌|수강|자치회관|교육|취학|축제|연주회|특강|전시회|콘서트|체험|공연|교실|강연"),
        ("생활·환경", "칼갈이|우산|배출|쓰레기|에코|한파|제설|리콜|자동차세|교통|시내버스|주차|폐기물|분리수거|난방|수도"),
    ]:
        if re.search(pattern, title):
            return name
    return "기타 소식"


def validate(i, payload):
    data = payload[service(i)]
    if data["RESULT"]["CODE"] != "INFO-000" or not data["row"]:
        raise ValueError("응답 데이터 없음")
    _, path, board = BOARDS[i]
    items = []
    for row in data["row"]:
        url = urlsplit(row["linkUrl"])
        query = parse_qs(url.query)
        # 한 건이라도 다른 동으로 연결되면 해당 게시판 묶음 전체를 보류한다.
        if (url.scheme != "https" or url.netloc != "www.sd.go.kr"
                or url.path != f"/{path}/selectBbsNttView.do"
                or query.get("bbsNo") != [str(board)]
                or query.get("nttNo") != [str(int(row["listNo"]))]):
            raise ValueError("원문 게시판 불일치")
        title = unescape(row["subject"]).strip()
        if not title:
            raise ValueError("제목 누락")
        kind = category(title)
        # 개인별 행정처분 관련 원문은 로컬 화면에도 복제하지 않는다.
        if kind == "행정공고":
            continue
        items.append(dict(id=f"{path}-{int(row['listNo'])}", title=title, kind=kind, link=url.geturl(),
                          day=date.fromisoformat(row["pubDate"]).isoformat(),
                          body=unescape(row.get("description") or "").strip()))
    return items


DB = ROOT / 'notices.sqlite'
LOCK = threading.Lock()


def now():
    return datetime.now(ZoneInfo('Asia/Seoul')).strftime('%Y.%m.%d %H:%M')


def connect():
    db = sqlite3.connect(DB)
    db.executescript("""
        CREATE TABLE IF NOT EXISTS boards (
            idx INTEGER PRIMARY KEY, stamp TEXT, error TEXT, url TEXT);
        CREATE TABLE IF NOT EXISTS notices (
            id TEXT PRIMARY KEY, idx INTEGER, item TEXT, previous TEXT, changed TEXT);
    """)
    return db


def sync(loader=fetch):
    """자료를 검증한 후 게시판별로 저장한다. 통신 실패 시 마지막 정상 자료를 유지한다."""
    if not LOCK.acquire(blocking=False):
        return
    try:
        db = connect()
        for i, (name, path, number) in enumerate(BOARDS):
            url = f"https://www.sd.go.kr/{path}/selectBbsNttList.do?bbsNo={number}"
            if path == 'yongdap':
                url += '&key=2930'
            try:
                payload = loader(i)
                rows = validate(i, payload)
                key = parse_qs(urlsplit(payload[service(i)]['row'][0]['linkUrl']).query).get('key')
                if key and key[0].isdigit():
                    url = url.split('&')[0] + '&key=' + key[0]
            except (KeyError, ValueError, OSError, TypeError, AttributeError, IndexError) as exc:
                issue = "지역 불일치" if str(exc) == "원문 게시판 불일치" else "조회 실패"
                with db:
                    db.execute("""INSERT INTO boards VALUES (?, '', ?, ?) ON CONFLICT(idx)
                                  DO UPDATE SET error=excluded.error""", (i, issue, url))
                print(name, issue, flush=True)
                continue
            stamp = now()
            status = '일부 조회' if payload.get('limited') else ''
            with db:
                db.execute("REPLACE INTO boards VALUES (?,?,?,?)", (i, stamp, status, url))
                for row in rows:
                    # 동일 공지의 제목 또는 본문 수정본만 이력으로 남긴다.
                    db.execute("""INSERT INTO notices VALUES (?,?,?,NULL,NULL)
                        ON CONFLICT(id) DO UPDATE SET previous=item, item=excluded.item,
                        changed=? WHERE json_extract(item,'$.body') != json_extract(excluded.item,'$.body')
                        OR json_extract(item,'$.title') != json_extract(excluded.item,'$.title')""",
                        (row['id'], i, json.dumps(row, ensure_ascii=False), stamp))
        db.close()
        if loader is fetch:
            population.refresh([name for name, _, _ in BOARDS[1:]])
        publish()
    finally:
        LOCK.release()


def snapshot():
    db = connect()
    boards = []
    for i, (name, _, _) in enumerate(BOARDS):
        info = db.execute('SELECT stamp,error,url FROM boards WHERE idx=?', (i,)).fetchone()
        stamp, error, url = info or ('', '조회 전', '')
        items = []
        if error != '지역 불일치':
            for item, prev, changed in db.execute(
                    'SELECT item,previous,changed FROM notices WHERE idx=?', (i,)):
                row = json.loads(item)
                row["kind"] = category(row["title"])
                if prev:
                    row.update(previous=json.loads(prev), changed=changed)
                items.append(row)
        boards.append(dict(name=name, items=items, stamp=stamp, error=error, url=url))
    db.close()
    return boards


def publish():
    """정적 사본도 만들어 서버 없이 공지와 인구 통계 조회를 지원한다."""
    boards = snapshot()
    if not any(b['stamp'] for b in boards):
        return
    html = (ROOT / 'template.html').read_text(encoding='utf-8')
    for key, file in [('__CSS__', 'style.css'), ('__SCENE__', 'scene.svg'), ('__DIGEST__', 'digest.js'), ('__POPULATION__', 'population.js'), ('__EDITION__', 'edition.js'), ('__JS__', 'ui.js')]:
        html = html.replace(key, (ROOT / file).read_text(encoding='utf-8'))
    html = html.replace('__IMAGE__', base64.b64encode((ROOT/'riverside.jpg').read_bytes()).decode())
    html = html.replace('__POP_DATA__', json.dumps(population.saved(), ensure_ascii=False).replace('<', r'\u003c'))
    temp = ROOT / 'index.html.tmp'
    temp.write_text(html.replace('__DATA__', json.dumps(boards, ensure_ascii=False)
                                 .replace('<', r'\u003c')), encoding='utf-8')
    os.replace(temp, ROOT / 'index.html')
    print('정상 게시판', sum(not b['error'] for b in boards), '/ 18, 공지',
          sum(len(b['items']) for b in boards), flush=True)


class Handler(BaseHTTPRequestHandler):
    # 루프백 전용. DB, 환경변수 파일, 소스 파일은 제공하지 않는다.
    def send(self, obj, code=200):
        raw = isinstance(obj, bytes)
        body = obj if raw else json.dumps(obj).encode()
        self.send_response(code)
        self.send_header('Content-Type', ('text/html' if raw else 'application/json') + '; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Frame-Options', 'DENY')
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == '/population':
            return self.send(population.saved())
        if self.path == '/':
            if (ROOT / 'index.html').exists():
                return self.send((ROOT / 'index.html').read_bytes())
            return self.send('자료가 없습니다. 네트워크를 확인한 후 다시 실행하세요.', 503)
        self.send({}, 404)

    def do_POST(self):
        host = f'127.0.0.1:{self.server.server_port}'
        if self.headers.get('Origin') != 'http://' + host or self.headers.get('Host') != host:
            return self.send({}, 403)
        if self.path in ('/briefing', '/edition'):
            try:
                length = int(self.headers.get('Content-Length', '0'))
                if not 0 < length <= 1024 or self.headers.get_content_type() != 'application/json':
                    return self.send({}, 400)
                data = json.loads(self.rfile.read(length))
                create = data.get('create') is True
                if self.path == '/edition':
                    result = edition.generate(snapshot(), data['dong'], population.saved(), create)
                else:
                    result = briefing.generate(snapshot(), data['dong'], data['topics'], create)
            except (KeyError, ValueError, TypeError, AttributeError):
                return self.send({'error':'원문과 대조할 수 있는 요약을 얻지 못했어요. 다시 시도해 주세요.'}, 422)
            except (OSError, RuntimeError, subprocess.TimeoutExpired):
                return self.send({'error':'Codex 연결을 확인하세요. 로그인, 네트워크 또는 사용 한도를 확인한 뒤 다시 시도하세요.'}, 503)
            return self.send(result)
        if self.path == '/sync':
            sync()
            return self.send(dict(ok=True))
        self.send({}, 404)


def schedule():
    # 자동 조회는 앱이 실행되는 동안 6시간마다 수행한다.
    while not threading.Event().wait(6 * 3600):
        sync()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--port', type=int, default=8765)
    parser.add_argument('--sync-only', action='store_true')
    parser.add_argument('--offline', action='store_true')
    args = parser.parse_args()
    if args.offline:
        publish()
    else:
        sync()
    if not args.sync_only:
        server = ThreadingHTTPServer(('127.0.0.1', args.port), Handler)
        if not args.offline:
            threading.Thread(target=schedule, daemon=True).start()
        print(f'http://127.0.0.1:{args.port}', flush=True)
        server.serve_forever()
