/* The Ask tab: a photo of the game screen (the + button) or a typed question → the app's own advice for the selected
   game. The thread lives in memory for this visit only, one per game; photos are never stored or sent anywhere. */
const ask = { threads: {}, lasts: {}, levels: {}, busy: false };
const askThread = () => (ask.threads[DATA.key] ||= []);
const monName = id => (byId.get(id) || {}).n || '?';
const moveName = i => MOVES[i] ? MOVES[i][0] : '?';
const storedBoss = () => { try { const v = localStorage.getItem('boss:' + DATA.key); return v === null ? -1 : +v; } catch (e) { return -1; } };
/* the boss the owner picked, else a guess from the team's levels (the team list keeps none, so they are estimated) */
const askBoss = () => Advise.nextBoss(DATA, { chosen: storedBoss(), levels: ask.levels[DATA.key] || Advise.teamLevels(DATA, [...party]) });
/* "it": the last Pokémon asked about in this game (move indexes belong to one game's move list) */
const lastOf = () => ask.lasts[DATA.key] || null;

function answerHtml(e, k) {
  const a = e.answer;
  const chips = [];
  if (e.read) chips.push(...e.read.map(([id, nick]) => `<span class="chip ghost">${esc(id != null ? monName(id) : nick)}${id != null && nick ? ` (${esc(nick)})` : id == null ? ' (?)' : ''}</span>`));
  if (e.cands && e.cands.length) chips.push(...e.cands.slice(0, 6).map(id => `<button class="chip" data-mon="${id}" aria-pressed="${id === e.mon}">${esc(monName(id))}</button>`));
  if (e.moves) chips.push(...[...e.moves, ...(e.newMove >= 0 ? [e.newMove] : [])].map(i => `<button class="chip ghost" data-move="${i}" title="Change">${esc(moveName(i))}${i === e.newMove ? ' · new' : ''}</button>`));
  const boss = a.kind === 'team' && e.boss >= 0 ? `<div class="ask-row"><button class="chip" data-boss="${e.boss}" aria-expanded="${!!e.choosing}">vs ${esc(DATA.bosses[e.boss][1])} ▾</button></div>` +
    (e.choosing ? `<select class="ask-boss" aria-label="Boss to prepare for">${DATA.bosses.map((b, i) => `<option value="${i}"${i === e.boss ? ' selected' : ''}>${esc(b[1])} · ${esc(b[2] || b[0])}</option>`).join('')}</select>` : '') : '';
  const follow = e.mon != null && a.kind === 'moves'
    ? `<div class="ask-follow"><button class="btn flat" data-follow="items">What should it hold?</button><button class="btn flat" data-follow="team">Is my team ready?</button></div>` : '';
  return `<section class="box ask-card" data-k="${k}">
    ${chips.length ? `<div class="ask-chips">${chips.join('')}</div>` : ''}${boss}
    <div class="ask-decision">${esc(a.decision)}</div>
    <ul class="ask-reasons">${a.reasons.map(r => `<li>${esc(r)}</li>`).join('')}</ul>
    ${a.later && a.later.length ? `<p class="note">Learns later: ${esc(a.later.join(', '))}.</p>` : ''}${follow}</section>`;
}
function pickHtml(e, k) {
  const mons = M.slice().sort((x, y) => (party.has(y.i) - party.has(x.i)) || x.n.localeCompare(y.n));
  const moves = MOVES.map((m, i) => [m[0], i]).sort((x, y) => x[0].localeCompare(y[0]));
  const sel = (name, chosen, label) => `<select name="${name}" aria-label="${label}"><option value="-1">—</option>${moves.map(([n, i]) => `<option value="${i}"${i === chosen ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
  return `<section class="box ask-card" data-k="${k}"><p class="note">${esc(e.text)}</p>${e.games ? '<div class="ask-row"><button class="btn flat" data-games>Change game</button></div>' : ''}<div class="ask-pick">
    <select name="mon" aria-label="Pokémon">${mons.map(m => `<option value="${m.i}"${m.i === e.mon ? ' selected' : ''}>${esc(m.n)}</option>`).join('')}</select>
    ${[0, 1, 2, 3].map(j => sel('m' + j, (e.moves || [])[j] ?? -1, 'Move ' + (j + 1))).join('')}
    <label class="note">New move (if it wants to learn one)</label>${sel('new', e.newMove ?? -1, 'New move')}
    <button class="btn" data-pick-go>Get advice</button></div></section>`;
}
function entryHtml(e, k) {
  if (e.kind === 'you') return `<div class="ask-you">${esc(e.text)}</div>`;
  if (e.kind === 'photo') return `<div class="ask-you photo"><img src="${e.url}" alt="Your photo"></div>`;
  if (e.kind === 'wait') return `<div class="ask-wait note" role="status">${esc(e.text)}</div>`;
  if (e.kind === 'bubble') return `<section class="box ask-card ask-bubble maybe"><p>${esc(e.text)}</p><p class="note">Assistant · May be wrong</p></section>`;
  if (e.kind === 'pick') return pickHtml(e, k);
  if (e.kind === 'which') return `<section class="box ask-card" data-k="${k}"><p class="note">Which Pokémon?</p><div class="ask-chips">${
    [...party].map(id => `<button class="chip" data-which="${id}">${esc(monName(id))}</button>`).join('') ||
    '<span class="note">Name it in your question, e.g. “what should Axew hold?”</span>'}</div></section>`;
  if (e.kind === 'info') return `<section class="box ask-card"><p>${esc(e.text)}</p>${e.games ? '<button class="btn flat" data-games>Change game</button>' : ''}</section>`;
  return answerHtml(e, k);
}
function renderAsk() {
  const t = askThread();
  $('view-ask').innerHTML = t.map(entryHtml).join('');
  // the example in the input is the only hint the tab needs (the owner's call)
  const first = byId.get([...party][0]) || M.find(m => m.n === 'Pikachu') || M[0];
  $('ask-text').placeholder = `What should ${first.n} hold?`;
  $('ask-send').disabled = ask.busy;
  requestAnimationFrame(() => window.scrollTo(0, document.documentElement.scrollHeight));
}
const askShow = () => { if (currentView === 'ask') renderAsk(); };
const askPush = e => { askThread().push(e); askShow(); return e; };
const askDrop = e => { const t = askThread(), i = t.indexOf(e); if (i >= 0) t.splice(i, 1); };

/* the move answer for a Pokémon and the moves shown, remembered as "it" for follow-ups */
function moveEntry(mon, moves, newMove, cands) {
  const m = byId.get(mon);
  ask.lasts[DATA.key] = { mon, moves, newMove };
  return { kind: 'answer', mon, moves, newMove, cands, answer: Advise.moves(DATA, { mon: m, moves, newMove, team: [...party], boss: askBoss() }) };
}
const itemsEntry = mon => ({ kind: 'answer', mon, answer: Advise.items(DATA, { mon: byId.get(mon), moves: lastOf() && lastOf().mon === mon ? lastOf().moves : [] }) });
const teamEntry = (team = [...party], boss = askBoss()) => ({ kind: 'answer', boss, team, answer: Advise.team(DATA, { team, caught: [...caught], boss }) });

/* A party screen: the names read, nicknames matched to Team (★) members missing from the photo, and the levels read
   for the next boss (a newer clue than an old boss choice, which is cleared). */
function partyEntry(p) {
  const missing = [...party].filter(id => !p.mons.includes(id));
  const matched = p.nicknames.length === missing.length;
  const read = [...p.mons.map(id => [id, null]), ...p.nicknames.map((n, i) => [matched ? missing[i] : null, n])];
  const team = read.map(([id]) => id).filter(id => id != null);
  if (p.levels.length) ask.levels[DATA.key] = p.levels;
  try { localStorage.removeItem('boss:' + DATA.key); } catch (e) {}
  return { ...teamEntry(team, askBoss()), read };
}

async function askPhoto(file) {
  if (ask.busy) return;
  ask.busy = true;
  // a small copy for the thread: a full-size photo takes ~100 MB of memory once drawn
  let thumb = null;
  try { thumb = await Photo.shrink(file, 480); } catch (e) {}
  if (thumb) askPush({ kind: 'photo', url: thumb });
  const wait = askPush({ kind: 'wait', text: 'Reading the photo…' });
  let lines = null, why = '';
  if (Photo.broken) why = 'Photo reading stopped working on this phone. Pick the Pokémon and its moves instead:';
  else try { lines = await Photo.read(file); } catch (err) { why = (err && err.message ? err.message + ' ' : '') + 'Pick the Pokémon and its moves instead:'; }
  askDrop(wait);
  ask.busy = false;
  if (!lines) return askPush({ kind: 'pick', text: why, mon: lastOf() ? lastOf().mon : [...party][0] });
  const r = Read.moveScreen(DATA, lines);
  const all = r.newMove >= 0 ? [...r.moves, r.newMove] : r.moves;
  const pickFrom = text => askPush({ kind: 'pick', text, moves: r.moves, newMove: r.newMove, mon: (Read.guessMons(DATA, all, { team: [...party], lines })[0]) ?? [...party][0] });
  const screen = Read.looksLikeMoveScreen(lines);
  const p = Read.partyScreen(DATA, lines);
  if (all.length < 3 && p.mons.length + p.nicknames.length >= 3) return askPush(partyEntry(p));
  // names this game doesn't have, or a move screen where little matched: probably another game's photo
  if (r.foreign.length || (screen && all.length < 3))
    return askPush({ kind: 'pick', games: true, moves: r.moves, newMove: r.newMove, mon: (all.length ? Read.guessMons(DATA, all, { team: [...party], lines })[0] : null) ?? [...party][0],
      text: `Some of these moves don't match ${DATA.name}${r.foreign.length ? ` (${r.foreign.slice(0, 3).join(', ')} ${r.foreign.length > 1 ? 'are' : 'is'} not in this game)` : ''}. Check the game, or fix the moves below:` });
  // a menu, a blurry photo, or only the new move: too little to advise on
  if (all.length < 3) return pickFrom(all.length ? 'I could only read part of this screen. Fill in the rest:' : 'I couldn’t read any moves in this photo. Pick the Pokémon and its moves instead:');
  const cands = Read.guessMons(DATA, all, { team: [...party], lines });
  if (!cands.length) return askPush({ kind: 'pick', text: 'No Pokémon in this game learns all of those moves. Check them below:', moves: r.moves, newMove: r.newMove });
  try { askPush(moveEntry(cands[0], r.moves, r.newMove, cands)); }
  catch (err) { pickFrom('Something went wrong with these moves. Check them below:'); }
}

async function askText(text) {
  if (!text.trim() || ask.busy) return;
  askPush({ kind: 'you', text });
  const r = Advise.route(DATA, text, { lastMon: lastOf() ? lastOf().mon : null });
  if (r.kind === 'which') return askPush({ kind: 'which', for: /hold|item/i.test(text) ? 'items' : 'moves' });
  if (r.kind === 'items') return askPush(itemsEntry(r.mon));
  if (r.kind === 'team') { if (r.boss >= 0) store('boss:' + DATA.key, String(r.boss)); return askPush(teamEntry()); }
  if (r.kind === 'moves') {
    if (lastOf() && lastOf().mon === r.mon) return askPush(moveEntry(r.mon, lastOf().moves, lastOf().newMove, null));
    return askPush({ kind: 'info', text: `Add a photo of ${monName(r.mon)}'s moves with + and I'll tell you what to keep.` });
  }
  if (!Model.ready()) return askPush({ kind: 'info', text: 'I can answer questions about moves, items or your team. For anything else, download the assistant in Options → Assistant.' });
  ask.busy = true;
  const wait = askPush({ kind: 'wait', text: 'Thinking…' });
  const last = askThread().slice().reverse().find(e => e.kind === 'answer');
  let reply;
  try { reply = await Model.ask(Advise.facts(DATA, last ? last.answer : null, { mon: r.mon, team: [...party], boss: askBoss() }), text); }
  catch (err) { reply = null; }
  askDrop(wait);
  ask.busy = false;
  askPush(reply ? { kind: 'bubble', text: reply } : { kind: 'info', text: 'The assistant could not answer just now. The app’s own answers still work.' });
}

function askSend() { const t = $('ask-text').value; $('ask-text').value = ''; askText(t); }
$('ask-send').onclick = askSend;
$('ask-text').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); askSend(); } });
$('ask-text').addEventListener('focus', ride);
$('ask-text').addEventListener('blur', () => setTimeout(ride, 60));
$('ask-file').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) askPhoto(f); });
$('view-ask').addEventListener('click', e => {
  const card = e.target.closest('[data-k]'), entry = card ? askThread()[+card.dataset.k] : null;
  const b = e.target.closest('button');
  if (!b) return;
  if (b.hasAttribute('data-games')) return go('games');
  if (b.dataset.which) { const id = +b.dataset.which; const kind = entry && entry.for; const L = lastOf(); return askPush(kind === 'moves' && !(L && L.mon === id) ? { kind: 'info', text: `Add a photo of ${monName(id)}'s moves with + and I'll tell you what to keep.` } : kind === 'moves' ? moveEntry(id, L.moves, L.newMove, null) : itemsEntry(id)); }
  if (!entry) return;
  if (b.dataset.mon) { Object.assign(entry, moveEntry(+b.dataset.mon, entry.moves, entry.newMove, entry.cands)); return askShow(); }
  if (b.dataset.move) { askPush({ kind: 'pick', text: 'Fix the Pokémon or moves, then ask again:', mon: entry.mon, moves: entry.moves, newMove: entry.newMove }); return; }
  if (b.dataset.follow === 'items') return askPush(itemsEntry(entry.mon));
  if (b.dataset.follow === 'team') return askPush(teamEntry());
  if (b.dataset.boss !== undefined) { entry.choosing = !entry.choosing; return askShow(); }
  if (b.hasAttribute('data-pick-go')) {
    const v = n => +card.querySelector(`select[name="${n}"]`).value;
    const moves = [v('m0'), v('m1'), v('m2'), v('m3')].filter(i => i >= 0);
    if (!moves.length) return;
    askPush(moveEntry(v('mon'), moves, v('new'), null));
  }
});
$('view-ask').addEventListener('change', e => {
  if (!e.target.classList.contains('ask-boss')) return;
  const card = e.target.closest('[data-k]'), entry = askThread()[+card.dataset.k];
  store('boss:' + DATA.key, e.target.value);
  Object.assign(entry, teamEntry(entry.team || [...party], +e.target.value), { choosing: false });
  askShow();
});
/* the claude.ai copy cannot load the photo reader or the model */
if (INLINE) $('tab-ask').hidden = true;
