<script lang="ts">
	import { env } from '$env/dynamic/public';
	import { onMount } from 'svelte';

	let src = $state('');
	let failed = $state(false);

	onMount(() => {
		const url = new URL(env.PUBLIC_NOVNC_URL || '/', window.location.origin);
		if (!env.PUBLIC_NOVNC_URL) url.port = '6080';
		if (url.pathname.endsWith('/')) url.pathname += 'vnc.html';
		// Keep existing parameters, e.g. `path` when noVNC is proxied below a subpath.
		for (const [key, value] of Object.entries({
			autoconnect: '1',
			resize: 'scale',
			reconnect: '1',
			reconnect_delay: '1500',
			compression: '4'
		}))
			url.searchParams.set(key, value);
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
		title="Desktop"
		{src}
		class="size-full min-h-0 rounded-lg border-0"
		referrerpolicy="no-referrer"
	></iframe>
{:else}
	<p class="place-self-center" role="status">
		{failed
			? 'Desktop unavailable. Check port 6080 or PUBLIC_NOVNC_URL and select Reconnect.'
			: 'Connecting to Desktop…'}
	</p>
{/if}
