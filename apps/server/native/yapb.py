"""YaPB, the bots of Counter-Strike and Day of Defeat: our version for the one, whamemer's for the other. Both load
through Metamod. Where this build is missing, Counter-Strike plays with the YaPB that comes with its engine
(runtime.ts)."""
from pathlib import Path
import re
import shutil
from typing import NamedTuple, Tuple

# What both are written with, at the same revision, and the C formatting functions in it.
YSTL = Path('yapb/ext/ystl')
PRINTF = YSTL / 'ext/printf'
# The TLS that Counter-Strike's bots download maps' graphs with, and how YaPB sets it up.
MBEDTLS = Path('mbedtls')
CRYPTO = MBEDTLS / 'tf-psa-crypto'
TLS_SOURCES = ('library', *(f'tf-psa-crypto/{folder}' for folder in (
    'core', 'extras', 'platform', 'utilities', 'drivers/builtin/src')))
TLS_INCLUDES = ('include', 'tf-psa-crypto/include', 'tf-psa-crypto/drivers/builtin/include',
                'tf-psa-crypto/drivers/everest/include', 'tf-psa-crypto/drivers/p256-m',
                'tf-psa-crypto/drivers/p256-m/p256-m', 'tf-psa-crypto/drivers/pqcp/include')
# YaPB's settings for it, by a path: a bare mbedtls_config.h would find mbed TLS's own.
TLS_DEFINES = ['-DMBEDTLS_CONFIG_FILE="mbedtls/mbedtls_config.h"',
               '-DTF_PSA_CRYPTO_CONFIG_FILE="mbedtls/crypto_config.h"', '-I' + str(YSTL / 'ext'),
               *('-I' + str(MBEDTLS / folder) for folder in TLS_INCLUDES)]

# What Metamod and the engine look for. Nothing else may leave the library: it has an operator new and delete of its own,
# which every other library in the server would share, and lose when this one is unloaded.
EXPORTS = ('Meta_Query', 'Meta_Attach', 'Meta_Detach', 'Meta_Init', 'GiveFnptrsToDll', 'GetEntityAPI',
           'GetNewDLLFunctions', 'Server_GetBlendingInterface', 'Server_GetPhysicsInterface')


class Bots(NamedTuple):
    """One game's version of YaPB."""
    source: Path
    # Its settings that hosts don't change. Nostalgia Server writes the rest (bots.ts).
    settings: Tuple[str, ...]
    # Whether it downloads the graphs of maps it has none for.
    downloads: bool


COUNTERSTRIKE = Bots(Path('yapb-cs'), ('difficulty.cfg', 'gamedef.cfg', 'weapon.cfg'), downloads=True)
DAYOFDEFEAT = Bots(Path('yapb'), ('difficulty.cfg', 'gamedef.cfg'), downloads=False)
# The ways round each of Day of Defeat's maps and its spots to hold, which the same author keeps with the players' game.
DOD_MAPS = DAYOFDEFEAT.source / 'maps/3rdparty/dod13client-extras/addons/yapb'


def sources(bots, shared):
    """The files its CMake build lists, and the C libraries it carries. `shared` are every library's flags."""
    listed = (bots.source / 'CMakeLists.txt').read_text(encoding='utf-8')
    files = [bots.source / name for name in re.findall(r'"(src/\w+\.cpp)"', listed)]
    if not files:
        raise SystemExit("YaPB's CMakeLists.txt lists no sources.")
    own = [*shared, '-O2', '-DPRINTF_SUPPORT_WRITEBACK_SPECIFIER=0', '-I' + str(PRINTF.parent)]
    files += [(PRINTF / name, own) for name in ('printf.c', 'stub.c')]
    if bots.downloads:
        # Its sources include each other's private headers.
        tls = [*shared, '-O2', *TLS_DEFINES, *('-I' + str(MBEDTLS / folder) for folder in TLS_SOURCES),
               '-I' + str(CRYPTO / 'dispatch'), '-I' + str(CRYPTO / 'drivers/pqcp/src')]
        files += [(file, tls) for folder in TLS_SOURCES for file in sorted((MBEDTLS / folder).glob('*.c'))]
    return files


def flags(bots, machine):
    """Its build's own. Without downloads it has no HTTPS."""
    folders = [bots.source, bots.source / 'inc', bots.source / 'ext', YSTL, bots.source / 'ext/linkage', YSTL / 'ext']
    vectors = [] if machine == 'arm64' else ['-msse3', '-mssse3']
    tls = ['-DYSTL_WITH_TLS', *TLS_DEFINES] if bots.downloads else []
    return ['-std=c++20', '-O2', *('-I' + str(folder) for folder in folders), *tls, *vectors,
            '-DYSTL_USE_VENDORED_PRINTF', '-fno-exceptions', '-fno-rtti', '-fno-threadsafe-statics', '-fno-math-errno',
            '-fvisibility=hidden', '-fvisibility-inlines-hidden']


def link(bots, system):
    if system == 'Windows':
        return ['-lws2_32', *(['-lbcrypt'] if bots.downloads else [])]
    if system == 'Darwin':
        return [f'-Wl,-exported_symbol,_{name}' for name in EXPORTS]
    return [f"-Wl,--version-script={bots.source / 'ext/ldscripts/version.lds'}", '-lpthread']


def install(bots, folder):
    """The bots' files beside the library: their settings, and on Day of Defeat the graphs of its 22 maps and the spots
    on them. Counter-Strike's graphs come with the map pack."""
    shutil.rmtree(folder, ignore_errors=True)
    (folder / 'conf').mkdir(parents=True)
    for name in bots.settings:
        shutil.copy(bots.source / 'cfg/addons/yapb/conf' / name, folder / 'conf' / name)
    if bots is DAYOFDEFEAT:
        shutil.copytree(DOD_MAPS / 'conf/ann', folder / 'conf/ann')
        shutil.copytree(DOD_MAPS / 'data/graph', folder / 'data/graph')
