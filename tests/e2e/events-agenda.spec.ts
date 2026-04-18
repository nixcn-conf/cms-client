import { expect } from '@playwright/test';
import { test } from './helpers/fixtures';
import { mock } from './helpers/mock';

// ─── Shared test data ───────────────────────────────────────────────────────

const baseEvent = {
	event_id: 'ea1',
	name: '议程测试活动',
	subtitle: 'Agenda spec test',
	type: 'official',
	enable_kyc: false,
	is_joined: false,
	is_checked_in: false,
	is_agenda_published: false,
	start_time: '2099-06-01T09:00:00Z',
	end_time: '2099-06-02T18:00:00Z'
};
const joinedEvent = { ...baseEvent, is_joined: true };

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function overrideEventInfo(ev: typeof baseEvent) {
	await mock.override('GET', '/event/info', { status: 200, body: { status: 200, data: ev } });
}
async function overrideGuideEmpty() {
	await mock.override('GET', '/event/guide', {
		status: 200,
		body: { status: 200, data: { attendance_guide: null } }
	});
}
async function overrideMyAgendas(items: object[]) {
	await mock.override('GET', '/agenda/my-list', {
		status: 200,
		body: { status: 200, data: items }
	});
}
async function overrideSchedule(items: object[]) {
	await mock.override('GET', '/agenda/schedule', {
		status: 200,
		body: { status: 200, data: items }
	});
}

// ─── Tests ───────────────────────────────────────────────────────────────────

test('not joined — 我的议程 card not visible', async ({ page, loggedInUser }) => {
	void loggedInUser;
	await overrideEventInfo(baseEvent); // is_joined: false → no guide/my-list fetches
	await page.goto('/app/events/ea1');
	await page.waitForLoadState('networkidle');

	await expect(page.getByText('我的议程')).not.toBeVisible();
});

test('joined, no submissions — empty state and + 提交 button visible', async ({
	page,
	loggedInUser
}) => {
	void loggedInUser;
	await overrideEventInfo(joinedEvent);
	await overrideGuideEmpty();
	await overrideMyAgendas([]);

	await page.goto('/app/events/ea1');
	await page.waitForLoadState('networkidle');

	await expect(page.getByText('我的议程')).toBeVisible();
	await expect(page.getByText('暂无议程提交')).toBeVisible();
	await expect(page.getByRole('button', { name: '+ 提交' })).toBeVisible();
});

test('agenda published — no + 提交 or 编辑; 活动议程 card visible', async ({
	page,
	loggedInUser
}) => {
	void loggedInUser;
	const publishedEvent = { ...joinedEvent, is_agenda_published: true };
	await overrideEventInfo(publishedEvent);
	await overrideGuideEmpty();
	await overrideMyAgendas([
		{ agenda_id: 'ag1', name: '我的提案', status: 'pending', description: null }
	]);
	await overrideSchedule([
		{
			agenda_id: 'ag-sched-1',
			name: '主题演讲',
			description: null,
			start_time: '2099-06-01T10:00:00Z',
			end_time: '2099-06-01T10:30:00Z'
		}
	]);

	await page.goto('/app/events/ea1');
	await page.waitForLoadState('networkidle');

	await expect(page.getByRole('button', { name: '+ 提交' })).not.toBeVisible();
	await expect(page.getByRole('button', { name: '编辑' })).not.toBeVisible();
	await expect(page.getByText('活动议程')).toBeVisible();
	await expect(page.getByText('主题演讲')).toBeVisible();
});

test('event started — no + 提交 or 编辑 buttons', async ({ page, loggedInUser }) => {
	void loggedInUser;
	const pastEvent = {
		...joinedEvent,
		start_time: '2000-01-01T00:00:00Z',
		end_time: '2000-01-02T00:00:00Z'
	};
	await overrideEventInfo(pastEvent);
	await overrideGuideEmpty();
	await overrideMyAgendas([
		{ agenda_id: 'ag1', name: '过期提案', status: 'pending', description: null }
	]);

	await page.goto('/app/events/ea1');
	await page.waitForLoadState('networkidle');

	await expect(page.getByRole('button', { name: '+ 提交' })).not.toBeVisible();
	await expect(page.getByRole('button', { name: '编辑' })).not.toBeVisible();
});

test('5 pending items — + 提交 button still visible (server-side gate only)', async ({
	page,
	loggedInUser
}) => {
	// canSubmit on the page only checks is_joined, is_agenda_published, and start_time.
	// The 5-pending cap is enforced server-side in submitAgenda action only.
	// So with 5 pending items and a future event the client still shows the button.
	void loggedInUser;
	await overrideEventInfo(joinedEvent);
	await overrideGuideEmpty();
	await overrideMyAgendas([
		{ agenda_id: 'ag1', name: '提案一', status: 'pending', description: null },
		{ agenda_id: 'ag2', name: '提案二', status: 'pending', description: null },
		{ agenda_id: 'ag3', name: '提案三', status: 'pending', description: null },
		{ agenda_id: 'ag4', name: '提案四', status: 'pending', description: null },
		{ agenda_id: 'ag5', name: '提案五', status: 'pending', description: null }
	]);

	await page.goto('/app/events/ea1');
	await page.waitForLoadState('networkidle');

	await expect(page.getByRole('button', { name: '+ 提交' })).toBeVisible();
});

test('successful submit — dialog closes and list refreshes', async ({ page, loggedInUser }) => {
	void loggedInUser;
	await overrideEventInfo(joinedEvent);
	await overrideGuideEmpty();
	await overrideMyAgendas([]);

	await page.goto('/app/events/ea1');
	await page.waitForLoadState('networkidle');

	// Override the submit endpoint. submitAgenda action also re-fetches event/info
	// and agenda/my-list server-side — keep the existing event override in place.
	await mock.override('POST', '/agenda/submit', {
		status: 200,
		body: { status: 200, data: { agenda_id: 'ag-new' } }
	});

	await page.getByRole('button', { name: '+ 提交' }).click();
	// Dialog.Title renders as <div>, not <h2> — use getByText.
	await expect(page.getByText('提交议程')).toBeVisible();

	await page.locator('#agenda-name').fill('我的新议程');
	await page.locator('#agenda-description').fill('这是一个测试提案。');

	// Set the post-submit my-list override before clicking submit so that
	// the invalidateAll() reload sees the updated list.
	await overrideMyAgendas([
		{ agenda_id: 'ag-new', name: '我的新议程', status: 'pending', description: null }
	]);

	await page.getByRole('button', { name: '提交', exact: true }).click();
	await page.waitForLoadState('networkidle');

	await expect(page.getByText('提交议程')).not.toBeVisible();
	await expect(page.getByText('我的新议程')).toBeVisible();
});

test('submit validation — empty name shows inline error, dialog stays open', async ({
	page,
	loggedInUser
}) => {
	void loggedInUser;
	await overrideEventInfo(joinedEvent);
	await overrideGuideEmpty();
	await overrideMyAgendas([]);

	await page.goto('/app/events/ea1');
	await page.waitForLoadState('networkidle');

	await page.getByRole('button', { name: '+ 提交' }).click();
	// Dialog.Title renders as <div>, not <h2> — use getByText.
	await expect(page.getByText('提交议程')).toBeVisible();

	// Leave name empty, click submit.
	await page.getByRole('button', { name: '提交', exact: true }).click();

	await expect(page.getByText('请填写名称')).toBeVisible();
	await expect(page.getByText('提交议程')).toBeVisible();

	// Client-side validation should prevent any network request.
	const reqs = await mock.requests({ method: 'POST', path: '/agenda/submit' });
	expect(reqs).toHaveLength(0);
});

test('successful edit — dialog pre-fills and list refreshes', async ({ page, loggedInUser }) => {
	void loggedInUser;
	await overrideEventInfo(joinedEvent);
	await overrideGuideEmpty();
	// description is base64-encoded by the server load function before passing to the component.
	// The mock must return base64 so the server can decode it correctly.
	const descriptionB64 = Buffer.from('原始描述').toString('base64');
	await overrideMyAgendas([
		{ agenda_id: 'ag1', name: '原始标题', status: 'pending', description: descriptionB64 }
	]);
	await mock.override('PATCH', '/agenda/update', {
		status: 200,
		body: { status: 200, data: {} }
	});

	await page.goto('/app/events/ea1');
	await page.waitForLoadState('networkidle');

	await page.getByRole('button', { name: '编辑' }).click();

	// Dialog.Title renders as <div>, not <h2> — use getByText.
	await expect(page.getByText('编辑议程')).toBeVisible();
	await expect(page.locator('#agenda-name')).toHaveValue('原始标题');
	await expect(page.locator('#agenda-description')).toHaveValue('原始描述');

	await page.locator('#agenda-name').fill('修改后的标题');

	// Set post-edit my-list override before saving so the reload sees the update.
	await overrideMyAgendas([
		{
			agenda_id: 'ag1',
			name: '修改后的标题',
			status: 'pending',
			description: Buffer.from('原始描述').toString('base64')
		}
	]);

	await page.getByRole('button', { name: '保存', exact: true }).click();
	await page.waitForLoadState('networkidle');

	await expect(page.getByText('编辑议程')).not.toBeVisible();
	await expect(page.getByText('修改后的标题')).toBeVisible();

	const reqs = await mock.requests({ method: 'PATCH', path: '/agenda/update' });
	expect(reqs).toHaveLength(1);
	expect((reqs[0].body as Record<string, unknown>).agenda_id).toBe('ag1');
});

test('badge variants — correct badge per status', async ({ page, loggedInUser }) => {
	void loggedInUser;
	await overrideEventInfo(joinedEvent);
	await overrideGuideEmpty();
	await overrideMyAgendas([
		{ agenda_id: 'ag1', name: '待审核项', status: 'pending', description: null },
		{ agenda_id: 'ag2', name: '已通过项', status: 'approved', description: null },
		{ agenda_id: 'ag3', name: '已拒绝项', status: 'rejected', description: null }
	]);

	await page.goto('/app/events/ea1');
	await page.waitForLoadState('networkidle');

	// Use exact: true to match the badge spans, not the item name strings.
	await expect(page.getByText('待审核', { exact: true })).toBeVisible();
	await expect(page.getByText('已通过', { exact: true })).toBeVisible();
	await expect(page.getByText('已拒绝', { exact: true })).toBeVisible();
});

test('approved + scheduled item shows time range', async ({ page, loggedInUser }) => {
	void loggedInUser;
	await overrideEventInfo(joinedEvent);
	await overrideGuideEmpty();
	await overrideMyAgendas([
		{
			agenda_id: 'ag1',
			name: '有时间项',
			status: 'approved',
			description: null,
			start_time: '2099-06-01T10:00:00Z',
			end_time: '2099-06-01T10:30:00Z'
		},
		{ agenda_id: 'ag2', name: '无时间项', status: 'pending', description: null }
	]);

	await page.goto('/app/events/ea1');
	await page.waitForLoadState('networkidle');

	// The time range is formatted as 'MM-DD HH:mm – HH:mm' using dayjs (local timezone).
	// Use a timezone-agnostic regex rather than hardcoded UTC time values.
	await expect(page.getByText(/\d{2}-\d{2} \d{2}:\d{2} – \d{2}:\d{2}/)).toBeVisible();

	// Pending item must NOT show a time range.
	const pendingWrapper = page.locator('.py-2', { hasText: '无时间项' });
	await expect(pendingWrapper.getByText(/\d{2}-\d{2} \d{2}:\d{2}/)).not.toBeVisible();
});

test('published schedule renders timeline items with markdown', async ({ page, loggedInUser }) => {
	void loggedInUser;
	// baseEvent has is_joined: false; override with is_agenda_published: true.
	const publishedUnjoined = { ...baseEvent, is_agenda_published: true };
	await overrideEventInfo(publishedUnjoined);
	// is_joined: false → no guide or my-list fetches needed
	await overrideSchedule([
		{
			agenda_id: 'ag-s1',
			name: '技术分享',
			description: Buffer.from('关于 **NixOS** 的分享。').toString('base64'),
			start_time: '2099-06-01T10:00:00Z',
			end_time: '2099-06-01T10:30:00Z'
		},
		{
			agenda_id: 'ag-s2',
			name: '圆桌讨论',
			description: null,
			start_time: '2099-06-01T11:00:00Z',
			end_time: '2099-06-01T12:00:00Z'
		}
	]);

	await page.goto('/app/events/ea1');
	await page.waitForLoadState('networkidle');

	await expect(page.getByText('活动议程')).toBeVisible();
	await expect(page.getByText('技术分享')).toBeVisible();
	await expect(page.getByText('圆桌讨论')).toBeVisible();
	await expect(page.getByText('NixOS')).toBeVisible();
	// AgendaSchedule uses dayjs HH:mm format — check for any time value in the column.
	await expect(page.getByText(/^\d{2}:\d{2}$/).first()).toBeVisible();
});

test('schedule absent when agenda not published', async ({ page, loggedInUser }) => {
	void loggedInUser;
	await overrideEventInfo(baseEvent); // is_agenda_published: false, is_joined: false
	await page.goto('/app/events/ea1');
	await page.waitForLoadState('networkidle');

	await expect(page.getByText('活动议程')).not.toBeVisible();
});
