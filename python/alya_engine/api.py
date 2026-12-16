"""API layer: image bytes and TS-style options in, /api/convert-compatible JSON out."""
from __future__ import annotations

import io
import time

import cv2
import numpy as np
from PIL import Image, ImageOps

from .alight_motion import AmOptions, build_palette, build_xml, layer_geometry
from .engine import Options, vectorize

ENGINE_VERSION = '1.0.0'
MAX_PIXELS = 25_000_000


def _clamp(v, lo, hi):
    return max(lo, min(hi, v))


def _num(d: dict, k: str, default):
    try:
        v = d.get(k, default)
        return default if v is None or v == '' else type(default)(float(v)) if isinstance(default, int) else float(v)
    except (TypeError, ValueError):
        return default


def _bool(d: dict, k: str, default: bool) -> bool:
    v = d.get(k, default)
    if isinstance(v, str):
        return v.strip().lower() in ('1', 'true', 'yes', 'on')
    return bool(v)


def _text(d: dict, k: str, default: str, n: int = 48) -> str:
    v = d.get(k)
    return default if not isinstance(v, str) or not v.strip() else v.strip()[:n]


def parse_options(raw: dict) -> tuple[Options, AmOptions, dict]:
    """Map TS-style option names to the Python engine. The TS `simplification` is multiplied by 1.3 to keep file sizes comparable."""
    trace = _clamp(int(_num(raw, 'traceResolution', 520)), 120, 800)
    max_layers = _clamp(int(_num(raw, 'maxLayers', 900)), 0, 3000)
    backdrop = _bool(raw, 'baseBackdrop', True)
    curve = 'polygon' if str(raw.get('curveMode', 'bezier')).lower() == 'polygon' else 'bezier'
    eopt = Options(
        trace_resolution=trace,
        max_layers=(max_layers - (1 if backdrop else 0)) if max_layers > 0 else 3000,
        min_area=_clamp(int(_num(raw, 'minArea', 3)), 1, 500),
        simplification=_clamp(_num(raw, 'simplification', 0.45), 0.15, 3.5) * 1.3,
        curve_mode=curve,
        base_backdrop=backdrop,
    )
    eopt.max_layers = max(2, eopt.max_layers)
    am = AmOptions(
        canvas_width=_clamp(int(_num(raw, 'canvasWidth', 1080)), 256, 4096),
        canvas_height=_clamp(int(_num(raw, 'canvasHeight', 1080)), 256, 4096),
        bg_color=str(raw.get('bgColor') or '#000000') if len(str(raw.get('bgColor') or '').lstrip('#')) == 6 else '#000000',
        project_title=_text(raw, 'projectTitle', 'AlyaVector'),
        layer_prefix=_text(raw, 'layerPrefix', 'Bentuk', 24),
        duration_ms=_clamp(int(_num(raw, 'durationMs', 2015)), 500, 60000),
        fps=_clamp(int(_num(raw, 'fps', 60)), 15, 120),
        reverse_order=_bool(raw, 'reverseOrder', False),
        pivot_mode='canvas' if raw.get('pivotMode') == 'canvas' else 'layer',
        wrap_in_group=_bool(raw, 'wrapInGroup', False),
        fit_mode='cover' if raw.get('fitMode') == 'cover' else 'contain',
        xml_path_schema='am-property-tag' if raw.get('xmlPathSchema') == 'am-property-tag' else 'am-path-tag',
    )
    echo = dict(traceResolution=trace, maxLayers=max_layers, minArea=eopt.min_area,
                simplification=round(eopt.simplification / 1.3, 3), curveMode=curve, baseBackdrop=backdrop,
                canvasWidth=am.canvas_width, canvasHeight=am.canvas_height, bgColor=am.bg_color,
                projectTitle=am.project_title, layerPrefix=am.layer_prefix, durationMs=am.duration_ms,
                fps=am.fps, reverseOrder=am.reverse_order, pivotMode=am.pivot_mode,
                wrapInGroup=am.wrap_in_group, fitMode=am.fit_mode, xmlPathSchema=am.xml_path_schema,
                engine='python')
    return eopt, am, echo


def load_image(data: bytes):
    Image.MAX_IMAGE_PIXELS = MAX_PIXELS
    try:
        im = ImageOps.exif_transpose(Image.open(io.BytesIO(data)))
        im.load()
    except Exception as exc:
        raise ValueError('Gagal membaca file gambar. Pastikan format PNG, JPG, WebP, atau GIF yang valid.') from exc
    if im.width * im.height > MAX_PIXELS:
        raise ValueError('Resolusi gambar terlalu besar (maks 25 megapiksel).')
    rgba = np.asarray(im.convert('RGBA'))
    alpha = rgba[..., 3]
    rgb = rgba[..., :3].astype(np.float32)
    if alpha.min() < 255:
        a = alpha[..., None].astype(np.float32) / 255.0
        rgb = rgb * a + 255.0 * (1 - a)
    return np.clip(rgb, 0, 255).astype(np.uint8), (alpha if alpha.min() < 128 else None), (im.width, im.height)


def convert_image_bytes(data: bytes, raw_options: dict | None = None) -> dict:
    t0 = time.time()
    raw_options = raw_options or {}
    eopt, am, echo = parse_options(raw_options)
    rgb, alpha, (sw, sh) = load_image(data)
    res = vectorize(rgb, eopt, alpha=alpha)
    geo = layer_geometry(res, eopt, am)
    xml = build_xml(geo, am)

    from .engine import resize_inside, rgb_to_lab
    src = resize_inside(rgb, eopt.trace_resolution)
    de = float(np.linalg.norm(rgb_to_lab(src) - rgb_to_lab(res.region_rgb), axis=2).mean())
    retained = len(res.layers) - (1 if (res.layers and res.layers[0].is_backdrop) else 0)
    total_regions = int(res.stats['regions'])
    stats = dict(
        sourceWidth=sw, sourceHeight=sh, traceWidth=res.width, traceHeight=res.height,
        canvasWidth=am.canvas_width, canvasHeight=am.canvas_height,
        totalDetectedShapes=total_regions, retainedShapes=retained, discardedShapes=max(0, total_regions - retained),
        colorCount=len({l.hex for l in res.layers}), totalVertices=int(res.stats['vertices']),
        xmlByteSize=len(xml.encode('utf-8')), durationMs=int((time.time() - t0) * 1000),
        colorAccuracy=round(max(0.0, 100.0 - de), 2), areaCoverage=100.0,
        hasTransparency=res.has_transparency, engine='python', meanDeltaE=round(de, 3),
    )
    return dict(ok=True, stats=stats, palette=build_palette(res), options=echo, xml=xml, svg=res.svg)
