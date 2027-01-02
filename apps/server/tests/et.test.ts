// Wolfenstein: Enemy Territory's servers: their settings, and the file a server reads them from.
import assert from 'node:assert/strict'
import test from 'node:test'
import { defaults, startingRules, validate, validateRules } from '../src/games/et/config.ts'
import { ALL_MAPS, fitMaps, mapGroups, startingMaps } from '../src/games/et/maps.ts'
import { etMode, GAME_TYPES, isEtMode, TEAMS } from '../src/games/et/modes.ts'
import {
  formatTime,
  formatWarmup,
  formatWeapon,
  MINUTE_STEPS,
  ruleVariables,
  SWITCHES,
  WARMUP_STEPS,
  WEAPON_STEPS,
  WEAPONS
} from '../src/games/et/options.ts'
import { changedLines, serverConfig, setLine } from '../src/games/et/server-config.ts'
import type { EtRules, EtSettings } from '../src/games/et/settings.ts'
import { stepThrough } from '../src/games/limits.ts'

const check = (extra: object) => validate({ ...defaults(), ...extra })
const settings = (rules: Partial<EtRules> = {}, extra: Partial<EtSettings> = {}): EtSettings => ({
  ...defaults(),
  ...extra,
  rules: { ...startingRules(), ...rules }
})
const PASSWORD = 'made-up-password-for-a-test'
/** What a server's file sets, by name. */
const inFile = (of: EtSettings) =>
  new Map(
    [...serverConfig(of, { rconPassword: PASSWORD }).matchAll(/^set (\S+) "([^"]*)"$/gm)].map(
      ([, name = '', value = '']) => [name, value]
    )
  )

test('a new server passes its own check unchanged, on Oasis for sixteen players', () => {
  assert.deepEqual(validate(structuredClone(defaults())), defaults())
  const { game, mode, map, slots, port, rules, bots } = defaults()
  assert.deepEqual(
    { game, mode, map, slots, port },
    { game: 'et', mode: 'etobj', map: 'oasis', slots: 16, port: 27960 }
  )
  assert.deepEqual(rules, {
    minutes: 0,
    friendlyFire: false,
    evenTeams: true,
    votes: false,
    warmup: 30,
    weapons: { rockets: 2, mortars: 2, machineGuns: 2, flamethrowers: 2 }
  })
  assert.deepEqual(bots, { enabled: false, fill: 12, skill: 2, playWhenEmpty: false })
})

test('settings are checked: the mode, the maps, the numbers, the switches and the weapons', () => {
  const rules = (extra: object) => check({ rules: { ...startingRules(), ...extra } }).rules
  for (const mode of ['q3ffa', undefined, 'toString']) assert.throws(() => check({ mode }), /Enemy Territory's modes/)
  assert.throws(() => defaults('dodobj'), /Enemy Territory's modes/)
  assert.throws(() => check({ map: 'q3dm17' }), /supported map/)
  for (const minutes of [-1, 2.5, 181, '20']) assert.throws(() => rules({ minutes }), /time limit from 0 to 180/)
  for (const warmup of [-1, 1.5, 301, '30']) assert.throws(() => rules({ warmup }), /warm-up from 0 to 300/)
  for (const { rule, label } of SWITCHES)
    assert.throws(() => rules({ [rule]: 1 }), new RegExp(`Turn ${label.toLowerCase()} on or off`))
  for (const mortars of [-2, 33, 1.5, '1']) assert.throws(() => rules({ weapons: { mortars } }), /limit .* for mortars/)
  assert.throws(() => check({ bots: { ...defaults().bots, skill: 5 } }), /bot skill/)
  assert.equal(check({ slots: 8 }).bots.fill, 8, 'bots never fill more than the server takes')
})

test('settings an older release saved get what a new server has for what they lack', () => {
  assert.deepEqual(check({ rules: undefined, bots: undefined }), defaults())
  assert.deepEqual(validateRules({ weapons: { mortars: 0 }, votes: true }), {
    ...startingRules(),
    votes: true,
    weapons: { ...startingRules().weapons, mortars: 0 }
  })
  const kept = check({ rules: { ...startingRules(), later: 'quit' }, later: 'quit' })
  assert.deepEqual(kept, defaults(), 'nothing unknown is kept')
})

test('the game has six maps and ours, all in one group, and a rotation has each for as long as its match lasts', () => {
  assert.deepEqual(ALL_MAPS.toSorted(), ['battery', 'fueldump', 'goldrush', 'oasis', 'radar', 'railgun', 'siauliai'])
  assert.deepEqual(mapGroups(ALL_MAPS), [{ label: 'Objective', maps: [...ALL_MAPS] }])
  assert.deepEqual(mapGroups(['q3dm17']), [])
  assert.deepEqual(startingMaps(), {
    map: 'oasis',
    pool: [
      { map: 'oasis', minutes: 30 },
      { map: 'goldrush', minutes: 30 },
      { map: 'battery', minutes: 20 }
    ]
  })
  const fitted = fitMaps({ map: 'gone', rotate: true, pool: [{ map: 'radar', minutes: 5 }] })
  assert.equal(fitted.map, 'oasis')
  assert.deepEqual(fitted.pool[0], { map: 'radar', minutes: 5 })
  assert.equal(fitted.pool.length, 4)
})

test('Objective is the only mode, and a host moves players between the sides by the words the game has', () => {
  assert.deepEqual(GAME_TYPES, { etobj: 2 })
  assert.equal(etMode('etobj'), 'etobj')
  assert.equal(isEtMode('constructor'), false)
  assert.deepEqual(
    TEAMS.map(({ id, command }) => `${id} ${command}`),
    ['Axis axis', 'Allies allies', 'SPEC spectator']
  )
})

test('the rules say what they are, and their steps have the values a new server starts with', () => {
  assert.deepEqual([0, 20].map(formatTime), ['The map’s own', '20 min'])
  assert.deepEqual([0, 30].map(formatWarmup), ['None', '30 s'])
  assert.deepEqual([-1, 0, 2].map(formatWeapon), ['No limit', 'None', '2 per team'])
  const { minutes, warmup, weapons } = startingRules()
  assert.ok(MINUTE_STEPS.includes(minutes))
  assert.ok(WARMUP_STEPS.includes(warmup))
  for (const { weapon } of WEAPONS) assert.ok(WEAPON_STEPS.includes(weapons[weapon]))
  assert.equal(stepThrough(WEAPON_STEPS, 8, 1), -1, 'no limit is the most there is')
  assert.equal(stepThrough(WEAPON_STEPS, -1, -1), 8)
})

test('each rule is a variable of the game', () => {
  const rules: EtRules = {
    minutes: 15,
    friendlyFire: true,
    evenTeams: false,
    votes: false,
    warmup: 45,
    weapons: { rockets: 1, mortars: 0, machineGuns: 3, flamethrowers: -1 }
  }
  const variables = new Map(ruleVariables(rules))
  assert.deepEqual(Object.fromEntries([...variables].filter(([name]) => !name.startsWith('vote_'))), {
    g_userTimeLimit: '15',
    g_friendlyFire: '1',
    g_teamForceBalance: '0',
    g_warmup: '45',
    team_maxRockets: '1',
    team_maxMortars: '0',
    team_maxMachineguns: '3',
    team_maxFlamers: '-1'
  })
})

test('players vote for nothing unless the host lets them, and never to kick someone or change a rule', () => {
  const votes = (on: boolean) =>
    ruleVariables({ ...startingRules(), votes: on }).filter(([name]) => name.startsWith('vote_'))
  // Every vote the game has (src/game/g_cvars.c of the engine): one left out would keep the game's own value.
  assert.equal(new Set(votes(false).map(([name]) => name)).size, 23)
  assert.ok(votes(false).every(([, value]) => value === '0'))
  const allowed = votes(true).flatMap(([name, value]) => (value === '1' ? [name.replace('vote_allow_', '')] : []))
  assert.ok(allowed.includes('map') && allowed.includes('maprestart'))
  // The game's next map is the same one again until the rotation's last match on it.
  for (const never of ['kick', 'nextmap', 'referee', 'config', 'gametype', 'friendlyfire', 'timelimit', 'muting'])
    assert.ok(!allowed.includes(never), never)
})

test("a server's file has every setting, each on one line and once", () => {
  const text = serverConfig(settings({}, { name: 'Oasis (LT) [24/7]'.replace('/', '-') }), {
    rconPassword: PASSWORD,
    relay: 'f00d'
  })
  const lines = text.trimEnd().split('\n')
  assert.match(lines[0] ?? '', /^\/\/ [^"]+$/)
  for (const line of lines.slice(1)) assert.match(line, /^set [A-Za-z]\w* "[^"\n]*"$/)
  const names = lines.slice(1).map(line => (line.split(' ')[1] ?? '').toLowerCase())
  assert.equal(new Set(names).size, names.length, 'no variable twice')
  assert.ok(text.endsWith('\n'), 'the game takes the last line only when it ends')
  assert.ok(text.includes('set sv_hostname "Oasis (LT) [24-7]"'))
})

test("a server's file leaves nothing to the game's own rules, and shuts nobody out by their address", () => {
  const file = inFile(settings())
  assert.equal(file.get('rconPassword'), PASSWORD)
  assert.equal(file.get('g_customConfig'), '')
  // People who play in a browser share one address, and the game bans by it.
  for (const name of ['sv_ipMaxClients', 'sv_protect', 'g_protect', 'g_complaintlimit', 'vote_allow_kick'])
    assert.equal(file.get(name), '0', name)
  // Its own log would hold passwords and keys.
  assert.equal(file.get('g_log'), '')
  assert.equal(file.get('g_doWarmup'), '0')
  assert.equal(file.get('g_password'), undefined, 'the join password has a file of its own')
})

test("a server's file has its bots as it starts: none before a person comes, unless they play alone", () => {
  const bots = { enabled: true, fill: 6, skill: 4, playWhenEmpty: false }
  assert.deepEqual(
    [inFile(settings({}, { bots })).get('bots_count'), inFile(settings({}, { bots })).get('bots_skill')],
    ['0', '5']
  )
  assert.equal(inFile(settings({}, { bots: { ...bots, playWhenEmpty: true } })).get('bots_count'), '6')
  assert.equal(inFile(settings()).get('bots_count'), '0')
})

test('a running server is told what changed, and nothing else', () => {
  assert.deepEqual(changedLines(settings(), settings()), [])
  const next = settings(
    { friendlyFire: true, weapons: { ...startingRules().weapons, mortars: -1 } },
    { name: 'Evening' }
  )
  assert.deepEqual(changedLines(settings(), next), [
    'set sv_hostname "Evening"',
    'set g_friendlyFire "1"',
    'set team_maxMortars "-1"'
  ])
  assert.ok(changedLines(settings(), settings({ votes: true })).includes('set vote_allow_map "1"'))
  assert.equal(setLine(['g_warmup', '30']), 'set g_warmup "30"')
})
