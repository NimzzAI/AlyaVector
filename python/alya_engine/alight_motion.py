"""Alight Motion 5.0 XML builder. Output matches the TypeScript engine (pivot-relative paths, <shape> with fillColor and path)."""
from __future__ import annotations

import datetime as _dt
from dataclasses import dataclass, asdict

import numpy as np

from .engine import Options, Result, build_path, fmt_am

BASE_SHAPE_ID = 9971397250000


@dataclass
class AmOptions:
    canvas_width: int = 1080
    canvas_height: int = 1080
    bg_color: str = '#000000'
    project_title: str = 'AlyaVector'
    layer_prefix: str = 'Bentuk'
    duration_ms: int = 2015
    fps: int = 60
    reverse_order: bool = False
    pivot_mode: str = 'layer'
    wrap_in_group: bool = False
    fit_mode: str = 'contain'
    xml_path_schema: str = 'am-path-tag'


def _esc(s: str) -> str:
    return (s.replace('&', '&amp;').replace('"', '&quot;').replace("'", '&apos;')
            .replace('<', '&lt;').replace('>', '&gt;'))


def _f6(n: float) -> str:
    return f'{0.0 if abs(n) < 1e-6 else n:.6f}'


def _am_hex(hex_rgb: str) -> str:
    return '#ff' + hex_rgb.lstrip('#').lower()


def _stamp(d: _dt.datetime) -> str:
    h12 = d.hour % 12 or 12
    return f"{d:%Y-%m-%d} {h12:02d}:{d:%M} {'PM' if d.hour >= 12 else 'AM'}"


def layer_geometry(res: Result, eopt: Options, am: AmOptions):
    """Compute amPath, pivot location, id and label for every layer."""
    tw, th = res.width, res.height
    scale_x, scale_y = am.canvas_width / tw, am.canvas_height / th
    scale = max(scale_x, scale_y) if am.fit_mode == 'cover' else min(scale_x, scale_y)
    mw, mh = tw * scale, th * scale
    ox, oy = (am.canvas_width - mw) * 0.5, (am.canvas_height - mh) * 0.5
    out = []
    for i, l in enumerate(res.layers):
        num = i + 1
        if l.is_backdrop:
            hw, hh = mw * 0.5, mh * 0.5
            n = fmt_am
            am_path = (f'M {n(-hw)} {n(-hh)}L {n(hw)} {n(-hh)}L {n(hw)} {n(hh)}L {n(-hw)} {n(hh)}'
                       f'L {n(-hw)} {n(-hh)}Z')
            lx, ly = am.canvas_width * 0.5, am.canvas_height * 0.5
            label = f'{am.layer_prefix} 1 (Dasar)'
        else:
            minx, miny, maxx, maxy = l.bbox
            if am.pivot_mode == 'layer':
                lx = ox + (minx + maxx) * 0.5 * scale
                ly = oy + (miny + maxy) * 0.5 * scale
            else:
                lx, ly = am.canvas_width * 0.5, am.canvas_height * 0.5
            am_path = build_path(l.loops, eopt.curve_mode, eopt.corner_deg, scale, ox - lx, oy - ly, am=True)
            label = f'{am.layer_prefix} {num}'
        out.append(dict(id=BASE_SHAPE_ID + num, label=label, am_hex=_am_hex(l.hex), am_path=am_path, lx=lx, ly=ly))
    return out


def build_xml(geo: list, am: AmOptions, now: _dt.datetime | None = None) -> str:
    now = now or _dt.datetime.now()
    ordered = list(reversed(geo)) if am.reverse_order else geo
    title = _esc(am.project_title or 'AlyaVector')
    bg = ('#' + 'ff' + am.bg_color.lstrip('#').lower()) if len(am.bg_color.lstrip('#')) == 6 else '#ff000000'
    ms = int(now.timestamp() * 1000)
    header = '\n'.join([
        "<?xml version='1.0' encoding='UTF-8' ?><!--",
        'Created by Alight Motion (http://alightmotion.com)',
        f'Exported: {_stamp(now)}',
        '5.0.273.1028425 (1028425)',
        '2d5c0f8 (20 Mei 2026 04.16.19)',
        '-->'])

    def scene_attrs(bgcolor):
        return (f'width="{am.canvas_width}" height="{am.canvas_height}" exportWidth="{am.canvas_width}" '
                f'exportHeight="{am.canvas_height}" precompose="dynamicResolution" bgcolor="{bgcolor}" '
                f'totalTime="{am.duration_ms}" fps="{am.fps}" modifiedTime="{ms}" amver="1028425" ffver="106" '
                f'am="com.alightcreative.motion/5.0.273.1028425" amplatform="android" retime="freeze" '
                f'retimeAdaptFPS="false"')

    blocks = []
    for g in ordered:
        path_el = (f'    <property name="path" type="path" value="{g["am_path"]}" />'
                   if am.xml_path_schema == 'am-property-tag' else f'    <path d="{g["am_path"]}" />')
        blocks.append('\n'.join([
            f'  <shape id="{g["id"]}" label="{_esc(g["label"])}" startTime="0" endTime="{am.duration_ms}" '
            f'fillType="color" mediaFillMode="fill">',
            '    <transform>',
            f'      <location value="{_f6(g["lx"])},{_f6(g["ly"])},0.000000" />',
            '    </transform>',
            f'    <fillColor value="{g["am_hex"]}" />',
            path_el,
            '  </shape>']))

    if am.wrap_in_group:
        ind = '\n'.join('\n'.join('    ' + ln for ln in b.split('\n')) for b in blocks)
        return '\n'.join([
            header, f'<scene title="{title}" {scene_attrs(bg)}>',
            f'  <embedScene id="9971397299999" label="{title} (Grup)" startTime="0" endTime="{am.duration_ms}" '
            f'inTime="0" outTime="{am.duration_ms}">',
            '    <transform>',
            f'      <location value="{_f6(am.canvas_width / 2)},{_f6(am.canvas_height / 2)},0.000000" />',
            '    </transform>',
            f'    <scene title="{title} Group" {scene_attrs("#00000000")}>',
            ind, '    </scene>', '  </embedScene>', '</scene>'])
    return '\n'.join([header, f'<scene title="{title}" {scene_attrs(bg)}>', *blocks, '</scene>'])


def build_palette(res: Result):
    agg = {}
    for l in res.layers:
        e = agg.setdefault(l.hex, dict(pixelCount=0, layerCount=0))
        e['pixelCount'] += l.area
        e['layerCount'] += 1
    total = max(1, sum(e['pixelCount'] for e in agg.values()))
    rows = []
    for idx, (hx, e) in enumerate(sorted(agg.items(), key=lambda kv: -kv[1]['pixelCount'])):
        r, g, b = (int(hx[i:i + 2], 16) for i in (1, 3, 5))
        rows.append(dict(index=idx, r=r, g=g, b=b, hex=hx, amHex=_am_hex(hx), pixelCount=e['pixelCount'],
                         percentage=round(e['pixelCount'] / total * 100, 3), layerCount=e['layerCount']))
    return rows
