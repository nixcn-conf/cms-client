import { base } from '$app/paths';
import { deserialize } from '$app/forms';
import { invalidateAll } from '$app/navigation';

export type KycStage = 'prompt' | 'methodSelection' | 'pending' | 'success' | 'failed';

export function createKycState(eventId: string) {
	let stage = $state<KycStage>('prompt');
	let kycId = $state<string | null>(null);
	let open = $state(false);

	async function joinWithKyc() {
		const fd = new FormData();
		fd.set('event_id', eventId);
		fd.set('kyc_id', kycId!);
		const res = await fetch(`${base}/events/${eventId}?/join`, { method: 'POST', body: fd });
		const result = deserialize(await res.text());
		stage = result.type === 'success' ? 'success' : 'failed';
		if (result.type === 'success') await invalidateAll();
	}

	// Poll /app/kyc-status while stage === 'pending'. The $effect cleanup sets
	// stopped = true, which exits the loop when stage changes or the component unmounts.
	$effect(() => {
		if (stage !== 'pending') return;
		let stopped = false;

		(async () => {
			while (!stopped && stage === 'pending') {
				await new Promise((r) => setTimeout(r, 1000));
				if (stopped) return;
				try {
					const fd = new FormData();
					fd.set('kyc_id', kycId!);
					const res = await fetch(`${base}/kyc-status`, { method: 'POST', body: fd });
					const { status } = (await res.json()) as { status: string };
					if (status === 'success') {
						await joinWithKyc();
						return;
					}
					if (status === 'failed') {
						stage = 'failed';
						return;
					}
					// 'pending' → continue loop
				} catch {
					stage = 'failed';
					return;
				}
			}
		})();

		return () => {
			stopped = true;
		};
	});

	return {
		get stage() {
			return stage;
		},
		set stage(v: KycStage) {
			stage = v;
		},
		get kycId() {
			return kycId;
		},
		set kycId(v: string | null) {
			kycId = v;
		},
		get open() {
			return open;
		},
		// setOpen(true) resets stage to 'prompt' and clears kycId for a fresh flow.
		// setOpen(false) just closes; $effect cleanup stops any active poll.
		setOpen(v: boolean) {
			open = v;
			if (v) {
				stage = 'prompt';
				kycId = null;
			}
		},
		joinWithKyc
	};
}
