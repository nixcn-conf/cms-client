import { describe, expect, test } from 'vitest';
import { profileSchema } from './profile';

describe('profileSchema', () => {
	test('accepts a fully valid payload', () => {
		const result = profileSchema.safeParse({
			username: 'alice_w',
			nickname: 'Alice',
			subtitle: 'UX designer',
			avatar: 'https://example.com/a.png',
			allowPublic: true
		});
		expect(result.success).toBe(true);
	});

	test('accepts minimal payload (only username)', () => {
		const result = profileSchema.safeParse({ username: 'alice' });
		expect(result.success).toBe(true);
		if (result.success) expect(result.data.allowPublic).toBe(false);
	});

	test('rejects username shorter than 3 chars', () => {
		const result = profileSchema.safeParse({ username: 'ab' });
		expect(result.success).toBe(false);
	});

	test('rejects username longer than 32 chars', () => {
		const result = profileSchema.safeParse({ username: 'a'.repeat(33) });
		expect(result.success).toBe(false);
	});

	test('rejects username with non-alphanumeric chars', () => {
		const result = profileSchema.safeParse({ username: 'alice!' });
		expect(result.success).toBe(false);
	});

	test('rejects nickname longer than 64 chars', () => {
		const result = profileSchema.safeParse({
			username: 'alice',
			nickname: 'a'.repeat(65)
		});
		expect(result.success).toBe(false);
	});

	test('rejects subtitle longer than 128 chars', () => {
		const result = profileSchema.safeParse({
			username: 'alice',
			subtitle: 'a'.repeat(129)
		});
		expect(result.success).toBe(false);
	});

	test('rejects data: URI in avatar', () => {
		const result = profileSchema.safeParse({
			username: 'alice',
			avatar: 'data:image/png;base64,xxx'
		});
		expect(result.success).toBe(false);
	});

	test('accepts empty string avatar (treated as unset)', () => {
		const result = profileSchema.safeParse({
			username: 'alice',
			avatar: ''
		});
		expect(result.success).toBe(true);
	});

	test('accepts http:// avatar', () => {
		const result = profileSchema.safeParse({
			username: 'alice',
			avatar: 'http://example.com/a.png'
		});
		expect(result.success).toBe(true);
	});

	test('accepts bio up to 500 chars', () => {
		const result = profileSchema.safeParse({
			username: 'alice',
			bio: 'a'.repeat(500)
		});
		expect(result.success).toBe(true);
	});

	test('rejects bio longer than 500 chars', () => {
		const result = profileSchema.safeParse({
			username: 'alice',
			bio: 'a'.repeat(501)
		});
		expect(result.success).toBe(false);
	});

	test('accepts undefined bio — defaults to empty string', () => {
		const result = profileSchema.safeParse({ username: 'alice' });
		expect(result.success).toBe(true);
		if (result.success) expect(result.data.bio).toBe('');
	});
});
