# E2E 测试套件设计

**日期**: 2026-03-27
**项目**: cms-client
**目标**: 为整个 CMS 活动管理平台设计覆盖所有用户类别和使用路径的 E2E 测试套件

---

## 一、技术选型

| 项目 | 决策 |
|------|------|
| 框架 | Cypress |
| 后端 | Docker Compose 启动的隔离容器（前端 + 后端 + 数据库） |
| 测试数据 | SQL dump 导入，每次 CI 运行使用全新干净数据库 |
| 覆盖深度 | Happy path + 关键错误态（权限拒绝、表单验证） |
| CI/CD | CI 自动运行（每次 push） |

---

## 二、认证绕过方案

开发环境的 magic link 认证流程可通过拦截网络响应自动完成，无需真实邮件：

```ts
// cypress/support/commands.ts
Cypress.Commands.add('login', (email: string) => {
  cy.visit('/app/authorize')
  cy.intercept('POST', '/app/api/v1/auth/magic').as('magicLink')
  cy.get('[data-testid="email-input"]').type(email)
  cy.get('[data-testid="submit-btn"]').click()
  cy.wait('@magicLink').then(({ response }) => {
    const uri = response.body.data.uri
    cy.visit(uri)
  })
  cy.url().should('include', '/app/')
})
```

---

## 三、测试账号

文件：`cypress/fixtures/test-accounts.json`

| 角色 | 权限等级 | 邮箱 |
|------|---------|------|
| 普通用户 | Lv10 | `e2e-normal@test.local` |
| 签到管理员 | Lv20 | `e2e-checkin@test.local` |
| 活动主办方 | Lv30 | `e2e-holder@test.local` |
| 官方管理员 | Lv40 | `e2e-admin@test.local` |
| 系统管理员 | Lv50 | `e2e-sysadmin@test.local` |

每个测试文件的 `beforeEach` 使用 `cy.login(accounts.roleName)` 以对应账号登录。

---

## 四、目录结构

```
cypress/
  e2e/
    auth/
      login.cy.ts
    normal-user/
      dashboard.cy.ts
      event-browse.cy.ts
      kyc-flow.cy.ts
      agenda-submit.cy.ts
      profile.cy.ts
      permissions.cy.ts
    checkin-manager/
      checkin-scanner.cy.ts
    event-holder/
      event-management.cy.ts
      attendance.cy.ts
      agenda-review.cy.ts
      event-stats.cy.ts
    official-admin/
      event-management.cy.ts
      user-management.cy.ts
      global-stats.cy.ts
    system-admin/
      permissions.cy.ts
  support/
    commands.ts
    e2e.ts
  fixtures/
    test-accounts.json
```

---

## 五、测试用例清单

### 5.1 认证（auth/login.cy.ts）

| # | 测试用例 | 类型 |
|---|---------|------|
| 1 | 未登录访问 `/app/` → 重定向到 `/app/authorize` | Happy path |
| 2 | 输入有效邮箱提交 → 显示"链接已发送"确认页 | Happy path |
| 3 | Magic link 完成登录 → 重定向到 Dashboard | Happy path |
| 4 | 已登录再访问 `/app/authorize` → 重定向到 Dashboard | Happy path |
| 5 | 提交空邮箱 → 表单验证报错 | 错误态 |
| 6 | 提交非法格式邮箱 → 格式错误提示 | 错误态 |

---

### 5.2 普通用户 Lv10（beforeEach: e2e-normal@test.local）

#### dashboard.cy.ts

| # | 测试用例 | 类型 |
|---|---------|------|
| 7 | Dashboard 显示当前用户昵称和个人资料完成度进度条 | Happy path |
| 8 | 已加入活动显示在"即将到来"列表中 | Happy path |
| 9 | 未加入任何活动时显示空状态 | 错误态 |

#### event-browse.cy.ts

| # | 测试用例 | 类型 |
|---|---------|------|
| 10 | 活动列表加载，显示活动卡片（名称、日期、类型 badge） | Happy path |
| 11 | 切换"已加入" tab → 只显示已加入活动 | Happy path |
| 12 | 滚动到底部触发下一页加载（无限滚动） | Happy path |
| 13 | 点击活动卡片 → 进入详情页，显示活动信息、介绍、sidebar | Happy path |
| 14 | 未加入活动时详情页不显示"参会指南"和"我的议程"区块 | 错误态 |
| 15 | 未设置昵称时点击"加入活动" → 弹出"请先填写昵称"拦截弹窗，"去填写"跳转到 Profile | 错误态 |
| 16 | 设置昵称后点击无 KYC 活动"加入" → 确认弹窗 → 成功 toast，按钮状态更新 | Happy path |
| 17 | 已加入活动活动未开始时"签到"按钮 disabled，显示"未到签到时间" | 错误态 |
| 18 | 活动进行中点击"签到" → 弹出 QR 码弹窗，显示 6 位签到码 | Happy path |

#### kyc-flow.cy.ts

| # | 测试用例 | 类型 |
|---|---------|------|
| 19 | 点击需要 KYC 的活动"加入" → 弹出隐私说明界面（Stage 1） | Happy path |
| 20 | 点击"下一步" → 进入验证方式选择（Stage 2），选择"身份证"→ 出现姓名+身份证号表单 | Happy path |
| 21 | 选择"护照" → 出现护照号码表单（9 位） | Happy path |
| 22 | 提交身份证表单（姓名不足 2 位）→ 内联报错，不提交 | 错误态 |
| 23 | 提交身份证表单（身份证号非 18 位）→ 内联报错，不提交 | 错误态 |
| 24 | 提交有效身份证信息 → 进入 pending 状态，显示等待界面（Stage 3） | Happy path |
| 25 | KYC 认证成功 → Stage 4 显示"已完成身份认证"，点"完成"关闭弹窗 | Happy path |
| 26 | 关闭 KYC 弹窗后重新打开 → 状态已重置回 Stage 1（Zustand store 已清除） | 错误态 |

#### agenda-submit.cy.ts

| # | 测试用例 | 类型 |
|---|---------|------|
| 27 | 活动详情页（已加入、未开始、议程未发布）显示"提交议程"按钮 | Happy path |
| 28 | 提交有效议程（名称+描述）→ 成功 toast，出现在"我的议程"列表，状态"待审核" | Happy path |
| 29 | 提交空名称议程 → 报错"请填写名称"，不提交 | 错误态 |
| 30 | 编辑"待审核"状态的议程 → 修改内容保存，列表刷新 | Happy path |
| 31 | 已有 5 个待审核议程时"提交议程"按钮 disabled，显示"您已提交 5 个待审核议程" | 错误态 |
| 32 | 议程已发布后"提交议程"按钮 disabled，显示"议程已发布，无法再提交" | 错误态 |

#### profile.cy.ts

| # | 测试用例 | 类型 |
|---|---------|------|
| 33 | 点击侧边栏"个人资料" → 进入自己的 Profile 页，显示昵称、邮箱、头像 | Happy path |
| 34 | 点击编辑 → 修改昵称和副标题 → 保存 → 显示新昵称 | Happy path |
| 35 | 修改昵称为空字符串 → 报错"昵称不能为空"，不提交 | 错误态 |
| 36 | 填写非法头像 URL → 报错"Invalid URL"，不提交 | 错误态 |
| 37 | 开启 Bio 编辑器 → 输入 Markdown → 保存 → 切换到预览模式显示渲染结果 | Happy path |
| 38 | 访问他人 Profile 页 → 显示对方资料，无编辑按钮 | Happy path |

#### permissions.cy.ts

| # | 测试用例 | 类型 |
|---|---------|------|
| 39 | 侧边栏不显示"活动管理"、"用户管理"、"全局统计"菜单项 | 错误态 |
| 40 | 直接访问 `/app/admin/events` → 被重定向或显示无权限 | 错误态 |
| 41 | 直接访问 `/app/admin/users` → 被重定向或显示无权限 | 错误态 |
| 42 | 直接访问 `/app/admin/stats` → 被重定向或显示无权限 | 错误态 |
| 43 | 侧边栏不显示签到扫码入口 | 错误态 |

---

### 5.3 签到管理员 Lv20（beforeEach: e2e-checkin@test.local）

#### checkin-scanner.cy.ts

| # | 测试用例 | 类型 |
|---|---------|------|
| 44 | 侧边栏显示签到扫码入口，点击打开扫码弹窗 | Happy path |
| 45 | 手动输入 6 位签到码 → 提交 → 成功 toast | Happy path |
| 46 | 输入不足 6 位不自动提交，输满 6 位自动提交 | Happy path |
| 47 | 输入无效签到码 → API 返回错误 → 错误 toast | 错误态 |

---

### 5.4 活动主办方 Lv30（beforeEach: e2e-holder@test.local）

#### event-management.cy.ts

| # | 测试用例 | 类型 |
|---|---------|------|
| 48 | 侧边栏显示"活动管理"，点击进入活动列表 | Happy path |
| 49 | 活动列表显示分页和排序控件，点击列头切换排序方向 | Happy path |
| 50 | 点击"新建活动" → 进入创建表单；活动类型选择器 disabled（强制 Party） | Happy path |
| 51 | 填写完整表单（名称、时间、配额）→ 提交创建 → 成功 toast，跳转编辑页 | Happy path |
| 52 | 提交空名称 → 报错"请填写名称" | 错误态 |
| 53 | 结束时间早于开始时间 → 报错"结束时间必须晚于开始时间" | 错误态 |
| 54 | 编辑现有活动 → 类型和 KYC 显示为只读 badge，不可修改 | Happy path |
| 55 | 修改活动名称并保存 → 成功 toast，列表数据刷新 | Happy path |
| 56 | 活动列表无删除按钮（Lv30 不能删除） | 错误态 |

#### attendance.cy.ts

| # | 测试用例 | 类型 |
|---|---------|------|
| 57 | 点击出席图标进入出席名单，显示参与者列表（头像、用户名、加入时间、签到时间） | Happy path |
| 58 | KYC 活动显示"KYC 类型"列，非 KYC 活动不显示该列 | Happy path |
| 59 | 搜索用户名 → 列表实时过滤 | Happy path |
| 60 | 点击 KYC 信息按钮 → 弹窗显示 KYC 详情 JSON | Happy path |
| 61 | 点击列头排序 → 列表重新排序 | Happy path |
| 62 | 分页：点击下一页加载更多 | Happy path |

#### agenda-review.cy.ts

| # | 测试用例 | 类型 |
|---|---------|------|
| 63 | 议程列表显示所有提案及状态 badge | Happy path |
| 64 | 点击"通过" → badge 变为"已通过"，显示"排期"按钮 | Happy path |
| 65 | 点击"驳回" → badge 变为"已驳回" | Happy path |
| 66 | 点击"排期" → 展开时间表单，输入有效时间范围 → 保存成功 | Happy path |
| 67 | 排期结束时间早于开始时间 → 报错"结束时间必须晚于开始时间" | 错误态 |
| 68 | 排期时间超出活动范围 → 报错"时间必须在活动范围内" | 错误态 |
| 69 | 排期与已有议程时间冲突 → 报错"与「XXX」时间冲突" | 错误态 |
| 70 | 编辑议程名称和描述 → 保存成功 | Happy path |

#### event-stats.cy.ts

| # | 测试用例 | 类型 |
|---|---------|------|
| 71 | 点击统计图标进入活动统计页，显示报名人数、签到人数、签到率 | Happy path |
| 72 | 有 KYC 的活动显示 KYC 通过率卡片 | Happy path |
| 73 | 显示议程提交数量 | Happy path |

---

### 5.5 官方管理员 Lv40（beforeEach: e2e-admin@test.local）

#### event-management.cy.ts

| # | 测试用例 | 类型 |
|---|---------|------|
| 74 | 活动列表显示类型过滤 tab（全部/Official/Party） | Happy path |
| 75 | 创建活动时类型选择器可用，可选 Official | Happy path |
| 76 | 活动列表每行显示删除按钮，点击 → 确认弹窗 → 确认删除 → 列表刷新 | Happy path |
| 77 | 取消删除确认 → 活动未删除 | 错误态 |

#### user-management.cy.ts

| # | 测试用例 | 类型 |
|---|---------|------|
| 78 | 侧边栏显示"用户管理"，点击进入用户列表 | Happy path |
| 79 | 用户列表显示头像、用户名、邮箱、权限 badge | Happy path |
| 80 | 权限等级下拉过滤 → 列表只显示对应等级用户 | Happy path |
| 81 | 点击列头排序用户列表 | Happy path |
| 82 | 点击"编辑权限" → 弹窗显示当前等级，下拉只显示 Lv0~30 可选 | Happy path |
| 83 | 将用户从 Lv10 改为 Lv30 → 提交 → 成功 toast，列表更新 | Happy path |
| 84 | 权限未更改时"确认修改"按钮 disabled | 错误态 |
| 85 | 尝试编辑 Lv40 用户 → 编辑按钮 disabled（Lv40 不能编辑同级） | 错误态 |
| 86 | 自己（当前登录用户）的编辑权限按钮 disabled | 错误态 |

#### global-stats.cy.ts

| # | 测试用例 | 类型 |
|---|---------|------|
| 87 | 侧边栏显示"全局统计"，点击进入，显示总用户数 | Happy path |
| 88 | 显示权限等级分布柱状图 | Happy path |
| 89 | 显示活动报名 vs 签到对比柱状图 | Happy path |

---

### 5.6 系统管理员 Lv50（beforeEach: e2e-sysadmin@test.local）

#### permissions.cy.ts

| # | 测试用例 | 类型 |
|---|---------|------|
| 90 | 编辑权限弹窗下拉显示 Lv0~50 全部可选项（含 Lv40、Lv50） | Happy path |
| 91 | 将 Lv40 用户提升为 Lv50 → 提交成功 | Happy path |
| 92 | 当前唯一 Lv50 用户的编辑按钮 disabled（防止降级最后一个 Lv50） | 错误态 |

---

## 六、统计

| 维度 | 数量 |
|------|------|
| 总测试用例 | 92 |
| Happy path | 57 |
| 错误态 | 35 |
| 覆盖权限等级 | 5（Lv10/20/30/40/50） |
| 覆盖功能模块 | 12 |

---

## 七、预置测试数据（SQL Dump）

所有测试数据通过 SQL dump 在 CI 启动时导入干净数据库。dump 文件存放于 `cypress/fixtures/seed.sql`，包含以下数据：

### 测试账号（同第三节）

5 个固定账号，密码/magic link 机制不变。

### 测试活动

| 数据项 | 说明 | 用于测试 |
|--------|------|---------|
| `e2e-event-normal` | 无 KYC、议程未发布、开始时间为未来 | #10-16, #27-32 |
| `e2e-event-kyc` | 开启 KYC、议程未发布 | #19-26 |
| `e2e-event-ongoing` | 无 KYC、`start_time = NOW() - 1h`、`end_time = NOW() + 23h` | #17-18 |
| `e2e-event-agenda-published` | 议程已发布 | #32 |
| `e2e-event-for-admin` | 由 e2e-holder 管理，含出席记录、KYC 数据和多条议程提案（含已排期的冲突前置数据） | #57-73 |

> **关键点**：`e2e-event-ongoing` 的时间使用 SQL 相对表达式（`NOW() - INTERVAL '1 hour'`）写入 dump，而非固定时间戳，确保每次 CI 运行时活动始终处于"进行中"状态。
>
> **dump 维护**：当测试数据结构需要变更时，在本地修改数据后通过 `pg_dump`（或对应数据库工具）重新导出 `seed.sql` 并提交。

---

## 八、实现注意事项

1. **`data-testid` 属性**：现有代码中无 `data-testid`，实现时需在关键元素上补充
2. **Docker Compose 结构**：需要一个 `docker-compose.e2e.yml`，包含前端（dev 模式）、后端、数据库三个服务，数据库启动后自动导入 `seed.sql`
3. **KYC pending 轮询**：测试中需要 mock 或等待真实 KYC 服务响应
4. **无限滚动**：使用 `cy.scrollTo('bottom')` 触发
5. **图表断言**：SVG 图表只需断言容器存在，不必验证具体数值
6. **签到码轮询**：测试中需在签到码展示期间模拟签到完成（通过另一账号 API 调用提交签到）
7. **排期冲突测试**：`e2e-event-for-admin` 的 SQL dump 中已预置一条已排期议程作为冲突数据
