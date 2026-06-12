import { describe, it, expect } from 'vitest';
import {
	agendaItemSchema,
	agendaScheduleSchema,
	agendaApproveSchema,
	validateAgendaTimeRange
} from './agenda';

describe('agendaItemSchema', () => {
	it('accepts title and description', () => {
		expect(agendaItemSchema.safeParse({ title: '开幕式', description: '活动开场' }).success).toBe(
			true
		);
	});

	it('rejects empty title', () => {
		expect(agendaItemSchema.safeParse({ title: '', description: '描述' }).success).toBe(false);
	});

	it('rejects title over 255 chars', () => {
		expect(
			agendaItemSchema.safeParse({ title: 'a'.repeat(256), description: '描述' }).success
		).toBe(false);
	});

	it('rejects missing description', () => {
		expect(agendaItemSchema.safeParse({ title: '开幕式' }).success).toBe(false);
	});

	it('rejects empty description', () => {
		expect(agendaItemSchema.safeParse({ title: '开幕式', description: '' }).success).toBe(false);
	});
});

describe('agendaScheduleSchema', () => {
	it('accepts start and end time', () => {
		expect(
			agendaScheduleSchema.safeParse({
				start_time: '2026-05-01T10:00:00Z',
				end_time: '2026-05-01T11:30:00Z'
			}).success
		).toBe(true);
	});

	it('rejects empty start_time', () => {
		expect(
			agendaScheduleSchema.safeParse({ start_time: '', end_time: '2026-05-01T11:30:00Z' }).success
		).toBe(false);
	});
});

describe('agendaApproveSchema', () => {
	it('accepts valid start and end times', () => {
		const result = agendaApproveSchema.safeParse({
			start_time: '2026-04-20T09:00',
			end_time: '2026-04-20T10:00'
		});
		expect(result.success).toBe(true);
	});

	it('rejects missing start_time', () => {
		const result = agendaApproveSchema.safeParse({ start_time: '', end_time: '2026-04-20T10:00' });
		expect(result.success).toBe(false);
	});

	it('rejects missing end_time', () => {
		const result = agendaApproveSchema.safeParse({ start_time: '2026-04-20T09:00', end_time: '' });
		expect(result.success).toBe(false);
	});
});

describe('validateAgendaTimeRange', () => {
	const evStart = '2026-04-20T01:00:00Z';
	const evEnd = '2026-04-20T10:00:00Z';

	it('returns null for a valid slot within event bounds', () => {
		expect(
			validateAgendaTimeRange('2026-04-20T02:00:00Z', '2026-04-20T09:00:00Z', evStart, evEnd)
		).toBeNull();
	});

	it('returns null when start equals event start (boundary)', () => {
		expect(
			validateAgendaTimeRange('2026-04-20T01:00:00Z', '2026-04-20T09:00:00Z', evStart, evEnd)
		).toBeNull();
	});

	it('returns null when end equals event end (boundary)', () => {
		expect(
			validateAgendaTimeRange('2026-04-20T02:00:00Z', '2026-04-20T10:00:00Z', evStart, evEnd)
		).toBeNull();
	});

	it('returns error when start is before event start', () => {
		expect(
			validateAgendaTimeRange('2026-04-20T00:30:00Z', '2026-04-20T09:00:00Z', evStart, evEnd)
		).toBe('开始时间不能早于活动开始时间');
	});

	it('returns error when end is after event end', () => {
		expect(
			validateAgendaTimeRange('2026-04-20T02:00:00Z', '2026-04-20T11:00:00Z', evStart, evEnd)
		).toBe('结束时间不能晚于活动结束时间');
	});

	it('returns error when end is not after start', () => {
		expect(
			validateAgendaTimeRange('2026-04-20T05:00:00Z', '2026-04-20T04:00:00Z', evStart, evEnd)
		).toBe('结束时间必须晚于开始时间');
	});
});
