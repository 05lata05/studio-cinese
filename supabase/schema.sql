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
