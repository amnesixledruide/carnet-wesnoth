"""Lit les campagnes : évolutions modifiées, unités propres, et camps de chaque scénario.

Le jeu est relu une fois par campagne et par difficulté : des règles et des ennemis
n'apparaissent qu'à ce prix, et activer toutes les campagnes ensemble échoue.
"""
import re
from concurrent.futures import ProcessPoolExecutor

import extraire as x

IGNORER = {"filter", "filter_second", "filter_condition", "have_unit", "ai", "objectives", "story", "time", "modifications"}


def liste(t):
    return [a.strip() for a in (t or "").split(",") if a.strip() and "$" not in a and a.strip() != "null"]


def texte(n, cle):
    """(domaine, texte) : la traduction se fait plus tard, dans le processus principal."""
    vu = []

    def noter(t, dom="wesnoth"):
        vu.append((dom.decode() if isinstance(dom, bytes) else dom or "wesnoth", t))
        return t
    brut = n.get_text_val(cle, "", translation=noter)
    return vu[0] if len(vu) == 1 else ("wesnoth", brut or "")


def camps(scenario):
    """Pour chaque camp : équipes, recrues, recrues retirées, unités présentes."""
    cotes, suivants = {}, []

    def cote(n):
        return cotes.setdefault(n, {"humain": False, "equipes": set(), "ensuite": set(), "liste": False,
                                    "recrues": set(), "retirees": set(), "presents": set()})

    def visiter(noeud, courant):
        suivants.extend(liste(x.attributs(noeud).get("next_scenario")))
        for n in noeud.data:
            if not isinstance(n, x.wml.TagNode) or n.get_name() in IGNORER or n.get_name().startswith("filter"):
                continue
            t, a = n.get_name(), x.attributs(n)
            # sans camp précisé, le jeu prend le camp 1 ; un camp calculé par variable ou filtre est inconnu
            filtre = x.balises(n, "filter_side")
            demande = a.get("side", x.attributs(filtre[0]).get("side", "$") if filtre else None)
            vises = [courant or "1"] if demande is None else [s for s in liste(demande) if s.isdigit()]
            if t == "side":
                courant_n = a.get("side") or str(len(cotes) + 1)
                c = cote(courant_n)
                c["humain"] |= a.get("controller") == "human"
                c["equipes"] |= set(liste(a.get("team_name"))) or {courant_n}
                c["liste"] |= "recruit" in a
                c["recrues"] |= set(liste(a.get("recruit")) + liste(a.get("extra_recruit")))
                c["presents"] |= set(liste(a.get("type")))
                visiter(n, courant_n)
                continue
            for s in vises:
                c = cote(s)
                if t in ("unit", "leader"):
                    c["presents"] |= set(liste(a.get("type")))
                    c["recrues"] |= set(liste(a.get("extra_recruit")))
                elif t == "spawn_units":
                    c["presents"] |= set(liste(a.get("types")))
                elif t in ("allow_recruit", "allow_extra_recruit", "set_recruit", "set_extra_recruit"):
                    c["recrues"] |= set(liste(a.get("type")) + liste(a.get("recruit")) + liste(a.get("extra_recruit")))
                elif t == "disallow_recruit":
                    c["retirees"] |= set(liste(a.get("type")))
                elif t == "modify_side":
                    c["ensuite"] |= set(liste(a.get("team_name")))
                    c["recrues"] |= set(liste(a.get("recruit")))
            visiter(n, courant)
    visiter(scenario, None)
    return cotes, suivants


def resumer(scenario):
    cotes, suivants = camps(scenario)
    joueurs = [k for k, c in cotes.items() if c["humain"]] or ["1"]
    moi = [cotes[k] for k in joueurs if k in cotes]
    debut, tout = set().union(*(c["equipes"] for c in moi)), set().union(*(c["equipes"] | c["ensuite"] for c in moi))
    r = {"id": x.attributs(scenario).get("id"), "nom": texte(scenario, "name"), "suivants": suivants,
         "liste": any(c["liste"] for c in moi), "recrues": set(), "retirees": set(), "ennemis": set(), "camp": set()}
    for c in moi:
        r["recrues"] |= c["recrues"]
        r["retirees"] |= c["retirees"]
        r["camp"] |= c["presents"]
    for k, c in cotes.items():
        if k in joueurs or not c["equipes"]:
            continue
        allie = bool(c["equipes"] & debut)
        if allie:
            r["camp"] |= c["presents"] | c["recrues"]
        if not allie or (c["ensuite"] and not c["ensuite"] & tout):
            r["ennemis"] |= c["presents"] | c["recrues"]
    return r


def lire(arg):
    ident, defines = arg
    p = x.preparer(defines)
    c = next(n for n in x.balises(p, "campaign") if x.attributs(n).get("id") == ident)
    types = {x.attributs(u)["id"]: u for b in x.balises(p, "units") for u in x.balises(b, "unit_type")}

    def resolue(i):
        b = x.balises(types[i], "base_unit")
        return x.fusion(resolue(x.attributs(b[0])["id"]), types[i]) if b else types[i]
    unites = {}
    for i in types:
        u = resolue(i)
        a = x.attributs(u)
        if a.get("do_not_list") != "yes" and a.get("hide_help") != "yes":
            unites[i] = {"nom": texte(u, "name"), "niveau": int(a.get("level") or 0), "cout": int(a.get("cost") or 0),
                         "race": a.get("race"), "image": (a.get("image") or "").split("~")[0], "evolutions": liste(a.get("advances_to"))}
    races = {x.attributs(r)["id"]: texte(r, "plural_name") for b in x.balises(p, "units") for r in x.balises(b, "race")}
    return {"nom": texte(c, "name"), "premier": x.attributs(c).get("first_scenario"), "unites": unites, "races": races,
            "regles": [x.attributs(m) for m in x.balises(c, "modify_unit_type")],
            "scenarios": [resumer(s) for s in x.balises(p, "scenario")]}


def ordonner(scenarios, premier):
    """Ordre de jeu : on suit next_scenario, puis on ajoute les scénarios restants."""
    par_id, ordre, parent, file = {s["id"]: s for s in scenarios}, [], {}, [premier]
    while file:
        i = file.pop(0)
        if i in par_id and i not in ordre:
            ordre.append(i)
            for n in par_id[i]["suivants"]:
                if n in par_id and n not in ordre:
                    parent.setdefault(n, i)
                    file.append(n)
    return [par_id[i] for i in ordre] + [s for s in scenarios if s["id"] not in ordre], parent


def transmettre(scenarios, parent):
    """Sans liste propre, un camp garde les recrues du scénario précédent."""
    passees = {}
    for s in scenarios:
        if not s["liste"]:
            s["recrues"] |= passees.get(parent.get(s["id"]), set())
        # passe à la suite : ce qui n'a pas été retiré en cours de route
        passees[s["id"]] = s["recrues"] - s["retirees"] or s["recrues"]


def extraire_campagnes(racine, unites, races, tr, img):
    taches = []
    for c in x.balises(racine, "campaign"):
        a = x.attributs(c)
        # World Conquest n'existe qu'en multijoueur et crée ses camps par programme
        if a.get("define") and not a["id"].startswith("WC_"):
            niveaux = [x.attributs(d).get("define") for d in x.balises(c, "difficulty")] or ["NORMAL"]
            taches += [(a["id"], f"{a['define']},{n}") for n in niveaux]
    with ProcessPoolExecutor(4) as bassin:
        lus = list(zip(taches, bassin.map(lire, taches)))
    trad = lambda t: tr(t[1], t[0])
    sortie = {}
    for ident in dict.fromkeys(i for i, _ in taches):
        versions = [d for (i, _), d in lus if i == ident]
        fusionnes = {}
        for d in versions:
            for s in d["scenarios"]:
                f = fusionnes.setdefault(s["id"], s)
                if f is not s:
                    for k in ("recrues", "retirees", "ennemis", "camp"):
                        f[k] |= s[k]
                    f["suivants"] += s["suivants"]
        d = versions[0]
        propres = {i: u for v in versions for i, u in v["unites"].items() if i not in unites}
        connue = lambda i: i in unites or i in propres
        regles = {}
        for m in d["regles"]:
            i = m["type"]
            if i not in unites:
                continue
            r = regles.setdefault(i, {"evolutions": list(unites[i]["evolutions"])})
            r["evolutions"] = liste(m.get("set_advances_to")) or r["evolutions"]
            r["evolutions"] = [e for e in r["evolutions"] if e not in liste(m.get("remove_advancement"))]
            r["evolutions"] += [e for e in liste(m.get("add_advancement")) if e not in r["evolutions"]]
            for k, cle in (("set_experience", "xp"), ("set_cost", "cout")):
                if m.get(k):
                    r[cle] = int(m[k])
        for r in regles.values():
            hors = [e for e in r["evolutions"] if e not in unites]
            if hors:
                r["evolutions"] = [e for e in r["evolutions"] if e in unites]
                r["sansFiche"] = hors
        scenarios, parent = ordonner(list(fusionnes.values()), d["premier"])
        transmettre(scenarios, parent)
        vus = set()
        for s in scenarios:
            for k in ("recrues", "ennemis", "camp"):
                s[k] = sorted(i for i in s[k] if connue(i))
                vus.update(s[k])
        # unités propres rencontrées, et tout ce qu'elles deviennent
        file = [i for i in vus if i in propres] + [e for r in regles.values() for e in r.get("sansFiche", [])]
        garde = {}
        while file:
            i = file.pop()
            if i in garde or i not in propres:
                continue
            u = propres[i]
            garde[i] = {"nom": trad(u["nom"]), "niveau": u["niveau"], "cout": u["cout"], "race": u["race"],
                        "img": img.unite(u["image"]), "evolutions": [e for e in u["evolutions"] if connue(e)]}
            file += u["evolutions"]
        autres = {u["race"] for u in garde.values()} - set(races)
        sortie[ident] = {"nom": trad(d["nom"]), "regles": regles, "unites": dict(sorted(garde.items())),
                         "races": {r: trad(d["races"].get(r, ("wesnoth", r))) for r in sorted(autres)},
                         "scenarios": [{"id": s["id"], "nom": trad(s["nom"]), "recrues": s["recrues"], "ennemis": s["ennemis"], "camp": s["camp"]}
                                       for s in scenarios if s["recrues"] or s["ennemis"]]}
    return dict(sorted(sortie.items(), key=lambda kv: re.sub(r"^(L'|La |Le |Les )", "", kv[1]["nom"])))
