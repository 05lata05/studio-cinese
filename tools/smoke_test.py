# -*- coding: utf-8 -*-
"""Test automatico "da telefono" dell'app (controlli che prima si facevano a mano).

Uso:   python tools/smoke_test.py            (schermo telefono 375x812, browser invisibile)
       python tools/smoke_test.py --show     (apre il browser per guardare il test)

Avvia un piccolo server locale, apre l'app con Microsoft Edge (o Chrome) a misura di telefono e,
per ogni corso (Politecnico, Tongji) e lingua (italiano, inglese), controlla che:
  - non ci siano errori JavaScript;
  - la home mostri i riquadri e ogni schermata si apra, abbia contenuti e nulla esca dai bordi;
  - le statistiche si vedano appena aperta la loro schermata;
  - Flashcard Sfoglia: "La sapevo / Non la sapevo" visibili e funzionanti;
  - Flashcard Memory: dopo aver girato la carta "Sbagliato / Esatto" siano sullo schermo;
  - Mega-Quiz: dopo ogni risposta "Continua" sia sullo schermo e la domanda successiva in vista;
  - classifiche: si caricano e la propria riga è evidenziata;
  - offline: ogni file caricato da index.html sia in APP_SHELL (sw.js), finisca in cache e l'app si apra senza rete,
    restando collegati all'account senza rifare l'accesso.
Gli account non sono veri: le richieste a Supabase ricevono risposte finte (mock_supabase).
Esce con errore (codice 1) se qualcosa non va, stampando cosa e dove.

Serve:  pip install playwright   (usa il browser già installato: non scarica nulla)
"""
import functools
import http.server
import os
import socketserver
import sys
import threading

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, H = 375, 812
SW_NOISE = ("ServiceWorker", "fetching the script")  # registrazione del SW: non è un errore dell'app


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")  # niente file vecchi dalla cache del browser
        super().end_headers()


def start_server():
    handler = functools.partial(QuietHandler, directory=ROOT)
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), handler)
    srv.daemon_threads = True
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, srv.server_address[1]


def launch(pw, show):
    for channel in ("msedge", "chrome"):
        try:
            return pw.chromium.launch(channel=channel, headless=not show)
        except Exception:
            continue
    return pw.chromium.launch(headless=not show)  # browser di Playwright, se installato


# ── Controlli eseguiti nella pagina ──────────────────────────────────────────
JS_OVERFLOW = """sec => {
  const el = document.getElementById(sec), W = window.innerWidth;
  return [...el.querySelectorAll('*')].filter(e => {
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.right > W + 1 && !e.closest('.overflow-x-auto');
  }).slice(0, 3).map(e => `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''} (fino a ${Math.round(e.getBoundingClientRect().right)}px)`);
}"""

JS_LOGIN = """async ([course, lang]) => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  window.setLoginMode('login');
  document.getElementById('usernameInput').value = 'SmokeTest';
  document.getElementById('passwordInput').value = 'password-di-prova';
  await window.loginUser();
  if (document.getElementById('loginModal').style.display !== 'none') throw new Error('accesso non riuscito: ' + document.getElementById('loginError').innerText);
  window.profileData.tour = { v: 99, tongji: 'done' }; // tutorial e novità già visti: hanno un test a parte (check_tour)
  window.selectCourse(course);
  await wait(300);
  if (window.currentLang !== lang) window.toggleLanguage();
  if (window.dismissVoiceWarning) window.dismissVoiceWarning();
  window.goHome();
  await wait(300);
}"""


# ── Finto server degli account: il test non crea account veri ────────────────
SUPABASE = "https://qlluokwjzurydzdzwwcb.supabase.co"
ME, OTHER = "00000000-0000-4000-8000-000000000001", "00000000-0000-4000-8000-000000000002"


def mock_supabase(ctx, admin=False):
    import json as _json
    import time as _time
    state = {"progress": None, "calls": []}
    ctx.supabase_calls = state["calls"]   # per i controlli: chiamate alle funzioni (rpc) ricevute

    def handle(route):
        req, url = route.request, route.request.url
        ok = lambda body, status=200: route.fulfill(status=status, body=_json.dumps(body), headers={"Content-Type": "application/json", "Access-Control-Allow-Origin": "*"})
        if "/auth/v1/token" in url or "/auth/v1/signup" in url:
            return ok({"access_token": "tok", "refresh_token": "ref", "expires_in": 3600,
                       "expires_at": int(_time.time()) + 3600, "user": {"id": ME}})
        if "/auth/v1/logout" in url:
            return route.fulfill(status=204, body="")
        if "/rest/v1/profiles" in url:
            return ok([{"nickname": "SmokeTest"}])
        if "/rest/v1/progress" in url:
            if req.method == "GET":
                return ok([{"snapshot": state["progress"]}] if state["progress"] else [])
            state["progress"] = _json.loads(req.post_data or "{}").get("snapshot")
            return route.fulfill(status=201, body="")
        if "/rest/v1/rpc/" in url:
            name = url.split("/rest/v1/rpc/")[1].split("?")[0]
            state["calls"].append((name, _json.loads(req.post_data or "{}")))
            if name == "is_admin":
                return ok(admin)
            if name == "admin_list_users":
                return ok([{"nickname": "SmokeTest", "created_at": "2026-12-01T10:00:00Z", "last_sign_in_at": "2026-12-12T10:00:00Z", "last_sync": None, "quizzes": 3, "answers": 30, "is_admin": True},
                           {"nickname": "AltroStudente", "created_at": "2026-12-02T10:00:00Z", "last_sign_in_at": None, "last_sync": None, "quizzes": 5, "answers": 60, "is_admin": False}])
            if name == "push_public_key":
                return ok("BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U")
            return route.fulfill(status=204, body="")
        if "/rest/v1/leaderboard_stats" in url:
            return route.fulfill(status=201, body="")
        if "/rest/v1/leaderboard" in url:
            course = "tongji" if "course=eq.tongji" in url else "polimi"
            return ok([{"user_id": ME, "nickname": "SmokeTest", "quizzes": 3, "answers": 30, "correct": 20, "words_known": 12,
                        "streak": 2, "lesson": 4 if course == "tongji" else None, "week": "", "week_quizzes": 0, "week_answers": 0, "week_correct": 0},
                       {"user_id": OTHER, "nickname": "AltroStudente", "quizzes": 5, "answers": 60, "correct": 50, "words_known": 30,
                        "streak": 1, "lesson": 6 if course == "tongji" else None, "week": "", "week_quizzes": 0, "week_answers": 0, "week_correct": 0}])
        return ok([])
    ctx.route(SUPABASE + "/**", handle)


class Report:
    def __init__(self):
        self.fails, self.passes = [], 0

    def check(self, ok, where, msg):
        if ok:
            self.passes += 1
        else:
            self.fails.append(f"[{where}] {msg}")


def visible(page, selector):
    """True se l'elemento è interamente dentro lo schermo (in verticale) e non nascosto."""
    return page.evaluate("""sel => {
      const e = document.querySelector(sel); if (!e) return false;
      const r = e.getBoundingClientRect();
      return r.height > 0 && r.top >= 0 && r.bottom <= window.innerHeight + 1;
    }""", selector)


def starts_visible(page, selector):
    """True se l'inizio dell'elemento è sullo schermo (per testi che possono essere più alti dello schermo)."""
    return page.evaluate("""sel => {
      const e = document.querySelector(sel); if (!e) return false;
      const r = e.getBoundingClientRect();
      return r.height > 0 && r.top >= 0 && r.top < window.innerHeight - 40;
    }""", selector)


def run_case(page, base, course, lang, rep):
    where = f"{course}/{lang}"
    page.goto(f"{base}/index.html", timeout=45000)
    page.wait_for_function("() => typeof window.loginUser === 'function'")
    page.evaluate(JS_LOGIN, [course, lang])

    # Home
    tiles = page.evaluate("() => [...document.querySelectorAll('#homeTiles .home-tile')].map(t => t.querySelector('.tile-title').innerText)")
    rep.check(len(tiles) >= 8, where, f"home: attesi almeno 8 riquadri, trovati {len(tiles)}")
    rep.check(page.evaluate("() => document.documentElement.scrollWidth") <= W, where, "home: la pagina è più larga dello schermo")

    # Ogni schermata
    views = page.evaluate("() => HOME_VIEWS.filter(viewAvailable).map(v => v.sec)")
    for sec in views:
        page.evaluate("sec => window.showView(sec)", sec)
        page.wait_for_timeout(250)
        text_len = page.evaluate("sec => document.getElementById(sec).innerText.trim().length", sec)
        rep.check(text_len > 50, where, f"{sec}: la schermata sembra vuota")
        wide = page.evaluate(JS_OVERFLOW, sec)
        rep.check(not wide, where, f"{sec}: elementi oltre il bordo destro: {', '.join(wide)}")
        page.evaluate("() => window.goHome()")
        page.wait_for_timeout(150)

    # Statistiche: i numeri principali si vedono subito
    page.evaluate("() => window.showView('sec-stats')")
    page.wait_for_timeout(250)
    rep.check(visible(page, "#statsOverview > *"), where, "statistiche: i numeri principali non sono sullo schermo all'apertura")

    # Classifiche: si caricano, ci sono io (evidenziato) e un altro studente
    page.evaluate("() => { window.goHome(); window.showView('sec-ranking'); }")
    page.wait_for_function("() => !/…|\\.\\.\\./.test(document.getElementById('rankInfo').innerText) || document.querySelectorAll('#rankList .rank-row').length")
    page.evaluate("() => window.setRankPeriod('all')")
    page.wait_for_timeout(200)
    rows = page.evaluate("() => [...document.querySelectorAll('#rankList .rank-row')].map(r => r.classList.contains('rank-me'))")
    rep.check(len(rows) == 2 and rows.count(True) == 1, where, f"classifiche: attese 2 righe con la mia evidenziata, trovate {rows}")
    page.evaluate("() => window.goHome()")

    # Flashcard › Sfoglia
    page.evaluate("() => { window.showView('sec-flash'); window.setFcTab('browse'); window.scrollTo(0, 0); }")
    page.wait_for_timeout(250)
    rep.check(visible(page, ".fc-mark-yes"), where, "flashcard Sfoglia: \"La sapevo\" non è sullo schermo")
    before = page.inner_text(".fc-count")
    page.click(".fc-mark-yes")
    page.wait_for_timeout(150)
    rep.check(page.inner_text(".fc-count") != before, where, "flashcard Sfoglia: dopo \"La sapevo\" non si passa alla carta successiva")

    # Flashcard › Memory
    page.click("#fcTabMemory")
    page.evaluate("() => window.startFlashcardQuiz(false)")
    page.wait_for_timeout(250)
    page.click("#fcQuizFlashcard")
    page.wait_for_timeout(700)
    rep.check(visible(page, "#fcQuizActions"), where, "Memory: dopo aver girato la carta \"Sbagliato / Esatto\" non sono sullo schermo")
    p1 = page.inner_text("#fcQuizProgress")
    page.click("#fcQuizActions button:last-child")
    page.wait_for_timeout(200)
    rep.check(page.inner_text("#fcQuizProgress") != p1, where, "Memory: dopo \"Esatto\" non si passa alla carta successiva")
    page.evaluate("() => window.endFlashcardQuiz(false)")

    # Mega-Quiz: 6 domande di qualsiasi tipo
    page.evaluate("() => { window.goHome(); }")
    page.wait_for_timeout(200)
    page.evaluate("() => { window.showView('sec-mega-quiz'); window.startMegaQuiz(); }")
    page.wait_for_timeout(300)
    for i in range(6):
        if page.evaluate("() => !window.megaQuizState || !window.megaQuizState.active"):
            break
        kind = page.evaluate("""() => {
          const q = window.megaQuizState.questions[window.megaQuizState.currentIndex];
          if (q.c.includes('Riordina')) {
            const n = window.megaQuizState.reorderPool.length;
            for (let k = 0; k < n; k++) window.selectReorderWord(0);
            const b = [...document.querySelectorAll('#mqOptionsContainer button')].find(b => b.getAttribute('onclick') && b.getAttribute('onclick').includes('checkReorderAnswer'));
            if (b) b.click(); else window.checkReorderAnswer();
          } else {
            const b = document.querySelector('#mqOptionsContainer button'); if (b) b.click();
          }
          return q.c;
        }""")
        page.wait_for_timeout(250)
        rep.check(visible(page, "#mqNextBtn"), where, f"Mega-Quiz ({kind}): dopo la risposta \"Continua\" non è sullo schermo")
        page.click("#mqNextBtn")
        page.wait_for_timeout(250)
        if page.evaluate("() => window.megaQuizState.active"):
            rep.check(starts_visible(page, "#mqQuestionText"), where, "Mega-Quiz: la domanda successiva non parte in vista")
    page.evaluate("() => { if (window.megaQuizState && window.megaQuizState.active) window.endMegaQuiz(false); window.goHome(); }")


def check_offline(browser, base, rep):
    """Il service worker deve mettere in cache tutti i file dell'app (anche quelli caricati da index.html)
    e l'app deve aprirsi senza rete."""
    import re
    html = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
    sw = open(os.path.join(ROOT, "sw.js"), encoding="utf-8").read()
    block = sw[sw.index("const APP_SHELL"):sw.index("];", sw.index("const APP_SHELL"))]
    shell = set(re.findall(r"'\./([^']*)'", block))
    local = [f for f in re.findall(r'<(?:script|link)[^>]+(?:src|href)="([^":]+)"', html) if not f.startswith("//")]
    missing = [f for f in local if f not in shell]
    rep.check(not missing, "offline", "file caricati da index.html ma assenti da APP_SHELL in sw.js: " + ", ".join(missing))

    ctx = browser.new_context(viewport={"width": W, "height": H})
    mock_supabase(ctx)
    page = ctx.new_page()
    page.goto(f"{base}/index.html", timeout=45000)
    page.wait_for_function("() => typeof window.loginUser === 'function'")
    page.evaluate(JS_LOGIN, ["tongji", "it"])
    page.evaluate("() => navigator.serviceWorker.ready")
    page.wait_for_timeout(1500)
    cached = page.evaluate("""async () => {
      const keys = await caches.keys(); if (!keys.length) return [];
      const c = await caches.open(keys[0]); return (await c.keys()).map(r => new URL(r.url).pathname.slice(1));
    }""")
    not_cached = [f for f in shell if f and f not in cached]
    rep.check(not not_cached, "offline", "il service worker non ha messo in cache: " + ", ".join(sorted(not_cached)))
    # Aggiornamenti: versione installata visibile in Account e backup, "Controlla aggiornamenti" risponde
    version = re.search(r"const CACHE_NAME = 'studio-cinese-([0-9a-f]{8})", sw).group(1)
    page.evaluate("() => window.showView('sec-backup')")
    page.wait_for_timeout(500)
    shown = page.evaluate("() => document.getElementById('appVersion').textContent")
    rep.check(version in shown, "aggiornamenti", f"in Account e backup non compare la versione {version}: {shown!r}")
    page.evaluate("() => window.checkAppUpdate()")
    page.wait_for_timeout(1500)
    toast = page.inner_text("#toastContainer")
    rep.check("ultima versione" in toast, "aggiornamenti", f"'Controlla aggiornamenti' non conferma l'ultima versione: {toast[:80]!r}")
    ctx.set_offline(True)
    page.reload()
    page.wait_for_function("() => typeof window.loginUser === 'function'")
    page.wait_for_timeout(800)
    still_in = page.evaluate("() => document.getElementById('loginModal').style.display === 'none' && window.currentUser === 'SmokeTest'")
    rep.check(still_in, "offline", "riaprendo l'app (senza rete) bisogna rifare l'accesso: la sessione non è stata ricordata")
    tiles = page.evaluate("() => document.querySelectorAll('#homeTiles .home-tile').length")
    rep.check(tiles >= 8, "offline", "senza rete l'app non si apre correttamente")
    ctx.close()


def check_assistant(browser, base, rep):
    """Assistente AI con un servizio simulato: riceve i dati dell'account, mostra le azioni,
    non cambia nulla senza conferma e scarta le azioni non valide."""
    import json
    sent = []
    reply = json.dumps({"reply": "Ecco un quiz e una parola nuova.", "actions": [
        {"type": "quiz", "title": "Prova", "questions": [{"question": "Cosa significa 你好?", "options": ["ciao", "grazie", "sì", "no"], "answer": 0}]},
        {"type": "add_words", "words": [{"zh": "榴莲", "py": "liúlián", "it": "durian", "en": "durian", "cat": "Cibo"}]},
        {"type": "cancella_tutto"}]})

    def ai(route):
        sent.append(json.loads(route.request.post_data or "{}"))
        route.fulfill(status=200, content_type="application/json",
                      body=json.dumps({"choices": [{"message": {"role": "assistant", "content": reply}}]}))
    ctx = browser.new_context(viewport={"width": W, "height": H}, service_workers="block")
    mock_supabase(ctx)
    ctx.route("https://api.groq.com/**", ai)
    ctx.set_default_timeout(10000)
    page = ctx.new_page()
    page.goto(f"{base}/index.html", timeout=45000)
    page.wait_for_function("() => typeof window.loginUser === 'function'")
    page.evaluate("() => localStorage.setItem('studioCinese_groqApiKey', 'gsk_prova')")
    page.evaluate(JS_LOGIN, ["tongji", "it"])
    page.evaluate("() => window.showView('sec-ai')")
    page.wait_for_timeout(300)
    rep.check(visible(page, "#assistInput") or page.is_visible("#assistInput"), "assistente", "la casella della chat non si vede")
    page.fill("#assistInput", "Come sto andando?")
    page.click("#assistSendBtn")
    page.wait_for_function("() => document.querySelectorAll('#assistChat .assist-act').length >= 2")
    ctx_text = sent[-1]["messages"][0]["content"] if sent else ""
    rep.check("Daily goal" in ctx_text and "Vocabulary:" in ctx_text, "assistente", "l'AI non riceve i dati dell'account")
    acts = page.evaluate("() => document.querySelectorAll('#assistChat .assist-act').length")
    rep.check(acts == 2, "assistente", f"attese 2 azioni valide (quella non valida scartata), trovate {acts}")
    rep.check(page.evaluate("() => window.customVocabData.length") == 0, "assistente", "le parole sono state aggiunte senza conferma")
    page.evaluate("() => [...document.querySelectorAll('.assist-act')][1].querySelector('.assist-ok').click()")
    rep.check(page.evaluate("() => window.customVocabData.map(v => v.zh).join()") == "榴莲", "assistente", "dopo la conferma la parola non è stata aggiunta")
    page.evaluate("() => [...document.querySelectorAll('.assist-act')][0].querySelector('.assist-ok').click()")
    page.wait_for_timeout(300)
    rep.check(page.is_visible("#megaQuizPlayPanel"), "assistente", "il quiz dell'assistente non parte")
    over = page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
    rep.check(over <= 0, "assistente", f"la chat esce dai bordi di {over}px")
    ctx.close()


def check_exam(browser, base, rep):
    """Esame orale (Tongji): con un riconoscimento vocale simulato che dice la risposta giusta, le parti 1-6 danno
    (quasi) tutti i punti; i numeri in cinese, i prezzi e le cifre capite dal telefono si convertono bene; la parte 7
    conta le frasi; gli appunti del film si salvano."""
    ctx = browser.new_context(viewport={"width": W, "height": H}, service_workers="block")
    mock_supabase(ctx)
    ctx.add_init_script("""window.__heard = null;
      class FakeRec { start() { setTimeout(() => {
        const st = window.__exam && window.__exam(), it = st && st.items && st.items[st.i];
        const t = window.__heard != null ? window.__heard : (it ? (it.custom ? it.answer : it.targets[0]) : '');
        this.onresult && this.onresult({ results: [[{ transcript: t }]] }); this.onend && this.onend(); }, 50); } stop() {} abort() {} }
      window.webkitSpeechRecognition = FakeRec; window.SpeechRecognition = FakeRec;""")
    ctx.set_default_timeout(10000)
    page = ctx.new_page()
    page.goto(f"{base}/index.html", timeout=45000)
    page.wait_for_function("() => typeof window.loginUser === 'function'")
    page.evaluate(JS_LOGIN, ["tongji", "it"])
    page.wait_for_function("() => !!window.pinyinPro", timeout=20000)
    page.evaluate("""() => { window.__exam = () => examState; window.courseSettings.currentLesson = 14;
      examData().me = { name: '路易吉', country: '意大利', age: '20', bm: '5', bd: '3' }; }""")
    conv = page.evaluate("""() => [intZh(105), intZh(1020), intZh(15), heardToHan('23块5'), heardToHan('3:20'), parsePrice('三十五块八'),
      parsePrice('35,8'), zhNumbers('我今年20岁').join(), digitsOf('幺三八12')]""")
    rep.check(conv == ["一百零五", "一千零二十", "十五", "二十三块五", "三点二十分", 35.8, 35.8, "20", "13812"], "esame", f"conversione dei numeri sbagliata: {conv}")
    page.evaluate("() => window.showView('sec-exam')")
    page.wait_for_timeout(300)
    rep.check(page.evaluate("() => document.querySelectorAll('#examParts .exam-part').length") == 8, "esame", "non ci sono le 8 parti dell'esame")
    # parole dell'esame: solo la lista fissa (tutte trovate, con audio), qualunque siano le lezioni scelte e anche senza supplementari
    words = page.evaluate("""() => { window.courseSettings.includeSupp = false;
      const r = { daily: examWords('daily').length, lost: [], mute: examWords('all').filter(v => !window.hasRecordedAudio(v.zh)).map(v => v.zh), all: examWords('all').length };
      for (const g in EXAM_WORD_LIST) { r[g] = examWords(g).length; EXAM_WORD_LIST[g].forEach(w => { if (!Array.isArray(w) && !examVocab(w)) r.lost.push(w); }); }
      r.incomplete = examWords('all').filter(v => !v.py || !v.it || !v.en).map(v => v.zh);
      window.courseSettings.includeSupp = true; return r; }""")
    rep.check(words["daily"] == 15 and words["l13"] == 25 and not words["lost"] and not words["incomplete"] and words["all"] == words["daily"] + words["l13"] + words["mixed"] + words["talk"],
              "esame", f"parole dell'esame sbagliate: {words}")
    rep.check(not words["mute"], "esame", f"parole dell'esame senza audio: {words['mute']} — esegui tools/audio_inventory.py e tools/gen_audio.py")
    bad = page.evaluate("""() => { const pool = examWords('all'); return ['zh', 'nat', 'py', 'listen'].flatMap(ty => pool.concat(examWords('daily')).map(v => [ty, v.zh, examWordQuestion(v, ty, pool)]))
      .filter(([, , q]) => q.o.length !== 4 || new Set(q.o).size !== 4 || !(q.a >= 0 && q.a < 4)).map(x => x[0] + ' ' + x[1]); }""")
    rep.check(not bad, "esame", f"domande sulle parole non valide: {bad[:5]}")
    page.select_option("#examWordsAmount", "10")
    page.click("#examWordsQuiz")
    rep.check(page.is_visible("#mqQuestionText") and page.evaluate("() => window.megaQuizState.questions.length") == 10, "esame", "il quiz sulle parole non parte")
    page.click("#mq-opt-0")
    rep.check(page.is_visible("#mqNextBtn"), "esame", "nel quiz sulle parole non compare «Continua»")
    page.evaluate("() => { window.endMegaQuiz(false); window.showView('sec-exam'); }"); page.wait_for_timeout(200)
    page.select_option("#examFlashMode", "nat_to_zh"); page.click("#examWordsFlash")
    rep.check(page.is_visible("#fcQuizFlashcard") and page.evaluate("() => window.fcQuizState.cards.length") == 10, "esame", "le flashcard sulle parole non partono")
    page.evaluate("() => { window.endFlashcardQuiz(false); window.showView('sec-exam'); }"); page.wait_for_timeout(200)
    for part, full in [(1, 10), (2, 6), (3, 30), (4, 10), (5, 10), (6, 14)]:
        page.evaluate(f"() => window.startExamPart({part})")
        n = page.evaluate("() => examState.items.length")
        for i in range(n):
            kind = page.evaluate("() => examState.items[examState.i].kind")
            if kind == "say":
                page.click("#examMic"); page.wait_for_selector("#examNextBtn:not(.hidden)")
            elif kind == "type":
                page.fill("#examTypeInput", page.evaluate("() => examState.items[examState.i].answer")); page.click("#examRevealBtn")
            else:
                page.click("#examRevealBtn"); page.click("#examResult .exam-self button >> nth=0")
            page.click("#examNextBtn")
        got = page.evaluate(f"() => examData().last[{part}]")
        rep.check(got is not None and got >= full * 0.9, "esame", f"parte {part}: risposte giuste ma solo {got} punti su {full}")
        page.click("#examEnd >> text=Torna all’esame")
    page.evaluate("() => window.startExamPart(7)")
    for s in ["大家好", "我叫路易吉", "我是意大利人", "我今年20岁", "我在中国学习汉语"]:
        page.evaluate(f"() => {{ window.__heard = '{s}'; }}"); page.click("#examTalkMic"); page.wait_for_timeout(150)
    rep.check(page.evaluate("() => talkPoints().n") == 5, "esame", "la presentazione non conta 5 frasi")
    page.evaluate("() => { window.__heard = null; }")
    page.click("#examTalk >> text=Fine e punteggio")
    page.click("#examEnd >> text=Torna all’esame")
    # simulazione con parti escluse (1, 3) e una saltata (2): il totale conta solo quelle fatte
    page.evaluate("() => { window.toggleSimPart(1, false); window.toggleSimPart(3, false); }")
    page.click("#examSimBtn")
    rep.check(page.evaluate("() => examState.part") == 2 and page.is_visible("#examSkipPart"), "esame", "la simulazione non parte dalla prima parte scelta o manca «Salta parte»")
    page.click("#examSkipPart")
    for k in range(80):
        if page.is_visible("#examTalk"):
            page.click("#examTalkSkip"); break
        kind = page.evaluate("() => examState.items[examState.i].kind")
        if kind == "say": page.click("#examMic"); page.wait_for_selector("#examNextBtn:not(.hidden)")
        elif kind == "type": page.fill("#examTypeInput", page.evaluate("() => examState.items[examState.i].answer")); page.click("#examRevealBtn")
        else: page.click("#examRevealBtn"); page.click("#examResult .exam-self button >> nth=0")
        page.click("#examNextBtn")
    end = page.inner_text("#examEnd")
    rep.check("/ 34 " in end and "saltata" in end and "esclusa" in end, "esame", f"riepilogo della simulazione sbagliato: {end[:160]!r}")
    page.click("#examEnd >> text=Torna all’esame")
    page.evaluate("() => window.startExamPart(8)")
    page.fill("#filmTitle", "Prova"); page.evaluate("() => window.saveFilm()")
    rep.check(page.evaluate("() => window.profileData.exam.film.title") == "Prova", "esame", "gli appunti del film non si salvano")
    ctx.close()


def check_listen(browser, base, rep):
    """Ascolto (beta): ogni tipo di esercizio ha elementi con l'audio registrato, le opzioni contengono la risposta giusta,
    rispondere mostra la soluzione e a fine sessione va nello storico. Audio offline: stessa cache del service worker."""
    import re
    sw = open(os.path.join(ROOT, "sw.js"), encoding="utf-8").read()
    off = open(os.path.join(ROOT, "js", "audio-offline.js"), encoding="utf-8").read()
    a = re.search(r"const AUDIO_CACHE = '([^']+)'", sw).group(1)
    b = re.search(r"const AUDIO_OFFLINE_CACHE = '([^']+)'", off).group(1)
    rep.check(a == b, "audio offline", f"AUDIO_OFFLINE_CACHE ({b}) in js/audio-offline.js diverso da AUDIO_CACHE ({a}) in sw.js")
    ctx = browser.new_context(viewport={"width": W, "height": H}, service_workers="block")
    mock_supabase(ctx)
    ctx.set_default_timeout(10000)
    page = ctx.new_page()
    page.goto(f"{base}/index.html", timeout=45000)
    page.wait_for_function("() => typeof window.loginUser === 'function'")
    page.evaluate(JS_LOGIN, ["tongji", "it"])
    page.wait_for_function("() => !!window.pinyinPro", timeout=20000)
    page.evaluate("() => window.showView('sec-listen')")
    page.wait_for_timeout(300)
    for typ in ["tones", "words", "sentences"]:
        n = page.evaluate(f"() => {{ $id('listenFrom').value = 1; $id('listenTo').value = 3; return listenItems('{typ}').length; }}")
        rep.check(n >= 10, "ascolto", f"troppo pochi elementi '{typ}' nelle lezioni 1-3: {n}")
    page.select_option("#listenType", "tones"); page.select_option("#listenAmount", "5")
    page.click("#listenSetup .speak-start")
    ok = page.evaluate("() => listenState && listenState.q.options.length === 4 && listenState.q.options.includes(listenState.q.right)")
    rep.check(ok, "ascolto", "le 4 opzioni dei toni non contengono la risposta giusta")
    for i in range(5):
        page.click("#listenOptions .listen-opt >> nth=0")
        rep.check(page.is_visible("#listenNextBtn") and page.is_visible("#listenReveal .listen-zh"), "ascolto", "dopo la risposta non compaiono soluzione e «Avanti»")
        page.click("#listenNextBtn")
    rep.check(page.is_visible("#listenEnd"), "ascolto", "a fine sessione non compare il riepilogo")
    last = page.evaluate("() => window.megaQuizHistoryData[0]")
    rep.check(last and last.get("category") == "Ascolto" and last.get("total") == 5, "ascolto", f"la sessione non è nello storico: {last}")
    ctx.close()


def check_speech(browser, base, rep):
    """Pronuncia (con un riconoscimento vocale simulato) e audio registrato dei testi del corso."""
    ctx = browser.new_context(viewport={"width": W, "height": H}, service_workers="block")
    mock_supabase(ctx)
    ctx.add_init_script("""window.__heard = [];
      class FakeRec { start() { const t = window.__heard.shift(); setTimeout(() => {
        if (t !== undefined) this.onresult && this.onresult({ results: [[{ transcript: t }]] });
        this.onend && this.onend(); }, 100); } stop() {} abort() {} }
      window.webkitSpeechRecognition = FakeRec; window.SpeechRecognition = FakeRec;""")
    ctx.set_default_timeout(10000)
    page = ctx.new_page()
    page.goto(f"{base}/index.html", timeout=45000)
    page.wait_for_function("() => typeof window.loginUser === 'function'")
    page.evaluate(JS_LOGIN, ["tongji", "it"])
    page.wait_for_function("() => !!window.pinyinPro", timeout=30000)
    # Audio registrato: ogni vocabolo del corso deve avere il suo file, e 🔊 deve usarlo
    missing = page.evaluate("() => window.AUDIO_IDS ? window.getCombinedVocab().filter(v => !window.hasRecordedAudio(v.zh)).map(v => v.zh) : ['(audio/index.js assente)']")
    rep.check(not missing, "audio", f"vocaboli senza audio registrato ({len(missing)}): {' '.join(missing[:10])} — esegui tools/audio_inventory.py e tools/gen_audio.py")
    page.evaluate("() => window.playAudio(window.getCombinedVocab()[0].zh)")
    src = page.evaluate("() => (typeof audioPlayer !== 'undefined' && audioPlayer) ? audioPlayer.src : ''")
    rep.check("/audio/zh/" in src, "audio", "🔊 non usa l'audio registrato")
    if "/audio/zh/" in src:
        status = page.evaluate("u => fetch(u).then(r => r.status)", src)
        rep.check(status == 200, "audio", f"il file audio {src} non esiste ({status})")
    # Statistiche nel tempo
    page.evaluate("() => window.showView('sec-stats')")
    page.wait_for_timeout(200)
    cards = page.evaluate("() => document.querySelectorAll('#timeStats .ts-card').length")
    rep.check(cards == 4, "statistiche", f"andamento nel tempo: attesi 4 riquadri, trovati {cards}")
    # Pronuncia
    page.evaluate("() => window.showView('sec-speak')")
    page.select_option("#speakType", "sentences")
    page.click("#speakSetup .speak-start")
    page.wait_for_timeout(200)
    zh = page.inner_text("#speakZh")
    page.evaluate("t => window.__heard.push(t)", zh)
    page.click("#speakMic")
    page.wait_for_selector(".speak-verdict")
    rep.check("100%" in page.inner_text(".speak-verdict"), "pronuncia", f"una frase letta giusta non ha 100%: {page.inner_text('.speak-verdict')}")
    page.evaluate("t => window.__heard.push(t.slice(0, Math.max(1, t.length - 3)))", zh)
    page.click("#speakMic")
    page.wait_for_timeout(500)
    rep.check(page.evaluate("() => document.querySelectorAll('.speak-miss, .speak-wrong, .speak-tone').length") > 0, "pronuncia", "una frase letta a metà non mostra le sillabe mancanti")
    over = page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
    rep.check(over <= 0, "pronuncia", f"la schermata esce dai bordi di {over}px")
    ctx.close()


def check_tour(browser, base, rep):
    """Tutorial Tongji per un account nuovo, proposta facoltativa per chi ha già dati, novità dopo un aggiornamento."""
    def login(page, prep_js=None):
        page.goto(f"{base}/index.html", timeout=45000)
        page.wait_for_function("() => typeof window.loginUser === 'function'")
        if prep_js:
            page.evaluate(prep_js)
        page.evaluate("""async () => { window.setLoginMode('login'); document.getElementById('usernameInput').value = 'SmokeTest';
          document.getElementById('passwordInput').value = 'password-di-prova'; await window.loginUser();
          if (document.getElementById('courseModal').style.display === 'flex') window.selectCourse('tongji'); }""")
        page.wait_for_timeout(2200)
    # 1) account nuovo nel corso Tongji: parte il tutorial
    ctx = browser.new_context(viewport={"width": W, "height": H}, service_workers="block")
    mock_supabase(ctx)
    ctx.set_default_timeout(8000)
    page = ctx.new_page()
    login(page, "() => localStorage.setItem('studioCinese_SmokeTest__course', 'tongji')")
    rep.check(page.is_visible("#tourLayer .tour-card"), "tutorial", "il tutorial non parte per un account nuovo nel corso Tongji")
    if page.is_visible("#tourLayer .tour-card"):
        page.click("#tourLayer .tour-btn-primary")             # benvenuto → impostazioni
        page.select_option("#tourLesson", "5"); page.select_option("#tourGoal", "30")
        page.click("#tourLayer .tour-btn-primary")             # salva e continua
        rep.check(page.evaluate("() => curLesson()") == 5 and page.evaluate("() => window.profileData.goal") == 30, "tutorial", "le impostazioni del tutorial non vengono salvate")
        spots, over = 0, 0
        for _ in range(12):
            if not page.is_visible("#tourLayer .tour-spot.tour-spot-on"):
                break
            spots += 1
            box = page.evaluate("() => { const r = document.querySelector('#tourLayer .tour-card').getBoundingClientRect(); return [r.left, r.right, r.top, r.bottom]; }")
            if box[0] < 0 or box[1] > W or box[2] < 0 or box[3] > H:
                over += 1
            page.click("#tourLayer .tour-btn-primary")
        rep.check(spots >= 9, "tutorial", f"il giro illumina solo {spots} riquadri")
        rep.check(over == 0, "tutorial", f"la scheda del giro esce dallo schermo in {over} passi")
        rep.check(page.is_visible("text=🧠") or page.evaluate("() => /Pronto|All set/.test(document.querySelector('#tourLayer .tour-card').innerText)"), "tutorial", "manca la schermata finale")
        page.click("#tourLayer .tour-btn >> nth=0")
        rep.check(not page.is_visible("#tourLayer .tour-card") and page.evaluate("() => window.profileData.tour.tongji") == "done", "tutorial", "chiuso il tutorial, non risulta fatto")
    ctx.close()
    # 2) chi ha già dati nel corso Tongji: solo la proposta facoltativa
    ctx = browser.new_context(viewport={"width": W, "height": H}, service_workers="block")
    mock_supabase(ctx)
    page = ctx.new_page()
    login(page, """() => { localStorage.setItem('studioCinese_SmokeTest__course', 'tongji');
      localStorage.setItem('studioCinese_SmokeTest__tongji', JSON.stringify({ quiz: [{ timestamp: Date.now(), total: 10, correct: 8 }] })); }""")
    txt = page.inner_text("#tourLayer .tour-card") if page.is_visible("#tourLayer .tour-card") else ""
    rep.check("Più tardi" in txt and "Sì, fammelo vedere" in txt, "tutorial", f"chi ha già dati deve ricevere solo la proposta del giro: {txt[:60]!r}")
    ctx.close()
    # 3) account che usava l'app prima delle novità: le vede, una volta
    ctx = browser.new_context(viewport={"width": W, "height": H}, service_workers="block")
    mock_supabase(ctx)
    page = ctx.new_page()
    login(page, """() => { localStorage.setItem('studioCinese_SmokeTest__course', 'tongji');
      localStorage.setItem('studioCinese_SmokeTest__profile', JSON.stringify({ goal: 20, days: {}, tour: { v: 1, tongji: 'done' } })); }""")
    txt = page.inner_text("#tourLayer .tour-card") if page.is_visible("#tourLayer .tour-card") else ""
    rep.check("Novità" in txt, "novità", f"le novità non compaiono a chi aveva la versione precedente: {txt[:60]!r}")
    for _ in range(60):
        if not page.is_visible("#tourLayer .tour-card"):
            break
        page.click("#tourLayer .tour-btn-primary")
    page.reload(); page.wait_for_function("() => typeof window.loginUser === 'function'"); page.wait_for_timeout(2200)
    rep.check(not page.is_visible("#tourLayer .tour-card"), "novità", "le novità ricompaiono dopo essere state viste")
    ctx.close()


CASES = [(c, l) for c in ("polimi", "tongji") for l in ("it", "en")]
CHECKS = {"tutorial": check_tour, "pronuncia/audio": check_speech, "esame": check_exam,
          "ascolto": check_listen, "assistente": check_assistant, "offline": check_offline}
GROUPS = ["esame"] + [f"{c}/{l}" for c, l in CASES] + [k for k in CHECKS if k != "esame"]  # il più lungo per primo
WORKERS = 5  # gruppi eseguiti insieme, ognuno con il suo browser e il suo server


def run_group(name, show=False):
    """Esegue un solo gruppo di controlli e restituisce (superati, problemi)."""
    from playwright.sync_api import sync_playwright
    srv, port = start_server()
    base = f"http://127.0.0.1:{port}"
    rep, errors = Report(), []
    with sync_playwright() as pw:
        browser = launch(pw, show)
        try:
            if name in CHECKS:
                CHECKS[name](browser, base, rep)
            else:
                course, lang = name.split("/")
                ctx = browser.new_context(viewport={"width": W, "height": H}, has_touch=True, is_mobile=True,
                                          device_scale_factor=2, service_workers="block")
                mock_supabase(ctx)
                ctx.set_default_timeout(5000)  # un pulsante mancante fa fallire subito, senza attese lunghe
                ctx.set_default_navigation_timeout(30000)  # il caricamento aspetta anche le librerie da internet
                page = ctx.new_page()
                page.on("pageerror", lambda e: errors.append(f"[{name}] errore JavaScript: {e}"))
                page.on("console", lambda m: errors.append(f"[{name}] console: {m.text}")
                        if m.type == "error" and not any(x in m.text for x in SW_NOISE) else None)
                run_case(page, base, course, lang, rep)
        except Exception as e:  # un passaggio impossibile (es. pulsante mancante) è un errore
            rep.fails.append(f"[{name}] il test si è interrotto: {str(e).splitlines()[0]}")
        browser.close()
    srv.shutdown()
    return rep.passes, rep.fails + errors


def main():
    import json
    import subprocess
    from concurrent.futures import ThreadPoolExecutor
    try:
        import playwright.sync_api  # noqa: F401
    except ImportError:
        print("Manca Playwright: esegui  python -m pip install playwright")
        return 2
    if "--only" in sys.argv:  # un gruppo solo (usato anche dai processi paralleli): --only esame
        passes, fails = run_group(sys.argv[sys.argv.index("--only") + 1], "--show" in sys.argv)
        if "--json" in sys.argv:
            print("RISULTATO " + json.dumps([passes, fails]))
            return 0
        results = [(passes, fails)]
    elif "--show" in sys.argv:  # con il browser visibile, un gruppo alla volta
        results = [run_group(g, True) for g in GROUPS]
    else:
        def child(g):
            r = subprocess.run([sys.executable, os.path.abspath(__file__), "--only", g, "--json"], capture_output=True,
                               text=True, encoding="utf-8", errors="replace", env={**os.environ, "PYTHONIOENCODING": "utf-8"})
            line = next((x for x in r.stdout.splitlines() if x.startswith("RISULTATO ")), None)
            if line is None:  # processo caduto: mai contarlo come superato
                return 0, [f"[{g}] il test non è finito: {(r.stderr.strip().splitlines() or ['nessun messaggio'])[-1]}"]
            return json.loads(line[len("RISULTATO "):])
        with ThreadPoolExecutor(WORKERS) as pool:
            results = list(pool.map(child, GROUPS))
    passes, fails = sum(r[0] for r in results), [f for r in results for f in r[1]]
    print(f"Test da telefono ({W}x{H}): {passes} controlli superati, {len(fails)} problemi.")
    for f in fails:
        print("  ✗ " + f)
    return 1 if fails else 0


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main())
