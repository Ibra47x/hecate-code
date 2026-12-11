"""End-to-end: JS encoder+SVG renderer -> headless Chrome PNG -> Python reference decoder.
   node app/test/render.mjs <dir>; chrome --headless --screenshot ...; python app/test/e2e_js_to_python.py <dir>"""
import sys, os, json
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "src"))
import stackcode as K
d = sys.argv[1]; bad = 0
for p in ('pearl', 'night', 'plum'):
    meta = json.load(open(f'{d}/js_{p}.json', encoding='utf-8')); r = K.decode_image(f'{d}/js_{p}.png', meta['pw'])
    ok = bool(r and r.get('payload') is not None and r['payload'].decode('utf-8') == meta['payload'] and str(r['N']) == meta['N']); bad += not ok
    print(p, 'JS-rendered -> Python-decoded:', 'PASS' if ok else 'FAIL', repr(r['payload'].decode('utf-8')) if r and r.get('payload') else r)
sys.exit(bad)
