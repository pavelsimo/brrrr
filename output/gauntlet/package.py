"""Bundle the existing Vite production output with a local-only Python launcher."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
here = Path(__file__).resolve().parent
build = here.parents[1] / 'dist'
assert (build / 'index.html').is_file()
with ZipFile(here / 'BRRRR.zip', 'w', compression=ZIP_DEFLATED, compresslevel=2) as archive:
    for file in sorted(build.rglob('*')):
        if file.is_file():
            archive.write(file, 'brrrr/' + file.relative_to(build).as_posix())
    for name in ('index.html', 'before.js', 'after.js', 'runs.json'):
        archive.write(here / 'replay' / name, 'replay/' + name)
    archive.writestr('play.py', '''from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
import webbrowser

root = Path(__file__).resolve().parent
handler = partial(SimpleHTTPRequestHandler, directory=root)
with ThreadingHTTPServer(("127.0.0.1", 4398), handler) as server:
    base = "http://127.0.0.1:4398/"
    url = base + ("replay/" if "--replay" in sys.argv else "brrrr/")
    print("Replay room", base + "replay/")
    print("BRRRR", url, "   Press Ctrl+C to stop.")
    webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
''')
    archive.writestr('README.txt', '''BRRRR  /  Local build

Extract the archive into its own folder. With Python 3 installed, run
python3 play.py
On Windows use py play.py. The browser opens on the game.
Keep the terminal open while playing. Press Ctrl+C to stop.
If another preview is using port 4398, close that preview first.
To use another static server, serve this folder and visit /brrrr/.

Press F on the title screen for Free Play and all twelve cities.
Use WASD or the arrows to steer, Space to jump and Shift to Gather.
Release the charge with Spread. See Settings for Hold Gather.
Saves live in the browser and are specific to the address and port.

To open the replay room, run python3 play.py --replay or visit /replay/
while the game server is running. It starts at the approach to the train.
Select Before or Revised, an ordinary or fast run, then Play. Spawn plays
the full tape. You can scrub, jump to the guardian or take control with
the keyboard. In this silent viewer Shift always uses hold-to-Gather.
Shuffle A/B masks the selectors until you choose Reveal. This is a local
review tool. It does not award medals, write saves or change the game.
''')
