<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import logo from '$lib/assets/logo.png';
	import Button, { buttonVariants } from '$lib/components/ui/button/button.svelte';
	import * as Dialog from '$lib/components/ui/dialog/index.js';
	import Desktop from '$lib/components/desktop.svelte';
	import ModeToggle from '$lib/components/ui/mode-toggle/mode-toggle.svelte';
	import { Toaster } from '$lib/components/ui/sonner/index.js';
	import * as Tooltip from '$lib/components/ui/tooltip/index.js';
	import { navigation } from '$lib/navigation';
	import { selectDashboard } from '$lib/remote/dashboard.remote';
	import { MonitorIcon } from '@lucide/svelte';
	import { ModeWatcher } from 'mode-watcher';
	import './layout.css';

	let { children } = $props();

	const stores = $derived(selectDashboard().current?.stores ?? []);
	const sessionActive = $derived(stores.some((s) => s.logging || s.redeeming));
	let connection = $state(0);
</script>

<svelte:head><link rel="icon" href={logo} /></svelte:head>

<Toaster richColors position="top-center" closeButton />
<ModeWatcher />
<Tooltip.Provider delayDuration={200}>
	<main class="flex h-screen w-screen flex-col gap-0 bg-sidebar">
		<div class="relative flex flex-row items-center justify-between px-6 py-2">
			<a class="flex flex-row items-center" href={resolve('/')}>
				<img src={logo} alt="SvelteKit logo" class="size-10" />
			</a>

			<div class="flex flex-row items-center gap-4">
				<Dialog.Root>
					<Dialog.Trigger
						class={buttonVariants({ variant: 'outline', class: 'size-11' })}
						disabled={!sessionActive}
						aria-label="Open Firefox desktop"
						title={sessionActive ? 'Open Firefox desktop' : 'Only available during login or redeem'}
					>
						<MonitorIcon class="size-5" />
					</Dialog.Trigger>
					<Dialog.Content
						showCloseButton={false}
						class="h-[96dvh] max-w-[98vw] grid-rows-[auto_1fr] gap-2 p-2"
					>
						<div class="flex flex-wrap items-center gap-2 pl-2">
							<Dialog.Title class="mr-auto">Firefox desktop</Dialog.Title>
							<Dialog.Description class="sr-only"
								>Closing this view keeps the current task running.</Dialog.Description
							>
							{#if sessionActive}
								<Button class="h-11 px-5" variant="outline" onclick={() => connection++}
									>Reconnect</Button
								>
							{/if}
							<Dialog.Close class={buttonVariants({ class: 'h-11 px-6' })}>Close</Dialog.Close>
						</div>
						{#if sessionActive}
							{#key connection}
								<Desktop />
							{/key}
						{:else}
							<p role="status" class="place-self-center">The desktop session has ended.</p>
						{/if}
					</Dialog.Content>
				</Dialog.Root>

				<Tooltip.Root>
					<Tooltip.Trigger>
						<ModeToggle />
					</Tooltip.Trigger>
					<Tooltip.Content>
						<p>Toggle Mode</p>
					</Tooltip.Content>
				</Tooltip.Root>
			</div>

			<div class="absolute top-1/2 right-1/2 flex translate-x-1/2 -translate-y-1/2 flex-row gap-4">
				{#each navigation as navItem (navItem.href)}
					<Button
						href={navItem.href}
						aria-current={page.url.pathname === navItem.href}
						variant="ghost"
						class="text-sidebar-foreground aria-current:text-primary"
					>
						{navItem.name}
					</Button>
				{/each}
			</div>
		</div>

		<div class="m-2.5 mt-0 grow rounded-l-2xl rounded-r-lg bg-background px-4 py-6">
			{@render children()}
		</div>
	</main>
</Tooltip.Provider>
