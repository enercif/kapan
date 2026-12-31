import { AVAILABLE_STORES } from '$lib/const/store-ids';
import { z } from 'zod';

export const storeId = z.enum(AVAILABLE_STORES);
export const storeInsertSchema = z.object({ id: storeId });
