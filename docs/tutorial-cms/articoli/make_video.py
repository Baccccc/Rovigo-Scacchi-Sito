"""Monta le schermate del percorso reale in un breve video tutorial."""

from pathlib import Path
import math
import subprocess

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parent
SHOTS = ROOT / "shots"
FRAMES = ROOT / "video-frames"
FRAMES.mkdir(exist_ok=True)
VIDEO = ROOT / "tutorial-articoli.mp4"
SIZE = (1440, 900)
ORANGE = (255, 124, 10)
FONT = ImageFont.truetype("C:/Windows/Fonts/seguisb.ttf", 32)
SMALL = ImageFont.truetype("C:/Windows/Fonts/seguisb.ttf", 17)

# Ogni schermata arriva dal CMS aperto in formato desktop. Le transizioni mostrano
# lo stato prima del clic e il risultato dell'operazione eseguita.
SCENES = [
    ("Apri Notizie nel menu a sinistra", [("01-home.png", (80, 191)), ("02-notizie.png", None)]),
    ("Clicca Add an entry", [("02-notizie.png", (1345, 29)), ("03-nuovo-articolo.png", None)]),
    ("Scrivi il titolo dell'articolo", [("03-nuovo-articolo.png", (800, 205)), ("04-titolo.png", None)]),
    ("Dai un nome al file", [("04-titolo.png", (800, 118)), ("05-nome-file.png", None)]),
    ("Lascia Bozza mentre prepari l'articolo", [("05-nome-file.png", (800, 294)), ("06-stato.png", None)]),
    ("Aggiungi data e sommario", [("05-nome-file.png", (800, 386)), ("07-data-sommario.png", None)]),
    ("Scegli una foto e descrivila", [("08-libreria-anni.png", (190, 130)), ("09-foto-da-scegliere.png", (720, 435)), ("07-data-sommario.png", None)]),
    ("Scrivi il testo nei paragrafi", [("07-data-sommario.png", None), ("12-testo.png", (800, 440))]),
    ("Clicca Save per salvare la bozza", [("12-testo.png", None), ("13-prima-salva.png", (1350, 28)), ("14-bozza-salvata.png", None)]),
    ("Cerca l'articolo e riaprilo", [("15-ricerca-articolo.png", (500, 145)), ("16-riaperto.png", None)]),
    ("Modifica titolo o testo, poi salva", [("16-riaperto.png", (800, 130)), ("17-titolo-modificato.png", None), ("18-testo-modificato.png", None), ("20-modifica-salvata.png", None)]),
    ("Quando è pronto, scegli Pubblicato e salva", [("28-menu-pubblicazione-da-bozza.png", (800, 294)), ("29-stato-pubblicato.png", (1350, 28)), ("30-pubblicato-salvato.png", None)]),
    ("Per toglierlo dal sito, scegli Archiviato e salva", [("31-menu-archiviazione-da-pubblicato.png", (800, 327)), ("32-stato-archiviato-dopo-pubblicato.png", (1350, 28)), ("33-archiviato-salvato.png", None)]),
]


def make_frame(filename: str, caption: str, number: int, click: tuple[int, int] | None, output: Path) -> None:
    base = Image.open(SHOTS / filename).convert("RGB").resize(SIZE, Image.Resampling.LANCZOS).convert("RGBA")
    overlay = Image.new("RGBA", SIZE, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    draw.rectangle((0, 794, SIZE[0], SIZE[1]), fill=(17, 18, 20, 238))
    draw.rounded_rectangle((25, 812, 82, 866), radius=12, fill=ORANGE)
    draw.text((42, 824), f"{number:02d}", font=SMALL, fill=(18, 18, 18))
    draw.text((105, 818), caption, font=FONT, fill=(255, 255, 255))
    if click is not None:
        x = int(click[0] * SIZE[0] / 1425)
        y = int(click[1] * SIZE[1] / 891)
        draw.ellipse((x - 29, y - 29, x + 29, y + 29), outline=ORANGE, width=7)
        draw.ellipse((x - 6, y - 6, x + 6, y + 6), fill=ORANGE)
    Image.alpha_composite(base, overlay).convert("RGB").save(output, quality=89, subsampling=0)


rendered = []
for scene_number, (caption, phases) in enumerate(SCENES, start=1):
    scene_frames = []
    for phase_number, (filename, click) in enumerate(phases, start=1):
        output = FRAMES / f"{scene_number:02d}-{phase_number:02d}.jpg"
        make_frame(filename, caption, scene_number, click, output)
        scene_frames.append((filename, click))
    rendered.append((caption, scene_frames))


def decorated_image(filename: str, caption: str, number: int) -> Image.Image:
    image = Image.open(SHOTS / filename).convert("RGB").resize(SIZE, Image.Resampling.LANCZOS)
    draw = ImageDraw.Draw(image)
    draw.rectangle((0, 794, SIZE[0], SIZE[1]), fill=(17, 18, 20))
    draw.rounded_rectangle((25, 812, 82, 866), radius=12, fill=ORANGE)
    draw.text((42, 824), f"{number:02d}", font=SMALL, fill=(18, 18, 18))
    draw.text((105, 818), caption, font=FONT, fill=(255, 255, 255))
    return image


FPS = 10
FRAMES_PER_SCENE = 5 * FPS
TOTAL_FRAMES = len(rendered) * FRAMES_PER_SCENE
process = subprocess.Popen(
    [
        "ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "1440x900",
        "-r", str(FPS), "-i", "-", "-c:v", "libx264",
        "-preset", "veryfast", "-crf", "22", "-pix_fmt", "yuv420p",
        "-movflags", "+faststart", str(VIDEO),
    ],
    stdin=subprocess.PIPE,
    stderr=subprocess.PIPE,
)
try:
    for scene_index, (caption, phases) in enumerate(rendered):
        phase_count = len(phases)
        phase_sizes = [FRAMES_PER_SCENE // phase_count] * phase_count
        for index in range(FRAMES_PER_SCENE % phase_count):
            phase_sizes[index] += 1
        scene_position = 0
        for phase_index, ((filename, click), phase_size) in enumerate(zip(phases, phase_sizes)):
            base = decorated_image(filename, caption, scene_index + 1)
            for frame_index in range(phase_size):
                frame = base.copy()
                draw = ImageDraw.Draw(frame)
                if click is not None:
                    target_x = click[0] * SIZE[0] / 1425
                    target_y = click[1] * SIZE[1] / 891
                    progress = frame_index / max(phase_size - 1, 1)
                    travel = min(progress / 0.65, 1)
                    travel = travel * travel * (3 - 2 * travel)
                    x = round(target_x - 85 * (1 - travel))
                    y = round(target_y + 60 * (1 - travel))
                    radius = 25 + round(5 * math.sin(progress * math.pi * 3) ** 2)
                    draw.ellipse((x - radius, y - radius, x + radius, y + radius), outline=ORANGE, width=6)
                    draw.ellipse((x - 6, y - 6, x + 6, y + 6), fill=ORANGE)
                position = scene_index * FRAMES_PER_SCENE + scene_position + frame_index + 1
                draw.rectangle((0, 894, round(SIZE[0] * position / TOTAL_FRAMES), 899), fill=ORANGE)
                process.stdin.write(frame.tobytes())
            scene_position += phase_size
finally:
    process.stdin.close()
error = process.stderr.read().decode("utf-8", errors="replace")
if process.wait() != 0:
    raise RuntimeError(error)
print(VIDEO)
