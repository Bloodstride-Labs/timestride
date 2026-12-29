"""Python 3.10+ binding for a locally built Timestride library."""
import ctypes as C
from pathlib import Path

I64 = C.c_int64
SIZE = C.c_size_t
PTR = C.c_void_p


def _integer(value):
    if type(value) is not int or not -(1 << 63) <= value < (1 << 63):
        raise ValueError("Expected a signed int64")
    return value


class Timestride:
    def __init__(self, path):
        lib = C.CDLL(str(Path(path).resolve(strict=True)))
        for func, args in [
            (lib.ts_parse, [PTR, SIZE, PTR, SIZE]),
            (lib.ts_resample, [PTR, SIZE, PTR, SIZE, PTR, SIZE, I64, I64, PTR, SIZE]),
            (lib.ts_format, [I64, PTR, SIZE]),
            (lib.ts_many, [PTR, SIZE, PTR, SIZE, PTR, SIZE]),
            (lib.ts_bucket, [PTR, SIZE, I64, PTR, SIZE]),
            (lib.ts_runs, [PTR, SIZE, I64, C.c_uint32, PTR, SIZE]),
        ]:
            func.argtypes, func.restype = args, C.c_int32
        self.lib = lib

    def resample(self, times, values, width_ms, *, offset_ms=0):
        """Group sorted millisecond ticks and nullable signed int32 readings."""
        n = len(times)
        if len(values) != n or n > 1_000_000:
            raise ValueError("Invalid resample dimensions")
        ticks = (I64 * n)(*map(_integer, times))
        valid = (C.c_uint8 * n)()
        readings = (C.c_int32 * n)()
        for i, x in enumerate(values):
            if x is not None:
                if type(x) is not int or not -(1 << 31) <= x < (1 << 31):
                    raise ValueError("Expected int32 values or None")
                readings[i], valid[i] = x, 1
        raw = (I64 * (8*n))()
        size = self.lib.ts_resample(ticks, n, readings, n, valid, n, _integer(width_ms),
                                    _integer(offset_ms), raw, len(raw))
        if size < 0:
            raise ValueError("Invalid interval or unordered timestamps")
        bars = []
        for j in range(0, size * 8, 8):
            prices = raw[j+4:j+8] if raw[j+2] else [None] * 4
            bars.append(dict(start=raw[j], rows=raw[j+1], count=raw[j+2], sum=raw[j+3],
                             open=prices[0], high=prices[1], low=prices[2], close=prices[3]))
        return bars

    def parse(self, text):
        if not isinstance(text, str) or not 20 <= len(text) <= 29 or not text.isascii():
            raise ValueError("Expected an ISO timestamp with offset")
        out = (I64 * 2)()
        if self.lib.ts_parse(text.encode("ascii"), len(text), out, 2) != 1:
            raise ValueError("Invalid timestamp")
        return out[0]

    def parse_many(self, texts):
        buf, offsets = bytearray(), [0]
        for text in texts:
            if len(offsets) > 1_000_000:
                raise ValueError("Split input into batches of at most one million rows")
            if isinstance(text, str) and 20 <= len(text) <= 29 and text.isascii():
                buf.extend(text.encode("ascii"))
            offsets.append(len(buf))
        n = len(offsets) - 1
        ix = (C.c_uint32 * len(offsets))(*offsets)
        out = (I64 * (n * 3))()
        if self.lib.ts_many(bytes(buf), len(buf), ix, len(ix), out, len(out)) != n:
            raise ValueError("Invalid timestamp batch")
        return [out[i+1] if out[i] == 1 else None for i in range(0, len(out), 3)]

    def format(self, milliseconds):
        out = C.create_string_buffer(24)
        if self.lib.ts_format(_integer(milliseconds), out, 24) != 24:
            raise ValueError("Timestamp outside UTC years 1 through 9999")
        return out.raw.decode("ascii")

    def _apply(self, times, width, mode):
        numbers = []
        for value in times:
            if len(numbers) == 1_000_000:
                raise ValueError("Too many rows")
            numbers.append(_integer(value))
        n = len(numbers)
        data = (I64 * n)(*numbers)
        out = (I64 * (2*n))()
        width = _integer(width)
        if mode is None:
            if self.lib.ts_bucket(data, n, width, out, n) != 1:
                raise ValueError("Invalid timestamp or bucket width")
            return out[:n]
        count = self.lib.ts_runs(data, n, width, mode, out, len(out))
        if count < 0:
            raise ValueError("Check ascending timestamps and interval size")
        return [(out[i], out[i+1]) for i in range(0, count*2, 2)]

    def bucket(self, times, width_ms):
        return self._apply(times, width_ms, None)

    def histogram(self, times, width_ms):
        return self._apply(times, width_ms, 0)

    def sessions(self, times, idle_ms):
        return self._apply(times, idle_ms, 1)
