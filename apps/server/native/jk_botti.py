"""jk_botti, Half-Life Deathmatch's bots: a Metamod plugin upstream builds for 32-bit x86 only. jk_botti.patch lets it
build for 64-bit systems and macOS, and jk_botti_query.cpp stands in for the one part that is x86 machine code."""
from pathlib import Path
import re
import shutil

SOURCE = Path('jk_botti')

# What our build leaves out: the code jk_botti_query.cpp replaces.
LEFT_OUT = {'bot_query_hook.cpp', 'bot_query_hook_linux.cpp', 'bot_query_hook_win32.cpp'}

# The maps of Opposing Force, a game Nostalgia Server doesn't host.
OTHER_GAMES = 'op4_'


def sources(own, shared):
    """The files upstream's Makefile lists, `own` in place of those left out, and the zlib it carries. Upstream's own
    folder is on the search path of `own` alone: its util.h would hide the SDK's from the rest."""
    makefile = (SOURCE / 'Makefile').read_text(encoding='utf-8')
    block = re.search(r'^SRC\s*=(.*?[^\\])$', makefile, re.S | re.M)
    if not block:
        raise SystemExit("jk_botti's Makefile lists no SRC.")
    files = [SOURCE / name for name in re.findall(r'\w+\.cpp', block[1]) if name not in LEFT_OUT]
    return [*files, (own, [*shared, '-I' + str(SOURCE)]), *sorted((SOURCE / 'zlib').glob('*.c'))]


def flags(posix, revision):
    includes = ['-I' + str(SOURCE / folder) for folder in ('metamod', 'common', 'dlls', 'engine', 'pm_shared')]
    # The console's jk_botti_version says what the bots were built from.
    version = ['-DVER_MAJOR=0', '-DVER_MINOR=0', f'-DVER_NOTE="git{revision[:7]}"']
    system = ['-fno-exceptions', '-fno-rtti', '-DHAVE_UNISTD_H'] if posix else ['-D_USE_MATH_DEFINES']
    return includes + version + system + ['-fvisibility=hidden', '-fno-strict-overflow', '-DZ_PREFIX']


def install(folder):
    """The ways round each map, which the bots read. What they say and spray stays out: ours do neither."""
    shutil.rmtree(folder, ignore_errors=True)
    (folder / 'waypoints').mkdir(parents=True)
    for file in sorted((SOURCE / 'addons/jk_botti/waypoints').glob('*.wpt')):
        if not file.name.startswith(OTHER_GAMES):
            shutil.copy(file, folder / 'waypoints' / file.name)
