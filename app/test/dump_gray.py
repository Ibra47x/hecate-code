"""Writes raw grayscale test images + meta for the JS decoder test:  python app/test/dump_gray.py <outdir> <jsout dir with js_*.png>"""
import sys, os, json, random
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "src")); sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tests"))
import cv2, numpy as np, hexcode as H, stackcode as K, stress
out, jsdir = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True); meta = []
def save(name, img, payload, pw, N):
    g = img if img.ndim == 2 else cv2.cvtColor(img, cv2.COLOR_BGR2GRAY); h, w = g.shape
    open(f'{out}/{name}.gray', 'wb').write(g.tobytes()); r = K.decode_image(img, pw)
    meta.append(dict(name=name, w=w, h=h, payload=payload, pw=pw, N=str(N), py_ok=bool(r and r.get('payload') is not None and r['payload'].decode() == payload)))
for p, (payload, pw) in {'pearl': ('https://example.org/hecate-demo', ''), 'night': ('secret', 'lotus'), 'plum': ('hecate \u2726', '')}.items():
    img = cv2.imread(f'{jsdir}/js_{p}.png'); m = json.load(open(f'{jsdir}/js_{p}.json', encoding='utf-8')); save(f'js_{p}', img, payload, pw, m['N'])
PL = "https://example.org/hecate-demo"
for name, st, kind, kw in (('rot37', 'pearl', 'pyramid', dict(rot=37)), ('tilt30', 'night', 'terraces', dict(tilt=30, rot=12)), ('blur', 'plum', 'steps', dict(blur=1.5)),
                           ('smudge', 'pearl', 'pyramid', dict(occl=3)), ('mirror', 'night', 'steps', dict(mirror=True, rot=15)), ('tilt45', 'pearl', 'pyramid', dict(tilt=45, rot=-20))):
    c = K.build(PL, N=K.named_stack(7, kind), n=7); cv_, _ = K.style(c, st); im = H.raster(cv_, 1400, 2).convert('RGB')
    img = stress.sim(im, random.Random(7), out=(2000, 1500) if name in ('smudge', 'tilt45', 'tilt30') else (1100, 820), **kw)
    save('py_' + name, img, PL, '', c.N)
json.dump(meta, open(f'{out}/meta.json', 'w')); print(len(meta), 'images;', 'python decodes:', {m['name']: m['py_ok'] for m in meta})
