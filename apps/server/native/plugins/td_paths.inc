// The way creatures take, the same as packages/protocol/src/towerDefence/paths.ts, which explains it: every square knows
// how far it is from the exit, and a turret in the way counts as a very long detour.
#if defined _td_paths_included
	#endinput
#endif
#define _td_paths_included

#define MAX_SQUARES PLAN_SQUARES
#define PATH_STEP 10
#define PATH_DIAGONAL 14
#define PATH_BREAK 20000
#define PATH_LEAP 5
#define NO_WAY 1000000000

enum { STANDS_NOTHING, STANDS_LOW, STANDS_HIGH }
// A walker: how many squares it takes, and whether it leaps. The last is for all who fly: one square, over everything.
#define WALKERS 5
#define WALKER_SMALL 0
#define WALKER_FLIES 4
#define walker_size(%1) ((%1) == WALKER_FLIES ? 1 : (%1) / 2 + 1)
#define walker_of(%1,%2) (((%1) - 1) * 2 + ((%2) ? 1 : 0))

stock const AROUND_X[] = { 1, 0, -1, 0, 1, -1, -1, 1 }
stock const AROUND_Y[] = { 0, 1, 0, -1, 1, 1, -1, -1 }

stock g_Cols, g_Rows
// The plan's characters, and what stands on each square.
stock g_Marks[MAX_SQUARES]
stock g_Standing[MAX_SQUARES]
// Turrets stand only in the places made for them, beside the way.
stock bool:g_Places
stock g_Field[WALKERS][MAX_SQUARES]
stock g_Tolls[WALKERS][MAX_SQUARES]
stock bool:g_FieldReady[WALKERS]

stock bool:is_floor(at)
{
	new mark = g_Marks[at]
	return mark != '#' && mark != 'w' && mark != '+' && mark != '_' && mark != 0
}

stock bool:is_buildable(at)
{
	return g_Places ? g_Marks[at] == '+' : g_Marks[at] == '.' || g_Marks[at] == 'P'
}

stock paths_changed()
{
	for (new walker = 0; walker < WALKERS; walker++) g_FieldReady[walker] = false
}

stock path_toll(walker, col, row)
{
	new size = walker_size(walker), most = 0
	for (new r = row; r < row + size; r++)
		for (new c = col; c < col + size; c++) {
			if (r < 0 || c < 0 || r >= g_Rows || c >= g_Cols || !is_floor(r * g_Cols + c)) return NO_WAY
			new on = g_Standing[r * g_Cols + c]
			if (on != STANDS_NOTHING && walker != WALKER_FLIES) most = max(most, (walker & 1) && on == STANDS_LOW ? PATH_LEAP : PATH_BREAK)
		}
	return most
}

// Makes a walker's distances, unless nothing changed since the last time.
stock path_ready(walker)
{
	if (g_FieldReady[walker]) return
	g_FieldReady[walker] = true
	static queue[MAX_SQUARES], bool:waiting[MAX_SQUARES]
	new squares = g_Cols * g_Rows, size = walker_size(walker), head, count
	for (new at = 0; at < squares; at++) {
		g_Field[walker][at] = NO_WAY
		g_Tolls[walker][at] = path_toll(walker, at % g_Cols, at / g_Cols)
		waiting[at] = false
	}
	for (new home = 0; home < squares; home++) {
		if (g_Marks[home] != 'E') continue
		for (new dy = 1 - size; dy <= 0; dy++)
			for (new dx = 1 - size; dx <= 0; dx++) {
				new at = home + dx + dy * g_Cols
				if (at < 0 || g_Tolls[walker][at] == NO_WAY || !g_Field[walker][at]) continue
				g_Field[walker][at] = 0
				waiting[at] = true
				queue[(head + count++) % MAX_SQUARES] = at
			}
	}
	while (count) {
		new at = queue[head]
		head = (head + 1) % MAX_SQUARES
		count--
		waiting[at] = false
		new far = g_Field[walker][at] + g_Tolls[walker][at]
		for (new i = 0; i < 8; i++) {
			new from = at + AROUND_X[i] + AROUND_Y[i] * g_Cols
			if (from < 0 || from >= squares || g_Tolls[walker][from] == NO_WAY) continue
			if (i >= 4 && !path_corner(walker, at, i, from)) continue
			new total = far + (i >= 4 ? PATH_DIAGONAL : PATH_STEP)
			if (total >= g_Field[walker][from]) continue
			g_Field[walker][from] = total
			if (waiting[from]) continue
			waiting[from] = true
			queue[(head + count++) % MAX_SQUARES] = from
		}
	}
}

// Whether the corner between two squares may be cut: both, and both beside them, are clear.
stock bool:path_corner(walker, at, i, to)
{
	return !g_Tolls[walker][at + AROUND_X[i]] && !g_Tolls[walker][at + AROUND_Y[i] * g_Cols]
		&& !g_Tolls[walker][to] && !g_Tolls[walker][at]
}

// The square a walker steps to next: its own at the exit, or where there is no way.
stock path_next(walker, at)
{
	path_ready(walker)
	if (!g_Field[walker][at] || g_Field[walker][at] == NO_WAY) return at
	new best = at, least = NO_WAY, squares = g_Cols * g_Rows
	for (new i = 0; i < 8; i++) {
		new to = at + AROUND_X[i] + AROUND_Y[i] * g_Cols
		if (to < 0 || to >= squares || g_Field[walker][to] == NO_WAY) continue
		if (i >= 4 && !path_corner(walker, at, i, to)) continue
		new total = g_Field[walker][to] + g_Tolls[walker][to] + (i >= 4 ? PATH_DIAGONAL : PATH_STEP)
		if (total >= least) continue
		least = total
		best = to
	}
	return best
}
