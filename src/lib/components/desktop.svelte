<script lang="ts">
	import { onMount } from 'svelte';

	let src = $state('');
	let failed = $state(false);

	onMount(() => {
		const url = new URL('/vnc.html', window.location.origin);
		url.port = '6080';
		url.search = 'autoconnect=1&resize=scale&reconnect=1&reconnect_delay=1500&compression=4';
		const controller = new AbortController();
		const { signal } = controller;
		let timer: ReturnType<typeof setTimeout>;

		// The dashboard can report a running job before websockify starts listening.
		async function connect(attempt: number) {
			try {
				await fetch(url, {
					method: 'HEAD',
					mode: 'no-cors',
					cache: 'no-store',
					signal: AbortSignal.any([signal, AbortSignal.timeout(1500)])
				});
				if (!signal.aborted) src = url.href;
			} catch {
				if (signal.aborted) return;
				if (attempt >= 8) failed = true;
				else timer = setTimeout(() => connect(attempt + 1), 500);
			}
		}

		void connect(1);
		return () => {
			controller.abort();
			clearTimeout(timer);
		};
	});
</script>

{#if src}
	<iframe
		title="Interactive Firefox desktop"
		{src}
		class="size-full min-h-0 rounded-lg border-0"
		referrerpolicy="no-referrer"
	></iframe>
{:else}
	<p class="place-self-center" role="status">
		{failed
			? 'Desktop unavailable. Check port 6080 and select Reconnect.'
			: 'Connecting to Firefox…'}
	</p>
{/if}
