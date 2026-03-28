// AUTO-GENERATED — do not edit manually.
// Regenerate with: pnpm gen:errors
//
// Error code format (13 chars):
//   [0]     status   2=success 4=user 5=server 6=client
//   [1–3]   endpoint 3-char (left-padded)
//   [4–6]   service  3-char
//   [7]     type     1=common  0=specific
//   [8–12]  original 5-char

/** Common errors — keyed by original 5-char code (positions 8–12). */
export const COMMON_ERRORS: Record<string, string> = {
  '00000': '成功',
  '00001': '请求参数无效',
  '00002': '未授权，请重新登录',
  '00003': '服务器内部错误',
  '00004': '权限不足',
  '00005': 'UUID 解析失败',
  '00006': '数据库错误',
  '00007': '缺少用户 ID',
  '00008': '用户不存在',
}

/**
 * Specific errors — keyed by 12-char suffix (positions 1–12, status excluded).
 * Status is part of the HTTP response layer and not included in the key.
 */
export const SPECIFIC_ERRORS: Record<string, string> = {
  '001001000001': '认证重定向：令牌无效',
  '001001000002': '认证重定向：客户端不存在',
  '001001000003': '认证重定向：回调地址不匹配',
  '001001000004': '认证重定向：回调地址无效',
  '001003000001': '活动信息：活动不存在',
  '001904000001': 'API 版本：接口不存在',
  '002001000001': '魔法链接：人机验证失败',
  '002001000002': '魔法链接：验证码生成失败',
  '002001000003': '魔法链接：外部链接无效',
  '002001000004': '魔法链接：邮件配置错误',
  '002003000001': '活动签到：生成签到码失败',
  '003001000001': '认证令牌：令牌无效',
  '003001000002': '认证令牌：生成失败',
  '003002000001': '用户列表：搜索服务异常',
  '003003000001': '活动签到查询：记录不存在',
  '004001000001': '刷新令牌：令牌无效',
  '004001000002': '刷新令牌：续期失败',
  '005001000001': '授权换取：获取用户 ID 失败',
  '005001000002': '授权换取：验证码生成失败',
  '005001000003': '授权换取：重定向地址无效',
}

/**
 * Resolve a Chinese error message from a 13-char backend error code.
 * Returns `undefined` when the code is unrecognised.
 */
export function getErrorMessage(code: string): string | undefined {
  if (code.length !== 13) return undefined
  return code[7] === '1'
    ? COMMON_ERRORS[code.slice(8)]
    : SPECIFIC_ERRORS[code.slice(1)]
}
