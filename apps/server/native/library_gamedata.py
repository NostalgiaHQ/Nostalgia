"""Write the AMX Mod X gamedata for a game library we build ourselves (game_library.py), with every offset measured here.

Upstream's gamedata fits Valve's 32-bit libraries. Ours are 64-bit builds of other code, whose classes have other
members and virtual functions: in Half-Life's, each virtual function from Respawn on is a place later than upstream
says. So upstream gives only the names. The places come from the library's own headers, compiled as the library is.
"""
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

import gamedata

MASTER_HEADER = '''/**
 * Nostalgia Server: the gamedata for our %s library, written by native/library_gamedata.py. Offsets are
 * measured from the headers of %s for this platform's 64-bit build of it.
 */

"Game Master"
{
'''

# The files that declare virtual functions, for how each name is spelled.
DECLARED = ['cbase.h', 'basemonster.h', 'player.h', 'weapons.h']
# Not functions, but keys of the same file: where CBaseEntity keeps pev, and where its virtual table is.
NOT_FUNCTIONS = ('pev', 'base')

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


def expression(library, hook, spelled):
    """The C++ that names a hook's function, or None when the library has none."""
    if hook in library.expressions:
        return library.expressions[hook]
    # A game's own functions carry its name first: dod_weapon_zoomin.
    own = f'{library.mod}_'
    kind, _, rest = (hook[len(own):] if hook.startswith(own) else hook).partition('_')
    owner = {'item': 'CBasePlayerWeapon', 'weapon': 'CBasePlayerWeapon'}.get(kind, 'CBasePlayer')
    name = library.spelled.get(hook) or spelled.get(rest or kind)
    return name and f'&{owner}::{name}'


def program(library, functions):
    """The program that prints "name place" for each (hook, C++ expression)."""
    # The C++ library's headers come first, as in gamedata.program.
    lines = [*(f'#include <{header}>' for header in ('utility', *gamedata.STANDARD)), '#define private public',
             '#define protected public', *(f'#include "{header}"' for header in library.headers)]
    calls = [f'\tshow("{hook}", {function});' for hook, function in functions]
    return '\n'.join(lines) + PROGRAM + '\n'.join(calls) + '\n\treturn 0;\n}\n'


def places(library, functions, flags):
    """{hook: its place in the virtual table}, with pev's offset."""
    with tempfile.TemporaryDirectory() as work:
        source, output = Path(work) / 'places.cpp', Path(work) / gamedata.program_name('places')
        source.write_text(program(library, functions))
        subprocess.run([*gamedata.clang(flags), str(source), '-o', str(output)], check=True)
        lines = subprocess.check_output([str(output)], text=True).splitlines()
    found = {name: int(place) for name, place in (line.split() for line in lines)}
    lost = [name for name, place in found.items() if place < 0]
    if lost:
        raise SystemExit(f'Not virtual in our {library.title} library: ' + ', '.join(lost))
    return found


def virtual_file(found, key):
    """Ham Sandwich's gamedata file: pev's offset, and each function's place."""
    values = {'pev': found['pev'], 'base': '0x0', **{name: at for name, at in found.items() if name != 'pev'}}
    entries = '\n'.join(f'\t\t\t"{name}"\n\t\t\t{{\n\t\t\t\t"{key}"  "{at}"\n\t\t\t}}\n' for name, at in values.items())
    return f'"Games"\n{{\n\t"#default"\n\t{{\n\t\t"Offsets"\n\t\t{{\n{entries}\t\t}}\n\t}}\n}}\n'


def write(library, upstream, root, key, flags):
    """Writes the gamedata folder at root, from upstream's names and the library's source in this folder. `flags` are
    the ones the library is built with."""
    upstream, output = Path(upstream), Path(root) / 'common.games'
    virtual = f'virtual.games/{library.mod}/offsets-common.txt'
    # Entities' members only: fakemeta can't find a 64-bit library's game rules, so their offsets would serve nothing.
    entities = upstream / 'entities.games' / library.mod
    # The measuring programs compile in folders of their own.
    flags = ['-I' + str(Path(flag[2:]).resolve()) if flag.startswith('-I') else flag for flag in flags]
    shutil.rmtree(root, ignore_errors=True)
    names = [name for name in hooks((upstream / virtual).read_text()) if name not in library.absent]
    spelled = spellings((library.sdk / 'dlls' / file).read_text(encoding='latin-1') for file in DECLARED)
    functions = [(name, expression(library, name, spelled)) for name in names]
    unknown = [name for name, function in functions if not function]
    if unknown:
        raise SystemExit(f'No such function in our {library.title} library: ' + ', '.join(unknown))
    (output / virtual).parent.mkdir(parents=True)
    (output / virtual).write_text(virtual_file(places(library, functions, flags), key))

    files = sorted(gamedata.relative(p, upstream) for p in entities.glob('offsets-*.txt'))
    texts = {file: (upstream / file).read_text() for file in files}
    pairs = dict(item for text in texts.values() for item in gamedata.members(text))
    measured = gamedata.measure_members(pairs, flags, library.headers)
    # A member of another size than its gamedata type is of another type here, so it is left out.
    offsets = {pair: offset for pair, (offset, size) in measured.items() if pairs[pair] in (None, size)}
    shipped = [virtual]
    for file, text in texts.items():
        if not any(pair in offsets for pair, _ in gamedata.members(text)):
            continue
        (output / file).parent.mkdir(parents=True, exist_ok=True)
        (output / file).write_text(gamedata.rewrite(text, offsets, key))
        shipped.append(file)
    # Classes that only a .cpp file has can't be measured, so gamedata has none of them.
    header = MASTER_HEADER % (library.title, library.folder)
    gamedata.master(output, shipped, library.mod, header)
    # fakemeta opens this list too. Empty, it only says that its game rules natives are off.
    (output / 'gamerules.games').mkdir()
    gamedata.master(output / 'gamerules.games', [], library.mod, header)
    changed = sorted(f'{c}::{m}' for (c, m) in measured if (c, m) not in offsets)
    print(f"{library.title} gamedata: {len(functions)} virtual functions, {len(offsets)} member offsets of "
          f"{len({c for c, _ in offsets})} classes. Changed type: {', '.join(changed) or 'none'}.", flush=True)
