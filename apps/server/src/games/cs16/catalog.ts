// The plugins a Counter-Strike server can run and their settings. Data only: the play page's server side and the
// development tools read it without loading the code that starts servers. amxx.ts checks and installs what it lists.
import { PUDDLES } from '../../../../../packages/protocol/src/towerDefence/puddles.ts'
import type { Plugin, PluginOption } from '../../shared/types.ts'
import { advertisement, pingKicker, welcome } from '../goldsrc/catalog.ts'
import { tdPrecache } from './td.ts'
import { climbs, killXp, quickXp, savedXp, startLevels, xpRates } from './war3.ts'

/** GunGame's gun levels (native/plugins/gungame.inc): every level of its ladder but the grenade and the knife. */
export const gunLevels = 21

/** CSDM's and GunGame's choice of sides. The game library's free for all makes everyone an enemy. */
const freeForAll: PluginOption = {
  id: 'mode',
  name: 'Mode',
  description: 'Whether everyone fights everyone, or two teams fight each other.',
  choices: [
    {
      id: 'ffa',
      name: 'Free for all',
      description: 'Everyone is an enemy. Players come back at a spawn of either side, away from the others.',
      cvars: { mp_freeforall: '1' }
    },
    {
      id: 'teams',
      name: 'Teams',
      description: 'Terrorists against counter-terrorists, each back at their own spawns.',
      cvars: { mp_freeforall: '0' }
    }
  ]
}

// IDs double as filenames. Only plugins built with this runtime can be selected.
export const catalog: Plugin[] = [
  {
    id: 'ultimate_sounds',
    name: 'Ultimate Sounds',
    required: true,
    description: 'Announce round starts, streaks and the last player.'
  },
  { id: 'statsx', name: 'StatsX', required: true, description: 'Round totals and team scores. Try /rank or /top15.' },
  {
    id: 'votekick',
    name: 'Vote kick',
    required: true,
    description: 'A dead player with 5 kills can ask their team to vote a teammate off, once in 5 minutes.'
  },
  {
    id: 'nadedrop',
    name: 'Grenade drops',
    required: true,
    modules: ['fakemeta', 'hamsandwich'],
    description: 'Drop a grenade with G for someone else to pick up, one at a time. The dead drop all of theirs.'
  },
  {
    id: 'nostalgia_admin',
    name: 'Admins',
    required: true,
    description:
      'Admins and moderators you choose kick, ban, slap, change the map, start map votes and add bots. Press F2 in game.'
  },
  advertisement,
  {
    id: 'zombie_plague',
    name: 'Zombie Plague 5.0.8',
    tier: 1,
    description:
      'Zombies infect humans in up to seven game modes, with classes, ammo packs and extra items. Press M for the menu.',
    // Its modes are plugins of its own list (zp50_gamemode_*). Infection is the one zp50_gamemodes falls back to, so it
    // stays; the others each come up now and then.
    options: [
      {
        id: 'modes',
        name: 'Modes',
        description: 'Which of its rounds can come up.',
        choices: [
          {
            id: 'all',
            name: 'All seven',
            description:
              'Mostly infection, and now and then multiple infection, swarm, nemesis, survivor, plague or armageddon.'
          },
          {
            id: 'infection',
            name: 'Infection only',
            description: 'Every round starts with one zombie, who infects the humans.',
            without: ['multi', 'swarm', 'nemesis', 'survivor', 'plague', 'armageddon'].map(
              mode => `zp50_gamemode_${mode}.amxx`
            )
          }
        ]
      }
    ],
    // Its media pack, the stock sounds and models its plugins and configs name, and the sky it switches to. Also
    // Half-Life's zombie, the default model zp50_class_zombie always precaches, and the hostage model with its
    // textures and the smoke sprite the game library precaches with it, for the hidden hostage
    // zp50_objective_remover spawns so rounds can end.
    precache: [
      'models/player/zombie_source/zombie_source.mdl',
      'models/glassgibs.mdl',
      'models/player/zombie/zombie.mdl',
      'models/scientist.mdl',
      'models/scientistt.mdl',
      'sprites/smoke.spr',
      ...['v_grenade_fire', 'v_grenade_flare', 'v_grenade_frost', 'v_grenade_infect', 'v_knife_zombie'].map(
        name => `models/zombie_plague/${name}.mdl`
      ),
      'sprites/flame.spr',
      'sprites/shockwave.spr',
      ...['bk', 'dn', 'ft', 'lf', 'rt', 'up'].map(side => `gfx/env/space${side}.tga`),
      ...[
        'ambience/3dmstart',
        'ambience/the_horror1',
        'ambience/the_horror2',
        'ambience/the_horror3',
        'ambience/the_horror4',
        'items/nvg_on',
        'items/smallmedkit1',
        'nihilanth/nil_alone',
        'nihilanth/nil_now_die',
        'nihilanth/nil_slaves',
        'nihilanth/nil_thelast',
        'player/bhit_helmet-1',
        'scientist/c1a0_sci_catscream',
        'scientist/scream01',
        'scientist/scream05',
        'scientist/scream20',
        'scientist/scream22',
        'warcraft3/frostnova',
        'warcraft3/impalehit',
        'warcraft3/impalelaunch1',
        'weapons/knife_hit1',
        'weapons/knife_hit2',
        'weapons/knife_hit3',
        'weapons/knife_hit4',
        'weapons/knife_hitwall1',
        'weapons/knife_slash1',
        'weapons/knife_slash2',
        'weapons/knife_stab',
        ...[
          'ambience',
          'grenade_explode',
          'grenade_infect',
          'nemesis1',
          'nemesis2',
          'survivor1',
          'survivor2',
          'thunder1',
          'thunder2',
          'win_humans1',
          'win_humans2',
          'zombie_brains1',
          'zombie_brains2',
          'zombie_fall1',
          'zombie_madness1',
          ...[1, 2, 3].map(n => `nemesis_pain${n}`),
          ...[3, 4, 5, 6, 7].map(n => `zombie_burn${n}`),
          ...[1, 2, 3, 4, 5].map(n => `zombie_die${n}`),
          ...[1, 2, 3].map(n => `zombie_infec${n}`),
          ...[1, 2, 3, 4, 5].map(n => `zombie_pain${n}`)
        ].map(name => `zombie_plague/${name}`)
      ].map(name => `sound/${name}.wav`)
    ]
  },
  {
    id: 'war3ft',
    name: 'Warcraft 3 Frozen Throne',
    tier: 1,
    modules: ['engine', 'fun'],
    description: 'Choose a race, earn XP and unlock skills. Type /war3menu in chat.',
    // War3FT's own two XP modes (wc3_save_xp): each has its own levels and XP for a kill, measured against a victim of
    // the same level. Saved XP goes to AMX Mod X's SQLite database in the server's engine folder. Their climbs follow
    // the XP rate and the start level.
    options: [
      {
        id: 'xp',
        name: 'XP',
        description: 'How fast players level up, and whether their levels last.',
        climbsBy: ['rate', 'start'],
        choices: [
          {
            id: 'quick',
            name: 'Quick',
            description: 'Levels last until the player leaves or the map changes.',
            tag: killXp(quickXp),
            climbs: climbs(quickXp),
            cvars: { wc3_save_xp: '0' }
          },
          {
            id: 'saved',
            name: 'Saved',
            description:
              'Each race keeps its XP between maps, restarts and visits, for 31 days after a player was last here.',
            tag: killXp(savedXp),
            climbs: climbs(savedXp),
            cvars: { wc3_save_xp: '1' },
            modules: ['sqlite']
          }
        ]
      },
      {
        id: 'rate',
        name: 'XP rate',
        description: 'How much XP each level needs.',
        choices: xpRates.map(({ id, name, multiplier }) => ({
          id,
          name,
          description: {
            normal: 'Each level needs the XP War3FT sets.',
            double: 'Each level needs half the XP, so players level up twice as fast.'
          }[id],
          cvars: { wc3_xp_multiplier: multiplier.toFixed(1) }
        }))
      },
      {
        id: 'start',
        name: 'Start level',
        description: 'The level each race starts at. With saved XP, a race a player already has XP for keeps it.',
        choices: startLevels.map(level => ({
          id: String(level),
          name: String(level),
          description: level
            ? `Each race starts with ${level} skill points to spend.`
            : 'Each race starts at level 0, with no skills.',
          cvars: { wc3_start_level: String(level) }
        }))
      }
    ],
    precache: [
      'wc3.css',
      'models/rpgrocket.mdl',
      ...[
        'ambience/flameburst1',
        'buttons/bell1',
        'buttons/blip1',
        'buttons/blip2',
        'buttons/button10',
        'buttons/spark1',
        'debris/beamstart1',
        'debris/beamstart2',
        'items/ammopickup1',
        'items/suitchargeok1'
      ].map(name => `sound/${name}.wav`),
      ...['agrunt1', 'blueflare2', 'gwave1', 'lgtning', 'nhth1', 'shockwave', 'smoke', 'snow', 'xfire', 'zbeam4'].map(
        name => `sprites/${name}.spr`
      )
    ]
  },
  {
    id: 'nostalgia_csdm',
    name: 'CSDM',
    tier: 1,
    modules: ['fun', 'fakemeta', 'hamsandwich'],
    description: 'Deathmatch: no rounds, back a second after dying with free guns of your choice. Type /guns in chat.',
    options: [freeForAll]
  },
  {
    id: 'nostalgia_gungame',
    name: 'GunGame',
    tier: 1,
    modules: ['fun', 'fakemeta', 'hamsandwich'],
    description: `Climb a ladder of ${gunLevels + 2} weapons. A knife kill steals a level; one on the last level wins.`,
    options: [
      freeForAll,
      {
        id: 'kills',
        name: 'Kills per level',
        description: 'The kills each gun takes. The grenade and the knife take one each.',
        default: '2',
        choices: [1, 2, 3].map(kills => ({
          id: String(kills),
          name: String(kills),
          description: ['A quick race.', 'The usual race.', 'A long race.'][kills - 1] ?? '',
          tag: `${gunLevels * kills + 2} kills to win`,
          cvars: { nostalgia_gg_kills: String(kills) }
        }))
      }
    ]
  },
  {
    id: 'nostalgia_td',
    name: 'Tower Defence',
    tier: 1,
    modules: ['engine', 'fun', 'fakemeta', 'hamsandwich'],
    description:
      'Everyone together against a hundred waves of creatures: shoot them, and build turrets between waves. Press N.',
    options: [
      {
        id: 'puddles',
        name: 'Puddles',
        description: 'A few lie on the way in each match, in other places every time. Nothing can be built in one.',
        default: 'some',
        choices: [
          { id: 'none', name: 'None', description: 'The whole way is free to build on.', cvars: { td_puddles: '0' } },
          {
            id: 'some',
            name: 'Some',
            description: 'Four puddles a match.',
            cvars: { td_puddles: String(PUDDLES.usual) }
          },
          {
            id: 'many',
            name: 'Many',
            description: 'Eight puddles a match, which leaves fewer ways to lead the creatures around.',
            cvars: { td_puddles: String(PUDDLES.most) }
          }
        ]
      }
    ],
    precache: tdPrecache
  },
  welcome,
  pingKicker
]
