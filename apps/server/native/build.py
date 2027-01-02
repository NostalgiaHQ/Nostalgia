"""Build the 64-bit AMX Mod X runtime, bundled Pawn plugins and the game libraries of Half-Life Deathmatch
and Day of Defeat for this machine: Apple Silicon, Linux x64 or Windows x64."""
import concurrent.futures
import contextlib
import json
import os
from pathlib import Path
import platform
import re
import shutil
import struct
import subprocess
import tempfile
from typing import List, NamedTuple
import zlib

import dayofdefeat
import downloads
import gamedata
import halflife
import jk_botti
import library_gamedata
import yapb
import zombie


class Target(NamedTuple):
    name: str
    library: str  # Extension of a shared library.
    module: str  # What follows a module's name: AMX Mod X looks for <name>_amxx_amd64.so on 64-bit Linux.
    platform: str  # The gamedata platform key AMX Mod X reads.
    defines: List[str]  # AMX Mod X's own platform definitions.
    flags: List[str]  # Compiler flags for every library.
    shared: List[str]  # Link flags for a shared library.
    posix: bool = True
    executable: str = ''  # Extension of a program.
    program: List[str] = ['-lm']  # Link flags for a program: the Pawn compiler.


TARGETS = {
    ('Darwin', 'arm64'): Target('darwin-arm64', '.dylib', '_amxx.dylib', 'mac', ['-DOSX', '-D_OSX'], ['-fPIC'],
                                ['-dynamiclib']),
    # As upstream builds for Linux: hidden symbols, so one library's globals never bind to another's. The C++ runtime
    # is linked in and kept private, so the libraries run on older systems than the one that built them.
    ('Linux', 'x86_64'): Target('linux-x64', '.so', '_amxx_amd64.so', 'linux',
                                ['-DLINUX', '-D_LINUX'],
                                ['-fPIC', '-fvisibility=hidden', '-fvisibility-inlines-hidden'],
                                ['-shared', '-static-libstdc++', '-static-libgcc', '-Wl,--exclude-libs,ALL',
                                 '-Wl,--no-undefined', '-ldl', '-lm']),
    # FWGS builds the Windows game library with MSVC. clang targets the same ABI there, with the C runtime linked in.
    # Visual Studio's C++ library refuses a clang older than the one it ships with; this C++14 code needs nothing new.
    # Each library gets a PDB, so the engine's crash handler can name the function and line that crashed.
    ('Windows', 'AMD64'): Target('win32-x64', '.dll', '_amxx.dll', 'windows', ['-DWIN32', '-D_WINDOWS'],
                                 ['-fms-runtime-lib=static', '-D_CRT_SECURE_NO_WARNINGS', '-D_CRT_SECURE_NO_DEPRECATE',
                                  '-D_CRT_NONSTDC_NO_DEPRECATE', '-D_ALLOW_COMPILER_AND_STL_VERSION_MISMATCH', '-g',
                                  '-gcodeview'],
                                 ['-shared', '-fms-runtime-lib=static', '-luser32', '-ladvapi32', '-g'], posix=False,
                                 # The Pawn compiler messages the window that started it, through user32.
                                 executable='.exe', program=['-fms-runtime-lib=static', '-luser32']),
}
TARGET = TARGETS.get((platform.system(), platform.machine()))
HERE = Path(__file__).resolve().parent
CACHE = HERE.parent / '.runtime/amxx-cache'
OUTPUT = HERE.parent / 'build' / ('amxx-' + (TARGET.name if TARGET else 'unsupported'))
# The other people's code this builds, from our copies of it. scripts/pin-sources.ts makes them and writes this file.
# AMTL is the public/amtl gitlink at the pinned AMX Mod X revision. ReGameDLL's is the revision the CS16Client
# cs_arm64.dylib was built from; only its headers are used, to measure gamedata.
PINS = json.loads((HERE / 'sources.json').read_text(encoding='utf-8'))
SOURCES = {source['folder']: source for source in PINS['sources']}


def run(*args, **kwargs):
    subprocess.run(args, check=True, **kwargs)


def archive_name(source):
    """The name scripts/pin-sources.ts gives a source's archive."""
    return f"{source['project'].split('/')[-1]}-{source['revision'][:8]}.tar.gz"


def export_sources():
    for folder, source in SOURCES.items():
        name = archive_name(source)
        archive = downloads.fetch(CACHE, name, f"{downloads.RELEASES}{PINS['release']}/{name}", source['sha256'])
        # Each archive holds its files by their place here. A relative path: GNU tar on Windows reads the drive letter
        # in an absolute one as a host name.
        run('tar', '-xzf', os.path.relpath(archive))
        patch = HERE / (folder + '.patch')
        if patch.exists():
            run('git', 'init', '-q', folder)
            run('git', 'apply', '--whitespace=nowarn', patch, cwd=folder)


def sources(directory):
    base = Path(directory)
    return [base / f for f in re.findall(r"'([^']+?\.c(?:pp)?)'", (base / 'AMBuilder').read_text())]


def cxx_includes():
    """The C++ headers clang++ needs on macOS, where they are in the SDK. Elsewhere it finds its own."""
    if platform.system() != 'Darwin':
        return []
    sdk = subprocess.check_output(['xcrun', '--show-sdk-path'], text=True).strip()
    return ['-isystem', sdk + '/usr/include/c++/v1']


def build(name, files, flags, link):
    print('Building', name, flush=True)
    includes = cxx_includes()

    def compile_one(item):
        # A file given as (source, flags) compiles with those flags in place of the library's.
        index, source = item
        source, own = source if isinstance(source, tuple) else (source, flags)
        obj = f'{name}-{index}.o'
        cpp = ['clang++', '-std=c++14', *includes]
        compiler = cpp if source.suffix == '.cpp' else ['clang', '-std=gnu11']
        run(*compiler, '-w', '-O1', '-DNDEBUG', '-fno-strict-aliasing',
            *own, '-c', source, '-o', obj)
        return obj

    with concurrent.futures.ThreadPoolExecutor(5) as pool:
        # Each file is tried whatever fails, so that one log names every error.
        tried = [pool.submit(compile_one, item) for item in enumerate(files)]
    objects = [one.result() for one in tried]
    run('clang++', *objects, *link, '-o', name)


def compile_native():
    mm = Path('metamod-p/metamod')
    sdk = ['-Ihlsdk/' + d for d in 'common dlls engine game_shared public pm_shared'.split()]
    sdk += ['-I' + str(mm), '-Imetamod-p/hlsdk/common']
    # Select Metamod's POSIX implementations, patched for Darwin and the matching SDK.
    mm_files = [mm / f for f in re.findall(r'\b\w+\.cpp', (mm / 'CMakeLists.txt').read_text())]
    lib, shared = TARGET.library, TARGET.shared
    posix = ['-Dlinux'] if TARGET.posix else []
    build('metamod' + lib, mm_files, sdk + TARGET.flags + posix + ['-DXASH_DLSYM_META', '-D__METAMOD_BUILD__',
          '-DOPT_TYPE="native"'], shared)
    includes = ['public', 'public/sdk', 'public/amtl', 'public/amtl/amtl', 'public/memtools',
                'third_party', 'third_party/hashing', 'third_party/utf8rewind']
    pawn = ['-Iamxx/' + d for d in includes] + TARGET.defines + TARGET.flags + [
        '-DPAWN_CELL_SIZE=64', '-DHAVE_STDINT_H', '-DHAVE_I64', '-DAMX_NOPROPLIST', '-DNO_ASM'] + (
        ['-DPOSIX'] if TARGET.posix else [])
    core = sources('amxx/amxmodx') + sources('amxx/third_party/hashing') + sources('amxx/third_party/utf8rewind')
    # Windows has no system zlib, so the core gets the copy AMX Mod X carries, as upstream builds it there.
    zlib = ['-lz'] if TARGET.posix else []
    if not TARGET.posix:
        core += sources('amxx/third_party/zlib')
    # War3FT's calls into the game compile against the game library's own ReGameDLL headers, apart from AMX Mod X's.
    game = gamedata.compiler_flags(Path('regamedll/regamedll').resolve(), Path('war3_game').resolve())
    war3 = [HERE / 'war3.cpp', (HERE / 'war3_game.cpp', TARGET.flags + game)]
    build('amxmodx' + lib, core + war3, sdk + pawn + ['-DAMXMODX_BUILD', '-DUTF8REWINDS_EXPORTS', '-Iamxx/amxmodx'],
          shared + zlib)
    csx = 'amxx/modules/cstrike/csx'
    build('csx' + TARGET.module, sources(csx), sdk + pawn + ['-I' + csx], shared)
    # The CStrike module reaches the game through the ReGameDLL API. Its x86 detours build but never run.
    cstrike = 'amxx/modules/cstrike/cstrike'
    build('cstrike' + TARGET.module, sources(cstrike), sdk + pawn + ['-I' + cstrike], shared)
    for module in ['engine', 'fun', 'fakemeta', 'hamsandwich']:
        base = 'amxx/modules/' + module
        # The x86 LightStyle detour is not used by a 64-bit server.
        files = [f for f in sources(base) if 'CDetour' not in f.parts]
        build(module + TARGET.module, files, sdk + pawn + ['-I' + base], shared)
    # War3FT saves XP through SQLx's SQLite driver, with the copy of SQLite AMX Mod X carries. Its worker thread runs
    # threaded queries, on this system's threads.
    sqlite = 'amxx/modules/sqlite'
    other = 'WinThreads.cpp' if TARGET.posix else 'PosixThreads.cpp'
    files = [f for f in sources(sqlite) if f.name != other]
    flags = ['-I' + sqlite + d for d in ('', '/sqlitepp', '/thread')]
    flags += ['-Iamxx/third_party/sqlite', '-DSM_DEFAULT_THREADER'] + (['-Dstricmp=strcasecmp'] if TARGET.posix else [])
    build('sqlite' + TARGET.module, files, sdk + pawn + flags, shared + (['-lpthread'] if TARGET.posix else []))
    compiler = [f for f in sources('amxx/compiler/libpc300')
                if f.name not in ('pawncc.c', 'libpawnc.c', 'prefix.c')]
    build('pawncc' + TARGET.executable, compiler, pawn + ['-Iamxx/compiler/libpc300'], TARGET.program)


# The plugins every GoldSrc game has, compiled for each: for Half-Life Deathmatch with HALFLIFE defined and for Day of
# Defeat with DAYOFDEFEAT (plugins/nostalgia_game.inc). Then what one of the two has alone.
SHARED_PLUGINS = ['nostalgia_admin', 'nostalgia_advert', 'ping_kicker', 'ultimate_sounds', 'votekick', 'welcome']
HALFLIFE_ONLY = ['nostalgia_ctf', 'nostalgia_instagib', 'nostalgia_lastman']
# jk_botti marks its own bots as bots; YaPB leaves that to nostalgia_bots, on Day of Defeat as on Counter-Strike.
DAYOFDEFEAT_ONLY = ['nostalgia_bots', 'nostalgia_dodtdm', 'nostalgia_killer', 'nostalgia_realism']
HALFLIFE_PLUGINS = SHARED_PLUGINS + HALFLIFE_ONLY


def compile_game(library, folder):
    """A game library of our own in its folder of the bundle, with the gamedata AMX Mod X reads beside it."""
    # Only macOS has strlcpy in every version of its C library.
    copies = platform.system() != 'Darwin'
    name = library.file_name(TARGET.name, TARGET.library)
    flags = TARGET.flags + library.flags(TARGET.posix, copies, SOURCES[library.folder]['revision'])
    build(name, library.sources(copies), flags, TARGET.shared + library.link(TARGET.posix))
    # Apart from the libraries AMX Mod X loads, which are copied by their extension.
    shutil.rmtree(folder, ignore_errors=True)
    folder.mkdir(parents=True)
    shutil.move(name, folder / name)
    library_gamedata.write(library, 'amxx/gamedata/common.games', folder / 'gamedata', TARGET.platform, flags)


def compile_yapb(bots, folder):
    """A game's version of YaPB in its folder of the bundle, with the files it reads beside it."""
    name = 'yapb' + TARGET.library
    build(name, yapb.sources(bots, TARGET.flags), TARGET.flags + yapb.flags(bots, platform.machine()),
          TARGET.shared + yapb.link(bots, platform.system()))
    shutil.move(name, folder / name)
    yapb.install(bots, folder / 'yapb')


def compile_counterstrike():
    """Counter-Strike's bots. Its game library comes with the engine, and its plugins are at the bundle's top."""
    folder = OUTPUT / 'counterstrike'
    shutil.rmtree(folder, ignore_errors=True)
    folder.mkdir(parents=True)
    compile_yapb(yapb.COUNTERSTRIKE, folder)
    (folder / 'sprites').mkdir()
    for sprite in sorted((HERE / 'sprites').glob('nostalgia_spray_*.spr')):
        shutil.copy2(sprite, folder / 'sprites' / sprite.name)


def compile_halflife():
    """Half-Life Deathmatch's game library, its bots and its plugins."""
    folder = OUTPUT / 'halflife'
    compile_game(halflife.LIBRARY, folder)
    bots = 'jk_botti_mm' + TARGET.library
    flags = TARGET.flags + jk_botti.flags(TARGET.posix, SOURCES['jk_botti']['revision'])
    build(bots, jk_botti.sources(HERE / 'jk_botti_query.cpp', flags), flags, TARGET.shared)
    shutil.move(bots, folder / bots)
    jk_botti.install(folder / 'jk_botti')
    compile_for('HALFLIFE', HALFLIFE_PLUGINS, folder)


def compile_dayofdefeat():
    """Day of Defeat's game library, its bots and its plugins."""
    folder = OUTPUT / 'dayofdefeat'
    compile_game(dayofdefeat.LIBRARY, folder)
    compile_yapb(yapb.DAYOFDEFEAT, folder)
    compile_for('DAYOFDEFEAT', SHARED_PLUGINS + DAYOFDEFEAT_ONLY, folder)


def compile_for(game, plugins, folder):
    """A game's builds of these plugins, in its folder: Counter-Strike's keep the same names at the bundle's top."""
    for plugin in plugins:
        compile_plugin(HERE / 'plugins' / (plugin + '.sma'), defines=[game + '=1'])
        shutil.move(plugin + '.amxx', folder / (plugin + '.amxx'))


def compile_plugin(source, includes=(), defines=()):
    name = source.stem
    shutil.copy(source, source.name)
    # pawncc exits with 1 when it printed only warnings (upstream War3FT has some) and 2 on errors.
    pawncc = str(Path.cwd() / ('pawncc' + TARGET.executable))
    args = [pawncc, source.name, '-iamxx/plugins/include', '-i' + str(source.parent),
            *['-i' + str(folder) for folder in includes], '-o' + name + '.amx', '-d0', *defines]
    code = subprocess.call(args)
    if code not in (0, 1):
        raise subprocess.CalledProcessError(code, args)
    image = Path(name + '.amx').read_bytes()
    packed = zlib.compress(image)
    # One AMXX v3 section with 8-byte cells. AMX_HEADER.stp gives the VM memory size.
    memory = struct.unpack_from('<I', image, 24)[0]
    header = struct.pack('<IHBBIIII', 0x414d5858, 0x0300, 1, 8, len(packed), len(image), memory, 24)
    Path(name + '.amxx').write_bytes(header + packed)


@contextlib.contextmanager
def inside(folder):
    """Works in folder, then goes back to the folder it was in, also when the work fails. Windows can't delete the
    folder a program is in, so a failed build would otherwise leave its temporary sources in the cache."""
    before = os.getcwd()
    os.chdir(folder)
    try:
        yield
    finally:
        os.chdir(before)


def main():
    if not TARGET:
        raise SystemExit('This AMX Mod X port builds on Apple Silicon macOS, Linux x64 and Windows x64.')
    CACHE.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=CACHE) as work, inside(work):
        export_sources()
        shutil.copy(HERE / 'war3.inc', 'war3ft')
        compile_native()
        # Nostalgia Server's player key (player_id.inc) names a player's saved XP.
        compile_plugin(Path('war3ft/war3ft.sma'), [HERE / 'plugins'])
        compile_plugin(Path('amxx/plugins/cstrike/statsx.sma'))
        compile_plugin(Path('amxx/plugins/cstrike/csstats.sma'))
        OUTPUT.mkdir(parents=True, exist_ok=True)
        compile_counterstrike()
        compile_halflife()
        compile_dayofdefeat()
        for source in sorted((HERE / 'plugins').glob('*.sma')):
            if source.stem not in HALFLIFE_ONLY:
                compile_plugin(source)
        (OUTPUT / 'sprites').mkdir(parents=True, exist_ok=True)
        shutil.copy2(HERE / 'sprites/nostalgia_smoke.spr', OUTPUT / 'sprites/nostalgia_smoke.spr')
        shutil.copy2(HERE / 'sprites/nostalgia_advert.spr', OUTPUT / 'sprites/nostalgia_advert.spr')
        (OUTPUT / 'adverts').mkdir(parents=True, exist_ok=True)
        for spots in ('spots.ini', 'halflife.ini', 'quake3.ini', 'dod.ini', 'et.ini'):
            shutil.copy2(HERE / 'adverts' / spots, OUTPUT / 'adverts' / spots)
        # Tower Defence's songs, with their own licence.
        shutil.copytree(HERE / 'td', OUTPUT / 'td', dirs_exist_ok=True)
        shutil.copy('amxx/plugins/lang/statsx.txt', OUTPUT)
        shutil.copy('war3ft/data/lang/war3FT.txt', OUTPUT)
        shutil.copy('war3ft/wc3.css', OUTPUT)
        shutil.copytree('war3ft/configs/war3ft', OUTPUT / 'war3ft', dirs_exist_ok=True)
        # The core and its modules read gamedata, measured here for this platform's game library.
        shutil.rmtree(OUTPUT / 'gamedata', ignore_errors=True)
        gamedata.write('amxx/gamedata/common.games', 'regamedll/regamedll', OUTPUT / 'gamedata', TARGET.platform,
                       TARGET.flags)
        # Nostalgia Server installs the gamedata only for a game library built from this revision.
        (OUTPUT / 'regamedll.txt').write_text(SOURCES['regamedll']['revision'] + '\n')
        zombie.build(CACHE, HERE / 'zp508.patch', HERE / 'zombie_plague', compile_plugin, OUTPUT / 'zombie_plague')
        for pattern in ['*' + TARGET.library, '*.amxx']:
            for file in Path.cwd().glob(pattern):
                shutil.copy2(file, OUTPUT)
        # The libraries' debug symbols, where the build writes them (Windows), for crash reports.
        shutil.rmtree(OUTPUT / 'symbols', ignore_errors=True)
        for file in Path.cwd().glob('*.pdb'):
            (OUTPUT / 'symbols').mkdir(exist_ok=True)
            shutil.copy2(file, OUTPUT / 'symbols')
        # Runtime checks for tests/amxx-runtime.ts, kept apart from the plugins Nostalgia Server installs.
        os.mkdir('checks')
        os.chdir('checks')
        shutil.copy('../pawncc' + TARGET.executable, 'pawncc' + TARGET.executable)
        shutil.copytree('../amxx/plugins/include', 'amxx/plugins/include')
        # The vote kick's and the admin plugin's checks test the rules their plugins include.
        for source in sorted((HERE / 'checks').glob('*.sma')):
            compile_plugin(source, [HERE / 'plugins'])
        # Each game mode's checks run in a server of their own, with the mode installed. Zombie Plague's use its
        # includes; CSDM's and GunGame's, the plugins'. War3FT's read its database through SQLx.
        modes = {
            'zombie_plague': [Path('../zp/scripting/include').resolve(), HERE / 'zombie_plague'],
            'csdm': [HERE / 'plugins'],
            'gungame': [HERE / 'plugins'],
            'war3ft': [],
            # Warmup's checks, each in a server of its own.
            'warmup': [],
            'warmup_stop': [],
            'warmup_off': [],
            'war3ft_warmup': [],
            # A Half-Life Deathmatch server, which has its own game library and gamedata.
            'halflife': [],
            'halflife_plugins': [HERE / 'plugins'],
            'halflife_instagib': [],
            'halflife_lastman': [],
            'halflife_ctf': [],
            # A Day of Defeat server, which has its own too.
            'dayofdefeat': [],
            'dayofdefeat_plugins': [HERE / 'plugins'],
            'dayofdefeat_tdm': [HERE / 'plugins'],
            'dayofdefeat_snipers': [HERE / 'plugins'],
            'dayofdefeat_realism': [HERE / 'plugins'],
            # The map change's freeze, in a game with rounds and in one without.
            'mapchange': [],
            'mapchange_csdm': [],
        }
        unlisted = {folder.name for folder in (HERE / 'checks').iterdir() if folder.is_dir()} - modes.keys()
        if unlisted:
            raise SystemExit('Checks this build would leave out: ' + ', '.join(sorted(unlisted)))
        for mode, includes in modes.items():
            os.mkdir(mode)
            for source in sorted((HERE / 'checks' / mode).glob('*.sma')):
                compile_plugin(source, [HERE / 'checks', *includes])
                shutil.move(source.stem + '.amxx', mode)
        os.chdir('..')
        shutil.rmtree(OUTPUT / 'checks', ignore_errors=True)
        (OUTPUT / 'checks').mkdir()
        for file in Path('checks').glob('*.amxx'):
            shutil.copy2(file, OUTPUT / 'checks')
        for mode in modes:
            shutil.copytree('checks/' + mode, OUTPUT / 'checks' / mode)
        shutil.copytree('amxx/public/licenses', OUTPUT / 'licenses', dirs_exist_ok=True)
        shutil.copy('metamod-p/GPL.txt', OUTPUT / 'licenses/metamod-GPL.txt')
        shutil.copy('hlsdk/LICENSE', OUTPUT / 'licenses/hlsdk.txt')
        shutil.copy('hlsdk-portable/LICENSE', OUTPUT / 'licenses/hlsdk-portable.txt')
        shutil.copy('regamedll-dod/LICENSE', OUTPUT / 'licenses/regamedll-dod.txt')
        shutil.copy('jk_botti/jk_botti_license.txt', OUTPUT / 'licenses/jk_botti.txt')
        shutil.copy('yapb-cs/UNLICENSE', OUTPUT / 'licenses/yapb.txt')
        shutil.copy('mbedtls/LICENSE', OUTPUT / 'licenses/mbedtls.txt')
        shutil.copy('yapb/UNLICENSE', OUTPUT / 'licenses/yapb-dod.txt')
        for licence in ('GPL', 'MIT', 'SDK'):  # Its headers' own.
            shutil.copy(f'yapb-cs/ext/linkage/LICENSE-{licence}.txt', OUTPUT / f'licenses/yapb-{licence}.txt')
            shutil.copy(f'yapb/ext/linkage/LICENSE-{licence}.txt', OUTPUT / f'licenses/yapb-dod-{licence}.txt')
        shutil.copy('yapb/ext/ystl/ext/printf/LICENSE', OUTPUT / 'licenses/yapb-dod-printf.txt')
        shutil.copy('yapb/maps/LICENSE', OUTPUT / 'licenses/yapb-dod-maps.txt')
        shutil.copy(HERE / 'ctf/LICENSE.txt', OUTPUT / 'licenses/agmodx.txt')
        shutil.copytree(HERE, OUTPUT / 'source', dirs_exist_ok=True)
        # Keep the modified sources with these local builds, including AMTL.
        # A relative path: GNU tar on Windows reads the drive letter in an absolute one as a host name.
        run('tar', '-czf', os.path.relpath(OUTPUT / 'source/native-sources.tar.gz'),
            '--exclude=.git', '--exclude=war3ft/web', 'metamod-p', 'amxx', 'war3ft', 'zp/scripting', 'hlsdk-portable',
            'regamedll-dod', 'jk_botti', 'yapb', 'yapb-cs', 'mbedtls')


if __name__ == '__main__':
    main()
