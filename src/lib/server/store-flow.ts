import type { StoreID } from '$lib/types/store-id.type';
import type { RedeemLog } from '$lib/types/log.type';
import { runStore } from './browser/browser';
import { insertHistoryHelper } from './history';
import { notifications } from './notifications/registry';
import { loginStore, setLoggingStore, setRedeemingStore } from './stores';

const pending = new Set<StoreID>();
const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

export async function login(id: StoreID) {
	if (pending.has(id)) return;
	pending.add(id);
	try {
		await setLoggingStore({ id, logging: true });
		let error;
		try {
			const result = await runStore(id, 'login');
			if (result.error) throw new Error(result.error);
			await loginStore(id);
		} catch (e) {
			error = message(e);
		}
		await insertHistoryHelper(
			id,
			id === 'steam' ? 'Steam Login' : 'Epic Games Login',
			error || 'Login successful',
			error ? 'failure' : 'success',
			{ type: 'login', error }
		);
	} finally {
		pending.delete(id);
		await setLoggingStore({ id, logging: false });
	}
}

export async function redeem(id: StoreID, manual: boolean) {
	if (pending.has(id)) return false;
	pending.add(id);
	try {
		await setRedeemingStore({ id, redeeming: true });
		const log: RedeemLog = { type: 'redeem', foundLinks: [], processedGames: [], error: undefined };
		try {
			Object.assign(log, await runStore(id, 'redeem'));
		} catch (e) {
			log.error = message(e);
		}
		const redeemed = log.processedGames.filter((g) => g.status === 'redeemed').map((g) => g.title);
		const failures = log.processedGames.filter((g) => g.status === 'failed').map((g) => g.title);
		const failed = !!log.error || failures.length > 0;
		const lines = [...redeemed];
		if (failures.length) lines.push('Failed: ' + failures.join(', '));
		if (log.error) lines.push(log.error);
		const body =
			lines.join('\n') || (log.foundLinks.length ? 'No new games redeemed' : 'No free games found');
		const header = failed ? 'Redeem Incomplete' : 'Redeem Complete';
		await insertHistoryHelper(id, header, body, failed ? 'failure' : 'success', log);
		if (!manual && lines.length)
			await notifications.notify({
				title: (id === 'steam' ? 'Steam ' : 'Epic ') + header,
				message: body,
				level: failed ? 'error' : 'info'
			});
		return !failed;
	} finally {
		pending.delete(id);
		await setRedeemingStore({ id, redeeming: false });
	}
}
