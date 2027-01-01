// Written by tools/td-maps/src/pawnRules.ts from packages/protocol/src/towerDefence/rules.ts. Change them there, then run
// npm run td-rules.
#if defined _td_rules_included
	#endinput
#endif
#define _td_rules_included

enum { TURRET_GUN, TURRET_CANNON, TURRET_FROST, TURRETS }
stock const TURRET_NAME[][] = { "Gun", "Cannon", "Frost" }
stock const TURRET_COST[] = { 300, 500, 400 }
stock const Float:TURRET_DAMAGE[] = { 11.0, 75.0, 6.0 }
stock const Float:TURRET_EVERY[] = { 0.25, 1.5, 0.75 }
stock const Float:TURRET_RANGE[] = { 420.0, 520.0, 340.0 }
stock const Float:TURRET_SPLASH[] = { 0.0, 120.0, 0.0 }
stock const Float:TURRET_SLOW[] = { 0.0, 0.0, 0.35 }
stock const Float:TURRET_SLOW_FOR[] = { 0.0, 0.0, 1.5 }
stock const Float:TURRET_HEALTH[] = { 400.0, 500.0, 400.0 }

#define UPGRADE_LEVELS 10
#define UPGRADE_DAMAGE 1.5
#define UPGRADE_HEALTH 1.5
#define UPGRADE_COST 1.42
#define UPGRADE_RANGE 12.0
#define UPGRADE_RAMPART 3
#define UPGRADE_REFUND 0.7

enum { CREATURE_CHICKEN, CREATURE_HEADCRAB, CREATURE_HOUNDEYE, CREATURE_ZOMBIE, CREATURE_BULLSQUID, CREATURE_GARG, CREATURES }
stock const CREATURE_NAME[][] = { "Chicken", "Headcrab", "Houndeye", "Zombie", "Bullsquid", "Gargantua" }
stock const Float:CREATURE_HEALTH[] = { 90.0, 120.0, 210.0, 420.0, 650.0, 2800.0 }
stock const Float:CREATURE_SPEED[] = { 130.0, 155.0, 170.0, 105.0, 120.0, 100.0 }
stock const CREATURE_SIZE[] = { 1, 1, 1, 1, 2, 2 }
stock const Float:CREATURE_BOUNTY[] = { 40.0, 45.0, 60.0, 90.0, 130.0, 700.0 }
stock const CREATURE_LIVES[] = { 1, 1, 1, 2, 2, 10 }
stock const Float:CREATURE_BITE[] = { 20.0, 30.0, 40.0, 80.0, 100.0, 250.0 }

#define POWER_FAINT 1
#define POWER_SHINE 2
#define POWER_LEAP 4
#define SHINE_HEALTH 1.6
#define SUPER_BOUNTY 1.5

// Ten waves that come again and again: which creature, how many, and whether they are super.
stock const WAVE_KIND[] = { CREATURE_CHICKEN, CREATURE_HEADCRAB, CREATURE_CHICKEN, CREATURE_HOUNDEYE, CREATURE_ZOMBIE, CREATURE_HEADCRAB, CREATURE_BULLSQUID, CREATURE_HOUNDEYE, CREATURE_ZOMBIE, CREATURE_GARG }
stock const WAVE_COUNT[] = { 8, 8, 8, 7, 6, 7, 4, 6, 6, 1 }
stock const WAVE_SUPER[] = { 0, 0, 1, 0, 0, 1, 0, 1, 1, 0 }

#define MATCH_WAVES 100
#define MATCH_LIVES 20
#define MATCH_MONEY 1000
#define MATCH_FIRST_BUILD 60
#define MATCH_BUILD 20
#define MATCH_GAP 1.1
#define MATCH_STEP 0.05
#define MATCH_POWER 2.05
#define MATCH_QUICKER 0.006
#define MATCH_QUICKEST 1.5
#define MATCH_PER_PLAYER 0.8
#define MATCH_CLEAR 150
#define MATCH_CLEAR_GROWTH 10
#define MATCH_MAX_TURRETS 48

#define LEVEL_MOST 40
#define LEVEL_NEED 90
#define LEVEL_DAMAGE 0.12
#define LEVEL_SPEED 0.008
#define LEVEL_HEALTH 5
