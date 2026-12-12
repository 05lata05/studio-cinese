// Statistiche nel tempo: risposte per settimana, percentuale di risposte giuste, calendario dei giorni di studio,
// parole studiate. Grafici SVG disegnati a mano (niente librerie), un'unica scala per grafico.
// Dati: storico dei quiz (Memory + Mega-Quiz, anche Pronuncia), risposte del giorno del profilo (tutti i dispositivi),
// ripasso intelligente (giorno in cui ogni parola è stata studiata la prima volta).
// Script classico caricato da index.html dopo stats.js: condivide le variabili con gli altri file di js/.

const TS_WEEKS = 12, TS_CAL_WEEKS = 16;
const tsMonday = d => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const tsDayLabel = d => d.toLocaleDateString(isEn() ? 'en-GB' : 'it-IT', { day: 'numeric', month: 'short' });
const tsDayNum = d => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);

function tsWeeks() {
  const start = tsMonday(new Date()); start.setDate(start.getDate() - 7 * (TS_WEEKS - 1));
  const weeks = Array.from({ length: TS_WEEKS }, (_, i) => {
    const from = new Date(start); from.setDate(start.getDate() + 7 * i);
    const to = new Date(from); to.setDate(from.getDate() + 7);
    return { from, to, answers: 0, correct: 0, quizzes: 0, words: 0 };
  });
  [...window.quizHistoryData, ...window.megaQuizHistoryData].forEach(h => {
    const ts = h.timestamp; if (!ts) return;
    const w = weeks.find(x => ts >= x.from.getTime() && ts < x.to.getTime()); if (!w) return;
    const tot = Math.max(0, parseInt(h.total) || 0);
    w.quizzes++; w.answers += tot; w.correct += Math.min(tot, Math.max(0, parseInt(h.correct) || 0));
  });
  // parole studiate (prima volta) fino alla fine di ogni settimana
  const firsts = Object.values(window.srsData || {}).map(s => s.f).filter(f => typeof f === 'number');
  weeks.forEach(w => { const end = tsDayNum(w.to); w.words = firsts.filter(f => f < end).length; });
  return weeks;
}

// ─── Grafici ─────────────────────────────────────────────────────────────────
const TS_W = 340, TS_H = 150, TS_PAD = { l: 30, r: 8, t: 12, b: 24 };
const tsNice = max => { if (max <= 5) return 5; const p = Math.pow(10, Math.floor(Math.log10(max))); return Math.ceil(max / p * 2) / 2 * p; };

function tsAxis(maxV, fmt = v => v) {
  const ih = TS_H - TS_PAD.t - TS_PAD.b, lines = [0, 0.5, 1];
  return lines.map(f => {
    const y = TS_PAD.t + ih * (1 - f);
    return `<line class="ts-grid" x1="${TS_PAD.l}" x2="${TS_W - TS_PAD.r}" y1="${y}" y2="${y}"/><text class="ts-tick" x="${TS_PAD.l - 5}" y="${y + 3.5}" text-anchor="end">${fmt(Math.round(maxV * f))}</text>`;
  }).join('');
}
const tsXLabels = (weeks, x) => weeks.map((w, i) => (i % 3 === 0 || i === weeks.length - 1)
  ? `<text class="ts-tick" x="${x(i)}" y="${TS_H - 6}" text-anchor="middle">${escHtml(tsDayLabel(w.from))}</text>` : '').join('');

function tsBarChart(weeks) {
  const max = tsNice(Math.max(...weeks.map(w => w.answers), 1));
  const iw = TS_W - TS_PAD.l - TS_PAD.r, ih = TS_H - TS_PAD.t - TS_PAD.b, slot = iw / weeks.length, bw = Math.min(18, slot - 4);
  const x = i => TS_PAD.l + slot * i + slot / 2;
  const bars = weeks.map((w, i) => {
    const h = w.answers ? Math.max(3, ih * w.answers / max) : 0, y = TS_PAD.t + ih - h, r = Math.min(4, h / 2);
    const tip = t('Settimana del {d}: {n} risposte, {q} quiz', { d: tsDayLabel(w.from), n: w.answers, q: w.quizzes });
    // barra con gli angoli arrotondati solo in alto, appoggiata alla base
    const path = h ? `M${x(i) - bw / 2},${y + h} V${y + r} Q${x(i) - bw / 2},${y} ${x(i) - bw / 2 + r},${y} H${x(i) + bw / 2 - r} Q${x(i) + bw / 2},${y} ${x(i) + bw / 2},${y + r} V${y + h} Z` : '';
    return `<g class="ts-hit" data-tip="${escHtml(tip)}" tabindex="0" role="img" aria-label="${escHtml(tip)}">
      <rect x="${x(i) - slot / 2}" y="${TS_PAD.t}" width="${slot}" height="${ih}" fill="transparent"/>${path ? `<path class="ts-bar${i === weeks.length - 1 ? ' ts-bar-now' : ''}" d="${path}"/>` : ''}</g>`;
  }).join('');
  return `<svg viewBox="0 0 ${TS_W} ${TS_H}" class="ts-svg" aria-hidden="false">${tsAxis(max)}${bars}<line class="ts-base" x1="${TS_PAD.l}" x2="${TS_W - TS_PAD.r}" y1="${TS_PAD.t + ih}" y2="${TS_PAD.t + ih}"/>${tsXLabels(weeks, x)}</svg>`;
}

function tsLineChart(weeks, valueOf, max, fmt, tipOf) {
  const iw = TS_W - TS_PAD.l - TS_PAD.r, ih = TS_H - TS_PAD.t - TS_PAD.b, slot = iw / weeks.length;
  const x = i => TS_PAD.l + slot * i + slot / 2, y = v => TS_PAD.t + ih * (1 - v / max);
  const pts = weeks.map((w, i) => ({ i, v: valueOf(w) }));
  // linea spezzata dove manca il dato (settimane senza risposte)
  let d = '', prev = false;
  pts.forEach(p => { if (p.v == null) { prev = false; return; } d += `${prev ? 'L' : 'M'}${x(p.i)},${y(p.v)} `; prev = true; });
  const dots = pts.filter(p => p.v != null).map(p => `<circle class="ts-dot" cx="${x(p.i)}" cy="${y(p.v)}" r="4"/>`).join('');
  const hits = pts.map(p => { const tip = tipOf(weeks[p.i]); return `<g class="ts-hit" data-tip="${escHtml(tip)}" tabindex="0" role="img" aria-label="${escHtml(tip)}"><rect x="${x(p.i) - slot / 2}" y="${TS_PAD.t}" width="${slot}" height="${ih}" fill="transparent"/></g>`; }).join('');
  const last = [...pts].reverse().find(p => p.v != null);
  const lastLabel = last ? `<text class="ts-val" x="${Math.min(x(last.i), TS_W - TS_PAD.r - 2)}" y="${y(last.v) - 9}" text-anchor="${x(last.i) > TS_W - 40 ? 'end' : 'middle'}">${fmt(last.v)}</text>` : '';
  return `<svg viewBox="0 0 ${TS_W} ${TS_H}" class="ts-svg">${tsAxis(max, fmt)}<line class="ts-base" x1="${TS_PAD.l}" x2="${TS_W - TS_PAD.r}" y1="${TS_PAD.t + ih}" y2="${TS_PAD.t + ih}"/><path class="ts-line" d="${d}"/>${dots}${lastLabel}${hits}${tsXLabels(weeks, x)}</svg>`;
}

// Calendario: una colonna per settimana, una riga per giorno (lun → dom); colore = risposte del giorno
function tsCalendar() {
  const goal = window.profileData.goal || 20, today = new Date();
  const start = tsMonday(today); start.setDate(start.getDate() - 7 * (TS_CAL_WEEKS - 1));
  const cell = 15, gap = 3, top = 14, left = 18, W = left + TS_CAL_WEEKS * (cell + gap), H = top + 7 * (cell + gap);
  const level = n => n <= 0 ? 0 : n < goal / 2 ? 1 : n < goal ? 2 : n < goal * 2 ? 3 : 4;
  let cells = '', months = '', lastMonth = -1, studied = 0, reached = 0;
  for (let w = 0; w < TS_CAL_WEEKS; w++) {
    for (let d = 0; d < 7; d++) {
      const day = new Date(start); day.setDate(start.getDate() + w * 7 + d);
      if (day > today) continue;
      const n = dayCount(dayKey(day)), lv = level(n);
      if (n > 0) studied++; if (n >= goal) reached++;
      const tip = n ? t('{d}: {n} risposte', { d: tsDayLabel(day), n }) + (n >= goal ? ' · ' + t('obiettivo raggiunto') : '') : t('{d}: nessuna risposta', { d: tsDayLabel(day) });
      cells += `<g class="ts-hit" data-tip="${escHtml(tip)}" tabindex="0" role="img" aria-label="${escHtml(tip)}"><rect class="ts-cal ts-l${lv}${dayKey(day) === dayKey(today) ? ' ts-today' : ''}" x="${left + w * (cell + gap)}" y="${top + d * (cell + gap)}" width="${cell}" height="${cell}" rx="3"/></g>`;
      if (d === 0 && day.getMonth() !== lastMonth) {
        lastMonth = day.getMonth();
        months += `<text class="ts-tick" x="${left + w * (cell + gap)}" y="9">${escHtml(day.toLocaleDateString(isEn() ? 'en-GB' : 'it-IT', { month: 'short' }))}</text>`;
      }
    }
  }
  const dayNames = (isEn() ? ['M', '', 'W', '', 'F', '', 'S'] : ['L', '', 'M', '', 'V', '', 'D'])
    .map((l, d) => l ? `<text class="ts-tick" x="${left - 6}" y="${top + d * (cell + gap) + 11}" text-anchor="end">${l}</text>` : '').join('');
  const legend = [0, 1, 2, 3, 4].map(l => `<span class="ts-sw ts-l${l}"></span>`).join('');
  return {
    svg: `<svg viewBox="0 0 ${W} ${H}" class="ts-svg ts-cal-svg">${months}${dayNames}${cells}</svg>`,
    legend: `<div class="ts-cal-legend"><span>${t('meno')}</span>${legend}<span>${t('più')}</span><span class="ts-cal-goal">${t('i due blu più scuri = obiettivo di {g} risposte raggiunto', { g: goal })}</span></div>`,
    studied, reached
  };
}

function tsTable(head, rows) {
  return `<details class="ts-table"><summary>${t('Mostra i dati')}</summary><table><thead><tr>${head.map(h => `<th>${escHtml(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${escHtml(String(c))}</td>`).join('')}</tr>`).join('')}</tbody></table></details>`;
}

window.renderTimeStats = function () {
  const box = $id('timeStats'); if (!box || !window.currentUser) return;
  const weeks = tsWeeks(), cal = tsCalendar();
  const thisW = weeks[weeks.length - 1], prevW = weeks[weeks.length - 2];
  const diff = thisW.answers - prevW.answers;
  const trend = !prevW.answers && !thisW.answers ? '' : diff > 0 ? t('▲ {n} rispetto alla settimana scorsa', { n: diff }) : diff < 0 ? t('▼ {n} rispetto alla settimana scorsa', { n: -diff }) : t('come la settimana scorsa');
  const acc = w => w.answers ? Math.round(w.correct / w.answers * 100) : null;
  const hasAcc = weeks.some(w => w.answers);
  const weekRows = weeks.map(w => [tsDayLabel(w.from), w.quizzes, w.answers, acc(w) == null ? '—' : acc(w) + '%', w.words]);
  box.innerHTML = `
    <div class="ts-head">
      <h3>${t('📅 Andamento nel tempo')}</h3>
      <p>${t('Ultime {n} settimane del corso attivo. Tocca una barra, un punto o un giorno per i dettagli.', { n: TS_WEEKS })}</p>
    </div>
    <div class="ts-grid-cards">
      <div class="ts-card">
        <div class="ts-card-top"><h4>${t('Risposte per settimana')}</h4><p class="ts-hero">${thisW.answers}<span> ${t('questa settimana')}</span></p><p class="ts-trend">${escHtml(trend)}</p></div>
        <div class="ts-chart">${tsBarChart(weeks)}<div class="ts-tip" role="status"></div></div>
      </div>
      <div class="ts-card">
        <div class="ts-card-top"><h4>${t('Risposte giuste (%)')}</h4><p class="ts-hero">${acc(thisW) == null ? '—' : acc(thisW) + '%'}<span> ${t('questa settimana')}</span></p></div>
        <div class="ts-chart">${hasAcc ? tsLineChart(weeks, acc, 100, v => v + '%', w => w.answers ? t('Settimana del {d}: {p}% giuste ({c} su {n})', { d: tsDayLabel(w.from), p: acc(w), c: w.correct, n: w.answers }) : t('Settimana del {d}: nessuna risposta', { d: tsDayLabel(w.from) })) : `<p class="ts-empty">${t('Ancora nessun quiz: completa un quiz per vedere l’andamento.')}</p>`}<div class="ts-tip" role="status"></div></div>
      </div>
      <div class="ts-card ts-card-wide">
        <div class="ts-card-top"><h4>${t('Giorni di studio')}</h4><p class="ts-hero">${cal.studied}<span> ${t('giorni con risposte nelle ultime {n} settimane', { n: TS_CAL_WEEKS })}</span></p><p class="ts-trend">${t('🎯 obiettivo raggiunto {n} volte · 🔥 serie attuale {s}', { n: cal.reached, s: streakDays() })}</p></div>
        <div class="ts-chart ts-cal-wrap">${cal.svg}<div class="ts-tip" role="status"></div></div>
        ${cal.legend}
      </div>
      <div class="ts-card">
        <div class="ts-card-top"><h4>${t('Parole studiate')}</h4><p class="ts-hero">${thisW.words}<span> ${t('in totale')}</span></p><p class="ts-trend">${thisW.words - weeks[0].words > 0 ? t('+{n} nelle ultime {w} settimane', { n: thisW.words - weeks[0].words, w: TS_WEEKS }) : ''}</p></div>
        <div class="ts-chart">${thisW.words ? tsLineChart(weeks, w => w.words, tsNice(Math.max(...weeks.map(w => w.words), 1)), v => v, w => t('Fine settimana del {d}: {n} parole studiate', { d: tsDayLabel(w.from), n: w.words })) : `<p class="ts-empty">${t('Le parole contano da quando le ripassi con Memory, Mega-Quiz o «Ripasso di oggi».')}</p>`}<div class="ts-tip" role="status"></div></div>
      </div>
    </div>
    ${tsTable([t('Settimana del'), t('Quiz'), t('Risposte'), t('Giuste'), t('Parole studiate')], weekRows)}`;
};

// Dettaglio al passaggio del mouse, al tocco o con la tastiera
document.addEventListener('pointerover', tsShowTip);
document.addEventListener('focusin', tsShowTip);
document.addEventListener('click', tsShowTip);
function tsShowTip(e) {
  const g = e.target && e.target.closest ? e.target.closest('.ts-hit') : null;
  if (!g) return;
  const chart = g.closest('.ts-chart'); if (!chart) return;
  const tip = chart.querySelector('.ts-tip'); if (!tip) return;
  tip.textContent = g.dataset.tip;
  tip.classList.add('ts-tip-on');
  chart.querySelectorAll('.ts-hit.ts-hit-on').forEach(x => x.classList.remove('ts-hit-on'));
  g.classList.add('ts-hit-on');
}
document.addEventListener('pointerout', e => {
  const g = e.target && e.target.closest ? e.target.closest('.ts-hit') : null;
  if (!g || e.pointerType === 'touch') return;
  if (g.contains(e.relatedTarget)) return;
  const chart = g.closest('.ts-chart'); if (!chart) return;
  chart.querySelector('.ts-tip').classList.remove('ts-tip-on'); g.classList.remove('ts-hit-on');
});

// Si aggiorna insieme alle altre statistiche
const prevRenderStatsTime = window.renderStats;
window.renderStats = function () {
  const r = prevRenderStatsTime.apply(this, arguments);
  try { window.renderTimeStats(); } catch (e) { console.error('Statistiche nel tempo', e); }
  return r;
};
