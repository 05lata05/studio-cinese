// Promemoria giornaliero di Studio Cinese (Supabase Edge Function "send-reminders", senza verifica JWT).
// Chiamata ogni 15 minuti da pg_cron (vedi supabase/schema.sql). Per ogni dispositivo iscritto, all'ora scelta
// (fuso orario del dispositivo) invia al massimo UNA notifica al giorno, e solo se quel giorno l'obiettivo non è
// ancora raggiunto. Chiamarla più volte non manda notifiche in più: per questo può restare senza chiave.
// Le chiavi VAPID le genera la funzione stessa la prima volta e restano nella tabella privata push_config.
import * as webpush from "jsr:@negrel/webpush@0.5.0";
import { createClient } from "jsr:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const APP_URL = "https://05lata05.github.io/studio-cinese/";
const WINDOW_HOURS = 3; // se il servizio salta un giro, recupera entro 3 ore dall'ora scelta, poi rinuncia

async function vapidKeys(): Promise<CryptoKeyPair> {
  const read = async () => (await db.from("push_config").select("vapid").eq("id", 1).maybeSingle()).data;
  let row = await read();
  if (!row) {
    const keys = await webpush.generateVapidKeys({ extractable: true });
    await db.from("push_config").insert({ id: 1, vapid: await webpush.exportVapidKeys(keys), public_key: await webpush.exportApplicationServerKey(keys) });
    row = await read();
  }
  return await webpush.importVapidKeys(row!.vapid, { extractable: false });
}

function localNow(tz: string) {
  let parts: Record<string, string> = {};
  try {
    parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date()).map((p) => [p.type, p.value]));
  } catch (_e) { return localNow("Asia/Shanghai"); }
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  return { date, hour: parseInt(parts.hour, 10), dayNum: Math.floor(Date.UTC(+parts.year, +parts.month - 1, +parts.day) / 86400000) };
}

// Dal salvataggio nell'account: obiettivo, risposte di oggi (tutti i dispositivi), parole da ripassare oggi
// deno-lint-ignore no-explicit-any
function studyInfo(snap: any, date: string, dayNum: number) {
  const profile = (snap && snap.profile) || {};
  const goal = parseInt(profile.goal, 10) || 20;
  let today = 0;
  for (const dev of Object.values(profile.days || {})) today += Number((dev as Record<string, number>)[date] || 0);
  let due = 0;
  for (const c of Object.values((snap && snap.courses) || {})) {
    // deno-lint-ignore no-explicit-any
    for (const s of Object.values(((c as any) && (c as any).srs) || {})) if (s && typeof (s as any).d === "number" && (s as any).d <= dayNum) due++;
  }
  return { goal, today, due };
}

function message(lang: string, i: { goal: number; today: number; due: number }) {
  const en = lang === "en", left = Math.max(0, i.goal - i.today);
  const body = i.today === 0
    ? (i.due > 0
      ? (en ? `You haven't studied today yet: ${i.due} words are waiting for review.` : `Oggi non hai ancora studiato: ti aspettano ${i.due} parole da ripassare.`)
      : (en ? `You haven't studied today yet: ${i.goal} answers to reach your goal.` : `Oggi non hai ancora studiato: ${i.goal} risposte per l'obiettivo.`))
    : (en ? `Only ${left} answers left to reach today's goal!` : `Ti mancano solo ${left} risposte per l'obiettivo di oggi!`);
  return { title: "Studio Cinese 📚", body, url: APP_URL };
}

Deno.serve(async (req) => {
  const keys = await vapidKeys();
  if (new URL(req.url).searchParams.has("init")) return Response.json({ ok: true });
  const server = await webpush.ApplicationServer.new({ contactInformation: APP_URL, vapidKeys: keys });
  const { data: subs } = await db.from("push_subscriptions").select("*");
  const result = { checked: 0, sent: 0, skipped: 0, removed: 0 };
  for (const s of subs || []) {
    result.checked++;
    const now = localNow(s.tz);
    if (s.last_sent === now.date || now.hour < s.remind_at || now.hour >= s.remind_at + WINDOW_HOURS) continue;
    const { data: prog } = await db.from("progress").select("snapshot").eq("user_id", s.user_id).maybeSingle();
    const info = studyInfo(prog && prog.snapshot, now.date, now.dayNum);
    await db.from("push_subscriptions").update({ last_sent: now.date }).eq("endpoint", s.endpoint);
    if (info.today >= info.goal) { result.skipped++; continue; } // obiettivo già raggiunto: niente notifica
    try {
      await server.subscribe({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } })
        .pushTextMessage(JSON.stringify(message(s.lang, info)), { ttl: WINDOW_HOURS * 3600 } as webpush.PushMessageOptions);
      result.sent++;
    } catch (e) {
      if (e instanceof webpush.PushMessageError && e.isGone()) { // dispositivo disiscritto o app rimossa
        await db.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
        result.removed++;
      } else console.error("push", String(e));
    }
  }
  return Response.json(result);
});
