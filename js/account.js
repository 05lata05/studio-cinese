// Account (nickname + password), progressi salvati nell'account e classifiche, con Supabase.
// Script classico caricato da index.html in ordine: condivide le variabili con gli altri file di js/.
//
// - Accesso: nickname + password. Per Supabase il nickname diventa l'indirizzo fittizio
//   "<nickname minuscolo>@users.studio-cinese.app" (nessuna email viene inviata).
// - Su ogni dispositivo si accede una volta: la sessione resta salvata e all'apertura si entra da soli,
//   anche senza connessione (i progressi si salvano sul dispositivo e vanno nell'account appena si può).
// - Progressi: lo stesso "pacchetto" della sincronizzazione GitHub (profilo + due corsi), unito con le
//   stesse regole (mergeCourse / mergeProfile di sync.js), quindi nulla si perde tra dispositivi.
// - Classifiche: numeri calcolati qui dai propri dati e salvati nella tabella leaderboard_stats.
// Le regole di accesso del database (supabase/schema.sql) fanno sì che ognuno modifichi solo i propri dati.

const SUPABASE_URL = 'https://qlluokwjzurydzdzwwcb.supabase.co';
const SUPABASE_KEY = 'sb_publishable_N4cY3lgCS3EYBSWkmdXXIg_4suU143d'; // chiave PUBBLICA: fatta per stare nell'app
const SESSION_KEY = 'studioCinese_session';
const NICK_DOMAIN = 'users.studio-cinese.app';
const nickValid = n => /^[A-Za-z0-9_.-]{3,20}$/.test(n);
const nickEmail = n => n.toLowerCase() + '@' + NICK_DOMAIN;

let session = (() => { try { return JSON.parse(lsGet(SESSION_KEY) || 'null'); } catch (e) { return null; } })();
const saveSession = s => { session = s; lsSet(SESSION_KEY, s ? JSON.stringify(s) : ''); };
window.getAccount = () => session ? { id: session.user_id, nickname: session.nickname } : null;

// ─── Chiamate al servizio ─────────────────────────────────────────────────────
// Errori tradotti in codici: NET (nessuna connessione), BAD_LOGIN, NICK_TAKEN, WEAK_PASSWORD, RATE, EXPIRED, HTTP
async function sbFetch(path, { method = 'GET', body, auth = true, headers = {} } = {}) {
  if (auth) await ensureFreshSession();
  let res;
  try {
    res = await fetch(SUPABASE_URL + path, {
      method,
      headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json',
                 ...(auth && session ? { Authorization: 'Bearer ' + session.access_token } : {}), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
  } catch (e) { throw new Error('NET'); }
  const text = await res.text();
  let data = null; try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
  if (!res.ok) {
    const code = (data && (data.error_code || data.code || data.error)) || '';
    const msg = String((data && (data.msg || data.message || data.error_description)) || '').toLowerCase();
    if (res.status === 429 || /rate_limit/.test(code)) throw new Error('RATE');
    if (code === 'user_already_exists' || /already registered/.test(msg)) throw new Error('NICK_TAKEN');
    if (code === 'weak_password' || /password should/.test(msg)) throw new Error('WEAK_PASSWORD');
    if (code === 'invalid_credentials' || /invalid login credentials/.test(msg)) throw new Error('BAD_LOGIN');
    if (res.status === 401 && auth) throw new Error('EXPIRED');
    const err = new Error('HTTP'); err.status = res.status; err.detail = code || msg; throw err;
  }
  return data;
}

function sessionFrom(data, nickname) {
  if (!data || !data.access_token) throw new Error('HTTP');
  return { access_token: data.access_token, refresh_token: data.refresh_token,
           expires_at: data.expires_at || Math.floor(Date.now() / 1000) + (data.expires_in || 3600),
           user_id: data.user && data.user.id, nickname };
}

// Il token d'accesso dura un'ora: lo rinnova prima che scada (serve la connessione)
let refreshing = null;
async function ensureFreshSession() {
  if (!session) throw new Error('EXPIRED');
  if (session.expires_at * 1000 - Date.now() > 60000) return;
  if (!refreshing) refreshing = (async () => {
    let res;
    try {
      res = await fetch(SUPABASE_URL + '/auth/v1/token?grant_type=refresh_token', {
        method: 'POST', headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: session.refresh_token })
      });
    } catch (e) { throw new Error('NET'); }
    if (!res.ok) { if (res.status >= 400 && res.status < 500) throw new Error('EXPIRED'); throw new Error('NET'); }
    saveSession(sessionFrom(await res.json(), session.nickname));
  })().finally(() => { refreshing = null; });
  return refreshing;
}

const ACCOUNT_ERRORS = {
  NET: 'Nessuna connessione con il server degli account: controlla internet e riprova.',
  BAD_LOGIN: 'Nickname o password sbagliati.',
  NICK_TAKEN: 'Questo nickname è già usato: scegline un altro.',
  WEAK_PASSWORD: 'Password troppo debole: usa almeno 6 caratteri.',
  RATE: 'Troppi tentativi in poco tempo: aspetta qualche minuto e riprova.',
  EXPIRED: 'La sessione è scaduta: accedi di nuovo.'
};
const accountErrorMessage = e => t(ACCOUNT_ERRORS[e && e.message] || 'Qualcosa non ha funzionato: riprova tra poco.');

// ─── Schermata di accesso ─────────────────────────────────────────────────────
let loginMode = 'login'; // 'login' | 'signup'
window.setLoginMode = function (mode) {
  loginMode = mode === 'signup' ? 'signup' : 'login';
  const signup = loginMode === 'signup';
  $id('loginTabLogin').classList.toggle('fc-tab-on', !signup); $id('loginTabLogin').setAttribute('aria-selected', String(!signup));
  $id('loginTabSignup').classList.toggle('fc-tab-on', signup); $id('loginTabSignup').setAttribute('aria-selected', String(signup));
  $id('password2Row').classList.toggle('hidden', !signup);
  $id('signupNotice').classList.toggle('hidden', !signup);
  $id('loginBtn').innerText = signup ? t('Crea account') : t('Accedi');
  $id('passwordInput').setAttribute('autocomplete', signup ? 'new-password' : 'current-password');
  $id('loginError').innerText = '';
};

window.loginUser = async function () {
  const nick = ($id('usernameInput').value || '').trim(), pass = $id('passwordInput').value || '';
  const err = $id('loginError'), btn = $id('loginBtn');
  err.innerText = '';
  if (!nickValid(nick)) { err.innerText = t('Il nickname deve avere da 3 a 20 caratteri: lettere, numeri, punto, trattino o trattino basso.'); return; }
  if (pass.length < 6) { err.innerText = t('La password deve avere almeno 6 caratteri.'); return; }
  if (loginMode === 'signup' && pass !== $id('password2Input').value) { err.innerText = t('Le due password non coincidono.'); return; }
  const orig = btn.innerHTML;
  btn.innerHTML = '<span class="loader loader-light"></span>'; btn.disabled = true;
  try {
    let data;
    if (loginMode === 'signup') {
      data = await sbFetch('/auth/v1/signup', { method: 'POST', auth: false, body: { email: nickEmail(nick), password: pass, data: { nickname: nick } } });
      if (!data.access_token && data.session) data = data.session;
      saveSession(sessionFrom(data, nick));
    } else {
      data = await sbFetch('/auth/v1/token?grant_type=password', { method: 'POST', auth: false, body: { email: nickEmail(nick), password: pass } });
      saveSession(sessionFrom(data, nick));
      // il nickname "ufficiale" (maiuscole comprese) è quello scelto alla registrazione
      try {
        const rows = await sbFetch(`/rest/v1/profiles?id=eq.${session.user_id}&select=nickname`);
        if (rows && rows[0] && rows[0].nickname) saveSession({ ...session, nickname: rows[0].nickname });
      } catch (e) { /* resta quello scritto */ }
    }
    $id('passwordInput').value = ''; $id('password2Input').value = '';
    await enterAccount(true);
  } catch (e) {
    err.innerText = accountErrorMessage(e);
  } finally {
    btn.innerHTML = orig; btn.disabled = false;
  }
};

// Entra nell'account salvato su questo dispositivo (dopo l'accesso o all'apertura dell'app)
async function enterAccount(fresh) {
  window.currentUser = session.nickname;
  $id('loginModal').style.display = 'none';
  $id('authText').innerText = t('Profilo: {name}', { name: session.nickname });
  loadProfile();
  // PRIMA di qualsiasi salvataggio: in memoria vanno i dati già salvati di questo profilo,
  // altrimenti il primo salvataggio scriverebbe dati vuoti sopra quelli esistenti
  let saved = null;
  try { saved = localStorage.getItem(lastCourseKey()); } catch (e) { /* ignora */ }
  if (saved && COURSES[saved]) window.currentCourse = saved;
  window.loadFromLocal();
  window.refreshAccountPanel();
  if (fresh) {
    await offerLocalProfiles();    // progressi di profili locali con un altro nome (prima dell'account)
    await window.cloudSync(true);  // unisce dispositivo e account
  }
  let last = null;
  try { last = localStorage.getItem(lastCourseKey()); } catch (e) { /* ignora */ }
  if (last && COURSES[last]) window.selectCourse(last); else window.openCourseModal(true);
  if (!fresh) window.cloudSync(true); // all'apertura: aggiorna dall'account in background
}

// ─── Profili locali di prima degli account ────────────────────────────────────
// I dati erano salvati per nome: studioCinese_<nome> (Politecnico), …__tongji, …__profile.
function localProfileNames() {
  const names = new Map();
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i) || '';
    const m = k.match(/^studioCinese_(.+?)(__tongji|__profile)?$/);
    if (!m || /__/.test(m[1])) continue;
    let v; try { v = JSON.parse(localStorage.getItem(k)); } catch (e) { continue; }
    if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
    const isCourse = Array.isArray(v.quiz) || Array.isArray(v.mega) || v.srs;
    if (!isCourse && !m[2]) continue; // altre chiavi dell'app (lingua, tema, chiavi API…)
    const quizzes = (v.quiz || []).length + (v.mega || []).length + Object.keys(v.srs || {}).length;
    names.set(m[1], (names.get(m[1]) || 0) + quizzes);
  }
  return [...names.entries()].filter(([n, q]) => n !== window.currentUser && q > 0);
}

function snapshotOf(name) {
  const read = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  return { profile: read('studioCinese_' + name + '__profile') || {},
           courses: { polimi: read('studioCinese_' + name), tongji: read('studioCinese_' + name + '__tongji') } };
}

function offerLocalProfiles() {
  const askedKey = 'studioCinese_' + window.currentUser + '__importAsked';
  const found = localProfileNames();
  if (!found.length || lsGet(askedKey)) return Promise.resolve();
  return new Promise(resolve => {
    $id('importList').innerHTML = found.map(([name, n]) =>
      `<label class="flex items-center gap-3 p-3 rounded-xl bg-white/70 border border-gray-200 cursor-pointer text-left">
        <input type="checkbox" class="import-cb w-5 h-5 accent-apple-blue" value="${escHtml(name)}" checked>
        <span class="flex-1 min-w-0"><span class="font-bold text-apple-text">${escHtml(name)}</span>
        <span class="block text-xs text-apple-textsec">${escHtml(t('{n} tra quiz e parole studiate', { n }))}</span></span>
      </label>`).join('');
    $id('importModal').style.display = 'flex';
    window.finishImport = function (doImport) {
      $id('importModal').style.display = 'none';
      lsSet(askedKey, '1');
      if (doImport) {
        const chosen = [...document.querySelectorAll('.import-cb:checked')].map(c => c.value);
        let merged = localSnapshot();
        chosen.forEach(name => {
          const s = snapshotOf(name);
          merged = { ...merged, profile: mergeProfile(merged.profile, s.profile),
                     courses: { polimi: mergeCourse(merged.courses.polimi, s.courses.polimi),
                                tongji: mergeCourse(merged.courses.tongji, s.courses.tongji) } };
          // il corso scelto l'ultima volta con quel profilo
          const lastC = lsGet('studioCinese_' + name + '__course');
          if (lastC && !lsGet(lastCourseKey())) lsSet(lastCourseKey(), lastC);
        });
        if (chosen.length) {
          writeSnapshot(merged);
          window.showToast(t('Progressi portati nell’account: {names}', { names: chosen.join(', ') }), 'success');
        }
      }
      resolve();
    };
  });
}

// ─── Progressi nell'account ───────────────────────────────────────────────────
// Firma del contenuto senza le date di salvataggio: si invia solo quando qualcosa è cambiato davvero
const snapSignature = snap => JSON.stringify(snap, (k, v) => (k === 'savedAt' || k === 'updatedAt') ? undefined : v);
let lastPushedSig = '', pushTimer = null, pushing = false, lastCloudAt = 0;

window.cloudSync = async function (silent = true) {
  if (!session || !window.currentUser) return;
  try {
    const rows = await sbFetch(`/rest/v1/progress?user_id=eq.${session.user_id}&select=snapshot`);
    const remote = rows && rows[0] && rows[0].snapshot;
    if (remote && remote.courses) {
      const local = localSnapshot();
      const merged = { ...local, profile: mergeProfile(local.profile, remote.profile),
                       courses: { polimi: mergeCourse(local.courses.polimi, remote.courses.polimi),
                                  tongji: mergeCourse(local.courses.tongji, remote.courses.tongji) } };
      if (snapSignature(merged) !== snapSignature(local)) writeSnapshot(merged);
    }
    await cloudPush(true);
  } catch (e) {
    if (e.message === 'EXPIRED') return sessionExpired();
    if (!silent) window.showToast(accountErrorMessage(e), 'error');
    window.refreshAccountPanel(e);
  }
};

async function cloudPush(force = false) {
  if (!session || !window.currentUser || pushing) return;
  pushing = true;
  try {
    const snap = localSnapshot(), sig = snapSignature(snap);
    if (force || sig !== lastPushedSig) {
      await sbFetch('/rest/v1/progress?on_conflict=user_id', {
        method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: { user_id: session.user_id, snapshot: snap, updated_at: new Date().toISOString() }
      });
      const stats = ['polimi', 'tongji'].map(id => courseStats(snap.courses[id], id)).filter(Boolean);
      if (stats.length) {
        await sbFetch('/rest/v1/leaderboard_stats?on_conflict=user_id,course', {
          method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: stats
        });
      }
      lastPushedSig = sig;
    }
    lastCloudAt = Date.now();
    window.refreshAccountPanel();
  } catch (e) {
    if (e.message === 'EXPIRED') sessionExpired(); else window.refreshAccountPanel(e);
  } finally {
    pushing = false;
  }
}
window.cloudPush = cloudPush;

// Ogni salvataggio sul dispositivo programma un invio all'account (dopo 8 secondi di calma)
function scheduleCloudPush() {
  if (!session || pushing) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => { pushTimer = null; cloudPush(); }, 8000);
}
const origScheduleAutoSync = window.scheduleAutoSync;
window.scheduleAutoSync = function () { origScheduleAutoSync(); scheduleCloudPush(); };
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && pushTimer) { clearTimeout(pushTimer); pushTimer = null; cloudPush(); }
});

function sessionExpired() {
  saveSession(null);
  window.showToast(t(ACCOUNT_ERRORS.EXPIRED), 'error');
  origLogout();
}

// ─── Numeri per le classifiche ────────────────────────────────────────────────
function isoWeek(d = new Date()) {
  const x = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())), day = x.getUTCDay() || 7;
  x.setUTCDate(x.getUTCDate() + 4 - day);
  const y = x.getUTCFullYear(), w = Math.ceil(((x - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7);
  return `${y}-W${String(w).padStart(2, '0')}`;
}

// Parole imparate in un corso: stessa logica di calculateWordStats (storico Memory, ripasso, scelte manuali)
function wordsKnownIn(store) {
  const st = {};
  [...(store.quiz || [])].reverse().forEach(q => (q.quizzedWords || []).forEach(w => {
    st[w] = (q.mistakes || []).includes(w) ? 'learning' : 'known';
  }));
  Object.entries(store.srs || {}).forEach(([k, s]) => { st[k] = (s.ok === false || s.b === 0) ? 'learning' : 'known'; });
  Object.assign(st, store.overrides || {});
  return Object.values(st).filter(v => v === 'known').length;
}

function courseStats(store, id) {
  if (!store) return null;
  const all = [...(store.quiz || []), ...(store.mega || [])];
  const sumOf = list => list.reduce((s, h) => {
    const tot = Math.max(0, parseInt(h.total) || 0), ok = Math.min(tot, Math.max(0, parseInt(h.correct) || 0));
    return { a: s.a + tot, c: s.c + ok };
  }, { a: 0, c: 0 });
  const week = isoWeek(), inWeek = all.filter(h => h.timestamp && isoWeek(new Date(h.timestamp)) === week);
  const tot = sumOf(all), wk = sumOf(inWeek), words = wordsKnownIn(store);
  if (!all.length && !words) return null; // niente da mostrare in classifica per questo corso
  const lesson = id === 'tongji' ? (parseInt((store.settings || {}).currentLesson) || null) : null;
  return {
    user_id: session.user_id, course: id,
    quizzes: all.length, answers: tot.a, correct: tot.c, words_known: words,
    streak: streakDays(), lesson,
    week, week_quizzes: inWeek.length, week_answers: wk.a, week_correct: wk.c,
    updated_at: new Date().toISOString()
  };
}

// ─── Classifiche ──────────────────────────────────────────────────────────────
let rankPeriod = 'week', rankRows = null, rankCourse = null;
const RANK_METRICS = {
  week: [
    ['week_quizzes', 'Quiz completati'],
    ['week_correct', 'Risposte giuste'],
    ['week_accuracy', 'Percentuale di risposte giuste']
  ],
  all: [
    ['quizzes', 'Quiz completati'],
    ['correct', 'Risposte giuste'],
    ['accuracy', 'Percentuale di risposte giuste'],
    ['words_known', 'Parole imparate'],
    ['streak', 'Giorni di fila'],
    ['lesson', 'Lezione raggiunta', 'tongji']
  ]
};
const MIN_ANSWERS_FOR_ACCURACY = 50;

window.setRankPeriod = function (p) {
  rankPeriod = p === 'all' ? 'all' : 'week';
  $id('rankTabWeek').classList.toggle('fc-tab-on', rankPeriod === 'week'); $id('rankTabWeek').setAttribute('aria-selected', String(rankPeriod === 'week'));
  $id('rankTabAll').classList.toggle('fc-tab-on', rankPeriod === 'all'); $id('rankTabAll').setAttribute('aria-selected', String(rankPeriod === 'all'));
  fillRankMetrics();
  window.renderRanking();
};

function fillRankMetrics() {
  const sel = $id('rankMetric'), prev = sel.value;
  const list = RANK_METRICS[rankPeriod].filter(m => !m[2] || m[2] === window.currentCourse);
  sel.innerHTML = list.map(([v, l]) => `<option value="${v}">${escHtml(t(l))}</option>`).join('');
  if (list.some(m => m[0] === prev)) sel.value = prev;
}

window.loadRanking = async function () {
  const box = $id('rankList'), info = $id('rankInfo');
  fillRankMetrics();
  $id('rankCourse').innerText = `${course().icon} ${t(course().name)}`;
  if (!session) { box.innerHTML = ''; info.innerText = t('Accedi con il tuo account per vedere le classifiche.'); return; }
  info.innerText = t('Carico le classifiche…');
  try {
    await cloudPush(); // prima i propri numeri aggiornati
    rankCourse = window.currentCourse;
    rankRows = await sbFetch(`/rest/v1/leaderboard?course=eq.${rankCourse}&select=user_id,nickname,quizzes,answers,correct,words_known,streak,lesson,week,week_quizzes,week_answers,week_correct&limit=1000`);
    window.renderRanking();
  } catch (e) {
    if (e.message === 'EXPIRED') return sessionExpired();
    rankRows = null; box.innerHTML = '';
    info.innerText = accountErrorMessage(e);
  }
};

function rankValue(r, metric) {
  const thisWeek = r.week === isoWeek();
  switch (metric) {
    case 'week_quizzes': return thisWeek ? r.week_quizzes : 0;
    case 'week_correct': return thisWeek ? r.week_correct : 0;
    case 'week_accuracy': return thisWeek && r.week_answers >= MIN_ANSWERS_FOR_ACCURACY ? r.week_correct / r.week_answers : null;
    case 'accuracy': return r.answers >= MIN_ANSWERS_FOR_ACCURACY ? r.correct / r.answers : null;
    default: return r[metric];
  }
}

window.renderRanking = function () {
  const box = $id('rankList'), info = $id('rankInfo');
  if (!rankRows || rankCourse !== window.currentCourse) return;
  const metric = $id('rankMetric').value, pct = /accuracy/.test(metric);
  const list = rankRows.map(r => ({ r, v: rankValue(r, metric) })).filter(x => x.v !== null && x.v > 0)
    .sort((a, b) => b.v - a.v || String(a.r.nickname).localeCompare(String(b.r.nickname)));
  const me = session && session.user_id;
  let pos = 0, lastV = null;
  const ranked = list.map((x, i) => { if (x.v !== lastV) { pos = i + 1; lastV = x.v; } return { ...x, pos }; });
  const fmt = v => pct ? Math.round(v * 100) + '%' : String(v);
  const medal = p => ({ 1: '🥇', 2: '🥈', 3: '🥉' })[p] || p + '.';
  const row = x => {
    const mine = x.r.user_id === me;
    return `<li class="rank-row${mine ? ' rank-me' : ''}">
      <span class="rank-pos">${medal(x.pos)}</span>
      <span class="rank-name">${escHtml(x.r.nickname)}${mine ? ` <span class="rank-you">${escHtml(t('(tu)'))}</span>` : ''}</span>
      <span class="rank-val">${escHtml(fmt(x.v))}</span></li>`;
  };
  const top = ranked.slice(0, 50), mine = ranked.find(x => x.r.user_id === me);
  box.innerHTML = top.map(row).join('') + (mine && !top.includes(mine) ? `<li class="rank-gap">…</li>${row(mine)}` : '');
  const notes = [];
  if (!ranked.length) notes.push(t('Nessuno in questa classifica per ora: completa un quiz per comparire!'));
  else notes.push(t(ranked.length === 1 ? '{n} studente in classifica.' : '{n} studenti in classifica.', { n: ranked.length }));
  if (pct) notes.push(t('Contano solo gli studenti con almeno {n} risposte.', { n: MIN_ANSWERS_FOR_ACCURACY }));
  if (!mine && ranked.length) notes.push(t('Tu non compari ancora in questa classifica.'));
  info.innerText = notes.join(' ');
};

// Apertura della schermata Classifiche: carica i dati
const prevOnSectionOpened = window.onSectionOpened;
window.onSectionOpened = function (secId) {
  if (prevOnSectionOpened) prevOnSectionOpened(secId);
  if (secId === 'sec-ranking') window.loadRanking();
};

// ─── Account nella schermata "Backup e sincronizzazione" ──────────────────────
window.refreshAccountPanel = function (err) {
  const who = $id('accountWho'), st = $id('accountSyncStatus');
  if (!who || !st) return;
  who.innerText = session ? t('Sei collegato come {name}.', { name: session.nickname }) : t('Non sei collegato.');
  if (err) st.innerText = '⚠️ ' + accountErrorMessage(err) + ' ' + t('I progressi restano salvati su questo dispositivo e vanno nell’account appena possibile.');
  else if (lastCloudAt) st.innerText = '☁️ ' + t('Progressi salvati nell’account alle {time}.', { time: new Date(lastCloudAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
  else st.innerText = '☁️ ' + t('I progressi vengono salvati nell’account automaticamente.');
};

window.deleteMyAccount = async function () {
  if (!session) return;
  if (!window.confirm(t('Eliminare definitivamente l’account «{name}»? Progressi salvati nell’account e posizione in classifica verranno cancellati e non si possono recuperare. I dati su questo dispositivo restano.', { name: session.nickname }))) return;
  try {
    await sbFetch('/rest/v1/rpc/delete_my_account', { method: 'POST', body: {} });
    window.showToast(t('Account eliminato.'), 'success');
    saveSession(null);
    origLogout();
  } catch (e) {
    window.showToast(accountErrorMessage(e), 'error');
  }
};

// ─── Uscita: salva nell'account e chiude la sessione su questo dispositivo ────
const origLogout = window.logoutUser;
window.logoutUser = async function () {
  if (session) {
    flushSave();
    try { await cloudPush(); } catch (e) { /* i dati restano sul dispositivo */ }
    try { await sbFetch('/auth/v1/logout', { method: 'POST' }); } catch (e) { /* basta dimenticare la sessione */ }
    saveSession(null);
  }
  lastPushedSig = ''; lastCloudAt = 0; rankRows = null;
  origLogout();
  window.setLoginMode('login');
};

// ─── Avvio: con una sessione salvata si entra direttamente (chiamata da initApp) ──
window.initAccount = function () {
  window.setLoginMode('login');
  if (session && session.nickname) enterAccount(false);
};
