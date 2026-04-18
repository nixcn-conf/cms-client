const LABELS: Readonly<Record<number, string>> = {
	0: '封禁',
	5: '受限',
	10: '普通用户',
	15: '开发者',
	20: '签到管理员',
	30: '社区活动主办',
	40: '官方管理员',
	50: '系统管理员'
};

export function permissionLabel(level: number): string {
	return LABELS[level] ?? `Lv${level}`;
}

export function getAssignableLevels(editorLevel: number): number[] {
	if (editorLevel >= 50) return [0, 5, 10, 15, 20, 30, 40, 50];
	if (editorLevel >= 40) return [0, 5, 10, 15, 20, 30];
	return [];
}
