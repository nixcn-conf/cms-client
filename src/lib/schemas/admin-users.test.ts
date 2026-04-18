import { describe, expect, it } from 'vitest';
import { userListParamsSchema, updatePermissionSchema } from './admin-users';

describe('userListParamsSchema', () => {
	it('parses all defaults when given empty object', () => {
		const result = userListParamsSchema.parse({});
		expect(result).toEqual({ page: 1, sort_by: 'id', sort_order: 'asc', level: undefined });
	});

	it('coerces string page to number', () => {
		const result = userListParamsSchema.parse({ page: '3' });
		expect(result.page).toBe(3);
	});

	it('coerces string level to number', () => {
		const result = userListParamsSchema.parse({ level: '30' });
		expect(result.level).toBe(30);
	});

	it('leaves level undefined when not provided', () => {
		const result = userListParamsSchema.parse({});
		expect(result.level).toBeUndefined();
	});

	it('rejects invalid sort_by values', () => {
		expect(() => userListParamsSchema.parse({ sort_by: 'email' })).toThrow();
	});

	it('rejects page < 1', () => {
		expect(() => userListParamsSchema.parse({ page: '0' })).toThrow();
	});
});

describe('updatePermissionSchema', () => {
	it('parses valid input', () => {
		const result = updatePermissionSchema.parse({ user_id: 'abc', permission_level: '30' });
		expect(result).toEqual({ user_id: 'abc', permission_level: 30 });
	});

	it('rejects empty user_id', () => {
		expect(() => updatePermissionSchema.parse({ user_id: '', permission_level: 10 })).toThrow();
	});
});
