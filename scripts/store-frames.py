# Builds the App Store / Play Store images from store/raw/*.png into store/. Run from repo root: python3 scripts/store-frames.py
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageOps
import math, os
INK = "#0f0f0f"; GREY = "#5f6368"; BLUE = "#266ef1"; NAVY = "#002661"
LIME = "#cae6a0"; YELLOW = "#f6bc2f"; SKY = "#dee9fe"; WASH = "#eff4fe"; WHITE = "#ffffff"
FONTS = "node_modules/@expo-google-fonts/manrope"
BOLD = f"{FONTS}/800ExtraBold/Manrope_800ExtraBold.ttf"; MEDIUM = f"{FONTS}/500Medium/Manrope_500Medium.ttf"
ART = "assets/illustrations"
SIZES = {"ios": (1242, 2688), "ios-6.5": (1284, 2778), "ios-6.3": (1206, 2622), "ios-6.9": (1320, 2868), "play-phone": (1080, 1920)}


def rounded(size, r):
    m = Image.new("L", size, 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, size[0] - 1, size[1] - 1], r, fill=255)
    return m


def drop(im, layer, cx, cy, angle=0, lift=24, strength=80):
    """Paste an RGBA layer centred on (cx, cy), tilted, with a soft blue shadow."""
    layer = layer.rotate(angle, expand=True, resample=Image.BICUBIC)
    pad = lift * 4
    alpha = Image.new("L", (layer.width + pad * 2, layer.height + pad * 2), 0)
    alpha.paste(layer.split()[3], (pad, pad + lift))
    alpha = alpha.filter(ImageFilter.GaussianBlur(lift)).point(lambda a: a * strength // 255)
    x, y = round(cx - layer.width / 2), round(cy - layer.height / 2)
    im.paste(Image.new("RGB", alpha.size, (16, 40, 90)), (x - pad, y - pad), alpha)
    im.paste(layer, (x, y), layer)


def phone(raw, sw):
    s = Image.open(f"store/raw/{raw}").convert("RGB")
    s = s.resize((sw, round(s.height * sw / s.width)), Image.LANCZOS)
    bez = round(sw * 0.028); r = round(sw * 0.13)
    out = Image.new("RGBA", (sw + bez * 2, s.height + bez * 2), (0, 0, 0, 0))
    d = ImageDraw.Draw(out)
    d.rounded_rectangle([0, 0, out.width - 1, out.height - 1], r + bez, fill="#1b1b1d")
    d.rounded_rectangle([3, 3, out.width - 4, out.height - 4], r + bez - 3, outline="#55565a", width=3)
    out.paste(s, (bez, bez), rounded(s.size, r))
    # the simulator leaves the Dynamic Island out of its screenshots
    d.rounded_rectangle([bez + sw * 0.344, bez + sw * 0.0347, bez + sw * 0.656, bez + sw * 0.126], sw * 0.046, fill="#000000")
    return out


def popout(raw, box, w, radius=56):
    """A piece of a real screen, lifted out as its own white-framed card."""
    c = Image.open(f"store/raw/{raw}").convert("RGB").crop(box)
    c = c.resize((w, round(c.height * w / c.width)), Image.LANCZOS)
    b = round(w * 0.022); r = round(radius * w / (box[2] - box[0]))
    out = Image.new("RGBA", (w + b * 2, c.height + b * 2), (0, 0, 0, 0))
    ImageDraw.Draw(out).rounded_rectangle([0, 0, out.width - 1, out.height - 1], r + b, fill=WHITE)
    out.paste(c, (b, b), rounded(c.size, r))
    return out


def photo(name, size):
    """A round travel photo sticker."""
    p = ImageOps.fit(Image.open(f"{ART}/{name}.webp").convert("RGB"), (size, size), Image.LANCZOS)
    b = round(size * 0.055)
    out = Image.new("RGBA", (size + b * 2, size + b * 2), (0, 0, 0, 0))
    big = Image.new("L", (out.width * 4, out.height * 4), 0); ImageDraw.Draw(big).ellipse([0, 0, big.width - 1, big.height - 1], fill=255)
    out.paste(WHITE, (0, 0), big.resize(out.size, Image.LANCZOS))
    inner = Image.new("L", (size * 4, size * 4), 0); ImageDraw.Draw(inner).ellipse([0, 0, size * 4 - 1, size * 4 - 1], fill=255)
    out.paste(p, (b, b), inner.resize((size, size), Image.LANCZOS))
    return out


# ---- hand-drawn extras, all drawn here ----
def curve(p0, p1, p2, n=200):
    return [tuple((1 - t) ** 2 * a + 2 * (1 - t) * t * b + t * t * c for a, b, c in zip(p0, p1, p2)) for t in (i / n for i in range(n + 1))]


def flight(d, p0, p1, p2, u, color=BLUE):
    """A dashed route that ends in a paper plane."""
    pts = curve(p0, p1, p2)
    for i in range(0, len(pts) - 14, 14):
        d.line(pts[i:i + 8], fill=color, width=round(7 * u), joint="curve")
    (ax, ay), (bx, by) = pts[-8], pts[-1]
    a = math.atan2(by - ay, bx - ax); s = 62 * u
    at = lambda ang, r: (bx + math.cos(a + ang) * r, by + math.sin(a + ang) * r)
    d.polygon([at(0, s), at(2.45, s), at(math.pi, s * 0.28), at(-2.45, s)], fill=color)


def sparkle(d, x, y, r, color):
    d.polygon([(x + math.cos(i * math.pi / 4) * (r if i % 2 == 0 else r * 0.28),
                y + math.sin(i * math.pi / 4) * (r if i % 2 == 0 else r * 0.28)) for i in range(8)], fill=color)


def pin(d, x, y, r, color=BLUE):
    d.polygon([(x - r * 0.92, y + r * 0.4), (x + r * 0.92, y + r * 0.4), (x, y + r * 2.1)], fill=color)
    d.ellipse([x - r, y - r, x + r, y + r], fill=color)
    d.ellipse([x - r * 0.4, y - r * 0.4, x + r * 0.4, y + r * 0.4], fill=WHITE)


def stamp(city, year, size):
    """A double-ring passport stamp."""
    k = 3; S = size * k
    out = Image.new("RGBA", (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(out)
    d.ellipse([0, 0, S - 1, S - 1], fill=WHITE)
    for inset, wd in ((0.04, 0.028), (0.12, 0.010)):
        d.ellipse([S * inset, S * inset, S * (1 - inset), S * (1 - inset)], outline=BLUE, width=round(S * wd))
    d.text((S / 2, S * 0.40), city, font=ImageFont.truetype(BOLD, round(S * 0.155)), fill=NAVY, anchor="mm")
    d.text((S / 2, S * 0.60), year, font=ImageFont.truetype(BOLD, round(S * 0.11)), fill=BLUE, anchor="mm")
    d.ellipse([S * 0.475, S * 0.72, S * 0.525, S * 0.77], fill=NAVY)
    return out.resize((size, size), Image.LANCZOS)


def title(d, lines, sub, u, fg=INK, subfg=GREY, mark=LIME, markfg=INK):
    """Headline lines; a part written as *word* sits on a marker stroke."""
    size = round(128 * u); font = ImageFont.truetype(BOLD, size)
    x0 = 88 * u; y = 150 * u; step = size * 1.14
    for line in lines:
        x = x0
        for i, part in enumerate(line.split("*")):
            if not part:
                continue
            w = d.textlength(part, font=font)
            if i % 2:
                d.rounded_rectangle([x - 14 * u, y + size * 0.10, x + w + 16 * u, y + size * 1.22], 22 * u, fill=mark)
            d.text((x, y), part, font=font, fill=markfg if i % 2 else fg)
            x += w
        y += step
    small = ImageFont.truetype(MEDIUM, round(50 * u))
    for j, s in enumerate(sub):
        d.text((x0, y + 46 * u + j * 72 * u), s, font=small, fill=subfg)


def build(i, W, H):
    u = W / 1242; short = H / W < 2
    im = Image.new("RGB", (W, H), BLUE if i in (3,) else NAVY if i == 8 else WASH)
    d = ImageDraw.Draw(im)
    X = lambda f: f * W
    Y = lambda f: f * H
    sw = round(W * (0.60 if short else 0.76))
    top = Y(0.36 if short else 0.33)

    def place(raw, angle, cx=0.5, width=sw, y=top):
        p = phone(raw, width)
        drop(im, p, X(cx), y + p.height / 2, angle, round(34 * u), 85)

    def card(raw, box, cx, cy, w, angle=0, radius=56):
        drop(im, popout(raw, box, round(w * u * (0.86 if short else 1)), radius), X(cx), Y(cy), angle, round(30 * u), 110)

    def sticker(name, cx, cy, size):
        drop(im, photo(name, round(size * u * (0.85 if short else 1))), X(cx), Y(cy), 0, round(18 * u), 90)

    if i == 1:
        d.ellipse([X(0.45), Y(0.20), X(1.45), Y(0.62)], fill=SKY)
        title(d, ["Every trip,", "*one place*"], ["Plans, costs and your people,", "together in along."], u)
        flight(d, (X(0.66), Y(0.25)), (X(0.86), Y(0.27)), (X(0.90), Y(0.19)), u)
        place("1-home.png", -6, 0.52)
        sticker("trip-taj", 0.12, 0.54, 230)
        sticker("trip-louvre", 0.90, 0.68, 260)
        sticker("trip-mysore", 0.11, 0.93, 260)
    elif i == 2:
        d.ellipse([X(-0.45), Y(0.55), X(0.75), Y(1.05)], fill=SKY)
        title(d, ["Plan every", "day *together*"], ["A shared plan with times,", "places, notes and a map."], u)
        pin(d, X(0.86), Y(0.20), 46 * u)
        flight(d, (X(0.56), Y(0.305)), (X(0.66), Y(0.215)), (X(0.77), Y(0.255)), u)
        place("2-trip.png", 5, 0.50)
        card("2-trip.png", (66, 1958, 1140, 2274), 0.52, 0.80, 1070, -3)
    elif i == 3:
        d.ellipse([X(0.35), Y(0.38), X(1.55), Y(0.92)], fill="#175bcc")
        title(d, ["Split costs", "*exactly*"], ["One clear total, and what", "you are owed."], u, WHITE, "#dee9fe")
        sparkle(d, X(0.84), Y(0.125), 62 * u, LIME); sparkle(d, X(0.92), Y(0.175), 30 * u, WHITE)
        place("3-expenses.png", -5, 0.50)
        card("3-expenses.png", (60, 588, 1146, 1272), 0.53, 0.66, 1090, 4)
    elif i == 4:
        d.ellipse([X(0.40), Y(0.45), X(1.40), Y(0.95)], fill=SKY)
        title(d, ["Add a bill", "in *seconds*"], ["Who paid, when, and who", "shares it. Or scan the bill."], u)
        sparkle(d, X(0.85), Y(0.19), 58 * u, YELLOW); sparkle(d, X(0.76), Y(0.235), 28 * u, BLUE)
        place("5-add.png", 6, 0.50)
        card("5-add.png", (60, 924, 1146, 1446), 0.50, 0.745, 1060, -4)
    elif i == 5:
        d.ellipse([X(-0.40), Y(0.30), X(0.70), Y(0.78)], fill=SKY)
        title(d, ["Know who", "*owes whom*"], ["Plain words, guests included.", "No maths, no spreadsheets."], u)
        flight(d, (X(0.62), Y(0.265)), (X(0.95), Y(0.30)), (X(0.86), Y(0.18)), u)
        place("4-balances.png", -5, 0.50)
        card("4-balances.png", (30, 1632, 1176, 2036), 0.51, 0.77, 1100, 3, 48)
    elif i == 6:
        d.ellipse([X(0.30), Y(0.25), X(1.40), Y(0.72)], fill=SKY)
        title(d, ["Line up the", "*next one*"], ["Keep every upcoming trip", "and its countdown in view."], u)
        pin(d, X(0.82), Y(0.175), 42 * u); pin(d, X(0.92), Y(0.245), 26 * u, YELLOW)
        place("9-planned.png", 5, 0.46)
        sticker("trip-fushimi", 0.88, 0.45, 280)
        sticker("trip-gardens", 0.11, 0.66, 250)
        sticker("trip-temple-hall", 0.87, 0.83, 300)
    elif i == 7:
        d.ellipse([X(-0.35), Y(0.55), X(0.85), Y(1.08)], fill=SKY)
        title(d, ["See what", "*changed*"], ["Who added or edited what,", "and when."], u)
        sparkle(d, X(0.84), Y(0.155), 56 * u, BLUE); sparkle(d, X(0.91), Y(0.205), 28 * u, YELLOW)
        place("6-activity.png", -6, 0.50)
        card("6-activity.png", (30, 700, 1176, 1150), 0.50, 0.70, 1090, 3, 40)
    else:
        d.ellipse([X(-0.20), Y(0.35), X(1.20), Y(0.95)], fill="#0b3377")
        title(d, ["Collect", "*travel stamps*"], ["A new one for every trip", "you finish."], u, WHITE, "#cddeff")
        place("8-passport.png", 5, 0.50)
        for city, year, cx, cy, s, a in (("TOKYO", "2027", 0.83, 0.30, 300, -12), ("OOTY", "2026", 0.14, 0.62, 270, 10), ("PARIS", "2027", 0.85, 0.82, 310, 8)):
            drop(im, stamp(city, year, round(s * u * (0.85 if short else 1))), X(cx), Y(cy), a, round(22 * u), 120)
    return im


if __name__ == "__main__":
    for name, (W, H) in SIZES.items():
        os.makedirs(f"store/{name}", exist_ok=True)
        for old in os.listdir(f"store/{name}"):
            os.remove(f"store/{name}/{old}")
        for i in range(1, 9):
            build(i, W, H).save(f"store/{name}/{i}.png")
        print(name, 8)
