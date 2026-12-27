"""Half-Life Deathmatch's game library, from FWGS's portable copy of Valve's SDK (hlsdk-portable)."""
from pathlib import Path
import re

SDK = Path('hlsdk-portable')

# What the engine puts between a game library's name and its extension, on each system Nostalgia Server runs on. It
# asks for the base name in valve/liblist.gam: dlls/hl.so becomes dlls/hl_amd64.so.
ARCHITECTURE = {'darwin-arm64': 'arm64', 'linux-x64': 'amd64', 'win32-x64': 'amd64'}

# The names upstream's CMake build knows a system's functions by. Every system but Windows counts as Linux there.
POSIX = ['-D_LINUX', '-DLINUX', '-Dstricmp=strcasecmp', '-Dstrnicmp=strncasecmp', '-D_snprintf=snprintf',
         '-D_vsnprintf=vsnprintf', '-fno-exceptions', '-fno-rtti']


def library_name(target, extension):
    return 'hl_' + ARCHITECTURE[target] + extension


def sources(copies):
    """The files upstream's own build lists for the server library. `copies` adds its string functions, for a system
    whose C library has none, or none in the versions these libraries may ask for."""
    listed = (SDK / 'dlls/CMakeLists.txt').read_text(encoding='utf-8')
    block = re.search(r'set \(SVDLL_SOURCES(.*?)\)', listed, re.S)
    if not block:
        raise SystemExit("hlsdk-portable's dlls/CMakeLists.txt lists no SVDLL_SOURCES.")
    files = [SDK / 'dlls' / name for name in re.findall(r'\S+\.c(?:pp)?', block[1])]
    own = [SDK / 'external/openbsd' / name for name in ('strlcpy.c', 'strlcat.c')] if copies else []
    return [*files, *own, SDK / 'game_shared/vcs_info.c']


def options():
    """The switches upstream's builds turn on (mod_options.txt), such as weapons that players' games predict."""
    listed = (SDK / 'mod_options.txt').read_text(encoding='utf-8')
    return ['-D' + name for name in re.findall(r'^(\w+)=ON\b', listed, re.M)]


def flags(posix, copies, revision):
    includes = ['-I' + str(SDK / folder) for folder in
                ('dlls', 'dlls/wpn_shared', 'common', 'engine', 'pm_shared', 'game_shared', 'public')]
    # The console's sv_game_build_commit says what the library was built from.
    version = [f'-DXASH_BUILD_COMMIT="{revision[:8]}"', '-DXASH_BUILD_BRANCH="nostalgia"']
    system = [] if copies else ['-DHAVE_STRLCPY', '-DHAVE_STRLCAT']
    return includes + options() + version + system + (POSIX if posix else [])
