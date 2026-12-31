# along — Travel Passport reveal (30 s, 4:5). Asset builders: cut-outs of the real app footage, recoloured covers, paper, souvenir stamps.
# Needs numpy, scipy, pillow. Inputs: docs/launch/passport-raw/{a.png,open2.mp4}; logo alpha from scratch (see passport_reveal.py).
import math, os, random
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as ndi

FD = os.path.expanduser("~/Library/Fonts")
def font(w, s): return ImageFont.truetype(f"{FD}/geist-sans-latin-{w}-normal.ttf", int(s))

# ---------- cut-outs from white-background app screenshots ----------
def cutout(rgb, bake=True):
    """RGB screenshot region on a white page -> RGBA object. Neutral grey (the app's own shadow) becomes a real translucent shadow."""
    a = np.asarray(rgb.convert("RGB")).astype(np.float32); mn = a.min(2)
    obj = ((np.abs(a[..., 0] - a[..., 2]) > 8) | (mn < 120))
    obj = ndi.binary_closing(obj, iterations=3)
    lab, n = ndi.label(obj)
    if n > 1: obj = lab == (np.argmax(np.bincount(lab.ravel())[1:]) + 1)
    obj = ndi.binary_fill_holes(obj)
    inner = ndi.binary_erosion(obj, iterations=3)
    idx = ndi.distance_transform_edt(~inner, return_distances=False, return_indices=True)
    near = a[idx[0], idx[1]]
    out = np.where(obj[..., None], a, 0.0)
    fr = obj & ~inner
    out[fr] = near[fr]
    al = np.where(obj, 255.0, np.clip((255 - mn) * 1.5, 0, 255) * 0.7)
    nm = near.min(2); al_f = np.clip((255 - mn) / np.maximum(255 - nm, 25), 0, 1) * 255
    al[fr] = np.maximum(al_f[fr], 235)
    al = np.where(obj & ~fr, 255, al)
    core = ndi.gaussian_filter(ndi.binary_erosion(obj, iterations=2).astype(np.float32), 1.3) * 255
    al = np.where(obj | (al > 0), np.where(obj, core, al), 0)
    return Image.fromarray(np.dstack([out, al]).astype(np.uint8), "RGBA"), obj

def bake_shadow(im, off=(0, 40), blur=46, op=0.6, pad=170):
    w, h = im.size; big = Image.new("RGBA", (w + 2 * pad, h + 2 * pad), (0, 0, 0, 0))
    al = im.getchannel("A"); sh = Image.new("L", big.size, 0); sh.paste(al, (pad + off[0], pad + off[1]))
    k = 4; small = sh.resize((big.width // k, big.height // k), Image.BILINEAR).filter(ImageFilter.GaussianBlur(blur / k))
    sh = small.resize(big.size, Image.BILINEAR).point(lambda v: int(v * op))
    black = Image.new("RGBA", big.size, (0, 0, 0, 255)); black.putalpha(sh)
    big.alpha_composite(black); big.alpha_composite(im, (pad, pad)); return big

def recolor(cover, target, vref=None):
    """Swap the blue leather for another colour, keeping its pebbling and the gold foil."""
    a = np.asarray(cover).astype(np.float32); rgb = a[..., :3]
    m = np.clip((rgb[..., 2] - rgb[..., 0] - 14) / 30, 0, 1) * (a[..., 3] > 0)
    v = rgb.max(2)
    if vref is None: vref = (v * m).sum() / max(m.sum(), 1)
    new = np.array(target, np.float32)[None, None, :] * (v / vref)[..., None]
    out = rgb * (1 - m[..., None]) + np.clip(new, 0, 255) * m[..., None]
    return Image.fromarray(np.dstack([out, a[..., 3]]).astype(np.uint8), "RGBA"), vref

# ---------- ivory page ----------
def make_page(W=2240, H=2800, seed=3):
    rng = np.random.RandomState(seed)
    low = ndi.zoom(rng.randn(H // 40, W // 40), 40, order=3)[:H, :W]
    img = np.zeros((H, W, 3), np.float32) + np.array([242, 234, 217], np.float32)
    img += (low * 2.2)[..., None]
    img += rng.randn(H, W, 1).astype(np.float32) * 2.6
    lay = Image.new("L", (W, H), 0); d = ImageDraw.Draw(lay)
    for _ in range(5200):
        x, y = rng.randint(0, W), rng.randint(0, H); L = rng.randint(14, 56); t = rng.rand() * 6.28
        d.line([x, y, x + math.cos(t) * L, y + math.sin(t) * L], fill=int(rng.randint(14, 44)), width=1)
    fib = np.asarray(lay.filter(ImageFilter.GaussianBlur(.7))).astype(np.float32)
    img -= fib[..., None] * np.array([.5, .55, .7], np.float32)
    # faint topographic contours and a guilloche rosette: understated cartography
    f = ndi.zoom(ndi.gaussian_filter(rng.randn(H // 70, W // 70), 1.6), 70, order=3)[:H, :W]; f = f / np.abs(f).max()
    v = f * 11; lines = (np.abs(v - np.round(v)) < 0.028).astype(np.float32)
    lines = ndi.gaussian_filter(lines, 1.1) * 2.2
    img -= lines[..., None] * np.array([34, 40, 54], np.float32) * 0.5
    ro = Image.new("L", (W, H), 0); d = ImageDraw.Draw(ro)
    for r in range(180, 1500, 26):
        pts = [(W / 2 + (r + 9 * math.sin(14 * th + r * .045)) * math.cos(th), H / 2 + (r + 9 * math.sin(14 * th + r * .045)) * math.sin(th)) for th in np.linspace(0, 6.2832, 360)]
        d.line(pts, fill=60, width=2)
    img -= (np.asarray(ro.filter(ImageFilter.GaussianBlur(1))).astype(np.float32) / 255 * 38)[..., None] * np.array([.55, .7, 1], np.float32)
    x = np.linspace(0, 1, W, dtype=np.float32)[None, :, None]; img *= 1 - 0.07 * np.exp(-x * 26)  # the gutter
    img *= 1 - 0.035 * np.linspace(0, 1, H, dtype=np.float32)[:, None, None]
    return Image.fromarray(np.clip(img, 0, 255).astype(np.uint8), "RGB")

# ---------- souvenir stamps ----------
SZ = 1520  # drawn at 2x, delivered at 760

def shape_mask(kind):
    m = Image.new("L", (SZ, SZ), 0); d = ImageDraw.Draw(m); c = SZ / 2
    def box(w, h): return [c - w / 2, c - h / 2, c + w / 2, c + h / 2]
    if kind == "rect": d.rounded_rectangle(box(1420, 1040), 80, fill=255)
    elif kind == "circle": d.ellipse(box(1200, 1200), fill=255)
    elif kind == "oval": d.ellipse(box(1440, 1000), fill=255)
    elif kind == "stadium": d.rounded_rectangle(box(1440, 900), 450, fill=255)
    elif kind == "arch": d.rectangle([c - 520, c - 100, c + 520, c + 640], fill=255); d.pieslice([c - 520, c - 640, c + 520, c + 440], 180, 360, fill=255); d.rectangle([c - 520, c - 100, c + 520, c + 100], fill=255)
    elif kind == "hexagon": d.polygon([(c - 700, c), (c - 350, c - 560), (c + 350, c - 560), (c + 700, c), (c + 350, c + 560), (c - 350, c + 560)], fill=255)
    elif kind == "octagon":
        r, k = 560, 330; d.polygon([(c - k, c - r), (c + k, c - r), (c + r, c - k), (c + r, c + k), (c + k, c + r), (c - k, c + r), (c - r, c + k), (c - r, c - k)], fill=255)
    return np.asarray(m) > 127

def _cap(d, P, px, py, w, h, fill=0):  # snow cap zig-zag on a peak
    pts = [P(px, py), P(px - w, py + h), P(px - w * .45, py + h * .75), P(px, py + h * 1.1), P(px + w * .45, py + h * .75), P(px + w, py + h)]
    d.polygon(pts, fill=fill)

def ill_mountains(d, P, S):
    d.ellipse([*P(.62, .12), *P(.82, .12 + .2 * (S[0] / S[1]))], fill=255)
    d.polygon([P(.02, .88), P(.36, .18), P(.66, .88)], fill=255); _cap(d, P, .36, .18, .1, .16)
    d.polygon([P(.38, .88), P(.68, .38), P(.98, .88)], fill=255); _cap(d, P, .68, .38, .08, .13)
    for i, v in enumerate((.93, .97)): d.line([P(.04 + i * .1, v), P(.96 - i * .1, v)], fill=255, width=7)
    for bx, by in ((.18, .1), (.26, .16)): d.arc([*P(bx, by), *P(bx + .07, by + .06)], 200, 340, fill=255, width=6)

def ill_coast(d, P, S):
    d.ellipse([*P(.68, .06), *P(.86, .06 + .18 * (S[0] / S[1]))], fill=255)
    d.polygon([P(0, .9), P(0, .42), P(.12, .34), P(.3, .4), P(.5, .56), P(.62, .9)], fill=255)
    for hx, hy in ((.08, .3), (.17, .27), (.26, .34), (.12, .4)):  # village on the cliff
        d.rectangle([*P(hx, hy), *P(hx + .07, hy + .1)], fill=255); d.polygon([P(hx - .01, hy), P(hx + .035, hy - .06), P(hx + .08, hy)], fill=255)
        d.rectangle([*P(hx + .025, hy + .04), *P(hx + .045, hy + .1)], fill=0)
    for i in range(4):
        y = .7 + i * .08; pts = [P(.36 + t * .64, y + .02 * math.sin(t * 12 + i)) for t in np.linspace(0, 1, 40)]; d.line(pts, fill=255, width=7)
    d.polygon([P(.78, .66), P(.78, .36), P(.9, .62)], fill=255); d.polygon([P(.75, .68), P(.93, .68), P(.89, .73), P(.79, .73)], fill=255)

def ill_domes(d, P, S):
    d.pieslice([*P(.28, .1), *P(.72, .1 + .5 * (S[0] / S[1]) * 1.0)], 180, 360, fill=255); d.rectangle([*P(.28, .36), *P(.72, .72)], fill=255)
    d.line([P(.5, .06), P(.5, .14)], fill=255, width=7); d.ellipse([*P(.47, .03), *P(.53, .09)], fill=255)
    for cx in (.2, .8): d.pieslice([*P(cx - .1, .38), *P(cx + .1, .38 + .18 * (S[0] / S[1]))], 180, 360, fill=255); d.rectangle([*P(cx - .1, .47), *P(cx + .1, .72)], fill=255)
    for mx in (.04, .96):
        d.rectangle([*P(mx - .025, .24), *P(mx + .025, .76)], fill=255); d.polygon([P(mx - .04, .24), P(mx, .06), P(mx + .04, .24)], fill=255)
    for ax in (.34, .5, .66): d.pieslice([*P(ax - .05, .5), *P(ax + .05, .62)], 180, 360, fill=0); d.rectangle([*P(ax - .05, .56), *P(ax + .05, .72)], fill=0)
    d.rectangle([*P(.0, .76), *P(1, .8)], fill=255)

def ill_pagoda(d, P, S):
    d.ellipse([*P(.74, .04), *P(.9, .04 + .16 * (S[0] / S[1]))], fill=255)
    for i in range(5):
        y = .14 + i * .15; w = .14 + i * .05
        d.polygon([P(.5 - w - .06, y + .08), P(.5 - w * .6, y), P(.5 + w * .6, y), P(.5 + w + .06, y + .08), P(.5 + w, y + .1), P(.5 - w, y + .1)], fill=255)
        d.rectangle([*P(.5 - w * .55, y + .1), *P(.5 + w * .55, y + .15)], fill=255)
        d.rectangle([*P(.5 - .025, y + .11), *P(.5 + .025, y + .15)], fill=0)
    d.line([P(.5, .02), P(.5, .16)], fill=255, width=8)
    d.polygon([P(.08, .92), P(.1, .6), P(.14, .92)], fill=255); d.polygon([P(.04, .72), P(.1, .5), P(.16, .72)], fill=255)
    d.rectangle([*P(0, .92), *P(1, .95)], fill=255)

def ill_tower(d, P, S):
    d.rectangle([*P(.3, .22), *P(.7, .78)], fill=255)
    for i in range(5): d.rectangle([*P(.3 + i * .1, .14), *P(.3 + i * .1 + .06, .22)], fill=255)
    for cx in (.3, .7): d.rectangle([*P(cx - .06, .3), *P(cx + .06, .78)], fill=255); d.pieslice([*P(cx - .06, .2), *P(cx + .06, .2 + .13 * (S[0] / S[1]))], 180, 360, fill=255)
    for wy in (.38, .54): d.pieslice([*P(.44, wy), *P(.56, wy + .1)], 180, 360, fill=0); d.rectangle([*P(.44, wy + .05), *P(.56, wy + .15)], fill=0)
    d.rectangle([*P(.1, .78), *P(.9, .82)], fill=255)
    for i in range(3):
        y = .87 + i * .05; pts = [P(.0 + t, y + .015 * math.sin(t * 30 + i)) for t in np.linspace(0, 1, 60)]; d.line(pts, fill=255, width=7)
    d.polygon([P(.82, .74), P(.82, .5), P(.93, .72)], fill=255)

def ill_temple(d, P, S):
    for i in range(6):
        w = .42 - i * .06; y = .78 - i * .11
        d.rectangle([*P(.5 - w, y - .11), *P(.5 + w, y)], fill=255)
        for k in range(int(w * 10)): d.rectangle([*P(.5 - w + .03 + k * .09, y - .08), *P(.5 - w + .06 + k * .09, y - .03)], fill=0)
    d.rectangle([*P(.5 - .04, .02), *P(.5 + .04, .1)], fill=255)
    d.pieslice([*P(.42, .6), *P(.58, .6 + .22 * (S[0] / S[1]))], 180, 360, fill=0); d.rectangle([*P(.42, .7), *P(.58, .78)], fill=0)
    for tx in (.04, .96):
        d.line([P(tx, .9), P(tx + (.03 if tx < .5 else -.03), .5)], fill=255, width=9)
        for a in (-60, -20, 20, 60): d.line([P(tx + (.03 if tx < .5 else -.03), .5), P(tx + (.03 if tx < .5 else -.03) + .09 * math.sin(math.radians(a)), .46 + .05 * abs(math.cos(math.radians(a)))*-1 + .08)], fill=255, width=6)
    d.rectangle([*P(0, .78), *P(1, .82)], fill=255)

def ill_skyline(d, P, S):
    d.ellipse([*P(.04, .06), *P(.16, .06 + .12 * (S[0] / S[1]))], fill=255)
    hs = [(.04, .5), (.14, .7), (.26, .42), (.38, .62), (.5, .3), (.62, .56), (.74, .72), (.86, .46)]
    for x, h in hs:
        d.rectangle([*P(x, 1 - h + .0), *P(x + .1, .84)], fill=255)
        for r in range(int(h * 9)):
            for cx in (0.02, 0.06): d.rectangle([*P(x + cx, 1 - h + .04 + r * .055), *P(x + cx + .02, 1 - h + .065 + r * .055)], fill=0)
    d.rectangle([*P(.5 + .04, .18), *P(.5 + .06, .3)], fill=255)
    d.arc([*P(.0, .86), *P(1, 1.5)], 200, 340, fill=255, width=8); d.line([P(0, .88), P(1, .88)], fill=255, width=7)

def ill_lighthouse(d, P, S):
    d.polygon([P(.38, .88), P(.44, .26), P(.56, .26), P(.62, .88)], fill=255)
    for y in (.4, .58, .76): d.rectangle([*P(.3, y), *P(.7, y + .07)], fill=0); d.polygon([P(.4 - .0, y), P(.6, y), P(.62, y + .07), P(.38, y + .07)], fill=0)
    d.rectangle([*P(.4, .16), *P(.6, .26)], fill=255); d.polygon([P(.38, .16), P(.5, .04), P(.62, .16)], fill=255); d.rectangle([*P(.43, .19), *P(.57, .24)], fill=0)
    for a in (-1, 1):
        for k in (-.04, 0, .04): d.line([P(.5 + a * .12, .2), P(.5 + a * .46, .2 + k * 2)], fill=255, width=5)
    for i in range(3):
        y = .9 + i * .045; pts = [P(t, y + .012 * math.sin(t * 28 + i)) for t in np.linspace(0, 1, 60)]; d.line(pts, fill=255, width=7)
    d.polygon([P(.0, .9), P(.0, .72), P(.12, .8), P(.2, .9)], fill=255); d.polygon([P(.8, .9), P(.9, .78), P(1, .72), P(1, .9)], fill=255)

ILL = dict(mountains=ill_mountains, coast=ill_coast, domes=ill_domes, pagoda=ill_pagoda, tower=ill_tower, temple=ill_temple, skyline=ill_skyline, lighthouse=ill_lighthouse)

def make_stamp(spec, seed):
    """-> float32 array in 0..1, 760 square: the stamp's ink at its sharpest."""
    rng = np.random.RandomState(seed)
    M = shape_mask(spec["shape"]); dist = ndi.distance_transform_edt(M)
    T1, G, T2 = 15, 13, 6
    ink = (M & (dist <= T1)) | (M & (dist > T1 + G) & (dist <= T1 + G + T2))
    inner = dist > T1 + G + T2 + 18
    ys, xs = np.where(inner); X0, X1, Y0, Y1 = xs.min(), xs.max(), ys.min(), ys.max()
    # the picture sits in the upper ~58% of the inner shape, the words below
    bh = (Y1 - Y0); bw = (X1 - X0)
    ax0, ax1 = X0 + bw * .12, X1 - bw * .12; ay0, ay1 = Y0 + bh * .17, Y0 + bh * .66
    W_, H_ = ax1 - ax0, ay1 - ay0
    P = lambda u, v: (ax0 + u * W_, ay0 + v * H_)
    lay = Image.new("L", (SZ, SZ), 0); d = ImageDraw.Draw(lay)
    ILL[spec["ill"]](d, P, (W_, H_))
    ink |= (np.asarray(lay) > 127) & inner
    txt = Image.new("L", (SZ, SZ), 0); t = ImageDraw.Draw(txt)
    def chord(y):
        row = np.where(inner[int(np.clip(y, 0, SZ - 1))])[0]; return (row.max() - row.min()) if len(row) else 400
    def line(s, y, w, size, track):
        f = font(w, size)
        while True:
            adv = [f.getlength(ch) + track * size for ch in s]; tot = sum(adv) - track * size
            if tot <= chord(y) * .86 or size < 30: break
            size -= 4; f = font(w, size)
        x = SZ / 2 - tot / 2
        for ch, a in zip(s, adv): t.text((x, y), ch, font=f, fill=255, anchor="lm"); x += a
    line(spec["tag"], Y0 + bh * .1, 600, 40, .3)
    line(spec["city"], Y0 + bh * .765, 700, 118, .08)
    line(spec["dates"], Y0 + bh * .905, 600, 66, .12)
    rule = np.zeros((SZ, SZ), bool); ry = int(Y0 + bh * .835); rule[ry:ry + 6, int(X0 + bw * .2):int(X1 - bw * .2)] = True
    ink |= (np.asarray(txt) > 127) & inner | (rule & inner)
    # wear: a few patches where the rubber did not take, plus pin-prick speckle
    wear = ndi.zoom(ndi.gaussian_filter(rng.randn(SZ // 80, SZ // 80), 1.0), 80, order=3)[:SZ, :SZ]
    wear = wear > 0.9
    spk = rng.rand(SZ, SZ) < 0.012
    ink = ink & ~(wear & (rng.rand(SZ, SZ) < .55)) & ~spk
    a = Image.fromarray((ink * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.6)).resize((760, 760), Image.LANCZOS)
    return np.asarray(a).astype(np.float32) / 255

def make_block(w=860, h=760):
    """The rubber stamp's wooden back, seen from above, with its shadow baked in."""
    pad = 120; im = Image.new("RGBA", (w + 2 * pad, h + 2 * pad), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    sh = Image.new("L", im.size, 0); ImageDraw.Draw(sh).rounded_rectangle([pad, pad + 50, pad + w, pad + h + 50], 70, fill=150)
    im.putalpha(sh.filter(ImageFilter.GaussianBlur(40))); d = ImageDraw.Draw(im)
    g = np.linspace(0, 1, h)[:, None, None]; rs = np.random.RandomState(1)
    grain = ndi.gaussian_filter(rs.randn(h, w), (1.2, 40))[..., None] * 9 + rs.randn(h, 1, 1) * 2.5
    base = np.array([70, 46, 33])[None, None, :] * (1 - g * .45) + np.array([128, 88, 60])[None, None, :] * (1 - g) * .55
    wood = np.repeat(base, w, 1) + grain
    wm = Image.new("L", (w, h), 0); ImageDraw.Draw(wm).rounded_rectangle([0, 0, w - 1, h - 1], 70, fill=255)
    top = Image.fromarray(np.clip(wood, 0, 255).astype(np.uint8)); top.putalpha(wm)
    td = ImageDraw.Draw(top); td.rounded_rectangle([14, 14, w - 15, h - 15], 58, outline=(70, 44, 28, 255), width=5); td.rounded_rectangle([60, 60, w - 61, h - 61], 40, outline=(190, 150, 110, 120), width=3)
    im.alpha_composite(top, (pad, pad)); return im

STAMPS = [
    dict(shape="rect", ill="mountains", tag="ARRIVED", city="MANALI · INDIA", dates="02 NOV 2025", ink=(62, 88, 124), pos=(640, 470), rot=-6),
    dict(shape="circle", ill="coast", tag="ARRIVED", city="AMALFI · ITALY", dates="14–19 JUN 2025", ink=(36, 108, 100), pos=(1600, 820), rot=5),
    dict(shape="arch", ill="domes", tag="ARRIVED", city="ISTANBUL", dates="03–08 SEP 2025", ink=(162, 80, 54), pos=(700, 1230), rot=4),
    dict(shape="hexagon", ill="pagoda", tag="ARRIVED", city="KYOTO · JAPAN", dates="11–16 APR 2025", ink=(116, 60, 104), pos=(1580, 1600), rot=-7),
    dict(shape="oval", ill="tower", tag="ARRIVED", city="LISBON", dates="22–27 MAY 2025", ink=(158, 118, 46), pos=(720, 1980), rot=-3),
    dict(shape="stadium", ill="temple", tag="ARRIVED", city="HAMPI · INDIA", dates="08–10 JAN 2026", ink=(150, 56, 50), pos=(1570, 2240), rot=6),
    dict(shape="rect", ill="skyline", tag="ARRIVED", city="SINGAPORE", dates="19–22 FEB 2026", ink=(46, 66, 112), pos=(1610, 300), rot=4),
    dict(shape="octagon", ill="lighthouse", tag="ARRIVED", city="GOA · INDIA", dates="12–15 MAR 2026", ink=(62, 102, 66), pos=(820, 2560), rot=5),
]
