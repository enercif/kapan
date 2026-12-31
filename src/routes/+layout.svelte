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
	<main
		class:h-dvh={page.url.pathname === '/'}
		class="flex min-h-dvh w-full flex-col gap-0 bg-sidebar"
	>
		<div class="relative flex shrink-0 flex-row items-center justify-between px-3 py-2 sm:px-6">
			<a class="flex flex-row items-center" href={resolve('/')}>
				<img src={logo} alt="SvelteKit logo" class="size-10" />
			</a>

			<div
				class="flex sm:absolute sm:top-1/2 sm:right-1/2 sm:translate-x-1/2 sm:-translate-y-1/2 sm:gap-4"
			>
				{#each navigation as navItem (navItem.href)}
					<Button
						href={navItem.href}
						aria-current={page.url.pathname === navItem.href}
						variant="ghost"
						class="text-sidebar-foreground aria-current:text-primary max-sm:h-11"
					>
						{navItem.name}
					</Button>
				{/each}
			</div>

			<div class="flex flex-row items-center gap-2 sm:gap-4">
				<Dialog.Root>
					<Dialog.Trigger
						class={buttonVariants({ variant: 'outline', size: 'icon' })}
						disabled={!sessionActive}
						aria-label="Open Desktop"
						title={sessionActive ? 'Open Desktop' : 'Only available during login or redeem'}
					>
						<MonitorIcon class="size-[1.2rem]" />
					</Dialog.Trigger>
					<Dialog.Content
						showCloseButton={false}
						class="max-h-[96dvh] max-w-[min(98vw,calc((96dvh_-_4.25rem)*1.6_+_1rem))] grid-cols-1 gap-2 overflow-y-auto p-2"
					>
						<div class="flex flex-wrap items-center gap-2 pl-2">
							<Dialog.Title class="mr-auto">Desktop</Dialog.Title>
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
						<!-- Xvfb runs at 1440 × 900. Keep the toolbar outside the desktop ratio. -->
						<div class="grid aspect-[16/10] w-full grid-cols-1 grid-rows-1">
							{#if sessionActive}
								{#key connection}
									<Desktop />
								{/key}
							{:else}
								<p role="status" class="place-self-center">The desktop session has ended.</p>
							{/if}
						</div>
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
		</div>

		<div
			class:min-h-0={page.url.pathname === '/'}
			class="min-w-0 grow rounded-t-2xl bg-background px-3 py-4 sm:mx-2.5 sm:mb-2 sm:rounded-l-2xl sm:rounded-r-lg sm:px-4 sm:py-6"
		>
			{@render children()}
		</div>
	</main>
</Tooltip.Provider>
