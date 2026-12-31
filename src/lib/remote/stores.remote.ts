import { command } from '$app/server';
import { login, redeem } from '$lib/server/store-flow';
import { storeId, storeInsertSchema } from '$lib/schemas/store.schema';
import * as stores from '$lib/server/stores';
import z from 'zod';

export const insertStore = command(storeInsertSchema, stores.insertStore);

export const loginStore = command(storeId, login);
export const redeemStore = command(storeId, (id) => redeem(id, true));

export const updateCronStore = command(
	z.object({ id: storeId, cron: z.string() }),
	stores.updateCronStore
);

export const toggleStore = command(
	z.object({ id: storeId, active: z.boolean() }),
	stores.toggleStore
);

export const deleteStore = command(storeId, stores.deleteStore);
