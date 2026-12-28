"""Write the AMX Mod X gamedata for our Half-Life Deathmatch library (halflife.py), with every offset measured here.

Upstream's Half-Life gamedata fits Valve's 32-bit library. Ours is a 64-bit build of hlsdk-portable, whose classes have
other members and virtual functions: from Respawn on, each virtual function is a place later than upstream says. So
upstream gives only the names. The places come from hlsdk-portable's own headers, compiled as the library is.
"""
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

import gamedata
import halflife

GAME = 'valve'
# Entities' members only: fakemeta can't find a 64-bit library's game rules, so their offsets would serve nothing.
MEMBERS = 'entities.games/valve'
VIRTUAL = 'virtual.games/valve/offsets-common.txt'
# The library's headers that have classes, in the order they need each other. Classes that only a .cpp file has, most
# monsters among them, can't be measured, so gamedata has none of them.
HEADERS = ['extdll.h', 'util.h', 'cbase.h', 'monsters.h', 'player.h', 'weapons.h', 'gamerules.h',
           'teamplay_gamerules.h', 'items.h', 'effects.h', 'explode.h', 'func_break.h', 'plane.h', 'schedule.h',
           'scripted.h', 'soundent.h', 'talkmonster.h', 'trains.h']
MASTER_HEADER = '''/**
 * Nostalgia Server: the gamedata for our Half-Life library, written by native/halflife_gamedata.py. Offsets are
 * measured from hlsdk-portable's headers for this platform's 64-bit build of it.
 */

"Game Master"
{
'''

# The files that declare virtual functions, for how each name is spelled.
DECLARED = ['cbase.h', 'basemonster.h', 'player.h', 'weapons.h']
# Ham Sandwich's names for functions the library spells otherwise.
SPELLED = {'item_preframe': 'ItemPreFrame', 'item_postframe': 'ItemPostFrame', 'item_itemslot': 'iItemSlot',
           'weapon_isusable': 'IsUseable'}
# Functions with two forms, and the one CBasePlayer hides behind a function of its own.
EXPRESSIONS = {
    'fvisible': 'static_cast<BOOL (CBaseEntity::*)(CBaseEntity *)>(&CBaseEntity::FVisible)',
    'fvecvisible': 'static_cast<BOOL (CBaseEntity::*)(const Vector &)>(&CBaseEntity::FVisible)',
    'finviewcone': 'static_cast<BOOL (CBaseMonster::*)(CBaseEntity *)>(&CBaseMonster::FInViewCone)',
    'fvecinviewcone': 'static_cast<BOOL (CBaseMonster::*)(Vector *)>(&CBaseMonster::FInViewCone)',
    'removeplayeritem': '&CBaseEntity::RemovePlayerItem',
}
# Not functions, but keys of the same file: where CBaseEntity keeps pev, and where its virtual table is.
NOT_FUNCTIONS = ('pev', 'base')
# Functions of newer Half-Life builds that hlsdk-portable lacks.
ABSENT = {'canplaysentence2'}

# Calls every function on an object whose virtual table holds functions that only note their own place. That gives the
# place a call from the game uses under each system's C++ ABI, overloads included, which Windows orders differently.
PROGRAM = '''
static int called;
template<int N> static void slot() { called = N; }
template<int... I> static void **table(std::integer_sequence<int, I...>)
{
	static void *slots[] = { reinterpret_cast<void *>(&slot<I>)... };
	return slots;
}
alignas(16) static char arguments[4096];
static void *object[4096];
template<class T> struct Argument { static T &get() { return *reinterpret_cast<T *>(arguments); } };
template<class T> struct Argument<T &> { static T &get() { return *reinterpret_cast<T *>(arguments); } };
template<class R, class C, class... A> static void show(const char *name, R (C::*function)(A...))
{
	called = -1;
	(reinterpret_cast<C *>(object)->*function)(Argument<A>::get()...);
	printf("%s %d\\n", name, called);
}
int main()
{
	object[0] = table(std::make_integer_sequence<int, 400>());
	printf("pev %zu\\n", offsetof(CBaseEntity, pev));
'''


def hooks(text):
    """The names of the virtual functions in upstream's file, once each: it has a section for each Half-Life build.
    Signatures, which have the same keys, are no numbers."""
    names = re.findall(r'"(\w+)"\s*\{\s*"windows"\s+"\d+"', text)
    return [name for name in dict.fromkeys(names) if name not in NOT_FUNCTIONS]


def spellings(headers):
    """{lower case: name} of every virtual function these headers' texts declare."""
    found = {}
    for text in headers:
        for name in re.findall(r'^\s*virtual\s+[^;{(]*?(\w+)\s*\(', text, re.M):
            found.setdefault(name.lower(), name)
    return found


def expression(hook, spelled):
    """The C++ that names a hook's function, or None when the library has none."""
    if hook in EXPRESSIONS:
        return EXPRESSIONS[hook]
    kind, _, rest = hook.partition('_')
    owner = {'item': 'CBasePlayerWeapon', 'weapon': 'CBasePlayerWeapon'}.get(kind, 'CBasePlayer')
    name = SPELLED.get(hook) or spelled.get(rest or hook)
    return name and f'&{owner}::{name}'


def program(functions):
    """The program that prints "name place" for each (hook, C++ expression)."""
    # The C++ library's headers come first, as in gamedata.program.
    lines = [*(f'#include <{header}>' for header in ('utility', *gamedata.STANDARD)), '#define private public',
             '#define protected public', *(f'#include "{header}"' for header in HEADERS)]
    calls = [f'\tshow("{hook}", {function});' for hook, function in functions]
    return '\n'.join(lines) + PROGRAM + '\n'.join(calls) + '\n\treturn 0;\n}\n'


def places(functions, flags):
    """{hook: its place in the virtual table}, with pev's offset."""
    with tempfile.TemporaryDirectory() as work:
        source, output = Path(work) / 'places.cpp', Path(work) / gamedata.program_name('places')
        source.write_text(program(functions))
        subprocess.run([*gamedata.clang(flags), str(source), '-o', str(output)], check=True)
        lines = subprocess.check_output([str(output)], text=True).splitlines()
    found = {name: int(place) for name, place in (line.split() for line in lines)}
    lost = [name for name, place in found.items() if place < 0]
    if lost:
        raise SystemExit('Not virtual in our Half-Life library: ' + ', '.join(lost))
    return found


def virtual_file(found, key):
    """Ham Sandwich's gamedata file: pev's offset, and each function's place."""
    values = {'pev': found['pev'], 'base': '0x0', **{name: at for name, at in found.items() if name != 'pev'}}
    entries = '\n'.join(f'\t\t\t"{name}"\n\t\t\t{{\n\t\t\t\t"{key}"  "{at}"\n\t\t\t}}\n' for name, at in values.items())
    return f'"Games"\n{{\n\t"#default"\n\t{{\n\t\t"Offsets"\n\t\t{{\n{entries}\t\t}}\n\t}}\n}}\n'


def write(upstream, root, key, flags):
    """Writes the gamedata folder at root, from upstream's names and hlsdk-portable in this folder. `flags` are the ones
    the library is built with."""
    upstream, output = Path(upstream), Path(root) / 'common.games'
    # The measuring programs compile in folders of their own.
    flags = ['-I' + str(Path(flag[2:]).resolve()) if flag.startswith('-I') else flag for flag in flags]
    shutil.rmtree(root, ignore_errors=True)
    names = [name for name in hooks((upstream / VIRTUAL).read_text()) if name not in ABSENT]
    spelled = spellings((halflife.SDK / 'dlls' / file).read_text(encoding='latin-1') for file in DECLARED)
    functions = [(name, expression(name, spelled)) for name in names]
    unknown = [name for name, function in functions if not function]
    if unknown:
        raise SystemExit('No such function in our Half-Life library: ' + ', '.join(unknown))
    (output / VIRTUAL).parent.mkdir(parents=True)
    (output / VIRTUAL).write_text(virtual_file(places(functions, flags), key))

    files = sorted(gamedata.relative(p, upstream) for p in (upstream / MEMBERS).glob('offsets-*.txt'))
    texts = {file: (upstream / file).read_text() for file in files}
    pairs = dict(item for text in texts.values() for item in gamedata.members(text))
    measured = gamedata.measure_members(pairs, flags, HEADERS)
    # A member of another size than its gamedata type is of another type here, so it is left out.
    offsets = {pair: offset for pair, (offset, size) in measured.items() if pairs[pair] in (None, size)}
    shipped = [VIRTUAL]
    for file, text in texts.items():
        if not any(pair in offsets for pair, _ in gamedata.members(text)):
            continue
        (output / file).parent.mkdir(parents=True, exist_ok=True)
        (output / file).write_text(gamedata.rewrite(text, offsets, key))
        shipped.append(file)
    gamedata.master(output, shipped, GAME, MASTER_HEADER)
    # fakemeta opens this list too. Empty, it only says that its game rules natives are off.
    (output / 'gamerules.games').mkdir()
    gamedata.master(output / 'gamerules.games', [], GAME, MASTER_HEADER)
    changed = sorted(f'{c}::{m}' for (c, m) in measured if (c, m) not in offsets)
    print(f"Half-Life gamedata: {len(functions)} virtual functions, {len(offsets)} member offsets of "
          f"{len({c for c, _ in offsets})} classes. Changed type: {', '.join(changed) or 'none'}.", flush=True)
