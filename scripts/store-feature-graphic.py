# Play Store feature graphic, 1024x500. Run from repo root: python3 scripts/store-feature-graphic.py
from PIL import Image, ImageDraw, ImageFont, ImageFilter
W, H = 1024, 500
im = Image.new("RGB", (W, H), "#222222"); d = ImageDraw.Draw(im)
font = ImageFont.truetype("assets/fonts/GeistSans-Medium.ttf", 62)
logo = Image.open("assets/images/splash-icon.png").convert("RGBA"); logo = logo.crop(logo.getbbox())
logo = logo.resize((150, int(logo.height * 150 / logo.width)), Image.LANCZOS)
im.paste(logo, (64, 70), logo)
d.text((64, 160), "Every trip,", font=font, fill="#ffffff")
hi = "one place"; tw = d.textlength(hi, font=font); pad = 14
pill = Image.new("RGBA", (int(tw + pad * 2), 84), (0, 0, 0, 0)); pd = ImageDraw.Draw(pill)
pd.rounded_rectangle([0, 0, pill.width - 1, 83], 24, fill="#ffcc3d"); pd.text((pad, 6), hi, font=font, fill="#222222")
pill = pill.rotate(2.5, expand=True, resample=Image.BICUBIC); im.paste(pill, (54, 245), pill)
# two phones peeking up from the bottom right
for f, x, y in (("3-expenses.png", 700, 120), ("5-day2.png", 460, 190)):
    s = Image.open(f"store/raw/{f}").convert("RGB"); sw = 250; s = s.resize((sw, int(s.height * sw / s.width)), Image.LANCZOS)
    b = 7; r = 34; fw, fh = sw + 2 * b, s.height + 2 * b
    sh = Image.new("RGBA", (W, H), (0, 0, 0, 0)); ImageDraw.Draw(sh).rounded_rectangle([x - b, y - b + 8, x - b + fw, y - b + fh + 8], r + b, fill=(0, 0, 0, 150))
    sh = sh.filter(ImageFilter.GaussianBlur(10)); im.paste(sh, (0, 0), sh)
    ImageDraw.Draw(im).rounded_rectangle([x - b, y - b, x - b + fw, y - b + fh], r + b, fill="#0b0b0b", outline="#3a3a3a", width=1)
    m = Image.new("L", s.size, 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, s.width, s.height], r, fill=255); im.paste(s, (x, y), m)
im.save("store/play-feature-graphic.png")
