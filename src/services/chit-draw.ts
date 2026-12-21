/**
 * Pick a random receiver for `giverId`, or null if there is none.
 * Never self, never an already-taken receiver, and never leaves the last picker with only their own chit.
 */
export function chooseReceiver(
	giverId: number,
	memberIds: number[],
	chits: { giverId: number; receiverId: number }[],
	random: () => number = Math.random,
): number | null {
	const pickedGivers = new Set(chits.map((c) => c.giverId));
	const takenReceivers = new Set(chits.map((c) => c.receiverId));
	const pickers = memberIds.filter((id) => !pickedGivers.has(id));
	const open = memberIds.filter((id) => !takenReceivers.has(id));

	let options = open.filter((id) => id !== giverId);
	// With two pickers left, if the other one is still unpicked, taking them is the only safe move.
	const other = pickers.find((id) => id !== giverId);
	if (pickers.length === 2 && other !== undefined && open.includes(other)) options = [other];

	if (options.length === 0) return null;
	return options[Math.floor(random() * options.length)]!;
}

/**
 * True if the draw has started and the one person left to pick has only their own chit open.
 * Any other state can always finish, so checking this before a team change keeps everyone in.
 */
export function strandsSomeone(memberIds: number[], chits: { giverId: number; receiverId: number }[]): boolean {
	const pickedGivers = new Set(chits.map((c) => c.giverId));
	const takenReceivers = new Set(chits.map((c) => c.receiverId));
	const pickers = memberIds.filter((id) => !pickedGivers.has(id));
	const open = memberIds.filter((id) => !takenReceivers.has(id));
	return chits.length > 0 && pickers.length === 1 && open.length === 1 && pickers[0] === open[0];
}

const teamLocks =new Map<number, Promise<unknown>>();

/**
 * Run `fn` only after every earlier call for the same team has finished, so draw reads and writes never interleave.
 * shortcut: in-process only; if the API ever runs as several instances, move to a DB lock (needs a non-HTTP driver).
 */
export function withTeamLock<T>(teamId: number, fn: () => Promise<T>): Promise<T> {
	const run = (teamLocks.get(teamId) ?? Promise.resolve()).catch(() => {}).then(fn);
	teamLocks.set(teamId, run);
	return run;
}
