// Pannello dell'amministratore (in "Account e backup"): elenco degli iscritti, nuova password per chi l'ha dimenticata,
// eliminazione di un account. Compare solo a chi è in public.admins: il database controlla ogni richiesta
// (funzioni admin_* in supabase/schema.sql), quindi nascondere o mostrare il pannello non dà nessun permesso.
// Script classico caricato da index.html dopo account.js: condivide le variabili con gli altri file di js/.

let adminChecked = null, adminUsers = [];

async function checkAdmin() {
  if (!session) return false;
  if (adminChecked && adminChecked.user === session.user_id) return adminChecked.is;
  try {
    const is = await sbFetch('/rest/v1/rpc/is_admin', { method: 'POST', body: {} });
    adminChecked = { user: session.user_id, is: is === true };
  } catch (e) { return false; } // senza rete: il pannello comparirà alla prossima apertura
  return adminChecked.is;
}

// Password temporanea facile da dettare: due sillabe pinyin, due sillabe, quattro cifre (es. "hao-mei-ren-ke-4821")
const ADMIN_SYL = ['ba', 'bo', 'da', 'di', 'fa', 'fu', 'ge', 'gu', 'ha', 'hu', 'ji', 'ka', 'ku', 'la', 'li', 'lu', 'ma', 'mi', 'mo', 'na', 'ni', 'pa', 'po', 'qi', 'sa', 'su', 'ta', 'ti', 'wa', 'wu', 'xi', 'ya', 'yu', 'za', 'zu'];
function tempPassword() {
  const r = new Uint32Array(5); crypto.getRandomValues(r);
  const s = i => ADMIN_SYL[r[i] % ADMIN_SYL.length];
  return `${s(0)}${s(1)}-${s(2)}${s(3)}-${String(r[4] % 10000).padStart(4, '0')}`;
}

const adminDate = d => d ? new Date(d).toLocaleDateString(isEn() ? 'en-GB' : 'it-IT', { day: 'numeric', month: 'short', year: '2-digit' }) : '—';

window.refreshAdminPanel = async function (force = false) {
  const box = $id('adminPanel'); if (!box) return;
  if (!(await checkAdmin())) { hide(box); return; }
  show(box);
  const list = $id('adminUsers');
  if (!force && adminUsers.length) { renderAdminUsers(); return; }
  list.innerHTML = `<p class="admin-empty"><span class="loader"></span></p>`;
  try {
    adminUsers = await sbFetch('/rest/v1/rpc/admin_list_users', { method: 'POST', body: {} }) || [];
    renderAdminUsers();
  } catch (e) {
    list.innerHTML = `<p class="admin-empty">${escHtml(accountErrorMessage(e))}</p>`;
  }
};

function renderAdminUsers() {
  const q = ($id('adminSearch').value || '').trim().toLowerCase();
  const rows = adminUsers.filter(u => !q || u.nickname.toLowerCase().includes(q));
  $id('adminCount').innerText = t('{n} iscritti', { n: adminUsers.length });
  $id('adminUsers').innerHTML = rows.length ? rows.map(u => `
    <div class="admin-row">
      <div class="admin-who">
        <span class="admin-nick">${escHtml(u.nickname)}${u.is_admin ? ` <span class="admin-badge">${t('amministratore')}</span>` : ''}${session && u.nickname.toLowerCase() === String(session.nickname).toLowerCase() ? ` <span class="admin-you">${t('(tu)')}</span>` : ''}</span>
        <span class="admin-meta">${t('iscritto {d}', { d: adminDate(u.created_at) })} · ${t('ultimo accesso {d}', { d: adminDate(u.last_sign_in_at) })} · ${t('{q} quiz, {a} risposte', { q: u.quizzes, a: u.answers })}</span>
      </div>
      <div class="admin-btns">
        <button type="button" class="admin-btn" data-nick="${escHtml(u.nickname)}" onclick="window.adminResetPassword(this.dataset.nick)">🔑 ${t('Nuova password')}</button>
        ${u.is_admin ? '' : `<button type="button" class="admin-btn admin-btn-danger" data-nick="${escHtml(u.nickname)}" onclick="window.adminDeleteUser(this.dataset.nick)">🗑️ ${t('Elimina')}</button>`}
      </div>
    </div>`).join('') : `<p class="admin-empty">${t('Nessun iscritto trovato.')}</p>`;
}
window.renderAdminUsers = renderAdminUsers;

window.adminResetPassword = async function (nick) {
  const pw = tempPassword();
  if (!window.confirm(t('Dare a «{name}» una nuova password? Quella vecchia smetterà di funzionare e verrà disconnesso da tutti i dispositivi.', { name: nick }))) return;
  try {
    await sbFetch('/rest/v1/rpc/admin_reset_password', { method: 'POST', body: { p_nickname: nick, p_password: pw } });
    const out = $id('adminResult');
    out.innerHTML = `<p>${t('Nuova password di «{name}»:', { name: escHtml(nick) })}</p>
      <p class="admin-pw"><code id="adminPw">${escHtml(pw)}</code> <button type="button" class="admin-btn" onclick="window.adminCopyPw()">📋 ${t('Copia')}</button></p>
      <p class="admin-note">${t('Comunicala all’utente: accede con questa e poi può continuare a usarla. Non viene mostrata di nuovo.')}</p>`;
    show(out);
    out.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (e) { window.showToast(adminError(e), 'error'); }
};
window.adminCopyPw = function () {
  const pw = $id('adminPw') ? $id('adminPw').innerText : '';
  if (navigator.clipboard && pw) navigator.clipboard.writeText(pw).then(() => window.showToast(t('Password copiata.'), 'success'), () => {});
};

window.adminDeleteUser = async function (nick) {
  const typed = window.prompt(t('Eliminare definitivamente l’account «{name}» con progressi e classifica? Non si può annullare. Per confermare scrivi il nickname:', { name: nick }));
  if (typed === null) return;
  if (typed.trim().toLowerCase() !== nick.toLowerCase()) { window.showToast(t('Il nickname non corrisponde: account non eliminato.'), 'info'); return; }
  try {
    await sbFetch('/rest/v1/rpc/admin_delete_user', { method: 'POST', body: { p_nickname: nick } });
    window.showToast(t('Account «{name}» eliminato.', { name: nick }), 'success');
    adminUsers = adminUsers.filter(u => u.nickname !== nick); renderAdminUsers();
  } catch (e) { window.showToast(adminError(e), 'error'); }
};

function adminError(e) {
  const d = String((e && e.detail) || '');
  if (/not admin/.test(d) || (e && e.status === 403)) return t('Non sei amministratore.');
  if (/not found/.test(d)) return t('Utente non trovato.');
  return accountErrorMessage(e);
}

// Il pannello si controlla quando si apre "Account e backup"
const prevOnSectionOpenedAdmin = window.onSectionOpened;
window.onSectionOpened = function (secId) {
  if (prevOnSectionOpenedAdmin) prevOnSectionOpenedAdmin(secId);
  if (secId === 'sec-backup') window.refreshAdminPanel();
};
