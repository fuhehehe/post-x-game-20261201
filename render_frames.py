#!/usr/bin/env python3
"""Render every frame of the entry video with PIL.

Scenes (1280x720, 30 fps, 36 s total):
  A 0.0-6.0s   hook: the ONE prompt on screen
  B 6.0-17.0s  the agent working: terminal typing my real build commands
  C 17.0-33.5s real gameplay, drawn from trace.json — frames produced by
               running the actual game logic (game.js runHeadless) in Node
  D 33.5-36s   gameplay continues under the make.fun referral end card
               (the card itself is overlaid by ffmpeg afterwards, per the
               press guide; this script only renders the clip beneath it)
"""
import json, math, os
from PIL import Image, ImageDraw, ImageFont

W, H, FPS = 1280, 720, 30
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "frames_tmp")
os.makedirs(OUT, exist_ok=True)

FB = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FR = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
FM = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"
FMB = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"

def font(path, size):
    try:
        return ImageFont.truetype(path, size)
    except OSError:
        return ImageFont.load_default()

def text_center(d, y, s, f, fill):
    w = d.textlength(s, font=f)
    d.text(((W - w) / 2, y), s, font=f, fill=fill)

def rounded(d, box, rad, fill=None, outline=None, width=2):
    d.rounded_rectangle(box, radius=rad, fill=fill, outline=outline, width=width)

# ---------------- scene A: the prompt ----------------
PROMPT = "Make a tiny browser game where a hungry fox catches falling apples and dodges rotten ones."

def scene_a(f):
    t = f / FPS
    img = Image.new("RGB", (W, H), (16, 18, 26))
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W, 8], fill=(196, 28, 131))  # make.fun magenta bar
    if t >= 0.2:
        text_center(d, 70, "ONE PROMPT.", font(FB, 96), (255, 255, 255))
    if t >= 1.2:
        text_center(d, 190, "typed to an AI agent — while you watch", font(FR, 30), (170, 180, 200))
    if t >= 1.8:
        # prompt box, typed out char by char
        n = int((t - 1.8) / 0.045)
        shown = PROMPT[:max(0, n)]
        rounded(d, [90, 280, W - 90, 470], 18, fill=(32, 36, 48), outline=(196, 28, 131), width=3)
        # wrap manually into two lines
        words, lines, cur = shown.split(" "), [], ""
        for w_ in words:
            if d.textlength(cur + " " + w_, font=font(FR, 34)) > W - 220:
                lines.append(cur); cur = w_
            else:
                cur = (cur + " " + w_).strip()
        lines.append(cur)
        y = 310
        for ln in lines:
            d.text((140, y), ln, font=font(FR, 34), fill=(255, 255, 255))
            y += 52
        if n < len(PROMPT) and int(t * 2) % 2 == 0:
            d.text((140 + d.textlength(lines[-1], font=font(FR, 34)) + 6, y - 52),
                   "|", font=font(FR, 34), fill=(255, 215, 94))
    if t >= 4.6:
        text_center(d, 520, "ONE GAME.  60 SECONDS.  3 LIVES.", font(FB, 44), (255, 215, 94))
    if t >= 5.3:
        text_center(d, 600, "no code written by hand — the agent did it all", font(FR, 26), (150, 160, 180))
    return img

# ---------------- scene B: terminal ----------------
TERM_LINES = [
    ("$ ", "ls"),
    ("", "index.html   game.js   main.ts"),
    ("$ ", "node -e \"require('./game.js').runHeadless(20261201, 20, 30)\""),
    ("", "frames: 600   score: 140   lives: 1   — the fox plays!"),
    ("$ ", "python3 render_frames.py   # draw every video frame"),
    ("", "1080 frames  1280x720  30fps"),
    ("$ ", "ffmpeg -i clip.mp4 -i card-16x9.webm ...  # end card + code"),
    ("", "rendering video.mp4 …"),
]
LINE_H = 52

def scene_b(f):
    t = f / FPS - 6.0
    img = Image.new("RGB", (W, H), (13, 17, 23))
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W, 8], fill=(196, 28, 131))
    text_center(d, 26, "THE AGENT, AT WORK", font(FB, 40), (255, 255, 255))
    # terminal window
    rounded(d, [70, 100, W - 70, H - 60], 14, fill=(13, 17, 23), outline=(60, 70, 90), width=2)
    d.ellipse([96, 122, 112, 138], fill=(255, 95, 86))
    d.ellipse([124, 122, 140, 138], fill=(255, 189, 46))
    d.ellipse([152, 122, 168, 138], fill=(39, 201, 63))
    d.text((190, 116), "agent — bash", font=font(FM, 22), fill=(150, 160, 180))
    # lines appear one by one, ~1.15s each
    y = 160
    for i, (prompt, body) in enumerate(TERM_LINES):
        start = 0.3 + i * 1.15
        if t < start:
            break
        lt = t - start
        if prompt:
            chars = int(lt / 0.03)
            shown = (prompt + body)[:chars]
            d.text((100, y), shown, font=font(FM, 26), fill=(120, 220, 130) if shown.startswith("$") else (230, 230, 230))
            if chars < len(prompt + body) and int(t * 3) % 2 == 0:
                d.text((100 + d.textlength(shown, font=font(FM, 26)), y), "▋", font=font(FM, 26), fill=(120, 220, 130))
        else:
            if lt > 0.15:
                d.text((100, y), body, font=font(FM, 26), fill=(200, 200, 200))
        y += LINE_H
        if y > H - 110:
            break
    return img

# ---------------- scene C: real gameplay ----------------
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "trace.json")) as fh:
    TRACE = json.load(fh)

def make_bg():
    img = Image.new("RGB", (W, H), (143, 208, 255))
    d = ImageDraw.Draw(img)
    for yy in range(H):
        r = int(143 + (223 - 143) * yy / H)
        g = int(208 + (246 - 208) * yy / H)
        b = int(255 + (200 - 255) * yy / H)
        d.line([(0, yy), (W, yy)], fill=(r, g, b))
    d.ellipse([1080, 40, 1160, 120], fill=(255, 217, 77))
    for cx, cy in [(180, 110), (600, 80), (940, 170)]:
        d.ellipse([cx - 40, cy - 24, cx + 40, cy + 24], fill=(255, 255, 255))
        d.ellipse([cx - 10, cy - 34, cx + 60, cy + 14], fill=(255, 255, 255))
    # hills + ground (game coords 640x400 -> 1280x720: x*2, y*1.8)
    d.polygon([(0, 540), (360, 450), (720, 540), (1040, 612), (1280, 531), (1280, 720), (0, 720)], fill=(111, 191, 74))
    d.rectangle([0, 634, W, 720], fill=(93, 168, 60))
    d.rectangle([0, 634, W, 644], fill=(76, 143, 49))
    return img

BG = make_bg()
SX, SY = 2.0, 1.8

def draw_fox(d, fx, fy):
    # fy = ground line in px; fox body centre above it
    cx, cy = fx, fy - 40
    d.ellipse([cx - 66, cy + 14, cx - 30, cy + 32], fill=(232, 106, 44))   # tail
    d.ellipse([cx - 78, cy + 16, cx - 58, cy + 30], fill=(255, 255, 255))  # tail tip
    d.polygon([(cx - 32, cy - 28), (cx - 20, cy - 62), (cx - 4, cy - 32)], fill=(232, 106, 44))  # ears
    d.polygon([(cx + 4, cy - 32), (cx + 20, cy - 62), (cx + 32, cy - 28)], fill=(232, 106, 44))
    d.ellipse([cx - 64, cy - 40, cx + 64, cy + 40], fill=(244, 118, 47))   # body
    d.ellipse([cx + 28, cy + 14, cx + 56, cy + 32], fill=(255, 255, 255))  # muzzle
    d.ellipse([cx + 16, cy - 16, cx + 22, cy - 10], fill=(34, 34, 34))     # eyes
    d.ellipse([cx + 44, cy - 16, cx + 50, cy - 10], fill=(34, 34, 34))
    d.ellipse([cx + 52, cy + 8, cx + 59, cy + 15], fill=(34, 34, 34))      # nose

def scene_c(f):
    idx = min(int((f / FPS - 17.0) * 30), len(TRACE) - 1)
    fr = TRACE[max(0, idx)]
    img = BG.copy()
    d = ImageDraw.Draw(img)
    for it in fr["items"]:
        x, y = it["x"] * SX, it["y"] * SY
        good = it["kind"] == "apple"
        d.ellipse([x - 26, y - 26, x + 26, y + 26], fill=(230, 57, 70) if good else (122, 158, 63))
        d.line([x, y - 26, x + 6, y - 40], fill=(122, 74, 33), width=4)
        d.ellipse([x + 10, y - 36, x + 26, y - 26], fill=(63, 125, 44))
        if not good:
            d.ellipse([x - 12, y - 8, x - 6, y - 2], fill=(74, 52, 25))
            d.ellipse([x + 6, y + 4, x + 12, y + 10], fill=(74, 52, 25))
    draw_fox(d, fr["foxX"] * SX, 634)
    # HUD bar
    d.rectangle([0, 0, W, 64], fill=(0, 0, 0))
    d.text((24, 12), "SCORE  %d" % fr["score"], font=font(FB, 34), fill=(255, 215, 94))
    hearts = "♥" * max(0, fr["lives"]) + "♡" * max(0, 3 - fr["lives"])
    d.text((560, 12), hearts, font=font(FB, 34), fill=(255, 90, 90))
    d.text((1050, 12), "%ds" % math.ceil(fr["timeLeft"]), font=font(FB, 34), fill=(255, 255, 255))
    d.text((24, 668), "▶ PLAYING THE REAL GAME — fox & falling apples", font=font(FB, 26), fill=(255, 255, 255))
    if fr["message"] and fr["message"] != "Catch the apples!":
        d.text((900, 668), fr["message"], font=font(FB, 26), fill=(255, 215, 94))
    return img

# ---------------- render all frames ----------------
TOTAL = 36 * FPS
for f in range(TOTAL):
    t = f / FPS
    if t < 6.0:
        img = scene_a(f)
    elif t < 17.0:
        img = scene_b(f)
    else:
        img = scene_c(f)
    img.save(os.path.join(OUT, "frame_%04d.png" % f))
print("rendered", TOTAL, "frames to", OUT)
