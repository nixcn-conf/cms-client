import { describe, test, expect } from 'vitest';
import { cnridSchema, passportSchema, kycSchema } from './kyc';

describe('cnridSchema', () => {
	test('accepts valid cnrid', () => {
		const r = cnridSchema.safeParse({
			method: 'cnrid',
			name: '张三',
			cnrid: '110101199003070034'
		});
		expect(r.success).toBe(true);
	});

	test('rejects name shorter than 2 chars', () => {
		const r = cnridSchema.safeParse({
			method: 'cnrid',
			name: '张',
			cnrid: '110101199003070034'
		});
		expect(r.success).toBe(false);
	});

	test('rejects name longer than 10 chars', () => {
		const r = cnridSchema.safeParse({
			method: 'cnrid',
			name: '张'.repeat(11),
			cnrid: '110101199003070034'
		});
		expect(r.success).toBe(false);
	});

	test('rejects cnrid shorter than 18 chars', () => {
		const r = cnridSchema.safeParse({
			method: 'cnrid',
			name: '张三',
			cnrid: '11010119900307003'
		});
		expect(r.success).toBe(false);
	});

	test('rejects cnrid longer than 18 chars', () => {
		const r = cnridSchema.safeParse({
			method: 'cnrid',
			name: '张三',
			cnrid: '1101011990030700341'
		});
		expect(r.success).toBe(false);
	});
});

describe('passportSchema', () => {
	test('accepts valid passport', () => {
		const r = passportSchema.safeParse({ method: 'passport', passportId: 'E12345678' });
		expect(r.success).toBe(true);
	});

	test('rejects passportId shorter than 9 chars', () => {
		const r = passportSchema.safeParse({ method: 'passport', passportId: 'E1234567' });
		expect(r.success).toBe(false);
	});

	test('rejects passportId longer than 9 chars', () => {
		const r = passportSchema.safeParse({ method: 'passport', passportId: 'E123456789' });
		expect(r.success).toBe(false);
	});
});

describe('kycSchema discriminatedUnion', () => {
	test('routes cnrid branch correctly', () => {
		const r = kycSchema.safeParse({
			method: 'cnrid',
			name: '李四',
			cnrid: '110101199003070034'
		});
		expect(r.success).toBe(true);
	});

	test('routes passport branch correctly', () => {
		const r = kycSchema.safeParse({ method: 'passport', passportId: 'E12345678' });
		expect(r.success).toBe(true);
	});

	test('rejects unknown method', () => {
		const r = kycSchema.safeParse({ method: 'other' });
		expect(r.success).toBe(false);
	});
});
