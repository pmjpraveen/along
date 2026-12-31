# The App Store product page header and search results image, into store/ios-creative/. Run from repo root: python3 scripts/store-creative.py
# Apple keeps only the middle "safe area" on every device, so words and key art stay inside it; phones and doodles around it may be cropped.
import os, runpy
from PIL import Image, ImageDraw, ImageFont

f = runpy.run_path("scripts/store-frames.py")
drop, phone, popout, photo, flight, pin, sparkle = (f[k] for k in ("drop", "phone", "popout", "photo", "flight", "pin", "sparkle"))
BOLD, MEDIUM, INK, GREY, BLUE, LIME, YELLOW, SKY, WASH = (f[k] for k in ("BOLD", "MEDIUM", "INK", "GREY", "BLUE", "LIME", "YELLOW", "SKY", "WASH"))


def wordmark(im, x, y, w):
    logo = Image.open("assets/images/android-icon-foreground.png").convert("RGBA")
    logo = logo.crop(logo.getbbox())
    logo = logo.resize((w, round(logo.height * w / logo.width)), Image.LANCZOS)
    im.paste(Image.new("RGB", logo.size, INK), (x, y), logo.split()[3])


def marked(d, x, y, text, size, anchor="la"):
    """Headline text on a marker stroke."""
    font = ImageFont.truetype(BOLD, size)
    w = d.textlength(text, font=font)
    left = x - w / 2 if anchor == "ma" else x
    d.rounded_rectangle([left - size * 0.11, y + size * 0.10, left + w + size * 0.12, y + size * 1.22], size * 0.17, fill=LIME)
    d.text((left, y), text, font=font, fill=INK)


def header():  # safe area: x 1097-2743, y 493-1154
    W, H = 3840, 1646
    im = Image.new("RGB", (W, H), WASH); d = ImageDraw.Draw(im)
    d.ellipse([-500, 600, 1500, 2600], fill=SKY); d.ellipse([2500, -900, 4500, 1100], fill=SKY)
    for raw, x, y, a in (("1-home.png", 510, 1060, -9), ("3-expenses.png", 3330, 1060, 9)):
        p = phone(raw, 620); drop(im, p, x, y, a, 40, 85)
    flight(d, (900, 420), (1100, 200), (1420, 300), 1.6)
    pin(d, 2610, 330, 46); sparkle(d, 2800, 1230, 56, YELLOW); sparkle(d, 1030, 1220, 40, BLUE)
    for name, x, y, size in (("trip-taj", 960, 660, 200), ("trip-louvre", 2890, 760, 230)):
        drop(im, photo(name, size), x, y, 0, 22, 90)
    wordmark(im, W // 2 - 260, 505, 520)
    d.text((W / 2, 750), "Every trip,", font=ImageFont.truetype(BOLD, 150), fill=INK, anchor="ma")
    marked(d, W / 2, 930, "one place", 150, "ma")
    return im


def search():  # safe area: x 836-3004, y 765-1795
    W, H = 3840, 2560
    im = Image.new("RGB", (W, H), WASH); d = ImageDraw.Draw(im)
    d.ellipse([-600, 1300, 1500, 3400], fill=SKY); d.ellipse([2400, -800, 4600, 1400], fill=SKY)
    for raw, x, y, a in (("2-trip.png", 420, 1560, -10), ("4-balances.png", 3440, 1500, 10)):
        drop(im, phone(raw, 640), x, y, a, 44, 85)
    flight(d, (1000, 560), (1300, 280), (1720, 420), 2.0)
    pin(d, 2760, 430, 60); sparkle(d, 1180, 2100, 70, YELLOW); sparkle(d, 2720, 2150, 56, BLUE)
    wordmark(im, 850, 800, 430)
    font = ImageFont.truetype(BOLD, 138)
    d.text((850, 1040), "Plan trips", font=font, fill=INK)
    d.text((850, 1205), "together,", font=font, fill=INK)
    marked(d, 862, 1370, "split costs", 138)
    d.text((850, 1610), "And see who owes whom.", font=ImageFont.truetype(MEDIUM, 58), fill=GREY)
    drop(im, popout("3-expenses.png", (60, 588, 1146, 1272), 940), 2500, 1100, 3, 34, 110)
    drop(im, popout("2-trip.png", (66, 1958, 1140, 2274), 940, 56), 2480, 1600, -3, 34, 110)
    return im


if __name__ == "__main__":
    os.makedirs("store/ios-creative", exist_ok=True)
    for name, make in (("header", header), ("search", search)):
        im = make().convert("RGB")
        im.save(f"store/ios-creative/{name}.png")
        print(name, im.size, im.mode)
