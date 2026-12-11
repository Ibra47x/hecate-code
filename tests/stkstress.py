import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src"))
import random,sys,hexcode as H,stackcode as K,stress
url="https://example.org/hecate-demo"
cases=[('rot 37',dict(rot=37,scale=0.9)),('upside',dict(rot=180,scale=0.9)),('mirror',dict(mirror=True,rot=15,scale=0.9)),
('tilt30',dict(tilt=30,rot=12,scale=0.9)),('tilt45',dict(tilt=45,rot=-20,scale=0.9)),('blur1.5',dict(blur=1.5,scale=0.9)),
('noise+jpeg',dict(noise=10,jpeg=40,scale=0.9)),('light',dict(light=0.35,rot=20,scale=0.9)),('smudge',dict(occl=4,scale=0.9)),
('phone',dict(tilt=25,rot=-33,blur=1.2,noise=6,jpeg=60,light=0.25,scale=0.9)),('small0.6',dict(scale=0.6,rot=10)),('small0.45',dict(scale=0.45,rot=10,blur=0.6))]
tot=ok=0
styles=sys.argv[1:] or ['pearl','night','plum']
for seed in (11,22):
    code=K.build(url+("?"+str(seed) if seed==22 else ""),n=int(__import__("os").environ.get("N","7")))
    for st in styles:
        cv,pal=K.style(code,st); im=H.raster(cv,2000,2); row=[]
        for name,kw in cases:
            a=stress.sim(im,random.Random(5),out=(1400,1100),**kw); r=K.decode_image(a); g=bool(r and r.get('payload')==code.payload); t_ok=bool(r and r['N']==code.N)
            tot+=1; ok+=g; row.append('ok' if g else ('tile' if t_ok else 'FAIL'))
        print(f'{st:6s}',' '.join(f'{x:4s}' for x in row))
print([n for n,_ in cases]); print(f'{ok}/{tot} full decode')
