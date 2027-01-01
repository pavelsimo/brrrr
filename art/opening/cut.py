"""Build the editable 24 fps video edit with live radio captions."""

from pathlib import Path

import blf
import bpy as b

root = Path(__file__).resolve().parents[2]
film = root / "output/opening"
fonts = root / "output/trailer/edit"
b.ops.wm.read_homefile(app_template="Video_Editing")
s = b.context.scene
s.name = "BLACKOUT   /   Bring them home"
s.render.fps = 24
s.render.fps_base = 1
s.render.resolution_percentage = 100
s.frame_start = 1
s.frame_end = 68 * 24
seq = s.sequence_editor_create()
strips = seq.strips
s.render.filepath = "//Blackout"
s.render.ffmpeg.audio_codec = "AAC"
s.render.ffmpeg.audio_bitrate = 192
s.render.ffmpeg.constant_rate_factor = "PERC_LOSSLESS"
s.render.ffmpeg.ffmpeg_preset = "GOOD"
s.render.ffmpeg.gopsize = 48
s.render.ffmpeg.audio_mixrate = 48000
s.render.ffmpeg.audio_channels = "STEREO"
s.render.use_sequencer = True
s.view_settings.view_transform = "Standard"
s.render.dither_intensity = 0
for i, name in enumerate(
    ["Stereo mix", "Picture", "Top matte", "Lower matte", "Radio", "Speaker"], 1
):
    seq.channels[i].name = name
strips.new_sound("Score + effects", str(film / "mix.wav"), 1, 1)
frame = 1
for source in sorted((film / "plates").glob("*.mp4")):
    label = source.stem.split("-")[1]
    clip = strips.new_movie(label, str(source), 2, frame)
    s.timeline_markers.new(label, frame=frame)
    frame += clip.content_duration
    print(label, frame)
assert frame == s.frame_end + 1
for ch, offset in [(3, 1000), (4, -1000)]:
    matte = strips.new_effect(
        name="Letterbox", type="COLOR", channel=ch, frame_start=1, length=s.frame_end
    )
    matte.color = (0, 0, 0)
    matte.blend_type = "ALPHA_OVER"
    matte.transform.offset_y = offset


def face(name):
    path = str(fonts / (name + ".ttf"))
    f = b.data.fonts.load(path)
    f.pack()
    return f, blf.load(path)


body = face("sans")
bold = face("bold")
gold = (1, 0.55, 0.067, 1)
cyan = (0.128, 0.852, 1, 1)
rose = (1, 0.127, 0.286, 1)


def radio(start, end, speaker, line):
    a = 1 + round(start * 24)
    n = round(end * 24) - a + 1

    def text(words, font, size, ch, x, color):
        t = strips.new_effect(
            name=words, type="TEXT", channel=ch, frame_start=a, length=n
        )
        t.font = font[0]
        t.font_size = size
        t.text = words
        t.color = color
        t.location = (x / 1920, 40 / 1080)
        t.blend_type = "ALPHA_OVER"

    def width(words, font, size):
        blf.size(font[1], size)
        return blf.dimensions(font[1], words)[0]

    tag = speaker + "   /"
    tagw = width(tag, bold, 52)
    linew = width(line, body, 46)
    text(
        tag,
        bold,
        52,
        6,
        950 - linew / 2,
        {"07": gold, "08": cyan, "MIRAGE": rose}[speaker],
    )
    text(line, body, 46, 5, 970 + tagw / 2, (1, 1, 1, 1))


radio(1.33, 4.14, "08", "Twelve cities. Millions of threads.")
radio(4.34, 7.36, "08", "And you still think you’re the fastest?")
radio(7.6, 9.73, "07", "I don’t see you ahead of me.")
radio(10.16, 12.25, "08", "Here. I made this for you.")
radio(15.15, 17.65, "07", "Thanks, 08. I’ll keep it close.")
radio(18.91, 21.39, "07", "08? Did the whole city just freeze?")
radio(22, 24.31, "08", "He’s on every channel.")
radio(30.61, 32.27, "08", "Mirage.")
radio(33.56, 35.43, "MIRAGE", "So many voices.")
radio(35.68, 37.72, "MIRAGE", "I only need one.")
radio(43.83, 45.45, "MIRAGE", "Mine.")
radio(46.43, 48.95, "08", "07… can you hear me?")
radio(50.04, 52.4, "07", "I followed the signal from your gift.")
radio(52.75, 54.38, "08", "You kept it?")
radio(56.24, 58.4, "07", "Of course. Where are the others?")
radio(58.6, 61.73, "08", "Mirage trapped millions across the cluster.")
radio(61.92, 64.21, "08", "But a warp only holds 32.")
radio(64.39, 67.48, "07", "Then we keep going until everyone’s home.")
s.frame_set(1)
b.ops.wm.save_as_mainfile(
    filepath=str(film / "Blackout.blend"), compress=True, relative_remap=True
)
