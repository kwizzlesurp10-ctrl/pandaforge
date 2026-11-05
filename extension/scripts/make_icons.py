"""Procedurally draw the neon panda-skull icon (no external assets)."""
from PIL import Image, ImageDraw, ImageFilter
import os

OUT = os.path.join(os.path.dirname(__file__), "..", "public", "icons")
os.makedirs(OUT, exist_ok=True)

def panda(size: int) -> Image.Image:
    S = 512
    img = Image.new("RGBA", (S, S), (10, 0, 20, 255))
    glow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    g = ImageDraw.Draw(glow)
    g.ellipse((60, 90, 452, 470), outline=(255, 43, 214, 255), width=26)
    g.ellipse((40, 40, 170, 170), fill=(0, 240, 255, 255))
    g.ellipse((342, 40, 472, 170), fill=(177, 75, 255, 255))
    glow = glow.filter(ImageFilter.GaussianBlur(14))
    img.alpha_composite(glow)
    d = ImageDraw.Draw(img)
    d.ellipse((50, 50, 160, 160), fill=(15, 15, 20, 255))  # ears
    d.ellipse((352, 50, 462, 160), fill=(15, 15, 20, 255))
    d.ellipse((80, 110, 432, 450), fill=(240, 238, 245, 255))  # head
    d.ellipse((140, 210, 240, 320), fill=(15, 15, 20, 255))  # eye patches
    d.ellipse((272, 210, 372, 320), fill=(15, 15, 20, 255))
    d.ellipse((172, 245, 210, 283), fill=(0, 240, 255, 255))  # glowing eyes
    d.ellipse((302, 245, 340, 283), fill=(255, 43, 214, 255))
    d.ellipse((230, 330, 282, 365), fill=(15, 15, 20, 255))  # nose
    # stitches (neon sutures)
    d.line((256, 120, 256, 205), fill=(255, 43, 214, 255), width=8)
    for y in range(130, 205, 22):
        d.line((240, y, 272, y + 8), fill=(255, 43, 214, 255), width=6)
    # gold grill
    d.rounded_rectangle((200, 385, 312, 415), radius=8, fill=(255, 196, 0, 255))
    for x in range(214, 312, 24):
        d.line((x, 387, x, 413), fill=(140, 90, 0, 255), width=3)
    # blood drip
    d.ellipse((380, 330, 410, 360), fill=(200, 0, 40, 255))
    d.rectangle((388, 345, 402, 400), fill=(200, 0, 40, 255))
    d.ellipse((384, 392, 406, 414), fill=(200, 0, 40, 255))
    return img.resize((size, size), Image.LANCZOS)

for s in (16, 32, 48, 128):
    panda(s).save(os.path.join(OUT, f"icon{s}.png"))
print("icons forged")
