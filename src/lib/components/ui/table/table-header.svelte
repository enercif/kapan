<script lang="ts">
	import { cn, type WithElementRef } from '$lib/utils.js';
	import type { HTMLAttributes } from 'svelte/elements';

	let {
		ref = $bindable(null),
		class: className,
		children,
		...restProps
	}: WithElementRef<HTMLAttributes<HTMLTableSectionElement>> = $props();
</script>

<thead
	bind:this={ref}
	data-slot="table-header"
	class={cn(
		'sticky top-0 z-20 bg-background after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-border',
		className
	)}
	{...restProps}
>
	{@render children?.()}
</thead>
