import numpy as np, cv2
def barrel(img, k1, k2=0.0):
    """Brown-Conrady radial distortion: output pixel at normalised radius r samples input at r*(1+k1 r^2+k2 r^4).
    k1>0 barrel (wide-angle), k1<0 pincushion (tele). Radius normalised by the half-diagonal."""
    h, w = img.shape[:2]; cx, cy = w / 2, h / 2; f = np.hypot(cx, cy)
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    dx, dy = (x - cx) / f, (y - cy) / f; r2 = dx * dx + dy * dy; s = 1 + k1 * r2 + k2 * r2 * r2
    return cv2.remap(img, (cx + dx * s * f).astype(np.float32), (cy + dy * s * f).astype(np.float32), cv2.INTER_LINEAR, borderValue=(95, 110, 125))
