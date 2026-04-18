import type { ServiceUserUserInfoData } from '$lib/api';

declare global {
	namespace App {
		interface Locals {
			user: ServiceUserUserInfoData | null;
			accessToken: string | null;
		}
		interface PageData {
			user: ServiceUserUserInfoData | null;
		}
		// interface Error {}
		// interface Platform {}
	}
}

export {};
