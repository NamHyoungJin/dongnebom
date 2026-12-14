from datetime import date
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch
import population as p


class PopulationTests(TestCase):
    def test_annual_window(self):
        self.assertEqual(p.shift('2027-01', -1), '2026-12')
        self.assertEqual(p.shift('2026-11', -11), '2025-12')

    def test_cross_check(self):
        stats = p.saved()['stats']
        self.assertEqual(len(stats), 18)
        for area in stats.values():
            self.assertEqual(len(area['trend']), 12)
            self.assertEqual(sum(area['ages']), area['trend'][-1])
            self.assertEqual(area['trend'][-1]-area['trend'][-2], area['table'][3])
        for key in ['trend','ages','table']:
            sums = map(sum,zip(*(v[key] for k,v in stats.items() if k != '성동구')))
            self.assertEqual(list(sums), stats['성동구'][key])

    def test_pending_then_published(self):
        with TemporaryDirectory() as d, patch.object(p,'CACHE',Path(d)/'cache.json'), patch.object(p,'download') as get:
            old = p.saved()
            get.side_effect = OSError()
            p.refresh([], date(2027,1,1))
            p.refresh([], date(2027,1,1))
            self.assertEqual(get.call_count,1)
            self.assertEqual(p.saved()['stats'],old['stats'])
            get.side_effect = None
            with patch.object(p,'parse',return_value={'months':['2026-12'],'stats':{}}) as parse:
                p.refresh([],date(2027,1,2))
                p.refresh([],date(2027,1,3))
                self.assertEqual(parse.call_count,1)
                self.assertEqual(p.saved()['months'][-1],'2026-12')
