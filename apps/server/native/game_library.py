"""A GoldSrc game library Nostalgia Server builds itself, from a copy of Valve's SDK that keeps hlsdk-portable's build
files. Each game describes its own: halflife.py and dayofdefeat.py."""
from pathlib import Path
import re
from typing import Dict, FrozenSet, List, NamedTuple, Tuple

# What the engine puts between a game library's name and its extension, on each system Nostalgia Server runs on. It
# asks for the base name in the game's liblist.gam: dlls/hl.so becomes dlls/hl_amd64.so.
ARCHITECTURE = {'darwin-arm64': 'arm64', 'linux-x64': 'amd64', 'win32-x64': 'amd64'}

# The names upstream's CMake build knows a system's functions by. Every system but Windows counts as Linux there.
POSIX = ['-D_LINUX', '-DLINUX', '-Dstricmp=strcasecmp', '-Dstrnicmp=strncasecmp', '-D_snprintf=snprintf',
         '-D_vsnprintf=vsnprintf', '-fno-exceptions']
INCLUDES = ('dlls', 'dlls/wpn_shared', 'common', 'engine', 'pm_shared', 'game_shared', 'public')


class GameLibrary(NamedTuple):
    title: str
    mod: str  # The game's folder, by which AMX Mod X's gamedata knows it too.
    name: str  # The library's name in the game's liblist.gam.
    folder: str  # Its source's folder in sources.json.
    # The headers that have classes, in the order they need each other, for measuring them (library_gamedata.py).
    headers: List[str]
    files: Tuple[str, ...] = ()  # Sources upstream's build adds outside its own list.
    includes: Tuple[str, ...] = ()  # Folders with headers beside INCLUDES.
    windows_flags: Tuple[str, ...] = ()
    windows_link: Tuple[str, ...] = ()
    posix_flags: Tuple[str, ...] = ()  # What its build adds to POSIX.
    # Ham Sandwich's names for functions the library spells otherwise.
    spelled: Dict[str, str] = {}
    # The C++ that names a function with two forms, or one CBasePlayer hides behind a function of its own.
    expressions: Dict[str, str] = {}
    # Functions upstream's gamedata names and the library lacks.
    absent: FrozenSet[str] = frozenset()

    @property
    def sdk(self):
        return Path(self.folder)

    def file_name(self, target, extension):
        return f'{self.name}_{ARCHITECTURE[target]}{extension}'

    def sources(self, copies):
        """The files upstream's own build lists for the server library. `copies` adds its string functions, for a
        system whose C library has none, or none in the versions these libraries may ask for."""
        listed = (self.sdk / 'dlls/CMakeLists.txt').read_text(encoding='utf-8')
        block = re.search(r'set \(SVDLL_SOURCES(.*?)\)', listed, re.S)
        if not block:
            raise SystemExit(f"{self.folder}'s dlls/CMakeLists.txt lists no SVDLL_SOURCES.")
        files = [self.sdk / 'dlls' / name for name in re.findall(r'\S+\.c(?:pp)?', block[1])]
        own = [self.sdk / 'external/openbsd' / name for name in ('strlcpy.c', 'strlcat.c')] if copies else []
        return [*files, *own, *(self.sdk / file for file in self.files)]

    def options(self):
        """The switches upstream's builds turn on (mod_options.txt), such as weapons that players' games predict."""
        listed = (self.sdk / 'mod_options.txt').read_text(encoding='utf-8')
        return ['-D' + name for name in re.findall(r'^(\w+)=ON\b', listed, re.M)]

    def flags(self, posix, copies, revision):
        includes = ['-I' + str(self.sdk / folder) for folder in (*INCLUDES, *self.includes)]
        # The console's sv_game_build_commit says what the library was built from.
        version = [f'-DXASH_BUILD_COMMIT="{revision[:8]}"', '-DXASH_BUILD_BRANCH="nostalgia"']
        system = [] if copies else ['-DHAVE_STRLCPY', '-DHAVE_STRLCAT']
        return includes + self.options() + version + system + ([*POSIX, *self.posix_flags] if posix else list(self.windows_flags))

    def link(self, posix):
        return [] if posix else list(self.windows_link)
