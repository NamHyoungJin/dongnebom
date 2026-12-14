"""네트워크 없이 공지 수집, 원문 검증, 이력 보존을 확인한다."""
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import app


def response(i, body='공지 본문', title='자치회관 강좌 안내'):
    _, path, board = app.BOARDS[i]
    row = dict(listNo=101, subject=title, description=body, pubDate='2026-12-09',
               linkUrl=f'https://www.sd.go.kr/{path}/selectBbsNttView.do?bbsNo={board}&nttNo=101')
    return {app.service(i): {'RESULT': {'CODE': 'INFO-000'}, 'row': [row]}}


class Tests(unittest.TestCase):
    def test_wrong_board(self):
        wrong = {app.service(14): response(12)[app.service(12)]}
        with self.assertRaisesRegex(ValueError, '불일치'):
            app.validate(14, wrong)

    def test_board_identity(self):
        self.assertEqual(len(app.BOARDS), 18)
        self.assertEqual(app.service(11), 'SeongdongNewsList11')
        self.assertEqual(app.service(0), 'SeongdongNewsNoticeList')
        self.assertEqual(app.validate(15, response(15))[0]['id'], 'eungbong-101')

    def test_filter(self):
        self.assertEqual(app.validate(15, response(15, title='주민등록 최고공고')), [])
        self.assertEqual(app.category('자치회관 강사 채용'), '복지·일자리')

    def test_change_and_failure(self):
        with tempfile.TemporaryDirectory() as folder, patch.object(app, 'DB', Path(folder)/'db'), patch.object(app,'publish'):
            app.sync(response)
            app.sync(response)
            self.assertNotIn('previous', app.snapshot()[1]['items'][0])
            app.sync(lambda i: response(i, '수정된 공지'))
            def fail_one(i):
                if i == 1:
                    raise OSError()
                return response(i, '수정된 공지')
            app.sync(fail_one)
            item = app.snapshot()[1]['items'][0]
            self.assertEqual(item['previous']['body'], '공지 본문')
            self.assertEqual(item['body'], '수정된 공지')
            self.assertEqual(app.snapshot()[1]['error'], '조회 실패')

