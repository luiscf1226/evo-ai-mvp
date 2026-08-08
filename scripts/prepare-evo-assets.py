from __future__ import annotations

from collections import deque
from pathlib import Path

from PIL import Image, ImageEnhance, ImageFilter, ImageOps


ROOT = Path(__file__).resolve().parents[1]
MVP = ROOT / "assets" / "mvp"
BRAND = ROOT / "assets"


def remove_connected_background(image: Image.Image, tolerance: float = 34.0) -> Image.Image:
    """Remove the light backdrop connected to the image border, preserving the subject."""
    rgba = image.convert("RGBA")
    pixels = rgba.load()
    width, height = rgba.size
    seeds = [(x, y) for x in range(width) for y in (0, height - 1)]
    seeds += [(x, y) for y in range(height) for x in (0, width - 1)]
    queue: deque[tuple[int, int]] = deque()
    seen: set[tuple[int, int]] = set()
    reference = tuple(sum(pixels[x, y][channel] for x, y in seeds) / len(seeds) for channel in range(3))

    def near_background(x: int, y: int) -> bool:
        r, g, b, _ = pixels[x, y]
        distance = sum((value - reference[index]) ** 2 for index, value in enumerate((r, g, b))) ** 0.5
        return distance <= tolerance

    for seed in seeds:
        if seed in seen or not near_background(*seed):
            continue
        seen.add(seed)
        queue.append(seed)

    while queue:
        x, y = queue.popleft()
        pixels[x, y] = (*pixels[x, y][:3], 0)
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if 0 <= nx < width and 0 <= ny < height and (nx, ny) not in seen and near_background(nx, ny):
                seen.add((nx, ny))
                queue.append((nx, ny))

    # Soften only the alpha edge; keep the robot colors and highlights unchanged.
    alpha = rgba.getchannel("A").filter(ImageFilter.GaussianBlur(0.35))
    rgba.putalpha(alpha)
    return rgba


def crop_state(sheet: Image.Image, column: int, row: int) -> Image.Image:
    cell = sheet.crop((column * 512, row * 512, (column + 1) * 512, (row + 1) * 512))
    # Trim a little empty border while retaining the full podium and hands.
    return remove_connected_background(cell).crop((18, 10, 494, 504))


def save_pet_states() -> None:
    sheet = Image.open(MVP / "evo-ai-pet-states-sheet.png")
    names = [
        "pet-idle.png",
        "pet-greeting.png",
        "pet-thinking.png",
        "pet-celebration.png",
        "pet-encouragement.png",
        "pet-sleepy.png",
    ]
    for index, name in enumerate(names):
        state = crop_state(sheet, index % 3, index // 3)
        state.save(MVP / name, "PNG", optimize=True)


def save_logo_assets() -> None:
    source = Image.open(BRAND / "evo-ai-logo-concept-03.png")
    mark = remove_connected_background(source.crop((200, 120, 1060, 850)), tolerance=28)
    wordmark = remove_connected_background(source.crop((200, 820, 1080, 1165)), tolerance=28)

    mark = ImageOps.contain(mark, (512, 512), Image.Resampling.LANCZOS)
    mark_canvas = Image.new("RGBA", (512, 512), (0, 0, 0, 0))
    mark_canvas.alpha_composite(mark, ((512 - mark.width) // 2, (512 - mark.height) // 2))
    mark_canvas.save(BRAND / "evo-ai-logo-mark.png", "PNG", optimize=True)

    logo = Image.new("RGBA", (800, 200), (0, 0, 0, 0))
    logo_mark = ImageOps.contain(mark, (176, 176), Image.Resampling.LANCZOS)
    logo.alpha_composite(logo_mark, (12, (200 - logo_mark.height) // 2))
    logo_wordmark = ImageOps.contain(wordmark, (570, 118), Image.Resampling.LANCZOS)
    logo.alpha_composite(logo_wordmark, (215, (200 - logo_wordmark.height) // 2))
    logo.save(BRAND / "evo-ai-logo-horizontal.png", "PNG", optimize=True)

    dark = Image.new("RGBA", mark_canvas.size, (14, 27, 51, 255))
    dark.putalpha(mark_canvas.getchannel("A"))
    dark.save(BRAND / "evo-ai-logo-mark-dark.png", "PNG", optimize=True)
    white = Image.new("RGBA", mark_canvas.size, (255, 255, 255, 255))
    white.putalpha(mark_canvas.getchannel("A"))
    white.save(BRAND / "evo-ai-logo-mark-white.png", "PNG", optimize=True)


if __name__ == "__main__":
    save_pet_states()
    save_logo_assets()
    print("Prepared 6 pet states and 4 logo assets")
