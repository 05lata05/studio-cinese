// Promemoria giornaliero: notifica all'ora scelta se quel giorno non hai ancora raggiunto l'obiettivo.
// Le notifiche le invia la funzione Supabase send-reminders (vedi supabase/functions); qui il dispositivo si iscrive
// (Web Push) e sceglie l'ora. Su iPhone funziona solo con l'app installata nella schermata Home (iOS 16.4 o successivo).
// Script classico caricato da index.html dopo account.js: condivide le variabili con gli altri file di js/.

const REMINDER_HOUR_KEY = 'studioCinese_reminderHour';
const pushSupported = () => 'serviceWorker' in navigator && !!window.PushManager && !!window.Notification;
const isIosDevice = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;

function b64urlToBytes(s) {
  const pad = '='.repeat((4 - s.length % 4) % 4), raw = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}

async function currentPushSub() {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return reg ? reg.pushManager.getSubscription() : null;
}

async function saveReminder(sub, hour) {
  const j = sub.toJSON();
  await sbFetch('/rest/v1/rpc/push_subscribe', { method: 'POST', body: {
    p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_remind_at: hour,
    p_tz: (Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai'), p_lang: window.currentLang === 'en' ? 'en' : 'it' } });
}

window.refreshReminderPanel = async function () {
  const box = $id('reminderPanel'); if (!box) return;
  const st = $id('reminderStatus'), toggle = $id('reminderToggle'), hourSel = $id('reminderHour');
  hourSel.value = lsGet(REMINDER_HOUR_KEY) || '19';
  const set = (msg, on, enabled = true) => { st.innerText = msg; toggle.checked = !!on; toggle.disabled = !enabled; hourSel.disabled = !enabled; };
  if (!pushSupported()) {
    if (isIosDevice() && !isStandalone()) return set(t('Su iPhone i promemoria funzionano solo con l’app installata: in Safari tocca Condividi → «Aggiungi alla schermata Home», poi apri l’app da lì.'), false, false);
    return set(t('Questo browser non supporta le notifiche.'), false, false);
  }
  if (Notification.permission === 'denied') return set(t('Le notifiche sono bloccate per questa app: attivale nelle impostazioni del telefono o del browser.'), false, false);
  const sub = await currentPushSub().catch(() => null);
  set(sub ? t('Attivo: ti avviso alle {h}:00 se quel giorno non hai ancora raggiunto l’obiettivo.', { h: hourSel.value }) : t('Spento.'), !!sub);
};

window.toggleReminder = async function (on) {
  const toggle = $id('reminderToggle'), st = $id('reminderStatus');
  if (!session) { toggle.checked = false; return; }
  toggle.disabled = true;
  try {
    if (on) {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') throw new Error('PERM');
      const key = await sbFetch('/rest/v1/rpc/push_public_key', { method: 'POST', body: {} });
      if (!key) throw new Error('NOKEY');
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64urlToBytes(key) });
      const hour = parseInt($id('reminderHour').value) || 19;
      lsSet(REMINDER_HOUR_KEY, String(hour));
      await saveReminder(sub, hour);
      window.showToast(t('🔔 Promemoria attivo alle {h}:00.', { h: hour }), 'success');
    } else {
      const sub = await currentPushSub();
      if (sub) {
        try { await sbFetch('/rest/v1/rpc/push_unsubscribe', { method: 'POST', body: { p_endpoint: sub.endpoint } }); } catch (e) { /* il servizio la toglierà da solo */ }
        await sub.unsubscribe();
      }
      window.showToast(t('Promemoria spento.'), 'info');
    }
  } catch (e) {
    st.innerText = e.message === 'PERM' ? t('Senza il permesso per le notifiche il promemoria non può funzionare.')
      : e.message === 'NOKEY' ? t('Il servizio dei promemoria non è ancora pronto: riprova più tardi.')
      : accountErrorMessage(e);
    toggle.disabled = false; toggle.checked = !on;
    return;
  }
  window.refreshReminderPanel();
};

window.setReminderHour = async function (h) {
  lsSet(REMINDER_HOUR_KEY, String(h));
  const sub = await currentPushSub().catch(() => null);
  if (!sub || !session) return;
  try { await saveReminder(sub, parseInt(h) || 19); window.showToast(t('🔔 Promemoria alle {h}:00.', { h }), 'success'); }
  catch (e) { window.showToast(accountErrorMessage(e), 'error'); }
  window.refreshReminderPanel();
};

// Uscendo dall'account, il dispositivo smette di ricevere i promemoria di quell'account
const prevLogoutReminders = window.logoutUser;
window.logoutUser = async function () {
  try {
    const sub = await currentPushSub();
    if (sub && session) { await sbFetch('/rest/v1/rpc/push_unsubscribe', { method: 'POST', body: { p_endpoint: sub.endpoint } }).catch(() => {}); await sub.unsubscribe(); }
  } catch (e) { /* senza rete: il servizio la toglierà quando il dispositivo non risponde più */ }
  return prevLogoutReminders.apply(this, arguments);
};

const prevOnSectionOpenedReminders = window.onSectionOpened;
window.onSectionOpened = function (secId) {
  if (prevOnSectionOpenedReminders) prevOnSectionOpenedReminders(secId);
  if (secId === 'sec-backup') window.refreshReminderPanel();
};
