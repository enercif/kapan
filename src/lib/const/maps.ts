import type { StoreID } from '$lib/types/store-id.type';

export const STORE_NAMES: Record<StoreID, string> = {
	steam: 'Steam',
	epic: 'Epic Games'
};

export const STORE_LOGOS: Record<StoreID, string> = {
	steam: 'steam_logo.png',
	epic: 'epic_logo.png'
};
