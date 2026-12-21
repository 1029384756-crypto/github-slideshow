#!/usr/bin/env python3
"""Dibuja el logo (círculo, cuadrado y punto, negro sobre blanco) y crea icon.png e icon.ico.

Uso:  python3 build/generar-icono.py        (hace falta la librería Pillow)

Mismas proporciones que el logo de la burbuja (src/renderer/burbuja.html, dibujo de 48):
  - el borde del cuadrado es 3 veces más delgado que el aro del círculo grande;
  - el punto del centro toca los cuatro lados del cuadrado;
  - el cuadrado está al 50 % de transparencia (el aro y el punto son sólidos).
En los tamaños pequeños todo se engrosa (manteniendo esa proporción) para que no se pierda.
"""
from pathlib import Path
from PIL import Image, ImageDraw

AQUI = Path(__file__).resolve().parent
SUPERMUESTREO = 16  # se dibuja grande y se reduce, para bordes suaves


def logo(lado: int) -> Image.Image:
    pequeno = lado <= 32
    aro = 6.0 if pequeno else 3.0        # grosor del aro del círculo grande
    cuadrado = aro / 3                   # grosor del borde del cuadrado: 3 veces menos
    radio_punto = 5.0 if pequeno else 4.0
    # El borde interior del cuadrado toca el punto: distancia al centro = radio del punto.
    medio_lado_exterior = radio_punto + cuadrado

    n = lado * SUPERMUESTREO
    k = n / 48
    c = 24 * k
    img = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # Círculo blanco con aro negro.
    d.ellipse((0, 0, n - 1, n - 1), fill='white', outline='black', width=round(aro * k))
    # Cuadrado alrededor del punto, al 50 % de transparencia: se dibuja aparte y se mezcla con el
    # fondo blanco (si se dibujara directo, quedaría translúcido también frente al escritorio).
    m = medio_lado_exterior * k
    capa = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    ImageDraw.Draw(capa).rectangle(
        (c - m, c - m, c + m - 1, c + m - 1), outline=(0, 0, 0, 128), width=max(1, round(cuadrado * k)))
    img.alpha_composite(capa)
    d = ImageDraw.Draw(img)
    # Punto central.
    r = radio_punto * k
    d.ellipse((c - r, c - r, c + r - 1, c + r - 1), fill='black')
    return img.resize((lado, lado), Image.LANCZOS)


def main() -> None:
    logo(512).save(AQUI / 'icon.png')
    tamanos = [16, 24, 32, 48, 64, 128, 256]
    logo(256).save(AQUI / 'icon.ico', format='ICO', sizes=[(t, t) for t in tamanos],
                   append_images=[logo(t) for t in tamanos if t != 256])
    print('Listo: build/icon.png y build/icon.ico')


if __name__ == '__main__':
    main()
