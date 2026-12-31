# Builds App Store / Play Store screenshot frames from store/raw/*.png. Run from repo root: python3 scripts/store-frames.py
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import os
BG = "#222222"; FG = "#ffffff"; HI = "#ffcc3d"; INK = "#222222"
# (raw file, plain lead-in, highlighted word, plain tail)
SHOTS = [("1-home.png", "Every trip,", "one place", ""), ("5-day2.png", "Plan the", "days", "together"),
         ("3-expenses.png", "Split costs,", "exactly", ""), ("4-activity.png", "See who did", "what", "live")]
SIZES = {"ios-6.9": (1320, 2868), "ios-6.5": (1284, 2778), "play-phone": (1080, 1920)}
FONT = "assets/fonts/GeistSans-Medium.ttf"
for name, (W, H) in SIZES.items():
    os.makedirs(f"store/{name}", exist_ok=True)
    fs = int(W * 0.1); font = ImageFont.truetype(FONT, fs); x0 = int(W * 0.08)
    for i, (f, lead, hi, tail) in enumerate(SHOTS, 1):
        im = Image.new("RGB", (W, H), BG); d = ImageDraw.Draw(im)
        y = int(H * 0.06)
        d.text((x0, y), lead, font=font, fill=FG)
        # highlighted word on a slightly tilted yellow pill, like the trip title in the app
        y2 = y + int(fs * 1.35); tw = d.textlength(hi, font=font); pad = int(fs * 0.22)
        pill = Image.new("RGBA", (int(tw + pad * 2), int(fs * 1.3)), (0, 0, 0, 0))
        pd = ImageDraw.Draw(pill)
        pd.rounded_rectangle([0, 0, pill.width - 1, pill.height - 1], int(fs * 0.3), fill=HI)
        pd.text((pad, int(fs * 0.1)), hi, font=font, fill=INK)
        pill = pill.rotate(2.5, expand=True, resample=Image.BICUBIC)
        im.paste(pill, (x0 - pad // 2, y2 - int(fs * 0.1)), pill)
        if tail:
            d.text((x0 + tw + pad * 2 + int(fs * 0.25), y2), tail, font=font, fill=FG)
        # phone: black bezel, soft shadow, bleeding off the bottom
        sw = int(W * 0.8); s = Image.open(f"store/raw/{f}").convert("RGB")
        s = s.resize((sw, int(s.height * sw / s.width)), Image.LANCZOS)
        bez = int(W * 0.018); r = int(sw * 0.115); top = int(H * 0.285); px = (W - sw) // 2
        fw, fh = sw + bez * 2, s.height + bez * 2
        sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(sh).rounded_rectangle([px - bez, top - bez + 24, px - bez + fw, top - bez + fh + 24], r + bez, fill=(0, 0, 0, 150))
        im.paste(sh.filter(ImageFilter.GaussianBlur(28)), (0, 0), sh.filter(ImageFilter.GaussianBlur(28)))
        d = ImageDraw.Draw(im)
        d.rounded_rectangle([px - bez, top - bez, px - bez + fw, top - bez + fh], r + bez, fill="#0b0b0b", outline="#3a3a3a", width=3)
        m = Image.new("L", s.size, 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, s.width, s.height], r, fill=255)
        im.paste(s, (px, top), m)
        im.save(f"store/{name}/{i}.png")
