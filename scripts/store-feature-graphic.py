# Play Store feature graphic, 1024x500. Run from repo root: python3 scripts/store-feature-graphic.py
from PIL import Image, ImageDraw, ImageFont, ImageFilter
W, H = 1024, 500
FONTS = "node_modules/@expo-google-fonts/manrope"
head = ImageFont.truetype(f"{FONTS}/800ExtraBold/Manrope_800ExtraBold.ttf", 66)
col = Image.new("RGB", (W, 1))
for x in range(W):
    t = x / (W - 1)
    col.putpixel((x, 0), tuple(round(a + (b - a) * t) for a, b in zip((255, 255, 255), (222, 233, 254))))
im = col.resize((W, H)); d = ImageDraw.Draw(im)
# the white wordmark, redrawn in ink
logo = Image.open("assets/images/android-icon-foreground.png").convert("RGBA"); logo = logo.crop(logo.getbbox())
logo = logo.resize((190, round(logo.height * 190 / logo.width)), Image.LANCZOS)
im.paste(Image.new("RGB", logo.size, "#0f0f0f"), (64, 80), logo.split()[3])
d.text((64, 220), "Every trip,", font=head, fill="#0f0f0f")
d.text((64, 298), "one place", font=head, fill="#266ef1")
# two phones peeking up from the bottom right
for raw, x, y in (("3-expenses.png", 746, 110), ("1-home.png", 486, 180)):
    s = Image.open(f"store/raw/{raw}").convert("RGB"); sw = 240; s = s.resize((sw, round(s.height * sw / s.width)), Image.LANCZOS)
    b = 6; r = 34; box = [x - b, y - b, x + sw + b, y + s.height + b]
    sh = Image.new("RGBA", (W, H), (0, 0, 0, 0)); ImageDraw.Draw(sh).rounded_rectangle([box[0], box[1] + 8, box[2], box[3] + 8], r + b, fill=(16, 40, 90, 80))
    sh = sh.filter(ImageFilter.GaussianBlur(12)); im.paste(sh, (0, 0), sh)
    ImageDraw.Draw(im).rounded_rectangle(box, r + b, fill="#0f0f0f")
    m = Image.new("L", s.size, 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, s.width - 1, s.height - 1], r, fill=255); im.paste(s, (x, y), m)
im.save("store/play-feature-graphic.png")
