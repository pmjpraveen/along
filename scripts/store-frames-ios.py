# 8 App Store screenshots at 1242x2688 into store/ios/. Run from repo root: python3 scripts/store-frames-ios.py
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import os
W, H = 1242, 2688; BG = "#222222"; FONT = "assets/fonts/GeistSans-Medium.ttf"
COLORS = ["#FFCC3D", "#FFAD00", "#FF4B00", "#DE005A", "#6F00B1"]
DARK_TEXT = {"#FFCC3D", "#FFAD00"}  # white text on the rest
# (raw file, lead-in, highlighted word, tail)
SHOTS = [("1-home.png", "Every trip,", "one place", ""), ("5-day2.png", "Plan the", "days", "together"),
         ("9-add-expense.png", "Add an expense in", "seconds", ""), ("3-expenses.png", "Split costs,", "exactly", ""),
         ("7-balances.png", "Know who", "owes", "whom"), ("4-activity.png", "See who did", "what", "live"),
         ("6-completed.png", "Settle up,", "trip done", ""), ("8-stamps.png", "Collect travel", "stamps", "")]
os.makedirs("store/ios", exist_ok=True)
fs = int(W * 0.095); font = ImageFont.truetype(FONT, fs); x0 = int(W * 0.08)
for i, (f, lead, hi, tail) in enumerate(SHOTS, 1):
    col = COLORS[(i - 1) % len(COLORS)]
    im = Image.new("RGB", (W, H), BG)
    # diagonal accent band behind the phone, like the splash stripes
    band = Image.new("RGBA", (W, H), (0, 0, 0, 0)); bd = ImageDraw.Draw(band)
    bd.polygon([(0, 1500), (W, 1080), (W, 1420), (0, 1840)], fill=col)
    im.paste(band, (0, 0), band); d = ImageDraw.Draw(im)
    y = int(H * 0.06); d.text((x0, y), lead, font=font, fill="#ffffff")
    y2 = y + int(fs * 1.35); tw = d.textlength(hi, font=font); pad = int(fs * 0.22)
    pill = Image.new("RGBA", (int(tw + pad * 2), int(fs * 1.3)), (0, 0, 0, 0)); pd = ImageDraw.Draw(pill)
    pd.rounded_rectangle([0, 0, pill.width - 1, pill.height - 1], int(fs * 0.3), fill=col)
    pd.text((pad, int(fs * 0.1)), hi, font=font, fill="#222222" if col in DARK_TEXT else "#ffffff")
    pill = pill.rotate(2.5, expand=True, resample=Image.BICUBIC); im.paste(pill, (x0 - pad // 2, y2 - int(fs * 0.1)), pill)
    if tail: d.text((x0 + tw + pad * 2 + int(fs * 0.25), y2), tail, font=font, fill="#ffffff")
    sw = int(W * 0.8); s = Image.open(f"store/raw/{f}").convert("RGB")
    s = s.resize((sw, int(s.height * sw / s.width)), Image.LANCZOS)
    bez = int(W * 0.018); r = int(sw * 0.115); top = int(H * 0.285); px = (W - sw) // 2
    fw, fh = sw + bez * 2, s.height + bez * 2
    sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle([px - bez, top - bez + 24, px - bez + fw, top - bez + fh + 24], r + bez, fill=(0, 0, 0, 150))
    sh = sh.filter(ImageFilter.GaussianBlur(28)); im.paste(sh, (0, 0), sh)
    ImageDraw.Draw(im).rounded_rectangle([px - bez, top - bez, px - bez + fw, top - bez + fh], r + bez, fill="#0b0b0b", outline="#3a3a3a", width=3)
    m = Image.new("L", s.size, 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, s.width, s.height], r, fill=255)
    im.paste(s, (px, top), m); im.save(f"store/ios/{i}.png")
