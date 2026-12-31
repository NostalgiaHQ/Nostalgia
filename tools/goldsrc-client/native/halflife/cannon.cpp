// How long until the tau cannon can fire again, for the page's ring round the crosshair in Instagib. Compiled into the
// client as nostalgia.cpp is, and apart from it: the weapons' headers and the HUD's don't go together.
#include "extdll.h"
#include "util.h"
#include "cbase.h"
#include "monsters.h"
#include "weapons.h"
#include "nodes.h"
#include "player.h"

#define PAGE_EXPORT extern "C" __attribute__((visibility("default"), used))

// The cannon the player's game predicts (cl_dll/hl/hl_weapons.cpp), as its last command left it.
extern CGauss g_Gauss;

// In milliseconds, 0 when it can fire. A shot is 200 at first, the game's own pause; the server's longer one takes its
// place with the server's next answer.
PAGE_EXPORT int Nostalgia_CannonWait( void )
{
	const CBasePlayer *pPlayer = g_Gauss.m_pPlayer;
	if( !pPlayer )
		return 0;
	const float flWait = Q_max( pPlayer->m_flNextAttack, g_Gauss.m_flNextPrimaryAttack );
	return flWait > 0.0f ? (int)( flWait * 1000.0f ) : 0;
}
