// What Nostalgia's page asks Day of Defeat's client for. Compiled into the client beside its own sources
// (src/dayofdefeat.ts), which stay as they are. The page calls these through the engine (apps/web/lib/game/dod/client.ts).
//
// Built with -fno-access-control: the client keeps its list of HUD elements to itself.
#include "hud.h"
#include "cl_util.h"
#include "ammo.h"
#include "ammohistory.h"
#include "dod_shared.h"
#include "com_weapons.h"

#include <stdlib.h>
#include <string.h>

#define PAGE_EXPORT extern "C" __attribute__((visibility("default"), used))

extern WEAPON *gpActiveSel;
extern int g_iUser1, g_iUser2, g_iUser3, g_iVuser1x, g_iVuser1z;
extern int g_iDeadFlag, g_iWeaponFlags, g_iWeaponBits2;
extern int g_iTeamNumber, g_iPlayerClass;
extern float g_fStamina, g_flWeaponHeat;
extern vec3_t v_origin, v_angles;
extern p_wpninfo_s P_WpnInfo[];

namespace
{
// Stands in the HUD's list for one of its elements: everything but the drawing still reaches that element.
class CHudStandIn : public CHudBase
{
public:
	explicit CHudStandIn( CHudBase *pElement ) : m_pElement( pElement )
	{
		m_iFlags = HUD_ACTIVE | HUD_INTERMISSION;
		m_iSafeAnchor = 0;
	}
	int VidInit( void ) { return m_pElement->VidInit(); }
	void Think( void ) { m_pElement->Think(); }
	void Reset( void ) { m_pElement->Reset(); }
	void PlayerDied( void ) { m_pElement->PlayerDied(); }
	void InitHUDData( void ) { m_pElement->InitHUDData(); }
	int Draw( float )
	{
		// A capture's progress is counted where it was drawn.
		if( m_pElement == &gHUD.m_ObjectiveIcons )
			gHUD.m_ObjectiveIcons.UpdateObjectiveIcons();
		return 1;
	}

private:
	CHudBase *m_pElement;
};

int ServerNumber( const char *pszKey )
{
	const char *pszValue = gEngfuncs.ServerInfo_ValueForKey ? gEngfuncs.ServerInfo_ValueForKey( pszKey ) : NULL;
	return pszValue ? atoi( pszValue ) : 0;
}

// Half the gap in the crosshair, in the HUD's pixels, as the game widens it with the weapon and with running; -1 while
// it shows none: a knife, a scope, a machine gun that isn't set up.
int CrosshairGap()
{
	CHudDoDCrossHair &crosshair = gHUD.m_DoDCrossHair;
	if( g_iUser1 || g_iUser2 || !crosshair.ShouldDrawCrossHair() )
		return -1;
	const unsigned int iWeapon = gHUD.GetCurrentWeaponId();
	const unsigned int iFixed = 1u << WEAPON_HANDGRENADE | 1u << WEAPON_STICKGRENADE | 1u << WEAPON_STICKGRENADEX
		| 1u << WEAPON_HANDGRENADEX | 1u << WEAPON_BAZOOKA | 1u << WEAPON_PSCHRECK | 1u << WEAPON_PIAT;
	if( iWeapon > 31 || ( 1u << iWeapon & iFixed ) )
		return 4;
	return (int)( crosshair.GetCurrentWeaponAccuracy() * 200.0f ) + 2;
}

// What the map shows, in the order of the page's KINDS.
enum
{
	ON_MAP_PLAYER = 1,
	ON_MAP_GRENADE,
	ON_MAP_CHARGE,
	ON_MAP_MARKER
};

const int MAP_HEAD = 8, MAP_ITEM = 5, MAP_ITEMS = 64;

// Of a thing in the world, by its model, what it is on our side's map; 0 for nothing.
int KindOf( const cl_entity_t *pEntity, int iTeam )
{
	const char *pszModel = pEntity->model->name;
	if( iTeam != 2 && ( strstr( pszModel, "w_grenade" ) || strstr( pszModel, "w_mills" ) ) )
		return ON_MAP_GRENADE;
	if( iTeam != 1 && strstr( pszModel, "w_stick" ) )
		return ON_MAP_GRENADE;
	if( strstr( pszModel, "tnt" ) || strstr( pszModel, "bangalore" ) )
		return ON_MAP_CHARGE;
	return strstr( pszModel, "markernull" ) ? ON_MAP_MARKER : 0;
}
}

// Takes over the parts of the HUD the page draws: health, stamina, weapons, flags, clocks, deaths, names, the crosshair
// and menus. The scopes, fades, the weather and a server's own text stay the game's. Returns how many parts it took over:
// 8, or 0 when it already had.
PAGE_EXPORT int Nostalgia_TakeHud( void )
{
	static bool bTaken = false;
	if( bTaken )
		return 0;
	bTaken = true;

	CHudBase *const rgpElements[] = { &gHUD.m_Icons, &gHUD.m_Ammo, &gHUD.m_ObjectiveIcons, &gHUD.m_DeathNotice,
		&gHUD.m_StatusBar, &gHUD.m_DoDCrossHair, &gHUD.m_Menu, &gHUD.m_StatusIcons };
	int iTaken = 0;
	for( HUDLIST *pList = gHUD.m_pHudList; pList; pList = pList->pNext )
	{
		for( CHudBase *pElement : rgpElements )
		{
			if( pList->p != pElement )
				continue;
			pList->p = new CHudStandIn( pElement );
			iTaken++;
			break;
		}
	}
	return iTaken;
}

// Has the engine fill the client's list of players again, for their names and pings.
PAGE_EXPORT void Nostalgia_RefreshPlayers( void )
{
	gHUD.GetAllPlayersInfo();
}

// The numbers no message carries, in the order of FIELDS in client.ts.
PAGE_EXPORT const int *Nostalgia_ReadHud( void )
{
	static int rgState[22];
	const WEAPON *pWeapon = gHUD.m_Ammo.m_pWeapon;
	rgState[0] = (int)g_fStamina;
	rgState[1] = g_iVuser1x;
	rgState[2] = g_iUser1 ? 0 : g_iUser3;
	rgState[3] = pWeapon ? pWeapon->iId : 0;
	rgState[4] = gHUD.g_iClip;
	// 0 while the weapon list is closed; -1 while it is open on a slot with nothing in it.
	rgState[5] = !gpActiveSel ? 0 : gpActiveSel == (WEAPON *)1 ? -1 : gpActiveSel->iId;
	rgState[6] = gHUD.m_iWeaponBits;
	rgState[7] = (int)g_flWeaponHeat;
	rgState[8] = g_iWeaponFlags & WPNSTATE_SCOPED;
	rgState[9] = CrosshairGap();
	rgState[10] = gHUD.m_StatusBar.GetTargetIndex();
	rgState[11] = gHUD.m_iHideHUDDisplay;
	rgState[12] = gHUD.m_iIntermission;
	rgState[13] = g_iDeadFlag;
	rgState[14] = g_iUser1;
	rgState[15] = g_iUser2;
	rgState[16] = g_iVuser1z;
	rgState[17] = g_iTeamNumber;
	rgState[18] = g_iPlayerClass;
	// The client's clock is the server's, which starts with the map, as the game's time limit does.
	const int iTimeLimit = ServerNumber( "mp_timelimit" ) * 60;
	const int iTimeLeft = iTimeLimit - (int)gHUD.m_flTime;
	rgState[19] = iTimeLimit <= 0 ? -1 : iTimeLeft > 0 ? iTimeLeft : 0;
	rgState[20] = gHUD.m_iFOV;
	// The weapons numbered 32 and up, one bit each from the first.
	rgState[21] = g_iWeaponBits2;
	return rgState;
}

// What our side's map shows now: how the map's picture lies on the world (its middle, zoom and whether it is turned),
// where we stand and look, how many things follow, and for each its kind, its number, where it is and where it faces.
PAGE_EXPORT const float *Nostalgia_ReadMap( void )
{
	static float rgMap[MAP_HEAD + MAP_ITEM * MAP_ITEMS];
	const overviewInfo_t &overview = gHUD.m_Spectator.m_OverviewData;
	const cl_entity_t *pLocal = gEngfuncs.GetLocalPlayer();
	const cl_entity_t *pWatched = g_iUser1 && g_iUser2 > 0 ? gEngfuncs.GetEntityByIndex( g_iUser2 ) : NULL;
	rgMap[0] = overview.origin[0];
	rgMap[1] = overview.origin[1];
	rgMap[2] = overview.zoom;
	rgMap[3] = overview.rotated ? 1.0f : 0.0f;
	rgMap[4] = pWatched ? pWatched->origin[0] : v_origin[0];
	rgMap[5] = pWatched ? pWatched->origin[1] : v_origin[1];
	rgMap[6] = pWatched ? pWatched->angles[1] : v_angles[1];
	rgMap[7] = 0.0f;
	if( !pLocal )
		return rgMap;

	int iItems = 0;
	const int iMaxClients = gEngfuncs.GetMaxClients();
	const int iTeam = g_PlayerExtraInfo[pLocal->index].teamnumber;
	const int iUs = pWatched ? pWatched->index : pLocal->index;
	for( int i = 1; iItems < MAP_ITEMS; i++ )
	{
		cl_entity_t *pEntity = gEngfuncs.GetEntityByIndex( i );
		if( !pEntity )
			break;
		// Only what the server's last update has: the others are where they were seen last.
		if( i == iUs || !pEntity->model || pEntity->curstate.messagenum < pLocal->curstate.messagenum )
			continue;
		int iKind, iNumber = i;
		if( i <= iMaxClients )
		{
			const extra_player_info_t &info = g_PlayerExtraInfo[i];
			const bool bShown = !info.dead && ( info.teamnumber == iTeam || iTeam == 3 );
			iKind = bShown && !( pEntity->curstate.effects & EF_NODRAW ) ? ON_MAP_PLAYER : 0;
		}
		else
		{
			iKind = KindOf( pEntity, iTeam );
			if( iKind == ON_MAP_MARKER )
				iNumber = pEntity->curstate.body;
		}
		if( !iKind )
			continue;
		float *pItem = rgMap + MAP_HEAD + MAP_ITEM * iItems++;
		pItem[0] = (float)iKind;
		pItem[1] = (float)iNumber;
		pItem[2] = pEntity->origin[0];
		pItem[3] = pEntity->origin[1];
		pItem[4] = pEntity->angles[1];
	}
	rgMap[7] = (float)iItems;
	return rgMap;
}

// The map's own list of what is in it, as its maker wrote it: the flags' names are only there.
PAGE_EXPORT const char *Nostalgia_ReadEntities( void )
{
	const cl_entity_t *pWorld = gEngfuncs.GetEntityByIndex( 0 );
	return pWorld && pWorld->model ? pWorld->model->entities : NULL;
}
