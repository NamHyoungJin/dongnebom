"""Codex 사용량을 소모하지 않고 출처 검증과 재사용을 검사한다."""
from datetime import date
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import briefing as b

note = dict(id='main-1', kind='생활·환경', title='수거 일정',
            body='12월 15일부터 수거합니다. 안내문을 읽어 주세요.', day='2026-12-10')
sample = dict(id='main-1', headline='수거 확인', summary='12월 15일부터 수거해요.',
              evidence='12월 15일부터 수거합니다.')
boards = [dict(name='구청', items=[note], error='')]


class BriefingTests(unittest.TestCase):
    def test_filter(self):
        _, _, rows = b.prepare(boards,0,['교육·문화'],date(2026,12,14))
        self.assertFalse(rows)
        _, _, rows = b.prepare(boards,0,[],date(2027,1,14))
        self.assertFalse(rows)

    def test_invalid(self):
        for change in [dict(id='other'),dict(summary='12월 18일까지'),dict(evidence='원문에 없는 문장을 넣었습니다.')]:
            with self.assertRaises(ValueError):
                b.verified(dict(items=[sample|change]),[note])

    def test_cache(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(b,'CACHE',Path(tmp)), patch.object(b,'prepare',return_value=('test','prompt',[note])), patch.object(b,'codex',return_value={'items':[sample]}) as run:
            self.assertFalse(b.generate(boards,0,[])['ready'])
            run.assert_not_called()
            first = b.generate(boards,0,[],True)
            self.assertEqual(first,b.generate(boards,0,[],True))
            run.assert_called_once()
