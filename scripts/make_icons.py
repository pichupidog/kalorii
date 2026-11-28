"""Генерация иконок приложения: градиент + белое кольцо с галочкой."""

from PIL import Image, ImageDraw

OUT = r"D:\VibeCode\public\icons"
SS = 4  # суперсэмплинг

# Углы градиента (слева-сверху -> справа-снизу)
TL = (72, 228, 122)
TR = (52, 199, 89)
BL = (33, 170, 76)
BR = (26, 138, 62)


def gradient(size: int) -> Image.Image:
    small = Image.new("RGB", (2, 2))
    small.putpixel((0, 0), TL)
    small.putpixel((1, 0), TR)
    small.putpixel((0, 1), BL)
    small.putpixel((1, 1), BR)
    return small.resize((size, size), Image.BILINEAR)


def draw_icon(size: int, ring_scale: float = 1.0) -> Image.Image:
    s = size * SS
    img = gradient(s)
    draw = ImageDraw.Draw(img)

    cx = cy = s / 2
    r = s * 0.285 * ring_scale
    w = s * 0.072 * ring_scale
    draw.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(255, 255, 255), width=int(w))

    # галочка внутри кольца
    k = s * ring_scale
    pts = [
        (cx - 0.125 * k, cy + 0.012 * k),
        (cx - 0.032 * k, cy + 0.105 * k),
        (cx + 0.128 * k, cy - 0.085 * k),
    ]
    draw.line(pts, fill=(255, 255, 255), width=int(s * 0.066 * ring_scale), joint="curve")

    # скруглённые концы
    rad = s * 0.033 * ring_scale
    for px, py in (pts[0], pts[-1]):
        draw.ellipse([px - rad, py - rad, px + rad, py + rad], fill=(255, 255, 255))

    return img.resize((size, size), Image.LANCZOS)


def lowpass(size: int) -> Image.Image:
    """Оптическое уменьшение через несколько шагов — чище края."""
    img = draw_icon(size * 2)
    return img.resize((size, size), Image.LANCZOS)


def main() -> None:
    sizes = {
        "icon-180.png": 180,
        "icon-192.png": 192,
        "icon-512.png": 512,
    }
    for name, size in sizes.items():
        lowpass(size).save(f"{OUT}\\{name}", optimize=True)
        print("saved", name, size)

    # maskable: чуть меньше контента, чтобы не резалось маской
    maskable = draw_icon(1024, ring_scale=0.78)
    maskable.resize((512, 512), Image.LANCZOS).save(f"{OUT}\\icon-maskable-512.png", optimize=True)
    print("saved icon-maskable-512.png 512")


if __name__ == "__main__":
    main()
