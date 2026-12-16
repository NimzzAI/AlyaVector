"""Raise the Python simplification tolerance until its SVG is no larger than the TS one, then compare again."""
import sys
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from alya_engine.api import parse_options
from alya_engine.engine import resize_inside, vectorize
from evalkit import load_rgb
from bench import PRESETS, score
folder = Path(sys.argv[1]); presets = sys.argv[2].split(',')
for name in presets:
    opt = PRESETS[name]; acc = []
    for img in sorted(folder.glob('*.png')):
        orig = load_rgb(img); rgb = resize_inside(orig, opt['traceResolution'])
        ts_svg = (Path(__file__).parent / 'ts' / f'{img.stem}__{name}.svg').read_text()
        mt = score(rgb, ts_svg)
        best = None
        for f in (1.0, 1.3, 1.6, 2.0, 2.5, 3.2):
            eopt, _, _ = parse_options(opt); eopt.simplification *= f
            mp = score(rgb, vectorize(orig, eopt).svg)
            best = (f, mp)
            if mp['KB'] <= mt['KB'] * 1.03: break
        acc.append((mt, best[1], best[0]))
    g = lambda i, k: np.mean([a[i][k] for a in acc])
    print(f"{name:13s} (size-matched, mean eps factor {np.mean([a[2] for a in acc]):.1f}x) KB {g(0,'KB'):.0f}->{g(1,'KB'):.0f} | "
          f"dE {g(0,'dE_mean'):.3f}->{g(1,'dE_mean'):.3f} ({(g(1,'dE_mean')/g(0,'dE_mean')-1)*100:+.1f}%) | PSNR {g(0,'PSNR'):.2f}->{g(1,'PSNR'):.2f} | "
          f"SSIM {g(0,'SSIM'):.4f}->{g(1,'SSIM'):.4f} | F1 {g(0,'edgeF1'):.4f}->{g(1,'edgeF1'):.4f}", flush=True)
