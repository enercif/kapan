<script lang="ts">
	import HistoryTable from '$lib/components/history-table.svelte';
	import NotificationsTable from '$lib/components/notifications-table.svelte';
	import StorefrontCard from '$lib/components/storefront-card.svelte';
	import { Button } from '$lib/components/ui/button';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu/index.js';
	import * as Empty from '$lib/components/ui/empty/index.js';
	import * as Tabs from '$lib/components/ui/tabs/index.js';
	import { STORE_NAMES } from '$lib/const/maps';
	import { AVAILABLE_STORES } from '$lib/const/store-ids';
	import { selectDashboard } from '$lib/remote/dashboard.remote';
	import { insertStore } from '$lib/remote/stores.remote';
	import { StoreIcon } from '@lucide/svelte';

	const { stores } = $derived(await selectDashboard());

	const availableToAdd = $derived(
		AVAILABLE_STORES.filter((s) => !stores.some((store) => store.id === s))
	);
</script>

<svelte:head>
	<title>Kapan - Dashboard</title>
</svelte:head>

<div
	class="grid h-full grid-cols-1 grid-rows-[fit-content(60%)_minmax(0,1fr)] gap-8 sm:grid-rows-2"
>
	<section class="flex min-h-0 flex-col gap-3 overflow-y-auto">
		<div class="flex flex-wrap items-center justify-between gap-2">
			<h1 class="text-xl font-semibold sm:text-4xl">Dashboard</h1>
			{#if stores.length > 0}
				{@render storeDropdown()}
			{/if}
		</div>
		{#if stores.length > 0}
			<div class="flex min-h-0 flex-1 snap-x items-start gap-4 overflow-auto p-1 lg:gap-8">
				{#each stores as store (store.id)}
					<StorefrontCard {store} />
				{/each}
			</div>
		{:else}
			<Empty.Root class="p-2">
				<Empty.Header>
					<Empty.Media variant="icon">
						<StoreIcon />
					</Empty.Media>
					<Empty.Title>No Stores Yet</Empty.Title>
					<Empty.Description>
						You haven't created linked stores yet. Get started by linking your first store.
					</Empty.Description>
				</Empty.Header>
				<Empty.Content>
					{@render storeDropdown()}
				</Empty.Content>
			</Empty.Root>
		{/if}
	</section>
	<Tabs.Root value="history" class="min-h-0 min-w-0">
		<Tabs.List class="max-sm:h-11 max-sm:w-full">
			<Tabs.Trigger value="history">History</Tabs.Trigger>
			<Tabs.Trigger value="notifications">Notifications</Tabs.Trigger>
		</Tabs.List>

		<Tabs.Content class="min-h-0 min-w-0" value="history">
			<HistoryTable />
		</Tabs.Content>
		<Tabs.Content class="min-h-0 min-w-0" value="notifications">
			<NotificationsTable />
		</Tabs.Content>
	</Tabs.Root>
</div>

{#snippet storeDropdown()}
	<DropdownMenu.Root>
		<DropdownMenu.Trigger>
			{#snippet child({ props })}
				<Button {...props} disabled={availableToAdd.length === 0}>Link new Store</Button>
			{/snippet}
		</DropdownMenu.Trigger>
		<DropdownMenu.Content>
			<DropdownMenu.Group>
				{#each availableToAdd as storeId (storeId)}
					<DropdownMenu.Item onclick={() => insertStore({ id: storeId })}>
						{STORE_NAMES[storeId]}
					</DropdownMenu.Item>
				{/each}
			</DropdownMenu.Group>
		</DropdownMenu.Content>
	</DropdownMenu.Root>
{/snippet}
