# along — Travel Passport reveal, 30 s, 1080x1350 (4:5), 30 fps. Every frame is composed with PIL + numpy; the app shots are the real
# simulator footage (docs/launch/passport-raw). Usage:  python scripts/passport_reveal.py still 1.0 5.0 ...  |  video out.mp4
# Needs SCRATCH (dir with logo_alpha.png and fr/f*.png, see below), numpy, scipy, pillow.
import sys, os, math, subprocess, glob
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops
from scipy import ndimage as ndi
import passport_assets as A

W, H, FPS, DUR = 1080, 1350, 30, 30.0
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
RAW = f"{ROOT}/docs/launch/passport-raw"
SCRATCH = os.environ.get("SCRATCH", "/private/tmp/claude-501/-Users-pmjpraveen-Desktop-ALONG/5901ad70-1344-49d4-a28a-05d231a4bc6c/scratchpad")
GOLD = (232, 207, 138); IVORY = (246, 239, 225)

# shared with the score: the moments that carry a sound
T_Q, T_INTRO, T_TITLE = 0.3, 3.9, 4.25       # the question, "Introducing", "Travel Passport"
T_S1, T_S2, T_OPEN, T_S3, T_S4 = 5.0, 7.4, 7.7, 10.4, 14.0
T_PHONE, T_CLOSE, T_THUD, T_LOGO, T_TITLE2, T_TAG = 21.6, 23.9, 25.0, 26.4, 27.9, 28.7
CONTACT = [15.1, 16.0, 16.85, 17.6, 18.3, 19.55, 19.9, 20.25]   # when each stamp touches the page
COVER_CUTS = [11.3, 12.3]                                         # the slide to the next cover starts here (0.5 s each)

# ---------- easing ----------
def clamp(x, a=0.0, b=1.0): return a if x < a else b if x > b else x
def prog(t, t0, d): return clamp((t - t0) / d)
def smooth(x): x = clamp(x); return x * x * (3 - 2 * x)
def oc(x): x = clamp(x); return 1 - (1 - x) ** 3
def ic(x): x = clamp(x); return x ** 3
def ioc(x): x = clamp(x); return 4 * x ** 3 if x < .5 else 1 - (-2 * x + 2) ** 3 / 2
def lerp(a, b, x): return a + (b - a) * x
def kf(keys, t):
    """keys: [(t, v0, v1, ...)] -> smooth interpolation between neighbours; scale (last field) is interpolated in log space."""
    if t <= keys[0][0]: return keys[0][1:]
    for a, b in zip(keys, keys[1:]):
        if t <= b[0]:
            u = smooth((t - a[0]) / (b[0] - a[0])); out = [lerp(x, y, u) for x, y in zip(a[1:-1], b[1:-1])]
            out.append(math.exp(lerp(math.log(a[-1]), math.log(b[-1]), u))); return tuple(out)
    return keys[-1][1:]

# ---------- canvas helpers ----------
_MIP = {}
def xform(src, scx, scy, s, rot, dx, dy, key=None, mode=Image.BICUBIC):
    """Place `src` on a W x H RGBA canvas: src point (scx, scy) lands on (dx, dy), scaled by s, rotated by rot degrees."""
    if s < .72 and key is None:
        f = max(1, int(1 / (s * 1.15)))
        if f > 1: src, scx, scy, s = src.reduce(f), scx / f, scy / f, s * f
    elif s < .72:
        pre = round(max(s * 1.35, .12), 2); k = (key, pre)
        if k not in _MIP: _MIP[k] = src.resize((max(1, int(src.width * pre)), max(1, int(src.height * pre))), Image.LANCZOS)
        src, scx, scy, s = _MIP[k], scx * pre, scy * pre, s / pre
    th = math.radians(rot); c, sn = math.cos(th) / s, math.sin(th) / s
    a, b, d, e = c, -sn, sn, c
    return src.transform((W, H), Image.AFFINE, (a, b, scx - a * dx - b * dy, d, e, scy - d * dx - e * dy), mode)

def over(cv, layer, a=1.0):
    if a <= 0.004: return cv
    if a < .996: layer = layer.copy(); layer.putalpha(layer.getchannel("A").point(lambda v: int(v * a)))
    cv.alpha_composite(layer); return cv

def hblur(img, d):
    if d < 1: return img
    acc = img
    for k in range(1, 7): acc = Image.blend(acc, ImageChops.offset(img, int((k - 3.5) * d / 3.5), 0), 1 / (k + 1))
    return acc

_TX = {}
def text_sprite(lines, size, w=500, color=IVORY, track=0.0, lh=1.18, shadow=True):
    k = (tuple(lines), size, w, color, track)
    if k in _TX: return _TX[k]
    f = A.font(w, size); pad = 40; adv = lambda s: [f.getlength(ch) + track * size for ch in s]
    wd = int(max(sum(adv(s)) for s in lines)) + pad * 2; ht = int(size * lh * len(lines)) + pad * 2
    m = Image.new("L", (wd, ht), 0); d = ImageDraw.Draw(m)
    for i, s in enumerate(lines):
        x = wd / 2 - sum(adv(s)) / 2 + (track * size / 2 if track else 0); y = pad + size * lh * (i + .5)
        for ch, a in zip(s, adv(s)): d.text((x, y), ch, font=f, fill=255, anchor="lm"); x += a
    sp = Image.new("RGBA", m.size, color + (255,)); sp.putalpha(m)
    if shadow:
        sh = Image.new("RGBA", m.size, (0, 0, 0, 255)); sh.putalpha(m.filter(ImageFilter.GaussianBlur(10)).point(lambda v: int(v * .7)))
        sh.alpha_composite(sp); sp = sh
    _TX[k] = sp; return sp

def caption(cv, lines, t, t0, t1, y, size=60, w=500, color=IVORY, track=0.0, fin=.55, fout=.4, rise=26):
    a = prog(t, t0, fin) * (1 - prog(t, t1 - fout, fout))
    if a <= 0.004: return
    sp = text_sprite(lines, size, w, color, track); dy = (1 - oc(prog(t, t0, fin + .25))) * rise
    L = Image.new("RGBA", (W, H), (0, 0, 0, 0)); L.alpha_composite(sp, (int(W / 2 - sp.width / 2), int(y - sp.height / 2 + dy)))
    over(cv, L, a)

# ---------- surface, light, grade ----------
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
def _surface():
    r = np.sqrt(((xx - W * .32) / W) ** 2 + ((yy - H * .22) / H) ** 2)
    glow = np.exp(-(r / .55) ** 2)[..., None] * np.array([46, 32, 20], np.float32)
    base = np.array([15, 15, 18], np.float32) + glow
    base += np.random.RandomState(5).randn(H, W, 1).astype(np.float32) * 1.4
    return Image.fromarray(np.clip(base, 0, 255).astype(np.uint8), "RGB").convert("RGBA")
SURF = _surface()
VIG = (1 - .42 * np.clip(((xx - W / 2) / (W * .72)) ** 2 + ((yy - H * .46) / (H * .72)) ** 2, 0, 1) ** 1.2)[..., None].astype(np.float32)
DOFM = Image.fromarray((np.clip(((xx - W / 2) / (W * .62)) ** 2 + ((yy - H * .46) / (H * .62)) ** 2, 0, 1) * 255).astype(np.uint8))
TINT = np.array([1.025, 1.0, .965], np.float32)

def sweep_obj(obj, t0, t1, t, strength=1.0, ang=.5):
    """A warm band of light travelling across an object layer, strongest on the gold foil."""
    p = prog(t, t0, t1 - t0)
    if p <= 0 or p >= 1: return obj
    a = np.asarray(obj).astype(np.float32); pos = lerp(-.3, 1.3, ioc(p)) * (W + H * ang)
    band = np.exp(-(((xx + yy * ang) - pos) / 150) ** 2)
    gold = np.clip((a[..., 0] - a[..., 2]) / 70, 0, 1)
    add = (band * (gold * 150 + 24) * strength * (a[..., 3] / 255))[..., None] * np.array([1, .86, .62], np.float32)
    a[..., :3] = np.clip(a[..., :3] + add, 0, 255); return Image.fromarray(a.astype(np.uint8), "RGBA")

_SCRIM = (1 - .92 * np.clip((yy - 880) / 300, 0, 1) ** 1.0)[..., None].astype(np.float32)
def scrim(cv, a):
    if a <= 0: return cv
    arr = np.asarray(cv).astype(np.float32); arr[..., :3] *= 1 - a * (1 - _SCRIM); return Image.fromarray(arr.astype(np.uint8), "RGBA")

def finish(cv, t, dof=1.0, r=7, mult=1.0):
    img = cv.convert("RGB")
    if dof > 0: img = Image.composite(img.filter(ImageFilter.GaussianBlur(r)), img, DOFM.point(lambda v: int(v * dof)))
    a = np.asarray(img).astype(np.float32) * VIG * TINT * mult
    a += np.random.RandomState(int(t * FPS) + 11).randn(H, W, 1).astype(np.float32) * 2.3
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), "RGB")

# ---------- assets ----------
class P: pass
def prep():
    if hasattr(P, "ready"): return
    a = Image.open(f"{RAW}/a.png").convert("RGB")
    cover, _ = A.cutout(a.crop((60, 760, 1146, 2380)))
    bb = cover.getchannel("A").point(lambda v: 255 if v > 200 else 0).getbbox(); cover = cover.crop(bb)
    P.cover_raw = cover
    P.cover = A.bake_shadow(cover); P.cpad = 170
    P.cw, P.ch = cover.size
    P.globe = (621 - 60 - bb[0] + P.cpad, 1565 - 760 - bb[1] + P.cpad)   # the foil globe, in the baked cover
    P.cmid = (P.cw / 2 + P.cpad, P.ch / 2 + P.cpad)
    P.vref = None
    # recoloured editions (the app's own cover colours per country; the gold foil is untouched)
    P.eds = []
    for name, hexv in (("GERMANY", "#6a0f26"), ("SINGAPORE", "#b3202a"), ("INDIA", None)):
        if hexv is None: P.eds.append((name, P.cover)); continue
        tgt = tuple(int(hexv[i:i + 2], 16) for i in (1, 3, 5)); rc, P.vref = A.recolor(cover, tgt, P.vref); P.eds.append((name, A.bake_shadow(rc)))
    # the real footage: closed cover -> opening -> open book
    files = sorted(glob.glob(f"{SCRATCH}/fr/f*.png")); crop = (0, 650, 1206, 2400)
    frames = [Image.open(f).convert("RGB") for f in files]
    ref = np.asarray(frames[0].crop(crop)).astype(np.float32); fin = np.asarray(frames[-1].crop(crop)).astype(np.float32)
    d0 = [np.abs(np.asarray(f.crop(crop)).astype(np.float32) - ref).mean() for f in frames]
    d1 = [np.abs(np.asarray(f.crop(crop)).astype(np.float32) - fin).mean() for f in frames]
    i0 = next(i for i, v in enumerate(d0) if v > 1.2) - 1; i1 = next(i for i in range(len(d1) - 1, -1, -1) if d1[i] > 1.2) + 2
    i1 = min(i1, len(frames) - 1); sel = list(range(max(i0, 0), i1 + 1))
    book, ccen = [], None
    for k, i in enumerate(sel):
        cut, obj = A.cutout(frames[i].crop(crop)); book.append(cut)
        if k == 0:
            ys, xs = np.where(obj); ccen = ((xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2)
    P.book, P.bcen = book, ccen
    ys, xs = np.where(np.asarray(book[-1].getchannel("A")) > 200); P.bbox = (xs.min(), ys.min(), xs.max(), ys.max())
    # the phone's screen: the same footage, whole
    P.phone_frames = []
    for f in sorted(glob.glob(f"{SCRATCH}/fr/f*.png")): P.phone_frames.append(Image.open(f).convert("RGB").resize((500, 1087), Image.LANCZOS))
    P.pf_t0 = 1.3
    # paper + stamps
    P.page = A.make_page(); PW, PH = P.page.size
    m = Image.new("L", P.page.size, 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, PW - 1, PH - 1], 36, fill=255)
    P.pmask = m; pad = 260
    sh = Image.new("L", (PW + 2 * pad, PH + 2 * pad), 0); sh.paste(m, (pad, pad + 40)); sh = sh.filter(ImageFilter.GaussianBlur(60)).point(lambda v: int(v * .65))
    P.pshadow = Image.new("RGBA", sh.size, (0, 0, 0, 255)); P.pshadow.putalpha(sh); P.ppad = pad
    P.page_np = np.asarray(P.page).astype(np.float32)
    P.stamps = []
    for i, sp in enumerate(A.STAMPS):
        a0 = A.make_stamp(sp, i); im = Image.fromarray((a0 * 255).astype(np.uint8)).rotate(sp["rot"], expand=True, resample=Image.BICUBIC)
        a0r = np.asarray(im).astype(np.float32) / 255; ab = np.clip(ndi.gaussian_filter(a0r, 2.4) * 1.45, 0, 1)
        h, w = a0r.shape; x0, y0 = int(sp["pos"][0] - w / 2), int(sp["pos"][1] - h / 2)
        P.stamps.append(dict(a0=a0r, ab=ab, x0=x0, y0=y0, w=w, h=h, ink=np.array(sp["ink"], np.float32), **{k: sp[k] for k in ("pos", "rot", "shape")}))
    P.block = A.make_block()
    la = Image.open(f"{SCRATCH}/logo_alpha.png"); P.logo = la
    P.ready = True

# ---------- scenes ----------
def rich_sprite(lines, size, w=500, track=0.0, lh=1.2):
    """lines: [[(text, color), ...], ...] -> one RGBA sprite per line, centred, each line a list of coloured runs."""
    f = A.font(w, size); out = []
    for runs in lines:
        adv = [[f.getlength(ch) + track * size for ch in txt] for txt, _ in runs]; tot = sum(sum(a) for a in adv)
        pad = 40; sp = Image.new("RGBA", (int(tot) + 2 * pad, int(size * lh) + 2 * pad), (0, 0, 0, 0)); x = pad
        for (txt, colr), a in zip(runs, adv):
            m = Image.new("L", sp.size, 0); d = ImageDraw.Draw(m)
            for ch, ad in zip(txt, a): d.text((x, sp.height / 2), ch, font=f, fill=255, anchor="lm"); x += ad
            c = Image.new("RGBA", sp.size, colr + (255,)); c.putalpha(m); sp.alpha_composite(c)
        sh = Image.new("RGBA", sp.size, (0, 0, 0, 255)); sh.putalpha(sp.getchannel("A").filter(ImageFilter.GaussianBlur(12)).point(lambda v: int(v * .65))); sh.alpha_composite(sp)
        out.append(sh)
    return out
_RS = {}
def wipe(sp, p, soft=.18):
    """Reveal a sprite left to right with a soft edge; p in 0..1."""
    if p >= 1: return sp
    if p <= 0: return None
    w = sp.width; x = np.arange(w, dtype=np.float32) / w; edge = p * (1 + soft)
    m = np.clip((edge - x) / soft, 0, 1)[None, :]
    a = np.asarray(sp.getchannel("A")).astype(np.float32) * m; r = sp.copy(); r.putalpha(Image.fromarray(a.astype(np.uint8))); return r
def place_c(cv, sp, cx, cy, a=1.0, s=1.0):
    if sp is None or a <= .004: return
    if s != 1.0: sp = sp.resize((int(sp.width * s), int(sp.height * s)), Image.BICUBIC)
    L = Image.new("RGBA", (W, H), (0, 0, 0, 0)); L.alpha_composite(sp, (int(cx - sp.width / 2), int(cy - sp.height / 2))); over(cv, L, a)

_DUST = None
def dust(cv, t, a=1.0):
    global _DUST
    if _DUST is None:
        r = np.random.RandomState(9); _DUST = [(r.rand() * W, r.rand() * H, r.rand() * 6.28, .4 + r.rand(), 2 + r.rand() * 4.5, .16 + r.rand() * .3) for _ in range(46)]
    L = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(L)
    for x, y, ph, sp, rad, al in _DUST:
        px = (x + 14 * sp * t + 30 * math.sin(t * .3 + ph)) % W; py = (y - 22 * sp * t) % H; tw = .6 + .4 * math.sin(t * 1.3 + ph * 3)
        d.ellipse([px - rad, py - rad, px + rad, py + rad], fill=(255, 224, 170, int(255 * al * tw)))
    over(cv, L.filter(ImageFilter.GaussianBlur(2.2)), a * .8)

def intro(t):
    cv = SURF.copy(); fade = 1 - smooth(prog(t, 4.7, .4))
    g = Image.new("RGBA", (W, H), (0, 0, 0, 0)); gl = (np.exp(-(((xx - W / 2) / 520) ** 2 + ((yy - 640) / 380) ** 2)) * 60).astype(np.uint8)
    g.putalpha(Image.fromarray(gl)); g = Image.composite(Image.new("RGBA", (W, H), (255, 205, 140, 255)), Image.new("RGBA", (W, H), (0, 0, 0, 0)), g.getchannel("A")); over(cv, g, .55 * smooth(prog(t, 0, 1.6)))
    dust(cv, t, smooth(prog(t, 0, 1.2)) * fade)
    key = ("q", 0)
    if key not in _RS:
        _RS[key] = rich_sprite([[("What if your travel app", IVORY)], [("gave you ", IVORY), ("a passport?", GOLD)]], 92, 500, -.005)
        _RS["intro"] = rich_sprite([[("INTRODUCING", GOLD)]], 36, 500, .42); _RS["title"] = rich_sprite([[("Travel Passport", IVORY)]], 116, 600, -.01)
    q = _RS[key]; push = 1 + .03 * prog(t, 0, 3.8)
    qa = 1 - smooth(prog(t, 3.25, .55)); qy = [560, 670]
    for i, sp in enumerate(q):
        p = ioc(prog(t, T_Q + i * .95, 1.15)); place_c(cv, wipe(sp, p), W / 2, qy[i] - 10 * (1 - p) - 40 * smooth(prog(t, 3.25, .6)), qa, push)
    ii = _RS["intro"][0]; p = oc(prog(t, T_INTRO, .8)); place_c(cv, wipe(ii, p), W / 2, 560, p * fade)
    tt = _RS["title"][0]; p = ioc(prog(t, T_TITLE, 1.1)); ts = 1.04 - .04 * oc(prog(t, T_TITLE, 1.6))
    sp = wipe(tt, p)
    if sp is not None:
        L = Image.new("RGBA", (W, H), (0, 0, 0, 0)); L.alpha_composite(sp.resize((int(sp.width * ts), int(sp.height * ts)), Image.BICUBIC), (int(W / 2 - sp.width * ts / 2), int(680 - sp.height * ts / 2)))
        L = sweep_obj(L, T_TITLE + .9, T_TITLE + 2.2, t, .9, .1) if False else L; over(cv, L, fade)
    ln = oc(prog(t, T_TITLE + .5, 1.0)); d = ImageDraw.Draw(cv)
    if ln > 0:
        hw = int(150 * ln); d.line([(W / 2 - hw, 770), (W / 2 + hw, 770)], fill=GOLD + (int(150 * fade),), width=2)
    return cv

def scene1(t):
    cv = SURF.copy(); u = t - T_S1; p = prog(u, 0, 2.4); e = 1 - (1 - p) ** 2.4
    s = math.exp(lerp(math.log(2.7), math.log(.63), e)) * (1 + .004 * math.sin(t * 2.2))
    sx = lerp(P.globe[0], P.cmid[0], e); sy = lerp(P.globe[1], P.cmid[1], e); dy = lerp(640, 560, e)
    obj = xform(P.cover, sx, sy, s, lerp(-3.0, 0, e), 540, dy, key="cover")
    obj = sweep_obj(obj, T_S1 + .15, T_S1 + 1.9, t, 1.0)
    dust(cv, t, 1 - smooth(prog(u, 0, 1.4)))
    over(cv, obj, smooth(prog(u, 0, .6)))
    return cv

def book_cam(t):
    bx, by, bx1, by1 = P.bbox; bh = by1 - by; cx, cy = P.bcen
    return kf([(T_OPEN + 1.25, cx, cy, .63), (T_OPEN + 1.9, cx, cy - .2 * bh, 1.02), (T_OPEN + 2.5, cx, cy + .02 * bh, 1.0), (T_OPEN + 3.0, cx, cy + .1 * bh, .96)], t)

def book_frame(fi):
    i = int(clamp(fi, 0, len(P.book) - 1)); return P.book[i]

def scene2(t):
    cv = SURF.copy(); n = len(P.book)
    u = prog(t, T_OPEN, 1.25); fi = ioc(u) * (n - 1)
    cx, cy, s = book_cam(t)
    if t < T_OPEN: cx, cy, s = P.bcen[0], P.bcen[1], .63 * (1 + .004 * math.sin(t * 2.2))
    obj = xform(book_frame(fi), cx, cy, s, 0, 540, 560, key=("b", int(fi)))
    obj = sweep_obj(obj, T_S2 + .1, T_S2 + .8, t, .7)
    over(cv, obj)
    cv = scrim(cv, smooth(prog(t, T_OPEN + .8, .6)))
    caption(cv, ["Not just any passport.", "Yours."], t, T_OPEN + 1.3, T_S3, 1160, 60, fout=.3)
    return cv

def car_pos(t):
    c0, c1 = COVER_CUTS
    if t < c0: return 0.0
    if t < c0 + .5: return ioc((t - c0) / .5)
    if t < c1: return 1.0
    if t < c1 + .5: return 1 + ioc((t - c1) / .5)
    return 2.0

def scene3(t):
    cv = SURF.copy(); pos = car_pos(t); settle = smooth(prog(t, COVER_CUTS[1] + .6, 1.0)); n = len(P.eds)
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    for i, (name, spr) in enumerate(P.eds):
        dist = abs(i - pos)
        if dist > 1.6: continue
        s = (.66 + .06 * settle * (1 if i == n - 1 else 0)) * (1 - .1 * min(1, dist)); x = 540 + (i - pos) * 790
        o = xform(spr, P.cmid[0], P.cmid[1], s, 0, x, 540, key=("ed", i)); k = 1 - .55 * min(1, dist)
        if k < .99:
            r, g, b, al = o.split(); o = Image.merge("RGBA", [c.point(lambda v: int(v * k)) for c in (r, g, b)] + [al])
        layer.alpha_composite(o)
    layer = sweep_obj(layer, COVER_CUTS[1] + .7, COVER_CUTS[1] + 1.8, t, 1.1)
    over(cv, layer)
    near = int(round(pos)); fa = 1 - min(1, abs(pos - near) * 3)
    lab = text_sprite([P.eds[near][0]], 34, 500, GOLD, .34, shadow=False)
    L = Image.new("RGBA", (W, H), (0, 0, 0, 0)); L.alpha_composite(lab, (int(W / 2 - lab.width / 2), 1052))
    over(cv, L, fa * prog(t, T_S3 + .15, .4))
    caption(cv, ["Inspired by your country."], t, T_S3 + .5, T_S4, 1205, 58, fout=.25)
    return cv

def make_stamped(t):
    arr = P.page_np.copy()
    for k, st in enumerate(P.stamps):
        tau = t - CONTACT[k]
        if tau < 0: continue
        sp = smooth(prog(tau, 0, 1.1)); a = np.clip(st["a0"] * (1 - sp) + st["ab"] * sp, 0, 1) * (.93 + .07 * sp)
        x0, y0, w, h = st["x0"], st["y0"], st["w"], st["h"]; X0, Y0 = max(x0, 0), max(y0, 0); X1, Y1 = min(x0 + w, arr.shape[1]), min(y0 + h, arr.shape[0])
        if X1 <= X0 or Y1 <= Y0: continue
        a = a[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0, None]; reg = arr[Y0:Y1, X0:X1]
        reg *= 1 - a * (1 - st["ink"][None, None, :] / 255 * .92)
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGB")

CAM_KEYS = [(14.0, 760, 330, 1.0), (14.7, 640, 470, 1.2), (15.5, 640, 480, 1.22),
            (15.95, 1600, 820, 1.2), (16.4, 1600, 830, 1.22), (16.7, 700, 1230, 1.2), (17.15, 700, 1240, 1.22),
            (17.45, 1580, 1600, 1.2), (17.85, 1580, 1605, 1.22), (18.1, 720, 1980, 1.2), (18.8, 720, 1985, 1.2),
            (19.8, 1120, 1380, .52), (21.4, 1120, 1400, .385), (23.0, 1120, 1400, .40)]
def page_cam(t):
    cx, cy, s = kf(CAM_KEYS, t); pulse = 0.0
    for c in CONTACT:
        if c < t < c + .7: pulse = max(pulse, math.exp(-(t - c) / .09))
    return cx, cy, s * (1 - .02 * pulse), pulse

def scene45(t, a_page=1.0):
    cv = SURF.copy(); cam = page_cam(t); cx, cy, s, pulse = cam
    dyc = 600 if t < 19 else lerp(600, 580, smooth(prog(t, 19, 2.3))); dy = dyc + 12 * pulse
    sh = xform(P.pshadow, cx + P.ppad, cy + P.ppad, s, 0, 540, dy, key="psh")
    pg = make_stamped(t); pgr = pg.convert("RGBA"); pgr.putalpha(P.pmask)
    obj = xform(pgr, cx, cy, s, 0, 540, dy)
    L = Image.new("RGBA", (W, H), (0, 0, 0, 0)); L.alpha_composite(sh); L.alpha_composite(obj)
    tmp = Image.new("RGBA", (W, H), (0, 0, 0, 0)); draw_blocks_y(tmp, t, (cx, cy, s), dy); L.alpha_composite(tmp)
    over(cv, L, a_page)
    cv = scrim(cv, smooth(prog(t, T_S4 + .1, .4)) * (1 - smooth(prog(t, 19.8, 1.2))) * a_page)
    caption(cv, ["Every trip leaves a mark."], t, T_S4 + .4, 19.0, 1215, 58, fout=.45)
    return cv

def draw_blocks_y(cv, t, cam, dy):
    cx, cy, s = cam
    for k, st in enumerate(P.stamps):
        tau = t - CONTACT[k]
        if tau < -.4 or tau > .5: continue
        if tau < 0: u = (tau + .4) / .4; sc = lerp(1.55, 1.0, ic(u)); al = clamp(u * 3); blur = lerp(14, 0, u); oy = -(1 - u) * 70
        elif tau < .1: sc, al, blur, oy = .985, 1.0, 0, 0
        else: v = clamp((tau - .1) / .38); sc = lerp(.985, 1.5, oc(v)); al = 1 - smooth(prog(v, .55, .45)); blur = v * 18; oy = -oc(v) * 300
        sx, sy = 540 + (st["pos"][0] - cx) * s, dy + (st["pos"][1] - cy) * s
        fit = {"circle": .74, "octagon": .74, "arch": .7, "hexagon": .8}.get(st["shape"], .86)
        o = xform(P.block, P.block.width / 2, P.block.height / 2, s * sc * fit, st["rot"], sx, sy + oy, key="block")
        if blur > .5: o = o.filter(ImageFilter.GaussianBlur(blur * min(1, s * 1.3)))
        over(cv, o, al)

_PH = {}
def phone_sprite():
    if "p" in _PH: return _PH["p"]
    sw, sh_, bz = 500, 1087, 14; w, h = sw + 2 * bz, sh_ + 2 * bz; pad = 90
    im = Image.new("RGBA", (w + 2 * pad, h + 2 * pad), (0, 0, 0, 0))
    shm = Image.new("L", im.size, 0); ImageDraw.Draw(shm).rounded_rectangle([pad, pad + 40, pad + w, pad + h + 40], 74, fill=190); shm = shm.filter(ImageFilter.GaussianBlur(40))
    sk = Image.new("RGBA", im.size, (0, 0, 0, 255)); sk.putalpha(shm); im.alpha_composite(sk)
    d = ImageDraw.Draw(im); d.rounded_rectangle([pad, pad, pad + w, pad + h], 74, fill=(26, 26, 30, 255), outline=(88, 88, 96, 255), width=3)
    d.rounded_rectangle([pad + 5, pad + 5, pad + w - 5, pad + h - 5], 70, outline=(10, 10, 12, 255), width=5)
    _PH["p"] = (im, pad + bz); m = Image.new("L", (sw, sh_), 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, sw - 1, sh_ - 1], 60, fill=255); _PH["m"] = m
    return _PH["p"]

def phone(cv, t, a, rise):
    spr, off = phone_sprite()
    i = int(clamp((t - T_PHONE - .3) * FPS + 9, 0, len(P.phone_frames) - 1))
    scr = P.phone_frames[i].convert("RGBA"); scr.putalpha(_PH["m"])
    full = spr.copy(); full.alpha_composite(scr, (off, off))
    sc = lerp(.93, 1.0, oc(prog(t, T_PHONE, .9)))
    over(cv, xform(full, full.width / 2, full.height / 2, sc, 0, 540, 590 + rise), a)

def foil_logo(w):
    la = P.logo.resize((w, int(w * P.logo.height / P.logo.width)), Image.LANCZOS)
    n = np.asarray(la).astype(np.float32) / 255; hh, ww = n.shape
    gy, gx = np.mgrid[0:hh, 0:ww].astype(np.float32); u = (gx / ww * .6 + gy / hh * .4)
    stops = np.array([[246, 227, 166], [211, 174, 85], [239, 212, 138], [185, 146, 63]], np.float32)
    idx = u * 3; i0 = np.clip(idx.astype(int), 0, 2); fr = (idx - i0)[..., None]; col = stops[i0] * (1 - fr) + stops[i0 + 1] * fr
    col += np.random.RandomState(2).randn(hh, ww, 1).astype(np.float32) * 9
    out = np.zeros((hh, ww, 4), np.float32); out[..., 3] = ndi.shift(n, (3, 3), order=1) * .7 * 255
    base = Image.fromarray(out.astype(np.uint8), "RGBA").filter(ImageFilter.GaussianBlur(2))
    base.alpha_composite(Image.fromarray(np.dstack([np.clip(col, 0, 255), n * 255]).astype(np.uint8), "RGBA")); return base

NAVY_BG = None
def navy():
    global NAVY_BG
    if NAVY_BG is None:
        r = np.sqrt(((xx - W / 2) / W) ** 2 + ((yy - H * .46) / H) ** 2); g = np.exp(-(r / .6) ** 2)[..., None]
        arr = np.array([7, 14, 34], np.float32) * (1 - g) + np.array([16, 32, 74], np.float32) * g
        im = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGB").convert("RGBA"); d = ImageDraw.Draw(im)
        d.rounded_rectangle([58, 58, W - 59, H - 59], 40, outline=GOLD + (120,), width=2); d.rounded_rectangle([70, 70, W - 71, H - 71], 32, outline=GOLD + (50,), width=1)
        d.polygon([(W / 2, H - 76), (W / 2 + 7, H - 69), (W / 2, H - 62), (W / 2 - 7, H - 69)], fill=GOLD + (150,))
        NAVY_BG = im
    return NAVY_BG.copy()

def scene6(t):
    cv = SURF.copy(); n = len(P.book)
    u = prog(t, T_CLOSE, T_THUD - T_CLOSE); fi = (1 - ioc(u)) * (n - 1)
    pulse = math.exp(-(t - T_THUD) / .08) if t > T_THUD else 0
    z = prog(t, T_THUD + .15, .95); s = .63 if t < T_THUD + .15 else math.exp(lerp(math.log(.63), math.log(3.4), ioc(z)))
    if t < T_CLOSE: fi = n - 1
    s *= 1 - .018 * pulse; cx, cy = P.bcen
    obj = xform(book_frame(fi), cx, cy, s, 0, 540, 560 + 9 * pulse, key=("b", int(fi)))
    over(cv, obj, prog(t, T_CLOSE - .3, .35) * (1 - smooth(prog(t, T_THUD + 1.0, .5))))
    over(cv, navy(), smooth(prog(t, T_THUD + .9, .7)))
    # the wordmark settles in slowly: a breath of gold light, a sharpening focus, then a sheen across the foil
    pl = prog(t, T_LOGO, 2.0)
    if pl > 0:
        glow = Image.new("RGBA", (W, H), (255, 214, 140, 0)); gl = (np.exp(-(((xx - W / 2) / 420) ** 2 + ((yy - 560) / 260) ** 2)) * 70 * smooth(pl)).astype(np.uint8); glow.putalpha(Image.fromarray(gl)); over(cv, glow, 1)
        lw = int(640 * (1.05 - .05 * oc(pl))); lg = lg_canvas(foil_logo(lw)); lg = sweep_obj(lg, T_LOGO + 1.3, T_LOGO + 2.8, t, 1.0)
        r = (1 - oc(pl)) * 10
        if r > .4: lg = lg.filter(ImageFilter.GaussianBlur(r))
        over(cv, lg, smooth(pl))
    caption(cv, ["TRAVEL PASSPORT"], t, T_TITLE2, 31, 800, 44, 500, GOLD, .34, fin=1.2, fout=.01, rise=12)
    caption(cv, ["Collect the places you go."], t, T_TAG, 31, 960, 48, 400, IVORY, 0.0, fin=1.2, fout=.01, rise=12)
    return cv

def lg_canvas(lg):
    L = Image.new("RGBA", (W, H), (0, 0, 0, 0)); L.alpha_composite(lg, (int(W / 2 - lg.width / 2), int(560 - lg.height / 2))); return L

# ---------- assembly ----------
def phone_scene(t, a_page=0.0, out=0.0):
    cv = scene45(t, a_page) if a_page > 0 else SURF.copy()
    pa = smooth(prog(t, T_PHONE + .2, .7)) * (1 - smooth(out))
    if pa > 0: phone(cv, t, pa, (1 - oc(prog(t, T_PHONE + .2, .9))) * 60 + smooth(out) * 50)
    return cv

def render(t):
    prep(); mult, dof = 1.0, 1.0
    if t < T_S1: cv = intro(t)
    elif t < T_S1 + .6: cv = Image.blend(intro(t), scene1(t), smooth(prog(t, T_S1, .6)))
    elif t < T_S2: cv = scene1(t)
    elif t < T_S3: cv = scene2(t)
    elif t < T_S4: cv = scene3(t)
    elif t < T_PHONE - .2: cv = scene45(t)
    elif t < T_CLOSE - .3: cv = phone_scene(t, 1 - smooth(prog(t, T_PHONE - .2, .6)))
    elif t < T_CLOSE + .2: cv = Image.blend(phone_scene(t, 0, prog(t, T_CLOSE - .3, .5)), scene6(t), smooth(prog(t, T_CLOSE - .3, .5)))
    else: cv = scene6(t)
    if 20.9 <= t < T_CLOSE: caption(cv, ["Your journeys. Your collection."], t, 20.9, T_CLOSE - .1, 1235, 50, fout=.3)
    if T_S3 - .3 <= t < T_S3: p = ic(prog(t, T_S3 - .3, .3)); cv = hblur(ImageChops.offset(cv, -int(p * W * 1.2), 0), p * 160)
    if T_S3 <= t < T_S3 + .3: p = 1 - oc(prog(t, T_S3, .3)); cv = hblur(ImageChops.offset(cv, int(p * W * 1.2), 0), p * 160)
    if T_S4 - .25 <= t < T_S4: mult = 1 - ic(prog(t, T_S4 - .25, .25)) * .96
    if T_S4 <= t < T_S4 + .3: mult = .04 + .96 * oc(prog(t, T_S4, .3))
    if t >= T_THUD + 1.2: dof = 0
    return finish(cv, t, dof, 7, mult)

def _job(f): return render(f / FPS).tobytes()

def main():
    cmd = sys.argv[1]
    if cmd == "still":
        prep()
        for t in map(float, sys.argv[2:]): render(t).save(f"{SCRATCH}/still_{t:05.2f}.png"); print("ok", t)
    elif cmd == "video":
        prep(); out = sys.argv[2]; n = int(DUR * FPS)
        ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-crf", "15", "-preset", "slow", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out], stdin=subprocess.PIPE)
        with Pool(9) as pool:
            for i, b in enumerate(pool.imap(_job, range(n), chunksize=2)):
                ff.stdin.write(b)
                if i % 60 == 0: print(i, flush=True)
        ff.stdin.close(); ff.wait()

if __name__ == "__main__": main()
