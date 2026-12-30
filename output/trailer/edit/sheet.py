from cut import (
    Image,
    ImageDraw,
    Path,
    cv,
    font,
    gold,
    label,
    length,
    parts,
    start,
)
from timeline import mint

thumbs = [
    1266,
    831,
    461,
    55,
    163,
    55,
    73,
    104,
    95,
    113,
    87,
    83,
    123,
    43,
    14,
    68,
    73,
    142,
    309,
    112,
]
sheet = Image.new("RGB", (2020, 1860), "#070d20")
d = ImageDraw.Draw(sheet)
logo = Image.open("logo.png").convert("RGBA")
logo.thumbnail((399, 102))
sheet.paste(logo, (38, 27), logo)
label(d, (1982, 89), "SCENE SELECT    /    1080p60", font(42), mint, anchor="rs")
rows = []
for i, (name, shots, cues) in enumerate(parts):
    source = "../parts/" + name + ".mp4"
    cap = cv.VideoCapture(source)
    cap.set(1, thumbs[i])
    ok, im = cap.read()
    assert ok
    cap.release()
    x = 32 + 492 * (i % 4)
    y = 154 + 338 * (i // 4)
    sheet.paste(
        Image.fromarray(cv.cvtColor(im, cv.COLOR_BGR2RGB)).resize(
            (480, 270), Image.Resampling.LANCZOS
        ),
        (x, y),
    )
    number, subject = name.split("-", 1)
    label(d, (x, y + 308), number, font(39), gold)
    label(d, (x + 52, y + 308), subject.replace("-", " ").upper(), font(35), "white")
    label(
        d,
        (x + 476, y + 306),
        f"{start(i) / 60:.2f}s",
        font(24, False),
        mint,
        anchor="rs",
    )
    rows.append(
        f"{number}\t{start(i) / 60:.3f}\t{length(i) / 60:.3f}\t{length(i)}\tparts/{name}.mp4"
    )
sheet.save("../Scenes.jpg", quality=95, subsampling=0)
Path("index.tsv").write_text(
    "Part\tStart (s)\tLength (s)\tFrames\tFile\n" + "\n".join(rows) + "\n"
)
