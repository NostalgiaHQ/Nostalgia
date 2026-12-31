// The part of the made-up match that only the menus show. MENU: arms and what each class carries, the objectives' texts, the other scores,
// fireteams, calls, questions, the end's numbers. Names of weapons are for each side: [allies, axis].
"use strict";

window.MENU = {
  // The same men with names as players choose them. The game allows 35 letters.
  long: { Kowalski: HUD.LONG[0], Reyes: HUD.LONG[1], Dunn: HUD.LONG[2], Novak: HUD.LONG[4], Hale: "Captain Hale of the 5th", Brandt: "xX_PanzerFaust_Xx", Vogel: "The_Longest_Name_The_Game_Allows_35", Kruse: "=[KSK]=Oberleutnant.Kruse" },

  watching: [["Berg", 22], ["Tomsen", null]], // name, ping; null: still loading

  /* ---- The objectives, for each side: what is done (done, failed, now) and the map's own text. task: the map's description ---- */
  tasks: {
    allies: {
      task: ["", "The Axis hold two heavy guns behind the wall of this oasis town. Take the Old City, blow up the wall, then both guns, before the time is up."],
      flag: ["done", "Your side starts here while it holds the flag."],
      wall: ["now", "Put dynamite at the wall, then arm it with the pliers. An engineer has both."],
      north: ["", "Behind the wall. An engineer blows it up with dynamite."],
      south: ["", "Behind the wall. An engineer blows it up with dynamite."],
      pump1: ["", "Built, it lowers the water: a second way under the wall."],
      pump2: ["", "Built, it lowers the water: a second way under the wall."],
      post: ["", "Theirs charges the Axis faster. Satchel or dynamite, then build yours."],
    },
    axis: {
      task: ["", "The Allies come from the west for the two heavy guns behind the wall. Keep the wall and the guns until the time is up."],
      flag: ["failed", "The Allies start here while they hold the flag. Take it back."],
      wall: ["now", "Keep their engineers away from it. Armed dynamite can be defused with the pliers."],
      north: ["", "It must stand when the time is up. Defuse what they arm."],
      south: ["", "It must stand when the time is up. Defuse what they arm."],
      pump1: ["", "Built, it opens a way under the wall. Blow it up."],
      pump2: ["", "Built, it opens a way under the wall. Blow it up."],
      post: ["", "Yours charges your side faster. Keep it standing."],
    },
    watch: { task: ["", "The Allies attack from the west. They need to blow up the wall and both guns. The Axis hold out until the time is up."] },
  },

  /* ---- Joining. First weapons of each class: sign and name for each side, what it starts with, its limit in MATCH.weaponLimits ---- */
  arms: {
    soldier: [
      { id: "thompson", sign: ["thompson", "mp40"], name: ["Thompson", "MP 40"], clip: 30, spare: 60, note: "Close and middle range" },
      { id: "mg", sign: ["mg", "mg"], name: ["Browning", "MG 42"], comes: "150 rounds", note: "Machine gun, best lying down", limit: "mg" },
      { id: "flamethrower", sign: ["flamethrower", "flamethrower"], name: ["Flamethrower", "Flamethrower"], comes: "Fuel 200", note: "Very close range" },
      { id: "bazooka", sign: ["bazooka", "panzerfaust"], name: ["Bazooka", "Panzerfaust"], comes: "4 rockets", note: "Against vehicles and groups" },
      { id: "mortar", sign: ["mortar", "mortar"], name: ["Mortar", "Granatwerfer"], comes: "15 shells", note: "Far, over walls", limit: "mortar" },
    ],
    medic: [{ id: "thompson", sign: ["thompson", "mp40"], name: ["Thompson", "MP 40"], clip: 30, spare: 0, note: "Close and middle range" }],
    engineer: [
      { id: "thompson", sign: ["thompson", "mp40"], name: ["Thompson", "MP 40"], clip: 30, spare: 30, note: "Close and middle range" },
      { id: "garand", sign: ["garand", "k43"], name: ["Garand", "K43"], clip: 10, spare: 20, note: "Rifle, also fires grenades" },
    ],
    fieldops: [{ id: "thompson", sign: ["thompson", "mp40"], name: ["Thompson", "MP 40"], clip: 30, spare: 30, note: "Close and middle range" }],
    covertops: [
      { id: "sten", sign: ["sten", "mp34"], name: ["Sten", "MP 34"], clip: 32, spare: 64, note: "Silent, close range" },
      { id: "fg42", sign: ["fg42", "fg42"], name: ["FG 42", "FG 42"], clip: 20, spare: 40, note: "Rifle with a scope" },
      { id: "scoped", sign: ["scoped", "scoped"], name: ["Scoped Garand", "Scoped K43"], clip: 10, spare: 20, note: "Silent, far range" },
    ],
  },
  // Second weapons. need: skill and level.
  seconds: (cls) => [
    { id: "pistol", sign: ["colt", "luger"], name: ["Colt", "Luger"], clip: 8, spare: 24 },
    { id: "two", sign: ["colt", "luger"], twice: true, name: ["Two Colts", "Two Lugers"], clip: 16, spare: 48, need: ["lightweapons", "Light Weapons", 4] },
    ...(cls === "soldier" ? [{ id: "smg", sign: ["thompson", "mp40"], name: ["Thompson", "MP 40"], clip: 30, spare: 60, need: ["heavyweapons", "Heavy Weapons", 4] }] : []),
  ],
  // Your levels: the page works out from them what a weapon starts with. Light Weapons 1 gives one more clip, Engineering 1 four more grenades.
  levels: { engineering: 1, battlesense: 1, lightweapons: 2 },
  // carries: sign and word; a number is how many hand grenades.
  classes: {
    soldier: { skill: "heavyweapons", does: "Carries the heavy weapons", carries: [["mg", "Machine gun"], ["flamethrower", "Flamethrower"], ["bazooka", "Rockets"], ["mortar", "Mortar"], ["grenade", 4]] },
    medic: { skill: "firstaid", does: "Heals, and gets the wounded back up", carries: [["syringe", "Syringes"], ["medkit", "Medkits"], ["grenade", 1]] },
    engineer: { skill: "engineering", does: "Builds, blows up, defuses, lays mines", carries: [["pliers", "Pliers"], ["dynamite", "Dynamite"], ["mine", "Land mines"], ["grenade", 4]] },
    fieldops: { skill: "signals", does: "Gives ammunition, calls airstrikes", carries: [["ammo", "Ammunition"], ["airstrike", "Airstrike"], ["binoculars", "Artillery"], ["grenade", 1]] },
    covertops: { skill: "disguise", does: "Scouts, snipes, takes uniforms", carries: [["satchel", "Satchel"], ["smoke", "Smoke"], ["binoculars", "Binoculars"], ["grenade", 2]] },
  },
  // How many of each class a side has, without you. One who only watches knows both sides', one who plays only his own.
  counts: { allies: { soldier: 3, medic: 1, engineer: 1, fieldops: 0, covertops: 2 }, axis: { soldier: 3, medic: 0, engineer: 2, fieldops: 1, covertops: 2 } },

  /* ---- Scores. What a man of your own side is doing; of an enemy one sees only that he carries something ---- */
  states: { Dunn: "wounded", Miller: "waits", Reyes: "disguised", Ortiz: "started" },
  carriers: { Hale: "carries", Kruse: "carries" }, // on a map with papers to carry
  stateWords: { ready: "ready", wounded: "wounded", waits: "waits", disguised: "in disguise", started: "just started", carries: "has the papers" },
  ready: ["You", "Kowalski", "Hale", "Brandt", "Vogel"], // before the match
  medals: { Kowalski: ["firstaid", "battlesense"], Brandt: ["lightweapons", "lightweapons"], Reyes: ["disguise"] },
  bots: ["Novak", "Ortiz", "Lang", "Huber", "Seidel", "Roth"],
  lives: { You: 2, Kowalski: 3, Reyes: 1, Dunn: 0, Miller: 2, Hale: 4, Novak: -2, Ortiz: 1, Brandt: 3, Weber: 1, Vogel: 2, Kruse: 0, Lang: 2, Huber: -2, Seidel: 1, Roth: 3 },
  // Your own numbers during play, from the command "sgstats": weapon, hits, kills.
  mineNow: { accuracy: 26, damage: 820, taken: 610, kills: 6, deaths: 5, weapons: [["thompson", "Thompson", 33, 4], ["grenade", "Grenade", 2, 1], ["colt", "Colt", 4, 1]] },

  /* ---- Fireteams and what one calls. The letters are the original's keys ---- */
  fireteams: [
    { name: "Able", leader: "Kowalski", men: ["Kowalski", "Reyes", "Dunn"], open: true },
    { name: "Baker", leader: "Hale", men: ["Hale", "Novak"], open: false },
  ],
  teamCalls: [
    { name: "Attack", sign: "flag", key: "A" },
    { name: "Fall back", sign: "reinforcements", key: "B" },
    { name: "Medic", sign: "medic", who: 0, key: "M", calls: [["H", "Heal us"], ["M", "Heal me"], ["R", "Get him back up"], ["E", "Get me back up"]] },
    { name: "Covert Ops", sign: "covertops", who: 1, key: "C" },
    { name: "Soldier", sign: "soldier", who: 2, key: "S" },
    { name: "All other calls", sign: "voice", key: "G" },
  ],

  /* ---- The large map ---- */
  looks: { Kowalski: 66, Reyes: 262, Miller: 95, Hale: 40, Novak: 70, Ortiz: 110, Brandt: 250, Weber: 285, Kruse: 268 }, // where they look, 0 is north
  said: { Hale: "soldier", Dunn: "medic" }, // the small signs over men who called a moment ago
  mines: { own: [[133, 92], [101, 66]], found: [[158, 92]] },
  cabinets: [["medkit", [57, 72]], ["ammo", [61, 78]], ["medkit", [205, 64]], ["ammo", [205, 71]]],

  /* ---- The end. Assists, gibs, own kills, team kills and accuracy come from the server then ---- */
  assists: { Kowalski: 9, Reyes: 3, You: 4, Dunn: 5, Miller: 4, Hale: 2, Novak: 6, Ortiz: 2, Brandt: 7, Weber: 5, Vogel: 2, Kruse: 8, Lang: 5, Huber: 2, Seidel: 3, Roth: 1 },
  awards: [
    ["medal", "Highest rank", "Kowalski", "Corporal", "allies"], ["charge", "Most XP", "Kowalski", "112", "allies"], ["tick", "Most medals", "Kowalski", "2", "allies"],
    ["lightweapons", "Most kills", "Brandt", "23", "axis"], ["team", "Helped most", "Kowalski", "9", "allies"], ["binoculars", "Accuracy", "Reyes", "38 %", "allies"], ["head", "Headshots", "Reyes", "31 %", "allies"],
    ["battlesense", "Battle Sense", "Kowalski", "24", "allies"], ["engineering", "Engineering", "You", "41", "allies"], ["firstaid", "First Aid", "Kowalski", "67", "allies"], ["signals", "Signals", "Weber", "38", "axis"],
    ["lightweapons", "Light Weapons", "Brandt", "61", "axis"], ["heavyweapons", "Heavy Weapons", "Miller", "29", "allies"], ["disguise", "Covert Ops", "Reyes", "35", "allies"],
    ["heart", "Most time alive", "Hale", "71 %", "allies"], ["dynamite", "Most damage", "Brandt", "3,140", "axis"], ["artillery", "Bodies blown up", "Weber", "5", "axis"], ["lost", "Most deaths", "Dunn", "17", "allies"],
    ["grenade", "Own mistakes", "Ortiz", "3", "allies"], ["wounded", "Team kills", "", "", ""], ["star", "Best newcomer", "Hale", "58", "allies"],
  ],
  mine: {
    won: "arms and defuses faster",
    accuracy: 27, heads: 12, minutes: 17, damage: 1480, taken: 1120, assists: 4, gibs: 1, own: 1, teamKills: 0,
    // sign, name, level before, level now, XP of this match
    skills: [["battlesense", "Battle Sense", 1, 1, 12], ["engineering", "Engineering", 1, 2, 41], ["firstaid", "First Aid", 0, 0, 0], ["signals", "Signals", 0, 0, 0], ["lightweapons", "Light Weapons", 2, 2, 21], ["heavyweapons", "Heavy Weapons", 0, 0, 0], ["disguise", "Covert Ops", 0, 0, 0]],
    // sign, name, shots, hits, kills
    weapons: [["thompson", "Thompson", 214, 58, 7], ["grenade", "Grenade", 6, 3, 2], ["colt", "Colt", 31, 8, 1], ["dynamite", "Dynamite", 2, 1, 1], ["mine", "Land mine", 5, 1, 0]],
    body: [["Head", 12], ["Arms", 21], ["Body", 49], ["Legs", 18]],
  },
  // What was said at the end: who, side, text; mine: only your side reads it.
  chat: [["Weber", "axis", "good game all"], ["Reyes", "allies", "that last mine was yours?", true], ["Kowalski", "allies", "gg, nice work at the wall"], ["Brandt", "axis", "gg, see you on Gold Rush"]],
};
