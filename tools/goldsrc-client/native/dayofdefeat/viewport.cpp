// What the rest of Day of Defeat's client asks of its menus and voice signs, without them (novgui.h). The messages the
// menus heard also fill g_PlayerExtraInfo, from which the client tells friend from foe and picks whom a spectator
// follows, so they are still read here.
#include "hud.h"
#include "cl_util.h"
#include "parsemsg.h"
#include "camera.h"
#include "entity_state.h"
#include "entity_types.h"
#include "vgui/idodviewport.h"
#include "vgui/idodviewportmsgs.h"

#include <string.h>

extern int g_iUser1;

namespace
{
bool IsPlayer( int iPlayer )
{
	return iPlayer >= 1 && iPlayer <= MAX_PLAYERS;
}

void SetTeam( int iPlayer, int iTeam )
{
	extra_player_info_t &info = g_PlayerExtraInfo[iPlayer];
	info.teamnumber = iTeam;
	// The client words the axis's and the British's calls by this one, which nothing of its own sets.
	info.teamId = iTeam;
	strlcpy( info.teamname, gHUD.GetTeamName( iTeam == 1 || iTeam == 2 ? iTeam : 3 ), sizeof( info.teamname ) );
}

void SetStatus( int iPlayer, int iStatus )
{
	g_PlayerExtraInfo[iPlayer].status = iStatus;
	g_PlayerExtraInfo[iPlayer].dead = iStatus == 1;
}

// Everything of a player at once; the scores are shorts in the long form, bytes in the other.
void ReadScore( bool bLong )
{
	const int iPlayer = READ_BYTE();
	const int iObjectives = bLong ? READ_SHORT() : READ_BYTE();
	const int iFrags = bLong ? READ_SHORT() : READ_BYTE();
	const int iDeaths = bLong ? READ_SHORT() : READ_BYTE();
	const int iClass = READ_BYTE();
	const int iTeam = READ_BYTE();
	const int iStatus = READ_BYTE();
	if( !IsPlayer( iPlayer ) )
		return;
	extra_player_info_t &info = g_PlayerExtraInfo[iPlayer];
	info.objscore = iObjectives;
	info.frags = iFrags;
	info.deaths = iDeaths;
	info.playerclass = iClass;
	SetTeam( iPlayer, iTeam );
	SetStatus( iPlayer, iStatus );
}

class CViewport : public TeamFortressViewport, public IDoDViewPort, public IDoDViewPortMsgs
{
public:
	CViewport() : m_bWidescreen( false )
	{
		gDoDViewPortInterface = this;
		gDoDViewPortMsgs = this;
	}

	int GetForceCamera( void ) { return 0; }
	void setWidescreenVisible( bool state ) { m_bWidescreen = state; }
	bool isWidescreenVisible( void ) { return m_bWidescreen; }
	void setWidescreenSubtitle( int ) {}
	void updateTeamMenu( void ) {}
	void ShowHintMessage( const char * ) {}
	void ShowSpectatorGUI( void ) {}
	void DeactivateSpectatorGUI( void ) {}
	int GetSpectatorTopBarHeight( void ) { return 0; }
	int GetSpectatorBottomBarHeight( void ) { return 0; }
	void PaintBackgroundPanel( void ) {}
	int GetTeamScore( int ) { return 0; }
	void ShowMortarPanel( void ) {}
	void HideMortarPanel( void ) {}
	void PostMortarValue( float ) {}
	ExtraScoreBoardInfo GetExtraScoreBoardInfo( int )
	{
		ExtraScoreBoardInfo info;
		info.score = 0;
		return info;
	}
	VGuiLibraryTeamInfo_t GetPlayerTeamInfo( int )
	{
		VGuiLibraryTeamInfo_t info;
		memset( &info, 0, sizeof( info ) );
		return info;
	}

	CHudMsgFunc( ForceCam ) { return 1; }
	CHudMsgFunc( TeamScore ) { return 1; }
	CHudMsgFunc( MapMarker ) { return 1; }
	CHudMsgFunc( CurMarker ) { return 1; }
	CHudMsgFunc( VGUIMenu ) { return 1; }
	CHudMsgFunc( ScoreInfo )
	{
		BEGIN_READ( pbuf, iSize );
		ReadScore( false );
		return 1;
	}
	CHudMsgFunc( ScoreInfoLong )
	{
		BEGIN_READ( pbuf, iSize );
		ReadScore( true );
		return 1;
	}
	CHudMsgFunc( ScoreShort )
	{
		BEGIN_READ( pbuf, iSize );
		const int iPlayer = READ_BYTE();
		const int iObjectives = READ_SHORT();
		const int iFrags = READ_SHORT();
		const int iDeaths = READ_SHORT();
		const int iStatus = READ_BYTE();
		if( !IsPlayer( iPlayer ) )
			return 1;
		g_PlayerExtraInfo[iPlayer].objscore = iObjectives;
		g_PlayerExtraInfo[iPlayer].frags = iFrags;
		g_PlayerExtraInfo[iPlayer].deaths = iDeaths;
		SetStatus( iPlayer, iStatus );
		return 1;
	}
	CHudMsgFunc( Frags )
	{
		BEGIN_READ( pbuf, iSize );
		const int iPlayer = READ_BYTE();
		const int iFrags = READ_SHORT();
		if( IsPlayer( iPlayer ) )
			g_PlayerExtraInfo[iPlayer].frags = iFrags;
		return 1;
	}
	CHudMsgFunc( ObjScore )
	{
		BEGIN_READ( pbuf, iSize );
		const int iPlayer = READ_BYTE();
		const int iObjectives = READ_SHORT();
		if( IsPlayer( iPlayer ) )
			g_PlayerExtraInfo[iPlayer].objscore = iObjectives;
		return 1;
	}
	CHudMsgFunc( PStatus )
	{
		BEGIN_READ( pbuf, iSize );
		const int iPlayer = READ_BYTE();
		const int iStatus = READ_BYTE();
		if( IsPlayer( iPlayer ) )
			SetStatus( iPlayer, iStatus );
		return 1;
	}
	CHudMsgFunc( PTeam )
	{
		BEGIN_READ( pbuf, iSize );
		const int iPlayer = READ_BYTE();
		const int iTeam = READ_BYTE();
		if( IsPlayer( iPlayer ) )
			SetTeam( iPlayer, iTeam );
		return 1;
	}
	CHudMsgFunc( PClass )
	{
		BEGIN_READ( pbuf, iSize );
		const int iPlayer = READ_BYTE();
		const int iClass = READ_BYTE();
		if( IsPlayer( iPlayer ) )
			g_PlayerExtraInfo[iPlayer].playerclass = iClass;
		return 1;
	}
	// The page counts the reinforcements down; the client keeps the time for its own Draw, which the page left running.
	CHudMsgFunc( WaveTime )
	{
		BEGIN_READ( pbuf, iSize );
		const int iTime = READ_CHAR();
		gHUD.m_ObjectiveIcons.SetWaveTime( iTime <= 0 ? 0.0f : iTime + gHUD.m_flTime );
		return 1;
	}
	CHudMsgFunc( WaveStatus )
	{
		BEGIN_READ( pbuf, iSize );
		gHUD.m_ObjectiveIcons.SetWaveStatus( READ_BYTE() );
		return 1;
	}
	CHudMsgFunc( WideScreen )
	{
		BEGIN_READ( pbuf, iSize );
		m_bWidescreen = READ_BYTE() != 0;
		return 1;
	}

private:
	bool m_bWidescreen;
};

CVoiceStatus g_Voice;
bool g_bTalking[MAX_PLAYERS + 1];
cl_entity_t g_VoiceSigns[MAX_PLAYERS + 1];
HSPRITE g_hVoiceSign;

int ReadVoiceMask( const char *, int, void * )
{
	return 1;
}

// The server asks whether we hear others' voices. We do, and mute nobody.
int ReadVoiceRequest( const char *, int, void * )
{
	gEngfuncs.pfnServerCmdUnreliable( "VModEnable 1" );
	gEngfuncs.pfnServerCmdUnreliable( "vban 0" );
	return 1;
}
}

int TeamFortressViewport::MsgFunc_Spectator( const char *, int iSize, void *pbuf )
{
	BEGIN_READ( pbuf, iSize );
	const int iPlayer = READ_BYTE();
	const int iSpectator = READ_BYTE();
	if( IsPlayer( iPlayer ) )
		g_IsSpectator[iPlayer] = iSpectator;
	return 1;
}

void VGui_Startup()
{
	if( !gViewPort )
		gViewPort = new CViewport;
	gViewPort->HideScoreBoard();
}

void VGui_Shutdown() {}

void DoD_GetTeamColor( int, int &r, int &g, int &b )
{
	r = g = b = 255;
}

CVoiceStatus *GetClientVoiceMgr()
{
	return &g_Voice;
}

int CVoiceStatus::Init( IVoiceStatusHelper *, vgui::Panel ** )
{
	gEngfuncs.pfnRegisterVariable( "voice_modenable", "1", FCVAR_ARCHIVE );
	gEngfuncs.pfnHookUserMsg( "VoiceMask", ReadVoiceMask );
	gEngfuncs.pfnHookUserMsg( "ReqState", ReadVoiceRequest );
	return 1;
}

int CVoiceStatus::VidInit()
{
	memset( g_bTalking, 0, sizeof( g_bTalking ) );
	g_hVoiceSign = gEngfuncs.pfnSPR_Load( "sprites/voiceicon.spr" );
	return 1;
}

void CVoiceStatus::UpdateSpeakerStatus( int entindex, int bTalking )
{
	if( IsPlayer( entindex ) )
		g_bTalking[entindex] = bTalking != 0;
}

void CVoiceStatus::CreateEntities()
{
	cl_entity_t *pLocal = gEngfuncs.GetLocalPlayer();
	if( !g_hVoiceSign || !pLocal )
		return;
	for( int i = 1; i <= gEngfuncs.GetMaxClients() && i <= MAX_PLAYERS; i++ )
	{
		cl_entity_t *pPlayer = g_bTalking[i] ? gEngfuncs.GetEntityByIndex( i ) : NULL;
		if( !pPlayer || pPlayer == pLocal || pPlayer->curstate.messagenum < pLocal->curstate.messagenum )
			continue;
		if( pPlayer->curstate.effects & EF_NODRAW )
			continue;
		cl_entity_t *pSign = &g_VoiceSigns[i];
		memset( pSign, 0, sizeof( *pSign ) );
		pSign->model = (struct model_s *)gEngfuncs.GetSpritePointer( g_hVoiceSign );
		pSign->curstate.rendermode = kRenderTransAdd;
		pSign->curstate.renderamt = pSign->baseline.renderamt = 255;
		pSign->curstate.renderfx = kRenderFxNoDissipation;
		pSign->curstate.framerate = 1;
		pSign->curstate.scale = 0.5f;
		VectorCopy( pPlayer->origin, pSign->origin );
		pSign->origin[2] += 45;
		gEngfuncs.CL_CreateVisibleEntity( ET_NORMAL, pSign );
	}
}
