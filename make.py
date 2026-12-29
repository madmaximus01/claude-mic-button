"""Makes "mic-button.mcpb", the file that puts the connector into Claude (dragged onto Settings, Desktop app, Extensions, Manage):   py -3 make.py"""
import pathlib, shutil, zipfile
from PIL import Image, ImageDraw
D = pathlib.Path(__file__).resolve().parent
im = Image.new("RGBA", (512, 512)); d = ImageDraw.Draw(im); W = (255, 255, 255, 255)
d.ellipse((16, 16, 496, 496), fill=(25, 130, 55, 255)); d.rounded_rectangle((201, 100, 311, 290), 55, fill=W)
d.arc((150, 160, 362, 350), 0, 180, fill=W, width=26); d.line((256, 345, 256, 405), fill=W, width=26); d.line((190, 408, 322, 408), fill=W, width=26)
im.save(D / "icon.png")
K = D / "node_modules" / "koffi"          # from npm install; only the part for 64-bit Windows goes along
for n in ("index.js", "package.json", "LICENSE.txt", "build/koffi/win32_x64/koffi.node") if K.exists() else ():
    (D / "koffi" / n).parent.mkdir(parents=True, exist_ok=True); shutil.copy(K / n, D / "koffi" / n)
with zipfile.ZipFile(D / "mic-button.mcpb", "w", zipfile.ZIP_DEFLATED) as z:
    # koffi (MIT, its licence goes along): lets the script talk to Windows, version 2.16.4, Windows x64 only
    for f in ("manifest.json", "server.js", "key.js", "words.js", "icon.png", "on.wav", "off.wav", *(p.relative_to(D).as_posix() for p in (D / "koffi").rglob("*") if p.is_file())): z.write(D / f, f)
print("made", D / "mic-button.mcpb")
