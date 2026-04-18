import { describe, expect, it } from 'vitest';
import { deriveWorkbench, deriveProfileFields } from './workbench';
import type { ServiceEventEventListItems } from '$lib/api';

// Minimal event factory — only fields used by derivation logic
function mkEvent(overrides: Partial<ServiceEventEventListItems> = {}): ServiceEventEventListItems {
	return {
		event_id: 'evt-1',
		name: 'Test Event',
		subtitle: 'Test Venue',
		start_time: new Date(Date.now() + 3_600_000).toISOString(),
		end_time: new Date(Date.now() + 7_200_000).toISOString(),
		is_joined: true,
		is_checked_in: false,
		is_agenda_published: false,
		enable_kyc: false,
		type: 'party',
		...overrides
	};
}

const BASE = new Date('2026-05-10T15:00:00Z');

// Helper: time offsets relative to BASE
const past = (ms: number) => new Date(BASE.getTime() - ms).toISOString();
const future = (ms: number) => new Date(BASE.getTime() + ms).toISOString();

describe('deriveWorkbench', () => {
	it('returns zero/null/empty when no events', () => {
		const r = deriveWorkbench([], BASE);
		expect(r.joinedCount).toBe(0);
		expect(r.currentEvent).toBeNull();
		expect(r.upcomingEvents).toEqual([]);
	});

	it('counts only joined events', () => {
		const events = [
			mkEvent({ event_id: 'a', is_joined: true }),
			mkEvent({ event_id: 'b', is_joined: false })
		];
		expect(deriveWorkbench(events, BASE).joinedCount).toBe(1);
	});

	it('identifies an ongoing event (started, not yet ended)', () => {
		const ongoing = mkEvent({
			event_id: 'ongoing',
			start_time: past(3_600_000),
			end_time: future(3_600_000),
			is_joined: true
		});
		const r = deriveWorkbench([ongoing], BASE);
		expect(r.currentEvent?.event_id).toBe('ongoing');
		expect(r.currentEvent?.isOngoing).toBe(true);
	});

	it('falls back to nearest upcoming when no event is ongoing', () => {
		const upcoming = mkEvent({
			event_id: 'next',
			start_time: future(3_600_000),
			end_time: future(7_200_000),
			is_joined: true
		});
		const r = deriveWorkbench([upcoming], BASE);
		expect(r.currentEvent?.event_id).toBe('next');
		expect(r.currentEvent?.isOngoing).toBe(false);
	});

	it('currentEvent is null when all joined events are in the past', () => {
		const past_event = mkEvent({
			event_id: 'old',
			start_time: past(7_200_000),
			end_time: past(3_600_000),
			is_joined: true
		});
		expect(deriveWorkbench([past_event], BASE).currentEvent).toBeNull();
	});

	it('excludes currentEvent from upcomingEvents', () => {
		const events = [
			mkEvent({ event_id: 'a', start_time: future(1_000), end_time: future(3_600_000) }),
			mkEvent({ event_id: 'b', start_time: future(2_000), end_time: future(7_200_000) }),
			mkEvent({ event_id: 'c', start_time: future(3_000), end_time: future(10_800_000) }),
			mkEvent({ event_id: 'd', start_time: future(4_000), end_time: future(14_400_000) })
		];
		const r = deriveWorkbench(events, BASE);
		expect(r.currentEvent?.event_id).toBe('a');
		expect(r.upcomingEvents.map((e: { event_id: string }) => e.event_id)).toEqual(['b', 'c', 'd']);
	});

	it('caps upcomingEvents at 3', () => {
		const events = Array.from({ length: 6 }, (_, i) =>
			mkEvent({
				event_id: `evt-${i}`,
				start_time: future((i + 1) * 3_600_000),
				end_time: future((i + 2) * 3_600_000)
			})
		);
		const r = deriveWorkbench(events, BASE);
		// First → currentEvent, next 3 → upcoming, last 2 → excluded
		expect(r.upcomingEvents).toHaveLength(3);
	});

	it('ignores non-joined events in upcoming', () => {
		const events = [
			mkEvent({
				event_id: 'mine',
				is_joined: true,
				start_time: future(3_600_000),
				end_time: future(7_200_000)
			}),
			mkEvent({
				event_id: 'other',
				is_joined: false,
				start_time: future(5_000_000),
				end_time: future(9_000_000)
			})
		];
		const r = deriveWorkbench(events, BASE);
		expect(r.currentEvent?.event_id).toBe('mine');
		expect(r.upcomingEvents).toHaveLength(0);
	});

	it('ongoing event does not appear in upcoming', () => {
		const ongoing = mkEvent({
			event_id: 'live',
			start_time: past(3_600_000),
			end_time: future(3_600_000)
		});
		const r = deriveWorkbench([ongoing], BASE);
		expect(r.currentEvent?.isOngoing).toBe(true);
		expect(r.upcomingEvents).toHaveLength(0);
	});
});

describe('deriveProfileFields', () => {
	it('returns score 0 for empty user', () => {
		const { fields, score } = deriveProfileFields({});
		expect(score).toBe(0);
		expect(fields.nickname).toBe(false);
		expect(fields.subtitle).toBe(false);
		expect(fields.avatar).toBe(false);
		expect(fields.bio).toBe(false);
	});

	it('returns score 4 for fully complete user', () => {
		const { score } = deriveProfileFields({
			nickname: 'Alex',
			subtitle: 'Developer',
			avatar: 'https://example.com/a.jpg',
			bio: 'SGVsbG8=' // truthy base64 string
		});
		expect(score).toBe(4);
	});

	it('treats empty string as incomplete', () => {
		const { fields } = deriveProfileFields({ nickname: '', subtitle: '', avatar: '', bio: '' });
		expect(fields.nickname).toBe(false);
		expect(fields.subtitle).toBe(false);
		expect(fields.avatar).toBe(false);
		expect(fields.bio).toBe(false);
	});

	it('partial completion returns correct score', () => {
		const { score } = deriveProfileFields({ nickname: 'Alex', bio: 'abc' });
		expect(score).toBe(2);
	});
});
