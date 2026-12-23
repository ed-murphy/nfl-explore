{
// [team name, field color, highlight color]. White text must stay readable on the field color.
const TEAMS = {
  'AFC East': { BUF: ['Buffalo Bills', '#00338d', '#ff9aa5'], MIA: ['Miami Dolphins', '#00646a', '#ffb27a'], NE: ['New England Patriots', '#002244', '#ff8f9a'], NYJ: ['New York Jets', '#115740', '#ffd84d'] },
  'AFC North': { BAL: ['Baltimore Ravens', '#241773', '#f0c24b'], CIN: ['Cincinnati Bengals', '#1c1a19', '#ff7a3d'], CLE: ['Cleveland Browns', '#4a2a10', '#ff8a3d'], PIT: ['Pittsburgh Steelers', '#1a1c1e', '#ffb612'] },
  'AFC South': { HOU: ['Houston Texans', '#03202f', '#ff8591'], IND: ['Indianapolis Colts', '#002c5f', '#ffd84d'], JAX: ['Jacksonville Jaguars', '#005f6e', '#f0cc6a'], TEN: ['Tennessee Titans', '#0c2340', '#7cc4ff'] },
  'AFC West': { DEN: ['Denver Broncos', '#0a2343', '#ff8b4a'], KC: ['Kansas City Chiefs', '#a50f26', '#ffc72c'], LV: ['Las Vegas Raiders', '#17191b', '#ffd84d'], LAC: ['Los Angeles Chargers', '#00629b', '#ffcf3d'] },
  'NFC East': { DAL: ['Dallas Cowboys', '#002a5c', '#ffd84d'], NYG: ['New York Giants', '#0b2265', '#ff8a97'], PHI: ['Philadelphia Eagles', '#004c54', '#7df09a'], WAS: ['Washington Commanders', '#5a1414', '#ffb612'] },
  'NFC North': { CHI: ['Chicago Bears', '#0b162a', '#ff8a4c'], DET: ['Detroit Lions', '#005a8c', '#ffd84d'], GB: ['Green Bay Packers', '#203731', '#ffb612'], MIN: ['Minnesota Vikings', '#4f2683', '#ffc62f'] },
  'NFC South': { ATL: ['Atlanta Falcons', '#26282b', '#ff7f8a'], CAR: ['Carolina Panthers', '#101820', '#3dbcff'], NO: ['New Orleans Saints', '#1f1b15', '#e0c68c'], TB: ['Tampa Bay Buccaneers', '#7a0a14', '#ffa85c'] },
  'NFC West': { ARI: ['Arizona Cardinals', '#7d1230', '#ffc53d'], LA: ['Los Angeles Rams', '#003594', '#ffd100'], SF: ['San Francisco 49ers', '#a00000', '#f0d08a'], SEA: ['Seattle Seahawks', '#0c2340', '#7bea3c'] },
};
const START_TEAM = 'PHI';

// Field positions: [wide x%, wide y%, phone x%, phone y%].
// The defense faces down the screen, so its left side is on the right.
const OFFENSE = {
  WR1: [8, 57, 11, 68], WR2: [80, 64, 70, 68], WR3: [92, 57, 90, 68],
  LT: [32, 57, 10, 56], LG: [41, 57, 30, 56], C: [50, 57, 50, 56], RG: [59, 57, 70, 56], RT: [68, 57, 90, 56],
  TE: [21, 60, 32, 68], QB: [50, 73.5, 50, 77], RB: [50, 88, 50, 89], FB: [61, 80, 74, 84],
};
const SECONDARY = { LCB: [92, 34, 88, 16], RCB: [8, 34, 12, 16], NB: [80, 20, 74, 6.5], FS: [62, 9, 62, 16], SS: [38, 9, 37, 16] };
const DEFENSE = {
  '3-4': {
    LDE: [60, 39, 76, 40], NT: [50, 39, 50, 40], RDE: [40, 39, 24, 40],
    WLB: [72, 34, 88, 28], LILB: [56, 24, 62, 28], RILB: [44, 24, 37, 28], SLB: [28, 34, 12, 28], ...SECONDARY,
  },
  '4-3': {
    LDE: [65, 39, 88, 40], LDT: [55, 39, 62, 40], RDT: [45, 39, 37, 40], RDE: [35, 39, 12, 40],
    WLB: [68, 22, 80, 28], MLB: [50, 21, 50, 28], SLB: [32, 22, 20, 28], ...SECONDARY,
  },
};
const WR = ['WR1', 'WR2', 'WR3'], EXTRA = ['FB', 'NB'];

const { teams, season, start, end } = window.DEPTH;
const $ = id => document.getElementById(id);
const DAY = 864e5, ms = s => Date.parse(s + 'T00:00Z'), first = ms(start), N = (ms(end) - first) / DAY;
const iso = offset => new Date(first + offset * DAY).toISOString().slice(0, 10);
const fmt = (offset, o = { month: 'short', day: 'numeric' }) => new Date(first + offset * DAY).toLocaleDateString('en-US', { timeZone: 'UTC', ...o });
const esc = s => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const label = pos => pos.replace(/\d$/, '');
const info = Object.assign({}, ...Object.values(TEAMS));
const phone = matchMedia('(max-width:900px)');

// Work out what changed on each stored day, against the last time each position was listed.
function load(code) {
  const t = teams[code];
  if (t.days) return t;
  const name = v => v === -1 ? 'unnamed player' : t.names[v];
  let known = {}, front = null;
  t.days = t.rows.map(([off, dayFront, cur]) => {
    const d = { off, cur, front: dayFront || front, notes: [], fresh: new Set() };
    const add = (pos, text) => { d.notes.push(`<b>${label(pos)}: ${esc(name(cur[pos]))}</b>${text}`); d.fresh.add(pos); };
    const layout = DEFENSE[d.front] || DEFENSE['3-4'], defense = Object.keys(layout).filter(p => p in cur);
    d.full = [...Object.keys(OFFENSE), ...Object.keys(layout)].every(p => p === 'FB' || p in cur);
    let compare = Object.keys(cur).filter(p => !WR.includes(p));
    if (front && d.front !== front) {
      // An incomplete update under another front is a glitch: show it, don't compare with it.
      if (defense.length < Object.keys(layout).length) return d;
      const before = Object.keys(DEFENSE[front]).map(p => known[p]);
      d.switched = `Base defense changed from ${front} to ${d.front}. `;
      for (const p of defense) if (!before.includes(cur[p])) add(p, ' joins the starters');
      compare = compare.filter(p => p in OFFENSE);
      for (const p in DEFENSE[front]) delete known[p];
    }
    front = d.front;
    for (const p of compare) if (p in known && cur[p] !== known[p]) add(p, ` for ${esc(name(known[p]))}`);
    // Receivers trading spots with each other is not a change.
    if (WR.every(p => p in cur && p in known)) {
      const was = WR.map(p => known[p]), out = was.filter(v => !WR.some(p => cur[p] === v));
      for (const p of WR) if (!was.includes(cur[p])) add(p, ` for ${esc(name(out.shift()))}`);
    }
    known = { ...known, ...cur };
    return d;
  });
  t.changes = t.days.filter(d => d.notes.length || d.switched);
  return t;
}

let team, at = N;
function show(offset, save = true) {
  at = Math.max(0, Math.min(N, Math.round(offset)));
  const { days, changes, names, missing } = load(team), date = iso(at);
  const d = days.findLast(d => d.off <= at) || days[0], listed = !missing.includes(at), today = d.off === at;
  $('date').value = date; $('range').value = at; $('range').setAttribute('aria-valuetext', fmt(at));
  $('prev').disabled = !changes.some(c => c.off < at); $('next').disabled = !changes.some(c => c.off > at); $('last').disabled = at === N;
  $('def').textContent = `Defense (${d.front} base)`;

  const layout = { ...OFFENSE, ...DEFENSE[d.front] }, k = phone.matches ? 2 : 0;
  $('men').innerHTML = Object.entries(layout).map(([pos, xy]) => {
    const v = d.cur[pos];
    if (v == null && pos === 'FB') return '';
    const full = v == null ? 'Not listed' : v === -1 ? 'Name missing' : names[v], cut = full.indexOf(' ');
    const cls = ['p', !(pos in OFFENSE) && 'd', EXTRA.includes(pos) && 'x', today && d.fresh.has(pos) && 'n', (v == null || v < 0) && 'gone'].filter(Boolean).join(' ');
    return `<div class="${cls}" style="left:${xy[k]}%;top:${xy[k + 1]}%"><u>${label(pos)}</u><small>${esc(full.slice(0, cut + 1))}</small><strong>${esc(full.slice(cut + 1))}</strong></div>`;
  }).join('');

  const prev = changes.findLast(c => c.off <= at);
  let text = fmt(at, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) + '. ';
  if (!listed) {
    let from = at; while (from > 0 && missing.includes(from)) from--;
    text += `No update that day, so this is the ${fmt(from)} chart. `;
  }
  if (!d.full) text += 'This update was incomplete. ';
  if (today && changes.includes(d)) text += (d.switched || '') + (d.notes.length ? d.notes.join('; ') + '.' : '');
  else text += prev ? `No new starters since ${fmt(prev.off)}.` : 'No changes yet; this is the first lineup in the data.';
  $('status').innerHTML = text;
  if (save) try { history.replaceState(null, '', `#${team}-${date}`); } catch {}
}

function pick(code) {
  team = code;
  const [name, field, highlight] = info[code], { changes } = load(code);
  document.documentElement.style.setProperty('--field', field);
  document.documentElement.style.setProperty('--new', highlight);
  $('title').textContent = `${name} starters`;
  document.title = `${name} starters by date`;
  $('team').value = code;
  $('ticks').innerHTML = changes.map(c => `<i style="left:${c.off / N * 100}%;height:${Math.min(24, 6 + Math.max(1, c.notes.length) * 4)}px"></i>`).join('');
  try { localStorage.setItem('team', code); } catch {}
}

// Links look like #PHI or #PHI-2026-10-18.
function route() {
  const [, code, date] = location.hash.match(/^#([A-Z]{2,3})(?:-(\d{4}-\d\d-\d\d))?$/) || [];
  let saved; try { saved = localStorage.getItem('team'); } catch {}
  pick([code, saved, START_TEAM].find(c => c in teams && c in info));
  const offset = date ? (ms(date) - first) / DAY : N;
  show(isNaN(offset) ? N : offset, false);
}

$('team').innerHTML = Object.entries(TEAMS).map(([division, list]) =>
  `<optgroup label="${division}">${Object.entries(list).map(([code, [name]]) => `<option value="${code}">${name}</option>`).join('')}</optgroup>`).join('');
$('range').max = N; $('date').min = start; $('date').max = end;
$('through').textContent = `${season} season, through ${fmt(N, { month: 'long', day: 'numeric', year: 'numeric' })}`;
$('months').innerHTML = Array.from({ length: N + 1 }, (_, i) => i).filter(i => iso(i).endsWith('-01') && i < N * .97)
  .map(i => `<span style="left:${i / N * 100}%">${fmt(i, { month: 'short' })}</span>`).join('');

$('team').addEventListener('change', e => { pick(e.target.value); show(at); });
$('range').addEventListener('input', e => show(+e.target.value, false));
$('range').addEventListener('change', e => show(+e.target.value));
$('date').addEventListener('change', e => show(e.target.value ? (ms(e.target.value) - first) / DAY : at));
$('prev').addEventListener('click', () => show(load(team).changes.findLast(c => c.off < at).off));
$('next').addEventListener('click', () => show(load(team).changes.find(c => c.off > at).off));
$('last').addEventListener('click', () => show(N));
phone.addEventListener('change', () => show(at, false));
addEventListener('hashchange', route);
route();
}
