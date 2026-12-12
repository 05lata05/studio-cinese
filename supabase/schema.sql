-- Studio Cinese — database Supabase per account, progressi e classifiche.
-- Da eseguire UNA VOLTA in Supabase › SQL Editor › New query › incolla tutto › Run.
-- Si può rieseguire senza danni (crea solo ciò che manca e aggiorna regole e funzioni).
--
-- Account: nickname + password. Per Supabase il nickname diventa un indirizzo fittizio
-- "<nickname in minuscolo>@users.studio-cinese.app" (nessuna email viene inviata: va disattivata
-- la conferma email, vedi README). Il nickname mostrato è salvato in "profiles".
--
-- Sicurezza (Row Level Security): ognuno legge e modifica solo i propri progressi; nelle classifiche
-- compaiono tutti gli utenti, ma si vedono solo nickname e numeri (mai i progressi dettagliati).

create extension if not exists citext;

-- ─── Profili: nickname (visibile nelle classifiche) ────────────────────────────
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nickname citext not null unique
    check (char_length(nickname) between 3 and 20 and nickname ~ '^[A-Za-z0-9_.-]+$'),
  created_at timestamptz not null default now()
);

-- ─── Progressi: lo stesso "pacchetto" della sincronizzazione (profilo + due corsi) ──
create table if not exists public.progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  snapshot jsonb not null,
  updated_at timestamptz not null default now(),
  check (pg_column_size(snapshot) < 4000000)   -- massimo ~4 MB per utente
);

-- ─── Numeri per le classifiche, uno per utente e corso (calcolati dall'app) ───
create table if not exists public.leaderboard_stats (
  user_id uuid not null references auth.users (id) on delete cascade,
  course text not null check (course in ('polimi', 'tongji')),
  quizzes int not null default 0,        -- quiz completati (Memory + Mega-Quiz)
  answers int not null default 0,        -- risposte date nei quiz completati
  correct int not null default 0,        -- di cui giuste
  words_known int not null default 0,    -- parole imparate
  streak int not null default 0,         -- giorni di fila
  lesson int,                            -- lezione raggiunta (solo Tongji)
  week text not null default '',         -- settimana ISO dei valori "week_", es. 2026-W50
  week_quizzes int not null default 0,
  week_answers int not null default 0,
  week_correct int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, course),
  -- limiti di buon senso: valori impossibili vengono rifiutati
  check (quizzes between 0 and 100000 and answers between 0 and 10000000 and correct between 0 and answers),
  check (words_known between 0 and 100000 and streak between 0 and 100000 and (lesson is null or lesson between 0 and 1000)),
  check (week_quizzes between 0 and quizzes and week_answers between 0 and answers and week_correct between 0 and week_answers)
);

-- ─── Classifica: nickname + numeri di tutti gli utenti ────────────────────────
create or replace view public.leaderboard with (security_invoker = true) as
  select s.*, p.nickname
  from public.leaderboard_stats s
  join public.profiles p on p.id = s.user_id;

-- ─── Regole di accesso (RLS) ──────────────────────────────────────────────────
alter table public.profiles enable row level security;
alter table public.progress enable row level security;
alter table public.leaderboard_stats enable row level security;

drop policy if exists "profili: propri o in classifica" on public.profiles;
drop policy if exists "profili: nickname visibili agli utenti" on public.profiles;
create policy "profili: nickname visibili agli utenti" on public.profiles
  for select to authenticated using (true);
-- Il nickname è anche il nome di accesso: dopo la registrazione non si può cambiare
drop policy if exists "profili: modifica il proprio" on public.profiles;

drop policy if exists "progressi: solo i propri" on public.progress;
create policy "progressi: solo i propri" on public.progress
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "classifica: propri o di chi compare" on public.leaderboard_stats;
drop policy if exists "classifica: visibile agli utenti" on public.leaderboard_stats;
create policy "classifica: visibile agli utenti" on public.leaderboard_stats
  for select to authenticated using (true);
drop policy if exists "classifica: scrive i propri" on public.leaderboard_stats;
create policy "classifica: scrive i propri" on public.leaderboard_stats
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "classifica: aggiorna i propri" on public.leaderboard_stats;
create policy "classifica: aggiorna i propri" on public.leaderboard_stats
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Chi non ha fatto l'accesso non vede niente
revoke all on public.profiles, public.progress, public.leaderboard_stats, public.leaderboard from anon;
-- Permessi di base per chi ha fatto l'accesso (i progetti Supabase recenti non li danno più in automatico);
-- le regole RLS qui sopra decidono poi QUALI righe può leggere o scrivere
grant usage on schema public to authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update on public.progress to authenticated;
grant select, insert, update on public.leaderboard_stats to authenticated;
grant select on public.leaderboard to authenticated;

-- ─── Profilo creato insieme all'account (nickname dai dati della registrazione) ──
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, nickname)
  values (new.id, new.raw_user_meta_data ->> 'nickname');
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users for each row execute function public.handle_new_user();

-- ─── Cancellazione del proprio account (con progressi e classifiche) ──────────
create or replace function public.delete_my_account()
returns void language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid();
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ─── Amministrazione (aggiunto il 2026-12-12) ─────────────────────────────────
-- Chi è in public.admins vede l'elenco degli iscritti, reimposta le password e può eliminare un account.
-- Nessuna chiave segreta nell'app: ogni funzione controlla che chi la chiama sia un amministratore.
-- Per nominare un amministratore (dal SQL Editor):
--   insert into public.admins (user_id) select id from public.profiles where nickname = 'NICKNAME';
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;   -- nessuna regola: dall'app non si legge né si scrive
revoke all on public.admins from anon, authenticated;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid())
$$;

create or replace function public.admin_list_users()
returns table (nickname text, created_at timestamptz, last_sign_in_at timestamptz, last_sync timestamptz,
               quizzes bigint, answers bigint, is_admin boolean)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.is_admin() then raise exception 'not admin' using errcode = '42501'; end if;
  return query
    select p.nickname::text, u.created_at, u.last_sign_in_at, pr.updated_at,
           coalesce((select sum(s.quizzes) from public.leaderboard_stats s where s.user_id = p.id), 0)::bigint,
           coalesce((select sum(s.answers) from public.leaderboard_stats s where s.user_id = p.id), 0)::bigint,
           exists (select 1 from public.admins a where a.user_id = p.id)
    from public.profiles p
    join auth.users u on u.id = p.id
    left join public.progress pr on pr.user_id = p.id
    order by u.last_sign_in_at desc nulls last;
end $$;

-- Nuova password per un utente (che l'ha dimenticata): chiude anche le sue sessioni su tutti i dispositivi
create or replace function public.admin_reset_password(p_nickname text, p_password text) returns void
language plpgsql security definer set search_path = public, auth, extensions as $$
declare uid uuid;
begin
  if not public.is_admin() then raise exception 'not admin' using errcode = '42501'; end if;
  if length(coalesce(p_password, '')) < 8 then raise exception 'password too short' using errcode = '22023'; end if;
  select id into uid from public.profiles where nickname = p_nickname::citext;
  if uid is null then raise exception 'user not found' using errcode = 'P0002'; end if;
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now() where id = uid;
  delete from auth.sessions where user_id = uid;
end $$;

create or replace function public.admin_delete_user(p_nickname text) returns void
language plpgsql security definer set search_path = public, auth as $$
declare uid uuid;
begin
  if not public.is_admin() then raise exception 'not admin' using errcode = '42501'; end if;
  select id into uid from public.profiles where nickname = p_nickname::citext;
  if uid is null then raise exception 'user not found' using errcode = 'P0002'; end if;
  if uid = auth.uid() then raise exception 'cannot delete yourself' using errcode = '22023'; end if;
  delete from auth.users where id = uid;   -- profilo, progressi e classifica si cancellano a cascata
end $$;

revoke all on function public.is_admin(), public.admin_list_users(), public.admin_reset_password(text, text), public.admin_delete_user(text) from public, anon;
grant execute on function public.is_admin(), public.admin_list_users(), public.admin_reset_password(text, text), public.admin_delete_user(text) to authenticated;

-- ─── Promemoria giornaliero (aggiunto il 2026-12-12) ──────────────────────────
-- Un dispositivo che attiva il promemoria salva qui la sua iscrizione alle notifiche (Web Push).
-- Dall'app si passa solo dalle funzioni push_subscribe / push_unsubscribe; la tabella non è leggibile.
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  remind_at smallint not null default 19 check (remind_at between 0 and 23),
  tz text not null default 'Asia/Shanghai' check (length(tz) <= 64),
  lang text not null default 'it' check (lang in ('it', 'en')),
  last_sent date,
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;

-- Chiavi VAPID (generate dalla funzione send-reminders la prima volta): solo la chiave pubblica esce, con push_public_key()
create table if not exists public.push_config (
  id int primary key default 1 check (id = 1),
  vapid jsonb not null,
  public_key text not null
);
alter table public.push_config enable row level security;
revoke all on public.push_config from anon, authenticated;

create or replace function public.push_public_key() returns text
language sql stable security definer set search_path = public as $$
  select public_key from public.push_config where id = 1
$$;

create or replace function public.push_subscribe(p_endpoint text, p_p256dh text, p_auth text, p_remind_at int, p_tz text, p_lang text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_endpoint !~ '^https://' or length(p_endpoint) > 1000 then raise exception 'bad endpoint' using errcode = '22023'; end if;
  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth, remind_at, tz, lang)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth, p_remind_at, left(coalesce(p_tz, 'Asia/Shanghai'), 64), case when p_lang = 'en' then 'en' else 'it' end)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
    remind_at = excluded.remind_at, tz = excluded.tz, lang = excluded.lang,
    last_sent = case when public.push_subscriptions.remind_at <> excluded.remind_at then null else public.push_subscriptions.last_sent end;
end $$;

create or replace function public.push_unsubscribe(p_endpoint text) returns void
language sql security definer set search_path = public as $$
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id = auth.uid()
$$;

revoke all on function public.push_public_key(), public.push_subscribe(text, text, text, int, text, text), public.push_unsubscribe(text) from public, anon;
grant execute on function public.push_public_key(), public.push_subscribe(text, text, text, int, text, text), public.push_unsubscribe(text) to authenticated;

-- La funzione send-reminders usa il ruolo interno service_role: in questo progetto anche lui ha bisogno dei permessi espliciti
grant select, insert, update, delete on public.push_config, public.push_subscriptions to service_role;
grant select on public.progress to service_role;

-- Ogni 15 minuti pg_cron chiama la funzione send-reminders (che non richiede chiavi: manda al massimo una notifica al giorno per dispositivo)
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;
select cron.schedule('studio-cinese-promemoria', '*/15 * * * *',
  $$ select net.http_post(url := 'https://qlluokwjzurydzdzwwcb.supabase.co/functions/v1/send-reminders', headers := '{"Content-Type": "application/json"}'::jsonb, body := '{}'::jsonb) $$);
