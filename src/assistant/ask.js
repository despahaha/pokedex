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

/* the kinds of question the app answers itself (understand.js picks one), with their labels on the card */
const KINDS_ASKED = ['team_rate', 'team_fit', 'worth', 'boss', 'level', 'move', 'moveset', 'item', 'catch', 'evolve', 'matchup', 'info', 'transfer', 'itemwhere'];
const KIND_LABEL = new Proxy({}, { get: (_, k) => typeof k === 'string' && KINDS_ASKED.includes(k) ? t('kind.' + k) : undefined, has: (_, k) => KINDS_ASKED.includes(k),
  ownKeys: () => KINDS_ASKED, getOwnPropertyDescriptor: (_, k) => KINDS_ASKED.includes(k) ? { enumerable: true, configurable: true } : undefined });
const NEEDS_MON = new Set(['worth', 'move', 'moveset', 'item', 'evolve', 'info']);
/* follow-up buttons under an answer: [kind to ask next, label] */
const FOLLOW = { catch: [['worth', 'f.worth'], ['team_fit', 'f.fit']], worth: [['team_fit', 'f.fit'], ['catch', 'f.where']],
  team_rate: [['team_fit', 'f.add']], team_fit: [['catch', 'f.where'], ['worth', 'f.worth']],
  evolve: [['worth', 'f.worth']], boss: [['team_rate', 'f.rate']], item: [['evolve', 'f.evolve']],
  moveset: [['item', 'f.hold'], ['evolve', 'f.evolve']], transfer: [['worth', 'f.worth'], ['evolve', 'f.evolve']] };
/* the cross-game table for "bring it from another game": built in (claude.ai copy) or fetched once, kept offline */
let WHERE = null, WHERE_LOAD = null;
function loadWhere() {
  if (WHERE) return Promise.resolve(WHERE);
  if (typeof WHERE_INLINE !== 'undefined' && WHERE_INLINE) return Promise.resolve(WHERE = WHERE_INLINE);
  if (typeof WHERE_FILE === 'undefined' || !WHERE_FILE) return Promise.resolve(null);
  return WHERE_LOAD = WHERE_LOAD || fetch(WHERE_FILE).then(r => r.ok ? r.json() : null).then(j => (WHERE = j))
    .catch(() => null).finally(() => { if (!WHERE) WHERE_LOAD = null; });
}
/* where to get the important items, one file per game: built in for the claude.ai copy's game, else fetched once and kept */
let ITEMS_FOR = {}, ITEMS_LOAD = {};
function loadItems() {
  const key = DATA.key;
  if (ITEMS_FOR[key]) return Promise.resolve(ITEMS_FOR[key]);
  if (typeof ITEMS_INLINE !== 'undefined' && ITEMS_INLINE && ITEMS_INLINE.key === key) return Promise.resolve(ITEMS_FOR[key] = ITEMS_INLINE);
  const g = typeof gameOf === 'function' && gameOf(key);
  if (!g || !g.items) return Promise.resolve(null);
  return ITEMS_LOAD[key] = ITEMS_LOAD[key] || fetch('data/' + g.items).then(r => r.ok ? r.json() : null).then(j => (ITEMS_FOR[key] = j))
    .catch(() => null).finally(() => { if (!ITEMS_FOR[key]) delete ITEMS_LOAD[key]; });
}

function answerHtml(e, k) {
  const a = e.answer;
  const chips = [];
  if (e.read) chips.push(...e.read.map(([id, nick]) => `<span class="chip ghost">${esc(id != null ? monName(id) : nick)}${id != null && nick ? ` (${esc(nick)})` : id == null ? ' (?)' : ''}</span>`));
  // the candidates and the moves read wait behind "Sửa" (the owner: the card should show the answer, not the photo again)
  if (e.editing && e.cands && e.cands.length) chips.push(...e.cands.slice(0, 6).map(id => `<button class="chip" data-mon="${id}" aria-pressed="${id === e.mon}">${esc(monName(id))}</button>`));
  if (e.editing && e.moves) chips.push(...[...e.moves, ...(e.newMove >= 0 ? [e.newMove] : [])].map(i => `<button class="chip ghost" data-move="${i}" title="${t('ask.fix')}">${esc(moveName(i))}${i === e.newMove ? t('ask.newTag') : ''}</button>`));
  const boss = ['team', 'team_rate', 'team_fit'].includes(a.kind) && e.boss >= 0 ? `<div class="ask-row"><button class="chip" data-boss="${e.boss}" aria-expanded="${!!e.choosing}">vs ${esc(DATA.bosses[e.boss][1])} ▾</button></div>` +
    (e.choosing ? `<select class="ask-boss" aria-label="${t('ask.bossPick')}">${DATA.bosses.map((b, i) => `<option value="${i}"${i === e.boss ? ' selected' : ''}>${esc(b[1])} · ${esc(b[2] ? bossWhere(b[2]) : bossGroup(b[0]))}</option>`).join('')}</select>` : '') : '';
  const follow = e.mon != null && a.kind === 'moves'
    ? `<div class="ask-follow"><button class="btn flat" data-follow="items">${t('f.hold')}</button><button class="btn flat" data-follow="team">${t('f.ready')}</button></div>`
    : e.akind && FOLLOW[e.akind] ? `<div class="ask-follow">${FOLLOW[e.akind].filter(() => e.mon != null || ['team_rate', 'boss'].includes(e.akind)).map(([kk, label]) => `<button class="btn flat" data-follow="${kk}">${esc(t(label))}</button>`).join('')}</div>` : '';
  // what the app understood, with a one-tap correction
  const edit = a.kind === 'moves' && e.mon != null ? `<button class="linkbtn" data-edit aria-expanded="${!!e.editing}">${t('ask.edit')}</button>` : '';
  const notThis = e.akind ? `<button class="linkbtn" data-not-this aria-expanded="${!!e.notThis}">${t('ask.notThis')}</button>` : '';
  const label = e.akind ? understoodText(e.akind, e.parse, e.mon) : edit ? KIND_LABEL.move + ' · ' + monName(e.mon) : '';
  const head = label ? `<div class="ask-head"><span class="ask-understood">${esc(label)}</span><span class="ask-links">${edit}${notThis}</span></div>`
    + (e.notThis ? otherKinds(e) : '') : '';
  return `<section class="box ask-card" data-k="${k}">${head}
    ${chips.length ? `<div class="ask-chips">${chips.join('')}</div>` : ''}
    <div class="ask-decision">${esc(a.decision)}</div>
    <ul class="ask-reasons">${a.reasons.map(reasonHtml).join('')}</ul>
    ${a.later && a.later.length ? `<p class="note">${esc(t('ask.later', { x: a.later.join(', ') }))}</p>` : ''}${boss}${follow}</section>`;
}
/* "Không phải ý này?": the few likely kinds first, then "Khác…" for all of them */
function otherKinds(e) {
  const others = Object.keys(KIND_LABEL).filter(kk => kk !== e.akind);
  if (e.allKinds) return kindButtons(others);
  let likely = ((e.parse && e.parse.choices) || []).filter(kk => others.includes(kk)).slice(0, 4);
  if (!likely.length) likely = ['team_rate', 'catch', 'item', 'evolve'].filter(kk => others.includes(kk));
  return kindButtons(likely).replace(/<\/div>$/, `<button class="chip ghost" data-more>${t('ask.more')}</button></div>`);
}
/* "👍 Mạnh khi gặp: …" → the icon, then the label in bold */
function reasonHtml(r) {
  const m = /^(\S+) ([^:]{2,20}): (.+)$/.exec(r);
  return m && !/[A-Za-z0-9]/.test(m[1]) ? `<li class="ask-line"><span aria-hidden="true">${esc(m[1])}</span> <b>${esc(m[2])}:</b> ${esc(m[3])}</li>` : `<li>${esc(r)}</li>`;
}
const kindButtons = kinds => `<div class="ask-chips">${kinds.map(kk => `<button class="chip" data-kind="${kk}">${esc(KIND_LABEL[kk])}</button>`).join('')}</div>`;
/* "Hợp đội · Krookodile": the kind and the names it was answered for */
function understoodText(kind, p, mon) {
  const parts = [];
  const m = mon ?? p.mon;
  if (m != null && kind !== 'team_rate' && !(kind === 'catch' && p.place >= 0 && p.mon == null)) parts.push(monName(m));
  if (kind === 'worth' || kind === 'matchup') { const o = p.mons.find(x => x !== m); if (o != null) parts.push(monName(o)); }
  if (['boss', 'level', 'team_rate', 'team_fit'].includes(kind) && p.boss >= 0) parts.push(DATA.bosses[p.boss][1]);
  if (kind === 'catch' && p.place >= 0 && p.mon == null) parts.push(LOCS[p.place]);
  if (kind === 'matchup' && m == null && p.type >= 0) parts.push(typeName(T[p.type]));
  if (['move', 'info'].includes(kind) && p.move >= 0) parts.push(moveName(p.move));
  if (kind === 'itemwhere' && p.items && p.items.length) parts.push(ItemWhere.label(DATA, p.items[0]) + (p.items.length > 1 ? '…' : ''));
  return [KIND_LABEL[kind], ...parts].join(' · ');
}
function pickHtml(e, k) {
  const mons = M.slice().sort((x, y) => (party.has(y.i) - party.has(x.i)) || x.n.localeCompare(y.n));
  const moves = MOVES.map((m, i) => [m[0], i]).sort((x, y) => x[0].localeCompare(y[0]));
  const sel = (name, chosen, label) => `<select name="${name}" aria-label="${label}"><option value="-1">—</option>${moves.map(([n, i]) => `<option value="${i}"${i === chosen ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
  return `<section class="box ask-card" data-k="${k}"><p class="note">${esc(e.text)}</p>${e.switchTo ? `<div class="ask-chips">${e.switchTo.map(g => `<button class="chip" data-switch="${g}">${esc(t('ask.switchTo', { game: gameOf(g).n }))}</button>`).join('')}</div>` : ''}${e.games ? `<div class="ask-row"><button class="btn flat" data-games>${t('ask.changeGame')}</button></div>` : ''}<div class="ask-pick">
    <select name="mon" aria-label="Pokémon">${mons.map(m => `<option value="${m.i}"${m.i === e.mon ? ' selected' : ''}>${esc(m.n)}</option>`).join('')}</select>
    ${[0, 1, 2, 3].map(j => sel('m' + j, (e.moves || [])[j] ?? -1, t('ask.moveN', { n: j + 1 }))).join('')}
    <label class="note">${t('ask.newMove')}</label>${sel('new', e.newMove ?? -1, t('ask.newMoveLabel'))}
    <button class="btn" data-pick-go>${t('ask.go')}</button></div></section>`;
}
/* a card is drawn in the language it was written in */
function entryHtml(e, k) {
  const now = I18n.lang;
  I18n.lang = e.lang || now;
  try { return drawEntry(e, k); } finally { I18n.lang = now; }
}
function drawEntry(e, k) {
  if (e.kind === 'you') return `<div class="ask-you">${esc(e.text)}</div>`;
  if (e.kind === 'photo') return `<div class="ask-you photo"><img src="${e.url}" alt="${t('ask.yourPhoto')}"></div>`;
  if (e.kind === 'wait') return `<div class="ask-wait note" role="status">${esc(e.text)}</div>`;
  if (e.kind === 'bubble') return `<section class="box ask-card ask-bubble maybe"><p>${esc(e.text)}</p><p class="note">${t('ask.bubble')}</p></section>`;
  if (e.kind === 'pick') return pickHtml(e, k);
  if (e.kind === 'which') return `<section class="box ask-card" data-k="${k}"><p class="note">${t('ask.which')}</p><div class="ask-chips">${
    [...party].map(id => `<button class="chip" data-which="${id}">${esc(monName(id))}</button>`).join('') ||
    `<span class="note">${t('ask.whichHint')}</span>`}</div></section>`;
  if (e.kind === 'didyoumean') return `<section class="box ask-card" data-k="${k}"><p class="note">${esc(e.text || t('ask.didYouMean'))}</p>${kindButtons(e.choices)}</section>`;
  if (e.kind === 'info') return `<section class="box ask-card" data-k="${k}"><p>${esc(e.text)}</p>${e.switchTo ? `<div class="ask-chips">${e.switchTo.map(g => `<button class="chip" data-switch="${g}">${esc(t('ask.switchTo', { game: gameOf(g).n }))}</button>`).join('')}</div>` : ''}${e.games ? `<button class="btn flat" data-games>${t('ask.changeGame')}</button>` : ''}</section>`;
  return answerHtml(e, k);
}
function renderAsk() {
  const thread = askThread();
  $('view-ask').innerHTML = thread.map(entryHtml).join('');
  // the example in the input is the only hint the tab needs (the owner's call)
  const first = byId.get([...party][0]) || M.find(m => m.n === 'Pikachu') || M[0];
  $('ask-text').placeholder = t('ask.phName', { name: first.n });
  $('ask-send').disabled = ask.busy;
  // the newest answer in view: the page scrolls on a phone, the Ask pane itself on a desktop
  requestAnimationFrame(() => { window.scrollTo(0, document.documentElement.scrollHeight); $('view-ask').scrollTop = $('view-ask').scrollHeight; });
}
const askShow = () => { if (currentView === 'ask') renderAsk(); };
const askPush = e => { e.lang = e.lang || I18n.lang; askThread().push(e); askShow(); return e; };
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
  const wait = askPush({ kind: 'wait', text: t('ask.reading') });
  let lines = null, why = '';
  if (Photo.broken) why = t('ask.broken');
  else try { lines = await Photo.read(file); } catch (err) { why = t('ask.unreadable'); }
  // a screen from another generation (Gen III "KNOWN MOVES" while White is selected), or of this generation that fits no
  // Pokémon here (FireRed's photo while Emerald is selected): offer the games it fits
  const gen = lines ? Read.screenGen(lines) : 0;
  const here = lines ? Read.moveScreen(DATA, lines) : null, hereAll = here ? (here.newMove >= 0 ? [...here.moves, here.newMove] : here.moves) : [];
  const fits = gen && (gen !== DATA.gen || !Read.guessMons(DATA, hereAll, { lines }).length) ? await otherGames(lines, gen) : [];
  askDrop(wait);
  ask.busy = false;
  if (!lines) return askPush({ kind: 'pick', text: why, mon: lastOf() ? lastOf().mon : [...party][0] });
  if (fits.length) return askPush({ kind: 'pick', switchTo: fits, lines, moves: here.moves, newMove: here.newMove, mon: Read.guessMons(DATA, hereAll, { team: [...party], lines })[0] ?? [...party][0],
    text: t('ask.looksLike', { games: I18n.list(fits.map(k => gameOf(k).n)), game: gameOf(DATA.key).n }) });
  answerLines(lines);
}
/* the games of generation `gen` (other than the selected one) where a Pokémon learns the moves read */
async function otherGames(lines, gen) {
  const out = [];
  for (const g of GAMES.filter(g => g.gen === gen && g.k !== DATA.key)) {
    try {
      const D = await loadGame(g.k), r = Read.moveScreen(D, lines), all = r.newMove >= 0 ? [...r.moves, r.newMove] : r.moves;
      if (all.length >= 3 && Read.guessMons(D, all, { lines }).length) out.push(g.k);
    } catch (e) {}     // offline and not downloaded yet: skip it
  }
  return out;
}
/* the answer for the text read from a photo, in the selected game */
function answerLines(lines) {
  const r = Read.moveScreen(DATA, lines);
  const all = r.newMove >= 0 ? [...r.moves, r.newMove] : r.moves;
  const pickFrom = text => askPush({ kind: 'pick', text, moves: r.moves, newMove: r.newMove, mon: (Read.guessMons(DATA, all, { team: [...party], lines })[0]) ?? [...party][0] });
  const screen = Read.looksLikeMoveScreen(lines);
  const p = Read.partyScreen(DATA, lines);
  if (all.length < 3 && p.mons.length + p.nicknames.length >= 3) return askPush(partyEntry(p));
  // names this game doesn't have, or a move screen where little matched: probably another game's photo
  if (r.foreign.length || (screen && all.length < 3))
    return askPush({ kind: 'pick', games: true, moves: r.moves, newMove: r.newMove, mon: (all.length ? Read.guessMons(DATA, all, { team: [...party], lines })[0] : null) ?? [...party][0],
      text: t('ask.mismatch', { game: DATA.name, foreign: r.foreign.length ? t('ask.foreign', { names: r.foreign.slice(0, 3).join(', ') }) : '' }) });
  // a menu, a blurry photo, or only the new move: too little to advise on
  if (all.length < 3) return pickFrom(t(all.length ? 'ask.partial' : 'ask.noMoves'));
  const cands = Read.guessMons(DATA, all, { team: [...party], lines });
  // nobody learns them all, and the ones that learn all but one are of several families: let the player pick
  if (cands.length && !cands.sure) return pickFrom(t('ask.unsure'));
  if (!cands.length) return askPush({ kind: 'pick', text: t('ask.nobody'), moves: r.moves, newMove: r.newMove });
  try { askPush(moveEntry(cands[0], r.moves, r.newMove, cands)); }
  catch (err) { pickFrom(t('ask.error')); }
}

/* "Bring X into this game" as a thread entry: another destination named → offer to switch; no table yet → say so;
   else the answer (`mon` may be a name the selected game doesn't have) */
function transferEntry(p, mon) {
  if (p.dest) return { kind: 'info', text: t('ask.otherDest', { game: gameOf(p.dest).n }), switchTo: [p.dest], ask: p.text };
  if (!WHERE) return { kind: 'info', text: t('ask.whereMissing') };
  return { kind: 'answer', akind: 'transfer', parse: p, mon: null, answer: Transfer.answer(WHERE, DATA, mon, { from: p.from }) };
}

/* The answer for one kind of question and what was found in it (a parse from Understand.parse), as a thread entry. */
function askAnswer(kind, p) {
  const team = [...party], mon = p.mon;
  const known = mon != null && byId.has(mon);
  if (mon == null && p.notInGame && p.notInGame.length && kind === 'transfer') return transferEntry(p, p.notInGame[0]);
  if (mon == null && p.notInGame && p.notInGame.length && (NEEDS_MON.has(kind) || kind === 'catch' || kind === 'team_fit'))
    return { kind: 'info', text: t('ask.notIn', { name: p.notInGame[0], game: DATA.name }) };
  if (NEEDS_MON.has(kind) && !known && !(kind === 'move' && p.move < 0 && lastOf())) return { kind: 'which', for: kind, parse: p };
  const L = lastOf();
  if (known) ask.lasts[DATA.key] = L && L.mon === mon ? L : { mon, moves: [], newMove: -1 };
  const out = (answer, extra = {}) => ({ kind: 'answer', akind: kind, parse: p, mon: known ? mon : null, answer, ...extra });
  const boss = askBoss();
  switch (kind) {
    case 'team_rate': { const b = p.boss >= 0 ? p.boss : boss; return out(Advise.rateTeam(DATA, { team, caught: [...caught], boss: b }), { boss: b, team }); }
    case 'team_fit': {
      // the candidate is the Pokémon not on the team, the one to weigh it against is the member named (word order doesn't decide)
      const cand = (p.mons || []).find(id => !team.includes(id) && byId.has(id)) ?? (known && !team.includes(mon) ? mon : null);
      const member = (p.mons || []).find(id => team.includes(id)) ?? null;
      const b = p.boss >= 0 ? p.boss : boss;
      return { ...out(Advise.teamFit(DATA, { team, caught: [...caught], boss: b, mon: cand ?? (known ? mon : null), out: cand != null ? member : null }), { boss: b, team }), mon: cand ?? (known ? mon : null) };
    }
    case 'worth': return out(Advise.worth(DATA, { mon, other: p.mons.find(x => x !== mon) ?? null, boss }));
    case 'boss': return out(Advise.beatBoss(DATA, { boss: p.boss >= 0 ? p.boss : boss, team, caught: [...caught] }));
    case 'level': return out(Advise.levelFor(DATA, { boss: p.boss >= 0 ? p.boss : boss, levels: ask.levels[DATA.key] || Advise.teamLevels(DATA, team) }));
    case 'move':
      // with its moves known from a photo, judge the named move against them
      if (p.move >= 0 && L && L.mon === mon && L.moves.length) return L.moves.includes(p.move) ? moveEntry(mon, L.moves, -1, null) : moveEntry(mon, L.moves, p.move, null);
      if (p.move >= 0) return out(Advise.moveFor(DATA, { mon, move: p.move, boss }));
      if (L && L.mon === (known ? mon : L.mon) && L.moves.length) return moveEntry(L.mon, L.moves, L.newMove, null);
      // no photo of its moves: suggest a whole set instead of asking for one
      return askAnswer('moveset', { ...p, mon: known ? mon : L && L.mon });
    case 'moveset':
      // with its moves known from a photo, judge those four (and the new one); else a set for about its level
      if (L && L.mon === mon && L.moves.length) return { ...moveEntry(mon, L.moves, L.newMove, null), akind: kind, parse: p };
      return out(Advise.moveset(DATA, { mon, boss, level: Math.max(Advise.teamLevels(DATA, [mon])[0] || 0, boss >= 0 ? Math.max(...DATA.bosses[boss][5].map(x => x[1])) : 0) || 50 }));
    case 'item': return { ...itemsEntry(mon), akind: kind, parse: p };
    case 'catch':
      if (p.place >= 0 && (!known || /\b(rare|hiem|ti le)\b/.test(Understand.fold(p.text || '')))) return out(Advise.rareAt(DATA, { place: p.place }));
      if (!known) return { kind: 'which', for: kind, parse: p };
      // neither it nor an earlier form is in this game: the way to bring it from another game says more than "maybe an event"
      if (WHERE && !Transfer.here(DATA, mon)) return out(Transfer.answer(WHERE, DATA, mon, {}));
      return out(Advise.catchMon(DATA, { mon }));
    case 'evolve': return out(Advise.evolve(DATA, { mon }));
    case 'matchup': return out(Advise.matchup(DATA, { mon: known ? mon : null, type: p.type, other: p.mons.find(x => x !== mon) ?? null }));
    case 'info': return out(Advise.info(DATA, { mon, move: p.move }));
    case 'transfer':
      if (p.dest || !WHERE) return transferEntry(p, null);
      return known ? out(Transfer.answer(WHERE, DATA, mon, { from: p.from })) : { kind: 'which', for: kind, parse: p };
    case 'itemwhere':
      if (!p.items || !p.items.length) return { kind: 'info', text: t('ask.whichItem') };
      return { kind: 'answer', akind: kind, parse: p, mon: null, answer: ItemWhere.answer(DATA, ITEMS_FOR[DATA.key] || null, p.items) };
  }
  return { kind: 'info', text: t('ask.can') };
}

async function askText(text) {
  if (!text.trim() || ask.busy) return;
  askPush({ kind: 'you', text });
  const p = { ...Understand.parse(DATA, text, { lastMon: lastOf() ? lastOf().mon : null, team: [...party] }), text };
  // only a question that may need the other games waits for their table, and never long (a bad connection)
  if (!WHERE && (p.kind === 'transfer' || p.kind === 'catch' || p.from || p.toGame)) {
    ask.busy = true;
    await Promise.race([loadWhere(), new Promise(r => setTimeout(r, 3000))]);
    ask.busy = false;
  }
  if (!ITEMS_FOR[DATA.key] && ((p.items && p.items.length) || p.kind === 'itemwhere')) {
    ask.busy = true;
    await Promise.race([loadItems(), new Promise(r => setTimeout(r, 3000))]);
    ask.busy = false;
  }
  if (p.kind !== 'other' && p.sure) return askPush(askAnswer(p.kind, p));
  // "rate it" after a photo of its moves: the moves are the likely subject
  const L = lastOf();
  if (L && L.moves.length && (p.mon == null || p.mon === L.mon)) p.choices = ['move', ...p.choices.filter(k => k !== 'move')].slice(0, 4);
  // nothing recognised at all ("help", "?"): offer the kinds of question
  const nothing = p.mon == null && p.boss < 0 && p.move < 0 && p.place < 0 && p.type < 0 && !p.notInGame.length;
  if (p.kind === 'other' && nothing && !Model.ready()) return askPush({ kind: 'didyoumean', choices: p.choices, parse: p, text: t('ask.canThese') });
  if (p.kind !== 'other' && Model.ready()) {
    // the app isn't sure: the model picks the kind from the app's short list (names stay the app's)
    ask.busy = true;
    const wait = askPush({ kind: 'wait', text: t('ask.thinking') });
    const found = [p.mon != null && 'Pokémon: ' + monName(p.mon), p.boss >= 0 && 'boss: ' + DATA.bosses[p.boss][1], p.myTeam && 'my team'].filter(Boolean).join('; ');
    const pick = await Model.classify(text, found, p.choices);
    askDrop(wait);
    ask.busy = false;
    if (pick) return askPush(askAnswer(pick, p));
  }
  if (p.kind !== 'other') return askPush({ kind: 'didyoumean', choices: p.choices, parse: p });
  if (!Model.ready()) return askPush({ kind: 'info', text: t('ask.can') + t('ask.canMore') });
  ask.busy = true;
  const wait = askPush({ kind: 'wait', text: t('ask.thinking') });
  const last = askThread().slice().reverse().find(e => e.kind === 'answer');
  let reply;
  try { reply = await Model.ask(Advise.facts(DATA, last ? last.answer : null, { mon: p.mon, team: [...party], boss: askBoss() }), text); }
  catch (err) { reply = null; }
  askDrop(wait);
  ask.busy = false;
  askPush(reply ? { kind: 'bubble', text: reply } : { kind: 'info', text: t('ask.aiFail') });
}

function askSend() { const t = $('ask-text').value; $('ask-text').value = ''; askText(t); }
$('ask-send').onclick = askSend;
$('ask-text').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); askSend(); } });
$('ask-text').addEventListener('focus', ride);
$('ask-text').addEventListener('blur', () => setTimeout(ride, 60));
/* a photo pasted into the Ask box (or anywhere while Ask is open) is read like one from + (text is left alone) */
document.addEventListener('paste', e => {
  if (currentView !== 'ask' || !e.clipboardData) return;
  const cd = e.clipboardData;
  const item = Array.from(cd.items || []).find(it => it.kind === 'file' && /^image\//.test(it.type));
  const file = (item && item.getAsFile()) || Array.from(cd.files || []).find(f => /^image\//.test(f.type));
  if (!file) return;
  e.preventDefault();
  askPhoto(file);
});
$('ask-file').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) askPhoto(f); });
$('view-ask').addEventListener('click', async e => {
  const card = e.target.closest('[data-k]'), entry = card ? askThread()[+card.dataset.k] : null;
  const b = e.target.closest('button');
  if (!b) return;
  if (b.hasAttribute('data-games')) return go('games');
  if (b.dataset.switch) {
    // switch game without leaving Ask, then answer that card's photo there (once: not while reading, not twice)
    const key = b.dataset.switch;
    if (ask.busy || DATA.key === key || !entry) return;
    ask.busy = true;
    try { setGame(await loadGame(key)); }
    catch (err) { return askPush({ kind: 'info', text: t('ask.loadFail', { game: gameOf(key).n }) }); }
    finally { ask.busy = false; }
    askPush({ kind: 'info', text: t('ask.switched', { game: gameOf(key).n }) });
    if (entry.lines) answerLines(entry.lines); else if (entry.ask) askText(entry.ask);
    return;
  }
  if (b.dataset.which) {
    const id = +b.dataset.which, kind = entry && entry.for, L = lastOf();
    if (entry && entry.parse) return askPush(askAnswer(kind, { ...entry.parse, mon: id, mons: [id, ...entry.parse.mons.filter(x => x !== id)] }));
    return askPush(kind === 'moves' && !(L && L.mon === id) ? { kind: 'info', text: t('ask.addPhoto', { name: monName(id) }) } : kind === 'moves' ? moveEntry(id, L.moves, L.newMove, null) : itemsEntry(id));
  }
  if (!entry) return;
  if (b.hasAttribute('data-more')) { entry.allKinds = true; return askShow(); }
  if (b.hasAttribute('data-edit')) { entry.editing = !entry.editing; return askShow(); }
  if (b.hasAttribute('data-not-this')) { entry.notThis = !entry.notThis; return askShow(); }
  if (b.dataset.kind) { entry.notThis = false; return askPush(askAnswer(b.dataset.kind, entry.parse ? { ...entry.parse, mon: entry.mon ?? entry.parse.mon } : { mons: [], mon: entry.mon, boss: -1, move: -1, type: -1, place: -1, notInGame: [] })); }
  if (b.dataset.follow && KIND_LABEL[b.dataset.follow]) {
    const base = entry.parse || { mons: [], boss: -1, move: -1, type: -1, place: -1, notInGame: [] };
    return askPush(askAnswer(b.dataset.follow, { ...base, mon: entry.mon, mons: entry.mon != null ? [entry.mon] : [], place: -1 }));
  }
  if (b.dataset.mon) { Object.assign(entry, moveEntry(+b.dataset.mon, entry.moves, entry.newMove, entry.cands), { lang: I18n.lang }); return askShow(); }
  if (b.dataset.move) { askPush({ kind: 'pick', text: t('ask.fixThen'), mon: entry.mon, moves: entry.moves, newMove: entry.newMove }); return; }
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
  Object.assign(entry, entry.akind ? askAnswer(entry.akind, { ...entry.parse, boss: +e.target.value }) : teamEntry(entry.team || [...party], +e.target.value), { choosing: false, lang: I18n.lang });
  askShow();
});
/* the claude.ai copy cannot load the photo reader or the model */
if (INLINE) $('tab-ask').hidden = true;
