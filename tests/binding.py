import sys
from datetime import datetime, timezone, timedelta
from pathlib import Path
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "python"))
from timestride import Timestride

api = Timestride(sys.argv.pop(1))


class TestBinding(unittest.TestCase):
    def test_resample(self):
        bars = api.resample([-1, 0, 1, 1], [None, 3, -4, 2], 2)
        self.assertEqual(bars[0]["start"], -2)
        self.assertIsNone(bars[0]["open"])
        self.assertEqual(bars[1], dict(start=0, rows=3, count=3, sum=1,
                                      open=3, high=3, low=-4, close=2))
        self.assertEqual(api.resample([], [], 2), [])
        for readings in ([True], [1 << 31], [0, 0]):
            with self.assertRaises(ValueError):
                api.resample([0], readings, 10)

    def test_roundtrip(self):
        epoch = datetime(1970, 1, 1, tzinfo=timezone.utc)
        stamps = [epoch + timedelta(milliseconds=v) for v in (-62135596800000, -1, 0, 1, 253402300799999)]
        stamps.append(datetime.fromisoformat("2000-02-29T23:59:59.123-08:30"))
        texts = [t.isoformat(timespec="milliseconds") for t in stamps]
        expected = [(t-epoch)//timedelta(milliseconds=1) for t in stamps]
        self.assertEqual(api.parse_many(texts), expected)
        self.assertEqual([api.parse(t) for t in texts], expected)
        self.assertEqual([api.parse(api.format(t)) for t in expected], expected)
        self.assertEqual(api.parse_many(["bad", None, 0]), [None]*3)
        self.assertEqual(api.parse_many([]), [])
        with self.assertRaises(ValueError):
            api.parse("2024-02-30T00:00:00Z")
        with self.assertRaises(FileNotFoundError):
            Timestride(Path(__file__).with_name("does-not-exist.dll"))

    def test_windows(self):
        self.assertEqual(api.bucket([-1, 0, 1], 10), [-10, 0, 0])
        self.assertEqual(api.histogram([-1, 1, 1], 10), [(-10, 1), (0, 2)])
        self.assertEqual(api.sessions([0, 1, 4], 1), [(0, 2), (2, 3)])
        self.assertEqual(api.histogram([], 1), [])
        for bad in ([2, 0], [True], [2**63]):
            with self.assertRaises(ValueError):
                api.sessions(bad, 1)


if __name__ == "__main__":
    unittest.main()
