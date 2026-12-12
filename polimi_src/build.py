# -*- coding: utf-8 -*-
"""Valida i contenuti del corso Politecnico e genera ../js/data-politecnico.js (come tongji_src/build.py per il Tongji).

Uso:  python build.py      (in questa cartella; su Windows con PYTHONIOENCODING=utf-8)
Ogni errore (vocaboli doppi o con campi vuoti, pinyin che non torna con i caratteri, frasi da riordinare che non
ricompongono la frase, opzioni doppie, risposta giusta fuori dalle opzioni, traduzioni inglesi mancanti...) blocca la build.
"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(ROOT, "tools"))
import vocab        # noqa: E402
import exercises    # noqa: E402
from pinyin_check import syllable_problem, HAN  # noqa: E402

OUT = os.path.join(ROOT, "js", "data-politecnico.js")
errors = []
warnings = []  # non bloccano la build


def err(msg):
    errors.append(msg)


def check_py(where, zh, py):
    p = syllable_problem(zh.replace("___", ""), py.replace("___", ""))
    if p:
        err("%s: pinyin di %s — %s (%s)" % (where, zh, p, py))


def check_opts(where, opts, a):
    if not isinstance(opts, list) or len(opts) < 2:
        err("%s: servono almeno 2 opzioni" % where); return
    if len(set(opts)) != len(opts):
        err("%s: opzioni doppie %r" % (where, opts))
    if not isinstance(a, int) or not 0 <= a < len(opts):
        err("%s: risposta giusta %r fuori dalle opzioni" % (where, a))


def need(where, item, *keys):
    for k in keys:
        v = item.get(k)
        if not (isinstance(v, str) and v.strip()):
            err("%s: campo %r vuoto" % (where, k))


# ── vocaboli ──
base_vocab, seen = [], {}
for lesson, block in vocab.VOCAB.items():
    for no, raw in enumerate(block.strip().splitlines(), 1):
        if not raw.strip():
            continue
        parts = [p.strip() for p in raw.split("|")]
        where = "vocab L%d riga %d" % (lesson, no)
        if len(parts) != 5:
            err("%s: 5 campi attesi (categoria | cinese | pinyin | italiano | inglese) -> %r" % (where, raw)); continue
        cat, zh, py, it, en = parts
        v = {"lesson": lesson, "cat": cat, "it": it, "en": en, "zh": zh, "py": py}
        need(where, v, "cat", "zh", "py", "it", "en")
        if not HAN.search(zh):
            err("%s: %r non contiene caratteri cinesi" % (where, zh))
        if (zh, py.lower()) in seen:  # parola che torna in un'altra lezione: si tiene, ma si segnala
            warnings.append("%s: %s %s c'è già in L%d (%s)" % (where, zh, py, seen[(zh, py.lower())][0], "stesso significato" if seen[(zh, py.lower())][1] == it else "significato diverso"))
        else:
            seen[(zh, py.lower())] = (lesson, it)
        check_py(where, zh.replace("……", ""), py)
        base_vocab.append(v)

# ── completamenti ──
for i, c in enumerate(exercises.CLOZE, 1):
    where = "cloze %d (%s)" % (i, c.get("zh", ""))
    need(where, c, "zh", "py", "itHint", "enHint", "itExp", "enExp")
    if "___" not in c.get("zh", "") or "___" not in c.get("py", ""):
        err("%s: manca ___ nel cinese o nel pinyin" % where)
    check_opts(where, c.get("opts"), c.get("a"))
    check_py(where, c.get("zh", ""), c.get("py", ""))

# ── frasi da riordinare ──
for i, r in enumerate(exercises.REORDER, 1):
    where = "riordina %d (%s)" % (i, r.get("zh", ""))
    need(where, r, "zh", "py", "it", "en")
    words = r.get("words") or []
    if "".join(words) != r.get("zh"):
        err("%s: i pezzi uniti danno %r" % (where, "".join(words)))
    if len([w for w in words if HAN.search(w)]) < 2:
        err("%s: troppo pochi pezzi da riordinare" % where)
    check_py(where, r.get("zh", ""), r.get("py", ""))

# ── domande e risposte ──
for i, q in enumerate(exercises.QA, 1):
    where = "domanda %d" % i
    if not (isinstance(q.get("q"), dict) and q["q"].get("it") and q["q"].get("en")):
        err("%s: domanda in italiano e in inglese obbligatoria" % where)
    need(where, q, "py", "itExp", "enExp")
    check_opts(where, q.get("opts"), q.get("a"))
    if "enOpts" in q and len(q["enOpts"]) != len(q.get("opts", [])):
        err("%s: enOpts deve avere tante opzioni quante opts" % where)
    m = re.search(r"「(.+?)」", (q.get("q") or {}).get("it", ""))
    if m:
        check_py(where, m.group(1), q.get("py", ""))

# ── dialoghi ──
for i, d in enumerate(exercises.DIALOGUES, 1):
    where = "dialogo %d" % i
    need(where, d, "it", "en", "py")
    lines, pys = d.get("lines") or [], (d.get("py") or "").split("\n")
    if len(lines) < 3:
        err("%s: servono almeno 3 battute" % where)
    if len(set(lines)) != len(lines):
        err("%s: battute doppie" % where)
    if len(pys) != len(lines):
        err("%s: %d battute ma %d righe di pinyin" % (where, len(lines), len(pys)))
    else:
        for zh, py in zip(lines, pys):
            check_py(where, zh, py)

# ── letture ──
for i, r in enumerate(exercises.READINGS, 1):
    where = "lettura %d" % i
    need(where, r, "title", "text", "py")
    check_py(where, r.get("text", ""), r.get("py", ""))
    for j, q in enumerate(r.get("q") or [], 1):
        need("%s domanda %d" % (where, j), q, "text", "py")
        check_opts("%s domanda %d" % (where, j), q.get("o"), q.get("a"))
        check_py("%s domanda %d" % (where, j), q.get("text", ""), q.get("py", ""))

# ── niente esercizi doppi ──
for name, items, key in (("cloze", exercises.CLOZE, lambda x: x.get("zh")), ("riordina", exercises.REORDER, lambda x: x.get("zh")),
                         ("domanda", exercises.QA, lambda x: ((x.get("q") or {}).get("it"), tuple(x.get("opts") or [])))):
    seen_ex = set()
    for x in items:
        k = key(x)
        if k in seen_ex:
            err("%s doppio: %s" % (name, k))
        seen_ex.add(k)

if warnings:
    print("Avvisi (%d, non bloccano):" % len(warnings))
    for w in warnings:
        print("  ·", w)
if errors:
    print("ERRORI (%d):" % len(errors))
    for e in errors:
        print("  -", e)
    sys.exit(1)

# ── js/data-politecnico.js ──
def js_list(name, items, doc):
    return "// %s\nconst %s = [\n%s\n];\n" % (doc, name, ",\n".join("  " + json.dumps(x, ensure_ascii=False) for x in items))


parts = [
    "// Dati del corso Politecnico: vocaboli, completamenti, frasi da riordinare, domande, dialoghi, letture.",
    "// GENERATO da polimi_src/build.py a partire da polimi_src/vocab.py e polimi_src/exercises.py: non modificarlo a mano.",
    "// Script classico caricato da index.html in ordine: condivide le variabili con gli altri file di js/.",
    "",
    js_list("baseVocabData", base_vocab, "Vocaboli (polimi_src/vocab.py)"),
    js_list("clozeData", exercises.CLOZE, "Completamento (polimi_src/exercises.py: CLOZE)"),
    js_list("reorderSentences", exercises.REORDER, "Frasi da riordinare (REORDER)"),
    js_list("qaData", exercises.QA, "Domande e risposte (QA)"),
    js_list("dialoguesData", exercises.DIALOGUES, "Dialoghi da riordinare (DIALOGUES)"),
    js_list("readingData", exercises.READINGS, "Letture (READINGS)"),
]
with open(OUT, "w", encoding="utf-8", newline="\n") as f:
    f.write("\n".join(parts))
print("Vocaboli: %d | Cloze: %d | Riordina: %d | Q&A: %d | Dialoghi: %d | Letture: %d" % (
    len(base_vocab), len(exercises.CLOZE), len(exercises.REORDER), len(exercises.QA), len(exercises.DIALOGUES), len(exercises.READINGS)))
