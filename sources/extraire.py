#!/usr/bin/env python3
"""Génère site/donnees/wesnoth.js et site/images/ depuis l'installation de Wesnoth.

Usage : python3 outils/extraire.py
Lecture seule côté jeu : ni l'installation ni les sauvegardes ne sont modifiées.
"""
import csv, gettext, json, re, shutil, subprocess, sys, tempfile
from pathlib import Path
from PIL import Image, ImageDraw

APP = "org.wesnoth.Wesnoth"
JEU = Path(f"/var/lib/flatpak/app/{APP}/current/active/files/share/wesnoth")
DATA, IMG = JEU / "data", JEU / "data/core/images"
DROITS = JEU.parent / f"licenses/{APP}/wesnoth"  # registre officiel des auteurs et texte de la GPL
RACINE = Path(__file__).resolve().parent.parent
SITE = RACINE / "site"
sys.path.insert(0, str(DATA / "tools"))
sys.dont_write_bytecode = True
import wesnoth.wmlparser3 as wml  # noqa: E402  (analyseur officiel du jeu)

NOMS_TERRAINS = {"flat": "Plaine", "forest": "Forêt", "hills": "Collines", "mountains": "Montagnes",
                 "village": "Village", "castle": "Château", "cave": "Caverne", "fungus": "Champignons",
                 "sand": "Sable", "shallow_water": "Eau peu profonde", "swamp_water": "Marais",
                 "reef": "Récif", "frozen": "Gelé", "deep_water": "Eau profonde", "unwalkable": "Gouffre"}
TERRAINS = list(NOMS_TERRAINS)
ANGLAIS_TERRAINS = dict(zip(TERRAINS, ["Flat", "Forest", "Hills", "Mountains", "Village", "Castle", "Cave", "Mushroom Grove", "Sand",
                                       "Shallow Water", "Swamp", "Coastal Reef", "Frozen", "Deep Water", "Unwalkable"]))
# Case du jeu pour chaque terrain : les images sont superposées dans l'ordre.
CASES = {"flat": ["grass/green-symbol"], "forest": ["grass/green-symbol", "forest/pine-tile"], "hills": ["hills/regular"],
         "mountains": ["grass/green-symbol", "mountains/basic-tile"], "village": ["grass/green-symbol", "village/human-tile"],
         "castle": ["grass/green-symbol", "castle/castle-tile"], "cave": ["cave/floor6"],
         "fungus": ["cave/floor6", "forest/mushrooms-tile"], "sand": ["sand/desert"], "shallow_water": ["water/coast-tile"],
         "swamp_water": ["swamp/water-tile"], "reef": ["water/reef-tile"], "frozen": ["frozen/ice"],
         "deep_water": ["water/ocean-tile"], "unwalkable": ["chasm/regular-tile"]}
TYPES = ["blade", "pierce", "impact", "fire", "cold", "arcane"]
ALIGNEMENTS = ["lawful", "neutral", "chaotic", "liminal"]


class Traducteur:
    def __init__(self):
        self.cat, self.manquants = {}, set()

    def __call__(self, texte, domaine="wesnoth"):
        if isinstance(domaine, bytes):
            domaine = domaine.decode()
        domaine = domaine or "wesnoth"
        if not texte.strip():
            return texte
        if domaine not in self.cat:
            f = JEU / f"translations/fr/LC_MESSAGES/{domaine}.mo"
            self.cat[domaine] = gettext.GNUTranslations(f.open("rb")) if f.exists() else None
        c = self.cat[domaine]
        r = c.gettext(texte) if c else texte
        if r == texte:
            self.manquants.add((domaine, texte[:80]))
        # « female^Elvish Shaman » : le préfixe est un contexte de traduction
        return re.sub(r"^[a-z_+ ]+\^", "", r)


def propre(t):
    """Retire le balisage d'aide de Wesnoth."""
    t = re.sub(r"<(\w+)>[^<]*?text='((?:\\'|[^'])*)'[^<]*</\1>", r"\2", t or "")
    t = re.sub(r"<[^>]+>", "", t).replace("\\'", "'")
    return re.sub(r"[ \t]+", " ", t).strip()


def preparer(defines="MULTIPLAYER"):
    """Laisse le jeu résoudre ses macros, puis lit le résultat."""
    # sous le dossier du projet : /tmp n'est pas partagé avec Flatpak
    with tempfile.TemporaryDirectory(dir=RACINE, prefix=".extraction-") as tmp:
        subprocess.run(["flatpak", "run", "--command=wesnoth", f"--filesystem={tmp}", APP,
                        "--preprocess", "/app/share/wesnoth/data/_main.cfg", tmp,
                        "--preprocess-defines", defines],
                       check=True, capture_output=True, timeout=180)
        return wml.Parser().parse_file(f"{tmp}/_main.cfg.plain")


def attributs(n):
    return {a.get_name(): a.get_text() for a in n.data if isinstance(a, wml.AttributeNode)}


def balises(n, nom):
    return n.get_all(tag=nom)


def fusion(base, fille):
    """[base_unit] : attributs remplacés, balises fusionnées rang par rang."""
    r = wml.TagNode(fille.name)
    noms = {a.name for a in fille.data if isinstance(a, wml.AttributeNode)}
    rangs = {}
    filles = {}
    for c in fille.data:
        if isinstance(c, wml.TagNode):
            filles.setdefault(c.name, []).append(c)
    for c in base.data:
        if isinstance(c, wml.TagNode):
            i = rangs.get(c.name, 0)
            rangs[c.name] = i + 1
            liste = filles.get(c.name, [])
            r.append(fusion(c, liste[i]) if i < len(liste) else c)
        elif c.name not in noms:
            r.append(c)
    vus = {}
    for c in fille.data:
        if isinstance(c, wml.TagNode):
            i = vus.get(c.name, 0)
            vus[c.name] = i + 1
            if i >= rangs.get(c.name, 0):
                r.append(c)
        else:
            r.append(c)
    return r


# ---------- images ----------
PALETTE = "F49AC1,3F0016,55002A,690039,7B0045,8C0051,9E005D,B10069,C30074,D6007F,EC008C,EE3D96,EF5BA1,F172AC,F287B6,F6ADCD,F8C1D9,FAD5E5,FDE9F1".split(",")
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def table_couleur(milieu, clair, sombre):
    """Même calcul que recolor_range() dans le moteur du jeu."""
    ref, t = sum(rgb(PALETTE[0])) // 3, {}
    for h in PALETTE:
        c = rgb(h)
        m = sum(c) // 3
        if m <= ref:
            q = m / ref
            t[c] = tuple(min(255, int(q * milieu[i] + (1 - q) * sombre[i])) for i in range(3))
        else:
            q = (255 - m) / (255 - ref)
            t[c] = tuple(min(255, int(q * milieu[i] + (1 - q) * clair[i])) for i in range(3))
    return t


EQUIPES = {"rouge": table_couleur((255, 0, 0), (255, 255, 255), (0, 0, 0)),
           "bleu": table_couleur((0x2E, 0x41, 0x9B), (255, 255, 255), (15, 15, 15))}


class Images:
    def __init__(self, dest):
        self.dest, self.manquantes, self.sources = dest, [], {}

    def noter(self, src, cible):
        """Retient de quel fichier du jeu vient chaque image du site."""
        self.sources.setdefault(str(src.relative_to(JEU)), set()).add(str(cible.relative_to(self.dest)))

    def credits(self):
        with (DROITS / "copyrights.csv").open(encoding="utf-8", newline="") as f:
            registre = {l["File"]: l for l in csv.DictReader(f)}
        auteurs = next(k for k in next(iter(registre.values())) if k.startswith("Author"))
        r = []
        for src, cibles in sorted(self.sources.items()):
            l = registre.get(src)
            a = [re.sub(r"^\((.*)\)$", r"\1", re.sub(r"(?<=\S)\(", " (", x.strip())) for x in l[auteurs].split(";") if x.strip()] if l else []
            r.append({"fichier": src, "licence": l["License"] if l else None, "auteurs": [x for x in a if x != "unknown"],
                      "images": sorted(cibles)})
        return r

    def trouver(self, chemin):
        # dans l'ordre : images communes, puis celles des campagnes
        for base in (IMG, JEU / "images", *sorted(DATA.glob("campaigns/*/images"))):
            if (base / chemin).is_file():
                return base / chemin
        self.manquantes.append(chemin)

    def copier(self, chemin, sous, nom=None):
        src = self.trouver(chemin)
        if not src:
            return None
        cible = self.dest / sous / (nom or chemin.replace("/", "-"))
        cible.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, cible)
        self.noter(src, cible)
        return f"{sous}/{cible.name}"

    def terrain(self, t):
        couches = [self.trouver(f"terrain/{c}.png") for c in CASES[t]]
        if not all(couches):
            return None
        im = Image.new("RGBA", (72, 72))
        for c in couches:
            x = Image.open(c).convert("RGBA")
            im.alpha_composite(x, ((72 - x.width) // 2, (72 - x.height) // 2))
        cible = self.dest / "terrains" / f"{t}.png"
        cible.parent.mkdir(parents=True, exist_ok=True)
        im.save(cible, optimize=True)
        for c in couches:
            self.noter(c, cible)
        return f"terrains/{t}.png"

    def icones(self, chemin):
        """Icônes de l'écran d'accueil : une unité sur une case d'herbe, sans transparence (iOS la remplit de noir)."""
        src = self.trouver(chemin)
        u = Image.open(src).convert("RGBA")
        u.putdata([EQUIPES["rouge"].get(p[:3], p[:3]) + (p[3],) for p in (u.get_flattened_data() if hasattr(u, "get_flattened_data") else u.getdata())])
        u = u.crop(u.getbbox())
        (self.dest / "icone").mkdir(parents=True, exist_ok=True)
        for t in (180, 192, 512):
            im = Image.new("RGBA", (t, t), (37, 89, 63, 255))
            m = t * 0.09
            ImageDraw.Draw(im).polygon([(m + (t - 2 * m) * x, m + (t - 2 * m) * y) for x, y in
                                        ((.25, 0), (.75, 0), (1, .5), (.75, 1), (.25, 1), (0, .5))], fill=(143, 174, 114, 255))
            e = t * 0.66 / max(u.size)
            g = u.resize((round(u.width * e), round(u.height * e)), Image.NEAREST)
            im.alpha_composite(g, ((t - g.width) // 2, (t - g.height) // 2))
            cible = self.dest / "icone" / f"{t}.png"
            im.convert("RGB").save(cible, optimize=True)
            self.noter(src, cible)

    def unite(self, chemin):
        src = self.trouver(chemin)
        if not src:
            return None
        nom = chemin.replace("units/", "", 1).replace("/", "-")
        if DATA / "campaigns" in src.parents:
            nom = f"{src.relative_to(DATA / 'campaigns').parts[0]}-{nom}"
        im = Image.open(src).convert("RGBA")
        px = list(im.get_flattened_data() if hasattr(im, "get_flattened_data") else im.getdata())
        for eq, t in EQUIPES.items():
            out = Image.new("RGBA", im.size)
            out.putdata([t.get(p[:3], p[:3]) + (p[3],) for p in px])
            (self.dest / eq).mkdir(parents=True, exist_ok=True)
            out.save(self.dest / eq / nom, optimize=True)
            self.noter(src, self.dest / eq / nom)
        return nom


def extraire():
    from campagnes import extraire_campagnes  # importe à son tour ce module
    racine = preparer()
    tr = Traducteur()
    tmp = SITE / "images.nouveau"
    shutil.rmtree(tmp, ignore_errors=True)
    tmp.mkdir(parents=True)
    img = Images(tmp)
    u = balises(racine, "units")[0]
    txt = lambda n, k, d=None: n.get_text_val(k, d, translation=tr)
    brut = lambda n, k, d=None: n.get_text_val(k, d)
    entier = lambda n, k, d=0: int(brut(n, k) or d)

    mvt = {brut(m, "name"): m for m in balises(u, "movetype")}
    races = {brut(r, "id"): r for r in balises(u, "race")}
    traits, capacites, speciales = {}, {}, {}

    def trait(t):
        i = brut(t, "id")
        traits.setdefault(i, {
            "nom": txt(t, "male_name") or txt(t, "female_name"),
            "en": re.sub(r"^.*\^", "", brut(t, "male_name") or brut(t, "female_name") or i),
            "desc": propre(txt(t, "help_text") or txt(t, "description") or ""),
            "obligatoire": brut(t, "availability") == "musthave",
            "effets": [attributs(e) for e in balises(t, "effect")]})
        return i

    globaux = [trait(t) for t in balises(u, "trait")]

    def pouvoir(k, registre):
        i = brut(k, "id") or k.get_name()
        cle = re.sub(r"\(.*\)$", "", i)
        a = attributs(k)
        nom = txt(k, "name") or cle
        registre.setdefault(cle, {"nom": re.sub(r"\s*\+\d+$", "", nom), "en": re.sub(r"\s*\+\d+$", "", brut(k, "name") or cle),
                                  "balise": k.get_name(), "desc": propre(txt(k, "description") or "")})
        r = {"id": cle, "nom": nom}
        if re.fullmatch(r"-?\d+", a.get("value", "")):
            r["valeur"] = int(a["value"])
        return r

    types_unite = {brut(x, "id"): x for x in balises(u, "unit_type")}

    def resolue(i):
        x = types_unite[i]
        b = balises(x, "base_unit")
        return fusion(resolue(brut(b[0], "id")), x) if b else x

    unites = {}
    for i in types_unite:
        x = resolue(i)
        if brut(x, "do_not_list") == "yes" or brut(x, "hide_help") == "yes":
            continue
        m, race = mvt[brut(x, "movement_type")], races[brut(x, "race")]

        def table(nom):
            t = {}
            for src in (m, x):
                for b in balises(src, nom):
                    t.update({k: int(v) for k, v in attributs(b).items()})
            return t

        res, dfs, dep = table("resistance"), table("defense"), table("movement_costs")
        adv = [a.strip() for a in (brut(x, "advances_to") or "").split(",") if a.strip() not in ("", "null")]
        att = []
        for a in balises(x, "attack"):
            icone = brut(a, "icon") or f"attacks/{brut(a, 'name')}.png"
            att.append({"nom": txt(a, "description") or brut(a, "name"), "type": brut(a, "type"),
                        "portee": brut(a, "range"), "degats": entier(a, "damage"), "nombre": entier(a, "number"),
                        "icone": img.copier(icone.split("~")[0], "attaques"),
                        "speciales": [pouvoir(k, speciales) for s in balises(a, "specials") for k in s.data]})
        dispo = [] if brut(race, "ignore_global_traits") == "yes" or brut(x, "ignore_race_traits") == "yes" else list(globaux)
        if brut(x, "ignore_race_traits") != "yes":
            dispo += [trait(t) for t in balises(race, "trait")]
        dispo += [trait(t) for t in balises(x, "trait")]
        portrait = (brut(x, "profile") or "").split("~")[0]
        unites[i] = {
            "id": i, "nom": txt(x, "name"), "en": re.sub(r"^.*\^", "", brut(x, "name")),
            "race": brut(x, "race"), "niveau": entier(x, "level"), "cout": entier(x, "cost"),
            "pv": entier(x, "hitpoints"), "xp": entier(x, "experience"), "pm": entier(x, "movement"),
            "align": brut(x, "alignment"), "usage": brut(x, "usage") or "", "evolutions": adv,
            "desc": propre(txt(x, "description") or ""),
            "img": img.unite(brut(x, "image").split("~")[0]),
            "portrait": img.copier(portrait, "portraits") if "/" in portrait and "." in portrait else None,
            "attaques": att,
            "capacites": [pouvoir(k, capacites) for s in balises(x, "abilities") for k in s.data],
            "res": {t: 100 - res.get(t, 100) for t in TYPES},
            "def": {t: 100 - abs(dfs.get(t, 100)) for t in TERRAINS},
            "dep": {t: dep.get(t, 99) for t in TERRAINS},
            "traits": list(dict.fromkeys(dispo)), "nbTraits": entier(x, "num_traits", int(brut(race, "num_traits") or 2))}

    img.icones("units/human-loyalists/spearman.png")
    campagnes = extraire_campagnes(racine, unites, races, tr, img)

    terrains = {t: {"nom": NOMS_TERRAINS[t], "en": ANGLAIS_TERRAINS[t], "img": img.terrain(t)}
                for t in TERRAINS}

    factions = {}
    for era in balises(racine, "era"):
        if brut(era, "id") not in ("era_default", "era_dunefolk"):
            continue
        for s in balises(era, "multiplayer_side"):
            if brut(s, "recruit"):
                factions[brut(s, "id")] = {"nom": txt(s, "name"), "en": re.sub(r"^.*\^", "", brut(s, "name")), "recrues": [r.strip() for r in brut(s, "recruit").split(",")],
                                           "chefs": [r.strip() for r in brut(s, "leader").split(",")]}

    gc = attributs(balises(racine, "game_config")[0])
    heures = [("dawn", "Dawn", 0), ("morning", "Morning", 25), ("afternoon", "Afternoon", 25), ("dusk", "Dusk", 0),
              ("first_watch", "First Watch", -25), ("second_watch", "Second Watch", -25)]
    version = re.search(r"Version\s*:\s*(\S+)", subprocess.run(["flatpak", "info", APP], capture_output=True, text=True,
                                                             env={"LC_ALL": "C", "PATH": "/usr/bin:/bin"}).stdout)
    donnees = {
        "version": version.group(1) if version else "?",
        "constantes": {k: int(gc[k]) for k in ("base_income", "village_income", "village_support", "poison_amount",
                                               "rest_heal_amount", "recall_cost", "kill_experience")},
        "heures": [{"id": i, "nom": tr(n, "wesnoth-help"), "en": n, "bonus": b,
                    "img": img.copier(f"misc/time-schedules/default/schedule-{i.replace('_', '')}.png", "heures", f"{i}.png")}
                   for i, n, b in heures],
        "types": {t: tr(t) for t in TYPES}, "alignements": {a: tr(a) for a in ALIGNEMENTS},
        "terrains": terrains, "races": {k: {"nom": txt(r, "plural_name") or k} for k, r in races.items()},
        "traits": traits, "capacites": capacites, "speciales": speciales, "factions": factions, "campagnes": campagnes, "unites": unites}
    return donnees, img, tr


def main():
    d, img, tr = extraire()
    final = SITE / "images"
    shutil.rmtree(final, ignore_errors=True)
    img.dest.rename(final)
    (SITE / "donnees").mkdir(exist_ok=True)
    (SITE / "donnees/wesnoth.js").write_text(
        "// Généré par outils/extraire.py : ne pas modifier.\n(typeof window!=='undefined'?window:globalThis).WESNOTH="
        + json.dumps(d, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
    credits = img.credits()
    (SITE / "donnees/credits.js").write_text(
        "// Généré par outils/extraire.py : ne pas modifier.\n(typeof window!=='undefined'?window:globalThis).CREDITS="
        + json.dumps(credits, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
    (SITE / "licences").mkdir(exist_ok=True)
    shutil.copyfile(DROITS / "COPYING", SITE / "licences/GPL-2.txt")
    shutil.copyfile(JEU / "fonts/COPYING", SITE / "licences/polices.txt")
    (SITE / "polices").mkdir(exist_ok=True)
    for f in ("OldaniaADFStd-Bold.otf", "OldaniaADFStd-Regular.otf", "Lato-Regular.ttf", "Lato-Bold.ttf", "Lato-Italic.ttf"):
        if (JEU / "fonts" / f).exists():
            shutil.copyfile(JEU / "fonts" / f, SITE / "polices" / f)
    import terrains as cases
    cases.main()
    import hors_ligne
    hors_ligne.main()
    print(f"Wesnoth {d['version']} : {len(d['unites'])} unités, {len(d['traits'])} traits")
    print("Images introuvables :", sorted(set(img.manquantes)) or "aucune")
    print("Images absentes du registre des auteurs :", [c["fichier"] for c in credits if not c["licence"]] or "aucune")
    print(f"Textes sans traduction française : {len(tr.manquants)}")
    for m in sorted(tr.manquants):
        print("   ", *m)


if __name__ == "__main__":
    main()
