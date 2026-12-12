#!/usr/bin/env python3
"""Liste les fichiers du site pour la lecture sans réseau sur téléphone.

Usage : python3 outils/hors_ligne.py   (à relancer après tout changement dans site/)
"""
import hashlib, json, re
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent / "site"
LISTE, SW = SITE / "donnees/fichiers.js", SITE / "sw.js"


def calculer():
    fichiers, poids = {}, 0
    for f in sorted(SITE.rglob("*")):
        if f.is_file() and f not in (LISTE, SW) and "images.nouveau" not in f.parts:
            b = f.read_bytes()
            fichiers[f.relative_to(SITE).as_posix()] = hashlib.sha256(b).hexdigest()[:10]
            poids += len(b)
    texte = ("// Généré par outils/hors_ligne.py : ne pas modifier.\n(typeof self!=='undefined'?self:globalThis).FICHIERS="
             + json.dumps({"poids": poids, "liste": fichiers}, ensure_ascii=False, separators=(",", ":")) + ";\n")
    return texte, hashlib.sha256(texte.encode()).hexdigest()[:12]


def main():
    texte, version = calculer()
    LISTE.write_text(texte, encoding="utf-8")
    sw, n = re.subn(r"VERSION='[^']*'", f"VERSION='{version}'", SW.read_text(encoding="utf-8"), count=1)
    assert n == 1
    SW.write_text(sw, encoding="utf-8")


if __name__ == "__main__":
    main()
