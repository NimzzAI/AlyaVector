import base64
import io
import json
import threading
import urllib.request
import xml.etree.ElementTree as ET
from http.server import ThreadingHTTPServer

import cv2
import numpy as np
import pytest
from PIL import Image

from alya_engine import Options, convert_image_bytes, vectorize
from alya_engine.api import parse_options
from alya_engine import service
from helpers import mean_abs_diff, render_svg


def synthetic(w=160, h=120):
    img = np.zeros((h, w, 3), np.uint8)
    for x in range(w):
        img[:, x] = (40 + x // 2, 90, 160 - x // 3)
    cv2.rectangle(img, (0, 0), (50, 40), (220, 40, 40), -1)
    cv2.rectangle(img, (w - 45, h - 35), (w - 1, h - 1), (30, 200, 80), -1)
    cv2.circle(img, (80, 60), 22, (250, 220, 40), -1)
    cv2.line(img, (10, 100), (150, 70), (10, 10, 10), 1)
    return img


def png_bytes(arr, mode='RGB'):
    buf = io.BytesIO()
    Image.fromarray(arr, mode).save(buf, 'PNG')
    return buf.getvalue()


def test_synthetic_image_accuracy():
    img = synthetic()
    res = vectorize(img, Options(trace_resolution=800, max_layers=60))
    out = render_svg(res.svg, img.shape[1], img.shape[0])
    assert mean_abs_diff(img, out) < 6.0
    assert len(res.layers) <= 61


def test_border_touching_region_has_no_wedge_regression():
    img = synthetic()
    res = vectorize(img, Options(trace_resolution=800, max_layers=60))
    out = render_svg(res.svg, img.shape[1], img.shape[0])
    for (y0, y1, x0, x1) in [(0, 30, 0, 40), (img.shape[0] - 25, img.shape[0] - 2, img.shape[1] - 35, img.shape[1] - 2)]:
        assert mean_abs_diff(img[y0:y1, x0:x1], out[y0:y1, x0:x1]) < 4.0
    assert (out.sum(2) == 0).mean() < 0.01


def test_one_pixel_line_survives():
    img = synthetic()
    res = vectorize(img, Options(trace_resolution=800, max_layers=80))
    out = render_svg(res.svg, img.shape[1], img.shape[0])
    row = 85
    assert out[row - 3:row + 3, 80].min() < 120


def test_polygon_and_bezier_paths():
    img = synthetic()
    for mode in ('bezier', 'polygon'):
        res = vectorize(img, Options(trace_resolution=800, max_layers=40, curve_mode=mode))
        assert '<path' in res.svg
        assert ('C ' in res.svg) == (mode == 'bezier')


def test_options_mapped_from_ts_api_names():
    eopt, am, echo = parse_options(dict(maxLayers=500, traceResolution=9999, curveMode='polygon',
                                        canvasWidth=720, canvasHeight=1280, wrapInGroup='true'))
    assert eopt.trace_resolution == 800 and eopt.max_layers == 499 and eopt.curve_mode == 'polygon'
    assert (am.canvas_width, am.canvas_height, am.wrap_in_group) == (720, 1280, True)
    assert echo['engine'] == 'python'


def test_api_response_and_alight_motion_xml_valid():
    img = synthetic()
    r = convert_image_bytes(png_bytes(img), dict(maxLayers=50, traceResolution=400, projectTitle='Test & <ok>'))
    assert r['ok'] and r['stats']['engine'] == 'python'
    for k in ('stats', 'palette', 'options', 'xml', 'svg'):
        assert k in r
    root = ET.fromstring(r['xml'].split('-->', 1)[1])
    shapes = root.findall('shape')
    assert len(shapes) == r['stats']['retainedShapes'] + 1
    assert len({s.get('id') for s in shapes}) == len(shapes)
    assert shapes[0].get('label').endswith('(Dasar)')
    for s in shapes:
        assert s.find('fillColor').get('value').startswith('#ff')
        d = s.find('path').get('d')
        assert d.startswith('M ') and d.rstrip().endswith('Z')
    assert root.get('title') == 'Test & <ok>'


def test_property_tag_schema_and_group():
    img = synthetic()
    r = convert_image_bytes(png_bytes(img), dict(maxLayers=20, xmlPathSchema='am-property-tag', wrapInGroup=True))
    assert '<property name="path" type="path"' in r['xml'] and '<embedScene' in r['xml']
    ET.fromstring(r['xml'].split('-->', 1)[1])


def test_reverse_order_flips_shape_stack():
    img = synthetic()
    a = convert_image_bytes(png_bytes(img), dict(maxLayers=20))
    b = convert_image_bytes(png_bytes(img), dict(maxLayers=20, reverseOrder=True))
    ids = lambda r: [s.get('id') for s in ET.fromstring(r['xml'].split('-->', 1)[1]).findall('shape')]
    assert ids(a) == ids(b)[::-1]


def test_transparent_png_keeps_empty_area():
    img = synthetic()
    rgba = np.dstack([img, np.full(img.shape[:2], 255, np.uint8)])
    rgba[:, 100:] = (0, 0, 0, 0)
    r = convert_image_bytes(png_bytes(rgba, 'RGBA'), dict(maxLayers=60, traceResolution=800))
    assert r['stats']['hasTransparency'] is True
    assert '(Dasar)' not in r['xml']
    out = render_svg(r['svg'], img.shape[1], img.shape[0])
    assert (out[:, 110:].sum(2) == 0).mean() > 0.95


def test_invalid_image_raises_value_error():
    with pytest.raises(ValueError):
        convert_image_bytes(b'bukan gambar')


def test_http_service():
    srv = ThreadingHTTPServer(('127.0.0.1', 0), service.Handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{srv.server_address[1]}'
    try:
        assert json.load(urllib.request.urlopen(base + '/health'))['engine'] == 'python'
        body = json.dumps(dict(imageBase64='data:image/png;base64,' + base64.b64encode(png_bytes(synthetic())).decode(),
                               options=dict(maxLayers=30))).encode()
        req = urllib.request.Request(base + '/convert', body, {'Content-Type': 'application/json'})
        data = json.load(urllib.request.urlopen(req))
        assert data['ok'] and data['stats']['engine'] == 'python'
        bad = urllib.request.Request(base + '/convert', json.dumps(dict(imageBase64='')).encode(),
                                     {'Content-Type': 'application/json'})
        with pytest.raises(urllib.error.HTTPError) as e:
            urllib.request.urlopen(bad)
        assert e.value.code == 400
    finally:
        srv.shutdown()


def test_file_size_does_not_grow_with_tolerance():
    rng = np.random.default_rng(3)
    img = (rng.random((140, 140, 3)) * 255).astype(np.uint8)
    img = cv2.GaussianBlur(img, (0, 0), 1.2)
    verts = [vectorize(img, Options(trace_resolution=800, max_layers=400, simplification=e)).stats['vertices']
             for e in (0.4, 1.0, 2.0, 3.5)]
    assert verts == sorted(verts, reverse=True), verts
