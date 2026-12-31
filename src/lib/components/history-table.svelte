<script lang="ts">
	import * as Dialog from '$lib/components/ui/dialog/index.js';
	import * as Table from '$lib/components/ui/table/index.js';
	import * as Tooltip from '$lib/components/ui/tooltip/index.js';
	import { selectDashboard } from '$lib/remote/dashboard.remote';
	import type { History } from '$lib/types/history.type';
	import { formatDate } from '$lib/utils';
	import { FileIcon, LinkIcon } from '@lucide/svelte';
	import { toast } from 'svelte-sonner';
	import Status from './status.svelte';
	import { Button } from './ui/button';
	import { buttonVariants } from './ui/button/button.svelte';

	let selectedHistoryEntry: History | null = $state(null);
	let open = $state(false);

	function handleRowClick(historyEntry: History) {
		selectedHistoryEntry = historyEntry;
		open = true;
	}

	function copyToClipboard() {
		if (selectedHistoryEntry) {
			navigator.clipboard.writeText(JSON.stringify(selectedHistoryEntry.log, null, 2));
			toast.success('Log copied to clipboard!');
		}
	}
</script>

<Table.Root>
	<Table.Header>
		<Table.Row>
			<Table.Head class="w-px">Status</Table.Head>
			<Table.Head class="w-px">Date</Table.Head>
			<Table.Head class="w-px">Store</Table.Head>
			<Table.Head class="w-1/5 min-w-36">Header</Table.Head>
			<Table.Head>Body</Table.Head>
			<Table.Head
				class="sticky right-0 z-10 w-0 bg-background text-center shadow-[-1px_0_var(--border)]"
				>Actions</Table.Head
			>
		</Table.Row>
	</Table.Header>
	<Table.Body>
		{#each (await selectDashboard()).history as row (row.id)}
			{@const date = new Date(row.created_at)}
			<Table.Row class="group cursor-pointer" onclick={() => handleRowClick(row)}>
				<Table.Cell>
					<Status type={row.status}>{row.status}</Status>
				</Table.Cell>
				<Table.Cell class="text-xs tabular-nums sm:text-sm">
					{date.toLocaleDateString()}
					<span class="block text-muted-foreground sm:inline">{date.toLocaleTimeString()}</span>
				</Table.Cell>
				<Table.Cell>{row.store}</Table.Cell>
				<Table.Cell class="max-w-64 whitespace-normal [overflow-wrap:anywhere]"
					>{row.header}</Table.Cell
				>
				<Table.Cell class="min-w-60 whitespace-normal [overflow-wrap:anywhere]"
					>{row.body}</Table.Cell
				>
				<Table.Cell
					class="sticky right-0 bg-background text-center shadow-[-1px_0_var(--border)] group-hover:bg-muted"
				>
					<Tooltip.Root>
						<Tooltip.Trigger
							aria-label={`Show logs for ${row.store} — ${formatDate(row.created_at)}`}
							class={buttonVariants({ variant: 'outline', size: 'icon', class: 'max-sm:size-11' })}
							onclick={(event) => {
								event.stopPropagation();
								handleRowClick(row);
							}}
						>
							<FileIcon />
						</Tooltip.Trigger>
						<Tooltip.Content>
							<p>Show Logs</p>
						</Tooltip.Content>
					</Tooltip.Root>
				</Table.Cell>
			</Table.Row>
		{/each}
	</Table.Body>
</Table.Root>

<Dialog.Root bind:open>
	<Dialog.Content
		class="max-h-[90dvh] grid-cols-1 grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-2xl"
	>
		<Dialog.Header>
			<Dialog.Title>Log details</Dialog.Title>
			{#if selectedHistoryEntry}
				<Dialog.Description>
					{selectedHistoryEntry.store} — {formatDate(selectedHistoryEntry.created_at)}
				</Dialog.Description>
			{/if}
		</Dialog.Header>

		<div class="flex min-h-0 flex-col gap-4 overflow-y-auto py-1 [overflow-wrap:anywhere]">
			{#if selectedHistoryEntry}
				{#if selectedHistoryEntry.log.type === 'login'}
					{#if selectedHistoryEntry.log.error}
						<div class="flex flex-col gap-1">
							<p class="text-xs font-medium uppercase tracking-wide text-muted-foreground">Error</p>
							<div class="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
								{selectedHistoryEntry.log.error}
							</div>
						</div>
					{:else}
						<div class="rounded-md bg-secondary px-3 py-2 text-sm text-muted-foreground">
							No error message
						</div>
					{/if}
				{:else}
					<div class="flex flex-col gap-1">
						<p class="text-xs font-medium uppercase tracking-wide text-muted-foreground">
							Found links
						</p>
						{#each selectedHistoryEntry.log.foundLinks as link, i (i)}
							<a
								href={link}
								target="_blank"
								class="flex items-center gap-2 rounded-md bg-secondary px-3 py-2 text-sm justify-between"
							>
								<span class="truncate">{link}</span>
								<LinkIcon class="size-4" />
							</a>
						{/each}
					</div>

					{#if selectedHistoryEntry.log.processedGames.length > 0}
						<div class="flex flex-col gap-1">
							<p class="text-xs font-medium uppercase tracking-wide text-muted-foreground">
								Processed games
							</p>
							{#each selectedHistoryEntry.log.processedGames as item (item)}
								<div
									class="flex flex-wrap items-center justify-between gap-2 rounded-md bg-secondary px-3 py-2 text-sm"
								>
									<span class="truncate">{item.title}</span>
									{#if item.status === 'redeemed'}
										<span
											class="shrink-0 rounded-md bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800 dark:bg-green-900 dark:text-green-200"
										>
											Redeemed
										</span>
									{:else if item.status === 'failed'}
										<span
											class="shrink-0 rounded-md bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive"
										>
											Failed
										</span>
									{:else if item.status === 'free_to_play'}
										<span
											class="shrink-0 rounded-md border px-2 py-0.5 text-xs font-medium text-muted-foreground"
										>
											Free to Play
										</span>
									{:else if item.status === 'base_game_missing'}
										<span
											class="shrink-0 rounded-md border px-2 py-0.5 text-xs font-medium text-muted-foreground"
										>
											Base Game Missing
										</span>
									{:else}
										<span
											class="shrink-0 rounded-md border px-2 py-0.5 text-xs font-medium text-muted-foreground"
										>
											In Library
										</span>
									{/if}
								</div>
							{/each}
						</div>
					{/if}

					{#if selectedHistoryEntry.log.error}
						<div class="flex flex-col gap-1">
							<p class="text-xs font-medium uppercase tracking-wide text-muted-foreground">Error</p>
							<div class="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
								{selectedHistoryEntry.log.error}
							</div>
						</div>
					{/if}
				{/if}
			{:else}
				<p class="text-sm text-muted-foreground">No log details available.</p>
			{/if}
		</div>

		{#if selectedHistoryEntry}
			<Dialog.Footer>
				<Button onclick={copyToClipboard}>Copy log</Button>
			</Dialog.Footer>
		{/if}
	</Dialog.Content>
</Dialog.Root>
