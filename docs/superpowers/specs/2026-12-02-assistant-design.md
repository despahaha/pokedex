# On-device assistant — design

Status: draft for the owner's approval (2026-12-02)

## Why

While playing, the owner photographs the game screen and asks an AI three kinds of questions:

1. **Moves** — "should Axew learn Dragon Dance, and what should it forget?" (the "Should a move be deleted and replaced with…?" screen, or the move list).
2. **Items** — "what should this Pokémon hold?"
3. **Team** — "which Pokémon should I prioritise or swap into my team?"

Today they send the photo to a general chat app (Gemini). They want this inside the Pokédex, running **on the phone itself** (no paid service, no key, works for friends), with a **"+" button** that opens recent photos or the camera, like Claude and Gemini do.

Answers in **English** are fine (the owner reads English well); stability matters more than Vietnamese.

## Goals

- Answer the three question kinds for the **selected game**, using that game's own rules and data (types, moves, generation rules, bosses).
- Take a **photo** as the question's input; the owner never has to type a move list.
- Run entirely on the phone after a one-time download; photos never leave the phone.
- Still give the right advice on phones that cannot run the chat model (friends' older iPhones): the advice comes from the app, the model only words it.
- Fit the existing app: same look, English UI, per-game storage, offline-first PWA.

## Non-goals (for this version)

- A cloud AI, an API key, or any server.
- Answers in Vietnamese.
- Where to find an item in the game (the data has no item locations).
- Reading screens other than: the move-replace screen, the move list on the summary screen, and the party screen.
- Open-ended strategy chat ("how do I beat the Elite Four?") beyond what the three advisors cover. Free questions are allowed but answered from the facts the app has, and marked as possibly wrong.

## Anti-goals (would be a failure even if it "works")

- The model **inventing** facts (wrong move effects, made-up terms) presented as the app's advice. Round 1 of the test showed small models do exactly this when asked to explain on their own.
- Forcing a large download on everyone: the model is opt-in.
- Breaking or slowing the existing app, its offline use, or its storage.
- Keeping or uploading the owner's photos.

## Constraints

- Static site on GitHub Pages (`despahaha.github.io/pokedex/`), no server, no secrets. Official sprites stay hot-linked, never committed.
- Target phone: iPhone 16 Pro Max, iOS 27.2.1, Safari and home-screen web app. WebGPU limits seen: maxBuffer 1024 MB, shader-f16 available.
- Measured on that phone (throwaway page `lab/`, 2026-12-02):

  | Model (WebLLM 0.2.88, q4f16, context 2048) | Result |
  |---|---|
  | Gemma 3 1B | crashed (page killed) |
  | **Llama 3.2 1B** | **ran both rounds** · 35–39 tokens/s · first words 2.6–3.7 s · 7 s to load from the phone |
  | Qwen 2.5 0.5B (q4f32) | ran, but only copies the prompt |
  | Qwen 2.5 1.5B | ran in round 1 (19 tokens/s), crashed in round 2: not reliable |
  | Qwen 3.5 2B, Llama 3.2 3B, Qwen 2.5 3B | crashed |

  Text reading (PaddleOCR PP-OCRv4 in the browser): all 5 moves read from both sample photos, 0.6 s per photo after a 5.6 s first load. A full-size iPhone photo ran it out of memory until the photo was shrunk to 1280 px.
- When asked to explain on its own, the model made things up (round 1). When handed the app's decision and reasons, it retold them correctly once (round 2) but invented wrong reasons the next time ("Dragon Dance … will make Axew more likely to be knocked out", photo test). **Its wording of the app's advice cannot be trusted.**
- The reader and the model fit in memory together on this phone: model loaded, then a photo picked and read, then the question answered (2.7 s to first words, 37 tokens/s), no crash.
- Work follows the project's habits: TDD, Playwright end-to-end tests, commits on `main` with the attribution lines, English UI.

## Approaches considered

1. **App decides and writes the answer; the small model only takes follow-up questions (chosen).** The app reads the photo, works out the decision and writes the answer in plain sentences itself. Llama 3.2 1B is optional and answers typed follow-ups from the same facts, marked "May be wrong". Right advice on every phone, and the model never speaks for the app. (Started as "the model words the app's answer"; dropped after the photo test above.)
2. **Model decides from the facts.** Simpler code, but the test showed 1B–1.5B models reason badly and the larger ones crash on this phone.
3. **Vision model reads the photo directly** (e.g. Phi-3.5-vision, ~4 GB). Too heavy for Safari, and reads text worse than the OCR.

## Design

### 1. Where it lives: an "Ask" tab

- A sixth tab, **Ask**, after Team. (Owner's call: a "+" composer like chat apps; tab placement is the designer's call.)
- In Ask, the bottom bar's search field becomes the **composer**: a round **"+"** button on the left, a text field ("Ask about a move, item or team…"), and a send button.
- **"+"** opens iOS's own picker (`<input type="file" accept="image/*">`): Photo Library (recent photos first) and Take Photo. A web page cannot show its own strip of recent photos; this is the closest iOS allows.
- The thread shows the photo thumbnail, then an answer card:
  - a one-line **decision** in bold (e.g. "Learn Dragon Dance · forget Scary Face"),
  - the app's reasons as two to four short sentences (always written by the app, with or without the model),
  - chips for what the app read (moves, Pokémon); tapping a chip lets the owner correct it, and the answer is redone,
  - follow-up chips ("What should it hold?", "Is my team ready?"); typed follow-ups the app cannot route go to the model, whose reply is shown in a separate bubble marked "May be wrong".
- The thread is kept per game in memory only for the session (not stored); photos are never stored.

### 2. Reading the photo

- Shrink to 1280 px on the long side, then PaddleOCR (PP-OCRv4 detection + recognition) in the browser.
  - Glue code bundled into the repo (as in `lab/ocr.js`, ~117 KB). The heavy parts load from jsDelivr at pinned versions: `onnxruntime-web@1.31.1` (wasm), `@techstark/opencv-js@4.9.0-release.3`, `@gutenye/ocr-models@1.4.2`. About 40 MB on the first photo, then cached.
- **Matching** uses the game's own names: every line is compared with the selected game's move names (and Pokémon names) allowing small reading errors; overlapping readings keep the closest, then the longest (lab already does this: no false "Withdraw"/"Rain Dance").
- **Which screen**:
  - move-replace: a line like "…replaced with X?" (Gen V wording), or 5 moves read → the fifth is the new one;
  - move list: 4 moves;
  - party: several Pokémon names with "Lv" numbers. *No sample photo yet, and the party screen shows nicknames, not species: this reader is built last, once the owner sends a party photo; until then the team comes from the Team list (★).*
  Other games' wordings are added as sample photos come in; matching by names already works whatever the layout.
- **Which Pokémon**: its name if read; otherwise the team (★) members who can learn all the moves read; otherwise everyone who can; one candidate is picked and the rest are offered as chips.
- **When reading fails** (nothing matched, or the reader cannot run on that phone): the card offers pickers for the Pokémon and its moves, filled from the game's data. A fallback only; the normal path never asks for typing. *(Designer's call.)*

### 2b. Typed questions *(designer's call)*

- The app reads typed questions itself, without the model: a Pokémon name from the game (or "it" = the last photo's Pokémon) plus words such as learn/forget/move → Moves; hold/item → Items; team/swap/replace/who → Team. The matching advisor answers, so phones without the model still get the app's answer.
- After a move answer, the card offers "What should it hold?" and "Is my team ready?" chips, which run those advisors for the same Pokémon. This is how Items is reached without typing.
- Anything the app cannot route goes to the model as a free question (marked "May be wrong"); without the model the card says what the app can answer.

### 3. The advisors (plain functions, fully tested, no model)

All three return `{ decision, reasons[], facts }`: `decision` is one short line, `reasons` are plain English sentences the app writes itself, `facts` is the context a follow-up question may use.

**a. Moves.** Each move gets a score:
- damaging: power × accuracy, ×1.5 for same type, scaled by whether it uses the Pokémon's better attacking stat (physical/special per the game's generation: before Gen IV by type), plus a bonus if it hits the next boss super-effectively, and a penalty for moves the team already covers;
- status: from the move's real effect data (PokeAPI `move_meta` and stat changes, added to the build): raising its own better attacking stat or Speed scores high; lowering the foe's stats scores low; sleep/paralysis medium; healing medium; False Swipe gets a "catching" note.
- A new move is learned only if it beats the weakest current move; otherwise "do not learn". The reasons name the new move's value, the weakest move and why, and the strongest move to keep. Moves learned later by level are noted ("Outrage at Lv 56").
- Lab check: both sample photos give the same conclusions as Gemini did (learn Dragon Dance and forget Scary Face; do not learn Taunt).

**b. Items.** A short hand-written list of held items in `src/items.py`: each with the generations it exists in and one plain sentence of what it does, written by us (no copied text). Rules pick two or three:
- the type-boosting item for the Pokémon's best same-type attack (Dragon Fang, Charcoal, …);
- Eviolite (Gen V+) if it can still evolve; Leftovers for slower, bulky ones; Lucky Egg while levelling; Everstone when it learns a wanted move earlier before evolving; Soothe Bell for friendship evolutions.
- Red/Blue/Yellow: "This game has no held items."
- No "where to find it".

**c. Team.**
- The team comes from a party photo (names and levels) or, without one, from the app's Team list (★).
- **Next boss**: the first boss in story order whose strongest Pokémon is above the team's highest level; the owner can tap to change it, and the choice is remembered per game.
- Looks at what the team lacks against that boss (types the boss uses that nobody resists or hits hard).
- Candidates come from the caught list (✔) first, then Pokémon catchable in this game, ranked by advantage against the boss, base stats and how easy they are to get.
- Answer: "Swap X for Y", or "Your team is fine for <boss>", with reasons.

### 4. The model

- **Llama 3.2 1B Instruct** (`Llama-3.2-1B-Instruct-q4f16_1-MLC`) through WebLLM 0.2.88, conversation memory 2048, temperature ~0.4, at most ~160 tokens.
- Used only for typed questions the app cannot route itself, with a "facts only" prompt holding the current context (the last photo's Pokémon and moves, the app's decision and reasons, the team, the next boss). Its reply is marked "May be wrong" and never replaces the app's answer.
- Clean the output (the model sometimes adds tags such as `<item>`).
- If iOS takes the graphics memory back: reload the model from the phone's copy and retry once; if that fails, show the app's reasons instead. The answer never depends on the model working.
- Memory: the reader and the model stay loaded together (tested on the phone, see Constraints). The reload-and-retry below stays as a safety net.
- Phones nobody has tested *(designer's call)*: the download is offered only with WebGPU and shader-f16. Before loading the model the app writes a "loading" mark; if the page dies and comes back with the mark still there, the assistant switches itself off on that phone and says so (the app's answers keep working). The same guard protects the reader.
- Model files come from Hugging Face (`mlc-ai`) and WebLLM's library files from GitHub raw, as in the lab.

### 5. Download and settings

- In **More → Assistant**: whether this phone can run it (WebGPU check), **Download assistant (~0.7 GB, Wi-Fi recommended)**, progress, **Remove**, and a note that the home-screen app and Safari keep separate copies.
- Until downloaded, Ask still works fully for photos and routed questions; only free follow-ups need the model.
- "Built with Llama" shown in the Assistant section (Llama 3.2 Community License).

### 6. Build data to add

- Per game: move effect data (`move_meta`, `move_meta_stat_changes`, flags), so status moves are judged by their real effect for that generation where PokeAPI has it.
- `src/items.py` (hand-written held items with generations and our own one-line effects).
- `fetch_data.sh` gets the extra CSVs.

### 7. Tests

- Advisor tests (pure functions) per game rule: STAB, physical/special split before Gen IV, "do not learn", status moves, items per generation, no items in Gen I, next-boss choice.
- Matching tests from **recorded OCR lines** of the owner's sample photos (the text, not the photos), including the "Withdraw"/"Rain Dance" trap. Recorded with PaddleOCR on 2026-12-02 (White, Axew):
  - Photo A (move-replace, new move Dragon Dance → expect "learn Dragon Dance, forget Scary Face"):
    `Should a move be deleted and` · `replaced with Dragon Dance?` · `Scary Face Slash` · `UPP10/10 NORMALPP19/20` · `False Swipe Dragon Cla` · `MALPP40/40 DRAGONPP9/15` · `Dragon Dance`
  - Photo B (move-replace, dark photo, new move Taunt in the fifth box → expect "do not learn Taunt"):
    `Dragon Dance Slash` · `PP19/20 SRL PP20/20` · `False Swipe Dragon Claw` · `PP40/40 DRAGON PP14/15` · `Taunt`
- Playwright: Ask tab and composer, "+" opens a file input, an answer card from a stubbed reader and stubbed model, fallback without a model, corrections via chips, nothing else in the app changes.
- Real-phone check by the owner: OCR + model in Safari and in the home-screen app.

### 8. Clean-up

- `lab/` stays until the Ask tab ships, then is removed.

## Left to the builder

Exact scoring weights; the text of the reasons; the next-boss rule's details; the other games' move-replace wordings; how the thread looks beyond the parts above; how to split the work into steps.
