const listeners = new Set<() => void>();
let revision = 0;

export function notifyLive() {
	revision++;
	for (const resolve of listeners) resolve();
	listeners.clear();
}

export function live<T>(read: () => Promise<T>) {
	return async function* () {
		while (true) {
			const beforeRead = revision;
			yield await read();
			// Updates can arrive during the read or while the client consumes the snapshot.
			if (revision !== beforeRead) continue;
			const { promise, resolve } = Promise.withResolvers<void>();
			listeners.add(resolve);
			await promise;
		}
	};
}
