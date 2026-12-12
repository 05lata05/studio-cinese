# -*- coding: utf-8 -*-
"""Genera i file audio (MP3) dei testi cinesi dell'app con la voce Kokoro v1.1-zh, usando il pinyin del libro.

Prima:  python tools/audio_inventory.py        → audio/inventory.json (testi da registrare + pinyin del libro)
Poi:    <ambiente della voce>\\Scripts\\python tools/gen_audio.py [--voice zf_001] [--only N] [--samples]

L'ambiente della voce (fuori dal repository) contiene kokoro-onnx, misaki[zh], soundfile e il modello in models/
(vedi README, «Audio registrato»). Rigenera solo i file che mancano e cancella quelli non più usati.
Scrive audio/index.js (elenco dei file presenti) che l'app usa per sapere quando c'è l'audio registrato.

Pronuncia: per ogni carattere si usa, quando c'è, il pinyin del libro (frasi, battute, letture, vocaboli);
la voce applica poi da sola i cambi di tono del parlato (es. 你好 → ní hǎo, 一起 → yìqǐ).
"""
import argparse, json, os, re, sys, time, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AUDIO = os.path.join(ROOT, "audio")
TTS_HOME = os.environ.get("STUDIO_CINESE_TTS", os.path.join(os.path.dirname(ROOT), "tts-tools"))
VOICE_DEFAULT = "zf_001"
HAN = re.compile(r"[㐀-鿿]")


# ─── Nome del file: hash FNV-1a a 32 bit del testo senza spazi (uguale a quello calcolato in js/core.js) ───
def norm(text):
    return re.sub(r"\s+", "", text)


def audio_id(text):
    h = 0x811C9DC5
    data = norm(text).encode("utf-16-le")
    for i in range(0, len(data), 2):  # unità UTF-16, come String.charCodeAt in JavaScript
        h ^= data[i] | (data[i + 1] << 8)
        h = (h * 0x01000193) & 0xFFFFFFFF
    return format(h, "08x")


# ─── Pinyin del libro → sillabe con il numero del tono (es. "Nǐ hǎo!" → ['ni3', 'hao3']) ───
TONE_MARKS = {}
for base, marks in {"a": "āáǎà", "e": "ēéěè", "i": "īíǐì", "o": "ōóǒò", "u": "ūúǔù", "ü": "ǖǘǚǜ"}.items():
    for t, m in enumerate(marks, 1):
        TONE_MARKS[m] = (base, t)


def load_syllables():
    from pypinyin.pinyin_dict import pinyin_dict
    syl = set()
    for v in pinyin_dict.values():
        for p in v.split(","):
            s = "".join(TONE_MARKS.get(c, (c, 0))[0] for c in unicodedata.normalize("NFC", p))
            syl.add(s.replace("ü", "v"))
    syl |= {"r"}  # erhua scritto attaccato (nǎr)
    return syl


SYLLABLES = None


def split_word(letters):
    """Divide una parola pinyin senza spazi (es. 'yidaliren') in sillabe valide; restituisce tutte le divisioni possibili."""
    n = len(letters)
    best = {n: [[]]}
    for i in range(n - 1, -1, -1):
        opts = []
        for j in range(min(n, i + 6), i, -1):
            if letters[i:j] in SYLLABLES and j in best:
                opts += [[letters[i:j]] + rest for rest in best[j][:4]]
        if opts:
            best[i] = opts[:8]
    return best.get(0, [])


def parse_pinyin(py, n_han):
    """Sillabe TONE3 del pinyin `py` per un testo con `n_han` caratteri cinesi, oppure None se non tornano."""
    py = unicodedata.normalize("NFC", py.lower())
    words = re.findall(r"[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]+", py.replace("'", " ").replace("’", " "))
    per_word = []
    for w in words:
        letters, tones = "", []
        for c in w:
            base, t = TONE_MARKS.get(c, (c, 0))
            letters += base.replace("ü", "v")
            tones.append((len(letters) - 1, t))
        options = []
        for split in split_word(letters):
            pos, syls = 0, []
            for s in split:
                t = next((tt for (k, tt) in tones if pos <= k < pos + len(s) and tt), 5)
                syls.append(s + str(t)); pos += len(s)
            options.append(syls)
        if not options:
            return None
        per_word.append(options)
    # tra le divisioni possibili, scelgo quelle che danno il numero giusto di sillabe (di solito ce n'è una sola)
    total_min = sum(min(len(o) for o in opts) for opts in per_word)
    chosen = [min(opts, key=len) for opts in per_word]
    if total_min != n_han:
        # prova con divisioni più lunghe (es. 'xian' → 'xi an') finché il totale torna
        for wi, opts in enumerate(per_word):
            for o in sorted(opts, key=len):
                trial = chosen[:wi] + [o] + chosen[wi + 1:]
                if sum(len(x) for x in trial) == n_han:
                    chosen = trial; break
            if sum(len(x) for x in chosen) == n_han:
                break
    flat = [s for w in chosen for s in w]
    return flat if len(flat) == n_han else None


# ─── Pinyin di ogni carattere di un testo, ricomponendo le frasi del libro ───
class PinyinIndex:
    def __init__(self, pairs):
        self.by_first = {}
        for zh, py in pairs:
            han = "".join(HAN.findall(zh))
            if not han:
                continue
            syls = parse_pinyin(py, len(han))
            if syls:
                self.by_first.setdefault(han[0], {})
                self.by_first[han[0]].setdefault(han, syls)
        self.sorted = {c: sorted(d.items(), key=lambda kv: -len(kv[0])) for c, d in self.by_first.items()}

    def lookup(self, text):
        """Lista (una voce per carattere cinese) con la sillaba del libro o None se non nota."""
        han = "".join(HAN.findall(text))
        res, i = [None] * len(han), 0
        while i < len(han):
            hit = None
            for k, syls in self.sorted.get(han[i], []):
                # i caratteri singoli si usano solo se il testo è proprio quel carattere (troppo ambigui da soli)
                if (len(k) >= 2 or len(han) == 1) and han.startswith(k, i):
                    hit = (k, syls); break
            if hit:
                for j, s in enumerate(hit[1]):
                    res[i + j] = s
                i += len(hit[0])
            else:
                i += 1
        return han, res


# ─── Voce ───
def make_tts(voice):
    sys.path.insert(0, os.path.join(TTS_HOME, ".venv", "Lib", "site-packages"))
    from kokoro_onnx import Kokoro
    from misaki import zh
    from pypinyin.contrib.tone_convert import to_initials, to_finals_tone3
    models = os.path.join(TTS_HOME, "models")
    kokoro = Kokoro(os.path.join(models, "kokoro-v1.1-zh.onnx"), os.path.join(models, "voices-v1.1-zh.bin"),
                    vocab_config=os.path.join(models, "config.json"))
    g2p = zh.ZHG2P(version="1.1")
    front = g2p.frontend
    original = front._get_initials_finals
    state = {"forced": None, "pos": 0}

    def forced_initials_finals(word):
        initials, finals = original(word)
        f = state["forced"]
        if f is None:
            return initials, finals
        han_pos = [k for k, ch in enumerate(word) if HAN.match(ch)]   # solo i caratteri cinesi hanno una sillaba forzata
        start = state["pos"]
        state["pos"] += len(han_pos)
        aligned = len(initials) == len(word)                          # pypinyin ha dato una voce per carattere
        state["mask"] = [False] * len(finals)
        if not aligned:
            return initials, finals
        for n, k in enumerate(han_pos):
            s = f[start + n] if start + n < len(f) else None
            if not s:
                continue
            if s[:-1] == "r":  # 儿 scritto attaccato (nǎr): la voce lo unisce da sola alla sillaba prima
                s = "er" + s[-1]
            c, v = to_initials(s, strict=True), to_finals_tone3(s, strict=True, neutral_tone_with_five=True)
            if re.match(r"i\d", v):
                v = re.sub("i", "ii" if c in ("z", "c", "s") else ("iii" if c in ("zh", "ch", "sh", "r") else "i"), v)
            initials[k], finals[k] = c, v
            state["mask"][k] = True
        return initials, finals

    front._get_initials_finals = forced_initials_finals

    # I cambi di tono del parlato (3+3, 一, 不) restano; ma una regola non può rendere neutro un tono scritto nel libro
    # (es. 你得穿… : il libro dice děi, la regola automatica lo renderebbe «de»)
    sandhi = front.tone_modifier.modified_tone

    def keep_book_tones(word, pos, finals):
        before = list(finals)
        after = sandhi(word, pos, finals)
        mask = state.get("mask") or []
        if state["forced"] is not None:
            after = [b if (k < len(mask) and mask[k] and a[-1:] == "5" and b[-1:] in "1234") else a
                     for k, (a, b) in enumerate(zip(after, before))]
        state["mask"] = None
        return after

    front.tone_modifier.modified_tone = keep_book_tones

    def say(text, forced):
        if forced is not None and re.search(r"[0-9０-９]", text):
            forced = None  # le cifre diventano caratteri cinesi: il conteggio delle sillabe non tornerebbe
        state["forced"], state["pos"] = forced, 0
        try:
            ph, _ = g2p(text)
        finally:
            state["forced"] = None
        audio, sr = kokoro.create(ph, voice=voice, speed=1.0, is_phonemes=True)
        return audio, sr, ph

    return say


def write_mp3(path, audio, sr):
    import soundfile as sf
    import numpy as np
    pad = np.zeros(int(sr * 0.08), dtype=audio.dtype)  # un attimo di silenzio prima e dopo: niente sillabe tagliate
    sf.write(path, np.concatenate([pad, audio, pad]), sr, format="MP3", subtype="MPEG_LAYER_III",
             bitrate_mode="VARIABLE", compression_level=0.65)


def main():
    global SYLLABLES
    ap = argparse.ArgumentParser()
    ap.add_argument("--voice", default=VOICE_DEFAULT)
    ap.add_argument("--only", type=int, default=0, help="registra solo i primi N testi mancanti (prova)")
    ap.add_argument("--report", action="store_true", help="mostra solo quanti testi hanno il pinyin del libro")
    args = ap.parse_args()
    inv = json.load(open(os.path.join(AUDIO, "inventory.json"), encoding="utf-8"))
    sys.path.insert(0, os.path.join(TTS_HOME, ".venv", "Lib", "site-packages"))
    SYLLABLES = load_syllables()
    index = PinyinIndex(inv["pairs"] + [[zh, py] for zh, py in inv["texts"] if py])

    jobs, ids, full, partial = [], {}, 0, 0
    for text, _ in inv["texts"]:
        aid = audio_id(text)
        if aid in ids and norm(ids[aid]) != norm(text):
            sys.exit(f"Due testi con lo stesso nome di file ({aid}): {ids[aid]} / {text}")
        ids[aid] = text
        han, forced = index.lookup(text)
        known = sum(1 for s in forced if s)
        full += known == len(han); partial += 0 < known < len(han)
        jobs.append((aid, text, forced if known else None))
    print(f"{len(jobs)} testi: {full} con il pinyin del libro per ogni carattere, {partial} in parte, {len(jobs) - full - partial} senza")
    if args.report:
        return

    say = make_tts(args.voice)
    os.makedirs(os.path.join(AUDIO, "zh"), exist_ok=True)
    existing = {f[:-4] for f in os.listdir(os.path.join(AUDIO, "zh")) if f.endswith(".mp3")}
    todo = [j for j in jobs if j[0] not in existing]
    if args.only:
        todo = todo[:args.only]
    t0 = time.time()
    for k, (aid, text, forced) in enumerate(todo, 1):
        try:
            audio, sr, _ = say(text, forced)
        except Exception as e:  # caso imprevisto: lettura automatica, annotata per controllarla
            print(f"  ! pinyin del libro non applicabile a «{text[:40]}» ({e.__class__.__name__}): uso la lettura automatica", flush=True)
            audio, sr, _ = say(text, None)
        write_mp3(os.path.join(AUDIO, "zh", aid + ".mp3"), audio, sr)
        if k % 50 == 0 or k == len(todo):
            el = time.time() - t0
            print(f"  {k}/{len(todo)}  ({el / k * (len(todo) - k) / 60:.1f} min rimasti)", flush=True)
    if not args.only:
        for f in existing - set(ids):  # testi non più presenti nell'app
            os.remove(os.path.join(AUDIO, "zh", f + ".mp3"))
    present = sorted(f[:-4] for f in os.listdir(os.path.join(AUDIO, "zh")) if f.endswith(".mp3"))
    with open(os.path.join(AUDIO, "index.js"), "w", encoding="utf-8", newline="\n") as f:
        f.write("// Generato da tools/gen_audio.py: file audio registrati presenti in audio/zh/ (nome = hash del testo). Non modificarlo a mano.\n")
        f.write(f"window.AUDIO_VOICE = {json.dumps(args.voice)};\n")
        f.write("window.AUDIO_IDS = new Set(" + json.dumps(present) + ".map(x => parseInt(x, 16)));\n")
    size = sum(os.path.getsize(os.path.join(AUDIO, "zh", p + ".mp3")) for p in present)
    print(f"{len(present)} file audio, {size / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
