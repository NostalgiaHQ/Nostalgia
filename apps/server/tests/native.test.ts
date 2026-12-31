import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { pythonCommand } from '../scripts/build-amxx.ts'

/** The lines one of native/'s patches adds to a file, without the line ending. */
function addedTo(name: string, file: string): string[] {
  const patch = fs.readFileSync(new URL(`../native/${name}`, import.meta.url), 'utf8')
  const start = patch.indexOf(`diff --git a/${file} `)
  assert.notEqual(start, -1, `${name} changes ${file}`)
  const end = patch.indexOf('\ndiff --git ', start + 1)
  return patch
    .slice(start, end === -1 ? undefined : end)
    .split('\n')
    .filter(line => line.startsWith('+') && !line.startsWith('+++'))
    .map(line => line.slice(1).replace(/\r$/, ''))
}

/** The lines zp508.patch adds to one file of the release, keyed by its name. */
const added = (file: string): string[] => addedTo('zp508.patch', `scripting/zp50/${file}`)

// Each ZP notice the web HUD draws in its place, by the release file that shows it.
const NOTICES: Record<string, string[]> = {
  'zp50_gamemodes.sma': ['NOTICE_VIRUS_FREE'],
  'zp50_gamemode_infection.sma': ['NOTICE_FIRST'],
  'zp50_gamemode_multi.sma': ['NOTICE_MULTI'],
  'zp50_gamemode_swarm.sma': ['NOTICE_SWARM'],
  'zp50_gamemode_nemesis.sma': ['NOTICE_NEMESIS'],
  'zp50_gamemode_survivor.sma': ['NOTICE_SURVIVOR'],
  'zp50_gamemode_plague.sma': ['NOTICE_PLAGUE'],
  'zp50_gamemode_armageddon.sma': ['NOTICE_ARMAGEDDON'],
  'zp50_effects_infect.sma': ['NOTICE_INFECT', 'NOTICE_INFECT2'],
  'zp50_team_scoring.sma': ['WIN_HUMAN', 'WIN_ZOMBIE', 'WIN_NO_ONE']
}

test("Zombie Plague's notices skip players whose HUD the web client draws", () => {
  for (const [file, keys] of Object.entries(NOTICES)) {
    const lines = added(file)
    assert.ok(lines.includes('#include <nostalgia_hud>'), `${file} includes nostalgia_hud`)
    for (const key of keys) {
      const sends = lines.filter(line => line.includes(`"${key}"`))
      assert.equal(sends.length, 1, `${file} sends ${key} once`)
      assert.match(
        sends[0] ?? '',
        /^\s*nostalgia_sync_hud\(g_HudSync, "%L", LANG_PLAYER, /,
        `${file} sends ${key} past web players`
      )
    }
  }
  // The player's own health, class and ammo packs, drawn at the bottom left where the web HUD has its own, and while
  // dead those of the player watched, which the web HUD draws in the same place.
  const info = added('zp50_hud_info.sma')
  assert.ok(info.includes('#include <nostalgia_hud>'))
  const skip = info.indexOf('\tif (nostalgia_web_hud(ID_SHOWHUD))')
  assert.notEqual(skip, -1, 'zp50_hud_info skips web players')
  assert.equal(info[skip + 1], '\t\treturn;', 'zp50_hud_info shows web players nothing, watching or not')
})

// ZP's flare keeps its color on the grenade, in pev_punchangle (a float vector), for the light it sends every 2 s. The
// release stores it as integers; Pawn cells are 64-bit here and go into the field by value, so the color came back as
// 0 and the light was black. checks/zombie_plague reads the color back in a server.
test("Zombie Plague's flare keeps its color as floats, so its light isn't black", () => {
  const lines = added('zp50_grenade_flare.sma')
  assert.ok(lines.includes('\t\tstatic Float:flare_color[3]'), 'the flare builds its color as floats')
  for (const channel of [0, 1, 2])
    assert.ok(lines.includes(`\t\tflare_color[${channel}] = float(rgb[${channel}])`), `channel ${channel} is a float`)
  assert.ok(lines.includes('\t\tset_pev(entity, PEV_FLARE_COLOR, flare_color)'), 'the flare stores the floats')
  assert.ok(lines.includes('\tstatic Float:origin[3], Float:color[3]'), 'the light reads the color as floats')
  for (const [channel, name] of ['r', 'g', 'b'].entries())
    assert.ok(
      lines.includes(`\twrite_byte(floatround(color[${channel}])) // ${name}`),
      `the light sends ${name} rounded`
    )
})

// A plugin's cvar can carry Xash3D's "extended cvar" marker in its next field (YaPB's do). Metamod registers its own
// short copy with the engine, so copying that field made the engine write past the copy: YaPB's cvars came back
// missing, or the server crashed while starting.
test("Metamod never passes a plugin cvar's link on to the engine", () => {
  const lines = addedTo('metamod-p.patch', 'metamod/mreg.cpp')
  assert.ok(lines.includes('\tdata->next = NULL;'), 'MRegCvar::set clears next')
  assert.ok(!lines.some(line => /data->next\s*=\s*src->next/.test(line)), 'MRegCvar::set does not copy next')
})

// Upstream's modules.games/game.cstrike.txt, cut down: x86 signatures, then the item data the buy forwards need.
const CSTRIKE_GAMEDATA = `"Games"
{
	"#default"
	{
		"Signatures"
		{
			"CanPlayerBuy" { "windows" "\\x55\\x8B" }
		}
	}
	"#default"
	{
		"ItemInfos"
		{
			"BuyAliases"
			{
				"shield" { "itemid" "35" } // CSI_SHIELD
			}
		}
	}
}
`

// Without the buy aliases the cstrike module can't tell what a typed buy command buys, so CS_OnBuyAttempt and
// CS_OnBuy never fire for one, and Nostalgia Server's shield rule could not block it.
/** Runs a Python script with native/ on its import path. Its arguments start at sys.argv[2]. */
function python(script: string, args: string[] = [], input = ''): string {
  const native = fileURLToPath(new URL('../native', import.meta.url))
  const code = `import sys; sys.path.insert(0, sys.argv[1]); ${script}`
  // Python's stdout writes \r\n line ends on Windows; the file gamedata.py writes is the same text.
  return execFileSync(pythonCommand(), ['-I', '-c', code, native, ...args], {
    input,
    encoding: 'utf8'
  }).replaceAll('\r\n', '\n')
}

/** Runs a Python expression with native/gamedata.py imported as gamedata and the input text as `text`. */
const gamedata = (expression: string, input: string): string =>
  python(`import gamedata; text = sys.stdin.read(); print(${expression}, end="")`, [], input)

test("the cstrike module's gamedata keeps upstream's buy aliases and leaves out its x86 signatures", () => {
  const kept = gamedata('gamedata.items_only(text)', CSTRIKE_GAMEDATA)
  assert.match(kept, /"shield" \{ "itemid" "35" \}/)
  assert.doesNotMatch(kept, /Signatures|CanPlayerBuy/)
  assert.equal(kept.split('{').length, kept.split('}').length, 'its braces balance')
  assert.match(kept, /^"Games"\n\{\n\t"#default"/)
})

// The program that measures offsets makes private members public to reach them. GCC's C++ library (on Linux) fails to
// compile once that reaches its own headers, so they come first.
test("the gamedata program includes the C++ library before it makes ReGameDLL's members public", () => {
  const lines = gamedata('gamedata.program([("CBasePlayer", "m_iAccount")])[0]', '').split('\n')
  const define = lines.indexOf('#define private public')
  const includes = lines.flatMap((line, index) => (line.startsWith('#include <') ? [index] : []))
  assert.ok(define > 0 && includes.length >= 10)
  assert.ok(
    includes.every(index => index < define),
    'every library header comes before the redefinition'
  )
  assert.ok(lines.includes('#include <sstream>'))
  assert.ok(lines.indexOf('#include "precompiled.h"') > define)
})

// Upstream's member offsets, one per platform, as in entities.games/cstrike/offsets-cbaseplayer.txt.
const MEMBER_GAMEDATA = `"Games"
{
	"#default"
	{
		"Classes"
		{
			"CBasePlayer"
			{
				"Offsets"
				{
					"m_iAccount"  // int
					{
						"type"      "integer"

						"windows"   "460"
						"linux"     "480"
						"mac"       "480"
					}
				}
			}
		}
	}
}
`

// AMX Mod X reads the offset under its own platform's name, so a Linux build with only "mac" offsets would find none.
test('gamedata gives each member the offset measured here, under the platform name AMX Mod X reads', () => {
  for (const key of ['mac', 'linux', 'windows']) {
    const text = gamedata(`gamedata.rewrite(text, {("CBasePlayer", "m_iAccount"): 1184}, "${key}")`, MEMBER_GAMEDATA)
    const offsets = [...text.matchAll(/^\t*"(windows|linux|mac)"\s+"(\d+)"$/gm)].map(([, name, value]) => [name, value])
    assert.deepEqual(offsets, [[key, '1184']], key)
    assert.match(text, /"type"\s+"integer"/)
  }
})

// The master files list gamedata paths, and fakemeta's game rules master takes those under "gamerules.games/". A path
// written as Windows prints it has backslashes, so on Windows that master listed nothing and get/set_gamerules_* failed.
test('gamedata master files list paths with forward slashes on every system', () => {
  const listed = python(
    'import gamedata\nfrom pathlib import PureWindowsPath as Path\n' +
      'root = Path(r"C:\\g\\common.games")\n' +
      'print(gamedata.relative(root / "gamerules.games" / "cstrike" / "offsets-chalflifemultiplay.txt", root), end="")'
  )
  assert.equal(listed, 'gamerules.games/cstrike/offsets-chalflifemultiplay.txt')
})

// Upstream's Half-Life file, with a section for each build of the game and a signature, whose keys are the same words.
const VIRTUAL_GAMEDATA = `"Games"
{
	"#default" // Build 10210
	{
		"Offsets"
		{
			"pev" { "windows" "4" "linux" "4" }
			"base" { "windows" "0x0" "linux" "0x0" }
			"respawn" { "windows" "48" "linux" "48" }
			"item_itemslot" { "windows" "76" "linux" "76" }
		}
		"Signatures"
		{
			"server" { "windows" "\\x55\\x8B" "linux" "@server" }
		}
	}
	"#default"
	{
		"Offsets"
		{
			"respawn" { "windows" "47" "linux" "47" }
			"fvisible" { "windows" "56" "linux" "55" }
		}
	}
}
`

// Upstream has Respawn at 48, and our library at 49: every hook from there on would have reached another function.
test("Half-Life's virtual gamedata takes upstream's names and none of its places", () => {
  const half = (expression: string, input = VIRTUAL_GAMEDATA): string =>
    python(`import library_gamedata as h; text = sys.stdin.read(); print(${expression}, end="")`, [], input)
  assert.equal(half('" ".join(h.hooks(text))'), 'respawn item_itemslot fvisible', 'each function once, and no others')
  const file = half('h.virtual_file({"pev": 8, "respawn": 49}, "linux")')
  const values = [...file.matchAll(/"(\w+)"\s*\{\s*"(\w+)"\s+"(\w+)"/g)].map(([, ...entry]) => entry)
  assert.deepEqual(values, [
    ['pev', 'linux', '8'],
    ['base', 'linux', '0x0'],
    ['respawn', 'linux', '49']
  ])
})

/** The C++ our gamedata builder names a Ham Sandwich hook with, in the library of a game these headers declare. */
const libraryHook = (game: 'halflife' | 'dayofdefeat', hook: string, headers: string): string =>
  python(
    `import library_gamedata as h, ${game} as game; text = sys.stdin.read(); ` +
      'print(h.expression(game.LIBRARY, sys.argv[2], h.spellings([text])), end="")',
    [hook],
    headers
  )

test("Half-Life's hooks name the library's own functions", () => {
  const header =
    'class A {\n\tvirtual void Respawn( void );\n\tvirtual int iItemSlot( void );\n\tint Plain( void );\n};\n'
  const named = (hook: string): string => libraryHook('halflife', hook, header)
  assert.equal(named('respawn'), '&CBasePlayer::Respawn')
  assert.equal(named('item_itemslot'), '&CBasePlayerWeapon::iItemSlot')
  assert.match(named('fvecvisible'), /const Vector &.*FVisible/, 'the form that takes a place, not an entity')
  assert.equal(named('plain'), 'None', 'not virtual')
})

// Upstream names Day of Defeat's own functions with the game's name before the kind: dod_weapon_zoomin.
test("Day of Defeat's hooks name its weapons' functions and both forms of GetState", () => {
  const header =
    'class A {\n\tvirtual void Spawn( void );\n\tvirtual int ZoomIn( void );\n\tvirtual BOOL CanDrop( void );\n' +
    '\tvirtual void RoundRespawn( void );\n\tvirtual void area_SetIndex( int i );\n};\n'
  const named = (hook: string): string => libraryHook('dayofdefeat', hook, header)
  assert.equal(named('spawn'), '&CBasePlayer::Spawn')
  assert.equal(named('dod_weapon_zoomin'), '&CBasePlayerWeapon::ZoomIn')
  assert.equal(named('dod_item_candrop'), '&CBasePlayerWeapon::CanDrop')
  assert.equal(named('dod_roundrespawn'), '&CBasePlayer::RoundRespawn')
  assert.equal(named('dod_areasetindex'), '&CBasePlayer::area_SetIndex')
  assert.match(named('dod_getstate'), /STATE \(CBaseEntity::\*\)\(\)/)
  assert.match(named('dod_getstateent'), /int \(CBaseEntity::\*\)\(CBaseEntity \*\)/)
})

const libraryFlags = (game: 'halflife' | 'dayofdefeat', posix: boolean): { flags: string[]; link: string[] } =>
  JSON.parse(
    python(
      `import json, pathlib, ${game} as game\n` +
        // Its options file is in the source, which only a build has.
        'pathlib.Path.read_text = lambda self, **options: "FIX_A=ON # a\\nFIX_B=OFF # b\\nGAMEDIR=x # c\\n"\n' +
        `posix = ${posix ? 'True' : 'False'}\n` +
        'flags = game.LIBRARY.flags(posix, True, "0123456789")\n' +
        'print(json.dumps({"flags": flags, "link": game.LIBRARY.link(posix)}), end="")'
    )
  ) as { flags: string[]; link: string[] }

// Day of Defeat asks what an entity is with dynamic_cast, which stops a build without run-time types.
test('each game library is built with the switches of its own source', () => {
  const [half, dod] = [libraryFlags('halflife', true), libraryFlags('dayofdefeat', true)]
  assert.ok(half.flags.includes('-fno-rtti') && !dod.flags.includes('-fno-rtti'))
  // Python writes a path the way of the system it runs on.
  assert.ok(dod.flags.includes('-I' + path.join('regamedll-dod', 'cl_dll')), 'dod_shared.h is there')
  for (const { flags, link } of [half, dod]) {
    assert.ok(flags.includes('-DFIX_A') && !flags.includes('-DFIX_B') && !flags.includes('-DGAMEDIR'))
    assert.deepEqual(link, [])
  }
})

// It includes C++'s headers after windows.h, and Clang's prfchwintrin.h then clashed with it over _m_prefetchw.
test("Day of Defeat's Windows library leaves out the Clang header that clashes with windows.h", () => {
  assert.ok(libraryFlags('dayofdefeat', false).flags.includes('-D__PRFCHWINTRIN_H'))
  assert.ok(!libraryFlags('dayofdefeat', true).flags.includes('-D__PRFCHWINTRIN_H'))
})

// Its source exports GiveFnptrsToDll through a .def file on Windows. Without it the engine finds no game there.
test("Day of Defeat's Windows library exports the function the engine starts it with", () => {
  assert.deepEqual(libraryFlags('dayofdefeat', false).link, ['-Wl,/EXPORT:GiveFnptrsToDll'])
  assert.deepEqual(libraryFlags('halflife', false).link, [])
})

const yapb = (game: 'COUNTERSTRIKE' | 'DAYOFDEFEAT', call: 'link' | 'flags', argument: string): string =>
  python(`import yapb; print(*yapb.${call}(yapb.${game}, sys.argv[2]), sep="\\n", end="")`, [argument])

// Bots with an allocator of their own shared it with the whole server, which then crashed as it stopped.
for (const game of ['COUNTERSTRIKE', 'DAYOFDEFEAT'] as const)
  test(`YaPB for ${game} exports only what the server looks for`, () => {
    const [mac, linux] = [yapb(game, 'link', 'Darwin'), yapb(game, 'link', 'Linux')]
    for (const name of ['Meta_Query', 'Meta_Attach', 'Meta_Detach', 'GiveFnptrsToDll'])
      assert.ok(mac.includes(`-Wl,-exported_symbol,_${name}`), name)
    assert.ok(!/_Zn[wa]|_Zd[la]/.test(mac), 'no operator new or delete')
    assert.match(linux, /--version-script=.*version\.lds/)
    assert.match(yapb(game, 'flags', 'x86_64'), /-msse3/)
    assert.doesNotMatch(yapb(game, 'flags', 'arm64'), /-msse/)
  })

// The pack has no graphs of the game's own maps: without HTTPS bots would not know their way round de_dust2.
test("Counter-Strike's bots can download graphs, and Day of Defeat's have theirs with them", () => {
  assert.match(yapb('COUNTERSTRIKE', 'flags', 'arm64'), /^-DYSTL_WITH_TLS$/m)
  assert.match(yapb('COUNTERSTRIKE', 'link', 'Windows'), /^-lbcrypt$/m, 'where TLS gets its random numbers')
  assert.doesNotMatch(yapb('DAYOFDEFEAT', 'flags', 'arm64'), /TLS/)
  assert.doesNotMatch(yapb('DAYOFDEFEAT', 'link', 'Windows'), /bcrypt/)
})

// AMX Mod X refuses a message Metamod has not seen the game register, so a plugin can't register its own.
test("Day of Defeat's library registers the message our web HUD reads, by the name the plugins send it with", () => {
  const added = addedTo('regamedll-dod.patch', 'dlls/player.cpp').join('\n')
  const name = /REG_USER_MSG\( "(\w+)", 3 \)/.exec(added)?.[1]
  const plugins = fs.readFileSync(new URL('../native/plugins/nostalgia_hud.inc', import.meta.url), 'utf8')
  assert.ok(name && plugins.includes(`get_user_msgid("${name}")`))
})

// The program that measures offsets was compiled without the build's flags for the system, so on Windows it lacked
// the switch for Visual Studio's C++ library, which then refused the runner's clang.
test('gamedata compiles its measuring program with the flags the build passes', () => {
  const calls = python(
    'import gamedata, json, types\n' +
      'calls = []\n' +
      'def run(args, **options):\n    calls.append([str(a) for a in args])\n' +
      '    return types.SimpleNamespace(returncode=0, stderr="")\n' +
      'gamedata.subprocess.run = run\n' +
      'gamedata.subprocess.check_output = lambda args, **options: "/sdk" if args[0] == "xcrun" else ""\n' +
      'gamedata.measure([], "regamedll", ["-DNOSTALGIA_BUILD_FLAG"])\n' +
      'print(json.dumps(calls), end="")'
  )
  const [compile] = JSON.parse(calls) as string[][]
  assert.ok(compile?.includes('-DNOSTALGIA_BUILD_FLAG'))
})

// The Windows game library is built with MSVC, which ReGameDLL's build gives its own definitions in place of the POSIX
// ones that rename Windows functions. Layouts are measured, and war3_game.cpp compiled, with the game's own.
test("gamedata measures with the definitions ReGameDLL's own build uses on each system", () => {
  const windows = gamedata('" ".join(gamedata.defines("Windows"))', '').split(' ')
  const linux = gamedata('" ".join(gamedata.defines("Linux"))', '').split(' ')
  for (const shared of ['REGAMEDLL_API', 'REGAMEDLL_FIXES', 'USE_QSTRING']) {
    assert.ok(windows.includes(shared) && linux.includes(shared), shared)
  }
  assert.ok(windows.includes('_CRT_SECURE_NO_WARNINGS'))
  assert.ok(!windows.some(name => name === '_LINUX' || name.startsWith('_stricmp=')), 'no POSIX renames on Windows')
  assert.ok(linux.includes('_LINUX') && linux.includes('_stricmp=strcasecmp'))
})

// The Pawn compiler posts a message to the window that started it, if any, when it is done. Without user32 the
// Windows program failed to link, after every library had built.
test('the Windows Pawn compiler links the Windows library it calls', () => {
  const link = python('import build; print(" ".join(build.TARGETS[("Windows", "AMD64")].program), end="")').split(' ')
  assert.ok(link.includes('-luser32'))
})

// The compiler rewinds its sources to positions fgetpos gave. In Windows' text mode those are wrong in a file with LF
// line ends, so the Windows compiler read War3FT's lines out of place and failed with errors no other system had.
test('the Pawn compiler reads its sources in binary mode, as on POSIX', () => {
  assert.ok(addedTo('amxx.patch', 'compiler/libpc300/sc1.c').includes('  return fopen(filename,"rb");'))
})

// Without symbols, the engine's crash handler names only the nearest export of a crashing library, so a crash in the
// Windows core showed up as GiveFnptrsToDll. Each Windows library gets a PDB, shipped in the bundle's symbols folder.
test('the Windows libraries are built with debug symbols for crash reports', () => {
  const script = 'import build, json; print(json.dumps(build.TARGETS[("Windows", "AMD64")]._asdict()), end="")'
  const target = JSON.parse(python(script)) as { flags: string[]; shared: string[] }
  assert.ok(target.flags.includes('-g') && target.flags.includes('-gcodeview'), 'CodeView debug information')
  assert.ok(target.shared.includes('-g'), 'the linker writes a PDB')
})

// Modules share the core's AMX structure through the module SDK, which declared usertags as longs where the core has
// pointers. On 64-bit Windows a long is 4 bytes, so the fields after it moved, and loading a plugin from a module (CSX's
// csstats.amxx) cleared memory past the module's copy and crashed the server.
test("the module SDK's AMX structure matches the core's on 64-bit Windows", () => {
  assert.ok(addedTo('amxx.patch', 'public/sdk/amxxmodule.h').includes('  void _FAR *usertags[AMX_USERNUM] PACKED;'))
})

// Metamod finds a hook's details and a plugin's function by adding an offset to a table's address, which it held in an
// unsigned long. On 64-bit Windows that is 4 bytes, so the address was cut and the first game call crashed the server.
test("Metamod's hook lookups keep the whole table address on 64-bit Windows", () => {
  const lines = addedTo('metamod-p.patch', 'metamod/api_hook.cpp')
  assert.ok(lines.includes('\treturn(*(void**)((const char *)api_table + func_offset));'), 'the function lookup')
  assert.ok(
    lines.includes('\treturn((const api_info_t *)((const char *)api_info_tables[api] + api_info_offset));'),
    'the hook details lookup'
  )
})

// The build works in a temporary folder of the cache. A failed build stayed in it, and Windows can't delete the folder
// a program is in, so each failure left a copy of every source tree behind.
test('the build leaves its temporary folder when it fails', () => {
  const left = python(
    'import build, os, tempfile\n' +
      'start = os.getcwd()\nfolder = tempfile.mkdtemp()\n' +
      'try:\n    with build.inside(folder):\n        raise RuntimeError("failed")\nexcept RuntimeError:\n    pass\n' +
      'os.rmdir(folder)\nprint(os.getcwd() == start, end="")'
  )
  assert.equal(left, 'True')
})

// Visual Studio's C++ library stops the build with a static_assert when clang is older than the one it ships with, as
// the Windows runner's LLVM is. Every library includes it, so nothing built there.
test('the Windows build takes any clang with C++14 for the Visual Studio C++ library', () => {
  const flags = python('import build; print(" ".join(build.TARGETS[("Windows", "AMD64")].flags), end="")').split(' ')
  assert.ok(flags.includes('-D_ALLOW_COMPILER_AND_STL_VERSION_MISMATCH'))
})

// ReGameDLL's headers break into the debugger with raise(SIGTRAP) under any clang. Windows has no SIGTRAP, so
// war3_game.cpp and the gamedata program failed to compile there. MSVC, which builds the Windows game, uses
// __debugbreak.
test("ReGameDLL's headers break into the debugger the MSVC way in a Windows build", () => {
  const lines = addedTo('regamedll.patch', 'regamedll/public/tier0/platform.h')
  const posix = '#if (defined(__GNUC__) || defined(__clang__)) && !defined(_WIN32)'
  assert.ok(lines.includes(posix), 'raise(SIGTRAP) is POSIX only')
})

// The Microsoft ABI emits an inline function with an extern declaration in every file that includes it. bot.h declared
// AreBotsAllowed extern, so war3_game.cpp carried its definition, which reads a global only the game library has, and
// the Windows core failed to link.
test("ReGameDLL's headers leave AreBotsAllowed inline in a Windows build", () => {
  const lines = addedTo('regamedll.patch', 'regamedll/game_shared/bot/bot.h')
  assert.ok(lines.includes('bool AreBotsAllowed();'))
  assert.ok(!lines.includes('extern bool AreBotsAllowed();'))
})

// Metamod's POSIX code (dlopen, paths, the module handle) was switched from Linux to Apple for the Mac build. It must
// cover both, with each one's plugins.ini platform name and library extension.
test('Metamod keeps its POSIX code for Linux as well as Apple', () => {
  const posix = '#if defined(__linux__) || defined(__APPLE__)'
  for (const file of [
    'metamod/h_export.cpp',
    'metamod/mreg.cpp',
    'metamod/osdep.cpp',
    'metamod/osdep_p.cpp',
    'metamod/osdep.h'
  ]) {
    const lines = addedTo('metamod-p.patch', file)
    assert.ok(lines.includes(posix), `${file} keeps its POSIX code for Linux`)
    assert.ok(!lines.includes('#ifdef __APPLE__'), `${file} has no Apple-only POSIX code`)
  }
  const platform = addedTo('metamod-p.patch', 'metamod/osdep.h').join('\n')
  assert.match(
    platform,
    /# {2}if defined\(__APPLE__\)\n\t#define PLATFORM\t"mac"\n\t#define PLATFORM_DLEXT\t"\.dylib"\n# {2}else\n/
  )
  assert.match(platform, /\t#define PLATFORM_DLEXT\t"\.so"/)
})

// Its 64-bit Linux code turns a known game's _i386.so name into _amd64.so. It kept strstr's result in a char *, which
// gcc allows but clang, which native/build.py uses, rejects for a const string, so the Linux build stopped there.
test("Metamod's 64-bit Linux code keeps strstr's result in a const pointer", () => {
  const lines = addedTo('metamod-p.patch', 'metamod/game_support.cpp')
  assert.ok(lines.includes('\t\tconst char *suffix;'))
  assert.ok(lines.includes('\t\tif((suffix = strstr(knownfn, "_i386.so")) ||'))
})

// A 64-bit engine and ReGameDLL keep string offsets in signed ints, and some strings, such as the map name, sit below
// pStringBase. Upstream's SDK reads the offset as unsigned int, so AMX Mod X's log of a map change read 4 GB past it.
test('the SDK reads a string offset as a signed int, as the 64-bit game writes it', () => {
  const lines = addedTo('hlsdk.patch', 'dlls/util.h')
  assert.ok(lines.includes('#define STRING(offset)\t\t((const char *)(gpGlobals->pStringBase + (int)(offset)))'))
})

// Xash asks the game library for this interface to create the map's entities through it. The Linux build hides every
// symbol not marked for export, and upstream left this one unmarked, so the server found no spawn functions.
test('Metamod exports the physics interface Xash creates entities through', () => {
  const lines = addedTo('metamod-p.patch', 'metamod/osdep_linkent_xash.cpp')
  assert.ok(lines.some(line => line.startsWith('C_DLLEXPORT int Server_GetPhysicsInterface(')))
})

// CBaseEntity::pev follows the 8-byte vtable pointer in every 64-bit build. Ham Sandwich reads entities through it.
test('the virtual gamedata puts pev after an 8-byte vtable pointer on every system', () => {
  const lines = addedTo('amxx.patch', 'gamedata/common.games/virtual.games/cstrike/offsets-common.txt')
  for (const key of ['windows', 'linux', 'mac']) {
    assert.ok(
      lines.some(line => new RegExp(`^\\s+"${key}"\\s+"8"$`).test(line)),
      key
    )
  }
})

// Upstream emulates x86 thiscall on Windows with __fastcall and a dummy second argument. A 64-bit Windows build has one
// calling convention, where the dummy would shift every argument, so it takes the portable code as other systems do.
test("Ham Sandwich's 64-bit Windows build calls the game as other systems do", () => {
  for (const file of ['call_funcs.cpp', 'hook_callbacks.cpp', 'hook_callbacks.h']) {
    const lines = addedTo('amxx.patch', 'modules/hamsandwich/' + file)
    assert.ok(lines.includes('#if defined(_WIN32) && !defined(_WIN64)'), file)
    assert.ok(lines.includes('#else'), file)
  }
})

// MSVC returns a class from a member function through a pointer passed after this, which a plain function pointer
// would put first. Calls to the game and the hook entry points both follow the member function's order on Windows.
test("Ham Sandwich passes a Vector's return buffer after this on 64-bit Windows", () => {
  const hook = addedTo('amxx.patch', 'modules/hamsandwich/hook.h').join('\n')
  assert.match(
    hook,
    /#if defined\(_WIN64\)\n\tVector out;\n\treinterpret_cast<Vector \*\(\*\)\(void \*, Vector \*, A\.\.\.\)>\(func\)\(self, &out, args\.\.\.\);/
  )
  const entry = addedTo('amxx.patch', 'modules/hamsandwich/ham_entry.h').join('\n')
  assert.match(entry, /#if defined\(_WIN64\)\n\tstatic Vector \*Call\(void \*self, Vector \*out, A\.\.\. args\)/)
  for (const file of ['call_funcs.cpp', 'hook_callbacks.cpp']) {
    const lines = addedTo('amxx.patch', 'modules/hamsandwich/' + file)
    assert.equal(lines.filter(line => line.includes('CallVector')).length, 5, file)
    assert.ok(
      !lines.some(line => /reinterpret_cast<Vector\s*\(\*\)/.test(line)),
      `${file} calls no Vector function directly`
    )
  }
})

// Metamod's Win32 build names an x86-decorated GiveFnptrsToDll for export, which a 64-bit build doesn't have. Xash
// finds entities through Metamod's lookup, which must use GetProcAddress there.
test('Metamod builds for 64-bit Windows', () => {
  const exports = addedTo('metamod-p.patch', 'metamod/h_export.cpp')
  assert.ok(exports.includes('#if defined(_WIN32) && !defined(_WIN64) && !defined(__GNUC__) && defined (_MSC_VER)'))
  const lookup = addedTo('metamod-p.patch', 'metamod/osdep_linkent_xash.cpp')
  assert.ok(lookup.includes('static DLHANDLE gamedll_module_handle = 0;'))
  assert.ok(lookup.some(line => line.includes('(LINK_ENTITY_FN)DLSYM( gamedll_module_handle , szName );')))
})

// Upstream reads a Linux library's symbols with a 32-bit ELF parser, which misreads a 64-bit one.
test('AMX Mod X looks up symbols with dlsym in a 64-bit Linux build', () => {
  const lines = addedTo('amxx.patch', 'public/memtools/MemoryUtils.cpp')
  assert.deepEqual(lines.filter(line => line === '#elif defined(__linux__) && defined(__LP64__)').length, 2)
  assert.ok(lines.includes('\treturn dlsym(handle, symbol);'))
})

// The gamedata parser checks whether a closing quote is escaped by reading the byte before it. When the quote is the
// first byte of a refilled buffer, the index is an unsigned 0 - 1: a 32-bit build wraps back one byte, a 64-bit one
// reads 4 GB further on. That memory is mapped on Apple Silicon, by luck; on Linux the cstrike module crashed the server.
test("AMX Mod X's gamedata parser reads the byte before a quote through a pointer", () => {
  const lines = addedTo('amxx.patch', 'amxmodx/CTextParsers.cpp')
  assert.ok(lines.some(line => line.includes(`c == '"' && *(&parse_point[i] - 1) != '\\\\'`)))
  assert.ok(!lines.some(line => line.includes('parse_point[i - 1] !=')), 'no unsigned index')
})
