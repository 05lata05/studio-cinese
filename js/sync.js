// Sincronizzazione tra dispositivi con un Gist segreto di GitHub.
// Script classico caricato da index.html in ordine: condivide le variabili con gli altri file di js/.

// ─── Sincronizzazione tra dispositivi con un Gist segreto di GitHub ──────────
// Il token resta solo su questo dispositivo (come la chiave dell'AI). Vengono uniti i dati di entrambi i corsi.
const SYNC_TOKEN_KEY = 'studioCinese_githubToken', SYNC_GIST_KEY = 'studioCinese_syncGistId', SYNC_AUTO_KEY = 'studioCinese_syncAuto';
const SYNC_DESC = 'Studio Cinese — sincronizzazione progressi';
let syncBusy = false, autoSyncTimer = null;

window.saveSyncToken = function () {
  const v = $id('syncTokenInput').value.trim();
  if (!v) { window.showToast('Incolla prima il token GitHub.', 'error'); return; }
  lsSet(SYNC_TOKEN_KEY, v); lsSet(SYNC_GIST_KEY, '');
  window.refreshSyncStatus();
  window.showToast('Token salvato su questo dispositivo. Ora premi “Sincronizza ora”.', 'success');
};
window.clearSyncToken = function () {
  lsSet(SYNC_TOKEN_KEY, ''); lsSet(SYNC_GIST_KEY, '');
  window.refreshSyncStatus(); window.showToast('Token rimosso da questo dispositivo.', 'info');
};
window.setSyncAuto = function (on) { lsSet(SYNC_AUTO_KEY, on ? '1' : ''); if (on) window.syncNow(true); };

window.refreshSyncStatus = function (message) {
  const input = $id('syncTokenInput'), status = $id('syncStatus'); if (!input || !status) return;
  const hasToken = !!lsGet(SYNC_TOKEN_KEY);
  input.value = '';
  input.placeholder = hasToken ? t('•••• token salvato (lascia vuoto per non cambiarlo)') : 'github_pat_…';
  $id('syncAuto').checked = !!lsGet(SYNC_AUTO_KEY);
  const last = window.currentUser ? parseInt(lsGet('studioCinese_lastSync_' + window.currentUser)) : 0;
  const lastTxt = last ? t(' Ultima sincronizzazione: {d}.', { d: new Date(last).toLocaleString(isEn() ? 'en-GB' : 'it-IT') }) : '';
  status.innerHTML = message ? escHtml(t(message))
    : hasToken ? `✅ ${t('Token salvato su questo dispositivo.')}${lastTxt} <button onclick="window.clearSyncToken()" class="underline hover:text-apple-text">${t('Rimuovi')}</button>`
    : t('Nessun token: i progressi restano solo su questo dispositivo (puoi sempre usare Esporta/Importa Backup).');
};

async function ghApi(path, opts = {}) {
  const token = lsGet(SYNC_TOKEN_KEY); if (!token) throw new Error('NO_TOKEN');
  const r = await fetch('https://api.github.com' + path, {
    method: opts.method || 'GET',
    headers: { 'Accept': 'application/vnd.github+json', 'Authorization': 'Bearer ' + token, 'X-GitHub-Api-Version': '2022-11-28',
               ...(opts.body ? { 'Content-Type': 'application/json' } : {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined
  });
  if (r.status === 401 || r.status === 403) throw new Error('AUTH');
  if (r.status === 404) throw new Error('NOT_FOUND');
  if (!r.ok) throw new Error('HTTP_' + r.status);
  return r.json();
}

async function findSyncGist() {
  const cached = lsGet(SYNC_GIST_KEY);
  if (cached) {
    try { return await ghApi('/gists/' + cached); }
    catch (e) { if (e.message !== 'NOT_FOUND') throw e; lsSet(SYNC_GIST_KEY, ''); }
  }
  for (let page = 1; page <= 5; page++) {
    const list = await ghApi(`/gists?per_page=100&page=${page}`);
    const g = list.find(x => x.description === SYNC_DESC);
    if (g) { lsSet(SYNC_GIST_KEY, g.id); return await ghApi('/gists/' + g.id); }
    if (list.length < 100) break;
  }
  return null;
}

// Un file per profilo; l'hash distingue nomi come "Luigi" e "luigi" (profili diversi nell'app)
const syncFileName = () => {
  const name = window.currentUser, safe = name.replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 40) || 'profilo';
  let h = 0; for (const ch of name) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return `studio-cinese-${safe}-${h.toString(36)}.json`;
};

const courseStoreKey = id => 'studioCinese_' + window.currentUser + COURSES[id].suffix;
function readCourseStore(id) { try { return JSON.parse(lsGet(courseStoreKey(id)) || 'null'); } catch (e) { return null; } }

function localSnapshot() {
  window.saveToLocal(); // scrive prima i dati del corso aperto
  return { app: 'studio-cinese', v: 1, user: window.currentUser, savedAt: Date.now(), profile: window.profileData,
           courses: { polimi: readCourseStore('polimi'), tongji: readCourseStore('tongji') } };
}

const newest = (a, b) => ((b && b.t) || 0) > ((a && a.t) || 0) ? b : a;
function mergeHistory(a = [], b = []) {
  const seen = new Map();
  [...a, ...b].forEach(h => { const k = `${h.timestamp}|${h.total}|${h.correct}`; if (!seen.has(k)) seen.set(k, h); });
  return [...seen.values()].sort((x, y) => y.timestamp - x.timestamp).slice(0, HISTORY_CAP);
}
function mergeKeyed(a = {}, b = {}) { const out = { ...a }; Object.entries(b).forEach(([k, v]) => { out[k] = out[k] ? newest(out[k], v) : v; }); return out; }
// Ogni dispositivo scrive solo nel proprio ramo: si tiene, per ognuno, la versione più completa
function mergeDevices(a = {}, b = {}, size) { const out = { ...a }; Object.entries(b).forEach(([dev, v]) => { if (!out[dev] || size(v) > size(out[dev])) out[dev] = v; }); return out; }
const progSize = dev => Object.values(dev || {}).reduce((s, cats) => s + Object.values(cats).reduce((t, c) => t + c[1], 0), 0);
const daysSize = dev => Object.values(dev || {}).reduce((s, n) => s + n, 0);

function mergeSeen(a, b) { // domande viste: per ognuna l'ultimo quiz in cui è uscita
  const A = (a && a.s) ? a : { n: 0, s: {} }, B = (b && b.s) ? b : { n: 0, s: {} }, s = { ...A.s };
  Object.entries(B.s).forEach(([k, v]) => { if (!(k in s) || v > s[k]) s[k] = v; });
  return { n: Math.max(A.n, B.n), s };
}

function mergeCourse(a, b) {
  if (!a) return b || null; if (!b) return a;
  const vocab = [...(a.vocab || [])];
  (b.vocab || []).forEach(v => { if (!vocab.some(x => x.zh === v.zh)) vocab.push(v); });
  const sa = a.settings || {}, sb = b.settings || {};
  return {
    course: a.course || b.course, vocab,
    quiz: mergeHistory(a.quiz, b.quiz), mega: mergeHistory(a.mega, b.mega),
    overrides: { ...(b.overrides || {}), ...(a.overrides || {}) },
    settings: (sb._t || 0) > (sa._t || 0) ? sb : sa,
    srs: mergeKeyed(a.srs, b.srs), mistakes: mergeKeyed(a.mistakes, b.mistakes), seen: mergeSeen(a.seen, b.seen),
    prog: mergeDevices(a.prog, b.prog, progSize),
    updatedAt: Math.max(a.updatedAt || 0, b.updatedAt || 0)
  };
}
function mergeProfile(a = {}, b = {}) {
  const useB = (b.goalT || 0) > (a.goalT || 0);
  // tour: tutorial e novità già visti (js/tour.js): si tiene il "più avanti" dei due dispositivi
  const ta = a.tour || {}, tb = b.tour || {};
  const tour = { v: Math.max(ta.v || 0, tb.v || 0), tongji: ta.tongji === 'done' || tb.tongji === 'done' ? 'done' : (ta.tongji || tb.tongji || '') };
  // exam: dati dell'esame orale (js/exam.js): vince il più recente, i punteggi migliori si uniscono
  const ea = a.exam, eb = b.exam;
  let exam = ea || eb;
  if (ea && eb) {
    exam = { ...((eb.t || 0) > (ea.t || 0) ? eb : ea) };
    exam.best = { ...(ea.best || {}) };
    Object.entries(eb.best || {}).forEach(([k, v]) => { exam.best[k] = Math.max(exam.best[k] || 0, v); });
  }
  const out = { goal: (useB ? b.goal : a.goal) || 20, goalT: Math.max(a.goalT || 0, b.goalT || 0), days: mergeDevices(a.days, b.days, daysSize), tour };
  if (exam) out.exam = exam;
  return out;
}

function writeSnapshot(snap) {
  ['polimi', 'tongji'].forEach(id => { if (snap.courses[id]) lsSet(courseStoreKey(id), JSON.stringify(snap.courses[id])); });
  window.profileData = snap.profile || { goal: 20, days: {} };
  window.profileData.days = window.profileData.days || {};
  lsSet(profileKey(), JSON.stringify(window.profileData));
  applyStoragePayload(readCourseStore(window.currentCourse) || {});
  window.refreshUI(); renderCourseChrome();
}

window.syncNow = async function (silent = false) {
  if (!window.currentUser) { if (!silent) window.showToast('Entra prima con il tuo nome.', 'error'); return; }
  if (!lsGet(SYNC_TOKEN_KEY)) { if (!silent) window.showToast('Inserisci e salva prima il token GitHub.', 'error'); return; }
  if (syncBusy) return;
  syncBusy = true; clearTimeout(autoSyncTimer);
  const btn = $id('syncNowBtn'), orig = btn.innerHTML;
  btn.innerHTML = '<span class="loader loader-light"></span>'; btn.disabled = true;
  try {
    const local = localSnapshot();
    const gist = await findSyncGist();
    const fname = syncFileName();
    let remote = null;
    const f = gist && gist.files && gist.files[fname];
    if (f) remote = JSON.parse(f.truncated ? await (await fetch(f.raw_url)).text() : f.content);
    const merged = (remote && remote.app === 'studio-cinese')
      ? { ...local, profile: mergeProfile(local.profile, remote.profile),
          courses: { polimi: mergeCourse(local.courses.polimi, remote.courses && remote.courses.polimi),
                     tongji: mergeCourse(local.courses.tongji, remote.courses && remote.courses.tongji) } }
      : local;
    merged.savedAt = Date.now();
    writeSnapshot(merged);
    const files = { [fname]: { content: JSON.stringify(merged) } };
    if (gist) await ghApi('/gists/' + gist.id, { method: 'PATCH', body: { files } });
    else { const g = await ghApi('/gists', { method: 'POST', body: { description: SYNC_DESC, public: false, files } }); lsSet(SYNC_GIST_KEY, g.id); }
    lsSet('studioCinese_lastSync_' + window.currentUser, String(Date.now()));
    window.refreshSyncStatus();
    if (!silent) window.showToast('☁️ Sincronizzazione completata!', 'success');
  } catch (e) {
    const msg = e.message === 'AUTH' ? 'Token non valido, scaduto o senza il permesso “Gists: Read and write”.'
      : e.message === 'NO_TOKEN' ? 'Inserisci e salva prima il token GitHub.'
      : 'Sincronizzazione non riuscita: controlla la connessione e riprova.';
    console.error('Sincronizzazione', e);
    window.refreshSyncStatus('⚠️ ' + t(msg));
    if (!silent) window.showToast(msg, 'error');
  } finally {
    syncBusy = false;
    btn.innerHTML = orig; btn.disabled = false;
  }
};

// Sincronizzazione automatica: parte 20 secondi dopo l'ultimo salvataggio (fine di una sessione di studio)
window.scheduleAutoSync = function () {
  if (syncBusy || !window.currentUser || !lsGet(SYNC_AUTO_KEY) || !lsGet(SYNC_TOKEN_KEY)) return;
  clearTimeout(autoSyncTimer);
  autoSyncTimer = setTimeout(() => window.syncNow(true), 20000);
};
