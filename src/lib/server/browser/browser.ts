import { resolve } from 'node:path';
import type { StoreID } from '$lib/types/store-id.type';
import { PROFILES_DIR } from '$lib/const/profile';
import { acquire } from './lock';
import { startDisplay, stopDisplay } from './display';
import { runFirefox } from './firefox';

export async function runStore(store: StoreID, mode: 'login' | 'redeem') {
	const release = await acquire();
	try {
		await startDisplay();
		return await runFirefox(store, mode, resolve(PROFILES_DIR, 'firefox-' + store));
	} finally {
		try {
			await stopDisplay();
		} finally {
			release();
		}
	}
}
