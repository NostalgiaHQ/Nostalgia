// Written by tools/td-maps/src/pawnRules.ts from packages/protocol/src/towerDefence/rules.ts. Change them there, then run
// npm run td-rules.
#if defined _td_rules_included
	#endinput
#endif
#define _td_rules_included

enum { TURRET_GUN, TURRET_CANNON, TURRET_FROST, TURRET_COIL, TURRET_RAIL, TURRET_FLAMER, TURRETS }
stock const TURRET_NAME[][] = { "Gun", "Cannon", "Frost", "Coil", "Rail gun", "Flamethrower" }
stock const TURRET_COST[] = { 300, 500, 400, 600, 650, 450 }
stock const Float:TURRET_DAMAGE[] = { 14.0, 75.0, 6.0, 62.0, 108.0, 9.0 }
stock const Float:TURRET_EVERY[] = { 0.25, 1.5, 0.75, 1.0, 3.0, 0.25 }
stock const Float:TURRET_RANGE[] = { 420.0, 520.0, 340.0, 420.0, 740.0, 380.0 }
stock const Float:TURRET_SPLASH[] = { 0.0, 120.0, 0.0, 0.0, 0.0, 0.0 }
stock const Float:TURRET_SLOW[] = { 0.0, 0.0, 0.35, 0.0, 0.0, 0.0 }
stock const Float:TURRET_SLOW_FOR[] = { 0.0, 0.0, 1.5, 0.0, 0.0, 0.0 }
stock const Float:TURRET_HEALTH[] = { 400.0, 500.0, 400.0, 400.0, 400.0, 500.0 }
stock const TURRET_JUMPS[] = { 0, 0, 0, 3, 0, 0 }
stock const Float:TURRET_JUMP[] = { 0.0, 0.0, 0.0, 170.0, 0.0, 0.0 }
stock const Float:TURRET_PIERCE[] = { 0.0, 0.0, 0.0, 0.0, 30.0, 0.0 }
stock const Float:TURRET_CONE[] = { 0.0, 0.0, 0.0, 0.0, 0.0, 35.0 }
stock const Float:TURRET_BURN[] = { 0.0, 0.0, 0.0, 0.0, 0.0, 20.0 }
stock const Float:TURRET_BURN_FOR[] = { 0.0, 0.0, 0.0, 0.0, 0.0, 4.0 }

#define UPGRADE_LEVELS 10
#define UPGRADE_DAMAGE 1.5
#define UPGRADE_HEALTH 1.5
#define UPGRADE_COST 1.42
#define UPGRADE_RANGE 12.0
#define UPGRADE_RAMPART 3
#define UPGRADE_REFUND 0.7

enum { CREATURE_CHICKEN, CREATURE_HEADCRAB, CREATURE_HOUNDEYE, CREATURE_ZOMBIE, CREATURE_BULLSQUID, CREATURE_GARG, CREATURE_TERRORIST, CREATURE_GRUNT, CREATURE_VORTIGAUNT, CREATURE_ASSASSIN, CREATURE_ALIEN_GRUNT, CREATURE_GMAN, CREATURE_SNARK, CREATURE_CHUMTOAD, CREATURE_STUKABAT, CREATURE_HOSTAGE, CREATURE_SCIENTIST, CREATURE_BARNEY, CREATURE_WORKER, CREATURE_COUNTER, CREATURE_VIP, CREATURE_FLOATER, CREATURE_FORKLIFT, CREATURE_GONARCH, CREATURE_SKELETON, CREATURE_HEAVY, CREATURE_GHOUL, CREATURE_CONTROLLER, CREATURE_BEAST, CREATURE_ROBOT, CREATURE_ICHTHYOSAUR, CREATURE_KINGPIN, CREATURE_LOADER, CREATURE_APACHE, CREATURES }
stock const CREATURE_NAME[][] = { "Chicken", "Headcrab", "Houndeye", "Zombie", "Bullsquid", "Gargantua", "Terrorist", "Grunt", "Vortigaunt", "Assassin", "Alien grunt", "G-Man", "Snark", "Chumtoad", "Stukabat", "Hostage", "Scientist", "Barney", "Worker", "Counter-terrorist", "VIP", "Floater", "Forklift", "Gonarch", "Skeleton", "Heavy gunner", "Ghoul", "Alien controller", "Beast", "Robot", "Ichthyosaur", "Kingpin", "Loader", "Apache" }
stock const Float:CREATURE_HEALTH[] = { 90.0, 120.0, 210.0, 420.0, 650.0, 2800.0, 190.0, 340.0, 460.0, 240.0, 950.0, 900.0, 60.0, 140.0, 140.0, 180.0, 160.0, 330.0, 260.0, 230.0, 420.0, 250.0, 700.0, 3000.0, 210.0, 800.0, 380.0, 280.0, 850.0, 620.0, 560.0, 1300.0, 3300.0, 1300.0 }
stock const Float:CREATURE_SPEED[] = { 130.0, 155.0, 170.0, 105.0, 120.0, 100.0, 195.0, 150.0, 120.0, 220.0, 120.0, 110.0, 205.0, 140.0, 135.0, 185.0, 190.0, 160.0, 140.0, 185.0, 175.0, 95.0, 165.0, 95.0, 190.0, 90.0, 130.0, 115.0, 130.0, 115.0, 150.0, 95.0, 90.0, 120.0 }
stock const CREATURE_SIZE[] = { 1, 1, 1, 1, 2, 2, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 1, 1, 1, 1, 2, 1, 1, 2, 2, 1 }
stock const Float:CREATURE_BOUNTY[] = { 40.0, 45.0, 60.0, 90.0, 130.0, 700.0, 60.0, 95.0, 110.0, 80.0, 190.0, 300.0, 25.0, 45.0, 60.0, 55.0, 55.0, 95.0, 70.0, 80.0, 200.0, 85.0, 170.0, 750.0, 65.0, 200.0, 95.0, 110.0, 180.0, 150.0, 180.0, 300.0, 850.0, 400.0 }
stock const CREATURE_LIVES[] = { 1, 1, 1, 2, 2, 10, 1, 2, 2, 1, 3, 3, 1, 1, 1, 1, 1, 2, 1, 1, 2, 1, 3, 10, 1, 3, 2, 2, 2, 2, 3, 3, 10, 3 }
stock const Float:CREATURE_BITE[] = { 20.0, 30.0, 40.0, 80.0, 100.0, 250.0, 40.0, 50.0, 60.0, 60.0, 140.0, 90.0, 25.0, 25.0, 20.0, 20.0, 20.0, 45.0, 50.0, 45.0, 40.0, 20.0, 160.0, 260.0, 50.0, 70.0, 90.0, 20.0, 130.0, 120.0, 20.0, 180.0, 300.0, 20.0 }
stock const Float:CREATURE_SHOT[] = { 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 7.0, 10.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 6.0, 0.0, 6.0, 0.0, 0.0, 0.0, 0.0, 0.0, 18.0, 0.0, 8.0, 0.0, 0.0, 0.0, 0.0, 0.0, 14.0 }
stock const Float:CREATURE_REACH[] = { 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 320.0, 400.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 300.0, 0.0, 320.0, 0.0, 0.0, 0.0, 0.0, 0.0, 420.0, 0.0, 380.0, 0.0, 0.0, 0.0, 0.0, 0.0, 420.0 }
stock const CREATURE_FLIES[] = { 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1 }

// How each looks (looks.ts).
stock const LOOK_WALK[] = { 0, 4, 3, 10, 0, 4, 4, 1, 6, 3, 3, 6, 3, 5, 10, 2, 3, 5, 7, 4, 4, 0, 1, 2, 12, 2, 13, 16, 1, 13, 1, 1, 1, 0 }
stock const Float:LOOK_STRIDE[] = { 3.0, 1.0, 0.8, 1.5, 2.0, 1.0, 0.78, 0.5, 0.7, 0.46, 0.42, 1.43, 1.8, 0.9, 1.0, 0.67, 0.6, 0.45, 0.63, 0.74, 0.7, 1.0, 1.6, 0.75, 0.72, 2.5, 1.7, 1.0, 2.5, 1.5, 1.0, 1.9, 1.2, 1.0 }
stock const Float:LOOK_TALL[] = { 24.0, 26.0, 40.0, 72.0, 56.0, 150.0, 72.0, 72.0, 72.0, 72.0, 84.0, 72.0, 16.0, 24.0, 50.0, 72.0, 72.0, 72.0, 72.0, 72.0, 72.0, 50.0, 114.0, 170.0, 72.0, 72.0, 72.0, 64.0, 64.0, 72.0, 60.0, 112.0, 170.0, 90.0 }
stock const Float:LOOK_WIDE[] = { 14.0, 14.0, 18.0, 16.0, 36.0, 44.0, 16.0, 16.0, 16.0, 16.0, 32.0, 16.0, 12.0, 13.0, 24.0, 16.0, 16.0, 16.0, 16.0, 16.0, 16.0, 18.0, 40.0, 48.0, 16.0, 16.0, 16.0, 20.0, 40.0, 16.0, 36.0, 36.0, 48.0, 48.0 }
stock const Float:LOOK_RAISED[] = { 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 36.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 36.0, 36.0, 0.0, 0.0, 0.0, 36.0, 0.0, 36.0, 0.0, 0.0, 36.0, 0.0, 0.0, 0.0, 90.0 }
stock const Float:LOOK_FACES[] = { 90.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0 }
stock const Float:LOOK_HOVER[] = { 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 130.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 110.0, 0.0, 0.0, 0.0, 0.0, 0.0, 120.0, 0.0, 0.0, 140.0, 0.0, 0.0, 210.0 }
stock const LOOK_HEADS[] = { 0, 0, 0, 0, 0, 0, 0, 4, 0, 0, 0, 0, 0, 0, 0, 0, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 }
stock const LOOK_SKINS[] = { 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 }
stock const LOOK_BODY[] = { 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 }
stock const LOOK_MODELS[] = { 1, 1, 1, 1, 1, 1, 4, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 4, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1 }
stock const LOOK_MODEL_FROM[] = { 0, 1, 2, 3, 4, 5, 6, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39 }
stock const LOOK_DIES[][] = { "common/bodysplat.wav", "headcrab/hc_die1.wav", "houndeye/he_die1.wav", "zombie/zo_pain2.wav", "bullchicken/bc_die1.wav", "garg/gar_die1.wav", "player/die1.wav", "hgrunt/gr_die1.wav", "aslave/slv_die1.wav", "common/bodysplat.wav", "agrunt/ag_die1.wav", "gman/gman_mumble1.wav", "squeek/sqk_blast1.wav", "common/bodysplat.wav", "boid/boid_alert1.wav", "hostage/hos2.wav", "scientist/scream1.wav", "barney/ba_die1.wav", "barney/ba_die2.wav", "player/die2.wav", "player/die3.wav", "common/bodysplat.wav", "debris/metal2.wav", "gonarch/gon_die1.wav", "debris/flesh2.wav", "hgrunt/gr_die2.wav", "zombie/zo_pain1.wav", "controller/con_die1.wav", "bullchicken/bc_die2.wav", "turret/tu_die.wav", "ichy/ichy_die1.wav", "x/x_die1.wav", "debris/metal3.wav", "weapons/mortarhit.wav" }
stock const LOOK_RIFLE[][] = { "", "", "", "", "", "", "models/p_ak47.mdl", "", "", "", "", "", "", "", "", "", "", "", "", "models/p_m4a1.mdl", "", "", "", "", "", "", "", "", "", "", "", "", "", "" }
stock const LOOK_TRAILS[] = { 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 }
stock const LOOK_MODEL[][] = { "models/chick.mdl", "models/headcrab.mdl", "models/houndeye.mdl", "models/zombie.mdl", "models/bullsquid.mdl", "models/garg.mdl", "models/player/leet/leet.mdl", "models/player/terror/terror.mdl", "models/player/arctic/arctic.mdl", "models/player/guerilla/guerilla.mdl", "models/hgrunt.mdl", "models/islave.mdl", "models/hassassin.mdl", "models/agrunt.mdl", "models/gman.mdl", "models/w_squeak.mdl", "models/chumtoad.mdl", "models/stukabat.mdl", "models/hostage.mdl", "models/scientist.mdl", "models/barney.mdl", "models/construction.mdl", "models/player/urban/urban.mdl", "models/player/gsg9/gsg9.mdl", "models/player/sas/sas.mdl", "models/player/gign/gign.mdl", "models/player/vip/vip.mdl", "models/floater.mdl", "models/forklift.mdl", "models/big_mom.mdl", "models/player/skeleton/skeleton.mdl", "models/hassault.mdl", "models/player/zombie/zombie.mdl", "models/controller.mdl", "models/friendly.mdl", "models/player/robo/robo.mdl", "models/icky.mdl", "models/kingpin.mdl", "models/loader.mdl", "models/apache.mdl" }
stock const LOOK_TRAIL[][] = { { 0, 0, 0 }, { 0, 0, 0 }, { 0, 0, 0 }, { 0, 0, 0 }, { 0, 0, 0 }, { 0, 0, 0 }, { 255, 50, 40 }, { 0, 0, 0 }, { 0, 0, 0 }, { 0, 0, 0 }, { 0, 0, 0 }, { 0, 0, 0 }, { 0, 0, 0 }, { 0, 0, 0 }, { 0, 0, 0 }, { 0, 0, 0 }, { 0, 0, 0 }, { 0, 0, 0 }, { 0, 0, 0 }, { 60, 130, 255 }, { 0, 0, 0 }, { 0, 0, 0 }, { 0, 0, 0 }, { 0, 0, 0 }, { 0, 0, 0 }, { 0, 0, 0 }, { 0, 0, 0 }, { 0, 0, 0 }, { 0, 0, 0 }, { 0, 0, 0 }, { 0, 0, 0 }, { 0, 0, 0 }, { 0, 0, 0 }, { 0, 0, 0 } }

#define POWER_FAINT 1
#define POWER_SHINE 2
#define POWER_LEAP 4
#define SHINE_HEALTH 1.6
#define SUPER_BOUNTY 1.5
#define BOSS_LIVES 10

// The waves that come again and again, and at the end the match's last: how many creatures, how many step out at once,
// and each one in the order they come: its kind, and whether it is super.
#define ROUND_WAVES 30
#define WAVE_MOST 16
stock const WAVE_COUNT[] = { 8, 8, 8, 7, 9, 12, 6, 8, 8, 3, 8, 9, 6, 5, 8, 7, 7, 9, 6, 7, 9, 6, 7, 7, 5, 10, 6, 6, 7, 4, 16 }
stock const WAVE_TOGETHER[] = { 1, 2, 4, 1, 3, 4, 2, 3, 2, 1, 2, 3, 3, 1, 4, 1, 3, 3, 2, 1, 3, 2, 2, 1, 1, 4, 2, 2, 3, 1, 2 }
stock const WAVE_KIND[][] = {
	{ CREATURE_CHICKEN, CREATURE_CHICKEN, CREATURE_CHICKEN, CREATURE_CHICKEN, CREATURE_CHICKEN, CREATURE_CHICKEN, CREATURE_CHICKEN, CREATURE_CHICKEN },
	{ CREATURE_HEADCRAB, CREATURE_CHICKEN, CREATURE_HEADCRAB, CREATURE_HEADCRAB, CREATURE_CHICKEN, CREATURE_HEADCRAB, CREATURE_CHICKEN, CREATURE_HEADCRAB },
	{ CREATURE_CHICKEN, CREATURE_CHICKEN, CREATURE_CHICKEN, CREATURE_CHICKEN, CREATURE_CHICKEN, CREATURE_CHICKEN, CREATURE_CHICKEN, CREATURE_CHICKEN },
	{ CREATURE_HOUNDEYE, CREATURE_HOUNDEYE, CREATURE_HOUNDEYE, CREATURE_HOUNDEYE, CREATURE_HOUNDEYE, CREATURE_HOUNDEYE, CREATURE_HOUNDEYE },
	{ CREATURE_HEADCRAB, CREATURE_ZOMBIE, CREATURE_HEADCRAB, CREATURE_ZOMBIE, CREATURE_HEADCRAB, CREATURE_ZOMBIE, CREATURE_HEADCRAB, CREATURE_ZOMBIE, CREATURE_HEADCRAB },
	{ CREATURE_SNARK, CREATURE_SNARK, CREATURE_SNARK, CREATURE_SNARK, CREATURE_SNARK, CREATURE_SNARK, CREATURE_SNARK, CREATURE_SNARK, CREATURE_SNARK, CREATURE_SNARK, CREATURE_SNARK, CREATURE_SNARK },
	{ CREATURE_BULLSQUID, CREATURE_HOUNDEYE, CREATURE_BULLSQUID, CREATURE_HOUNDEYE, CREATURE_BULLSQUID, CREATURE_HOUNDEYE },
	{ CREATURE_CHUMTOAD, CREATURE_CHUMTOAD, CREATURE_CHUMTOAD, CREATURE_CHUMTOAD, CREATURE_CHUMTOAD, CREATURE_CHUMTOAD, CREATURE_CHUMTOAD, CREATURE_CHUMTOAD },
	{ CREATURE_STUKABAT, CREATURE_STUKABAT, CREATURE_ZOMBIE, CREATURE_STUKABAT, CREATURE_STUKABAT, CREATURE_STUKABAT, CREATURE_ZOMBIE, CREATURE_STUKABAT },
	{ CREATURE_ZOMBIE, CREATURE_GARG, CREATURE_ZOMBIE },
	{ CREATURE_HOSTAGE, CREATURE_HOSTAGE, CREATURE_HOSTAGE, CREATURE_HOSTAGE, CREATURE_HOSTAGE, CREATURE_HOSTAGE, CREATURE_HOSTAGE, CREATURE_HOSTAGE },
	{ CREATURE_SCIENTIST, CREATURE_BARNEY, CREATURE_SCIENTIST, CREATURE_SCIENTIST, CREATURE_BARNEY, CREATURE_SCIENTIST, CREATURE_SCIENTIST, CREATURE_BARNEY, CREATURE_SCIENTIST },
	{ CREATURE_TERRORIST, CREATURE_TERRORIST, CREATURE_TERRORIST, CREATURE_TERRORIST, CREATURE_TERRORIST, CREATURE_TERRORIST },
	{ CREATURE_VORTIGAUNT, CREATURE_VORTIGAUNT, CREATURE_GMAN, CREATURE_VORTIGAUNT, CREATURE_VORTIGAUNT },
	{ CREATURE_GRUNT, CREATURE_WORKER, CREATURE_GRUNT, CREATURE_WORKER, CREATURE_GRUNT, CREATURE_WORKER, CREATURE_GRUNT, CREATURE_WORKER },
	{ CREATURE_ASSASSIN, CREATURE_ASSASSIN, CREATURE_ASSASSIN, CREATURE_ASSASSIN, CREATURE_ASSASSIN, CREATURE_ASSASSIN, CREATURE_ASSASSIN },
	{ CREATURE_COUNTER, CREATURE_COUNTER, CREATURE_COUNTER, CREATURE_VIP, CREATURE_COUNTER, CREATURE_COUNTER, CREATURE_COUNTER },
	{ CREATURE_FLOATER, CREATURE_HOUNDEYE, CREATURE_FLOATER, CREATURE_HOUNDEYE, CREATURE_FLOATER, CREATURE_HOUNDEYE, CREATURE_FLOATER, CREATURE_HOUNDEYE, CREATURE_FLOATER },
	{ CREATURE_WORKER, CREATURE_FORKLIFT, CREATURE_WORKER, CREATURE_WORKER, CREATURE_FORKLIFT, CREATURE_WORKER },
	{ CREATURE_HEADCRAB, CREATURE_HEADCRAB, CREATURE_HEADCRAB, CREATURE_GONARCH, CREATURE_HEADCRAB, CREATURE_HEADCRAB, CREATURE_HEADCRAB },
	{ CREATURE_SKELETON, CREATURE_SKELETON, CREATURE_SKELETON, CREATURE_SKELETON, CREATURE_SKELETON, CREATURE_SKELETON, CREATURE_SKELETON, CREATURE_SKELETON, CREATURE_SKELETON },
	{ CREATURE_GRUNT, CREATURE_HEAVY, CREATURE_GRUNT, CREATURE_GRUNT, CREATURE_HEAVY, CREATURE_GRUNT },
	{ CREATURE_GHOUL, CREATURE_GHOUL, CREATURE_GHOUL, CREATURE_GHOUL, CREATURE_GHOUL, CREATURE_GHOUL, CREATURE_GHOUL },
	{ CREATURE_CONTROLLER, CREATURE_VORTIGAUNT, CREATURE_CONTROLLER, CREATURE_CONTROLLER, CREATURE_CONTROLLER, CREATURE_VORTIGAUNT, CREATURE_CONTROLLER },
	{ CREATURE_BEAST, CREATURE_BULLSQUID, CREATURE_BEAST, CREATURE_BULLSQUID, CREATURE_BEAST },
	{ CREATURE_TERRORIST, CREATURE_COUNTER, CREATURE_TERRORIST, CREATURE_COUNTER, CREATURE_TERRORIST, CREATURE_COUNTER, CREATURE_TERRORIST, CREATURE_COUNTER, CREATURE_TERRORIST, CREATURE_COUNTER },
	{ CREATURE_GRUNT, CREATURE_ALIEN_GRUNT, CREATURE_GRUNT, CREATURE_GRUNT, CREATURE_ALIEN_GRUNT, CREATURE_GRUNT },
	{ CREATURE_ROBOT, CREATURE_ICHTHYOSAUR, CREATURE_ROBOT, CREATURE_ROBOT, CREATURE_ICHTHYOSAUR, CREATURE_ROBOT },
	{ CREATURE_SKELETON, CREATURE_SKELETON, CREATURE_SKELETON, CREATURE_KINGPIN, CREATURE_SKELETON, CREATURE_SKELETON, CREATURE_SKELETON },
	{ CREATURE_HEAVY, CREATURE_LOADER, CREATURE_APACHE, CREATURE_HEAVY },
	{ CREATURE_GARG, CREATURE_GARG, CREATURE_GONARCH, CREATURE_LOADER, CREATURE_APACHE, CREATURE_ALIEN_GRUNT, CREATURE_ALIEN_GRUNT, CREATURE_HEAVY, CREATURE_HEAVY, CREATURE_GRUNT, CREATURE_GRUNT, CREATURE_GRUNT, CREATURE_COUNTER, CREATURE_COUNTER, CREATURE_COUNTER, CREATURE_GMAN },
}
stock const WAVE_SUPER[][] = {
	{ 0, 0, 0, 0, 0, 0, 0, 0 },
	{ 0, 0, 0, 0, 0, 0, 0, 0 },
	{ 1, 1, 1, 1, 1, 1, 1, 1 },
	{ 0, 0, 0, 0, 0, 0, 0 },
	{ 0, 0, 0, 0, 0, 0, 0, 0, 0 },
	{ 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 },
	{ 0, 0, 0, 0, 0, 0 },
	{ 1, 1, 1, 1, 1, 1, 1, 1 },
	{ 0, 0, 0, 0, 0, 0, 0, 0 },
	{ 0, 0, 0 },
	{ 0, 0, 0, 0, 0, 0, 0, 0 },
	{ 0, 0, 0, 0, 0, 0, 0, 0, 0 },
	{ 1, 1, 1, 1, 1, 1 },
	{ 0, 0, 0, 0, 0 },
	{ 0, 0, 0, 0, 0, 0, 0, 0 },
	{ 1, 1, 1, 1, 1, 1, 1 },
	{ 0, 0, 0, 0, 0, 0, 0 },
	{ 0, 0, 0, 0, 0, 0, 0, 0, 0 },
	{ 0, 0, 0, 0, 0, 0 },
	{ 0, 0, 0, 0, 0, 0, 0 },
	{ 0, 0, 0, 0, 0, 0, 0, 0, 0 },
	{ 0, 0, 0, 0, 0, 0 },
	{ 1, 1, 1, 1, 1, 1, 1 },
	{ 0, 0, 0, 0, 0, 0, 0 },
	{ 0, 0, 0, 0, 0 },
	{ 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 },
	{ 0, 0, 0, 0, 0, 0 },
	{ 0, 0, 0, 0, 0, 0 },
	{ 1, 1, 1, 0, 1, 1, 1 },
	{ 0, 0, 0, 0 },
	{ 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 },
}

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
#define MATCH_MAX_TURRETS 96

// What some maps play by instead (RULE_SETS): the first are everyone else's.
stock const RULES_TURRETS[] = { 6, 6 }
stock const RULES_MONEY[] = { 1000, 2000 }
stock const Float:RULES_HEALTH[] = { 1.0, 0.76 }
stock const Float:RULES_BOUNTY[] = { 1.0, 1.0 }
stock const RULES_PLAYERS[] = { 16, 8 }
stock const RULES_MAP[][] = { "td_xen" }
stock const RULES_OF_MAP[] = { 1 }

#define LEVEL_MOST 40
#define LEVEL_NEED 90
#define LEVEL_DAMAGE 0.12
#define LEVEL_SPEED 0.008
#define LEVEL_HEALTH 5

#define GROUND_STEP 16.0

// The largest plan (plan.ts).
#define PLAN_COLS 89
#define PLAN_ROWS 64
#define PLAN_SQUARES 2048

// From how many lives down the crystal looks a step worse, and how bright its light is then (crystal.ts).
stock const CRYSTAL_STAGES[] = { 16, 11, 5, 0 }
#define CRYSTAL_STYLE 40
stock const CRYSTAL_LIGHT[][] = { "m", "j", "g", "d", "b" }

#define PUDDLE_USUAL 4
#define PUDDLE_MOST 8
#define PUDDLE_APART 5
#define PUDDLE_CLEAR 2
stock const PUDDLE_COLS[] = { 2, 2, 1 }
stock const PUDDLE_ROWS[] = { 2, 1, 2 }

// Supply crates, and how often each thing is in one, of 100 (crates.ts).
#define CRATE_EVERY 15
#define CRATE_LASTS 2
#define CRATE_SINKS 110.0
#define CRATE_FROM 900.0
#define CRATE_NEAR 56.0
enum { PRIZE_RIFLE, PRIZE_GRENADES, PRIZE_MACHINE_GUN }
stock const PRIZE_SHARE[] = { 50, 30, 20 }
