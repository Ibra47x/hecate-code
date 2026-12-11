import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src"))
import sys, math, random, numpy as np, cv2, hexcode as H
def sim(img, rng, rot=0, tilt=0, blur=0, noise=0, jpeg=100, light=0, occl=0, mirror=False, out=(1100,820), scale=0.62):
    a=cv2.cvtColor(np.array(img),cv2.COLOR_RGB2BGR)
    if mirror: a=a[:,::-1].copy()
    n=a.shape[0]
    if occl:                       # smudge / sticker over the code
        for _ in range(occl):
            cx,cy=rng.randint(int(.25*n),int(.75*n)),rng.randint(int(.25*n),int(.75*n))
            cv2.circle(a,(cx,cy),int(n*0.028),(120,130,140),-1)
    W,Hh=out; s=scale*min(W,Hh)
    src=np.float32([[0,0],[n,0],[n,n],[0,n]])
    c=np.float32([W/2,Hh/2]); q=np.float32([[-1,-1],[1,-1],[1,1],[-1,1]])*s/2
    th=math.radians(rot); R=np.array([[math.cos(th),-math.sin(th)],[math.sin(th),math.cos(th)]],np.float32)
    q=q@R.T
    t=math.radians(tilt)                                  # perspective: shrink the far edge
    if tilt: q[:,1]*=np.where(q[:,1]<0,1,1)
    pts=[]
    for (x,y),(ox,oy) in zip(q,np.float32([[-1,-1],[1,-1],[1,1],[-1,1]])):
        k=1/(1+0.35*math.sin(t)*(oy)*1.0)             # oy=-1 far
        pts.append([c[0]+x*k, c[1]+y*k - 0.0])
    dst=np.float32(pts)
    Hm=cv2.getPerspectiveTransform(src,dst)
    bgc=(95,110,125)
    out_img=cv2.warpPerspective(a,Hm,(W,Hh),borderMode=cv2.BORDER_CONSTANT,borderValue=bgc,flags=cv2.INTER_AREA)
    if light:
        gx=np.linspace(1-light,1+light,W)[None,:,None]; out_img=np.clip(out_img*gx,0,255)
    if blur: out_img=cv2.GaussianBlur(out_img.astype(np.uint8),(0,0),blur)
    if noise: out_img=np.clip(out_img+np.random.default_rng(1).normal(0,noise,out_img.shape),0,255)
    out_img=out_img.astype(np.uint8)
    if jpeg<100: out_img=cv2.imdecode(cv2.imencode('.jpg',out_img,[cv2.IMWRITE_JPEG_QUALITY,jpeg])[1],1)
    return out_img
CASES=[('clean',{}),('rot 37',dict(rot=37)),('rot 143',dict(rot=143)),('upside down',dict(rot=180)),('tilt 30',dict(tilt=30,rot=12)),
 ('tilt 45',dict(tilt=45,rot=-20)),('blur 2.0',dict(blur=2.0)),('noise 10 + jpeg 45',dict(noise=10,jpeg=45)),
 ('uneven light',dict(light=0.35,rot=20)),('mirrored',dict(mirror=True,rot=15)),('3 smudges',dict(occl=3)),
 ('phone-ish: tilt 25+blur 1.5+noise 6+jpeg 60+light',dict(tilt=25,rot=-33,blur=1.5,noise=6,jpeg=60,light=0.25)),
 ('small in frame (scale .35) + blur 1',dict(scale=0.35,blur=1.0,rot=8))]
if __name__=='__main__':
    url=sys.argv[1] if len(sys.argv)>1 else "https://example.org/hecate-demo"
    bpcs=[int(x) for x in sys.argv[2].split(',')] if len(sys.argv)>2 else [2,1]
    tot=ok=0
    for bpc in bpcs:
        code=H.build(url,bpc,0.5)
        for st in H.STYLES:
            cv,pal=H.STYLES[st](code,1); im=H.raster(cv,1400,2)
            res=[]
            for name,kw in CASES:
                a=sim(im,random.Random(7),**kw); r=H.decode_image(a)
                good=bool(r and r['payload'].decode(errors='replace')==url); tot+=1; ok+=good
                res.append(('PASS' if good else 'FAIL')+(f"({r['corrected']})" if good else ''))
            print(f"bits={bpc} R={code.R} {st:9s}", ' '.join(f'{n.split()[0]}:{x}' for (n,_),x in zip(CASES,res)))
    print(f'{ok}/{tot} passed')
