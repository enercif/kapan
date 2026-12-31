import type { storeInsertSchema } from '$lib/schemas/store.schema';
import type { storeTable } from '$lib/server/db/schema';
import type z from 'zod';

export type StoreInsert = z.infer<typeof storeInsertSchema>;
export type StoreSelect = typeof storeTable.$inferSelect;
