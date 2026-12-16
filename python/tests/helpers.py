"""Tiny SVG rasterizer (painter's algorithm, even-odd) used to verify engine output in tests."""
import re

import cv2
import numpy as np

_PATH = re.compile(r'<path d="([^"]*)" fill="(#[0-9a-fA-F]{6})"')
_TOK = re.compile(r'[MLCZ]|-?\d*\.?\d+')


def _contours(d):
    toks, i, cmd, cur, pts, out = _TOK.findall(d), 0, None, None, [], []
    t = np.linspace(0, 1, 9)[1:, None]
    while i < len(toks):
        if toks[i].isalpha():
            cmd = toks[i]; i += 1
            if cmd == 'Z':
                if len(pts) >= 3: out.append(np.array(pts))
                pts = []
                continue
        if cmd == 'M':
            if len(pts) >= 3: out.append(np.array(pts))
            cur = (float(toks[i]), float(toks[i + 1])); pts = [cur]; i += 2; cmd = 'L'
        elif cmd == 'L':
            cur = (float(toks[i]), float(toks[i + 1])); pts.append(cur); i += 2
        elif cmd == 'C':
            c1, c2, p2 = [np.array([float(toks[i + k]), float(toks[i + k + 1])]) for k in (0, 2, 4)]
            p0 = np.array(cur)
            seg = (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * c1 + 3 * (1 - t) * t ** 2 * c2 + t ** 3 * p2
            pts.extend(map(tuple, seg)); cur = tuple(p2); i += 6
        else:
            i += 1
    if len(pts) >= 3: out.append(np.array(pts))
    return out


def render_svg(svg: str, w: int, h: int, ss: int = 4) -> np.ndarray:
    canvas = np.zeros((h * ss, w * ss, 3), np.uint8)
    m = re.search(r'viewBox="0 0 ([\d.]+) ([\d.]+)"', svg)
    sx, sy = w * ss / float(m.group(1)), h * ss / float(m.group(2))
    for d, fill in _PATH.findall(svg):
        polys = [np.round(np.column_stack([c[:, 0] * sx, c[:, 1] * sy]) * 16).astype(np.int32) for c in _contours(d)]
        if polys:
            cv2.fillPoly(canvas, polys, tuple(int(fill[k:k + 2], 16) for k in (1, 3, 5)), shift=4)
    return cv2.resize(canvas, (w, h), interpolation=cv2.INTER_AREA)


def mean_abs_diff(a, b):
    return float(np.abs(a.astype(np.float32) - b.astype(np.float32)).mean())
