"""現地写真を縮小し、透かし（creco.net）を入れて public/photos/ に書き出す。撮影場所などのEXIFは残さない。

    python scripts/build-photos.py <デジカメ写真のフォルダー>
"""
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont, ImageOps

KISEN = "2022/2022-05-04 三角点、鳶尾山/"
ORIGIN = "2022/2022-10-03 日本経緯度原点/"
KANO = "2023/2023-01-08 久留里線、鹿野山/"
SENGEN = "2022/2022-12-15 東海道五十三次 大磯～小田原、飛鳥山、サクラタウン/"

PHOTOS = {
    "view": KISEN + "IMG_E7049.JPG",
    "north": KISEN + "IMG_E7021.JPG",
    "south": KISEN + "IMG_E7059.JPG",
    "tobio": KISEN + "IMG_E7051.JPG",
    "nagatsuta": KISEN + "IMG_E7063.JPG",
    "renkoji": KISEN + "IMG_E7017.JPG",
    "sengen": SENGEN + "IMG_E7952.JPG",
    "tanzawa": "2017/2017-05-14 丹沢山/IMG_4912.JPG",
    "kano": KANO + "IMG_E8302.JPG",
    "origin": ORIGIN + "IMG_E7405.JPG",
}
# 解説の横に出す大きさと、拡大したときの大きさ（長いほうの辺、px）
SIZES = {"-s": 880, "": 1200}

# 透かしは creco.net のブログと同じ見た目（creco-astro の scripts/lib/photo-files.mjs の markSvg）。
# 長い辺が1200pxのとき、右下に24pxの白い文字を薄く置き、文字の形にくり抜いた影を付ける
MARK = {"text": "creco.net", "font": "meiryo.ttc", "long": 1200, "size": 24, "margin": 5, "opacity": 0.2}
SHADOW = {"opacity": 0.75, "shift": 2, "blur": 2}


def watermark(image: Image.Image) -> Image.Image:
    k = max(image.size) / MARK["long"]
    font = ImageFont.truetype(MARK["font"], MARK["size"] * k)
    x = image.width - MARK["margin"] * k
    y = image.height - (MARK["margin"] + MARK["size"] * 0.25) * k

    def letters(shift: float = 0) -> Image.Image:
        mask = Image.new("L", image.size)
        ImageDraw.Draw(mask).text((x + shift, y + shift), MARK["text"], font=font, fill=255, anchor="rs")
        return mask

    text = letters()
    shadow = letters(SHADOW["shift"] * k).filter(ImageFilter.GaussianBlur(SHADOW["blur"] * k))
    shadow = ImageChops.multiply(shadow, ImageChops.invert(text)).point(lambda v: v * SHADOW["opacity"])
    marked = Image.composite(Image.new("RGB", image.size, "black"), image, shadow)
    return Image.composite(Image.new("RGB", image.size, "white"), marked, text.point(lambda v: v * MARK["opacity"]))


source = Path(sys.argv[1])
out = Path(__file__).parent.parent / "public" / "photos"
out.mkdir(parents=True, exist_ok=True)
for name, path in PHOTOS.items():
    image = ImageOps.exif_transpose(Image.open(source / path)).convert("RGB")
    for suffix, size in SIZES.items():
        small = image.copy()
        small.thumbnail((size, size), Image.Resampling.LANCZOS)
        # 画素だけを新しい画像に写すので、EXIFは付いてこない
        clean = Image.new("RGB", small.size)
        clean.paste(small)
        watermark(clean).save(out / f"{name}{suffix}.webp", quality=76, method=6)
    print(name, image.size)
