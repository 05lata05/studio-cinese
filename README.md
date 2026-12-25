# Studio Cinese — PWA

App per lo studio del cinese mandarino di Luigi Latagliata, installabile come vera app su smartphone (PWA).

## 👉 [Apri l'app: 05lata05.github.io/studio-cinese](https://05lata05.github.io/studio-cinese/)

È gratuita, in italiano o in inglese, e si installa come una vera app (icona sulla schermata Home, finestra propria, funziona anche offline). Basta aprire il link e seguire le istruzioni del proprio dispositivo:

| Dispositivo | Browser | Come installarla |
|---|---|---|
| 📱 **iPhone / iPad** | Safari | Condividi (□↑; nelle versioni recenti è nel menu "…") → **"Aggiungi alla schermata Home"** (o "Aggiungi a Home") → Aggiungi |
| 📱 **Android** | Chrome | Banner "Installa app", oppure Menu (⋮) → **"Installa app"** / "Aggiungi a schermata Home" |
| 💻 **Windows / Linux / Mac** | Chrome | Icona di installazione (monitor con freccia ⤓) a destra nella barra degli indirizzi, oppure Menu (⋮) → "Trasmetti, salva e condividi" → **"Installa pagina come app…"** |
| 💻 **Windows / Mac** | Edge | Icona "App disponibile" nella barra degli indirizzi, oppure Menu (…) → App → **"Installa questo sito come app"** |
| 💻 **Mac** (macOS 14+) | Safari | Menu File → **"Aggiungi al Dock"** |
| 🦊 qualsiasi | Firefox | Non installa le app web: usala come sito, con un segnalibro |

Poi crea un account (nickname e password): i progressi restano nell'account e si ritrovano su ogni dispositivo. **L'app si aggiorna da sola** ogni volta che la apri. Dettagli in [Come installarla](#come-installarla).

**English:** Mandarin Chinese study app, fully available in English. **[Open the app](https://05lata05.github.io/studio-cinese/)** and install it: iPhone/iPad → Safari → Share (□↑) → "Add to Home Screen"; Android → Chrome → menu (⋮) → "Install app"; computer → Chrome or Edge → install icon in the address bar; Mac → Safari → File → "Add to Dock". See [Installation (English)](#installation-english).

## Novità
- **Dicembre 2026**: account e classifiche · assistente AI che conosce i tuoi progressi · audio registrato (suona anche con il silenzioso) · pronuncia con controllo dei toni (beta) · statistiche nel tempo · promemoria giornaliero · tutorial del corso Tongji e spiegazione delle novità · aggiornamenti automatici con versione visibile in Account e backup · **ascolto (beta)**: riconosci toni, parole e frasi solo ascoltando · **audio offline** facoltativo (tutto l'audio sul dispositivo, ~25 MB) · **esame orale** del corso Tongji: le 8 parti con i punti, allenamento parte per parte e simulazione · **parole dell'esame**: flashcard e quiz solo con la lista dei vocaboli da sapere (Daily Talk, lezioni 1-3, esercizi misti, presentazione).

---

## Struttura
- `index.html` — la struttura della pagina (schermate, pulsanti, moduli); la copia `../studio_cinese_v4_1.html` è uguale ma senza i tag PWA
- `js/` — il codice dell'app, diviso per area. Sono script normali caricati da `index.html` **in quest'ordine** e condividono le stesse variabili, quindi una funzione di un file è visibile negli altri. Il codice eseguito subito al caricamento può però usare solo ciò che sta nei file precedenti:
  - `state.js` stato iniziale · `data-politecnico.js` dati del corso Politecnico (vocaboli, esercizi, letture), **generato** da `polimi_src/build.py`
  - `core.js` utilità, lingua, corsi, accesso, salvataggi, ripasso dilazionato, progressi, audio, avvisi, tema
  - `quiz-pool.js` stato delle parole e banca delle domande · `vocabulary.js` filtri, aggiornamento interfaccia, tabella, vocaboli personali
  - `flashcards.js` · `megaquiz.js` · `ai.js` · `writing.js` (tratti) · `stats.js` · `lessons.js` (lezioni Tongji) · `dictation.js` · `sync.js` · `account.js` (account, salvataggio nell'account, classifiche) · `assistant.js` (assistente AI) · `speak.js` (pronuncia) · `listen.js` (ascolto) · `audio-offline.js` (audio scaricabile) · `exam.js` (esame orale) · `stats-time.js` (statistiche nel tempo) · `admin.js` (pannello amministratore) · `reminders.js` (promemoria giornaliero) · `tour.js` (tutorial Tongji e novità) · `update.js` (aggiornamenti dell'app)
  - `navigation.js` home a riquadri e schermate · `init.js` avvio
- `css/app-custom.css` — stili propri dell'app (tema scuro, home, flashcard…); quelli di Tailwind sono in `app.css`
- `tongji_data.js` — contenuti del corso Tongji (初级汉语口语 1), **generato**: non modificarlo a mano
- `tongji_en.js` — traduzione inglese dei contenuti Tongji, **generato** da `build.py` a partire da `tongji_src/en_*.tsv`
- `i18n_en.js` — testi dell'interfaccia in inglese (italiano → inglese), usati quando la lingua è English
- `tongji_src/` — sorgenti dei contenuti Tongji: `lessons_a.py` (lezioni 1-7), `lessons_b.py` (8-13), `lessons_c.py` (14-19), `lessons_d.py` (20-25), `extra_quiz.py` (esercizi aggiuntivi per lezione), `common.py` (personaggi, categorie, classificatori) e `build.py` (controlla e genera `tongji_data.js`)
- `app.css` — stili Tailwind già compilati, **generato**: si rigenera con `python tools/build_css.py` (poi apri l'indirizzo che stampa) quando in `index.html` si usano classi nuove
- `supabase/schema.sql` — tabelle, regole di accesso e funzioni del database Supabase (account, classifiche, amministrazione, promemoria; già eseguito: serve per rifare il database da zero)
- `supabase/functions/send-reminders/index.ts` — funzione Supabase che invia i promemoria giornalieri
- `polimi_src/` — sorgenti dei contenuti Politecnico: `vocab.py` (vocaboli, una riga per parola), `exercises.py` (completamenti, frasi da riordinare, domande, dialoghi, letture) e `build.py` (controlla e genera `js/data-politecnico.js`)
- `audio/` — audio registrato: `zh/*.mp3` (un file per testo, nome = hash del testo), `index.js` (elenco dei file, **generato**), `inventory.json` (testi da registrare con il pinyin del libro, **generato**)
- `tools/` — `release.py`, che prepara ogni rilascio (vedi sotto); `smoke_test.py`, il test automatico "da telefono"; `build_css.py` e `gen_css.html`, che generano `app.css`; `check_i18n.py`, che controlla che ogni testo dell'interfaccia abbia la traduzione inglese
- `manifest.json` — nome, icone, colori dell'app installata
- `sw.js` — service worker (funzionamento offline + aggiornamenti in background)
- `icons/` — icone dell'app in varie dimensioni

## I due corsi
All'accesso si sceglie il corso (si può cambiare dal pulsante in alto):
- **Corso Politecnico** — l'app originale, con i dati salvati di sempre.
- **Corso Tongji** — le 25 lezioni del libro: sezione "Lezioni del corso" (vocaboli, grammatica, dialogo, lettura, poesie e scioglilingua), lezione attuale, Mega-Quiz e flashcard filtrabili per intervallo di lezioni (es. dalla 1 alla 4).

Ogni corso ha i propri salvataggi, statistiche e backup. Dialoghi, letture ed esercizi del corso Tongji sono testi originali scritti sul vocabolario e sulla grammatica di ciascuna lezione (non copiati dal libro).

## Funzioni di studio
- **Ripasso di oggi** (ripetizione dilazionata): le parole sbagliate tornano subito, quelle giuste dopo 1, 3, 7, 14, 30, 60, 120 giorni, più 10 parole nuove al giorno. Lo aggiornano Memory, Mega-Quiz e dettato.
- **Tutorial del corso Tongji**: la prima volta che un account entra nel corso Tongji (senza dati) parte un giro di circa un minuto: benvenuto, impostazioni rapide (lezione a cui si è arrivati, obiettivo giornaliero, promemoria facoltativo) e i riquadri della home illuminati uno alla volta. Chi ha già dati riceve solo la proposta "Vuoi fare il giro?". Si rivede da Account e backup › "🧭 Rivedi il tutorial". Si salta in qualsiasi momento.
- **Novità dopo un aggiornamento**: al primo accesso dopo un aggiornamento, ogni account vede spiegate (con lo stesso giro illuminato) solo le funzioni nuove che non aveva ancora visto, una volta sola e su un solo dispositivo (lo stato è nel profilo dell'account). **Quando aggiungi una funzione**: aggiungila a `FEATURES` in `js/tour.js` con `v` = `FEATURES_VERSION + 1`, poi aumenta `FEATURES_VERSION` (e aggiungi titolo e testo a `i18n_en.js`).
- **Obiettivo giornaliero e serie di giorni** (🔥), comuni ai due corsi.
- **Statistiche nel tempo** (in cima a Statistiche): risposte per settimana, percentuale di risposte giuste, calendario dei giorni di studio (con l'obiettivo raggiunto) e parole studiate, nelle ultime 12-16 settimane del corso attivo. Toccando una barra o un giorno compare il dettaglio; sotto c'è la tabella con i dati.
- **Promemoria giornaliero** (Account e backup › 🔔): una notifica all'ora scelta, solo nei giorni in cui l'obiettivo non è ancora raggiunto (dice quante risposte mancano o quante parole sono da ripassare). Su iPhone funziona solo con l'app installata nella schermata Home (iOS 16.4+); su Android e computer anche dal browser. Uscendo dall'account il dispositivo smette di riceverli.
- **Aggiornamenti automatici**: a ogni apertura, a ogni ritorno nell'app, quando torna la rete e ogni 30 minuti l'app controlla se sul sito c'è una versione nuova; se c'è compare "⬇️ Scarico la nuova versione…" e la pagina si ricarica da sola. Mai durante un quiz: compare la barra "Nuova versione pronta" (con "Aggiorna ora") e si aggiorna a quiz finito. In Account e backup si vede la versione installata (le prime 8 cifre di `CACHE_NAME` in `sw.js`) e c'è "🔄 Controlla aggiornamenti". Serve che il telefono raggiunga github.io (in Cina di solito con la VPN): senza rete l'app usa la versione che ha già. Il codice è in `js/update.js`.
- **Ripeti gli errori** del Mega-Quiz: una domanda sparisce dall'elenco quando la indovini.
- **Pinyin anche nelle risposte**: nel Mega-Quiz "💡 Mostra Pinyin" mostra il pinyin della domanda e, sotto, quello di ogni risposta o pezzo da riordinare. Per frasi e parole del corso si usa il pinyin del libro; per il resto la libreria pinyin-pro (versione fissata nel `<head>`), corretta da alcune regole per i casi tipici (了, 地/得, 一/不, verbi ripetuti, tono neutro).
- **Meno domande ripetute**: l'app ricorda in quale quiz è uscita ogni domanda e nei quiz successivi propone prima quelle mai viste o viste da più tempo (sincronizzato tra i dispositivi).
- **Esercizi generati per ogni lezione Tongji**, oltre a quelli scritti a mano: significato delle frasi di dialoghi e grammatica (cinese ⇄ traduzione) e caratteri mancanti nelle parole.
- **Dettato (听写)** nel Laboratorio Tratti: a mano (controllo dei tratti, serve la connessione la prima volta) o con la tastiera cinese.
- **Assistente AI** (sezione AI Tutor › 💬 Assistente): una chat che vede l'account del corso attivo (statistiche, ultimi quiz, parole sapute / da ripassare / mai viste, parole dimenticate più spesso, argomenti deboli, errori da rifare, lezione attuale e grammatica studiata). Su richiesta prepara quiz a scelta multipla (si fanno nel Mega-Quiz) e ripassi con le flashcard, aggiunge vocaboli personali, segna parole come sapute o da ripassare, cambia obiettivo giornaliero e lezione attuale. Ogni modifica ai dati parte solo dopo "Conferma"; l'app controlla le proposte dell'AI e scarta quelle non valide; l'assistente non può cancellare nulla. Usa lo stesso servizio e la stessa chiave dell'AI Tutor (con Groq il modello `llama-3.3-70b-versatile`, e se non è disponibile quello normale). Ogni messaggio invia circa 2-3 mila token di dati di studio (mai la password); la chat resta solo sul dispositivo.
- **Audio registrato**: vocaboli, frasi, battute dei dialoghi, letture e domande dei due corsi hanno un file MP3 generato una volta per tutte con una voce cinese (Kokoro v1.1-zh, licenza Apache 2.0), uguale su ogni telefono. Suona anche con il tasto silenzioso dell'iPhone e la velocità si regola con il cursore. Per la pronuncia si usa il pinyin del libro (anche per i caratteri con più letture, es. 还 huán / hái, 得 děi / de); la voce aggiunge da sola i cambi di tono del parlato (你好 ní hǎo, 一起 yìqǐ). I testi senza file (frasi dell'AI, vocaboli aggiunti da te) usano la voce del dispositivo. I file si scaricano quando li ascolti e poi restano disponibili anche offline.
- **Pronuncia** (riquadro 🎤): leggi ad alta voce parole, frasi brevi o le parole da ripassare (per il Tongji scegli le lezioni). Il riconoscimento vocale del browser trascrive quello che ha capito e l'app confronta il pinyin sillaba per sillaba: verde = giusta, arancione = tono diverso (con il tono che hai detto), rosso = sillaba diversa o mancante. Caratteri diversi con lo stesso suono contano come giusti. Ogni sessione va nello storico (conta per obiettivo, statistiche e classifiche). Serve la connessione; il riconoscimento è di Google (Chrome) o Apple (Safari), che ricevono l'audio. È "indulgente" con le parole comuni e meno preciso con le sillabe isolate.
- **Esame orale** (riquadro 🎓, solo corso Tongji): le 8 parti dell'esame orale indicate dalla professoressa, con i punti (100 in tutto), sulle lezioni scelte (di solito dalla 1 a quella attuale). Ogni parte si allena da sola e ricorda l'ultimo e il miglior punteggio; La simulazione fa di seguito le parti 1-7 scelte (si tolgono toccandone il numero; la scelta resta nell'account) e durante la prova "⏭️ Salta parte" passa alla successiva; il totale conta solo le parti fatte, con la proporzione su 90.
  1. **Parole da leggere** (10): 10 parole delle lezioni, pinyin nascosto.
  2. **Brano da leggere** (6): un brano di lettura, frase per frase. I brani dell'app sono testi originali: con "📄 Testo tuo" si scrive o incolla il brano vero del libro (resta solo sul dispositivo, non va nel repository).
  3. **Daily Talk** (30): le 15 espressioni delle lezioni 1-3 (le 10 "Espressioni" dei vocaboli + 谢谢, 不客气, 对不起, 没关系, 再见); si vede il significato e si dice in cinese. "✏️ Elenco" le corregge se la professoressa ne ha date altre.
  4. **Domande personali** (10): l'app fa la domanda a voce (nome, nazionalità, età, ora, data, giorno della settimana, compleanno) e controlla la risposta: struttura (我叫…, …人, …岁, …点, …月…号, 星期…) e numeri giusti. Ora, data e giorno sono quelli del momento; nome cinese, paese, età e compleanno si inseriscono in "👤 I tuoi dati".
  5. **Esercizi misti** (10): prezzi da dire e da scrivere dopo averli ascoltati (in cifre o in caratteri), numeri, numeri di telefono (1 = yāo), pesi in 斤 e posizioni (A在B的左边…, con i luoghi delle lezioni).
  6. **Traduzione** (14): 7 frasi di dialoghi e grammatica, almeno 4 sulla vita al campus; italiano → cinese (a voce) o cinese → italiano (ci si dà il voto).
  7. **Breve presentazione** (10, punti presunti): tema a scelta con idee per iniziare, testo da preparare (si salva nell'account, si ascolta, si corregge con l'AI), poi si dice una frase alla volta: conta le frasi (almeno 5) e confronta la pronuncia con il testo preparato.
  8. **Compito sul film** (10): appunti (film, espressioni riconosciute, parole nuove da aggiungere ai propri vocaboli, testo in inglese) con una lista di controllo.

  **📚 Parole dell'esame** (nella stessa pagina): flashcard e quiz solo con i vocaboli della lista `EXAM_WORD_LIST` in `js/exam.js` più il Daily Talk (non dipende dalle lezioni scelte in alto): tutta la lista, Daily Talk, altre parole delle lezioni 1-3, esercizi misti (parte 5), presentarsi e domande (parti 4 e 7), da ripassare o mai viste; 10, 20, 50 o tutte. Il quiz può essere misto, cinese → italiano, italiano → cinese, pinyin e toni o ascolto. Usa il Memory e il Mega-Quiz, quindi conta per ripasso, obiettivo e statistiche.

  Le parti orali usano il riconoscimento vocale come Pronuncia: il telefono spesso scrive i numeri in cifre (23块5, 3:20) e l'app li riconverte. Dopo ogni risposta si vede la soluzione e si può correggere il voto (✓ / ≈ / ✗); senza riconoscimento vocale ci si dà sempre il voto da soli. I punti sono una stima per allenarsi. I dati dell'esame stanno nel profilo dell'account (`profileData.exam`, uniti tra i dispositivi in `sync.js`); ogni parte va nello storico come "Esame · Parte N".
- **Ascolto (beta)** (riquadro 👂): senti una parola o una frase con la voce registrata, senza vederla scritta, e scegli fra 4 risposte. Tre esercizi: **toni** (scegli il pinyin con i toni giusti), **parole** (il significato) e **frasi** dei dialoghi e della grammatica (il significato). Per il Tongji si scelgono le lezioni. "🔊" riascolta, "🐢 Più lento" rallenta. Dopo ogni risposta compaiono caratteri, pinyin e significato. Toni e parole aggiornano il ripasso dilazionato; ogni sessione va nello storico (categoria "Ascolto") e conta per obiettivo, statistiche e classifiche. Negli esercizi sui toni ci sono solo parole di 1-3 sillabe in cui la voce non cambia i toni (niente 一/不 né terzi toni di fila) e il cui pinyin del libro coincide con quello calcolato, così la risposta giusta è sempre quella che si sente.
- **Audio offline** (Account e backup › 🎧, facoltativo): scarica sul dispositivo tutti i file audio (circa 25 MB, 2128 file) nella cache del service worker, così ascolto, pronuncia e ogni 🔊 funzionano anche senza connessione o con la VPN lenta. Si vede l'avanzamento e si può continuare a usare l'app; se si interrompe riprende alla prossima apertura o quando torna la rete, e dopo un aggiornamento scarica da solo i file nuovi. Spegnendolo l'audio scaricato viene tolto (i file tornano a scaricarsi quando li ascolti). Vale solo per il dispositivo, non per l'account. Il nome della cache (`AUDIO_OFFLINE_CACHE` in `js/audio-offline.js`) deve restare uguale ad `AUDIO_CACHE` in `sw.js`: il test lo controlla.
- **AI Tutor collegato al corso**: frasi ed "esercizi su misura" con il solo vocabolario studiato.
- **Servizio AI a scelta** (sezione AI Tutor):
  - **Groq**: chiave gratuita, funziona da qualsiasi rete;
  - **Tongji** (同济大学人工智能服务平台): indirizzo già impostato (`https://agi.tongji.edu.cn/v1`). Ogni studente crea la propria chiave su agi.tongji.edu.cn, nella pagina «我的 APIKey», e la incolla nell'app. Funziona solo dalla rete del campus o con la VPN di Tongji. Modello predefinito `DeepSeek-V4.1-Flash`; i modelli "Flash" consumano meno dei 1000 punti settimanali;
  - **altro servizio compatibile OpenAI**, con indirizzo, modello e chiave.

  "📋 Elenco modelli" scarica i modelli disponibili e "🔌 Prova collegamento" spiega cosa non va (rete, chiave, indirizzo, modello). Ogni servizio ha la sua chiave. Chiavi e impostazioni restano solo sul dispositivo: non finiscono nel codice, nel backup o nella sincronizzazione, come chiede anche la guida di Tongji.
- **Progressi per lezione** e punti deboli (corso Tongji), **ricerca nella grammatica**, **tema scuro**.
- **App in italiano o in inglese** (scelta nella schermata di accesso o con il pulsante IT/EN in alto; al primo avvio segue la lingua del browser): in inglese sono tradotti interfaccia, significati dei vocaboli, spiegazioni, esercizi e tutti i contenuti del corso Tongji, quindi l'app è usabile anche da chi non parla italiano.
- **Sincronizzazione con Gist** (facoltativa, in più rispetto all'account) tramite un Gist segreto di GitHub (Account e backup › ☁️): serve un token fine-grained con il solo permesso "Gists: Read and write", salvato solo sul dispositivo.

Per modificare i contenuti: cambia i file in `tongji_src/` (corso Tongji) o in `polimi_src/` (corso Politecnico), poi esegui `python build.py` dentro quella cartella (con `PYTHONIOENCODING=utf-8` su Windows; `release.py` lo fa comunque per entrambi). Se qualcosa non torna (frasi da riordinare che non ricompongono la frase, opzioni doppie o risposta giusta fuori dalle opzioni, vocaboli ripetuti, campi vuoti, **pinyin con un numero di sillabe diverso dai caratteri**…) la build si ferma e indica l'errore. Nel Politecnico una parola che torna in un'altra lezione è solo un avviso. Se cambi dei testi, rigenera anche l'audio (vedi «Audio registrato: come rigenerarlo»).

Traduzione inglese: ogni testo italiano del corso ha una riga `codice<TAB>traduzione` in `tongji_src/en_*.tsv` (il codice sono i primi 8 caratteri dello SHA-1 del testo italiano). Se aggiungi o cambi un testo, la build si ferma e scrive in `tongji_src/en_todo.tsv` le righe da tradurre: completa la traduzione, spostala in uno dei file `en_*.tsv` e rilancia la build (controlla anche che i caratteri cinesi nella traduzione siano gli stessi dell'originale). I testi dell'interfaccia stanno in `i18n_en.js`: ogni testo passato a `t('…')` in `index.html` deve avere lì la sua traduzione, con gli stessi segnaposto (`{n}`, `{name}`…); `python tools/check_i18n.py` segnala quelli mancanti.

## Account e classifiche
- **Accesso con nickname e password**: la prima volta su ogni dispositivo si accede (o si crea l'account), poi si resta collegati finché non si preme "Esci". Il nickname è unico, non distingue maiuscole e minuscole e non si può cambiare.
- **I progressi stanno nell'account** (database [Supabase](https://supabase.com), progetto `qlluokwjzurydzdzwwcb`, piano gratuito) e si ritrovano su ogni dispositivo. Il salvataggio parte da solo pochi secondi dopo ogni modifica e quando si chiude l'app. Senza rete l'app funziona come prima e invia tutto alla prima connessione.
- **Profili di prima degli account**: al primo accesso l'app propone di portare nell'account i profili già salvati sul dispositivo. I progressi vengono uniti, non sostituiti, e i dati locali restano comunque sul dispositivo.
- **Classifiche** (riquadro 🏆), per corso: questa settimana (quiz completati, risposte giuste, percentuale di risposte giuste dopo almeno 50 risposte) e da sempre (parole imparate, giorni di fila, lezione raggiunta nel corso Tongji). Tutti gli utenti compaiono; l'app lo dice quando si crea l'account.
- **Sicurezza**: nell'app c'è solo la chiave *pubblica* di Supabase, che è fatta per stare nel codice. Le regole del database (RLS) fanno sì che ognuno legga e scriva solo i propri progressi e i propri numeri in classifica; degli altri si vedono solo nickname e numeri. La chiave segreta (`sb_secret_…`) **non va mai messa nel repository**: `release.py` si ferma se la trova. I numeri delle classifiche sono calcolati dall'app, quindi un utente esperto potrebbe falsificare i propri.
- **Pannello dell'amministratore** (Account e backup › 🛠️ Amministrazione, visibile solo agli amministratori): elenco degli iscritti (iscrizione, ultimo accesso, quiz e risposte), ricerca per nickname, **🔑 Nuova password** per chi l'ha dimenticata (l'app ne genera una facile da dettare, es. `fumi-pola-4261`, la mostra una volta sola e scollega l'utente da tutti i dispositivi) e **🗑️ Elimina** (bisogna riscrivere il nickname per confermare). Il database controlla ogni richiesta (funzioni `admin_*` in `supabase/schema.sql`), quindi il pannello non dà permessi a nessun altro. Per nominare un amministratore, in Supabase › SQL Editor: `insert into public.admins (user_id) select id from public.profiles where nickname = 'NICKNAME';`
- **Eliminare un account**: l'utente può farlo da "Account e backup" › "Elimina account" (cancella anche progressi e posizione in classifica), oppure l'amministratore dal pannello. L'email `…@users.studio-cinese.app` che si vede in Supabase › Authentication è finta: serve solo a Supabase.
- **Promemoria (lato Supabase)**: la funzione `send-reminders` (Edge Function, senza verifica JWT) viene chiamata ogni 15 minuti da `pg_cron`; manda al massimo una notifica al giorno per dispositivo, quindi chiamarla in più non fa danni. Le chiavi per firmare le notifiche (VAPID) le genera lei la prima volta e restano nella tabella privata `push_config`.
- In Supabase › Authentication › Sign In / Providers l'opzione **"Confirm email" deve restare spenta**, altrimenti nessuno riesce a registrarsi.

## Statistiche d'uso (solo per l'amministratore)
L'app conta in forma **anonima** come viene usata, con [GoatCounter](https://www.goatcounter.com), un servizio gratuito senza cookie. Il codice è in `js/analytics.js`.
- **Cosa si vede**: aperture dell'app (dal browser o come app installata), visitatori unici al giorno, paesi, browser e sistemi, telefono o computer, schermate più usate, quiz completati o interrotti, corso e lingua scelti, ripasso di oggi, dettato, AI.
- **Cosa non viene mai inviato**: il nome del profilo, le risposte, i vocaboli e i progressi.
- **Dove si vede**: nel pannello del proprio account GoatCounter, visibile solo a chi ha l'account.
- Si conta solo dal sito pubblicato: test, server locale e copia locale non inviano nulla. Con `GOATCOUNTER_CODE` vuoto in `js/analytics.js` le statistiche sono spente.
- Ogni utente può disattivarle da "Account e backup" › "Statistiche anonime d'uso". Conviene farlo anche sui propri dispositivi, così il proprio studio non si mescola ai numeri degli altri.

## Come installarla
L'app è su **https://05lata05.github.io/studio-cinese/**. Si può usare direttamente dal browser oppure installarla come app: in quel caso ha la sua icona, si apre in una finestra propria e funziona anche senza connessione, dopo la prima apertura.

### Sul telefono
1. Apri il link da **Chrome** (Android) o **Safari** (iPhone).
2. **Android/Chrome**: tocca il banner "Installa app" oppure Menu (⋮) → "Installa app" / "Aggiungi a schermata Home".
3. **iPhone/Safari**: tocca il pulsante Condividi (□↑; su iOS recenti è nel menu "…" in basso) → "Aggiungi alla schermata Home" (o "Aggiungi a Home"). Per i promemoria su iPhone l'app deve essere installata così.
4. L'icona compare sulla home del telefono e l'app si apre a schermo intero, come un'app vera.

### Sul computer (Windows, macOS, Linux)
- **Google Chrome**: apri il link e clicca l'icona di installazione (un monitor con una freccia ⤓) a destra nella barra degli indirizzi, oppure Menu (⋮) → "Trasmetti, salva e condividi" → "Installa pagina come app…" (nelle versioni meno recenti: Menu → "Installa…" seguito dal nome dell'app). Conferma con "Installa".
- **Microsoft Edge**: apri il link e clicca l'icona "App disponibile" nella barra degli indirizzi, oppure Menu (…) → "App" → "Installa questo sito come app". Conferma con "Installa".
- **Safari su Mac** (macOS Sonoma 14 o successivo): apri il link, poi menu **File → "Aggiungi al Dock"**.
- **Firefox**: non permette di installare le app web. Usala come normale sito, eventualmente con un segnalibro.

Dopo l'installazione l'app si trova nel menu Start (Windows), nella cartella Applicazioni o nel Dock (Mac) o tra le applicazioni (Linux). Per toglierla: in Chrome o Edge apri l'app, menu (⋮ o …) in alto nella sua finestra → "Disinstalla"; sul Mac trascina l'icona fuori dal Dock e cancellala dalla cartella Applicazioni.

**Primo accesso:** scegli la lingua (italiano o inglese), crea un account con nickname e password (o accedi, se ce l'hai già) e scegli il corso. I progressi sono salvati nell'account: su un altro dispositivo basta accedere con lo stesso nickname. Vedi [Account e classifiche](#account-e-classifiche).

### Installation (English)
The app runs at **https://05lata05.github.io/studio-cinese/** and is fully available in English: pick "🇬🇧 English" on the login screen, or use the IT/EN button at the top.
- **Phone**: open the link in Chrome (Android) → menu (⋮) → "Install app"; or in Safari (iPhone) → Share (□↑) → "Add to Home Screen".
- **Google Chrome (Windows / macOS / Linux)**: click the install icon (a monitor with a down arrow) on the right of the address bar, or menu (⋮) → "Cast, save and share" → "Install page as app…" (older versions: menu → "Install…" followed by the app name), then "Install".
- **Microsoft Edge**: click "App available" in the address bar, or menu (…) → "Apps" → "Install this site as an app", then "Install".
- **Safari on Mac** (macOS Sonoma 14 or later): File → "Add to Dock".
- **Firefox** cannot install web apps: use it as a normal website.

Once installed, the app has its own icon (Start menu, Applications folder / Dock), opens in its own window and also works offline after the first launch. To remove it, open the app and choose "Uninstall" from its window menu (Chrome/Edge), or remove it from the Dock and the Applications folder (Mac). On first launch create an account (nickname + password): progress is saved to the account, so on another device you just sign in with the same nickname. The 🏆 Leaderboards tile compares your stats with other students'.

## Audio registrato: come rigenerarlo
Serve solo quando cambiano i testi dei corsi (il test da telefono si ferma se un vocabolo non ha il suo audio).
1. **Testi da registrare**: `python tools/audio_inventory.py` apre l'app (come il test) e scrive `audio/inventory.json` con tutti i testi ascoltabili e il pinyin del libro.
2. **Audio**: `..\tts-tools\.venv\Scripts\python tools/gen_audio.py` registra solo i testi nuovi, cancella i file non più usati e aggiorna `audio/index.js` (tutto da capo: circa 30 minuti sul PC).
   - L'ambiente della voce sta **fuori dal repository**, in `progetto app/tts-tools/`: `.venv` con `kokoro-onnx`, `misaki[zh]`, `soundfile`, e in `models/` i file `kokoro-v1.1-zh.onnx`, `voices-v1.1-zh.bin` (release `model-files-v1.1` di github.com/thewh1teagle/kokoro-onnx) e `config.json` (huggingface.co/hexgrad/Kokoro-82M-v1.1-zh). Per rifarlo: `python -m venv .venv`, `.venv\Scripts\pip install kokoro-onnx "misaki[zh]" soundfile`, poi scarica i tre file.
   - `--voice zf_001` sceglie la voce (cancella prima `audio/zh/` per cambiarla a tutti i file); `--report` dice solo quanti testi hanno il pinyin del libro.
3. Poi il solito `python tools/release.py -m "…"`.

## Aggiornare l'app in futuro
Dopo ogni modifica basta un comando, dentro la cartella `pwa`:

    python tools/release.py -m "Cosa ho cambiato"

Lo script si ferma al primo problema e, se va tutto bene, fa il commit. In ordine:
1. **Contenuti Tongji**: esegue `tongji_src/build.py`, che controlla e rigenera i dati.
2. **Traduzioni**: `tools/check_i18n.py`.
3. **Test da telefono**: `tools/smoke_test.py` apre l'app con Edge a 375×812 nei due corsi e nelle due lingue. Controlla errori JavaScript, schermate vuote, elementi che escono dai bordi, statistiche visibili all'apertura, i pulsanti "La sapevo / Non la sapevo", "Sbagliato / Esatto" del Memory e "Continua" del Mega-Quiz; verifica anche che l'app funzioni offline. Supabase è simulato: il test non tocca il database vero. Con `--show` si vede il browser mentre lavora. I gruppi di controlli girano 5 alla volta; `python tools/smoke_test.py --only esame` ne esegue uno solo.
4. **Cache del service worker**: `CACHE_NAME` in `sw.js` è calcolato dal contenuto dei file e cambia da solo quando cambiano, così i telefoni ricevono la nuova versione. Non modificarlo a mano. Se aggiungi un file all'app (es. un nuovo `js/…`), aggiungilo sia a `index.html` sia ad `APP_SHELL` in `sw.js`: se te ne dimentichi il test lo segnala.
5. **Copia locale**: aggiorna `../studio_cinese_v4_1.html` (senza i tag PWA) e i file di dati nella cartella sopra.
6. **Segreti**: blocca il rilascio se nelle modifiche c'è qualcosa che sembra un token o una chiave.
7. **Commit** (solo con `-m`), come Luigi Latagliata.

Poi pubblica con `git push origin main`: la pagina si aggiorna in pochi minuti. Aggiorna anche **Novità** in cima a questo README (e `FEATURES` in `js/tour.js` per le funzioni nuove).
Per provare senza fare il commit: `python tools/release.py` (con `--no-test` salta il test, più veloce).

Serve una volta sola: `python -m pip install playwright` (il test usa il browser Edge già installato, non scarica altro).
