import type { ServiceEventEventListItems, ServiceUserUserInfoData } from '$lib/api';

export type CurrentEvent = ServiceEventEventListItems & { isOngoing: boolean };

/**
 * Derives dashboard event data from a flat list of events.
 * All inputs come from a single GET /event/list response; `now` is captured
 * once in the load function to keep derivation deterministic.
 */
export function deriveWorkbench(
	items: ServiceEventEventListItems[],
	now: Date
): {
	joinedCount: number;
	currentEvent: CurrentEvent | null;
	upcomingEvents: ServiceEventEventListItems[];
} {
	const joinedEvents = items.filter((e) => e.is_joined);
	const joinedCount = joinedEvents.length;

	// Ongoing: started and not yet ended (inclusive bounds)
	const ongoingEvent =
		joinedEvents.find((e) => new Date(e.start_time) <= now && new Date(e.end_time) >= now) ?? null;

	// Nearest upcoming: first future joined event (list is asc by start_time from API)
	const nextUpcoming = !ongoingEvent
		? (joinedEvents.find((e) => new Date(e.start_time) > now) ?? null)
		: null;

	const currentEvent: CurrentEvent | null = ongoingEvent
		? { ...ongoingEvent, isOngoing: true }
		: nextUpcoming
			? { ...nextUpcoming, isOngoing: false }
			: null;

	// Upcoming: future joined events, excluding whichever became currentEvent, max 3
	const upcomingEvents = joinedEvents
		.filter((e) => new Date(e.start_time) > now && e.event_id !== currentEvent?.event_id)
		.slice(0, 3);

	return { joinedCount, currentEvent, upcomingEvents };
}

/**
 * Computes profile completeness from user data.
 * `bio` is stored as base64 on the backend — a truthy raw string means it's set.
 */
export function deriveProfileFields(
	user: Partial<Pick<ServiceUserUserInfoData, 'nickname' | 'subtitle' | 'avatar' | 'bio'>>
): {
	fields: { nickname: boolean; subtitle: boolean; avatar: boolean; bio: boolean };
	score: number;
} {
	const fields = {
		nickname: !!user.nickname,
		subtitle: !!user.subtitle,
		avatar: !!user.avatar,
		bio: !!user.bio
	};
	return { fields, score: Object.values(fields).filter(Boolean).length };
}
