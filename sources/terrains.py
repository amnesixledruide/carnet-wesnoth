#!/usr/bin/env python3
"""Génère site/donnees/terrains.js : pour chaque code de case d'une carte, les terrains qui comptent.

Usage : python3 outils/terrains.py   (lancé aussi par extraire.py)
Format : {code: [défense, déplacement]} ; chaque liste commence par "+" (le meilleur compte) ou "-" (le pire).
"_bas" désigne le terrain placé dessous, par exemple la caverne sous un village nain (Uu^Vud).
"""
import json
import re
from pathlib import Path

APP = "org.wesnoth.Wesnoth"
CFG = Path(f"/var/lib/flatpak/app/{APP}/current/active/files/share/wesnoth/data/core/terrain.cfg")
SORTIE = Path(__file__).resolve().parent.parent / "site/donnees/terrains.js"
CONNUS = {"flat", "forest", "hills", "mountains", "village", "castle", "cave", "fungus", "sand", "shallow_water",
          "swamp_water", "reef", "frozen", "deep_water", "unwalkable", "impassable"}


def lire():
    types = {}
    for bloc in re.findall(r"\[terrain_type\](.*?)\[/terrain_type\]", CFG.read_text(encoding="utf-8"), re.S):
        a = {k: v.split("#")[0].strip().strip('"') for k, v in re.findall(r"^\s*(\w+)\s*=\s*(.*)$", bloc, re.M)}
        if "string" in a:
            types[a["string"]] = a
    return types


def resoudre(types, code, cle, vus=()):
    """Liste de terrains de base, précédée de « + » ou « - »."""
    t = types.get(code)
    alias = t and (t.get(cle) or t.get("aliasof"))
    if t and t.get("id") in CONNUS and not alias:
        return ["+", t["id"]]
    if not alias or code in vus:
        return None
    signe, l = "+", []
    for x in (p.strip() for p in alias.split(",")):
        if x in "+-" and x:
            signe = x
        elif x == "_bas":
            l.append(x)
        elif x:
            r = resoudre(types, x, cle, (*vus, code))
            l += r[1:] if r else []
    return [signe, *dict.fromkeys(l)] if l else None


def main():
    types, sortie, sans = lire(), {}, []
    for code in types:
        d, m = resoudre(types, code, "def_alias"), resoudre(types, code, "mvt_alias")
        if d and m:
            sortie[code] = [d, m]
        else:
            sans.append(code)
    SORTIE.write_text("/* Généré par outils/terrains.py : ne pas modifier. */\n(typeof window!=='undefined'?window:globalThis).CASES="
                      + json.dumps(sortie, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
    print(f"{len(sortie)} codes de cases ; sans correspondance : {' '.join(sans) or 'aucun'}")


if __name__ == "__main__":
    main()
