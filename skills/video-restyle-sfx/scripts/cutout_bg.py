#!/usr/bin/env python3
"""Cut an object (phone, product, card) out of a flat-coloured background, frame by frame.

The background is every pixel inside an HSV range that is connected to the frame border;
everything else (the largest remaining blob, holes filled) becomes the object.

Usage:
  python3 -I cutout_bg.py "IN_DIR/*.png" OUT_DIR [--hue 100 135] [--sat 70] [--val 35]
                         [--scale 2] [--fmt webp]
Defaults target a blue gradient background (OpenCV hue 0-179). Sample a pixel first:
  python3 -c "import cv2;im=cv2.imread('f.png');print(cv2.cvtColor(im,cv2.COLOR_BGR2HSV)[y,x])"
Needs: pip install opencv-python-headless
"""
import argparse, glob, os
import cv2
import numpy as np


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("pattern"); ap.add_argument("out")
    ap.add_argument("--hue", type=int, nargs=2, default=[100, 135])
    ap.add_argument("--sat", type=int, default=70)
    ap.add_argument("--val", type=int, default=35)
    ap.add_argument("--scale", type=float, default=2.0)
    ap.add_argument("--sharpen", type=float, default=0.45)
    ap.add_argument("--fmt", choices=["png", "webp"], default="webp")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    files = sorted(glob.glob(a.pattern))
    for i, f in enumerate(files):
        im = cv2.imread(f)
        hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
        H, S, V = hsv[..., 0], hsv[..., 1], hsv[..., 2]
        bgc = ((H >= a.hue[0]) & (H <= a.hue[1]) & (S > a.sat) & (V > a.val)).astype(np.uint8)
        _, lab = cv2.connectedComponents(bgc, connectivity=4)
        border = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]])) - {0}
        fg = (~np.isin(lab, list(border))).astype(np.uint8)
        n2, lab2, st, _ = cv2.connectedComponentsWithStats(fg, connectivity=8)
        if n2 > 1:
            fg = (lab2 == 1 + np.argmax(st[1:, cv2.CC_STAT_AREA])).astype(np.uint8)
        cnts, _ = cv2.findContours(fg, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        m = np.zeros_like(fg)
        if cnts:
            cv2.drawContours(m, [max(cnts, key=cv2.contourArea)], -1, 255, -1)
        m = cv2.erode(m, np.ones((3, 3), np.uint8), 1)
        big = cv2.resize(im, None, fx=a.scale, fy=a.scale, interpolation=cv2.INTER_LANCZOS4)
        if a.sharpen > 0:
            bl = cv2.GaussianBlur(big, (0, 0), 1.4)
            big = cv2.addWeighted(big, 1 + a.sharpen, bl, -a.sharpen, 0)
        mb = cv2.GaussianBlur(cv2.resize(m, None, fx=a.scale, fy=a.scale, interpolation=cv2.INTER_LINEAR), (0, 0), 1.0)
        out = np.dstack([big, mb])
        path = os.path.join(a.out, f"{i:03d}.{a.fmt}")
        if a.fmt == "webp":
            cv2.imwrite(path, out, [cv2.IMWRITE_WEBP_QUALITY, 95])
        else:
            cv2.imwrite(path, out)
    print(f"{len(files)} frames -> {a.out}")


if __name__ == "__main__":
    main()
