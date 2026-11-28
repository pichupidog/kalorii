"""Трассировка пиктограммы из референса в SVG-путь (контуры штриха)."""

import json
import math
from collections import defaultdict

import numpy as np
from PIL import Image, ImageDraw

SRC = r"C:\Users\Jopa Kota\.dsh\attachments\v1\objects\1a\1a5647782dace376151201ce3ee60d15af990c932bd176926e09b4bce0f5d8ed"
OUT = r"D:\VibeCode\scripts\traced-body.json"

CROP = (78, 22, 352, 400)  # левая фигура целиком


def load_ink() -> np.ndarray:
    image = Image.open(SRC).convert("L").crop(CROP)
    arr = np.array(image)
    return arr < 110


def boundary_edges(mask: np.ndarray) -> set:
    height, width = mask.shape
    edges = set()
    ys, xs = np.nonzero(mask)
    for y, x in zip(ys.tolist(), xs.tolist()):
        if y == 0 or not mask[y - 1, x]:
            edges.add(((x, y), (x + 1, y)))
        if y == height - 1 or not mask[y + 1, x]:
            edges.add(((x, y + 1), (x + 1, y + 1)))
        if x == 0 or not mask[y, x - 1]:
            edges.add(((x, y), (x, y + 1)))
        if x == width - 1 or not mask[y, x + 1]:
            edges.add(((x + 1, y), (x + 1, y + 1)))
    return edges


def trace_loops(edges: set) -> list:
    adjacency = defaultdict(list)
    for a, b in edges:
        adjacency[a].append(b)
        adjacency[b].append(a)

    visited = set()
    loops = []
    for edge in edges:
        if edge in visited:
            continue
        start, current = edge
        loop = [start, current]
        visited.add(edge)
        visited.add((current, start))
        prev = start
        while True:
            nxt = None
            for candidate in adjacency[current]:
                if (current, candidate) in visited:
                    continue
                nxt = candidate
                break
            if nxt is None:
                break
            visited.add((current, nxt))
            visited.add((nxt, current))
            loop.append(nxt)
            prev, current = current, nxt
            if current == start:
                break
        if len(loop) > 4:
            loops.append(loop)
    return loops


def rdp(points: list, epsilon: float) -> list:
    if len(points) < 3:
        return points
    first, last = points[0], points[-1]
    index, distance_max = 0, 0.0
    for i in range(1, len(points) - 1):
        p = points[i]
        dx, dy = last[0] - first[0], last[1] - first[1]
        norm = math.hypot(dx, dy)
        if norm == 0:
            d = math.hypot(p[0] - first[0], p[1] - first[1])
        else:
            d = abs(dy * p[0] - dx * p[1] + last[0] * first[1] - last[1] * first[0]) / norm
        if d > distance_max:
            index, distance_max = i, d
    if distance_max > epsilon:
        left = rdp(points[: index + 1], epsilon)
        right = rdp(points[index:], epsilon)
        return left[:-1] + right
    return [first, last]


def simplify_loop(loop: list, epsilon: float) -> list:
    closed = loop + [loop[0]]
    reduced = rdp(closed, epsilon)
    if reduced and reduced[-1] == reduced[0]:
        reduced = reduced[:-1]
    return reduced


def main() -> None:
    ink = load_ink()
    edges = boundary_edges(ink)
    loops = trace_loops(edges)
    print("loops:", len(loops), "sizes:", sorted((len(l) for l in loops), reverse=True)[:10])

    simplified = [simplify_loop(loop, 1.4) for loop in loops]
    simplified = [loop for loop in simplified if len(loop) >= 8]
    print("kept:", len(simplified), "points:", sum(len(l) for l in simplified))

    all_points = [p for loop in simplified for p in loop]
    min_x = min(p[0] for p in all_points)
    max_x = max(p[0] for p in all_points)
    min_y = min(p[1] for p in all_points)
    max_y = max(p[1] for p in all_points)
    print("bbox:", min_x, min_y, max_x, max_y, "size:", max_x - min_x, max_y - min_y)

    # вписываем в поле 300x400 с отступами
    pad_x, pad_y = 22, 12
    scale = min((300 - pad_x * 2) / (max_x - min_x), (400 - pad_y * 2) / (max_y - min_y))
    offset_x = (300 - (max_x - min_x) * scale) / 2
    offset_y = (400 - (max_y - min_y) * scale) / 2

    def to_svg(point):
        x = (point[0] - min_x) * scale + offset_x
        y = (point[1] - min_y) * scale + offset_y
        return round(x, 1), round(y, 1)

    paths = []
    for loop in simplified:
        pts = [to_svg(p) for p in loop]
        d = "M " + " L ".join(f"{x} {y}" for x, y in pts) + " Z"
        paths.append(d)

    with open(OUT, "w", encoding="utf-8") as handle:
        json.dump(paths, handle, ensure_ascii=False, indent=1)
    print("path chars:", sum(len(p) for p in paths))

    # превью: рисуем контуры, чтобы глазами проверить форму
    preview = Image.new("RGB", (300, 400), "white")
    draw = ImageDraw.Draw(preview)
    for loop in simplified:
        pts = [to_svg(p) for p in loop]
        draw.line(pts + [pts[0]], fill=(40, 40, 120), width=2)
    preview.resize((600, 800), Image.LANCZOS).save(r"D:\VibeCode\shots\_trace-preview.png")
    print("preview saved")


if __name__ == "__main__":
    main()
