"""YaPB for Day of Defeat: whamemer's version of Counter-Strike's bots, which our build loads through Metamod.
Counter-Strike's own YaPB comes with the engine (runtime.ts), not from here."""
from pathlib import Path
import re
import shutil

SOURCE = Path('yapb')
# The ways round each map and its spots to hold, which the same author keeps with the players' game.
MAPS = SOURCE / 'maps/3rdparty/dod13client-extras/addons/yapb'
PRINTF = SOURCE / 'ext/ystl/ext/printf'

# What Metamod and the engine look for. Nothing else may leave the library: it has an operator new and delete of its own,
# which every other library in the server would share, and lose when this one is unloaded.
EXPORTS = ('Meta_Query', 'Meta_Attach', 'Meta_Detach', 'Meta_Init', 'GiveFnptrsToDll', 'GetEntityAPI',
           'GetNewDLLFunctions', 'Server_GetBlendingInterface', 'Server_GetPhysicsInterface')

# Its settings that hosts don't change. Nostalgia Server writes the rest (dod/bots.ts).
SETTINGS = ('difficulty.cfg', 'gamedef.cfg')


def sources(shared):
    """The files its CMake build lists, and the C formatting functions it carries. `shared` are every library's flags."""
    listed = (SOURCE / 'CMakeLists.txt').read_text(encoding='utf-8')
    files = [SOURCE / name for name in re.findall(r'"(src/\w+\.cpp)"', listed)]
    if not files:
        raise SystemExit("YaPB's CMakeLists.txt lists no sources.")
    own = [*shared, '-O2', '-DPRINTF_SUPPORT_WRITEBACK_SPECIFIER=0', '-I' + str(PRINTF.parent)]
    return [*files, *((PRINTF / name, own) for name in ('printf.c', 'stub.c'))]


def flags(machine):
    """Its build's own, without the downloads of maps (it has no HTTPS then), as every official map comes with it."""
    includes = ['-I' + str(SOURCE / folder) for folder in ('', 'inc', 'ext', 'ext/ystl', 'ext/linkage', 'ext/ystl/ext')]
    vectors = [] if machine == 'arm64' else ['-msse3', '-mssse3']
    return ['-std=c++20', '-O2', *includes, *vectors, '-DYSTL_USE_VENDORED_PRINTF', '-fno-exceptions', '-fno-rtti',
            '-fno-threadsafe-statics', '-fno-math-errno', '-fvisibility=hidden', '-fvisibility-inlines-hidden']


def link(system):
    if system == 'Windows':
        return ['-lws2_32']
    if system == 'Darwin':
        return [f'-Wl,-exported_symbol,_{name}' for name in EXPORTS]
    return [f"-Wl,--version-script={SOURCE / 'ext/ldscripts/version.lds'}", '-lpthread']


def install(folder):
    """The bots' files beside the library: their settings, the graphs of the 22 maps and the spots on them."""
    shutil.rmtree(folder, ignore_errors=True)
    (folder / 'conf').mkdir(parents=True)
    for name in SETTINGS:
        shutil.copy(SOURCE / 'cfg/addons/yapb/conf' / name, folder / 'conf' / name)
    shutil.copytree(MAPS / 'conf/ann', folder / 'conf/ann')
    shutil.copytree(MAPS / 'data/graph', folder / 'data/graph')
