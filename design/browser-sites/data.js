// What the mockups share: the three games' sites, sample servers and the marks. Sample data; the real pages read the list.
const ART = "../../apps/server/src/assets/art/", MAPS = "../../apps/site/public/maps/";
const art = (n) => `${ART}${n}.webp`, map = (n) => `${MAPS}${n}.backdrop.jpg`;
const GAMES = {
  cs: { domain: "browser-cstrike.win", name: "Counter-Strike 1.6", short: "Counter-Strike", play: "Play", scene: art("classic"), at: "40% 40%",
    modes: { classic: "Classic", zombie: "Zombie Plague", war3: "Warcraft 3", csdm: "Deathmatch", gungame: "GunGame" },
    servers: [["Friday Night Classic","de_dust2",18,22,"classic","DE"],["Zombie Night","zm_dust2",24,32,"zombie","PL"],["Frozen Throne","de_aztec",11,20,"war3","FR"],["Pool Party","fy_pool_day",9,16,"csdm","NL"],["Knife to the Finish","gg_simpsons",7,16,"gungame","LT"],["Office Hours","cs_office",5,20,"classic","GB"],["Long Shots","awp_india",2,10,"classic","SE"],["Late Train","de_train",0,22,"classic","US"]].map(([name,m,p,s,mode,c])=>({name,map:m,p,s,mode,c,pic:map(m)})) },
  quake: { domain: "browser-quake.win", name: "Quake III Arena", short: "Quake", play: "Fight", scene: art("q3ffa"), at: "60% 40%",
    modes: { q3ffa: "Free for All", q3tdm: "Team Deathmatch", q3duel: "Tournament", q3ctf: "Capture the Flag" },
    servers: [["Rocket Lunch Break","q3dm17",9,12,"q3ffa","DE"],["Violet Standard","q3ctf1",8,16,"q3ctf","PL"],["Steam and Steel","q3dm7",6,12,"q3tdm","FR"],["One on One","q3tourney2",2,2,"q3duel","SE"],["Lava Before Bed","q3dm1",1,8,"q3ffa","US"]].map(([name,m,p,s,mode,c])=>({name,map:m,p,s,mode,c,pic:art(mode)})) },
  hl: { domain: "browser-halflife.win", name: "Half-Life Deathmatch", short: "Half-Life", play: "Play", scene: art("hlffa"), at: "40% 50%",
    modes: { hlffa: "Free for All", hltdm: "Team Deathmatch", hlinstagib: "Instagib", hllms: "Last Man Standing", hlctf: "Capture the Flag" },
    servers: [["Break Room","crossfire",10,16,"hlffa","DE"],["Reactor Shift","stalkyard",8,16,"hltdm","NL"],["Borrowed Flag","datacore",6,12,"hlctf","PL"],["One Beam","boot_camp",5,12,"hlinstagib","FR"],["Tunnel Rats","subtransit",3,10,"hllms","LT"]].map(([name,m,p,s,mode,c])=>({name,map:m,p,s,mode,c,pic:art(mode)})) },
};
// Nostalgia's mark (packages/theme/src/mark.ts), and one of our own for each site: never the games' logos.
const NOST = `<svg class="nost" viewBox="0 0 128 128" aria-hidden="true"><g fill="none" stroke-width="13.4"><path d="M13 118V60A51 51 0 0 1 115 60V118" stroke="#ee4540"/><path d="M26 118V60A38 38 0 0 1 102 60V118" stroke="#ff8a34"/><path d="M39 118V60A25 25 0 0 1 89 60V118" stroke="#ffd046"/><path d="M64 80V118" stroke="#fff0cf" stroke-width="7"/></g><circle cx="64" cy="75" r="12.500" fill="#22b8a7"/><circle cx="60" cy="71" r="3.4" fill="#fff0cf"/></svg>`;
const MARK = {
  cs: `<svg class="mark" viewBox="0 0 32 32" aria-hidden="true"><rect x="1" y="1" width="30" height="30" rx="3" fill="var(--a)"/><g fill="none" stroke="var(--on-a)" stroke-width="2.600"><circle cx="16" cy="16" r="7.500"/><path d="M16 4.500v7M16 20.500v7M4.500 16h7M20.500 16h7"/></g></svg>`,
  quake: `<svg class="mark" viewBox="0 0 32 32" aria-hidden="true"><path d="M28 4c-7-1-12 1-16 6l-2 3-5 1-3 5 6 0 5 5 0 6 5-3 1-5 3-2c5-4 7-9 6-16z" fill="var(--a)"/><circle cx="20.500" cy="11.500" r="2.800" fill="var(--on-a)"/><path d="M8 22c-3 0-5 3-5 7 4 0 7-2 7-5z" fill="#ffc24a"/></svg>`,
  hl: `<svg class="mark" viewBox="0 0 32 32" aria-hidden="true"><path d="M5 1h22l4 4v22l-4 4H5l-4-4V5z" fill="var(--a)"/><path d="M8 26 20.500 9.500c1.600-2.200 4.600-1.200 4.200 1.400l-.4 2.600M8 26l-1.400-2.600M8 26l2.900.3" fill="none" stroke="var(--on-a)" stroke-width="3.200" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
};
