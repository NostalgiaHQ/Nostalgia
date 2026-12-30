// Put before every file of Day of Defeat's client (-include, src/dayofdefeat.ts). The client's menus, scoreboard and voice
// signs are windows of VGUI, Valve's old window library; our page draws its own in their place. This takes the place of
// their headers, which the guards below keep out, and declares only what the rest of the client asks of them. viewport.cpp
// answers it.
#pragma once
#ifdef __cplusplus

#define VOICE_STATUS_H
#define TEAMFORTRESSVIEWPORT_H
#define VGUI_INT_H
#define DODMENU_H
#define DODCLIENTSCOREBOARD_H
#define DODSPECTATORGUI_H

namespace vgui
{
class Panel;
}

#define NOSTALGIA_MESSAGE( name ) int MsgFunc_##name( const char *pszName, int iSize, void *pbuf )

enum
{
	MENU_SPECHELP = 7
};

// The game's window over the whole screen. None of it shows.
class TeamFortressViewport
{
public:
	int m_StandardMenu;

	TeamFortressViewport() : m_StandardMenu( 0 ), m_bScoreBoard( false ) {}

	bool AllowedToPrintText() { return true; }
	int KeyInput( int down, int keynum, const char *pszCurrentBinding ) { return 1; }

	void ShowCommandMenu( int ) {}
	void HideCommandMenu() {}
	void InputSignalHideCommandMenu() {}
	void ShowVGUIMenu( int ) {}
	void HideVGUIMenu() {}
	void UpdateCursorState() {}

	void ShowScoreBoard() { m_bScoreBoard = true; }
	void HideScoreBoard() { m_bScoreBoard = false; }
	bool IsScoreBoardVisible() { return m_bScoreBoard; }

	void UpdateSpectatorPanel() {}
	void ShowSpectatorGUIBar() {}
	void HideSpectatorGUI() {}
	void SpectatorGUIEnableInsetView( int ) {}
	void SpectatorGUIDuckKey() {}
	void SetSpectatorBanner( const char * ) {}
	bool IsSpectatorGUIVisible() { return false; }
	bool IsSpectatorBarVisible() { return false; }

	NOSTALGIA_MESSAGE( AllowSpec ) { return 1; }
	NOSTALGIA_MESSAGE( MOTD ) { return 1; }
	NOSTALGIA_MESSAGE( RandomPC ) { return 1; }
	NOSTALGIA_MESSAGE( ServerName ) { return 1; }
	NOSTALGIA_MESSAGE( Spectator );
	NOSTALGIA_MESSAGE( TeamNames ) { return 1; }
	NOSTALGIA_MESSAGE( VGUIMenu ) { return 1; }

private:
	bool m_bScoreBoard;
};

extern TeamFortressViewport *gViewPort;

void VGui_Startup();
void VGui_Shutdown();
inline void Scheme_Init() {}
void DoD_GetTeamColor( int iTeam, int &r, int &g, int &b );
void ScaleColors( int &r, int &g, int &b, int a );

class IVoiceStatusHelper
{
public:
	virtual ~IVoiceStatusHelper() {}
	virtual void GetPlayerTextColor( int entindex, int color[3] ) = 0;
	virtual void UpdateCursorState() = 0;
	virtual int GetAckIconHeight() = 0;
	virtual bool CanShowSpeakerLabels() = 0;
};

// Who is talking: a sign over their heads. There are no labels and nobody is muted.
class CVoiceStatus
{
public:
	int Init( IVoiceStatusHelper *pHelper, vgui::Panel **pParentPanel );
	int VidInit();
	void Frame( double ) {}
	void CreateEntities();
	void UpdateSpeakerStatus( int entindex, int bTalking );
	bool IsInSquelchMode() { return false; }
	bool IsPlayerBlocked( int ) { return false; }
};

CVoiceStatus *GetClientVoiceMgr();

#endif
