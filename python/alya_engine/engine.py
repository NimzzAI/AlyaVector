"""Segmentation and geometry core of the AlyaVector Python engine.

Pipeline: Lab conversion, k-means over-segmentation, Ward region merging, interior-pixel colors,
gap-free layer stacking, and sub-pixel contour extraction.
"""
from __future__ import annotations

import heapq
import time
from dataclasses import dataclass, field

import cv2
import numpy as np
from contourpy import LineType, contour_generator


@dataclass
class Options:
    colors: int = 64
    trace_resolution: int = 520
    max_layers: int = 900
    min_area: int = 3
    simplification: float = 0.6
    curve_mode: str = 'bezier'
    err_tol: float = 3.0
    spatial: float = 0.30
    denoise: bool = True
    interior_color: bool = True
    contour_sigma: float = 0.45
    contour_up: int = 3
    corner_deg: float = 52.0
    base_backdrop: bool = True
    grow: int = 1
    init_min_area: int = 14
    mode_passes: int = 0
    strategy: str = 'ward'
    gamma: float = 1.0
    power: float = 2.0


@dataclass
class Layer:
    id: int
    hex: str
    area: int
    loops: list
    vertices: int
    bbox: tuple
    is_backdrop: bool = False
    has_holes: bool = False


@dataclass
class Result:
    layers: list
    svg: str
    width: int
    height: int
    stats: dict
    label_map: np.ndarray = field(default=None, repr=False)
    region_rgb: np.ndarray = field(default=None, repr=False)
    has_transparency: bool = False


def rgb_to_lab(rgb: np.ndarray) -> np.ndarray:
    return cv2.cvtColor(rgb.astype(np.float32) / 255.0, cv2.COLOR_RGB2Lab)


def lab_to_rgb(lab: np.ndarray) -> np.ndarray:
    out = cv2.cvtColor(lab.reshape(-1, 1, 3).astype(np.float32), cv2.COLOR_Lab2RGB).reshape(-1, 3)
    return np.clip(np.rint(out * 255.0), 0, 255).astype(np.uint8)


def resize_inside(rgb: np.ndarray, max_side: int) -> np.ndarray:
    h, w = rgb.shape[:2]
    if max(h, w) <= max_side:
        return rgb
    s = max_side / max(h, w)
    return cv2.resize(rgb, (max(1, round(w * s)), max(1, round(h * s))), interpolation=cv2.INTER_AREA)


def region_stats(reg: np.ndarray, lab: np.ndarray):
    """Area, Lab sums, squared sums and bounding boxes for every region in one vectorized pass."""
    H, W = reg.shape
    R = int(reg.max()) + 1
    flat = reg.ravel()
    area = np.bincount(flat, minlength=R)
    labf = lab.reshape(-1, 3).astype(np.float64)
    sums = np.stack([np.bincount(flat, weights=labf[:, c], minlength=R) for c in range(3)], 1)
    sq = np.bincount(flat, weights=(labf ** 2).sum(1), minlength=R)
    order = np.argsort(flat, kind='stable')
    bounds = np.searchsorted(flat[order], np.arange(R + 1))
    yy, xx = np.divmod(order, W)
    bbox = np.zeros((R, 4), np.int64)
    ne = np.nonzero(area > 0)[0]
    st = bounds[ne]
    bbox[ne, 0] = np.minimum.reduceat(yy, st)[: len(ne)] if len(ne) else 0
    bbox[ne, 1] = np.maximum.reduceat(yy, st)[: len(ne)] + 1 if len(ne) else 0
    bbox[ne, 2] = np.minimum.reduceat(xx, st)[: len(ne)] if len(ne) else 0
    bbox[ne, 3] = np.maximum.reduceat(xx, st)[: len(ne)] + 1 if len(ne) else 0
    return area, sums, sq, bbox

class Segmenter:
    def __init__(self, lab: np.ndarray, lab_seg: np.ndarray, opt: Options):
        self.lab, self.lab_seg, self.opt = lab, lab_seg, opt
        self.H, self.W = lab.shape[:2]
        self.reg = np.zeros((self.H, self.W), np.int32)
        self.area: list[int] = []
        self.sum: list[np.ndarray] = []
        self.sq: list[float] = []
        self.bbox: list[tuple] = []
        self.ver: list[int] = []
        self.dead: set[int] = set()

    def _register(self, rid: int, mask_full_idx=None, crop=None, off=None):
        ys, xs = np.nonzero(crop == rid)
        ys = ys + off[0]
        xs = xs + off[1]
        pix = self.lab[ys, xs]
        a = len(ys)
        s = pix.sum(0, dtype=np.float64)
        q = float((pix.astype(np.float64) ** 2).sum())
        bb = (int(ys.min()), int(ys.max()) + 1, int(xs.min()), int(xs.max()) + 1) if a else (0, 0, 0, 0)
        while len(self.area) <= rid:
            self.area.append(0); self.sum.append(np.zeros(3)); self.sq.append(0.0)
            self.bbox.append((0, 0, 0, 0)); self.ver.append(0)
        self.area[rid], self.sum[rid], self.sq[rid], self.bbox[rid] = a, s, q, bb
        self.ver[rid] += 1

    def register_all(self):
        area, sums, sq, bbox = region_stats(self.reg, self.lab)
        R = len(area)
        self.area = [int(a) for a in area]
        self.sum = [sums[i] for i in range(R)]
        self.sq = [float(q) for q in sq]
        self.bbox = [tuple(int(v) for v in bbox[i]) for i in range(R)]
        self.ver = [0] * R

    def sse(self, rid: int) -> float:
        a = self.area[rid]
        if a == 0:
            return 0.0
        return max(0.0, self.sq[rid] - float(self.sum[rid] @ self.sum[rid]) / a)

    def mean(self, rid: int) -> np.ndarray:
        return self.sum[rid] / max(1, self.area[rid])

    def init_kmeans(self):
        opt = self.opt
        X = self.lab_seg.reshape(-1, 3)
        n = len(X)
        step = max(1, n // 60000)
        k0 = int(max(2, min(opt.colors, 64)))
        crit = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 40, 0.3)
        cv2.setRNGSeed(7)
        _, _, centers = cv2.kmeans(np.ascontiguousarray(X[::step]), k0, None, crit, 3, cv2.KMEANS_PP_CENTERS)
        d = (X ** 2).sum(1)[:, None] - 2 * X @ centers.T + (centers ** 2).sum(1)[None, :]
        cl = d.argmin(1).reshape(self.H, self.W)
        for _ in range(opt.mode_passes):
            votes = np.stack([cv2.boxFilter((cl == c).astype(np.float32), -1, (3, 3), normalize=False,
                                            borderType=cv2.BORDER_REPLICATE) for c in range(k0)], 0)
            cl = votes.argmax(0)
        nxt = 0
        for c in range(k0):
            m = (cl == c).astype(np.uint8)
            if not m.any():
                continue
            cnt, cc = cv2.connectedComponents(m, connectivity=4)
            sel = cc > 0
            self.reg[sel] = cc[sel] - 1 + nxt
            nxt += cnt - 1
        self.register_all()
        self.absorb_small(opt.init_min_area)
        return nxt

    def split(self, r: int) -> bool:
        opt = self.opt
        y0, y1, x0, x1 = self.bbox[r]
        cy0, cy1, cx0, cx1 = max(0, y0 - 1), min(self.H, y1 + 1), max(0, x0 - 1), min(self.W, x1 + 1)
        crop = self.reg[cy0:cy1, cx0:cx1]
        pm = crop == r
        ys, xs = np.nonzero(pm)
        if len(ys) < 2 * opt.min_area:
            return False
        feats = np.column_stack([
            self.lab_seg[ys + cy0, xs + cx0],
            opt.spatial * (xs + cx0), opt.spatial * (ys + cy0),
        ]).astype(np.float32)
        crit = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 25, 0.4)
        cv2.setRNGSeed(11 + r)
        _, lbl, _ = cv2.kmeans(feats, 2, None, crit, 2, cv2.KMEANS_PP_CENTERS)
        lbl = lbl.ravel()
        if lbl.min() == lbl.max():
            return False
        comps = []
        for c in (0, 1):
            cm = np.zeros(pm.shape, np.uint8)
            sel = lbl == c
            cm[ys[sel], xs[sel]] = 1
            cnt, cc = cv2.connectedComponents(cm, connectivity=4)
            for k in range(1, cnt):
                comps.append(cc == k)
        sizes = [int(c.sum()) for c in comps]
        big = [i for i, s in enumerate(sizes) if s >= opt.min_area]
        if len(big) < 2:
            return False
        big.sort(key=lambda i: -sizes[i])
        newids = [r]
        for i in big[1:]:
            nid = len(self.area)
            self.area.append(0); self.sum.append(np.zeros(3)); self.sq.append(0.0)
            self.bbox.append((0, 0, 0, 0)); self.ver.append(0)
            crop[comps[i]] = nid
            newids.append(nid)
        small = [i for i in range(len(comps)) if i not in big]
        touched = set(newids)
        for i in small:
            m = comps[i]
            ring = cv2.dilate(m.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool) & ~m
            labs = np.unique(crop[ring])
            labs = [int(l) for l in labs]
            if not labs:
                continue
            col = self.lab[m.nonzero()[0] + cy0, m.nonzero()[1] + cx0].mean(0)
            best, bd = labs[0], 1e18
            for l in labs:
                if l == r and l not in newids:
                    continue
                mm = crop == l
                if not mm.any():
                    continue
                mu = self.lab[mm.nonzero()[0] + cy0, mm.nonzero()[1] + cx0].mean(0)
                dd = float(((mu - col) ** 2).sum())
                if dd < bd:
                    best, bd = l, dd
            crop[m] = best
            touched.add(best)
        for rid in touched:
            self._register(rid, crop=self.reg, off=(0, 0)) if rid not in newids else self._register(rid, crop=crop, off=(cy0, cx0))
        return True

    def run(self):
        opt = self.opt
        nreg = self.init_kmeans()
        alive = [r for r in range(nreg) if self.area[r] > 0]
        heap = [(-self.sse(r), r, self.ver[r]) for r in alive]
        heapq.heapify(heap)
        count = len(alive)
        while heap and count < opt.max_layers:
            negs, r, v = heapq.heappop(heap)
            if v != self.ver[r] or r in self.dead:
                continue
            a = self.area[r]
            if a < 2 * opt.min_area or self.sse(r) / a < opt.err_tol:
                self.dead.add(r)
                continue
            before = len(self.area)
            if not self.split(r):
                self.dead.add(r)
                continue
            added = len(self.area) - before
            count += added
            for rid in [r] + list(range(before, len(self.area))):
                heapq.heappush(heap, (-self.sse(rid), rid, self.ver[rid]))
        return self.reg

    def absorb_small(self, min_area: int):
        ids = [r for r in range(len(self.area)) if 0 < self.area[r] < min_area]
        for r in sorted(ids, key=lambda r: self.area[r]):
            if self.area[r] == 0 or self.area[r] >= min_area:
                continue
            y0, y1, x0, x1 = self.bbox[r]
            cy0, cy1, cx0, cx1 = max(0, y0 - 1), min(self.H, y1 + 1), max(0, x0 - 1), min(self.W, x1 + 1)
            crop = self.reg[cy0:cy1, cx0:cx1]
            m = crop == r
            if not m.any():
                self.area[r] = 0
                continue
            ring = cv2.dilate(m.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool) & ~m
            labs = [int(l) for l in np.unique(crop[ring]) if self.area[int(l)] > 0 and int(l) != r]
            if not labs:
                continue
            mu = self.mean(r)
            best = min(labs, key=lambda l: float(((self.mean(l) - mu) ** 2).sum()))
            crop[m] = best
            self.area[best] += self.area[r]
            self.sum[best] = self.sum[best] + self.sum[r]
            self.sq[best] += self.sq[r]
            b, a = self.bbox[best], self.bbox[r]
            self.bbox[best] = (min(b[0], a[0]), max(b[1], a[1]), min(b[2], a[2]), max(b[3], a[3]))
            self.area[r] = 0


def ward_merge(reg: np.ndarray, lab: np.ndarray, target: int, gamma: float, power: float) -> np.ndarray:
    """Merge adjacent regions by a Ward-like cost in Lab space until `target` regions remain."""
    H, W = reg.shape
    ids, inv = np.unique(reg.ravel(), return_inverse=True)
    reg = inv.reshape(H, W).astype(np.int32)
    R = len(ids)
    if R <= target:
        return reg
    flat = reg.ravel()
    labf = lab.reshape(-1, 3).astype(np.float64)
    n = np.bincount(flat, minlength=R).astype(np.float64)
    mu = np.stack([np.bincount(flat, weights=labf[:, c], minlength=R) for c in range(3)], 1) / n[:, None]

    pairs = []
    a, b = reg[:, :-1].ravel(), reg[:, 1:].ravel()
    m = a != b
    pairs.append(np.stack([np.minimum(a[m], b[m]), np.maximum(a[m], b[m])], 1))
    a, b = reg[:-1, :].ravel(), reg[1:, :].ravel()
    m = a != b
    pairs.append(np.stack([np.minimum(a[m], b[m]), np.maximum(a[m], b[m])], 1))
    pr = np.concatenate(pairs, 0)
    key = pr[:, 0].astype(np.int64) * R + pr[:, 1]
    uk = np.unique(key)
    nbr = [set() for _ in range(R)]
    for k in uk.tolist():
        i, j = divmod(k, R)
        nbr[i].add(j)
        nbr[j].add(i)

    def cost(i, j):
        ne = n[i] * n[j] / (n[i] + n[j])
        d2 = float(((mu[i] - mu[j]) ** 2).sum())
        return (ne ** gamma) * (d2 ** (power / 2.0))

    ver = np.zeros(R, np.int64)
    parent = np.arange(R)
    heap = [(cost(int(k // R), int(k % R)), int(k // R), int(k % R), 0, 0) for k in uk.tolist()]
    heapq.heapify(heap)
    alive = R
    while heap and alive > target:
        c, i, j, vi, vj = heapq.heappop(heap)
        if ver[i] != vi or ver[j] != vj or parent[i] != i or parent[j] != j:
            continue
        tot = n[i] + n[j]
        mu[i] = (mu[i] * n[i] + mu[j] * n[j]) / tot
        n[i] = tot
        parent[j] = i
        ver[i] += 1
        ver[j] += 1
        for k in nbr[j]:
            if k == i:
                continue
            nbr[k].discard(j)
            nbr[k].add(i)
            nbr[i].add(k)
        nbr[i].discard(j)
        nbr[i].discard(i)
        nbr[j] = set()
        alive -= 1
        for k in nbr[i]:
            lo, hi = (i, k) if i < k else (k, i)
            heapq.heappush(heap, (cost(lo, hi), lo, hi, int(ver[lo]), int(ver[hi])))
    root = np.arange(R)
    for x in range(R):
        r = x
        while parent[r] != r:
            r = parent[r]
        root[x] = r
    _, comp = np.unique(root, return_inverse=True)
    return comp[reg].astype(np.int32)


_CROSS = cv2.getStructuringElement(cv2.MORPH_CROSS, (3, 3))


def _fill_holes(m: np.ndarray) -> np.ndarray:
    p = np.pad(m.astype(np.uint8), 1)
    inv = (1 - p).astype(np.uint8)
    ff = inv.copy()
    mask = np.zeros((p.shape[0] + 2, p.shape[1] + 2), np.uint8)
    cv2.floodFill(ff, mask, (0, 0), 2)
    return (ff != 2)[1:-1, 1:-1]


def _contours_subpixel(M: np.ndarray, ox: float, oy: float, W: int, H: int, opt: Options):
    """Return closed polygons (image space) for a boolean mask using a cubic-upsampled iso-line."""
    pad = 3
    f = np.pad(np.pad(M.astype(np.float32), 2, mode='edge'), 1, mode='constant', constant_values=0.0)
    if opt.contour_sigma > 0:
        f = cv2.GaussianBlur(f, (0, 0), opt.contour_sigma)
    s = opt.contour_up
    up = cv2.resize(f, None, fx=s, fy=s, interpolation=cv2.INTER_CUBIC)
    gen = contour_generator(z=up.astype(np.float64), line_type=LineType.Separate)
    out = []
    for ln in gen.lines(0.5):
        if len(ln) < 4:
            continue
        pts = np.empty_like(ln)
        pts[:, 0] = (ln[:, 0] + 0.5) / s - pad + ox
        pts[:, 1] = (ln[:, 1] + 0.5) / s - pad + oy
        pts[:, 0] = np.clip(pts[:, 0], 0, W)
        pts[:, 1] = np.clip(pts[:, 1], 0, H)
        out.append(pts[:-1] if np.allclose(pts[0], pts[-1]) else pts)
    return out


def _simplify(pts: np.ndarray, eps: float) -> np.ndarray:
    """Douglas-Peucker simplification. Loops that collapse below 3 points are retried with a smaller tolerance
    instead of falling back to the dense contour.
    """
    if len(pts) <= 3:
        return pts
    src = pts.astype(np.float32).reshape(-1, 1, 2)
    e = eps
    for _ in range(4):
        ap = cv2.approxPolyDP(src, e, True).reshape(-1, 2)
        if len(ap) >= 3:
            return ap
        e *= 0.5
    idx = np.linspace(0, len(pts), 4, endpoint=False).astype(int)
    return pts[idx]


def fmt_svg(v: float) -> str:
    r = round(v * 100) / 100
    if abs(r) < 1e-4:
        return '0'
    return f'{r:.2f}'.rstrip('0').rstrip('.')


def fmt_am(v: float) -> str:
    """Alight Motion number format: always includes a decimal point (for example 100.0, -49.38)."""
    r = round(v * 100) / 100
    if abs(r) < 1e-4:
        return '0.0'
    return f'{int(r)}.0' if r == int(r) else repr(r)


def build_path(loops, curve_mode: str, corner_deg: float, scale: float = 1.0, ox: float = 0.0,
               oy: float = 0.0, am: bool = False) -> str:
    """Build a path string from loops with the affine transform x*scale+ox.

    am=False gives SVG output; am=True gives Alight Motion output (no separators between segments, polygons closed with an explicit L before Z).
    """
    num = fmt_am if am else fmt_svg
    sep = '' if am else ' '
    zed = 'Z' if am else ' Z'
    cos_corner = np.cos(np.radians(corner_deg))
    parts = []
    for P0 in loops:
        P = np.column_stack([P0[:, 0] * scale + ox, P0[:, 1] * scale + oy])
        n = len(P)
        if curve_mode == 'polygon' or n < 4:
            d = f'M {num(P[0, 0])} {num(P[0, 1])}'
            for i in range(1, n):
                d += f'{sep}L {num(P[i, 0])} {num(P[i, 1])}'
            if am:
                d += f'{sep}L {num(P[0, 0])} {num(P[0, 1])}'
            parts.append(d + zed)
            continue
        prev, nxt = np.roll(P, 1, axis=0), np.roll(P, -1, axis=0)
        d_in, d_out = P - prev, nxt - P
        l_in = np.linalg.norm(d_in, axis=1) + 1e-9
        l_out = np.linalg.norm(d_out, axis=1) + 1e-9
        corner = (d_in * d_out).sum(1) / (l_in * l_out) < cos_corner
        tdir = nxt - prev
        tdir = tdir / (np.linalg.norm(tdir, axis=1, keepdims=True) + 1e-9)
        c_out = P + tdir * (l_out / 3.0)[:, None]
        c_in_next = np.roll(P - tdir * (l_in / 3.0)[:, None], -1, axis=0)
        c_out[corner] = (P + d_out / 3.0)[corner]
        cn = np.roll(corner, -1)
        c_in_next[cn] = (nxt - d_out / 3.0)[cn]
        d = f'M {num(P[0, 0])} {num(P[0, 1])}'
        for i in range(n):
            j = (i + 1) % n
            d += (f'{sep}C {num(c_out[i, 0])} {num(c_out[i, 1])} {num(c_in_next[i, 0])} {num(c_in_next[i, 1])} '
                  f'{num(P[j, 0])} {num(P[j, 1])}')
        parts.append(d + zed)
    return ' '.join(parts)


def build_svg(layers, W: int, H: int, opt: 'Options') -> str:
    rows = [f'  <path d="{build_path(l.loops, opt.curve_mode, opt.corner_deg)}" fill="{l.hex}" fill-rule="evenodd" />'
            for l in layers]
    return '\n'.join(
        ['<?xml version="1.0" encoding="UTF-8"?>',
         f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">']
        + rows + ['</svg>'])


def vectorize(rgb: np.ndarray, opt: Options | None = None, reg_override: np.ndarray | None = None,
              alpha: np.ndarray | None = None) -> Result:
    t0 = time.time()
    opt = opt or Options()
    rgb = resize_inside(np.ascontiguousarray(rgb), opt.trace_resolution)
    transparent = None
    if alpha is not None:
        a = cv2.resize(np.ascontiguousarray(alpha), (rgb.shape[1], rgb.shape[0]), interpolation=cv2.INTER_AREA)
        transparent = a < 128
        if not transparent.any():
            transparent = None
    H, W = rgb.shape[:2]
    lab = rgb_to_lab(rgb)
    seg_src = cv2.bilateralFilter(rgb, 5, 18, 3) if opt.denoise else rgb
    lab_seg = rgb_to_lab(seg_src)

    S = Segmenter(lab, lab_seg, opt)
    if reg_override is not None:
        S.reg = reg_override
        S.register_all()
        reg = reg_override
    elif opt.strategy == 'ward':
        S.init_kmeans()
        S.absorb_small(opt.min_area)
        reg = ward_merge(S.reg, lab, opt.max_layers, opt.gamma, opt.power)
        S = Segmenter(lab, lab_seg, opt)
        S.reg = reg
        S.register_all()
    else:
        S.run()
        S.absorb_small(opt.min_area)
        reg = S.reg

    ids = np.array([r for r in range(len(S.area)) if S.area[r] > 0])
    remap = -np.ones(len(S.area), np.int32)
    remap[ids] = np.arange(len(ids))
    reg = remap[reg]
    nreg = len(ids)
    area = np.bincount(reg.ravel(), minlength=nreg)

    flat = reg.ravel()
    _, _, _, bbox = region_stats(reg, lab)

    interior = np.ones((H, W), bool)
    if opt.interior_color:
        a = reg
        interior = np.zeros((H, W), bool)
        interior[1:-1, 1:-1] = (
            (a[1:-1, 1:-1] == a[:-2, 1:-1]) & (a[1:-1, 1:-1] == a[2:, 1:-1])
            & (a[1:-1, 1:-1] == a[1:-1, :-2]) & (a[1:-1, 1:-1] == a[1:-1, 2:])
        )
    lab_flat = lab.reshape(-1, 3)
    cnt_all = np.maximum(area, 1)
    sum_all = np.stack([np.bincount(flat, weights=lab_flat[:, c], minlength=nreg) for c in range(3)], 1)
    mean_all = sum_all / cnt_all[:, None]
    iflat = interior.ravel()
    ci = np.bincount(flat[iflat], minlength=nreg)
    sum_i = np.stack([np.bincount(flat[iflat], weights=lab_flat[iflat, c], minlength=nreg) for c in range(3)], 1)
    mean_i = sum_i / np.maximum(ci, 1)[:, None]
    use_i = ci >= np.maximum(3, 0.2 * area)
    mean_lab = np.where(use_i[:, None], mean_i, mean_all) if opt.interior_color else mean_all
    colors = lab_to_rgb(mean_lab)

    enc_area = np.zeros(nreg, np.int64)
    enc_masks_cache = {}
    for r in range(nreg):
        y0, y1, x0, x1 = bbox[r]
        m = reg[y0:y1, x0:x1] == r
        enc = _fill_holes(m)
        enc_area[r] = int(enc.sum())
    paint = np.lexsort((np.arange(nreg), -area, -enc_area))
    rank = np.empty(nreg, np.int32)
    rank[paint] = np.arange(nreg)
    rankmap = rank[reg]

    layers: list[Layer] = []
    total_v = 0
    g = opt.grow
    skip = np.zeros(nreg, bool)
    if transparent is not None:
        frac = np.bincount(flat, weights=transparent.ravel().astype(np.float64), minlength=nreg) / np.maximum(1, area)
        skip = frac > 0.5
    if opt.base_backdrop and transparent is None:
        big = paint[0]
        hexc = '#%02x%02x%02x' % tuple(colors[big])
        layers.append(Layer(0, hexc, W * H, [np.array([[0, 0], [W, 0], [W, H], [0, H]], np.float64)], 4,
                            (0, 0, W, H), True))
    for r in paint:
        if skip[r]:
            continue
        y0, y1, x0, x1 = bbox[r]
        my0, my1, mx0, mx1 = max(0, y0 - g - 1), min(H, y1 + g + 1), max(0, x0 - g - 1), min(W, x1 + g + 1)
        crop = reg[my0:my1, mx0:mx1]
        m = crop == r
        enc = _fill_holes(m)
        if g > 0:
            later = (rankmap[my0:my1, mx0:mx1] > rank[r]) & ~skip[reg[my0:my1, mx0:mx1]]
            grow = enc.astype(np.uint8)
            for _ in range(g):
                grow = cv2.dilate(grow, _CROSS)
            M = enc | (grow.astype(bool) & later)
        else:
            M = enc
        loops = _contours_subpixel(M, mx0, my0, W, H, opt)
        loops = [_simplify(p, opt.simplification) for p in loops]
        loops = [p for p in loops if len(p) >= 3]
        if not loops:
            continue
        nv = int(sum(len(p) for p in loops))
        allp = np.concatenate(loops, 0)
        bb = (float(allp[:, 0].min()), float(allp[:, 1].min()), float(allp[:, 0].max()), float(allp[:, 1].max()))
        hexc = '#%02x%02x%02x' % tuple(colors[r])
        layers.append(Layer(len(layers), hexc, int(area[r]), loops, nv, bb, False, len(loops) > 1))
        total_v += nv

    svg = build_svg(layers, W, H, opt)
    stats = dict(width=W, height=H, regions=nreg, layers=len(layers), vertices=total_v,
                 ms=int((time.time() - t0) * 1000))
    return Result(layers, svg, W, H, stats, reg, colors[reg], transparent is not None)
