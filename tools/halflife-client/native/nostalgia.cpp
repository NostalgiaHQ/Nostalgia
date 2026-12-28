// What Nostalgia's page asks Half-Life's client for. Compiled into the client beside Valve's sources (src/cli.ts),
// which stay as they are. The page calls these through the engine (apps/web/lib/game/halflife/client.ts).
//
// Built with -fno-access-control: the client keeps its list of HUD elements to itself.
#include "hud.h"
#include "cl_util.h"
#include "ammo.h"
#include "ammohistory.h"

#include <stdlib.h>

#define PAGE_EXPORT extern "C" __attribute__((visibility("default"), used))

extern WEAPON *gpActiveSel;
extern int g_iUser1;
extern int g_iUser2;

namespace
{
// Stands in the HUD's list for one of its elements: everything but the drawing still reaches that element.
class CHudStandIn : public CHudBase
{
public:
	explicit CHudStandIn( CHudBase *pElement ) : m_pElement( pElement )
	{
		m_iFlags = HUD_ACTIVE | HUD_INTERMISSION;
	}
	int VidInit( void ) { return m_pElement->VidInit(); }
	void Think( void ) { m_pElement->Think(); }
	void Reset( void ) { m_pElement->Reset(); }
	void InitHUDData( void ) { m_pElement->InitHUDData(); }
	int Draw( float flTime )
	{
		// Without the suit the health element draws only where a hit came from and what hurts (gas, fire, drowning).
		if( m_pElement == &gHUD.m_Health && !gHUD.m_iIntermission )
		{
			const int iWeaponBits = gHUD.m_iWeaponBits;
			gHUD.m_iWeaponBits &= ~( 1 << WEAPON_SUIT );
			m_pElement->Draw( flTime );
			gHUD.m_iWeaponBits = iWeaponBits;
		}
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
}

// Takes over the parts of the HUD the page draws: numbers, weapons, pickups, deaths, the status line, the scoreboard.
// Everything else (the pain compass, damage icons, a train's throttle, a server's own text) stays the game's. Returns how
// many parts it took over: 7, or 0 when it already had.
PAGE_EXPORT int Nostalgia_TakeHud( void )
{
	static bool bTaken = false;
	if( bTaken )
		return 0;
	bTaken = true;

	CHudBase *const rgpElements[] = { &gHUD.m_Health, &gHUD.m_Battery, &gHUD.m_Ammo, &gHUD.m_Flash,
		&gHUD.m_DeathNotice, &gHUD.m_StatusBar, &gHUD.m_Scoreboard };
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

// The numbers no message carries, in the order of FIELDS in client.ts.
PAGE_EXPORT const int *Nostalgia_ReadHud( void )
{
	static int rgState[9];
	// 0 while the weapon list is closed; -1 while it is open on a slot with nothing in it.
	rgState[0] = !gpActiveSel ? 0 : gpActiveSel == (WEAPON *)1 ? -1 : gpActiveSel->iId;
	rgState[1] = gHUD.m_iWeaponBits;
	rgState[2] = gHUD.m_iHideHUDDisplay;
	rgState[3] = gHUD.m_iIntermission;
	rgState[4] = gHUD.m_Teamplay;
	// The client's clock is the server's, which starts with the map, as the game's time limit does.
	const int iTimeLimit = ServerNumber( "mp_timelimit" ) * 60;
	const int iTimeLeft = iTimeLimit - (int)gHUD.m_flTime;
	rgState[5] = iTimeLimit <= 0 ? -1 : iTimeLeft > 0 ? iTimeLeft : 0;
	rgState[6] = ServerNumber( "mp_fraglimit" );
	rgState[7] = g_iUser1;
	rgState[8] = g_iUser2;
	return rgState;
}
