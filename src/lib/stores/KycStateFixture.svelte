<script lang="ts">
	import { createKycState } from './kyc.svelte.js';

	type KycState = ReturnType<typeof createKycState>;

	const {
		eventId,
		onReady
	}: {
		eventId: string;
		onReady: (k: KycState) => void;
	} = $props();

	// Call createKycState inside the component so $effect is scoped to this mount.
	// Props are read once intentionally — fixture is mounted once per test, never updated.
	// svelte-ignore state_referenced_locally
	onReady(createKycState(eventId));
</script>
