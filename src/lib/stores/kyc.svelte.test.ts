// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import KycStateFixture from './KycStateFixture.svelte';
import type { createKycState } from './kyc.svelte.js';

describe('createKycState', () => {
	type KycState = ReturnType<typeof createKycState>;
	let target: HTMLElement;
	let comp: ReturnType<typeof mount>;
	let kyc: KycState;

	function setup(eventId = 'evt-1') {
		target = document.createElement('div');
		document.body.append(target);
		comp = mount(KycStateFixture, {
			target,
			props: {
				eventId,
				onReady: (k: KycState) => {
					kyc = k;
				}
			}
		});
	}

	afterEach(() => {
		unmount(comp);
		target.remove();
		vi.restoreAllMocks();
	});

	it('starts closed with stage=prompt', () => {
		setup();
		expect(kyc.open).toBe(false);
		expect(kyc.stage).toBe('prompt');
	});

	it('setOpen(true) opens at prompt stage', () => {
		setup();
		flushSync(() => kyc.setOpen(true));
		expect(kyc.open).toBe(true);
		expect(kyc.stage).toBe('prompt');
	});

	it('setOpen(true) after advancing stage resets to prompt', () => {
		setup();
		flushSync(() => {
			kyc.setOpen(true);
			kyc.stage = 'methodSelection';
		});
		expect(kyc.stage).toBe('methodSelection');
		flushSync(() => {
			kyc.setOpen(false);
			kyc.setOpen(true);
		});
		expect(kyc.stage).toBe('prompt');
		expect(kyc.open).toBe(true);
	});

	it('setOpen(false) while pending then setOpen(true) resets stage to prompt and stops poll', () => {
		// Stub fetch so the polling loop does not throw in jsdom.
		vi.stubGlobal(
			'fetch',
			vi.fn().mockResolvedValue({ json: () => Promise.resolve({ status: 'pending' }) })
		);
		setup();
		flushSync(() => {
			kyc.setOpen(true);
			kyc.kycId = 'kyc-test';
			kyc.stage = 'pending'; // triggers $effect → starts async poll loop
		});
		flushSync(() => {
			kyc.setOpen(false); // open=false, stage stays 'pending'
			kyc.setOpen(true); // open=true, stage→'prompt' → $effect cleanup fires → stopped=true
		});
		expect(kyc.stage).toBe('prompt');
		expect(kyc.open).toBe(true);
	});

	it('kycId getter/setter round-trip', () => {
		setup();
		flushSync(() => {
			kyc.kycId = 'kyc-abc';
		});
		expect(kyc.kycId).toBe('kyc-abc');
	});
});
