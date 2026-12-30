# Each shot lists the clean plate, zero-based first frame, output frame count and optional source stride.
# Source stride 2 plays one-tick-per-frame captures at game speed on the 60 fps timeline.
# Each part lists its shots and local caption cues (first, end, position, headline, line, accent).
gold = "#ffbd42"
mint = "#56fff0"
rose = "#ff87cb"
ice = "#82deff"
# First 60 fps pictures at or after the 120 Hz pickup ticks in the Rubin tape.
wake_frames = [(tick - 204 + 1) // 2 for tick in (235, 291, 324, 401, 457, 490, 521)]
# Frame offsets use the 60 fps delivery clock, including the 24 fps film.
parts = [
    ("01-rush-hour", [("blackout", 0, 1500)], []),
    ("02-capture", [("blackout", 1500, 1230)], []),
    ("03-first-reply", [("blackout", 2730, 780)], []),
    ("04-gpu-cities", [("blackout", 3510, 570)], []),
    (
        "05-wake-the-crew",
        [("recruits", 0, 180)],
        [(0, 180, "crew", "WAKE THE CREW", "THREADS", gold)],
    ),
    (
        "06-gather",
        [("gather", 0, 123)],
        [(0, 122, "top", "GATHER", "Bring the crew together", mint)],
    ),
    ("07-ada-rail", [("bank", 0, 189)], []),
    (
        "08-thread-the-needle",
        [("volt", 46, 235)],
        [],
    ),
    (
        "09-sync-barrier",
        [("guards", 0, 108)],
        [
            (
                0,
                108,
                "top",
                "SYNCTHREADS BARRIER",
                "No escape until they fall",
                rose,
            )
        ],
    ),
    (
        "10-warp-pop",
        # Continuous Blackwell run. Only ticks 6647–6704 play at half speed.
        [
            ("guards", 108, 45),
            ("clash", 0, 38, 2),
            ("clash", 76, 58),
            ("clash", 134, 41, 2),
        ],
        [(0, 89, "bottom", "WARP POP", "Unleash all 32 threads", gold)],
    ),
    (
        "11-warp-split",
        [("rise", 2, 233)],
        [(1, 163, "bottom", "WARP SPLIT", "Steer both halves at once", mint)],
    ),
    (
        "12-overclock",
        [("blast", 9, 150)],
        [(0, 116, "top", "OVERCLOCK", "", gold)],
    ),
    ("13-backflip", [("close", 0, 144)], []),
    ("14-rail-jump", [("rubin", 25, 96, 2)], []),
    ("15-glider", [("arc", 28, 154, 2)], []),
    ("16-firehawk", [("get2fire", 0, 104), ("arcfire", 1, 198)], []),
    # Cut on the first gauntlet's recoil. Keep each tick of Deadlock's
    # dive and the eye stomp for a half-speed replay on the 60 fps timeline.
    (
        "17-surge",
        [("surge", 0, 95, 2), ("surge", 190, 32)],
        [(4, 107, "bottom", "SURGE", "Break the gauntlet", mint)],
    ),
    (
        "18-deadlock",
        [("deadlock", 0, 208)],
        [(3, 100, "bottom", "DEADLOCK", "Stomp the eye", gold)],
    ),
    (
        "19-mirage",
        [
            ("lockdown", 0, 68),
            ("warden", 0, 82),
            ("incoming", 0, 54),
            ("duel", 0, 186),
        ],
        [(68, 150, "story", "STOP ", "MIRAGE", rose)],
    ),
    ("20-play", [("title", 0, 220)], []),
]


def length(i):
    return sum(shot[2] for shot in parts[i][1])


def start(i):
    return sum(length(k) for k in range(i))


total = start(len(parts))
if __name__ == "__main__":
    for i, (name, shots, labels) in enumerate(parts):
        print(f"{name:20} {start(i):4} {start(i) / 60:.3f} {length(i) / 60:.3f}")
    print(total, total / 60)
