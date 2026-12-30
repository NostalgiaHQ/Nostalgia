"""Half-Life Deathmatch's game library, from FWGS's portable copy of Valve's SDK (hlsdk-portable)."""
from game_library import GameLibrary

# FVisible and FInViewCone each take an entity or a place. Day of Defeat's library has them too.
VISIBILITY = {
    'fvisible': 'static_cast<BOOL (CBaseEntity::*)(CBaseEntity *)>(&CBaseEntity::FVisible)',
    'fvecvisible': 'static_cast<BOOL (CBaseEntity::*)(const Vector &)>(&CBaseEntity::FVisible)',
    'finviewcone': 'static_cast<BOOL (CBaseMonster::*)(CBaseEntity *)>(&CBaseMonster::FInViewCone)',
    'fvecinviewcone': 'static_cast<BOOL (CBaseMonster::*)(Vector *)>(&CBaseMonster::FInViewCone)',
    'removeplayeritem': '&CBaseEntity::RemovePlayerItem',
}
SPELLED = {'item_preframe': 'ItemPreFrame', 'item_postframe': 'ItemPostFrame', 'item_itemslot': 'iItemSlot',
           'weapon_isusable': 'IsUseable'}

LIBRARY = GameLibrary(
    title='Half-Life', mod='valve', name='hl', folder='hlsdk-portable',
    headers=['extdll.h', 'util.h', 'cbase.h', 'monsters.h', 'player.h', 'weapons.h', 'gamerules.h',
             'teamplay_gamerules.h', 'items.h', 'effects.h', 'explode.h', 'func_break.h', 'plane.h', 'schedule.h',
             'scripted.h', 'soundent.h', 'talkmonster.h', 'trains.h'],
    files=('game_shared/vcs_info.c',),
    posix_flags=('-fno-rtti',),
    spelled=SPELLED,
    expressions=VISIBILITY,
    # Newer Half-Life builds have it.
    absent=frozenset({'canplaysentence2'}),
)
