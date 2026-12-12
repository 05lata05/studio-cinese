# -*- coding: utf-8 -*-
"""Prepara un rilascio dell'app: esegue tutti i controlli e i passaggi della checklist, poi (se vuoi) fa il commit.

Uso:   python tools/release.py                    controlla e prepara, senza commit
       python tools/release.py -m "Messaggio"     ... e fa anche il commit
       python tools/release.py --no-test          salta il test da telefono (più veloce)

Passaggi, in ordine (si ferma al primo problema):
  1. contenuti dei corsi: tongji_src/build.py (tongji_data.js / tongji_en.js) e polimi_src/build.py (js/data-politecnico.js)
  2. traduzioni: tools/check_i18n.py
  3. test da telefono: tools/smoke_test.py
  4. versione della cache del service worker: calcolata dal contenuto dei file (cambia da sola)
  5. copia locale nella cartella sopra (studio_cinese_v4_1.html senza i tag PWA + file di dati)
  6. controllo che nelle modifiche non ci siano token o chiavi
  7. commit (solo con -m), come Luigi Latagliata
Il push resta a te: alla fine lo script stampa il comando.
"""
import hashlib
import os
import re
import shutil
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PARENT = os.path.dirname(ROOT)
PY = sys.executable
ENV = dict(os.environ, PYTHONIOENCODING="utf-8")
LOCAL_COPY_FILES = ["tongji_data.js", "tongji_en.js", "i18n_en.js", "app.css", "audio/index.js"]
LOCAL_COPY_DIRS = ["js", "css", "audio/zh"]  # copiate per intero (i file tolti qui vengono tolti anche nella copia)
SECRET_PATTERNS = [r"gsk_[A-Za-z0-9]{20,}", r"ghp_[A-Za-z0-9]{20,}", r"github_pat_[A-Za-z0-9_]{20,}",
                   r"sb_secret_[A-Za-z0-9_-]{10,}",  # chiave segreta di Supabase (mai nell'app)
                   r"sk-[A-Za-z0-9]{20,}", r"AIza[0-9A-Za-z_\-]{30,}", r"-----BEGIN [A-Z ]*PRIVATE KEY-----"]
AUTHOR = ["-c", "user.name=Luigi Latagliata", "-c", "user.email=luigi.latagliata05@gmail.com"]


def step(n, title):
    print(f"\n[{n}/7] {title}")


def stop(msg):
    print(f"\n✗ STOP: {msg}\nNessun commit fatto. Correggi e rilancia lo script.")
    sys.exit(1)


def run(cmd, cwd=ROOT):
    r = subprocess.run(cmd, cwd=cwd, env=ENV, text=True, encoding="utf-8", errors="replace",
                       stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    return r.returncode, r.stdout.strip()


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def write(path, text):
    with open(path, "w", encoding="utf-8", newline="") as f:
        f.write(text)


def update_cache_name():
    """CACHE_NAME = hash dei file che il service worker mette in cache: cambia solo se cambiano i file."""
    sw_path = os.path.join(ROOT, "sw.js")
    sw = read(sw_path)
    shell = re.findall(r"'\./([^']+)'", sw[sw.index("const APP_SHELL"):sw.index("];", sw.index("const APP_SHELL"))])
    h = hashlib.sha1()
    for rel in sorted(shell):
        with open(os.path.join(ROOT, rel), "rb") as f:
            h.update(rel.encode() + f.read())
    h.update(re.sub(r"const CACHE_NAME = .*", "", sw).encode())  # anche le modifiche al SW stesso
    name = "studio-cinese-" + h.hexdigest()[:10]
    new_sw, n = re.subn(r"const CACHE_NAME = '[^']*';.*",
                        f"const CACHE_NAME = '{name}'; // calcolato da tools/release.py dal contenuto dei file: non modificarlo a mano",
                        sw)
    if n != 1:
        stop("in sw.js non trovo la riga const CACHE_NAME = '...'")
    if new_sw != sw:
        write(sw_path, new_sw)
        return name, True
    return name, False


def sync_local_copy():
    src = read(os.path.join(ROOT, "index.html"))
    marker = '<meta name="apple-mobile-web-app-title" content="Studio Cinese">\n'
    try:
        head = src[src.index("<!-- PWA: manifest, icone"):src.index(marker) + len(marker)]
        i = src.index("// ─── PWA: registrazione service worker")
        sw = src[i:src.index("</script>", i)]
    except ValueError:
        stop("in index.html non trovo il blocco dei tag PWA o la registrazione del service worker")
    write(os.path.join(PARENT, "studio_cinese_v4_1.html"), src.replace(head, "").replace(sw, ""))
    for f in LOCAL_COPY_FILES:
        os.makedirs(os.path.dirname(os.path.join(PARENT, f)), exist_ok=True)
        shutil.copyfile(os.path.join(ROOT, f), os.path.join(PARENT, f))
    for d in LOCAL_COPY_DIRS:
        src_dir, dst_dir = os.path.join(ROOT, d), os.path.join(PARENT, d)
        os.makedirs(dst_dir, exist_ok=True)
        keep = set(os.listdir(src_dir))
        for name in os.listdir(dst_dir):  # file che non esistono più nell'app
            if name not in keep and os.path.isfile(os.path.join(dst_dir, name)):
                os.remove(os.path.join(dst_dir, name))
        for name in keep:
            if os.path.isfile(os.path.join(src_dir, name)):
                shutil.copyfile(os.path.join(src_dir, name), os.path.join(dst_dir, name))


def scan_secrets():
    _, diff = run(["git", "diff", "HEAD"])
    _, untracked = run(["git", "ls-files", "--others", "--exclude-standard"])
    text = diff
    for rel in filter(None, untracked.splitlines()):
        try:
            text += "\n" + read(os.path.join(ROOT, rel))
        except (UnicodeDecodeError, OSError):
            pass  # file binari (icone…)
    return [p for p in SECRET_PATTERNS if re.search(p, text)]


def main():
    args = sys.argv[1:]
    msg = args[args.index("-m") + 1] if "-m" in args and args.index("-m") + 1 < len(args) else None

    step(1, "Contenuti dei corsi (tongji_src/build.py, polimi_src/build.py)")
    for folder, name in (("tongji_src", "Tongji"), ("polimi_src", "Politecnico")):
        code, out = run([PY, "build.py"], cwd=os.path.join(ROOT, folder))
        print("   %s: %s" % (name, out.splitlines()[-1] if out else "ok"))
        if code:
            print(out)
            stop("la build dei contenuti %s ha trovato errori (vedi sopra)" % name)

    step(2, "Traduzioni inglesi (check_i18n.py)")
    code, out = run([PY, os.path.join("tools", "check_i18n.py")])
    print("   " + (out.splitlines()[0] if out else "ok"))
    if code:
        print(out)
        stop("mancano traduzioni inglesi (vedi sopra)")

    step(3, "Test da telefono (smoke_test.py)")
    if "--no-test" in args:
        print("   saltato (--no-test)")
    else:
        code, out = run([PY, os.path.join("tools", "smoke_test.py")])
        print("   " + out.replace("\n", "\n   "))
        if code:
            stop("il test da telefono ha trovato problemi (vedi sopra)")

    step(4, "Versione della cache del service worker")
    name, changed = update_cache_name()
    print(f"   {name}" + (" (aggiornata: i telefoni scaricheranno la nuova versione)" if changed else " (nessun file cambiato)"))

    step(5, "Copia locale nella cartella sopra")
    sync_local_copy()
    print("   studio_cinese_v4_1.html, " + ", ".join(LOCAL_COPY_FILES) + ", cartelle " + ", ".join(d + "/" for d in LOCAL_COPY_DIRS))

    step(6, "Controllo token e chiavi nelle modifiche")
    found = scan_secrets()
    if found:
        stop("nelle modifiche c'è qualcosa che sembra un token o una chiave segreta (" + ", ".join(found) + ")")
    print("   nessun segreto trovato")

    step(7, "Commit")
    _, status = run(["git", "status", "--short"])
    if not status:
        print("   niente da salvare: tutto è già nel commit precedente")
    elif msg:
        run(["git", "add", "-A"])
        code, out = run(["git", *AUTHOR, "commit", "-q", "-m", msg])
        if code:
            print(out)
            stop("il commit non è riuscito")
        _, last = run(["git", "log", "--oneline", "-1"])
        print("   " + last)
    else:
        print("   file pronti ma commit non fatto (aggiungi  -m \"messaggio\"  per farlo):")
        print("   " + status.replace("\n", "\n   "))

    print("\n✓ Rilascio pronto. Per pubblicarlo:")
    print(f'   git -C "{ROOT}" push origin main')


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    main()
