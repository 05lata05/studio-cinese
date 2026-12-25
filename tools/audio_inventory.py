# -*- coding: utf-8 -*-
"""Raccoglie dall'app tutti i testi cinesi che si possono ascoltare (vocaboli, frasi, dialoghi, letture,
domande dei quiz) con il pinyin del libro quando c'è. Scrive audio/inventory.json, usato da tools/gen_audio.py.

Uso:  python tools/audio_inventory.py      (serve Playwright, come per smoke_test.py)
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
import smoke_test as st
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

JS_COLLECT = r"""async (course) => {
  const out = new Map();                       // testo → pinyin (se noto)
  const add = (zh, py) => { zh = sayText(zh).trim(); if (!zh || !/[\u3400-\u9fff]/.test(zh)) return; if (!out.has(zh) || (!out.get(zh) && py)) out.set(zh, py || ''); };
  window.getCombinedVocab().forEach(v => add(v.zh.replace(/……/g, ''), v.py));
  // domande dei quiz (tutte le lezioni)
  const pool = course === 'tongji' ? window.expandGrammarDB(1, maxLesson()) : window.expandGrammarDB();
  pool.forEach(q => { if (q.audioText) add(q.audioText, ''); });
  if (course === 'tongji') {
    examWords('all').forEach(v => add(v.zh, v.py));   // parole dell'esame orale che non sono nel vocabolario
    // pulsanti 🔊 delle lezioni, scheda per scheda
    for (const L of window.TONGJI_DATA.lessons) {
      for (const tab of ['vocab', 'grammar', 'dialogue', 'reading', 'extra']) {
        window.lessonViewState.n = L.n; window.lessonViewState.tab = tab;
        try { window.renderLessonView(); } catch (e) { continue; }
        document.querySelectorAll('[data-say]').forEach(b => add(b.dataset.say, ''));
      }
    }
  }
  return [...out.entries()];
}"""

# Coppie (cinese, pinyin del libro) in tutti i dati, per dare a ogni testo la pronuncia giusta
JS_PAIRS = r"""() => {
  const pairs = [];
  const walk = x => {
    if (Array.isArray(x)) {
      // battute dei dialoghi: [nome, nome pinyin, cinese, pinyin, traduzione]; esempi: [cinese, pinyin, traduzione]
      if (x.length >= 3 && typeof x[0] === 'string' && typeof x[1] === 'string' && /[\u3400-\u9fff]/.test(x[0]) && /[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]/i.test(x[1]) && !/[\u3400-\u9fff]/.test(x[1])) pairs.push([x[0], x[1]]);
      if (x.length >= 4 && typeof x[2] === 'string' && typeof x[3] === 'string' && /[\u3400-\u9fff]/.test(x[2]) && !/[\u3400-\u9fff]/.test(x[3])) pairs.push([x[2], x[3]]);
      x.forEach(walk); return;
    }
    if (x && typeof x === 'object') {
      if (typeof x.zh === 'string' && typeof x.py === 'string') pairs.push([x.zh, x.py]);
      if (typeof x.text === 'string' && typeof x.py === 'string') pairs.push([x.text, x.py]);       // letture del Politecnico
      const quoted = x.q && typeof x.q.it === 'string' && x.q.it.match(/「(.+?)」/);                  // domande «se la risposta è 「…」»
      if (quoted && typeof x.py === 'string') pairs.push([quoted[1], x.py]);
      Object.values(x).forEach(walk);
    }
  };
  walk(window.TONGJI_DATA);
  try { walk(window.getCombinedVocab()); } catch (e) {}
  ['baseVocabData', 'clozeData', 'qaData', 'readingData', 'dialoguesData'].forEach(n => { try { walk(eval(n)); } catch (e) {} });
  return pairs;
}"""


def main():
    srv, port = st.start_server()
    texts, pairs = {}, []
    with sync_playwright() as pw:
        b = st.launch(pw, False)
        for course in ("polimi", "tongji"):
            ctx = b.new_context(service_workers="block")
            st.mock_supabase(ctx)
            p = ctx.new_page()
            p.goto(f"http://127.0.0.1:{port}/index.html")
            p.wait_for_function("() => typeof window.loginUser === 'function'")
            p.evaluate(st.JS_LOGIN, [course, "it"])
            p.evaluate("() => { window.courseSettings.includeSupp = true; }")
            for zh, py in p.evaluate(JS_COLLECT, course):
                if zh not in texts or (py and not texts[zh]):
                    texts[zh] = py
            pairs += p.evaluate(JS_PAIRS)
            ctx.close()
        b.close()
    srv.shutdown()
    os.makedirs(os.path.join(ROOT, "audio"), exist_ok=True)
    out = {"texts": [[k, v] for k, v in sorted(texts.items())], "pairs": sorted({(a.strip(), b.strip()) for a, b in pairs if a.strip()})}
    with open(os.path.join(ROOT, "audio", "inventory.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=0)
    n_chars = sum(len(k) for k in texts)
    print(f"{len(texts)} testi da registrare ({n_chars} caratteri), {len(out['pairs'])} coppie cinese-pinyin dal libro")


if __name__ == "__main__":
    main()
