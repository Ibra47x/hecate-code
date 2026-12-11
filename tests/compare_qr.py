import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src"))
import sys, random, time, numpy as np, cv2, qrcode
from PIL import Image
import hexcode as H, stackcode as K
from stress import sim, CASES
OUT=(2000,1500)
url="https://example.org/hecate-demo"
# Hecate code
code=K.build(url,N=K.named_stack(7,'pyramid'),n=7); cv,_=K.style(code,'pearl'); hec=H.raster(cv,1400,2).convert('RGB')
# QR at the same printed size, EC level M and H
def qr(level):
    q=qrcode.QRCode(error_correction=level,border=4,box_size=1); q.add_data(url); q.make(fit=True)
    m=np.array(q.get_matrix(),np.uint8); n=m.shape[0]
    img=Image.fromarray(((1-m)*255).astype(np.uint8)).resize((1400,1400),Image.NEAREST).convert('RGB'); return img,n
det=cv2.QRCodeDetector()
def qr_dec(a):
    try: t,_,_=det.detectAndDecode(a)
    except Exception: t=''
    return t==url
rows=[]
for lab,level in (('QR-M',qrcode.constants.ERROR_CORRECT_M),('QR-H',qrcode.constants.ERROR_CORRECT_H)):
    im,n=qr(level); print(lab,'modules',n)
    res=[]
    for name,kw in CASES:
        a=sim(im,random.Random(7),out=OUT,**kw); res.append(qr_dec(a))
    rows.append((lab,res))
res=[]
for name,kw in CASES:
    a=sim(hec,random.Random(7),out=OUT,**kw); r=K.decode_image(a); res.append(bool(r and r.get('payload')==url.encode()))
rows.append(('Hecate n=7',res))
print('case'.ljust(52),*[l for l,_ in rows],sep=' | ')
for i,(name,_) in enumerate(CASES): print(name.ljust(52),*[('ok' if r[i] else 'FAIL').ljust(len(l)) for l,r in rows],sep=' | ')
print({l:f'{sum(r)}/{len(r)}' for l,r in rows})
