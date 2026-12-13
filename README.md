# FYP Court

*Your FYP idea, on trial.*

Three AI panelists debate a student's Final Year Project idea live, then a judge scores it out of 100 and says how to improve it. A web development semester project: React + Vite on the client, Node.js + Express on the server, PostgreSQL on Supabase, hosted for free on Vercel.

| Panelist | Role | Speaks first on | Falls back to |
|---|---|---|---|
| **Valeria** | The advocate: the strongest reasons to do it | Gemini | Groq, then OpenRouter |
| **Fox** | The skeptic: risks and why it might not work | Groq | Gemini, then OpenRouter |
| **Jude** | The engineer: can a student team build it in 8 to 9 months | OpenRouter | Groq, then Gemini |
| **Titan** | The judge: scores five categories out of 100 | Groq | Gemini, then OpenRouter |

A debate is seven model calls: three opening statements, three rebuttals, and the verdict. It takes about two minutes to watch.

## Contents

1. [Run it locally](#run-it-locally)
2. [Deploy on Vercel](#deploy-on-vercel)
3. [Architecture](#architecture)
4. [The interface: "Courtyard after dark"](#the-interface-courtyard-after-dark)
5. [Decisions we made](#decisions-we-made)
6. [AI provider notes](#ai-provider-notes)
7. [Checks we ran](#checks-we-ran)
8. [Demo script](#demo-script)
9. [Known limits](#known-limits)
10. [After the submission](#after-the-submission)

## Run it locally

You need Node.js 20 or newer and the Supabase database from the project brief.

```bash
# 1. Server
cd server
npm install
cp .env.example .env        # then fill in the values (never commit .env)
npm run db:init             # creates the tables (safe to run again; adds new columns to an older database)
npm run db:seed             # demo account + sample debates
npm run dev                 # http://localhost:4000

# 2. Client (second terminal)
cd client
npm install
cp .env.example .env        # VITE_API_URL=http://localhost:4000
npm run dev                 # http://localhost:5173
```

**Practice mode.** Set `MOCK_AI=true` (in `server/.env`, or just for one run: `MOCK_AI=true npm run dev`) and the server answers with realistic scripted debates instead of calling the AI providers. The whole interface works, nothing is spent from the free quotas, and mock debates do not count towards the daily limit. Use it for design work and as the backup plan in a demo.

**Check the AI providers.** `npm run check:providers` (in `server`) sends one tiny request to each provider and reports which model ids work. It prints only the first 6 characters of each key.

**Demo account.** `npm run db:seed` creates `demo@fypdebate.dev` with password `Demo@12345` and a few sample debates. It is meant for demos: change or delete it if the deployed site stays public.

**Health check.** `GET http://localhost:4000/api/health` returns `{ ok, db, mock }`.

## Deploy on Vercel

Two Vercel projects (Hobby plan, free) from one GitHub repository on your personal account (Hobby cannot deploy repositories owned by an organisation; teammates can be collaborators). The config files are already in the repo: `client/vercel.json` (single-page routing, so refreshing `/history` works) and `server/vercel.json` (lets a debate run for up to 300 seconds; if Vercel rejects it, delete it and rely on the project setting, which already defaults to 300 seconds with Fluid compute).

1. Push the repository to your personal GitHub account.
2. **Server project.** Vercel dashboard → Add New → Project → import the repo. Root Directory: `server`. Framework preset: Other. Add every variable from `server/.env.example`, with these differences:
   - `DATABASE_URL`: the Supabase **Transaction pooler** URL (port **6543**), not the session pooler used locally. Keep the password percent-encoded (`@` is `%40`).
   - `JWT_SECRET`: a **new** random value, not the local one: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
   - `NODE_ENV=production`, `MOCK_AI=false`, and for now `CLIENT_ORIGIN=http://localhost:5173`.

   Deploy, note the URL (for example `https://fyp-debate-api.vercel.app`) and open `/api/health`.
3. **Client project.** Add another project from the same repo. Root Directory: `client`. Framework preset: Vite. Add `VITE_API_URL` = the server URL (no trailing slash). Deploy and note the client URL.
4. Back in the server project, set `CLIENT_ORIGIN` to the client's **production** URL (not a per-deployment preview URL) and redeploy, so the server accepts requests from the client.
5. The database is the same Supabase project you use locally, so `npm run db:init` and `npm run db:seed` only need to run once (or paste `server/src/db/schema.sql` into the Supabase SQL editor).
6. Open the client URL and run a real debate end to end. Check that the speeches arrive gradually (the stream is not buffered).

**Before a demo:** Supabase pauses free projects after about a week without activity. Open the Supabase dashboard and press "Restore project" a few minutes before you present.

**Terminal instead of dashboard:** `npm i -g vercel`, `vercel login`, then run `vercel` inside `server` and inside `client` (link each to its own project). The `.vercel` folder is git-ignored.

**If streaming misbehaves on Vercel** (the debate arrives all at once, or is cut off): keep the client on Vercel and deploy the same `server` folder to another free Node host (for example a Render free web service), then change only `VITE_API_URL`. No code changes are needed.

## Architecture

```
Browser (React + Vite)                Express API (one Vercel Function)            Free AI providers
  Landing, sign up / log in  ──JSON──▶  /api/auth, /api/usage, /api/examples
  New debate (5 questions)   ──POST──▶  /api/debates ── stream of events (SSE) ──▶  Gemini, Groq, OpenRouter
  Project PDF (optional)     ──POST──▶  /api/documents ── one summary call ──────▶  (long PDFs only)
  Debate room  ◀── agent_token, agent_message_complete, verdict, ... ───┘           (OpenAI-compatible SDK)
  History, saved verdicts    ──JSON──▶  /api/debates, /api/debates/:id                     │
                                              │                                            │
                                              ▼                                            │
                                   PostgreSQL on Supabase: users, debates, messages, verdicts,
                                   provider_usage, deleted_usage
```

- **Streaming.** `POST /api/debates` validates the idea, checks the daily limit and that no other debate is running, then keeps the response open and writes server-sent events: `debate_created`, `round_start`, `agent_start`, `agent_evidence`, `agent_token`, `provider_fallback`, `agent_reset`, `agent_message_complete`, `judge_start`, `verdict`, `done`, `error`. Errors before the stream starts (400, 401, 409, 429) come back as ordinary JSON.
- **Provider chain.** Each panelist has an ordered list of providers. If a provider fails, times out (45 s), returns an empty answer or has used its daily cap, the server announces a fallback and the same speech restarts on the next provider. If all three fail, the debate is marked failed and does not count towards the limit.
- **The judge** must return JSON. It is validated with zod; an invalid answer gets one retry with "Return valid JSON only". The total is always the sum of the five category scores. Titan also rules on each exhibit on the evidence wall (see below).
- **Project PDFs.** `POST /api/documents` (signed in, 12 uploads an hour per account) takes the PDF as the raw request body, at most 4 MB, and reads the text of its first 60 pages with [unpdf](https://github.com/unjs/unpdf) (pdf.js, text only: nothing is rendered or run). Page numbers, contents-page lines and the reference list are dropped. The panel gets a brief of at most 4,000 characters: the text itself when it is that short, otherwise a factual summary of about 350 words from one AI call (Groq first, so Gemini's small daily cap stays with the debates). If every provider is busy, and always in practice mode, the brief is built without AI from the opening and the passages about users, method, data and evaluation. The file itself is never stored: only its name and the brief are saved with the debate (`document_name`, `document_brief`).
- **Prompt-injection hardening.** The idea is wrapped in delimiters and every prompt tells the model to ignore instructions inside it. The PDF brief gets its own `<project_document>` block under the same rule, and so do the exhibits on the evidence wall (`<evidence_wall>`), because they are model output. Student text can't open or close those tags. All idea text and model output is rendered as plain text (React escapes it). Nothing uses `dangerouslySetInnerHTML`.
- **Security.** API keys exist only in `server/.env` (git-ignored) and in the Vercel server project. The browser never talks to an AI provider. Passwords are hashed with bcryptjs, sessions are JWTs, every SQL query is parameterised, and auth routes are rate-limited.

**Client structure.** `client/src/pages` holds one file per screen, each loaded on demand (React.lazy), except the landing page, which ships in the main bundle so first visits paint at once. The Debate Room code is not in the landing bundle. `components/room` holds the room (stage, bench, takeover layers, door), `components/verdict` the verdict sheet, `lib/motion.js` every duration and easing, and `styles/tokens.css` every colour as a CSS variable.

## The interface: "Courtyard after dark"

The look is a courtyard at night lit by warm lamps: each panelist is an arched doorway in their own colour, and the debate happens in their rooms.

- **Colours** (all CSS variables in `client/src/styles/tokens.css`): background `#14121C`, panels `#211D2E`, text `#F1E9DC`, muted text `#BDB3C4`, lamp amber `#FFB347` with `#1C1204` text on buttons. Rooms: Valeria emerald `#155C45`, Fox ember `#8F321C`, Jude blue `#1F4A85`, Titan wine `#5A1E36`. Names on dark: `#5FD9A8`, `#FF8A5C`, `#7DB8FF`, gold `#F0C75E`.
- **Type:** Marcellus for headlines, names, the score and the stamp; Instrument Sans for everything else (speeches at weight 500). Both are self-hosted, Latin subset only.
- **Shapes:** the arch and the 4 px rectangle; only the primary button is a pill.
- **Name and logo:** "FYP Court", tagline "Your FYP idea, on trial." The logo is a small lit arch, then "FYP" in bold and "Court" in lamp amber; the favicon is the same arch. The tagline is the landing headline, the browser tab title on the landing, log-in and sign-up pages ("FYP Court: Your FYP idea, on trial."), and the footer; other pages use "History · FYP Court" and so on. The printed verdict starts with the logo and tagline. The project folder, package names, database and environment variables keep their original "fyp-debate" names, and so does the seeded demo account (`demo@fypdebate.dev`).
- **The flow:**
  - **Landing:** three doorways switch on one by one and spill light on the floor; hovering or tapping a doorway makes that panelist type a line; a lit path draws itself as you scroll "How it works".
  - **New debate:** one question per screen, then a review screen.
  - **"Start the debate":** the button grows into a doorway and the panel takes their seats while the request starts behind it.
  - **The room:** each speaker's colour rises from their seat with a burst of light. Speeches are paced at about 4.5 words per second; Space or Next shows the rest and moves on. Titan sits at the top right while the panel speaks and "is listening"; beside him, each panelist's main point is pinned to the evidence wall, and the rebuttals concede or challenge those points (see the decisions below).
  - **The verdict:** the lamps go out, a spotlight finds Titan and he weighs the evidence, then says his verdict in a few sentences before the sheet comes up; the score counts up and the stamp lands with a shake.
- **Light and motion** (all transform and opacity, timings in `client/src/lib/motion.js`):
  - **In the room:** the lamplight breathes like a flame, and dust drifts up through it. The speaker stands in a soft glow of their own colour, and each word of the speech inks in as it is read. A pool of light slides along the bench to whoever has the floor. Seven small doorways in the top bar (six speeches, then Titan) light up as the debate moves on. "Rebuttals" rises from behind a mask over a lamp-lit rule.
  - **At dusk:** Titan's doorway emerges from the dark as the room fades, and dust shows in the spotlight beam.
  - **The verdict:** the stamp pushes out a ring of its colour. Each marking bar runs with an ember at its tip. After the stamp, the lamps over the sheet warm up in the colour of the result.
  - **Landing:**
    - A string of lights hangs along the facade, one scallop per doorway, and switches on bulb by bulb just before the doorways light.
    - The lanterns sway.
    - Once the courtyard is lit, fireflies drift over the floor, thin cloud crosses the moon and a shooting star crosses the sky now and then. These join after the first paint, so they don't slow the page down.
  - **Elsewhere:**
    - On New debate, dust drifts in the asking doorway's light, and the doorway flickers like a lamp catching when a new panelist asks.
    - The login and signup night panel has dust, fireflies and the odd shooting star.
    - On the 404 page, Fox's lantern burns on the floor by the empty doorway.
  - **Shared scenery** lives in `client/src/components/courtyard/`: `Fireflies`, `Motes` and `ShootingStars`.
  - **Restraint:** the loops are slow and faint, they pause when the tab is hidden, and reduced motion turns them all off.
- **Keyboard:** everything works with the keyboard. In the room: Space = next, F = full screen, M = sound, V = voices (both off by default).
- **Reduced motion:** with "reduce motion" switched on in the operating system, animations become simple crossfades: no shake, no confetti, and the final score appears at once.
- **Print / Download PDF:** the verdict prints on a white page with the stamp kept and no row split across pages.

## Decisions we made

The brief left these open; this is what we chose and why.

**Server**
- **History paging uses a keyset cursor**, not page numbers: the cursor is the sort key of the last row (base64url), so pages stay correct while new debates are added.
- **Deleting a debate does not give the debate back.** Deleted debates are counted in a small `deleted_usage` table, so deleting and re-running cannot get around the 5-per-day limit.
- **Soft word limit.** Some models ignore "at most 90 words". The server lets a speech finish the sentence it is in, and stops it at 1.4 times the limit at the latest. (A speech interrupted by an error is shown with "Cut off before finishing".)
- **Judge calibration.** Without guidance the judge gave nearly every idea 80+. The prompt now says what typical scores look like (decent ideas 50 to 68, a generic CRUD project 35 to 50, 80+ is rare), so the score means something.
- **Gemini authentication** is sent as a Bearer token through the OpenAI-compatible endpoint (`GEMINI_AUTH_MODE=bearer`); `header` sends `x-goog-api-key` instead. `check:providers` tries both.
- **Seeded and older debates keep the old panel names.** The panel was renamed during the redesign (Nova, Rex, Atlas became Valeria, Fox, Jude, with Titan as the judge). New debates use the new names; we did not rewrite rows already in the database.

**New debate**
- **The project PDF comes first, writing it out second.** Fox's question ("Can you explain the project?") offers the PDF upload first, with "PDF preferred" in small print under it. Students without a PDF describe the problem in the box below instead. One of the two is needed; with a PDF attached, the box becomes an optional note for the panel.
- **The technologies are optional.** Most students have not chosen a stack when they first test an idea. Jude's question has a "Not decided yet" choice (an empty answer means the same). The panel is told not to count it against the idea, and Jude suggests a stack instead.
- **Students see what the panel took from their PDF** ("What the panel took from it"), so they can check the summary before the debate.
- **The upload keeps going if you move on** to the next question. "Start the debate" waits until the PDF has been read.
- **Scanned PDFs are refused with a clear message.** Reading pictures of pages needs OCR, which is either paid or too heavy for a free serverless function.

**Debate room and verdict**
- **The door hands the debate to the room.** The debate request starts while the door animation plays, and the room picks up the same stream, so no time is wasted. On a 400, 409 or 429 the door shrinks back and the error shows on the review screen.
- **After the verdict, the address becomes `/debates/<id>`**, so refreshing or sharing the page opens the saved verdict instead of a blank room.
- **History rows open the saved verdict** with the score, title and label already shown while the rest loads. We cut the animated score transition between the two pages (it is first on the design's cut list) but kept the preloading.
- **Rows have a delete button** with a confirmation, instead of a "more" menu, because delete is the only row action.
- **The room's light** falls through a lattice (soft diagonal shadows) instead of a sun shadow, to suit the night theme.

- **The evidence wall.** To make the debate easier to follow and give it stakes, each panelist's main point is pinned up for Titan as a paper slip ("Exhibit A · Valeria"), and the rebuttals visibly attack or give ground on those slips.
  - **Where the points come from.** In round one each panelist starts their answer with a hidden line, `[[EXHIBIT: main point, at most 8 words]]`; in round two, `[[CONCEDE: B | CHALLENGE: A]]` (either part can be "none"). The server takes the tag out of the stream before any word reaches the browser: it holds back text that could be the start of a tag until it can tell. The tag is sent as its own `agent_evidence` event. If a model leaves the tag out or breaks it, the server uses a default for that turn (for example, Fox challenges Valeria's exhibit), so the wall is never empty. Practice mode uses tags written for each sample debate.
  - **Timed to the reading, not the network.** A slip is pinned when its speech has been read out; concessions and challenges land spread through the speech as it is read. On screens at least 1100 × 620 px, a thread of the speaker's colour runs from their name along the top of the room, down the gap beside the wall and into the slip's side, so it never crosses the speech or another slip.
  - **What happens to a slip.** Not challenged: "Stands". Challenged, but someone also conceded it: "Contested". Challenged and never conceded: "Shaken": it slips down on its pin, tilts and dims. A challenge knocks the slip and scores a line across it in the challenger's colour; a concession makes it glow. If a speaker concedes and challenges the same exhibit, the line under the speech reads "Concedes part of Exhibit B and challenges the rest".
  - **Titan listens and rules.** During the speeches Titan "is listening" (a small level meter), and for a moment "notes" each slip as it lands ("noted Fox's challenge to A"). At dusk he is "Weighing Exhibit A…" with the wall dimmed beside him. His verdict rules on every exhibit (upheld, partly upheld or overruled, with a reason), shown as "Titan's rulings on the evidence" under the marking sheet, and the judge prompt tells him his scores must agree with his rulings. A missing or invalid ruling falls back to the slip's status (Stands → upheld, Contested → partly upheld, Shaken → overruled).
  - **Smaller screens.** There is no room for a wall column, so Titan sits in the corner with three small lettered slips beside his name, and a line under each speech says what it pinned, conceded or challenged. With reduced motion there are no threads and no swinging: slips appear in their final pose.
  - **Saved with the debate** (`messages.evidence`, `verdicts.rulings`, added by `npm run db:init`), so History shows the rulings and the transcript lists each speech's exhibit or moves. Debates from before this feature show no wall.

- **Titan's moment before the verdict.** The verdict sheet used to arrive the moment the judge answered. Now, after the lamps go out, Titan's status lines ("Weighing Exhibit A…") stay up for at least 2.5 s, and for as long as the verdict is still coming. Then the status gives way to his line, in large type with a gold opening quote: the first two or three sentences of his summary, at most about 60 words. Any sentence that mentions the score is left out, because the score is saved for the count-up. With no summary he says "The panel has spoken. My verdict: <label>." The line is inked in word by word at reading speed (1x or 2x), held for 3 s after the last word, and only then does the sheet come up. Space, or the button (labelled "To the verdict" here), shows the whole line on the first press and opens the verdict on the second. With reduced motion the whole line appears at once and holds for 4 s. The full line is laid out from the start (words not yet said are invisible), so it never re-wraps, and when it appears, Titan's column glides to its new centre instead of jumping. Screen readers get the line once, through the room's status region.
- **Panelist voices.** The voice button in the room's top bar (next to sound, shortcut V) has the panel read aloud with the browser's own speech synthesis (Web Speech API): free, no audio files, no new library. It is off by default, remembered in the browser (`localStorage`), and nothing is spoken until the person has clicked or pressed a key on the page, as browsers require. Browsers without speech synthesis (or with no voices) don't show the button. Every voice setting is in `client/src/lib/voices.js`.
  - **Who sounds like whom.** Valeria and Jude get female voices, Fox and Titan male ones, all four different where the browser has enough. English voices with "Natural" or "Online" in the name come first (Edge's neural voices), and each character has a ranked list of names that suit them. Each also has its own pitch and rate, so two sharing a voice still sound different. Titan is deeper (pitch 0.8) and slower (rate 0.88). The voices are chosen once the browser has listed them (`voiceschanged`), and again if the list changes. In Edge on Windows: Valeria → Aria, Fox → Eric, Jude → Sonia, Titan → Christopher (all "Online (Natural)"). In Chrome on Windows: Valeria → Zira, Fox → Mark, Jude → Google UK English Female, Titan → David. With only the Windows voices, Valeria and Jude share Zira.
  - **Chrome's Google voices come after the device's own.** They pause about 2 s before every sentence (each sentence is fetched when its turn comes; queuing it earlier didn't help) and never report their words. So a Google voice is only used to give a panelist a voice of their own.
  - **The text follows the voice.** Speech is sent a sentence at a time (Chrome cuts off long utterances; a long sentence breaks at a comma). Each word is shown as the voice reaches it, using its word-boundary events. A voice that sends no word events (or hasn't started within 1 s) gets the normal reading pace instead, but never more than the sentence being spoken ahead of it. A speech holds until its voice has finished. Titan's line works the same way, and his 3 s hold starts when he stops speaking.
  - **Stopping.** With voices on, Next or Space stops the voice and moves to the next speaker in one press. At Titan's line, the first press stops him and shows the whole line, and the second opens the verdict. Cancel, a new scene, leaving the room or the page, and the verdict all stop speech at once.
  - **When a voice fails.** A voice that hasn't started after 4.5 s (7 s for the first cloud voice of a visit, which has to connect), or that breaks off, is dropped. The sentence is tried once more in the next best voice, and after a second failure the speech carries on silently at reading pace. A cloud voice failing usually means the network, so all cloud voices step aside for the rest of the visit. Cloud voices are warmed up with a silent word while the panel takes their seats; the warm-up is cancelled as soon as real speech begins, so it never holds anything up.
  - **Privacy.** Edge's "Online (Natural)" voices are Microsoft's cloud voices, so the text being read (speeches, Titan's line) goes to Microsoft, as with any use of those voices in Edge. The other voices run on the device.
- **The evidence wall scales to fit.** On short screens (1280 × 720) three slips with their marks are taller than the column, so the wall scales down from its top right corner, to no less than 72 %, rather than run into the speech controls.

**Landing page**
- **Preview cards removed.** The landing has no "live panel preview" cards: the lit doorways show the panel instead.
- **The docket under the hero form.** On wide screens the form left a tall empty gap above the ground line, so a small "docket" slip sits there. It shows four sample cases one at a time: the title, then the score counting up and Titan's stamp. It goes round twice and then stops on the current case. Hovering or focusing it pauses the timer, and the four lamps let you pick a case. Once you type a title, a fifth lamp lights and the slip shows "Next case · yours" with "?/100" and "Awaiting verdict". The slip sits outside the page flow, pinned to the bottom of the text column, so it can never make the first screen taller. The hero measures the empty space under the form, including when the window is resized or zoomed, and shows the full slip if it fits, a compact one (one-line title, score beside the stamp) if only that fits, or none. It only appears in the side-by-side desktop layout (961 px and wider); on narrower screens the gap isn't there. With reduced motion it doesn't rotate or count; the lamps still switch cases. The scores are illustrations, not real verdicts.

**Performance**
- **The landing renders in stages.** Sections below the first screen render a moment after it, and the browser skips laying out offscreen sections until you scroll near them.
- **Animation code loads after the first paint** (Framer Motion's `LazyMotion`), and the two fonts are preloaded.
- **Keyframes inside CSS Modules are defined in the same file.** CSS Modules rename keyframes per file, so a module can't use one from `animations.css`. The spinner, the skeleton shimmer, the login shake and a few fade-ins had been silently not animating; each now has its own local copy.
- **One animation per element for looping light** (for example, each scallop of the string of lights shimmers, not each bulb). Two animations on the same property keep an element off the compositor, which cost about 10 Lighthouse points on mobile.

## AI provider notes

- **OpenRouter `openrouter/free` returned empty answers.** Most free models behind it are reasoning models that spent the whole token budget "thinking". Fixed by sending `reasoning: { enabled: false }`. Answers now come back normally.
- **Groq `openai/gpt-oss-120b`** is also a reasoning model; we send `reasoning_effort: "low"` so the answer fits.
- **Daily caps** per provider (`*_DAILY_CAP`) are counted in the database, because serverless instances do not share memory. A provider at its cap is skipped and the next one in the chain is used.
- One real debate was run end to end during the final checks: Valeria answered on Gemini and Titan judged on Groq.

## Checks we ran

All on the `ui-redesign` branch (and again after the `ui-polish` pass), in practice mode unless stated.

- **Build:** `npm run build` (client) passes.
- **Debates:** several practice debates back to back, including "Improve and re-run" (score shown as "+9 since your last run"), and one real debate with real providers.
- **Sideways scroll:** none on any screen at 360, 390, 414, 600, 768, 900, 1024, 1280, 1440 and 1920 px.
- **Speech fit:** a 96-word speech fits at 1280×720 (24 px), 1366×768 and 1920×1080 without shrinking; on phones the text steps down in size and then scrolls.
- **Keyboard:** the whole flow, including the room shortcuts. Reduced motion checked on the room and the verdict.
- **Titan's moment:** weighing for at least 2.5 s, then his line word by word and a 3 s hold, timed at 1600×770, 1440×900, 1280×720 and a 390 px phone, in Chrome and Edge. Also checked: Space (whole line, then the verdict), reduced motion (whole line, about 4 s), the column gliding with no jump (checked frame by frame), and lines that are long, empty or mention the score.
- **Voices:** a practice debate with voices on in Edge (natural voices) and Chrome (Windows voices, and the Google voices in a normal window), with every utterance forced to volume 0 by the test. Checked: the toggle (off by default, remembered), the words on screen matching the words spoken, Space stopping the voice and moving on, Titan's line in his voice with the 3 s hold after it, and a simulated cloud voice failure (the panel switches to the Windows voices and carries on).
- **Errors:** a second debate while one is running (409) closes the door and shows the message.
- **Project PDFs:** a 1-page and a 20-page proposal, a scanned PDF (refused: no text), a renamed text file (refused: not a PDF), a corrupt PDF, a file over 4 MB, an upload without logging in, and a dropped text file. A practice debate with a PDF and no stack, then "Improve and re-run" with the PDF removed and another uploaded. One real summary call (Groq, about 4 seconds for the 20-page PDF). Desktop, a 390 px phone and reduced motion.
- **Evidence wall:** full practice debates at 1600×770, 1440×900 and 1280×720 (slips, threads, statuses, dusk, rulings), a 390 px phone (Titan's corner and the line under each speech), reduced motion, and a saved debate in History. A stream test cuts tagged answers into random pieces (13 cases, 25 ways each) and checks that no part of a tag is ever shown.
- **Print:** checked as a PDF.
- **Secrets:** the client bundle and the git diff are searched for key prefixes before each commit.
- **Lighthouse on the landing page** (production build, `vite preview`):

| Mode | Performance | Accessibility | Best practices | SEO |
|---|---|---|---|---|
| Desktop | 98 to 100 | 100 | 100 | 100 |
| Mobile, CPU slowdown matched to this laptop (2×) | 98 to 100 | 100 | 100 | 100 |
| Mobile, Lighthouse default (4×) | 80 to 89 (84 to 87 after the polish pass) | 100 | 100 | 100 |

  The test laptop is an Intel i7-6600U from 2016 (Lighthouse benchmark index about 730). Lighthouse's default 4× mobile slowdown assumes a much faster machine, so on this laptop it simulates a phone slower than intended, and runs also vary a lot from one to the next. Run Lighthouse again on the deployed site from a recent computer for the numbers to report.

## Demo script

About three minutes.

1. **Landing page.** Let the doorways light up, hover one so the panelist speaks, type a title and watch the docket turn to "your case", then scroll through "How it works". Each panelist runs on a different free AI.
2. **Log in.** Use the demo account (or sign up live) and land on New debate.
3. **Start a debate.** Pick "Or start from an example" and press "Start the debate". The door opens and the panel takes their seats. (Or answer the questions yourself and upload a proposal PDF at Fox's question: open "What the panel took from it" to show what the panel will read.)
4. **Narrate the room.** (In Edge, press V first: the panel reads aloud.) Valeria argues for the idea, Fox attacks it, Jude checks it can be built, then they reply to each other. Point at Titan "listening" at the top right: each opening point is pinned to his evidence wall, and in the rebuttals a thread of light shows who concedes or challenges which exhibit, until one slip is left "Shaken". "Answered by …" shows which AI spoke. Space moves on, F is full screen.
5. **The verdict.** The lamps go out, the spotlight finds Titan, he weighs each exhibit and then says his verdict in a few sentences (no score yet). The sheet comes up, the score counts up and the stamp lands. Show the marking sheet, Titan's rulings on the three exhibits, the two columns and "How to improve".
6. **Improve and re-run.** Tick two improvements, press "Improve and re-run", add them, run again, and show "+N since your last run".
7. **History.** Search, open an old debate and show its transcript.
8. **Backup plan.** If the providers are slow, restart the server with `MOCK_AI=true`, or open a seeded debate from History.

## Known limits

- **Daily limits.** Five real debates per user per UTC day. The free provider quotas are small too: Gemini allows about 18 calls a day here, so Valeria often falls back to Groq later in the day.
- **One at a time.** A user can run one debate at a time.
- **PDFs.** Only PDFs with selectable text can be read (not scans), up to 4 MB, and only the first 60 pages. A long PDF is condensed into a brief of about 350 words, so small details deep inside it can be left out.
- **Evidence tags rely on the model.** A panelist that leaves out its tag gets a default move, which may not match exactly what it said.
- **Refreshing loses the live view.** Refreshing during a debate stops it; it shows as "Interrupted" in History.
- **Supabase sleeps.** Free projects pause after a week without activity (see [Deploy on Vercel](#deploy-on-vercel)).
- **Sound** is synthesised in the browser (no audio files) and is off by default.
- **Voices depend on the browser.** Edge has the natural-sounding voices. Chrome on Windows has older Windows voices plus Google voices that pause between sentences. Firefox and Safari use whatever the system offers.
- **Edge and the local API.** In local development the client (port 5173) calls the API on port 4000. Recent Edge versions may ask for permission to reach "apps and services on this device" before the first request; allow it. On Vercel the API is on the same address, so this doesn't come up.
- **It's an opinion.** The verdict is an AI opinion, and every verdict says so: always confirm with your supervisor.

## After the submission

The API keys and the database password were shared in the project brief, so treat them as public once the project is handed in:

1. **Rotate the three AI keys:**
   - Gemini: Google AI Studio.
   - Groq: GroqCloud console.
   - OpenRouter: Keys page.
2. **Reset the Supabase database password** (Project settings → Database), then update `DATABASE_URL`:
   - in `server/.env`, keeping `@` as `%40`;
   - in the Vercel server project.
3. **Keep `JWT_SECRET` different** in production from the local one.
4. **Never enable paid features**, spend management or add-ons on Vercel, Supabase or any AI provider.
