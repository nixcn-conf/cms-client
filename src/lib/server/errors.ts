import { error, redirect } from '@sveltejs/kit';
import {
	createErr,
	createOk,
	isErr,
	unwrapErr,
	unwrapOk,
	type Result
} from 'option-t/plain_result';

export type NormalizedError = { status: number; message: string };

/**
 * Normalizes anything that comes out of a hey-api SDK call into { status, message }.
 *
 * Handles:
 *  - Transport errors (fetch threw) → status 0, message prefixed with "网络错误".
 *  - Backend error envelopes { code, status, … } → code used as HTTP status, status string as message.
 *  - Unknown shapes → status 500, fallback message.
 */
export function normalizeSdkError(err: unknown, fallback = '未知错误'): NormalizedError {
	if (err instanceof Error) {
		return { status: 0, message: `网络错误: ${err.message}` };
	}
	if (typeof err === 'object' && err !== null) {
		// Backend envelopes use `code` (number) for HTTP status and `status` (string) for
		// the human-readable label (e.g. { code: 403, status: "Forbidden" }).
		// Older/unknown shapes may use `status` as a number — fall back to that.
		const e = err as { code?: unknown; status?: unknown; msg?: string; message?: string };
		const rawCode = Number(e.code ?? e.status);
		return {
			status: Number.isFinite(rawCode) && rawCode >= 400 ? rawCode : 500,
			message: e.msg ?? e.message ?? (typeof e.status === 'string' ? e.status : fallback)
		};
	}
	return { status: 500, message: fallback };
}

/**
 * Wraps a hey-api SDK call so callers get a `Result<T, NormalizedError>` instead
 * of managing try/catch + the SDK's `{ data?, error? }` shape by hand.
 *
 * Form action usage:
 *   const result = await callSdk(() => postAuthMagic({ client: api, body }));
 *   if (isErr(result)) return setError(form, '', unwrapErr(result).message);
 *   const data = unwrapOk(result);
 *
 * For load functions, prefer `loadSdk` (throws SvelteKit `error()` on failure).
 */
export async function callSdk<T>(
	fn: () => Promise<{ data?: T; error?: unknown }>
): Promise<Result<T, NormalizedError>> {
	try {
		const result = await fn();
		if (result.error !== undefined) {
			return createErr(normalizeSdkError(result.error));
		}
		return createOk(result.data as T);
	} catch (err) {
		return createErr(normalizeSdkError(err));
	}
}

/**
 * Convenience for load functions: calls the SDK, throws a SvelteKit `error()`
 * on failure (caught by the nearest `+error.svelte`), returns data on success.
 */
export async function loadSdk<T>(
	fn: () => Promise<{ data?: T; error?: unknown }>,
	fallback = '请求失败'
): Promise<T> {
	const result = await callSdk(fn);
	if (isErr(result)) {
		const e = unwrapErr(result);
		// 401 means the session expired and the refresh couldn't recover it.
		// Redirect to login rather than showing an error page.
		if (e.status === 401) throw redirect(303, '/app/authorize');
		throw error(e.status || 500, e.message || fallback);
	}
	return unwrapOk(result);
}
