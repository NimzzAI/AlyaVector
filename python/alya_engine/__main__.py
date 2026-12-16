"""CLI: python -m alya_engine image.png -o out.xml [--max-layers 900 --trace 520 ...]"""
import argparse
import json
import pathlib
import sys

from .api import convert_image_bytes


def main(argv=None):
    p = argparse.ArgumentParser(prog='alya_engine', description='Convert an image to Alight Motion XML / SVG with the Python engine')
    p.add_argument('input')
    p.add_argument('-o', '--output', help='.xml, .svg or .json (default: <input>.xml)')
    p.add_argument('--max-layers', type=int, default=900)
    p.add_argument('--trace', type=int, default=520, help='longest-side trace resolution (120-800)')
    p.add_argument('--simplification', type=float, default=0.45)
    p.add_argument('--curve', choices=['bezier', 'polygon'], default='bezier')
    p.add_argument('--canvas', type=int, nargs=2, metavar=('W', 'H'), default=[1080, 1080])
    a = p.parse_args(argv)
    src = pathlib.Path(a.input)
    out = pathlib.Path(a.output) if a.output else src.with_suffix('.xml')
    res = convert_image_bytes(src.read_bytes(), dict(
        maxLayers=a.max_layers, traceResolution=a.trace, simplification=a.simplification, curveMode=a.curve,
        canvasWidth=a.canvas[0], canvasHeight=a.canvas[1], projectTitle=src.stem))
    ext = out.suffix.lower()
    out.write_text(res['svg'] if ext == '.svg' else json.dumps(res) if ext == '.json' else res['xml'], encoding='utf-8')
    s = res['stats']
    print(f"OK -> {out} | {s['retainedShapes']} layers, {s['totalVertices']} vertices, dE={s['meanDeltaE']}, {s['durationMs']} ms")
    return 0


if __name__ == '__main__':
    sys.exit(main())
