<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		children: Snippet;
		type: string | undefined;
	}
	let { children, type }: Props = $props();

	function getStatusColor(status: string | undefined): string {
		switch (status) {
			case 'success':
				return 'border-green-500 bg-green-400/50';
			case 'failure':
				return 'border-red-500 bg-red-400/50';
			default:
				return 'border-gray-500 bg-gray-400/50';
		}
	}
</script>

<div class="inline-flex w-fit rounded-md border {getStatusColor(type)} px-1.5 py-0.5 text-xs font-medium">
	{@render children()}
</div>
