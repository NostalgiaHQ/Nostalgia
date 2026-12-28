// Stands in for jk_botti's bot_query_hook*.cpp in Nostalgia Server's build. Upstream rewrites the machine code of the
// system's sendto(), 32-bit x86 only, to make up how long its bots have played. Our bots don't pretend: they stay bots
// in the server's answers, and bot_conntimes stays off.
#include "bot_query_hook.h"

bool hook_sendto_function(void)
{
   return false;
}

bool unhook_sendto_function(void)
{
   return true;
}
