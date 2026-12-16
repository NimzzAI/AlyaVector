"""Benchmark the TS and Python engines at the same layer budget and trace resolution (built-in presets).

Usage: node build_ts.js && python bench.py <image_folder> [preset,preset,...]
Both SVGs are re-rendered at trace resolution and compared with the source image.
"""
import json
import sys
import time
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from alya_engine.api import parse_options
from alya_engine.engine import resize_inside, vectorize
from evalkit import load_rgb, metrics, parse_svg_layers, rasterize, run_ts

PRESETS = {
    'high-accuracy': dict(colors=32, traceResolution=440, maxLayers=320, minArea=6, simplification=0.65, curveMode='bezier', denoisePasses=0),
    'anime-cel': dict(colors=48, traceResolution=520, maxLayers=900, minArea=3, simplification=0.45, curveMode='bezier', denoisePasses=0),
    'photo-99': dict(colors=96, traceResolution=640, maxLayers=2000, minArea=2, simplification=0.35, curveMode='bezier', denoisePasses=0),
}


def score(rgb, svg):
    h, w = rgb.shape[:2]
    vw, vh, layers = parse_svg_layers(svg)
    m, _ = metrics(rgb, rasterize(vw, vh, layers, w, h, ss=4)), None
    m['layers'] = len(layers)
    m['KB'] = len(svg) // 1024
    return m


def main():
    folder = Path(sys.argv[1])
    presets = sys.argv[2].split(',') if len(sys.argv) > 2 else list(PRESETS)
    rows = {}
    for img in sorted(p for p in folder.iterdir() if p.suffix.lower() in ('.png', '.jpg', '.jpeg', '.webp')):
        orig = load_rgb(img)
        for name in presets:
            opt = PRESETS[name]
            rgb = resize_inside(orig, opt['traceResolution'])
            ts_svg, _ = run_ts(img, opt, f'{img.stem}__{name}')
            t = time.time()
            eopt, _, _ = parse_options(opt)
            py = vectorize(orig, eopt)
            dt = time.time() - t
            mt, mp = score(rgb, ts_svg), score(rgb, py.svg)
            mp['s'] = round(dt, 1)
            rows[f'{img.stem}|{name}'] = dict(ts=mt, py=mp)
            print(f"{img.stem:16s} {name:13s} L {mt['layers']:4d}/{mp['layers']:4d} | dE {mt['dE_mean']:.3f}->{mp['dE_mean']:.3f} "
                  f"| PSNR {mt['PSNR']:.2f}->{mp['PSNR']:.2f} | SSIM {mt['SSIM']:.4f}->{mp['SSIM']:.4f} "
                  f"| F1 {mt['edgeF1']:.4f}->{mp['edgeF1']:.4f} | KB {mt['KB']}->{mp['KB']} | {mp['s']}s", flush=True)
    (Path(__file__).parent / 'out' / 'results.json').write_text(json.dumps(rows, indent=1))
    print('\nAVERAGE per preset (TS -> Python):')
    for name in presets:
        sel = [v for k, v in rows.items() if k.endswith('|' + name)]
        avg = lambda who, key: float(np.mean([v[who][key] for v in sel]))
        print(f"  {name:13s} dE {avg('ts','dE_mean'):.3f}->{avg('py','dE_mean'):.3f} "
              f"({(avg('py','dE_mean')/avg('ts','dE_mean')-1)*100:+.1f}%) | PSNR {avg('ts','PSNR'):.2f}->{avg('py','PSNR'):.2f} "
              f"| SSIM {avg('ts','SSIM'):.4f}->{avg('py','SSIM'):.4f} | F1 {avg('ts','edgeF1'):.4f}->{avg('py','edgeF1'):.4f} "
              f"| KB {avg('ts','KB'):.0f}->{avg('py','KB'):.0f}")


if __name__ == '__main__':
    main()
