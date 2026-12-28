"""Bakes the real summer night sky (latitude 42 north, facing south) into game/js/stars.js and game/assets/milkyway.webp.
Usage: python3 tools/sky.py <folder with stars.8.json, constellations.lines.json, mw.json from github.com/ofrohn/d3-celestial/data>"""
import json, math, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
SRC = sys.argv[1]
LST, LAT, S, A0, YC, W, H = 18.6 * 15, math.radians(42), 210.0, math.radians(55), 205.0, 1280, 480
# In the order they are given out: two for every street.
NAMES = {'Lyr': 'Lyra', 'Cap': 'Capricornus', 'CrB': 'Corona Borealis', 'Del': 'Delphinus', 'Lib': 'Libra', 'Sct': 'Scutum', 'Peg': 'Pegasus', 'Sge': 'Sagitta',
         'Her': 'Hercules', 'CrA': 'Corona Australis', 'Aql': 'Aquila', 'Vul': 'Vulpecula', 'Oph': 'Ophiuchus', 'Cyg': 'Cygnus', 'Sgr': 'Sagittarius', 'Sco': 'Scorpius'}

def project(ra, dec):
    h, d = math.radians(LST - ra), math.radians(dec)
    alt = math.asin(math.sin(d) * math.sin(LAT) + math.cos(d) * math.cos(LAT) * math.cos(h))
    az = math.atan2(-math.cos(d) * math.sin(h), math.sin(d) * math.cos(LAT) - math.cos(d) * math.cos(h) * math.sin(LAT)) - math.pi
    c = math.sin(A0) * math.sin(alt) + math.cos(A0) * math.cos(alt) * math.cos(az)
    if c < -0.6: return None
    k = 2 / (1 + c)
    return W / 2 + S * k * math.cos(alt) * math.sin(az), YC - S * k * (math.cos(A0) * math.sin(alt) - math.sin(A0) * math.cos(alt) * math.cos(az))

load = lambda n: json.load(open(f'{SRC}/{n}'))['features']
stars = []
for f in load('stars.8.json'):
    m = f['properties']['mag']
    if m > 6.5: continue
    p = project(*f['geometry']['coordinates'])
    if p and 2 <= p[0] <= W - 2 and 2 <= p[1] < H: stars.append((m, round(p[0], 1), round(p[1], 1), float(f['properties']['bv'] or 0.5)))
stars.sort()
lines = {f['id']: f['geometry']['coordinates'] for f in load('constellations.lines.json')}
figures = []
for k, name in NAMES.items():
    segs = [[[round(v, 1) for v in project(*p)] for p in l] for l in lines[k]]
    figures.append({'name': name, 'lines': segs})
col = lambda bv: 0 if bv < 0.0 else 1 if bv < 0.4 else 2 if bv < 0.9 else 3 if bv < 1.3 else 4
flat = [v for m, x, y, bv in stars for v in (round(x * 10), round(y * 10), round(m * 100), col(bv))]
with open('game/js/stars.js', 'w') as o:
    o.write('// Made by tools/sky.py from real star positions (d3-celestial, see CREDITS.md), brightest first.\n')
    o.write('// Four numbers per star: x * 10, y * 10, magnitude * 100, colour (0 blue to 4 red).\n')
    o.write(f'export const STARS = {json.dumps(flat, separators=(",", ":"))};\n')
    o.write(f'export const FIGURES = {json.dumps(figures, separators=(",", ":"))};\n')

# The Milky Way: the outlines are drawn flat in galactic coordinates, then bent into the same view.
G = np.array([[-0.0548755604, -0.8734370902, -0.4838350155], [0.4941094279, -0.4448296300, 0.7469822445], [-0.8676661490, -0.1980763734, 0.4559837762]])
def galactic(ra, dec):
    r, d = np.radians(ra), np.radians(dec); v = G @ np.array([np.cos(d) * np.cos(r), np.cos(d) * np.sin(r), np.sin(d)])
    return np.degrees(np.arctan2(v[1], v[0])), np.degrees(np.arcsin(np.clip(v[2], -1, 1)))
Q = 6; band = np.zeros((180 * Q, 360 * Q), np.float32)
for level, f in zip((.22, .2, .22, .2, .16), load('mw.json')):
    acc = np.zeros(band.shape, bool)
    for poly in f['geometry']['coordinates']:
        for ring in poly:
            a = np.array(ring, float); l, b = galactic(a[:, 0], a[:, 1]); l = np.degrees(np.unwrap(np.radians(np.append(l, l[0])))); b = np.append(b, b[0])
            pts = list(zip(l, b))
            if abs(l[-1] - l[0]) > 180: pts += [(l[-1], -90), (l[0], -90)]
            im = Image.new('1', (360 * Q, 180 * Q)); dr = ImageDraw.Draw(im); shift = 360 * math.floor((min(l) + 180) / 360); hit = np.zeros(band.shape, bool)
            for o in (-360, 0, 360):
                im.paste(0, (0, 0, *im.size)); dr.polygon([((x - shift + o + 180) * Q, (90 - y) * Q) for x, y in pts], fill=1); hit |= np.array(im)
            acc ^= hit
    band += level * acc
band = np.array(Image.fromarray((np.tile(band, 3)[:, 300 * Q:780 * Q] * 255).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5)), np.float32)[:, 60 * Q:420 * Q] / 255
R = 1; yy, xx = np.mgrid[0:H * R, 0:W * R].astype(np.float32) / R
X, Y = (xx - W / 2) / S, (YC - yy) / S; rho = np.hypot(X, Y) + 1e-6; c = 2 * np.arctan(rho / 2)
alt = np.arcsin(np.clip(np.cos(c) * math.sin(A0) + Y * np.sin(c) * math.cos(A0) / rho, -1, 1)); az = np.arctan2(X * np.sin(c), rho * math.cos(A0) * np.cos(c) - Y * math.sin(A0) * np.sin(c)) + math.pi
dec = np.arcsin(np.clip(np.sin(alt) * math.sin(LAT) + np.cos(alt) * math.cos(LAT) * np.cos(az), -1, 1))
h = np.arctan2(-np.cos(alt) * np.sin(az), np.sin(alt) * math.cos(LAT) - np.cos(alt) * np.cos(az) * math.sin(LAT)); ra = math.radians(LST) - h
v = np.einsum('ij,jyx->iyx', G, np.stack([np.cos(dec) * np.cos(ra), np.cos(dec) * np.sin(ra), np.sin(dec)])); l, b = np.degrees(np.arctan2(v[1], v[0])), np.degrees(np.arcsin(np.clip(v[2], -1, 1)))
m = band[np.clip(((90 - b) * Q).astype(int), 0, 180 * Q - 1), ((l + 180) * Q).astype(int) % (360 * Q)]
rnd = np.random.default_rng(4); n = np.zeros((H, W), np.float32)
for s, a in ((8, .5), (16, .3), (40, .2), (90, .12)):
    n += a * np.array(Image.fromarray(rnd.random((max(2, H * s // W * 2), s * 2)).astype(np.float32)).resize((W, H), Image.BICUBIC))
m = m * (0.55 + 0.75 * (n / n.mean() - 0.45)); m *= 0.8 + 0.5 * np.exp(-((l / 38) ** 2)); a = (m.clip(0, 1) * 255).astype(np.uint8)
warm = np.exp(-((l / 45) ** 2) - ((b / 9) ** 2))[..., None]; rgb = (np.array([168, 190, 232]) * (1 - warm) + np.array([250, 224, 190]) * warm).astype(np.uint8)
Image.fromarray(np.dstack([rgb, a]), 'RGBA').resize((960, 360), Image.LANCZOS).save('game/assets/milkyway.webp', quality=80)
prev = Image.new('RGB', (W, H), (13, 24, 58)); prev.paste(Image.fromarray(rgb), mask=Image.fromarray(a)); dr = ImageDraw.Draw(prev)
for m, x, y, bv in stars: r = max(.5, 2.6 - m * .42); dr.ellipse([x - r, y - r, x + r, y + r], fill=(255, 250, 235) if m < 5 else (150, 160, 190))
for f in figures:
    for s in f['lines']: dr.line([tuple(p) for p in s], fill=(230, 190, 90))
    dr.text(tuple(f['lines'][0][0]), f['name'], fill=(255, 255, 255))
prev.save('/tmp/sky/preview.png'); print(len(stars), 'stars')
