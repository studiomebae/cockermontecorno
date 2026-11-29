#!/usr/bin/env python3
"""Ottimizza le foto caricate dal CMS: ruota secondo EXIF, ridimensiona al massimo
a 2000 px, comprime e toglie i metadati (posizione GPS inclusa).
Mantiene nome e formato del file, così i contenuti non cambiano.
Uso: python3 scripts/optimize-images.py [cartella]"""
import os, sys
from PIL import Image, ImageOps

FOLDER = sys.argv[1] if len(sys.argv) > 1 else 'public/images/uploads'
MAX_SIDE = 2000
SKIP_BYTES = 1_500_000  # già ottimizzata (niente EXIF, misura giusta, peso contenuto): non la ricomprimiamo

changed = 0
for name in sorted(os.listdir(FOLDER)):
    path = os.path.join(FOLDER, name)
    ext = name.lower().rsplit('.', 1)[-1]
    if ext not in ('jpg', 'jpeg', 'png', 'webp') or not os.path.isfile(path):
        continue
    before = os.path.getsize(path)
    with Image.open(path) as im:
        has_exif = bool(im.getexif())
        if before <= SKIP_BYTES and max(im.size) <= MAX_SIDE and not has_exif:
            continue
        im = ImageOps.exif_transpose(im)
        if max(im.size) > MAX_SIDE:
            im.thumbnail((MAX_SIDE, MAX_SIDE), Image.LANCZOS)
        tmp = path + '.tmp'
        if ext in ('jpg', 'jpeg'):
            im.convert('RGB').save(tmp, 'JPEG', quality=82, optimize=True, progressive=True)
        elif ext == 'webp':
            im.save(tmp, 'WEBP', quality=80, method=6)
        else:
            im.save(tmp, 'PNG', optimize=True)
    after = os.path.getsize(tmp)
    if after < before or has_exif:
        os.replace(tmp, path)
        changed += 1
        print(f'{name}: {before//1024} KB -> {after//1024} KB')
    else:
        os.remove(tmp)
print(f'Foto ottimizzate: {changed}')
