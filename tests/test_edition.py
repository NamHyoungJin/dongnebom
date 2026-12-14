"""실제 계정을 호출하지 않고 판별 통계와 캐시 분리를 확인한다."""
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import briefing
import edition
import population


class EditionTest(unittest.TestCase):
    def test_area(self):
        pop = population.saved()
        for area, row in pop['stats'].items():
            facts = edition.facts(pop, area)
            self.assertEqual(facts['change'], row['trend'][-1]-row['trend'][0])
            self.assertEqual(facts['count'], max(row['ages']))
            self.assertEqual(facts['seniorPct'], round(row['table'][2]*100/row['table'][0],2))

    def test_cache(self):
        boards = [dict(name=n,items=[],error='') for n in ['성동구청','응봉동']]
        pop = population.saved()
        mock = dict(items=[],title='우리 동네',intro='',analysis='연령 구성을 살펴보세요.',related='fake')
        with tempfile.TemporaryDirectory() as tmp, patch.object(briefing,'CACHE',Path(tmp)), patch.object(briefing,'codex',return_value=mock) as call:
            self.assertNotIn('stamp',edition.generate(boards,1,pop))
            call.assert_not_called()
            result = edition.generate(boards,1,pop,True)
            self.assertFalse(result['related'])
            self.assertEqual(result,edition.generate(boards,1,pop))
            self.assertNotIn('stamp',edition.generate(boards,0,pop))
            call.assert_called_once()
