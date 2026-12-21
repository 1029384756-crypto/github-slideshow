#!/usr/bin/env python3
"""Dibuja el logo (un círculo con un punto al centro, negro sobre blanco) y crea icon.png e icon.ico.

Uso:  python3 build/generar-icono.py        (hace falta la librería Pillow)

Mismas proporciones que el logo de la burbuja (src/renderer/burbuja.html), que a su vez sigue el logo
de Formato Bruno: en un círculo de radio 14,5, un aro de 3 y un punto de radio 3,5.
En los tamaños pequeños el aro y el punto se engrosan un poco para que no se pierdan.
"""
from pathlib import Path
from PIL import Image, ImageDraw

AQUI = Path(__file__).resolve().parent
SUPERMUESTREO = 16  # se dibuja grande y se reduce, para bordes suaves
TINTA = (20, 20, 20, 255)  # #141414


def logo(lado: int) -> Image.Image:
    pequeno = lado <= 32
    aro = 4.0 if pequeno else 3.0
    radio_punto = 4.4 if pequeno else 3.5

    n = lado * SUPERMUESTREO
    k = n / 29  # el dibujo mide 29 unidades de lado
    c = n / 2
    img = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.ellipse((0, 0, n - 1, n - 1), fill='white', outline=TINTA, width=round(aro * k))
    r = radio_punto * k
    d.ellipse((c - r, c - r, c + r - 1, c + r - 1), fill=TINTA)
    return img.resize((lado, lado), Image.LANCZOS)


def main() -> None:
    logo(512).save(AQUI / 'icon.png')
    tamanos = [16, 24, 32, 48, 64, 128, 256]
    logo(256).save(AQUI / 'icon.ico', format='ICO', sizes=[(t, t) for t in tamanos],
                   append_images=[logo(t) for t in tamanos if t != 256])
    print('Listo: build/icon.png y build/icon.ico')


if __name__ == '__main__':
    main()
