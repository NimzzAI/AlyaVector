"""Accuracy toolkit: rasterize an SVG and compare with the source (Lab dE, PSNR, SSIM, edge F1)."""
from __future__ import annotations

import json
import re
import subprocess
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from skimage.metrics import structural_similarity

HERE = Path(__file__).resolve().parent
(HERE / 'out').mkdir(exist_ok=True)
(HERE / 'ts').mkdir(exist_ok=True)
_PATH_RE = re.compile(r'<path\b[^>]*?\bd="([^"]*)"[^>]*?\bfill="(#[0-9a-fA-F]{6})"', re.S)
_TOK_RE = re.compile(r'[MLCZmlcz]|-?\d*\.?\d+(?:e-?\d+)?')


def load_rgb(path) -> np.ndarray:
    return np.asarray(Image.open(path).convert('RGB'))


def run_ts(img_path, options: dict, tag: str):
    """Run the TS engine like the API does: resize to fit, then vectorizeRGBA."""
    img = Image.open(img_path).convert('RGBA')
    tr = int(options.get('traceResolution', 520))
    if max(img.size) > tr:
        s = tr / max(img.size)
        img = img.resize((max(1, round(img.width * s)), max(1, round(img.height * s))), Image.LANCZOS)
    raw = HERE / 'out' / f'{tag}.rgba'
    raw.write_bytes(img.tobytes())
    prefix = HERE / 'ts' / tag
    subprocess.run(
        ['node', '--no-warnings', str(HERE / 'run_ts.js'), str(raw), str(img.width), str(img.height),
         json.dumps(options), str(prefix)],
        check=True,
    )
    meta = json.loads((HERE / 'ts' / f'{tag}.json').read_text())
    svg = (HERE / 'ts' / f'{tag}.svg').read_text()
    return svg, meta


def parse_svg_layers(svg: str):
    m = re.search(r'viewBox="0 0 ([\d.]+) ([\d.]+)"', svg)
    vw, vh = float(m.group(1)), float(m.group(2))
    layers = []
    for d, fill in _PATH_RE.findall(svg):
        layers.append((_parse_path(d), fill))
    return vw, vh, layers


def _parse_path(d: str):
    """Return a list of contours (Nx2 arrays) with Beziers flattened into short segments."""
    toks = _TOK_RE.findall(d)
    i, cmd, cur = 0, None, None
    contours, pts = [], []
    t = np.linspace(0, 1, 9)[1:]
    while i < len(toks):
        tk = toks[i]
        if tk.isalpha():
            cmd = tk.upper()
            i += 1
            if cmd == 'Z':
                if len(pts) >= 3:
                    contours.append(np.array(pts, dtype=np.float64))
                pts = []
                continue
        if cmd == 'M':
            if len(pts) >= 3:
                contours.append(np.array(pts, dtype=np.float64))
            cur = (float(toks[i]), float(toks[i + 1]))
            pts = [cur]
            i += 2
            cmd = 'L'
        elif cmd == 'L':
            cur = (float(toks[i]), float(toks[i + 1]))
            pts.append(cur)
            i += 2
        elif cmd == 'C':
            c1 = (float(toks[i]), float(toks[i + 1]))
            c2 = (float(toks[i + 2]), float(toks[i + 3]))
            p2 = (float(toks[i + 4]), float(toks[i + 5]))
            p0 = np.array(cur)
            tt = t[:, None]
            seg = ((1 - tt) ** 3) * p0 + 3 * ((1 - tt) ** 2) * tt * np.array(c1) \
                + 3 * (1 - tt) * tt ** 2 * np.array(c2) + tt ** 3 * np.array(p2)
            pts.extend(map(tuple, seg))
            cur = p2
            i += 6
        else:
            i += 1
    if len(pts) >= 3:
        contours.append(np.array(pts, dtype=np.float64))
    return contours


def rasterize(vw, vh, layers, out_w, out_h, ss=4, bg=(0, 0, 0)) -> np.ndarray:
    """Painter's algorithm with the even-odd rule, anti-aliased by ss x ss supersampling."""
    W, H = out_w * ss, out_h * ss
    canvas = np.empty((H, W, 3), np.uint8)
    canvas[:] = bg
    sx, sy = W / vw, H / vh
    SH = 4
    for contours, fill in layers:
        color = tuple(int(fill[i:i + 2], 16) for i in (1, 3, 5))
        polys = []
        for c in contours:
            p = np.round(np.column_stack([c[:, 0] * sx, c[:, 1] * sy]) * (1 << SH)).astype(np.int32)
            polys.append(p)
        if polys:
            cv2.fillPoly(canvas, polys, color, lineType=cv2.LINE_8, shift=SH)
    small = cv2.resize(canvas, (out_w, out_h), interpolation=cv2.INTER_AREA)
    return small


def _lab(rgb):
    return cv2.cvtColor(rgb.astype(np.float32) / 255.0, cv2.COLOR_RGB2Lab)


def metrics(orig: np.ndarray, rend: np.ndarray) -> dict:
    de = np.linalg.norm(_lab(orig) - _lab(rend), axis=2)
    mse = np.mean((orig.astype(np.float64) - rend.astype(np.float64)) ** 2)
    psnr = 99.0 if mse == 0 else 10 * np.log10(255 ** 2 / mse)
    g1 = cv2.cvtColor(orig, cv2.COLOR_RGB2GRAY)
    g2 = cv2.cvtColor(rend, cv2.COLOR_RGB2GRAY)
    ssim = structural_similarity(g1, g2, data_range=255)
    e1 = cv2.Canny(g1, 60, 140) > 0
    e2 = cv2.Canny(g2, 60, 140) > 0
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    d1 = cv2.dilate(e1.astype(np.uint8), k) > 0
    d2 = cv2.dilate(e2.astype(np.uint8), k) > 0
    prec = (e2 & d1).sum() / max(1, e2.sum())
    rec = (e1 & d2).sum() / max(1, e1.sum())
    f1 = 2 * prec * rec / max(1e-9, prec + rec)
    return {
        'dE_mean': round(float(de.mean()), 3),
        'dE_p95': round(float(np.percentile(de, 95)), 2),
        'dE>6_%': round(float((de > 6).mean() * 100), 2),
        'PSNR': round(float(psnr), 2),
        'SSIM': round(float(ssim), 4),
        'edgeF1': round(float(f1), 4),
    }


def score_svg(img_path, svg: str, ss=4) -> dict:
    orig = load_rgb(img_path)
    h, w = orig.shape[:2]
    vw, vh, layers = parse_svg_layers(svg)
    rend = rasterize(vw, vh, layers, w, h, ss=ss)
    m = metrics(orig, rend)
    m['layers'] = len(layers)
    m['pathBytes'] = len(svg)
    return m, rend
