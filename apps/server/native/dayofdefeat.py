"""Day of Defeat 1.3's game library, from whamemer's restored copy of it on hlsdk-portable (ReGameDLL_DOD)."""
from game_library import GameLibrary
import halflife

LIBRARY = GameLibrary(
    title='Day of Defeat', mod='dod', name='dod', folder='regamedll-dod',
    # weapons.h has the kinds of weapon player.h names, so it comes first here.
    headers=['extdll.h', 'util.h', 'cbase.h', 'monsters.h', 'weapons.h', 'player.h', 'gamerules.h', 'dod_gamerules.h',
             'objective.h', 'items.h', 'effects.h', 'explode.h', 'func_break.h', 'plane.h', 'schedule.h', 'scripted.h',
             'soundent.h', 'talkmonster.h', 'trains.h', 'doors.h', 'mapmarker.h'],
    # dod_shared.h, which the players' game shares.
    includes=('cl_dll',),
    # It includes C++'s headers after windows.h, whose _m_prefetchw Clang's own header then declares another way. Nothing
    # here uses it, so this has Clang's header skip itself.
    windows_flags=('-D__PRFCHWINTRIN_H',),
    # Its GiveFnptrsToDll is exported by a .def file, not by its own declaration.
    windows_link=('-Wl,/EXPORT:GiveFnptrsToDll',),
    spelled={**halflife.SPELLED, 'dod_areasetindex': 'area_SetIndex', 'dod_areasendstatus': 'area_SendStatus',
             'dod_setscriptreset': 'DoDSetScriptReset'},
    expressions={
        **halflife.VISIBILITY,
        'dod_getstate': 'static_cast<STATE (CBaseEntity::*)()>(&CBaseEntity::GetState)',
        'dod_getstateent': 'static_cast<int (CBaseEntity::*)(CBaseEntity *)>(&CBaseEntity::GetState)',
    },
)
