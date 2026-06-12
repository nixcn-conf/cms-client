import { describe, it, expect } from 'vitest';
import { toLocalDatetimeStr } from './time';

describe('toLocalDatetimeStr', () => {
	it('returns a string in YYYY-MM-DDTHH:mm format', () => {
		const result = toLocalDatetimeStr('2026-06-12T00:00:00.000Z');
		expect(result).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
	});

	it('round-trips: new Date(toLocalDatetimeStr(iso)) has the same UTC time as new Date(iso)', () => {
		const utcISO = '2026-06-12T14:30:00.000Z';
		const localStr = toLocalDatetimeStr(utcISO);
		expect(new Date(localStr).getTime()).toBe(new Date(utcISO).getTime());
	});

	it('pads single-digit components to two digits', () => {
		const result = toLocalDatetimeStr('2026-01-05T09:03:00Z');
		const parts = result.split('T');
		expect(parts[0].split('-').every((p) => p.length >= 2)).toBe(true);
		expect(parts[1].split(':').every((p) => p.length === 2)).toBe(true);
	});
});
