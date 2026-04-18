import { describe, it, expect } from 'vitest';
import { eventSchema } from './events';

const valid = {
	name: '春日聚会',
	subtitle: '副标题',
	start_time: '2026-05-01T09:00:00Z',
	end_time: '2026-05-02T18:00:00Z',
	type: 'party' as const,
	enable_kyc: false,
	is_agenda_published: false
};

describe('eventSchema', () => {
	it('accepts a valid payload', () => {
		expect(eventSchema.safeParse(valid).success).toBe(true);
	});

	it('rejects end_time before start_time', () => {
		const result = eventSchema.safeParse({ ...valid, end_time: '2026-04-30T00:00:00Z' });
		expect(result.success).toBe(false);
		if (!result.success) {
			expect(result.error.issues[0].path).toContain('end_time');
		}
	});

	it('rejects empty name', () => {
		const result = eventSchema.safeParse({ ...valid, name: '' });
		expect(result.success).toBe(false);
	});

	it('rejects invalid thumbnail URL', () => {
		const result = eventSchema.safeParse({ ...valid, thumbnail: 'not-a-url' });
		expect(result.success).toBe(false);
	});

	it('accepts empty thumbnail string', () => {
		expect(eventSchema.safeParse({ ...valid, thumbnail: '' }).success).toBe(true);
	});
});
