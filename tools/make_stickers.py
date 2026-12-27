#!/usr/bin/env python3
"""Cuts the owner's gift sticker sheet (2026-12-27) into 50 animated WebP stickers in media/stickers/.
Usage: python3 tools/make_stickers.py sheet.png   (needs Pillow, numpy, scipy; transparent background)"""
import math, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'media', 'stickers')
ROWS = [  # centre y, then (name, centre x)
 (105, 'heart:88 two-hearts:255 chocolates:418 red-roses:578 teddy-heart:720 rose:867 heart-balloons:1022 love-letter:1165 teddy-couple:1322 queen-heart:1462'),
 (310, 'chocolate-cake:88 birthday-cake:253 balloons:420 blue-gift:575 white-gift:715 party-popper:872 champagne:1005 cheers:1180 party-hat:1325 confetti:1465'),
 (515, 'panda:92 teddy-bear:253 kitten:418 puppy:577 penguin:728 heart-eyes:872 hug:1030 kiss:1185 cool:1323 angel:1463'),
 (710, 'diamond:88 crown:265 trophy:420 gold-bars:578 watch:722 car:868 plane:1030 yacht:1170 phone:1332 money-bag:1455'),
 (905, 'black-bouquet:90 pink-roses:252 sunflowers:412 heart-of-roses:575 white-teddy:723 hamper:876 coffee:1033 chocolate-bar:1172 rose-dome:1318 red-bow:1458'),
]
SIZE, FRAMES = 220, 12
MAX = 200000   # a sent sticker is one synced record (app.js MSG_IMG_MAX, as base64)

def cut(path):
    im = np.array(Image.open(path).convert('RGBA'))
    names, pts = [], []
    for y, row in ROWS:
        for part in row.split():
            n, x = part.split(':'); names.append(n); pts.append((int(x), y))
    pts = np.array(pts, float)
    lab, count = ndimage.label(im[:, :, 3] > 8)
    owner = np.full(im.shape[:2], -1)
    for i, box in enumerate(ndimage.find_objects(lab), 1):
        ys, xs = np.nonzero(lab[box] == i); ys += box[0].start; xs += box[1].start
        if xs.max() - xs.min() > 200 or ys.max() - ys.min() > 215:   # two stickers touching: split pixel by pixel
            d = ((xs[:, None] - pts[:, 0]) ** 2 + (ys[:, None] - pts[:, 1]) ** 2).argmin(1)
            owner[ys, xs] = d
        else:
            owner[ys, xs] = ((pts - (xs.mean(), ys.mean())) ** 2).sum(1).argmin()
    for k, n in enumerate(names):
        m = owner == k
        ys, xs = np.nonzero(m)
        a = im[ys.min():ys.max() + 1, xs.min():xs.max() + 1].copy()
        a[:, :, 3] *= m[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        if n not in ('confetti', 'party-popper', 'champagne'):   # drop stray specks from the sticker next door
            bits, c = ndimage.label(a[:, :, 3] > 8)
            size = np.bincount(bits.ravel()); a[:, :, 3] *= (size[bits] > (3000 if n == 'party-hat' else 700)) | (bits == 0)
        pic = Image.fromarray(a); yield n, pic.crop(pic.getbbox())

def animate(n, pic):
    """a gentle movement that fits the picture; the picture itself is not changed"""
    s = SIZE * 0.86 / max(pic.size)
    pic = pic.resize((round(pic.width * s), round(pic.height * s)), Image.LANCZOS)
    kind = 'beat' if ('heart' in n or n in ('kiss', 'hug', 'love-letter', 'diamond')) else 'float' if ('balloon' in n or n in ('plane', 'yacht', 'car', 'angel')) else 'swing'
    frames = []
    for f in range(FRAMES):
        t = math.sin(2 * math.pi * f / FRAMES)
        p, dy = pic, 0
        if kind == 'beat':
            z = 1 + 0.07 * max(0, math.sin(4 * math.pi * f / FRAMES))
            p = pic.resize((round(pic.width * z), round(pic.height * z)), Image.BICUBIC)
        elif kind == 'float': dy = round(8 * t)
        else: p = pic.rotate(5 * t, Image.BICUBIC, expand=True)
        c = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
        c.alpha_composite(p, ((SIZE - p.width) // 2, (SIZE - p.height) // 2 + dy))
        frames.append(c)
    return frames

for n, pic in cut(sys.argv[1]):
    fr = animate(n, pic)
    out = os.path.join(OUT, n + '.webp')
    for q in (82, 70, 55, 40, 28, 18):
        fr[0].save(out, save_all=True, append_images=fr[1:], duration=110, loop=0, quality=q, alpha_quality=min(100, q + 15), method=4)
        if os.path.getsize(out) <= MAX: break
