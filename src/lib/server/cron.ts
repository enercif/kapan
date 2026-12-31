import { redeem } from './store-flow';
import type { StoreID } from '$lib/types/store-id.type';
import { CronJob } from 'cron';

const CRON_MAP: Map<StoreID, CronJob> = new Map();

export function stopCron(storeId: StoreID) {
	CRON_MAP.get(storeId)?.stop();
	CRON_MAP.delete(storeId);
}

export function upsertCron(storeId: StoreID, cron: string) {
	const job = new CronJob(cron, async () => {
		await redeem(storeId, false);
	});
	stopCron(storeId);
	CRON_MAP.set(storeId, job);
	job.start();
}
