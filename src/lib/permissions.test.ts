import { describe, expect, it } from 'vitest';
import { getAssignableLevels } from './permissions';

describe('getAssignableLevels', () => {
	it('returns empty array for level below 40', () => {
		expect(getAssignableLevels(30)).toEqual([]);
		expect(getAssignableLevels(10)).toEqual([]);
		expect(getAssignableLevels(0)).toEqual([]);
	});

	it('returns levels 0–30 for Lv40 editor', () => {
		expect(getAssignableLevels(40)).toEqual([0, 5, 10, 15, 20, 30]);
	});

	it('returns all levels for Lv50 editor', () => {
		expect(getAssignableLevels(50)).toEqual([0, 5, 10, 15, 20, 30, 40, 50]);
	});
});
