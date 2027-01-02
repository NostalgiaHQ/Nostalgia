{
// [game, name, colour, picture, modes: [name, picture]]
const GAMES = {
  cs16: ["Counter-Strike 1.6", "#e8b64c", "classic", { Classic: "classic", "Zombie Plague": "zombie", "Warcraft 3": "war3", Deathmatch: "csdm", GunGame: "gungame" }],
  quake3: ["Quake III Arena", "#ff7a52", "q3ffa", { "Free for All": "q3ffa", "Team Deathmatch": "q3tdm", Tournament: "q3duel", "Capture the Flag": "q3ctf" }],
  hldm: ["Half-Life", "#ffa733", "hlffa", { Deathmatch: "hlffa", "Team Deathmatch": "hltdm", Instagib: "hlinstagib", "Last Man Standing": "hllms", "Capture the Flag": "hlctf" }],
  dod: ["Day of Defeat", "#b9c27a", "dodobj", { Objectives: "dodobj", "Team Deathmatch": "dodtdm", "Snipers Only": "dodsnipers", Realism: "dodrealism" }],
  et: ["Enemy Territory", "#dcb56c", "etobj", { Objective: "etobj" }],
  openarena: ["OpenArena", "#6aa6ff", "oaffa", { "Free for All": "oaffa", Tournament: "oaduel", "Team Deathmatch": "oatdm", "Capture the Flag": "oactf", Elimination: "oaelim" }],
};
const COUNTRIES = { PL: "Poland", DE: "Germany", FR: "France", GB: "United Kingdom", US: "United States", LT: "Lithuania", SE: "Sweden", NL: "Netherlands", BR: "Brazil", IT: "Italy", CZ: "Czechia", FI: "Finland" };
// game|name|mode|map|country|people|bots|places|password
const SAMPLE = `cs16|Dust2 Only 24/7|Classic|de_dust2|DE|27|0|32
cs16|Zombie Night Shift|Zombie Plague|zm_kievpass|PL|24|0|32
quake3|The Longest Yard|Free for All|q3dm17|SE|12|0|16
cs16|Warsaw Warcraft|Warcraft 3|de_inferno|PL|18|2|24
et|Fuel Dump All Night|Objective|fueldump|DE|21|0|24
dod|Anzio Regulars|Objectives|dod_anzio|US|19|0|24
cs16|Nostalgia Official [Classic]|Classic|de_dust2|PL|10|6|22
hldm|Crossfire Forever|Deathmatch|crossfire|GB|14|0|16
openarena|Space Camp|Free for All|oa_dm6|FR|11|1|16
cs16|Gun Game Express|GunGame|gg_mini_dust2|FR|16|0|16
cs16|Aim Lab Vilnius|Deathmatch|fy_pool_day|LT|9|5|20
quake3|Duel Club|Tournament|q3tourney2|FI|2|0|2
hldm|Gauss Lobby|Instagib|stalkyard|NL|7|0|12
cs16|Friday LAN|Classic|de_nuke|CZ|10|0|10|1
dod|Snipers of Avalanche|Snipers Only|dod_avalanche|DE|8|0|20
quake3|Flag Runners|Capture the Flag|q3ctf1|NL|6|2|12
openarena|Blue Base|Capture the Flag|oa_ctf2|DE|5|3|12
hldm|Lambda Flags|Capture the Flag|op4ctf_gunyard|US|4|4|16
cs16|Italian Job|Classic|cs_italy|IT|6|4|20
cs16|Sao Paulo Arena|Deathmatch|fy_iceworld|BR|13|0|16
et|Battery Hill|Objective|battery|GB|5|7|20
dod|Kalt Realism Unit|Realism|dod_kalt|US|3|0|16|1
openarena|Last One Up|Elimination|oa_dm4|SE|4|0|8
hldm|Last Scientist|Last Man Standing|bounce|FR|3|3|10
quake3|Team Rockets|Team Deathmatch|q3dm7|DE|0|4|12
cs16|Aztec Rain|Classic|de_aztec|GB|0|10|20
openarena|Training Room|Free for All|oa_dm1|LT|0|4|8
dod|Flash Point|Team Deathmatch|dod_flash|NL|0|0|24`;
const read = (text) => text.split("\n").map((line) => {
  const [game, name, mode, map, c, people, bots, slots, lock] = line.split("|");
  return { id: name, game, name, mode, map, c, people: +people, bots: +bots, slots: +slots, lock: !!lock };
});
const TODAY = "cs16|Nostalgia Official [Classic]|Classic|de_dust2|PL|0|10|22";
const [look = "a", amount = "busy", first = "table"] = (location.hash.slice(1) || "a-busy-table").split("-");
document.documentElement.className = `look-${look}`;
const all = amount === "none" ? [] : read(amount === "today" ? TODAY : SAMPLE);

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const mark = (game) => `<svg viewBox="0 0 32 32" aria-hidden="true">${MARKS[game]}</svg>`;
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.7 5.8 6.300.800-4.600 4.400 1.200 6.300L12 17.200 6.400 20.300l1.200-6.300L3 9.600l6.300-.8z"/></svg>';
const LOCK = '<svg class="lock" viewBox="0 0 16 16" role="img" aria-label="Needs a password"><path fill="currentColor" d="M3 7h10v8H3z"/><path fill="none" stroke="currentColor" stroke-width="2" d="M5 7V5a3 3 0 0 1 6 0v2"/></svg>';
const COLS = [["fav", "s", "Favourite"], ["name", "n", "Server"], ["game", "g", "Game"], ["mode", "m", "Mode"], ["map", "mp", "Map"], ["country", "c", "Country"], ["people", "p", "Players"]];
const DOWN = new Set(["fav", "people"]);
const favs = new Set(amount === "busy" ? ["Warsaw Warcraft", "Crossfire Forever"] : []);
const v = { game: "", mode: "", country: "", q: "", fav: false, by: "people", down: true, view: first };
const keys = { fav: (s) => +favs.has(s.id), name: (s) => s.name, game: (s) => GAMES[s.game][0], mode: (s) => s.mode, map: (s) => s.map, country: (s) => COUNTRIES[s.c], people: (s) => s.people };
const art = (s) => `--pic:url(art/${GAMES[s.game][3][s.mode]}.webp);--game:${GAMES[s.game][1]}`;
const star = (s) => `<button type="button" class="star" data-star="${esc(s.id)}" aria-pressed="${favs.has(s.id)}" aria-label="Favourite ${esc(s.name)}">${STAR}</button>`;
const people = (s) => `<div class="pl"><b>${s.people}</b> <span>of ${s.slots}${s.bots ? `, ${s.bots} ${s.bots === 1 ? "bot" : "bots"}` : ""}</span><span class="fill"><i style="width:${(s.people / s.slots) * 100}%"></i></span></div>`;
const play = (s) => s.people >= s.slots ? '<span class="play full">Full</span>' : `<a class="play" href="#" aria-label="Play on ${esc(s.name)}">Play</a>`;
const flag = (s) => `<img class="flag" src="flags/${s.c.toLowerCase()}.svg" alt="">`;
const row = (s) => `<tr style="${art(s)}"><td class="s">${star(s)}</td><td class="n"><div class="in">${mark(s.game)}<span>${esc(s.name)}</span>${s.lock ? LOCK : ""}</div><span class="sub">${GAMES[s.game][0]}, ${s.mode}<br>${flag(s)}${s.map}</span></td><td class="g">${GAMES[s.game][0]}</td><td class="m">${s.mode}</td><td class="mp">${s.map}</td><td class="c">${flag(s)}${COUNTRIES[s.c]}</td><td class="p">${people(s)}</td><td class="go">${play(s)}</td></tr>`;
const card = (s) => `<li style="${art(s)}">${star(s)}<div class="pic"></div><div class="b"><p class="gm">${mark(s.game)}${GAMES[s.game][0]}</p><h3><span>${esc(s.name)}</span>${s.lock ? LOCK : ""}</h3><p>${s.mode} on ${s.map}<br>${flag(s)}${COUNTRIES[s.c]}</p><div class="f">${people(s)}${play(s)}</div></div></li>`;
const options = (label, values, now) => `<option value="">${label}</option>` + values.map((x) => `<option value="${x[0]}"${x[0] === now ? " selected" : ""}>${x[1]}</option>`).join("");
const uniq = (list) => [...new Set(list)].sort();

function draw() {
  const own = all.filter((s) => !v.game || s.game === v.game);
  const words = v.q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = own.filter((s) => (!v.mode || s.mode === v.mode) && (!v.country || s.c === v.country) && (!v.fav || favs.has(s.id)) && words.every((x) => `${s.name} ${s.map}`.toLowerCase().includes(x)));
  const key = keys[v.by], sign = v.down ? -1 : 1;
  list.sort((a, b) => { const x = key(a), y = key(b); return sign * (typeof x === "number" ? x - y : x.localeCompare(y)) || b.people - a.people || a.name.localeCompare(b.name); });
  const total = all.reduce((n, s) => n + s.people, 0);
  $("now").innerHTML = `<b>${total}</b> playing on <b>${all.length}</b> ${all.length === 1 ? "server" : "servers"}`;
  const count = (g) => all.filter((s) => !g || s.game === g).length;
  const dot = '<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M3 3h11v11H3zM18 3h11v11H18zM3 18h11v11H3zM18 18h11v11H18z"/></svg>';
  $("games").innerHTML = `<button type="button" class="all" data-game="" aria-pressed="${!v.game}">${dot}<span>All games</span><small>${count()}</small></button>` + Object.entries(GAMES).map(([id, g]) => `<button type="button" data-game="${id}" aria-pressed="${v.game === id}" style="--pic:url(art/${g[2]}.webp);--game:${g[1]}">${mark(id)}<span>${g[0]}</span><small>${count(id)}</small></button>`).join("");
  document.documentElement.style.setProperty("--scene", `url(art/${v.game ? GAMES[v.game][2] : "classic"}.webp)`);
  $("mode").innerHTML = options("Mode", uniq((v.game ? [v.game] : Object.keys(GAMES)).flatMap((g) => Object.keys(GAMES[g][3]))).map((x) => [x, x]), v.mode);
  $("country").innerHTML = options("Country", uniq(all.map((s) => s.c)).map((x) => [x, COUNTRIES[x]]), v.country);
  $("order").innerHTML = COLS.map(([k, , l]) => `<option value="${k}"${k === v.by ? " selected" : ""}>${`By ${l.toLowerCase()}`}</option>`).join("");
  $("fav").innerHTML = `${STAR} Favourites`; $("fav").setAttribute("aria-pressed", v.fav);
  document.querySelectorAll("[data-view]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.view === v.view));
  const nil = (h, p, b = "") => `<div class="nil"><h2>${h}</h2><p>${p}</p>${b}</div>`;
  $("list").innerHTML = !all.length ? nil("No servers online right now", "A server shows up here the minute someone starts one.") : !list.length ? (v.fav && !favs.size ? nil("No favourites saved", "Press the star on a server to keep it here. Favourites stay in this browser.") : nil("Nothing matches", "No server has all of that right now.", '<button type="button" id="clear">Show every server</button>'))
    : v.view === "cards" ? `<ul class="cards">${list.map(card).join("")}</ul>`
    : `<table><thead><tr>${COLS.map(([k, c, l]) => `<th class="${c}" scope="col"${v.by === k ? ` aria-sort="${v.down ? "descending" : "ascending"}"` : ""}><button type="button" data-by="${k}">${k === "fav" ? '<span class="sr">Favourite</span>★' : l}</button></th>`).join("")}<th class="go"><span class="sr">Play</span></th></tr></thead><tbody>${list.map(row).join("")}</tbody></table>`;
}
document.addEventListener("click", (e) => {
  const at = (sel) => e.target.closest(sel);
  if (at('a[href="#"]')) e.preventDefault();
  const b = at("button"); if (!b) return;
  const d = b.dataset;
  if (d.star) favs.has(d.star) ? favs.delete(d.star) : favs.add(d.star);
  else if (d.by) { v.down = v.by === d.by ? !v.down : DOWN.has(d.by); v.by = d.by; }
  else if (d.game !== undefined) { v.game = d.game; v.mode = ""; }
  else if (d.view) v.view = d.view;
  else if (b.id === "fav") v.fav = !v.fav;
  else if (b.id === "clear") { Object.assign(v, { game: "", mode: "", country: "", q: "", fav: false }); $("q").value = ""; }
  const sel = Object.entries(d).map(([k, x]) => `[data-${k}="${CSS.escape(x)}"]`)[0];
  draw(); if (sel) document.querySelector(sel)?.focus({ preventScroll: true });
});
$("tools").addEventListener("submit", (e) => e.preventDefault());
$("q").addEventListener("input", (e) => { v.q = e.target.value; draw(); });
for (const id of ["mode", "country"]) $(id).addEventListener("change", (e) => { v[id] = e.target.value; draw(); });
$("order").addEventListener("change", (e) => { v.by = e.target.value; v.down = DOWN.has(v.by); draw(); });
draw();
}
