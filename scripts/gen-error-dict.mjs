#!/usr/bin/env node
/**
 * gen-error-dict.mjs
 *
 * Reads docs/exceptions/*.yaml, cross-references all definition files,
 * assembles 13-char error codes, and emits src/lib/exceptions/index.gen.ts
 * with a Chinese-language reverse-lookup dictionary.
 *
 * Error code format (13 chars):
 *   [0]     status   2=success  4=user  5=server  6=client
 *   [1–3]   endpoint 3-char code, left-padded with '0'
 *   [4–6]   service  3-char code
 *   [7]     type     1=common   0=specific
 *   [8–12]  original 5-char code
 */

import { readFileSync, writeFileSync, mkdirSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const DOCS = resolve(ROOT, 'docs/exceptions')
const OUT = resolve(ROOT, 'src/lib/exception.gen.ts')

// ---------------------------------------------------------------------------
// Minimal YAML parser — handles the simple nested key: "value" structure used
// in docs/exceptions/*.yaml (no arrays, no block scalars, no anchors needed).
// ---------------------------------------------------------------------------
function parseYaml(content) {
  const result = {}
  const stack = [{ obj: result, indent: -1 }]

  for (const raw of content.split('\n')) {
    const line = raw.replace(/\r$/, '')
    if (!line.trim() || line.trim().startsWith('#')) continue

    const indent = line.search(/\S/)
    const trimmed = line.trim()
    const colonIdx = trimmed.indexOf(':')
    if (colonIdx === -1) continue

    const key = trimmed.slice(0, colonIdx).trim()
    const rest = trimmed.slice(colonIdx + 1).trim()

    while (stack.length > 1 && stack[stack.length - 1].indent >= indent)
      stack.pop()

    const parent = stack[stack.length - 1].obj

    if (rest === '') {
      parent[key] = {}
      stack.push({ obj: parent[key], indent })
    }
    else {
      parent[key] = rest.replace(/^["']|["']$/g, '')
    }
  }

  return result
}

// toCamel — mirrors the Go helper: snake_case → TitleCase
function toCamel(s) {
  return s
    .replace(/-/g, '_')
    .split('_')
    .map(p => p.charAt(0).toUpperCase() + p.slice(1))
    .join('')
}

// recursiveParse — mirrors the Go recursiveParse: walks nested YAML,
// concatenates CamelCase keys, and collects leaf { name, value } pairs.
function recursiveParse(prefix, raw, items) {
  if (raw !== null && typeof raw === 'object') {
    for (const [key, val] of Object.entries(raw))
      recursiveParse(prefix + toCamel(key), val, items)
  }
  else if (typeof raw === 'string' || typeof raw === 'number') {
    items.push({ name: prefix, value: String(raw) })
  }
}

// ---------------------------------------------------------------------------
// Chinese message table
// Keys follow the same CamelCase convention as the flattened constant names,
// but with the leading file-root prefix stripped (e.g. "CommonError" → key).
// Add entries here whenever new errors are added to the YAML files.
// ---------------------------------------------------------------------------
const ZH = {
  // common.yaml  (prefix "Common" stripped)
  Success: '成功',
  ErrorInvalidInput: '请求参数无效',
  ErrorUnauthorized: '未授权，请重新登录',
  ErrorInternal: '服务器内部错误',
  ErrorPermissionDenied: '权限不足',
  ErrorUuidParseFailed: 'UUID 解析失败',
  ErrorDatabase: '数据库错误',
  ErrorMissingUserId: '缺少用户 ID',
  ErrorUserNotFound: '用户不存在',

  // specific.yaml — auth.redirect
  AuthRedirectTokenInvalid: '认证重定向：令牌无效',
  AuthRedirectClientNotFound: '认证重定向：客户端不存在',
  AuthRedirectUriMismatch: '认证重定向：回调地址不匹配',
  AuthRedirectInvalidUri: '认证重定向：回调地址无效',

  // specific.yaml — auth.magic
  AuthMagicTurnstileFailed: '魔法链接：人机验证失败',
  AuthMagicCodeGenFailed: '魔法链接：验证码生成失败',
  AuthMagicInvalidExternalUrl: '魔法链接：外部链接无效',
  AuthMagicInvalidEmailConfig: '魔法链接：邮件配置错误',

  // specific.yaml — auth.token
  AuthTokenInvalidToken: '认证令牌：令牌无效',
  AuthTokenGenFailed: '认证令牌：生成失败',

  // specific.yaml — auth.refresh
  AuthRefreshInvalidToken: '刷新令牌：令牌无效',
  AuthRefreshRenewFailed: '刷新令牌：续期失败',

  // specific.yaml — auth.exchange
  AuthExchangeGetUserIdFailed: '授权换取：获取用户 ID 失败',
  AuthExchangeCodeGenFailed: '授权换取：验证码生成失败',
  AuthExchangeInvalidRedirectUri: '授权换取：重定向地址无效',

  // specific.yaml — user.list
  UserListMeilisearchFailed: '用户列表：搜索服务异常',

  // specific.yaml — event.info
  EventInfoNotFound: '活动信息：活动不存在',

  // specific.yaml — event.checkin
  EventCheckinGenCodeFailed: '活动签到：生成签到码失败',

  // specific.yaml — event.checkin_query
  EventCheckinQueryRecordNotFound: '活动签到查询：记录不存在',

  // specific.yaml — api.version (middleware)
  ApiVersionNotFound: 'API 版本：接口不存在',
}

function zh(key) {
  return ZH[key] ?? key
}

// ---------------------------------------------------------------------------
// Load & flatten all definition files
// ---------------------------------------------------------------------------
const FILES = ['status', 'service', 'endpoint', 'middleware', 'types', 'common', 'specific']
const allConstants = {}

for (const name of FILES) {
  const raw = parseYaml(readFileSync(resolve(DOCS, `${name}.yaml`), 'utf-8'))
  const items = []
  recursiveParse('', raw, items)
  for (const { name: k, value: v } of items) allConstants[k] = v
}

// ---------------------------------------------------------------------------
// Build common errors dict — keyed by 5-char original code
// ---------------------------------------------------------------------------
const commonRaw = parseYaml(readFileSync(resolve(DOCS, 'common.yaml'), 'utf-8'))
const commonErrors = {}

function flattenCommon(obj, camelPrefix) {
  for (const [k, v] of Object.entries(obj)) {
    const camel = camelPrefix + toCamel(k)
    if (typeof v === 'string') {
      const code = v.padStart(5, '0')
      // Strip the top-level root "Common" to match ZH keys
      const zhKey = camel.replace(/^Common/, '')
      commonErrors[code] = zh(zhKey)
    }
    else if (typeof v === 'object') {
      flattenCommon(v, camel)
    }
  }
}
flattenCommon(commonRaw, '')

// ---------------------------------------------------------------------------
// Build specific errors dict — keyed by 12-char suffix (endpoint+service+type+original)
// ---------------------------------------------------------------------------
const specificErrors = {}
const specificRaw = parseYaml(readFileSync(resolve(DOCS, 'specific.yaml'), 'utf-8'))
const middlewareEndpointCode = String(allConstants['EndpointMiddlewareService'] ?? '01').padStart(3, '0')

for (const [svcKey, endpoints] of Object.entries(specificRaw)) {
  for (const [epKey, errors] of Object.entries(endpoints)) {
    const svcConst = 'Service' + toCamel(svcKey)
    let serviceCode = allConstants[svcConst]
    let endpointCode

    if (serviceCode) {
      // Regular service endpoint
      const epConst = 'Endpoint' + toCamel(svcKey) + 'Service' + toCamel(epKey)
      const epRaw = allConstants[epConst]
      if (!epRaw) { console.warn(`[warn] Missing endpoint constant: ${epConst}`); continue }
      endpointCode = epRaw.padStart(3, '0')
    }
    else {
      // Middleware — look up MiddlewareService<SvcKey><EpKey>
      const mwConst = 'MiddlewareService' + toCamel(svcKey) + toCamel(epKey)
      serviceCode = allConstants[mwConst]
      if (!serviceCode) { console.warn(`[warn] Missing middleware constant: ${mwConst}`); continue }
      endpointCode = middlewareEndpointCode
    }

    const typeCode = allConstants['TypeSpecific'] ?? '0'

    for (const [errKey, originalRaw] of Object.entries(errors)) {
      const original = String(originalRaw).padStart(5, '0')
      const suffix12 = `${endpointCode}${serviceCode}${typeCode}${original}`

      if (suffix12.length !== 12) {
        console.warn(`[warn] Bad key length ${svcKey}.${epKey}.${errKey}: "${suffix12}"`)
        continue
      }

      // Build the ZH lookup key: Service + Endpoint + Error (all TitleCase)
      const zhKey = toCamel(svcKey) + toCamel(epKey) + toCamel(errKey)
      specificErrors[suffix12] = zh(zhKey)
    }
  }
}

// ---------------------------------------------------------------------------
// Emit index.gen.ts
// ---------------------------------------------------------------------------
function renderRecord(obj) {
  return Object.entries(obj)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `  '${k}': '${v}',`)
    .join('\n')
}

const src = `\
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
${renderRecord(commonErrors)}
}

/**
 * Specific errors — keyed by 12-char suffix (positions 1–12, status excluded).
 * Status is part of the HTTP response layer and not included in the key.
 */
export const SPECIFIC_ERRORS: Record<string, string> = {
${renderRecord(specificErrors)}
}

/**
 * Resolve a Chinese error message from a 13-char backend error code.
 * Returns \`undefined\` when the code is unrecognised.
 */
export function getErrorMessage(code: string): string | undefined {
  if (code.length !== 13) return undefined
  return code[7] === '1'
    ? COMMON_ERRORS[code.slice(8)]
    : SPECIFIC_ERRORS[code.slice(1)]
}
`

mkdirSync(resolve(ROOT, 'src/lib'), { recursive: true })
writeFileSync(OUT, src, 'utf-8')

console.log(`Generated: src/lib/exception.gen.ts`)
console.log(`  ${Object.keys(commonErrors).length} common errors`)
console.log(`  ${Object.keys(specificErrors).length} specific errors`)
