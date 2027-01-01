# Each shot lists the clean plate, zero-based first frame, output frame count and optional source stride.
# Source stride 2 plays one-tick-per-frame captures at game speed on the 60 fps timeline.
# Each part lists its shots and local caption cues (first, end, position, headline, line, accent).
gold = "#ffbd42"
mint = "#56fff0"
rose = "#ff87cb"
ice = "#82deff"
# Locked to the seven pickup sounds in the continuous mix (part 05).
wake_frames = [16, 44, 60, 99, 127, 143, 159]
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
        [(0, 122, "top", "GATHER", "Build a Tile Bridge", mint)],
    ),
    ("07-rubin-rail", [("bank", 0, 189)], []),
    (
        "08-thread-the-needle",
        [("coolant", 0, 118), ("volt", 8, 117)],
        [],
    ),
    (
        "09-reduction-beam",
        [("guards", 0, 108)],
        [
            (
                0,
                108,
                "top",
                "REDUCTION BEAM",
                "Break through the wall",
                mint,
            )
        ],
    ),
    (
        "10-warp-pop",
        # Finish Ampere's wall break. Cut to Turing at frame 45 and hit at 91.
        [("guards", 108, 45), ("clash", 0, 137)],
        [(0, 89, "bottom", "WARP POP", "Unleash all 32 threads", gold)],
    ),
    (
        "11-warp-split",
        [("rise", 0, 233)],
        [(1, 163, "bottom", "WARP SPLIT", "Steer both halves at once", mint)],
    ),
    (
        "12-overclock",
        [("blast", 0, 150)],
        [(0, 116, "top", "OVERCLOCK", "", gold)],
    ),
    ("13-backflip", [("blast", 150, 144)], []),
    ("14-takeoff", [("arc", 0, 96)], []),
    # Carry the roll all the way to the Firehawk downbeat at 97.900s.
    ("15-glider", [("arc", 96, 154)], []),
    ("16-firehawk", [("get2fire", 0, 104), ("arcfire", 0, 198)], []),
    (
        "17-swarm",
        [("swarm", 0, 127)],
        [(4, 107, "bottom", "SWARM", "Smash through the drones", mint)],
    ),
    (
        "18-surge",
        [("surge", 0, 208)],
        [(3, 100, "bottom", "SURGE", "Go giant and smash both fists", gold)],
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
