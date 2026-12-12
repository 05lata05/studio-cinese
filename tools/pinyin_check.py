# -*- coding: utf-8 -*-
"""Controllo del pinyin dei contenuti: una sillaba per carattere cinese (儿 attaccato, es. nǎr, conta con la sillaba prima).
Usato da tongji_src/build.py e polimi_src/build.py."""
import re
import unicodedata

from pinyin_syllables import SYLLABLES

HAN = re.compile(r"[\u3400-\u9fff]")
_MARKS = {}
for _b, _m in {"a": "āáǎà", "e": "ēéěè", "i": "īíǐì", "o": "ōóǒò", "u": "ūúǔù", "ü": "ǖǘǚǜ"}.items():
    for _c in _m:
        _MARKS[_c] = _b


def _min_split(word):
    """Numero minimo e massimo di sillabe valide in cui si può dividere una parola pinyin senza spazi (None se impossibile)."""
    n = len(word)
    best = {n: (0, 0)}
    for i in range(n - 1, -1, -1):
        opts = [(best[j][0] + 1, best[j][1] + 1) for j in range(i + 1, min(n, i + 6) + 1)
                if j in best and (word[i:j] in SYLLABLES or (word[i:j] == "r" and i > 0))]
        if opts:
            best[i] = (min(o[0] for o in opts), max(o[1] for o in opts))
    return best.get(0)


def syllable_problem(zh, py):
    """Stringa che descrive il problema, oppure None se il pinyin torna con i caratteri di `zh`."""
    han = HAN.findall(zh or "")
    if not han or not py:
        return None
    text = unicodedata.normalize("NFC", py.lower()).replace("’", "'")
    words = re.findall(r"[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]+", text.replace("'", " "))
    lo = hi = 0
    for w in words:
        base = "".join(_MARKS.get(c, c) for c in w)
        r = _min_split(base)
        if r is None:
            return "«%s» non è pinyin valido" % w
        lo += r[0]; hi += r[1]
    # si conta la divisione più naturale (meno sillabe): le divisioni ambigue nel pinyin si scrivono con l'apostrofo (Xī'ān)
    n = len(han)
    return None if lo == n else "%d caratteri ma %d sillabe di pinyin" % (n, lo)
