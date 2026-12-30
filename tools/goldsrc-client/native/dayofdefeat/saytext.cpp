// In place of cl_dll/saytext.cpp, which draws the chat: hands each line to the page instead, in the game's own words. What
// players say, the server's and plugins' lines, captured flags, voice commands and hand signals all come this way; the
// last two the client puts together itself, so no message has them.
#include "hud.h"
#include "cl_util.h"
#include "parsemsg.h"
#include "vgui/dod_localize.h"

#include <ctype.h>
#include <stdio.h>
#include <string.h>

#define PAGE_EXPORT extern "C" __attribute__((visibility("default"), used))

DECLARE_MESSAGE( m_SayText, SayText )

namespace
{
const int LINES = 32, LINE_LENGTH = 512;

// Each as "<player> <words>": the player is 0 where nobody said it.
char g_szLines[LINES][LINE_LENGTH];
unsigned int g_iWritten, g_iRead;

// The words with every "#token" of them in the player's language.
void Localise( const char *pszText, char *pszOut, int iSize )
{
	const char *pszWhole = DoD_FindLocalized( pszText );
	if( pszWhole )
	{
		strlcpy( pszOut, pszWhole, iSize );
		return;
	}
	int iOut = 0;
	while( *pszText && iOut < iSize - 1 )
	{
		if( *pszText != '#' )
		{
			pszOut[iOut++] = *pszText++;
			continue;
		}
		char szToken[128];
		int iLength = 0;
		while( pszText[iLength] && !isspace( (unsigned char)pszText[iLength] ) )
			iLength++;
		strlcpy( szToken, pszText, iLength + 1 < (int)sizeof( szToken ) ? iLength + 1 : sizeof( szToken ) );
		const char *pszWord = DoD_FindLocalized( szToken );
		pszOut[iOut] = '\0';
		iOut = strlcat( pszOut, pszWord ? pszWord : szToken, iSize );
		if( iOut > iSize - 1 )
			iOut = iSize - 1;
		pszText += iLength;
	}
	pszOut[iOut] = '\0';
}
}

// The next line the page hasn't had; NULL without one. Good until the page asks again.
PAGE_EXPORT const char *Nostalgia_NextLine( void )
{
	if( g_iRead == g_iWritten )
		return NULL;
	if( g_iWritten - g_iRead > (unsigned int)LINES )
		g_iRead = g_iWritten - LINES;
	return g_szLines[g_iRead++ % LINES];
}

int CHudSayText::Init( void )
{
	gHUD.AddHudElem( this );
	HOOK_MESSAGE( SayText );
	m_HUD_saytext = gEngfuncs.pfnRegisterVariable( "hud_saytext_internal", "1", 0 );
	m_HUD_saytext_time = gEngfuncs.pfnRegisterVariable( "hud_saytext_time", "5", 0 );
	return 1;
}

void CHudSayText::InitHUDData( void ) {}

int CHudSayText::VidInit( void )
{
	return 1;
}

int CHudSayText::Draw( float )
{
	return 1;
}

int CHudSayText::GetTextPrintY( void )
{
	return ScreenHeight;
}

void CHudSayText::EnsureTextFitsInOneLineAndWrapIfHaveTo( int ) {}

int CHudSayText::MsgFunc_SayText( const char *, int iSize, void *pbuf )
{
	BEGIN_READ( pbuf, iSize );
	const int iPlayer = READ_BYTE();
	SayTextPrint( READ_STRING(), iSize - 1, iPlayer, NULL, NULL, NULL, NULL );
	return 1;
}

void CHudSayText::SayTextPrint( const char *pszText, int, int iPlayer, char *psz1, char *psz2, char *psz3, char *psz4 )
{
	char szText[LINE_LENGTH], szFormat[LINE_LENGTH];
	strlcpy( szText, pszText, sizeof( szText ) );
	for( int i = strlen( szText ) - 1; i >= 0 && ( szText[i] == '\n' || szText[i] == '\r' ); i-- )
		szText[i] = '\0';
	Localise( szText, szFormat, sizeof( szFormat ) );

	const char *rgpArgs[4] = { psz1, psz2, psz3, psz4 };
	for( const char *&pszArg : rgpArgs )
	{
		const char *pszWord = pszArg ? DoD_FindLocalized( pszArg ) : NULL;
		pszArg = pszWord ? pszWord : pszArg ? pszArg : "";
	}
	char *pszLine = g_szLines[g_iWritten++ % LINES];
	const int iAt = snprintf( pszLine, LINE_LENGTH, "%d ", iPlayer > 0 ? iPlayer : 0 );
	DoD_ConstructLocalized( pszLine + iAt, LINE_LENGTH - iAt, szFormat, rgpArgs[0], rgpArgs[1], rgpArgs[2], rgpArgs[3] );
}
