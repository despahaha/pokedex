/* The assistant's advice: plain functions over one game's data. The app writes every decision and its reasons here;
   the optional chat model never decides anything. Runs in the page (built in by build.py) and in Node tests. */
const Advise = (() => {
  const V = typeof Vi !== 'undefined' ? Vi : require('./vi.js');
  const AILMENT = { 1: 'gây tê liệt', 2: 'ru ngủ', 3: 'làm đóng băng', 4: 'gây bỏng', 5: 'gây độc', 6: 'gây rối loạn' };
  const list = V.list, vt = t => V.types([t]);   // vt: "hệ Điện"
  const STYLE = { physical: 'vật lý', special: 'đặc biệt' };

  /* where Attack, the special stat (Sp. Atk, or Special in Gen I) and Speed sit in this game's stat list */
  function statSlots(data) {
    const at = n => data.stats.indexOf(n);
    return { atk: at('Attack'), spa: at('Sp. Atk') >= 0 ? at('Sp. Atk') : at('Special'), spe: at('Speed') };
  }
  function style(data, mon) {
    const { atk, spa } = statSlots(data);
    return mon.s[atk] >= mon.s[spa] ? 'physical' : 'special';
  }
  /* the boss's strongest Pokémon (highest level), or null */
  function bossAce(data, boss) {
    const b = data.bosses[boss];
    if (!b) return null;
    const [id] = b[5].reduce((best, x) => x[1] > best[1] ? x : best);
    return data.mons.find(m => m.i === id) || null;
  }
  const hitsHard = (data, type, mon) => type >= 0 && mon.t.reduce((p, d) => p * data.chart[type][d] / 100, 1) >= 2;

  /* How useful one move is to this Pokémon. Attacks: power × accuracy, ×1.5 for its own type, scaled by the attacking
     stat they use. Status moves: by what they really do (data from build.py: fx). */
  function scoreMove(data, mon, idx, ctx) {
    const [, ty, cls, pw, acc, , fx = {}] = data.moves[idx];
    const { atk, spa, spe } = statSlots(data);
    const better = Math.max(mon.s[atk], mon.s[spa]);
    if (fx.k) return 35;
    if (cls > 1) {
      let s = (pw > 1 ? pw : 50) * (acc || 100) / 100 * (mon.t.includes(ty) ? 1.5 : 1) * (mon.s[cls === 2 ? atk : spa] / better);
      if (ctx.ace && hitsHard(data, ty, ctx.ace)) s *= 1.25;
      return s;
    }
    const raised = (fx.s || []).filter(([i, c]) => fx.u && c > 0).map(([i]) => i);
    const mine = style(data, mon) === 'physical' ? atk : spa;
    if (raised.includes(mine) || raised.includes(spe)) return ctx.strongest * 0.75;
    if (raised.length) return 45;
    if (fx.a === 1 || fx.a === 2) return 50;
    if (fx.h) return 45;
    if (fx.a) return 40;
    if (fx.s) return 30;
    return 25;
  }

  /* One plain sentence on what a move does for this Pokémon. */
  function why(data, mon, idx, ctx) {
    const [name, ty, cls, pw, , , fx = {}] = data.moves[idx];
    const st = style(data, mon), { atk, spa } = statSlots(data);
    if (fx.k) return `${name} không bao giờ hạ gục đối thủ, tiện khi bạn còn muốn bắt Pokémon hoang dã`;
    if (cls === 1) {
      const up = (fx.s || []).filter(([, c]) => c > 0).map(([i]) => data.stats[i]);
      const down = (fx.s || []).filter(([, c]) => c < 0).map(([i]) => data.stats[i]);
      if (fx.u && up.length) {
        const mine = data.stats[st === 'physical' ? atk : spa];
        return `${name} tăng ${list(up.map(V.stat))} của chính nó` + (up.includes(mine) ? `; ${mon.n} thiên về đánh ${STYLE[st]}, nên mọi đòn sau đó đều mạnh hơn` : up.includes('Speed') ? ', nên nó ra đòn trước thường hơn' : '');
      }
      if (down.length) return `${name} chỉ giảm ${list(down.map(V.stat))} của đối thủ, không gây sát thương`;
      if (fx.a) return `${name} ${AILMENT[fx.a] || 'gây khó'} đối thủ nhưng không gây sát thương`;
      if (fx.h) return `${name} hồi ${fx.h}% HP`;
      return `${name} không gây sát thương`;
    }
    const used = cls === 2 ? 'physical' : 'special';
    let s = `${name} là chiêu ${vt(data.types[ty])}, sức mạnh ${pw > 1 ? pw : 'không cố định'}`;
    if (mon.t.includes(ty)) s += `, cùng hệ với ${mon.n} nên mạnh thêm 1,5 lần`;
    if (used !== st && Math.abs(mon.s[atk] - mon.s[spa]) >= 15) s += `, nhưng là chiêu ${STYLE[used]} trong khi ${mon.n} giỏi đánh ${STYLE[st]} hơn`;
    if (ctx.ace && hitsHard(data, ty, ctx.ace)) s += `; đánh gấp đôi vào ${ctx.ace.n} của ${data.bosses[ctx.boss][1]}`;
    return s;
  }

  /* Should it learn the new move, and which move should go? `moves`/`newMove` are indexes into data.moves. */
  function moves(data, { mon, moves: current, newMove = -1, team = [], boss = -1 }) {
    const ace = boss >= 0 ? bossAce(data, boss) : null;
    if (!current.length) {   // only the new move was read: nothing to compare it with
      if (newMove < 0) return { kind: 'moves', decision: 'Không đọc được chiêu nào', reasons: [], learn: null, forget: -1, keep: -1, later: [] };
      return { kind: 'moves', decision: `Học ${data.moves[newMove][0]}`, reasons: [why(data, mon, newMove, { ace, boss, strongest: 0 }) + '.'], learn: true, forget: -1, keep: -1, later: [] };
    }
    const shown = newMove >= 0 ? [...current, newMove] : current.slice();
    const base = { ace, boss, strongest: 0 };
    base.strongest = Math.max(40, ...shown.filter(i => data.moves[i][2] > 1).map(i => scoreMove(data, mon, i, base)));
    const score = new Map(shown.map(i => [i, scoreMove(data, mon, i, base)]));
    // a second attack of a type it already hits with adds less (a catching move is kept for catching, not damage)
    for (const i of current) {
      const ty = data.moves[i][1];
      if (data.moves[i][2] > 1 && !(data.moves[i][6] || {}).k && current.some(j => j !== i && data.moves[j][2] > 1 && data.moves[j][1] === ty && score.get(j) > score.get(i))) score.set(i, score.get(i) * 0.85);
    }
    const byScore = current.slice().sort((a, b) => score.get(a) - score.get(b));
    const worst = byScore[0], best = byScore[byScore.length - 1];
    const say = i => why(data, mon, i, base);
    const name = i => data.moves[i][0];
    let decision, reasons, learn = null, forget = worst;
    if (newMove >= 0) {
      learn = score.get(newMove) > score.get(worst);
      if (learn) {
        decision = `Học ${name(newMove)} · bỏ ${name(worst)}`;
        reasons = [say(newMove), say(worst) + ' — chiêu yếu nhất của nó', best !== worst ? say(best) + ' — nên giữ' : null];
      } else {
        forget = -1;
        decision = `Giữ nguyên chiêu · bỏ qua ${name(newMove)}`;
        reasons = [say(newMove) + ' — kém hơn các chiêu đang có', say(best) + ' — nên giữ'];
      }
    } else {
      decision = `Chiêu yếu nhất: ${name(worst)}`;
      reasons = [say(worst) + ' — chiêu yếu nhất của nó', best !== worst ? say(best) + ' — nên giữ' : null];
    }
    // the photo shows no level, so count from the highest-level move it does show
    const top = Math.max(0, ...mon.lm.filter(([, i]) => shown.includes(i)).map(([lv]) => lv));
    const later = mon.lm.filter(([lv, i]) => lv > top && !shown.includes(i)).slice(0, 3).map(([lv, i]) => `${name(i)} (Lv ${lv})`);
    return { kind: 'moves', decision, reasons: reasons.filter(Boolean).map(r => r + '.').slice(0, 4), learn, forget, keep: best, later };
  }

  /* What should it hold? Two or three items from data.items (only those that exist in this game), best first. */
  function items(data, { mon, moves: known = [] }) {
    if (!data.items.length) return { kind: 'items', decision: `Không có item cầm trong ${data.name}`, items: [],
      reasons: [data.gen === 1 ? `Pokémon không cầm được item trong ${data.name}; item cầm có từ thế hệ sau.` : `Pokémon không cầm được item trong ${data.name}.`] };
    const find = (kind, type = -1) => data.items.find(it => it[1] === kind && (type < 0 || it[2] === type));
    const kids = data.mons.filter(m => m.f === mon.i);
    const { atk, spa, spe } = statSlots(data);
    const def = data.stats.indexOf('Defense'), spd = data.stats.indexOf('Sp. Def');
    const picks = [];
    // the booster for its best attack of its own type, else for its first type
    const ctx = { ace: null, strongest: 0 };
    const own = known.filter(i => data.moves[i][2] > 1 && mon.t.includes(data.moves[i][1]))
      .sort((a, b) => scoreMove(data, mon, b, ctx) - scoreMove(data, mon, a, ctx));
    const boostType = own.length ? data.moves[own[0]][1] : mon.t[0];
    const booster = find('boost', boostType);
    if (booster) picks.push([booster, own.length ? `${booster[3].replace(/\.$/, '')}, ví dụ ${data.moves[own[0]][0]}.` : booster[3]]);
    if (kids.length && find('eviolite')) picks.push([find('eviolite'), find('eviolite')[3]]);
    const bulk = mon.s[0] + mon.s[def] + (spd >= 0 ? mon.s[spd] : mon.s[spa]);
    if (mon.s[spe] < 60 && bulk > mon.s[atk] + mon.s[spa] && find('leftovers')) picks.push([find('leftovers'), find('leftovers')[3]]);
    if (kids.some(k => /friendship/i.test(JSON.stringify(k.m || []))) && find('soothe-bell')) picks.push([find('soothe-bell'), find('soothe-bell')[3]]);
    if (find('lucky-egg')) picks.push([find('lucky-egg'), find('lucky-egg')[3]]);
    const top = picks.slice(0, 3);
    return { kind: 'items', decision: `Cầm ${top[0][0][0]}`, items: top.map(p => p[0][0]), reasons: top.map(p => p[1]) };
  }

  /* The boss to prepare for: the owner's choice, else the first boss (story order) whose strongest Pokémon is at or
     above the team's highest level, else the first boss. -1 when the game has no bosses. */
  function nextBoss(data, { levels = [], chosen = -1 } = {}) {
    if (!data.bosses.length) return -1;
    if (chosen >= 0 && chosen < data.bosses.length) return chosen;
    if (!levels.length) return 0;
    const top = Math.max(...levels);
    const i = data.bosses.findIndex(b => Math.max(...b[5].map(x => x[1])) >= top);
    return i < 0 ? data.bosses.length - 1 : i;
  }

  const byId = (data, id) => data.mons.find(m => m.i === id);
  const lvText = (lo, hi) => `Lv ${lo}${hi > lo ? '–' + hi : ''}`;

  /* A guess at each team member's level, since the team list keeps none: the level it evolved at (Tranquill: 21),
     else the lowest level it is found at in the wild. Members with neither are left out. */
  function teamLevels(data, ids) {
    return ids.map(id => {
      const m = byId(data, id); if (!m) return null;
      const evo = (m.m || []).map(x => /^Lv (\d+)/.exec(x[0])).find(Boolean);
      if (evo) return +evo[1];
      return m.e ? Math.min(...m.e.map(r => r[2])) : null;
    }).filter(x => x != null);
  }
  const mult = (data, atkTypes, defTypes) => Math.max(...atkTypes.map(a => defTypes.reduce((p, d) => p * data.chart[a][d] / 100, 1)));
  const lg = x => Math.log2(Math.max(x, 0.25));
  /* how one Pokémon fares against a boss's team: its types hitting them, minus their types hitting it */
  const matchup = (data, mon, foes) => foes.reduce((s, f) => s + lg(mult(data, mon.t, f.t)) - lg(mult(data, f.t, mon.t)), 0);

  /* The boss and the ones after it, in story order; a boss at the same place as the one before is a
     starter-dependent alternative (Cilan / Chili / Cress) and is skipped. */
  function nextBosses(data, from, n = 3) {
    const out = [];
    for (let i = Math.max(0, from); i < data.bosses.length && out.length < n; i++)
      if (!out.length || data.bosses[i][2] !== data.bosses[out[out.length - 1]][2]) out.push(i);
    return out;
  }
  /* the boss's main type, who on the team hits it hard, who takes double from it, and whether that is enough */
  function readyFor(data, members, boss) {
    const b = data.bosses[boss], foes = b[5].map(([id]) => byId(data, id)).filter(Boolean);
    const main = b[4] >= 0 ? b[4] : (bossAce(data, boss) || foes[0]).t[0];
    const hits = members.filter(m => mult(data, m.t, [main]) >= 2), weak = members.filter(m => mult(data, [main], m.t) >= 2);
    return { b, foes, main, hits, weak, ready: hits.length > 0 && weak.length * 2 <= members.length };
  }

  /* Rate my team: the next three bosses, ready or risky, and what the team shares or lacks. */
  function rateTeam(data, { team: ids = [], caught = [], boss = 0 }) {
    const members = ids.map(id => byId(data, id)).filter(Boolean);
    if (!members.length) return { kind: 'team_rate', decision: 'Hãy thêm đội trước', perBoss: [], reasons: [NO_TEAM] };
    const T = data.types, bosses = nextBosses(data, Math.max(0, boss));
    const checks = bosses.map(i => ({ boss: i, ...readyFor(data, members, i) }));
    const reasons = [];
    const ok = checks.filter(c => c.ready), risky = checks.filter(c => !c.ready);
    if (ok.length) reasons.push(V.say('good', list(ok.map(c => `${c.b[1]} (${list(c.hits.slice(0, 2).map(m => m.n))} đánh gấp đôi ${vt(T[c.main])})`))));
    if (risky.length) reasons.push(V.say('care', risky.map(c => c.hits.length
      ? `${c.b[1]} dùng ${vt(T[c.main])}: ${list(c.weak.map(m => m.n))} bị đánh gấp đôi, chỉ ${list(c.hits.map(m => m.n))} đánh lại mạnh`
      : `${c.b[1]} dùng ${vt(T[c.main])}: không ai trong đội đánh gấp đôi vào nó`).join('; ')));
    // the attacking type the most members take double from; on a tie, a coming boss's own type, then any type its team has
    const near = t => checks.some(c => c.main === t) ? 2 : checks.some(c => c.foes.some(f => f.t.includes(t))) ? 1 : 0;
    const shared = T.map((_, t) => [t, members.filter(m => mult(data, [t], m.t) >= 2)])
      .sort((x, y) => y[1].length - x[1].length || near(y[0]) - near(x[0]))[0];
    if (shared && shared[1].length >= 2) {
      const who = checks.filter(c => c.main === shared[0]).map(c => c.b[1]);
      reasons.push(`Điểm yếu chung: ${list(shared[1].map(m => m.n))} đều bị chiêu ${vt(T[shared[0]])} đánh gấp đôi${who.length ? ` (${list(who)} dùng hệ này)` : ''}.`);
    }
    const same = members.flatMap((a, i) => members.slice(i + 1).filter(b => a.t.join() === b.t.join()).map(b => [a, b]))[0];
    const allFoes = checks.flatMap(c => c.foes);
    const weakest = members.slice().sort((x, y) => matchup(data, x, allFoes) - matchup(data, y, allFoes))[0];
    if (same) reasons.push(V.say('tip', `${same[0].n} và ${same[1].n} cùng hệ, nên trùng vai trò; thay một con sẽ phủ được nhiều hệ hơn.`));
    else if (members.length > 1) reasons.push(V.say('tip', `${weakest.n} giúp ít nhất trước ${list(checks.map(c => c.b[1]))}; nếu muốn đổi, hãy đổi con này trước.`));
    return { kind: 'team_rate', decision: checks.map(c => `${c.b[1]} ${c.ready ? '✓' : '⚠'}`).join(' · '), perBoss: checks.map(c => ({ boss: c.boss, ready: c.ready })), reasons: reasons.slice(0, 4) };
  }

  const aceLevel = b => Math.max(...b[5].map(x => x[1]));
  /* Dragon against Dragon (Ghost against Ghost): its own type that both hits the foes hard and is hit hard by them */
  const mirrorOf = (data, mon, foes) => mon.t.filter(t => data.chart[t][t] >= 200 && foes.some(f => f.t.includes(t))).map(t => V.type(data.types[t]));
  const mirrorText = t => `${t} đấu ${t}, hai bên đều đánh gấp đôi, nên cố ra đòn trước`;
  /* How to beat a boss: its team and types, who on my team (then in my caught list) hits them hard, who is at risk. */
  function beatBoss(data, { boss, team: ids = [], caught = [] }) {
    const b = data.bosses[boss];
    if (!b) return { kind: 'boss', boss, decision: 'Không tìm thấy boss', reasons: [`Chọn boss ở tab Bosses của ${data.name}.`] };
    const T = data.types, foes = b[5].map(([id, lv]) => [byId(data, id), lv]).filter(([m]) => m);
    const types = [...new Set(foes.flatMap(([m]) => m.t))].slice(0, 3).map(t => T[t]);
    const members = ids.map(id => byId(data, id)).filter(Boolean);
    const reasons = [`Đội của ${b[1]}: ${foes.map(([m, lv]) => `${m.n} Lv ${lv}`).join(', ')}.`];
    const beats = m => foes.filter(([f]) => mult(data, m.t, f.t) >= 2).map(([f]) => f.n);
    const risk = m => foes.filter(([f]) => mult(data, f.t, m.t) >= 2).map(([f]) => f.n);
    const good = members.filter(m => beats(m).length).sort((x, y) => beats(y).length - beats(x).length);
    if (good.length) reasons.push(...good.slice(0, 2).map(m => `${m.n} đánh gấp đôi ${list([...new Set(beats(m))])}.`));
    else {
      const spare = caught.map(id => byId(data, id)).filter(m => m && !ids.includes(m.i) && beats(m).length).sort((x, y) => beats(y).length - beats(x).length)[0];
      reasons.push(`Không ai trong đội đánh gấp đôi Pokémon của ${b[1]}` + (spare ? `; ${spare.n} trong danh sách đã bắt thì được (${list([...new Set(beats(spare))])}).` : '.'));
    }
    const atRisk = members.filter(m => risk(m).length);
    const both = atRisk.find(m => good.includes(m) && mirrorOf(data, m, foes.map(([f]) => f)).length);
    if (atRisk.length) reasons.push(V.say('care', `${list(atRisk.slice(0, 3).map(m => m.n))} bị ${list([...new Set(atRisk.slice(0, 3).flatMap(risk))])} đánh gấp đôi`
      + (both ? `; với ${both.n}: ${mirrorText(mirrorOf(data, both, foes.map(([f]) => f))[0])}` : '') + '.'));
    reasons.push(V.say('tip', `nên đạt khoảng Lv ${aceLevel(b)}.`));
    return { kind: 'boss', boss, decision: `${b[1]} dùng ${V.types(types)}, mạnh nhất Lv ${aceLevel(b)}`, reasons };
  }
  /* What level to aim for: the boss's strongest Pokémon. */
  function levelFor(data, { boss, levels = [] }) {
    const b = data.bosses[boss];
    if (!b) return { kind: 'level', decision: 'Không tìm thấy boss', reasons: [] };
    const lv = b[5].map(x => x[1]), top = Math.max(...levels);
    return { kind: 'level', decision: `Nên đạt khoảng Lv ${aceLevel(b)} để gặp ${b[1]}`, reasons: [
      `Pokémon của ${b[1]} ở Lv ${Math.min(...lv)}${Math.min(...lv) === aceLevel(b) ? '' : `–${aceLevel(b)}`}.`,
      levels.length ? (top >= aceLevel(b) ? `Con mạnh nhất của bạn khoảng Lv ${top}: đã đủ.` : `Con mạnh nhất của bạn khoảng Lv ${top}: còn khoảng ${aceLevel(b) - top} level nữa.`) : 'Gửi ảnh đội bằng nút + để mình xem level của bạn.'] };
  }

  const evoText = how => /^Lv /.test(how[0] || '') ? 'ở ' + how[0] : '(' + V.method(how[1] || '?') + ')';
  /* Where a Pokémon comes from in this game, as a phrase that follows its name: the earliest wild place, the form it
     evolves from, or the other version. */
  function whereFrom(data, m) {
    if (wild(data, m).length) { const e = wild(data, m).sort((x, y) => x[2] - y[2])[0]; return `có ở ${data.locs[e[0]]} (${lvText(e[2], e[3])})`; }
    if (m.e && m.e.length) return `đổi được với người trong game ở ${data.locs[m.e[0][0]]}`;
    const pre = m.f && byId(data, m.f);
    if (pre) return `tiến hoá từ ${pre.n} ${evoText((m.m || [[]])[0])}`;
    if (m.bo) return `chỉ có trong ${m.bo}`;
    return `không có ngoài tự nhiên trong ${data.name}`;
  }
  /* Where to get X around now: the wild place of X or an earlier form of its line whose lowest level is closest to (and
     at most 2 above) the boss ahead's strongest; else the lowest-level one. { form, row } or null. */
  function sourceNear(data, mon, boss) {
    const m = byId(data, mon); if (!m) return null;
    const b = data.bosses[boss], cap = b ? aceLevel(b) + 2 : Infinity;
    const rows = [];
    for (let p = m, k = 0; p && k < 3; p = p.f && byId(data, p.f), k++) for (const r of wild(data, p)) rows.push({ form: p, row: r });
    if (!rows.length) return null;
    const fit = rows.filter(x => x.row[2] <= cap);
    return fit.length ? fit.sort((x, y) => y.row[2] - x.row[2])[0] : rows.sort((x, y) => x.row[2] - y.row[2])[0];
  }
  /* "📍 Bắt ở: Krokorok ở Relic Castle (Lv 34–50), rồi tiến hoá ở Lv 40" */
  function whereLine(data, x, boss) {
    const src = sourceNear(data, x.i, boss);
    if (!src) return V.say('where', `${x.n} ${whereFrom(data, x)}`);
    const steps = [];
    for (let p = x; p && p !== src.form; p = p.f && byId(data, p.f)) steps.unshift(evoText((p.m || [[]])[0]));
    const at = `${data.locs[src.row[0]]} (${lvText(src.row[2], src.row[3])})`;
    return V.say('where', src.form === x ? at : `${src.form.n} ở ${at}, rồi tiến hoá ${steps.join(', rồi ')}`);
  }
  const NO_TEAM = 'Đánh dấu đội bằng nút ☆ Team ở trang từng Pokémon, hoặc gửi ảnh đội bằng nút +, rồi hỏi lại.';
  /* Does X fit my team: X against each member over the next three bosses, said per boss. Without X, today's suggestion. */
  function teamFit(data, { team: ids = [], caught = [], boss = 0, mon = null, out = null }) {
    if (mon == null) return { ...team(data, { team: ids, caught, boss }), kind: 'team_fit' };
    const x = byId(data, mon);
    if (!x) return { kind: 'team_fit', decision: 'Không tìm thấy Pokémon này', reasons: [], swapOut: null, swapIn: null };
    if (ids.includes(mon)) return { kind: 'team_fit', decision: `${x.n} đã có trong đội`, reasons: ['Hỏi "chấm đội" để xem đội đấu thế nào với các boss tới.'], swapOut: null, swapIn: null };
    const T = data.types, members = ids.map(id => byId(data, id)).filter(Boolean);
    const bosses = nextBosses(data, Math.max(0, boss)), teamOf = i => data.bosses[i][5].map(([id]) => byId(data, id)).filter(Boolean);
    const foes = bosses.flatMap(teamOf), score = m => matchup(data, m, foes);
    const names = list(bosses.map(i => data.bosses[i][1]));
    // per boss: how many of its Pokémon X hits ×2, and which of them hit X ×2 (with their types)
    const per = bosses.map(i => {
      const fs = [...new Map(teamOf(i).map(f => [f.n, f])).values()];
      const scary = fs.filter(f => mult(data, f.t, x.t) >= 2);
      return { name: data.bosses[i][1], hit: fs.filter(f => mult(data, x.t, f.t) >= 2).length, scary, all: fs.length, mirror: mirrorOf(data, x, scary) };
    });
    const strong = per.filter(p => p.hit && !(p.scary.length && p.mirror.length)).sort((a, b) => b.hit - a.hit);   // Dragon vs Dragon is said once, under ⚠️
    const fearTypes = f => [...new Set(f.t.filter(t => data.chart[t] && x.t.reduce((p, d) => p * data.chart[t][d] / 100, 1) >= 2).map(t => T[t]))];
    // the threats listed once, then "đánh X gấp đôi" once; Dragon against Dragon explained after them
    const scared = per.filter(p => p.scary.length), mirrors = scared.filter(p => p.hit && p.mirror.length);
    const threats = scared.filter(p => !mirrors.includes(p)).map(p => {
      const ts = [...new Set(p.scary.flatMap(fearTypes))];
      return (p.scary.length * 2 >= p.all ? p.name : `${list(p.scary.map(f => f.n))} của ${p.name}`) + ` (${V.types(ts.length ? ts : p.scary[0].t.map(t => T[t]))})`;
    });
    const fear = [...(threats.length ? [`${list(threats)} đánh ${x.n} gấp đôi`] : []), ...mirrors.map(p => `${p.name} (đánh gấp đôi ${p.hit} con): ${mirrorText(p.mirror[0])}`)];
    const named = out != null && members.find(p => p.i === out);
    const worst = members.slice().sort((p, q) => score(p) - score(q))[0];
    const vsWho = named || (members.length >= 6 ? worst : null);
    const swap = vsWho && score(x) > score(vsWho) + 0.5;
    const reasons = [];
    const worse = swap ? `${vsWho.n} ${named ? `đấu kém hơn ${x.n}` : 'là con đấu kém nhất đội'} trước ${names}.` : '';
    if (strong.length) reasons.push(V.say('good', list(strong.map(p => `${p.name} (đánh gấp đôi ${p.hit} con)`))));
    else if (!per.some(p => p.hit)) reasons.push(`${x.n} không đánh gấp đôi con nào của ${names}.`);
    if (worse) reasons.push(worse);
    if (fear.length) reasons.push(V.say('care', fear.join('; ')));
    reasons.push(whereLine(data, x, boss));
    const twin = members.find(p => p.t.some(t => x.t.includes(t)));
    if (twin) reasons.push(V.say('tip', `đội đã có ${twin.n} cùng ${vt(T[twin.t.find(t => x.t.includes(t))])}, nên hai con dễ cùng sợ một số hệ`));
    const r = reasons.slice(0, 5);
    if (named) return swap ? { kind: 'team_fit', decision: `Nên đổi ${named.n} lấy ${x.n}`, reasons: r, swapOut: named.i, swapIn: x.i }
      : { kind: 'team_fit', decision: `Giữ ${named.n}: ${x.n} không tốt hơn trước ${names}`, reasons: r, swapOut: null, swapIn: null };
    if (members.length < 6) {
      const adds = per.some(p => p.hit) && score(x) >= (worst ? score(worst) : -Infinity);
      return { kind: 'team_fit', decision: adds || !members.length ? `${x.n} hợp làm thành viên thứ ${members.length + 1}` : `Giữ đội: ${x.n} không tốt hơn con nào`, reasons: r, swapOut: null, swapIn: adds ? x.i : null };
    }
    if (swap) return { kind: 'team_fit', decision: `Nên đổi ${worst.n} lấy ${x.n}`, reasons: r, swapOut: worst.i, swapIn: x.i };
    return { kind: 'team_fit', decision: `Giữ đội: ${x.n} không tốt hơn con nào`, reasons: r, swapOut: null, swapIn: null };
  }

  /* The form it ends up as, following the first evolution each time, with the steps to get there. */
  function finalForm(data, m) {
    const steps = [];
    let cur = m;
    for (let k = 0; k < 3; k++) {
      const next = data.mons.find(x => x.f === cur.i);
      if (!next) break;
      steps.push([next, (next.m || [['', '']])[0]]);
      cur = next;
    }
    return { form: cur, steps };
  }
  const total = m => m.s.reduce((a, c) => a + c, 0);
  /* encounter rows you can catch: an in-game trade is not one */
  const wild = (data, m) => (m.e || []).filter(e => !/trade/i.test(data.meths[e[1]] || ''));
  /* the form of its line met earliest in the wild (itself or an earlier form) and that level, or nulls */
  function firstMet(data, m) {
    let lv = null, who = null;
    for (let p = m, k = 0; p && k < 3; p = p.f && byId(data, p.f), k++)
      if (wild(data, p).length) { const l = Math.min(...wild(data, p).map(r => r[2] || 99)); if (lv == null || l <= lv) { lv = l; who = p; } }
    return { lv, who };
  }
  /* Is X worth training: availability, typing against the bosses still ahead, stats, Speed, and its best attack of its
     own type and when it comes — the in-game criteria experienced players use. Reasons in the owner's plain style. */
  function worthScore(data, m, boss) {
    const T = data.types, { form, steps } = finalForm(data, m), { atk, spa, spe } = statSlots(data);
    const ahead = data.bosses.map((b, i) => i).filter(i => i >= boss && !/post-game|rematch/i.test(data.bosses[i][0] + data.bosses[i][2]));
    const mains = ahead.map(i => [i, readyFor(data, [form], i).main]);
    const helpsAt = mains.filter(([, t]) => mult(data, form.t, [t]) >= 2), fearsAt = mains.filter(([, t]) => mult(data, [t], form.t) >= 2);
    const helps = helpsAt.map(([i]) => data.bosses[i][1]), fears = fearsAt.map(([i]) => data.bosses[i][1]);
    // available now if it is met at about the level of the boss ahead; met far above it means a later area
    const { lv: met, who: metAs } = firstMet(data, m), here = aceLevel(data.bosses[boss] || data.bosses[data.bosses.length - 1]);
    const ahead2 = data.bosses[nextBosses(data, boss, 3).pop()] || data.bosses[boss];
    const now = met != null && met <= here + 2, soon = met != null && !now && met <= aceLevel(ahead2) + 2;
    const strongOwn = ([, i]) => data.moves[i][2] > 1 && form.t.includes(data.moves[i][1]) && data.moves[i][3] >= 70;
    const own = [...form.lm, ...(m.lm || [])].filter(strongOwn).sort((x, y) => x[0] - y[0])[0];
    const better = Math.max(form.s[atk], form.s[spa]);
    let score = 0;
    score += now ? 2 : soon ? 1 : 0;
    score += Math.max(-2, Math.min(3, helps.length - fears.length));
    score += total(form) >= 500 ? 2 : total(form) >= 440 ? 1 : 0;
    score += form.s[spe] >= 90 ? 1 : form.s[spe] < 50 ? -1 : 0;
    score += better >= 100 ? 1 : better < 60 ? -2 : 0;          // it has to be able to hit hard
    score += own && own[0] <= 40 ? 1 : 0;
    const reasons = [];
    const last = steps.length ? steps[steps.length - 1][1] : null;
    const stats = `${V.attack(better)} và ${V.speed(form.s[spe])}`;
    reasons.push(steps.length ? `${m.n} tiến hoá thành ${form.n} (${/^Lv /.test(last[0]) ? last[0] : V.method(last[1])}), ${stats}.` : `${m.n} ${stats}.`);
    // a boss it both hits hard and fears is explained once, as a risk: Dragon against Dragon, or Bug against Psychic
    // while Psychic hits its Poison side
    const both = i => helpsAt.some(([j]) => j === i) && fearsAt.some(([j]) => j === i);
    const mirror = i => both(i) && mirrorOf(data, form, readyFor(data, [form], i).foes).length;
    const good = helpsAt.filter(([i]) => !both(i)).map(([i]) => data.bosses[i][1]);
    if (good.length) reasons.push(V.say('good', list([...good.slice(0, 4), ...(good.length > 4 ? [`${good.length - 4} boss khác`] : [])])));
    const mirrored = fearsAt.filter(([i]) => mirror(i)).map(([i]) => i);
    const care = mirrored.length ? [`${list(mirrored.map(i => data.bosses[i][1]))}: ${mirrorText(mirrorOf(data, form, readyFor(data, [form], mirrored[0]).foes)[0])}`] : [];
    for (const [i, t] of fearsAt.filter(([i]) => both(i) && !mirror(i))) {
      const by = form.t.find(a => data.chart[a][t] >= 200);
      care.push(`${data.bosses[i][1]}: ${vt(T[by])} đánh gấp đôi ${vt(T[t])}, nhưng ${vt(T[t])} cũng đánh gấp đôi ${form.n}, nên cố ra đòn trước`);
    }
    const plain = fearsAt.filter(([i]) => !both(i)).slice(0, 3);
    if (plain.length) care.push(`${list(plain.map(([i, t]) => `${data.bosses[i][1]} (${vt(T[t])})`))} đánh ${form.n} gấp đôi`);
    if (care.length) reasons.push(V.say('care', care.join('; ')));
    const src = metAs || m, row = metAs && wild(data, metAs).sort((x, y) => x[2] - y[2])[0];
    reasons.push(V.say('where', (row ? `${src.n} ở ${data.locs[row[0]]} (${lvText(row[2], row[3])})` : `${src.n} ${whereFrom(data, src)}`)
      + (now ? ', gần level bạn bây giờ' : met != null && !soon ? ', muộn hơn chỗ bạn đang chơi' : '')));
    // a strong move of its own type still to come after it is met (never one it already knows when caught)
    const tip = [...form.lm, ...(m.lm || [])].filter(x => strongOwn(x) && x[0] > (met || 1)).sort((x, y) => x[0] - y[0])[0];
    if (tip) reasons.push(V.say('tip', `sẽ học ${data.moves[tip[1]][0]}, chiêu ${vt(T[data.moves[tip[1]][1]])} mạnh, ở Lv ${tip[0]}`));
    return { score, reasons, form, helps };
  }
  function worth(data, { mon, other = null, boss = 0 }) {
    const m = byId(data, mon);
    if (!m) return { kind: 'worth', decision: 'Không tìm thấy Pokémon này', reasons: [], verdict: 'skip' };
    const a = worthScore(data, m, Math.max(0, boss));
    if (other != null && byId(data, other)) {
      const o = byId(data, other), b = worthScore(data, o, Math.max(0, boss));
      const [win, lose, wa, wb] = a.score >= b.score ? [m, o, a, b] : [o, m, b, a];
      return { kind: 'worth', decision: `Chọn ${win.n} hơn ${lose.n}`, verdict: a.score >= b.score ? 'good' : 'ok',
        reasons: [wa.reasons[0], wb.reasons[0], `${win.n} có lợi thế trước ${wa.helps.length} boss tới, ${lose.n} trước ${wb.helps.length}.`,
          ...wa.reasons.filter(r => r.startsWith('📍'))] };
    }
    const verdict = a.score >= 5 ? 'good' : a.score >= 3 ? 'ok' : 'skip';
    return { kind: 'worth', verdict, reasons: a.reasons.slice(0, 5),
      decision: verdict === 'good' ? 'Có, đáng nuôi' : verdict === 'ok' ? 'Tạm được' : 'Không nên nuôi' };
  }

  /* How this Pokémon learns a move: its own level-up list, an earlier form's (it may already know it), or a TM/HM. */
  function howLearns(data, m, idx) {
    const own = m.lm.find(([, i]) => i === idx);
    if (own) return own[0] > 1 ? `học ở Lv ${own[0]}` : 'biết sẵn từ đầu';
    const bits = BigInt('0x' + (m.tm || '0'));
    const tm = data.tms.findIndex(([, i], k) => i === idx && (bits >> BigInt(k) & 1n));
    if (tm >= 0) return `học bằng ${data.tms[tm][0]}`;
    for (let p = m.f && byId(data, m.f), k = 0; p && k < 3; p = p.f && byId(data, p.f), k++) {
      const l = p.lm.find(([, i]) => i === idx);
      if (l) return `học được khi còn là ${p.n}, ở Lv ${l[0]}`;
    }
    return null;
  }
  /* Should X learn move M (typed, no photo): M against X's best attack of its own level-up moves. */
  function moveFor(data, { mon, move, boss = -1 }) {
    const m = byId(data, mon), mv = data.moves[move];
    if (!m || !mv) return { kind: 'move', decision: 'Không tìm thấy Pokémon hoặc chiêu này', reasons: [], good: false };
    const how = howLearns(data, m, move);
    if (!how) return { kind: 'move', good: false, decision: `${m.n} không học được ${mv[0]} trong ${data.name}`,
      reasons: [`${mv[0]} không có trong chiêu học theo level hay TM của ${m.n} trong ${data.name}.`] };
    const ace = boss >= 0 ? bossAce(data, boss) : null;
    const ctx = { ace, boss, strongest: 0 };
    // compare with what it can have by now: level-up attacks up to the boss ahead (or up to this move's level)
    const ownLv = (m.lm.find(([, i]) => i === move) || [100])[0];
    const cap = boss >= 0 ? aceLevel(data.bosses[boss]) + 2 : ownLv;
    const attacks = [...new Set([...m.lm.filter(([lv]) => lv <= cap).map(([, i]) => i), move])].filter(i => data.moves[i][2] > 1);
    ctx.strongest = Math.max(40, ...attacks.map(i => scoreMove(data, m, i, ctx)));
    const score = scoreMove(data, m, move, ctx);
    const good = score >= ctx.strongest * 0.7;
    const reasons = [why(data, m, move, ctx) + '.', `${m.n} ${how}.`];
    reasons.push(V.say('tip', 'gửi ảnh chiêu của nó bằng nút + để xem nên thay chiêu nào'));
    return { kind: 'move', good, reasons, decision: good ? `${mv[0]} là chiêu tốt cho ${m.n}` : `${mv[0]} không đáng giữ chỗ trên ${m.n}` };
  }

  /* moves that cost a turn or the user itself: never in a suggested set */
  const RISKY = new Set(['Hyper Beam', 'Giga Impact', 'Blast Burn', 'Frenzy Plant', 'Hydro Cannon', 'Rock Wrecker', 'Roar of Time',
    'Explosion', 'Self-Destruct', 'Selfdestruct', 'Memento', 'Final Gambit', 'Healing Wish', 'Lunar Dance',
    'Dream Eater', 'Focus Punch', 'Last Resort', 'Snore', 'Belch', 'Synchronoise']);   // and moves that only work in some turns
  /* Best moveset for X at a level, without a photo: its strongest attack of each own type, an attack that hits the
     coming bosses hard, a move that boosts its attacking stat or Speed, then another attack of a new type. Only moves it
     can have: level-up moves (its own or an earlier form's) up to `level`, and TMs. */
  function moveset(data, { mon, level = 100, boss = -1 }) {
    const m = byId(data, mon);
    if (!m) return { kind: 'moveset', decision: 'Không tìm thấy Pokémon này', reasons: [], moves: [] };
    const T = data.types, how = new Map();
    // an earlier form only learns what it reaches before it evolves (Tepig never gets to Lv 43 as Tepig)
    for (let p = m, cap = level, k = 0; p && k < 3; k++) {
      for (const [lv, i] of p.lm) if (lv <= cap && !how.has(i)) how.set(i, p === m ? `Lv ${Math.max(1, lv)}` : `khi còn là ${p.n}, Lv ${Math.max(1, lv)}`);
      const evo = /^Lv (\d+)/.exec(((p.m || [[]])[0] || [])[0] || '');
      if (evo) cap = Math.min(cap, +evo[1]);
      p = p.f && byId(data, p.f);
    }
    const bits = BigInt('0x' + (m.tm || '0'));
    data.tms.forEach(([name, i], k) => { if (/^TM/.test(name) && (bits >> BigInt(k) & 1n) && !how.has(i)) how.set(i, name); });
    const ctx = { ace: boss >= 0 ? bossAce(data, boss) : null, boss, strongest: 0 };
    const usable = [...how.keys()].filter(i => !RISKY.has(data.moves[i][0]) && !(data.moves[i][6] || {}).k);
    const attacks = usable.filter(i => data.moves[i][2] > 1 && data.moves[i][3] > 1 && (data.moves[i][4] || 100) >= 70);
    // a TM has to be found first (and some come late): a level-up move is preferred unless the TM is much stronger
    const score = i => scoreMove(data, m, i, ctx) * (/^TM/.test(how.get(i)) ? 0.7 : 1);
    attacks.sort((a, b) => score(b) - score(a));
    const picks = [], why = new Map(), typeOf = i => data.moves[i][1];
    const take = (i, w) => { if (i != null && !picks.includes(i) && picks.length < 4) { picks.push(i); why.set(i, w); } };
    for (const t of m.t) take(attacks.find(i => typeOf(i) === t), `chiêu ${vt(T[t])} mạnh nhất, cùng hệ nên mạnh thêm 1,5 lần`);
    // coverage: the attack of a new type that hits the most coming bosses' main types hard
    const mains = nextBosses(data, Math.max(0, boss)).map(i => [data.bosses[i][1], readyFor(data, [m], i).main]);
    const hitBy = i => mains.filter(([, t]) => data.chart[typeOf(i)][t] >= 200).map(([n]) => n);
    const cover = attacks.filter(i => !picks.some(j => typeOf(j) === typeOf(i)) && hitBy(i).length).sort((a, b) => hitBy(b).length - hitBy(a).length || score(b) - score(a))[0];
    if (cover != null) take(cover, `đánh gấp đôi ${list(hitBy(cover))}`);
    // a boost of its better attacking stat or Speed, the one raising more of them first
    const { atk, spa, spe } = statSlots(data), mine = style(data, m) === 'physical' ? atk : spa;
    const raises = i => ((data.moves[i][6] || {}).s || []).filter(([s, c]) => c > 0 && (s === mine || s === spe)).map(([s]) => s);
    const boost = usable.filter(i => data.moves[i][2] === 1 && (data.moves[i][6] || {}).u && raises(i).length).sort((a, b) => raises(b).length - raises(a).length)[0];
    if (boost != null) take(boost, `tăng ${list(raises(boost).map(s => V.stat(data.stats[s])))} trước, rồi các đòn sau mạnh hơn`);
    for (const i of attacks) take(!picks.some(j => typeOf(j) === typeOf(i)) ? i : null, `chiêu ${vt(T[typeOf(i)])} để đánh thêm hệ khác`);
    for (const i of attacks) take(i, `chiêu ${vt(T[typeOf(i)])} mạnh`);
    const reasons = picks.map(i => `${data.moves[i][0]}: ${why.get(i)} (${how.get(i)})`);
    // a stronger attack of its own type still to come
    const best = Math.max(0, ...picks.filter(i => m.t.includes(typeOf(i))).map(i => scoreMove(data, m, i, ctx)));
    const later = m.lm.filter(([lv, i]) => lv > level && data.moves[i][2] > 1 && m.t.includes(typeOf(i)) && !RISKY.has(data.moves[i][0]) && scoreMove(data, m, i, ctx) > best)[0];
    reasons.push(V.say('tip', `tính cho khoảng Lv ${level}` + (later ? `; sẽ học ${data.moves[later[1]][0]}, mạnh hơn, ở Lv ${later[0]}` : '')));
    if (!picks.length) return { kind: 'moveset', decision: `${m.n} không có chiêu tấn công nào để gợi ý`, moves: [],
      reasons: [`${m.n} chiến đấu theo cách riêng; hãy giữ các chiêu nó tự học.`] };
    return { kind: 'moveset', decision: `Bộ chiêu cho ${m.n}: ${picks.map(i => data.moves[i][0]).join(', ')}`, reasons, moves: picks };
  }

  const rateText = (a, b) => b ? ` · ${a === b ? b : a + '–' + b}%` : '';
  const rowText = (data, r) => `${data.locs[r[0]]}: ${V.meth(data.meths[r[1]])}, ${lvText(r[2], r[3])}${rateText(r[4], r[5])}${r[6] ? ' · ' + V.note(r[6]) : ''}.`;
  /* Where to catch X: the earliest place first (lowest level), then up to three more, with method, levels and rate. */
  function catchMon(data, { mon }) {
    const m = byId(data, mon);
    if (!m) return { kind: 'catch', decision: 'Không tìm thấy Pokémon này', reasons: [] };
    if (m.e && m.e.length) {
      // wild places first (lowest level first), in-game trades after them
      const trades = m.e.filter(e => !wild(data, m).includes(e));
      const rows = [...wild(data, m).sort((x, y) => x[2] - y[2] || x[0] - y[0]), ...trades];
      const first = rows[0];
      if (!wild(data, m).length) return { kind: 'catch', decision: `${m.n}: đổi với người trong game ở ${data.locs[first[0]]}`,
        reasons: [`${m.n} không có ngoài tự nhiên trong ${data.name}; hãy đổi với người trong game ở ${data.locs[first[0]]}.`] };
      return { kind: 'catch', decision: `${m.n}: ${data.locs[first[0]]} (${lvText(first[2], first[3])})`,
        reasons: rows.slice(0, 4).map(r => trades.includes(r) ? `${data.locs[r[0]]}: đổi với người trong game.` : rowText(data, r)) };
    }
    const pre = m.f && byId(data, m.f);
    // only in the other version: say so, unless an earlier form can be caught here
    if (m.bo && !(pre && firstMet(data, pre).lv != null)) return { kind: 'catch', decision: `${m.n} chỉ có trong ${m.bo}`, reasons: [`Hãy trao đổi từ bản ${m.bo}.`] };
    if (pre) {
      const how = (m.m || [['', '']])[0];
      return { kind: 'catch', decision: `${m.n}: tiến hoá ${pre.n} ${evoText(how)}`,
        reasons: [`${m.n} không có ngoài tự nhiên trong ${data.name}.`, `${pre.n} ${whereFrom(data, pre)}.`] };
    }
    if (m.bo) return { kind: 'catch', decision: `${m.n} chỉ có trong ${m.bo}`, reasons: [`Hãy trao đổi từ bản ${m.bo}.`] };
    return { kind: 'catch', decision: `${m.n} không có ngoài tự nhiên trong ${data.name}`, reasons: ['Có thể nhận từ sự kiện, quà tặng hoặc trao đổi.'] };
  }
  /* What's rare at a place: rates of 10% or less, and one-off encounters, rarest first. */
  function rareAt(data, { place }) {
    const name = data.locs[place];
    const rows = data.mons.flatMap(m => (m.e || []).filter(e => e[0] === place).map(e => [m, e]));
    const rare = rows.filter(([, e]) => e[5] <= 10).sort((x, y) => x[1][5] - y[1][5]);
    const seen = new Set(), names = [];
    for (const [m] of rare) if (!seen.has(m.i)) { seen.add(m.i); names.push(m.n); }
    if (!names.length) return { kind: 'catch', decision: `${name} không có con hiếm`, reasons: [`Mọi Pokémon ở ${name} đều xuất hiện hơn 10%.`] };
    return { kind: 'catch', decision: `Con hiếm ở ${name}: ${names.slice(0, 5).join(', ')}`,
      reasons: rare.slice(0, 6).map(([m, e]) => `${m.n}: ${V.meth(data.meths[e[1]])}, ${lvText(e[2], e[3])}${e[5] ? rateText(e[4], e[5]) : ' · chỉ một lần'}${e[6] ? ' · ' + V.note(e[6]) : ''}.`) };
  }

  /* When and how X evolves, and whether to wait: moves it learns sooner than its evolution does, or (stone, trade,
     friendship) good moves it would never learn by level after evolving. */
  function evolve(data, { mon }) {
    const m = byId(data, mon);
    if (!m) return { kind: 'evolve', decision: 'Không tìm thấy Pokémon này', reasons: [] };
    const kids = data.mons.filter(x => x.f === m.i);
    if (!kids.length) {
      const pre = m.f && byId(data, m.f);
      return { kind: 'evolve', decision: `${m.n} không tiến hoá`, reasons: [pre ? `${m.n} là dạng cuối: ${pre.n} tiến hoá thành ${m.n} (${V.method((m.m || [['', '?']])[0][1])}).` : `${m.n} không có dạng tiến hoá.`] };
    }
    const y = kids[0], how = (y.m || [['', '']])[0], byLevel = /^Lv (\d+)/.exec(how[0]);
    const good = i => { const v = data.moves[i]; return v[2] > 1 ? v[3] >= 60 : !!(v[6] && v[6].u && v[6].s); };
    const at = (who, i) => (who.lm.find(([, k]) => k === i) || [null])[0];
    const reasons = [];
    if (byLevel) {
      const n = +byLevel[1];
      // only waits worth making: a few levels past the evolution level
      const wait = m.lm.filter(([lv, i]) => lv >= n && lv <= n + 8 && good(i) && (at(y, i) == null || at(y, i) > lv))
        .slice(0, 2).map(([lv, i]) => V.say('tip', `chờ tới Lv ${lv} để học ${data.moves[i][0]} sớm hơn${at(y, i) ? ` (${y.n} học ở Lv ${at(y, i)})` : ` (${y.n} không học chiêu này bằng level)`}`));
      reasons.push(...wait);
      if (!wait.length) reasons.push(`Tiến hoá ở Lv ${n} không bị mất chiêu nào.`);
    } else {
      // moves it can reach soon in this form (within 15 levels of becoming it, or of being met)
      const since = (/^Lv (\d+)/.exec((m.m || [['']])[0][0]) || [])[1] || firstMet(data, m).lv || 1;
      const lost = m.lm.filter(([lv, i]) => lv > 1 && lv <= +since + 15 && good(i) && at(y, i) == null).slice(-2)
        .map(([lv, i]) => `${data.moves[i][0]} (Lv ${lv})`);
      reasons.push(lost.length ? V.say('tip', `sau khi tiến hoá, ${y.n} không học thêm chiêu bằng level: hãy học ${list(lost)} trước`) : `${y.n} vẫn học chiêu bằng level, nên tiến hoá lúc nào cũng được.`);
    }
    reasons.push(`Chỉ số tổng: ${total(m)} → ${total(y)}.`);
    if (kids.length > 1) reasons.push(`${m.n} cũng có thể thành ${list(kids.slice(1).map(k => `${k.n} (${V.method((k.m || [['', '?']])[0][1])})`))}.`);
    return { kind: 'evolve', reasons, decision: byLevel ? `${m.n} tiến hoá ở Lv ${byLevel[1]} thành ${y.n}` : `${m.n} tiến hoá thành ${y.n}: ${V.method(how[1])}` };
  }

  /* Type matchups: what X is weak to; what hits type T hard; X against Y. */
  function typeMatchups(data, { mon = null, type = -1, other = null }) {
    const T = data.types, m = mon != null && byId(data, mon), o = other != null && byId(data, other);
    const defend = ts => T.map((_, a) => [a, ts.reduce((p, d) => p * data.chart[a][d] / 100, 1)]);
    const named = (rows, f) => rows.filter(([, v]) => f(v)).map(([a, v]) => V.type(T[a]) + (v >= 4 ? ' (×4)' : v > 0 && v <= 0.25 ? ' (×¼)' : ''));
    const hitList = ts => list(T.filter((_, d) => ts.some(a => data.chart[a][d] >= 200)).map(V.type));
    if (m && o) {
      const mo = mult(data, m.t, o.t), om = mult(data, o.t, m.t);
      const edge = mo > om ? m.n : om > mo ? o.n : null;
      return { kind: 'matchup', decision: `${m.n} đấu ${o.n}: ${edge ? edge + ' có lợi thế' : 'ngang nhau về hệ'}`,
        reasons: [`Hệ của ${m.n} đánh ${o.n} ×${mo}.`, `Hệ của ${o.n} đánh ${m.n} ×${om}.`] };
    }
    if (m) {
      // Levitate (when it is the only ability) makes Ground moves miss
      const lev = (m.a || []).length && m.a.every(([i]) => data.abil[i] === 'Levitate') && T.includes('Ground');
      const rows = defend(m.t).map(([a, v]) => [a, lev && T[a] === 'Ground' ? 0 : v]), weak = named(rows, v => v >= 2);
      const resist = named(rows, v => v > 0 && v < 1), immune = named(rows, v => v === 0);
      return { kind: 'matchup', decision: weak.length ? `${m.n} yếu với hệ ${list(weak)}` : `${m.n} không yếu với hệ nào`,
        reasons: [resist.length ? `Chịu tốt hệ ${list(resist)}.` : 'Không chịu tốt hệ nào.',
          ...(immune.length ? [`Miễn nhiễm hệ ${list(immune)}${lev ? ' (Levitate: chiêu hệ Đất đánh trượt)' : ''}.`] : []),
          hitList(m.t) ? `Hệ của ${m.n} đánh gấp đôi hệ ${hitList(m.t)}.` : `Hệ của ${m.n} không đánh gấp đôi hệ nào.`] };
    }
    if (type >= 0) {
      const by = named(defend([type]), v => v >= 2), resist = named(defend([type]), v => v > 0 && v < 1);
      return { kind: 'matchup', decision: `Đánh hệ ${V.type(T[type])} bằng hệ ${list(by)}`,
        reasons: [hitList([type]) ? `Chiêu hệ ${V.type(T[type])} đánh gấp đôi hệ ${hitList([type])}.` : `Chiêu hệ ${V.type(T[type])} không đánh gấp đôi hệ nào.`,
          resist.length ? `Hệ ${V.type(T[type])} chịu tốt hệ ${list(resist)}.` : `Hệ ${V.type(T[type])} không chịu tốt hệ nào.`] };
    }
    return { kind: 'matchup', decision: 'Pokémon hay hệ nào?', reasons: ['Ghi tên một Pokémon hoặc một hệ, ví dụ "Seismitoad yếu hệ gì".'] };
  }
  /* Facts: types, stats, abilities, evolution; with a move, how (or whether) it learns it. */
  function info(data, { mon, move = -1 }) {
    const m = byId(data, mon);
    if (!m) return { kind: 'info', decision: 'Không tìm thấy Pokémon này', reasons: [] };
    if (move >= 0) {
      const how = howLearns(data, m, move), name = data.moves[move][0];
      const lv = /^học ở Lv (\d+)$/.exec(how || ''), tm = /^học bằng (\S+)$/.exec(how || '');
      return { kind: 'info', reasons: [how ? `${m.n} ${how}.` : `${name} không có trong chiêu học theo level hay TM của ${m.n} trong ${data.name}.`],
        decision: !how ? `${m.n} không học được ${name} trong ${data.name}` : lv ? `${m.n} học ${name} ở Lv ${lv[1]}` : tm ? `${m.n} học ${name} bằng ${tm[1]}`
          : how === 'biết sẵn từ đầu' ? `${m.n} biết sẵn ${name} từ đầu` : `${m.n} ${how.replace('học được', 'học được ' + name)}` };
    }
    const T = data.types, { form } = finalForm(data, m);
    const abil = (m.a || []).map(([i, h]) => data.abil[i] + (h ? ' (ẩn)' : ''));
    const from = Math.max(1, +(/^Lv (\d+)/.exec((m.m || [['']])[0][0]) || [0, 1])[1]);
    const later = m.lm.filter(([lv]) => lv >= from && lv > 1).slice(0, 8).map(([lv, i]) => `Lv ${lv} ${data.moves[i][0]}`);
    return { kind: 'info', decision: `${m.n}: ${V.types(m.t.map(t => T[t]))} · chỉ số tổng ${total(m)}`, reasons: [
      data.stats.map((n, i) => `${V.stat(n)} ${m.s[i]}`).join(' · ') + '.',
      ...(abil.length ? [`Đặc tính: ${abil.join(', ')}.`] : []),
      form !== m ? `Dạng cuối: ${form.n}.` : (m.f ? `${m.n} là dạng cuối (tiến hoá từ ${byId(data, m.f).n}).` : `${m.n} không tiến hoá.`),
      ...(later.length ? [`Chiêu theo level: ${later.join(', ')}.`] : [])] };
  }

  /* Is the team ready for the boss, and if not, who to swap for whom (mon ids). */
  function team(data, { team: ids = [], caught = [], boss = -1 }) {
    const b = data.bosses[boss], members = ids.map(id => byId(data, id)).filter(Boolean);
    if (!b) return { kind: 'team', decision: 'Chưa có boss để chuẩn bị', reasons: [`${data.name} chưa có danh sách boss trong app.`], swapOut: null, swapIn: null };
    if (!members.length) return { kind: 'team', decision: 'Hãy thêm đội trước', reasons: ['Đánh dấu đội bằng nút ☆ Team ở trang từng Pokémon, hoặc gửi ảnh đội bằng nút +, rồi hỏi lại.'], swapOut: null, swapIn: null };
    const foes = b[5].map(([id]) => byId(data, id)).filter(Boolean);
    const main = b[4] >= 0 ? b[4] : (bossAce(data, boss) || foes[0]).t[0];
    const T = data.types;
    const hitsMain = members.filter(m => mult(data, m.t, [main]) >= 2);
    const weakToMain = members.filter(m => mult(data, [main], m.t) >= 2);
    const ready = hitsMain.length > 0 && weakToMain.length * 2 <= members.length;
    if (ready) return { kind: 'team', decision: `Đội đã sẵn sàng gặp ${b[1]}`, swapOut: null, swapIn: null,
      reasons: [`${list(hitsMain.map(m => m.n))} đánh gấp đôi vào Pokémon ${vt(T[main])}.`,
        weakToMain.length ? `Chỉ ${list(weakToMain.map(m => m.n))} bị chiêu ${vt(T[main])} đánh gấp đôi.` : `Không ai trong đội bị chiêu ${vt(T[main])} đánh gấp đôi.`] };
    const out = members.slice().sort((x, y) => matchup(data, x, foes) - matchup(data, y, foes))[0];
    const pool = m => !ids.includes(m.i) && !m.x;
    const rank = (x, y) => matchup(data, y, foes) - matchup(data, x, foes) || y.s.reduce((a, c) => a + c, 0) - x.s.reduce((a, c) => a + c, 0) || (y.cr || 0) - (x.cr || 0);
    const fromCaught = caught.map(id => byId(data, id)).filter(m => m && pool(m)).sort(rank)[0];
    // wild ones only if they turn up by this boss's level, so the advice does not point at a late-game area
    const top = Math.max(...b[5].map(x => x[1]));
    const early = m => m.e && Math.min(...m.e.map(r => r[2])) <= top;
    const fromWild = data.mons.filter(m => pool(m) && early(m)).sort(rank)[0];
    const pick = fromCaught && matchup(data, fromCaught, foes) > matchup(data, out, foes) ? fromCaught : fromWild;
    if (!pick) return { kind: 'team', decision: `Không có lựa chọn tốt hơn cho ${b[1]}`, reasons: [`Không con nào bạn đã bắt, hay bắt được tới lúc này, đấu tốt hơn trước ${b[1]}.`], swapOut: null, swapIn: null };
    const firstSeen = pick.e ? pick.e.slice().sort((x, y) => x[2] - y[2])[0] : null;
    const where = pick === fromCaught ? `${pick.n} đã có trong danh sách đã bắt` : `${pick.n} bắt được ở ${data.locs[firstSeen[0]]}`;
    const beaten = [...new Set(foes.filter(f => mult(data, pick.t, f.t) >= 2).map(f => f.n))];
    const pickHits = mult(data, pick.t, [main]) >= 2, pickSafe = mult(data, [main], pick.t) < 1;
    return { kind: 'team', decision: `Đổi ${out.n} lấy ${pick.n}`, swapOut: out.i, swapIn: pick.i, reasons: [
      `${b[1]} dùng Pokémon ${vt(T[main])} (${list([...new Set(foes.map(f => f.n))])}), và ${hitsMain.length ? 'đội bạn phần lớn yếu trước chúng' : 'không ai trong đội đánh gấp đôi vào ' + vt(T[main])}.`,
      `${out.n} đấu kém nhất trước đội của ${b[1]}${mult(data, [main], out.t) >= 2 ? `: bị chiêu ${vt(T[main])} đánh gấp đôi` : ''}.`,
      `${pick.n} ${pickHits ? `đánh gấp đôi vào Pokémon ${vt(T[main])}` : beaten.length ? `đánh gấp đôi vào ${list(beaten)}` : 'đấu tốt với đội đó'}${pickSafe ? ` và ít bị chiêu ${vt(T[main])} gây sát thương` : ''}; ${where}.`] };
  }

  /* Which advisor a typed question is for, and which Pokémon it is about (a name in the text, or "it" = the last one
     asked about). 'which' = it needs a Pokémon and none is known; 'free' = only the optional model can try it. */
  function route(data, text, { lastMon = null } = {}) {
    const t = ' ' + text.toLowerCase().replace(/[^a-z0-9é♀♂.'\- ]/g, ' ') + ' ';
    const named = data.mons.filter(m => t.includes(' ' + m.n.toLowerCase() + ' ')).sort((a, b) => b.n.length - a.n.length)[0];
    const mon = named ? named.i : null;
    const has = re => re.test(t);
    let kind = 'free';
    if (has(/\b(hold|holds|holding|held|item|items)\b/)) kind = 'items';
    else if (has(/\b(team|swap|switch|who|boss|gym|leader|party)\b/)) kind = 'team';
    else if (has(/\b(learn|learns|forget|move|moves|replace|delete|attack|attacks)\b/)) kind = 'moves';
    if (kind === 'team') {
      const named = data.bosses.findIndex(b => t.includes(' ' + b[1].toLowerCase() + ' '));
      return { kind, mon, boss: named };
    }
    if (kind === 'free') return { kind, mon: mon ?? lastMon };
    const who = mon ?? lastMon;
    return who == null ? { kind: 'which', mon: null } : { kind, mon: who };
  }

  /* The plain-text context the optional chat model answers from: the game, the Pokémon, the app's own answer. */
  function facts(data, answer, { mon = null, team = [], boss = -1 } = {}) {
    const m = mon != null ? byId(data, mon) : null, b = data.bosses[boss];
    return [
      `Game: Pokémon ${data.name} (Generation ${data.gen}).`,
      m ? `Pokémon: ${m.n}, ${m.t.map(t => data.types[t]).join('/')} type; base stats ${data.stats.map((s, i) => `${s} ${m.s[i]}`).join(', ')}.` : '',
      answer ? `The app's answer: ${answer.decision}.` : '',
      answer ? 'Why:\n' + answer.reasons.map(r => '- ' + r).join('\n') : '',
      team.length ? `Team: ${team.map(id => (byId(data, id) || {}).n).filter(Boolean).join(', ')}.` : '',
      b ? `Next boss: ${b[1]} (${b[2]})${b[4] >= 0 ? `, ${data.types[b[4]]} type` : ''}.` : '',
    ].filter(Boolean).join('\n');
  }

  return { moves, items, nextBoss, nextBosses, rateTeam, beatBoss, levelFor, teamFit, whereFrom, sourceNear, worth, finalForm, moveFor, moveset, howLearns, catchMon, rareAt, evolve, matchup: typeMatchups, info, teamLevels, team, route, facts, _scoreMove: scoreMove, _style: style, _statSlots: statSlots, _bossAce: bossAce, _hitsHard: hitsHard };
})();
if (typeof module === 'object' && module.exports) module.exports = Advise;
