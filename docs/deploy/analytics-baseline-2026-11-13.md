# 2026-11-13 统计口径修正与新基线

## 历史参照（不可视为纯生产用户）

2026-11-13 在已登录百度统计后台读取，站点 resume.esaylab.com：

| 时间范围 | PV | UV | IP | 跳出率 | 平均访问时长 |
|---|---:|---:|---:|---:|---|
| 2026-10-15 至 2026-11-13（当天未结束） | 205 | 126 | 93 | 76.30% | 00:04:48 |
| 2026-11-07 至 2026-11-13（当天未结束） | 24 | 18 | 17 | 73.68% | 00:03:29 |

前一范围受访页面含至少 30 PV 本地开发流量，亦有其他域名，不能直接推算真实用户数、
转化和留存。来源网站表有 Bing、豆包，搜索引擎报表却为 0；不可将来源网站 PV 等同于
搜索自然流量。历史记录保留作参照，不删除、不混入新口径对比。

## 新口径

- 仅 production 构建且浏览器 origin 恰好为 https://resume.esaylab.com 时启用。
- 自动化浏览器（navigator.webdriver）、Do Not Track、带查询参数或 hash 的访问不统计。
- 百度统计仅覆盖白名单公开内容页。关闭自动 PV 与点击采集，手动上报公开 pathname。
- 简历列表、编辑器、设置、分享与隐私检查页不加载百度脚本。公开与应用使用不同根文档，
  跨界导航完整卸载旧页面，包括第三方脚本的定时器和全局状态。
- 同源公开页计数使用同一环境限制，隐私说明页仅有固定分类计数，不含正文或本地信息。
- 新 Nginx 访问日志只记录固定分类、时间、状态、耗时，不记录 IP、UA、路径、查询或 Referer。
  仅 POST 的有效分类记录；带 X-Easy-Resume-Audit 头的运维探测不计数。
- 独立日志放在 /var/log/nginx/easy-resume/，避免系统 nginx 的 *.log 规则重复处理；每日轮转，
  压缩，rotate 14 + maxage 14。历史旧日志继续由原规则自然到期。
- 错误日志仅用于故障排查，可能含请求上下文，亦保留最多 14 天；不用于流量画像。

## 基线与复盘

新基线从本次部署验收完成的时间开始，准确时间与 commit、CI、artifact 摘要写入本地
`docs/handoff/` 发布记录。首次完整 7 天窗口从基线后的次日 00:00（北京时间）起算；当日为不完整日。
发布当日不能宣称已获得完整周基线。

百度统计记录公开内容页 PV/UV、来源与受访页面；同源日志仅交叉核对分类访问计数，
不提供 UV、跨会话留存或产品漏斗。广告拦截、禁用 JS、DNT、自动化过滤以及网络失败，
都会造成统计与服务器请求量不同。用户自己的普通浏览器测试仍可能计入；测试时使用
自动化浏览器、DNT，或带 ?audit=1 的 URL。不要用历史 205 PV 直接评价本次发布成效。

服务器只读聚合（替换为 release 记录中的实际基线时间）：

```bash
python3 /opt/easy-resume/ops/traffic-baseline.py --since '<ISO8601 baseline>'
```

每周同一时间记录：完整日期范围、公开页 PV/UV、来源网站、重点入口页与抓取异常；
渠道归因在数据足够前保留“未知”，不为凑报表强行解释。站长平台索引、展现和点击
独立记录，百度统计无搜索流量不代表没有收录。

本次不新增简历应用行为画像或转化事件。产品漏斗需要单独确定最小采集范围与用户告知，
再实施；当前不会把“没有事件数据”解释成“用户没有完成导出”。

---

## 2026-12 修订：工作台纯计数匿名事件统计口径

上述 2026-11-13 基线中“暂不新增工作台事件统计”的约束，已于 2026-12 经产品负责人明确批准修订。在继续保持**工作台不加载任何第三方统计脚本（如百度统计）**的前提下，新增同源、零正文、零 PII、可随时关闭的**工作台纯计数匿名事件统计**，用于衡量核心功能使用与导出/分享闭环，替代无数据盲猜。

### 采集范围（严格白名单）

接口 `POST /api/events` 仅接受 JSON 请求体 `{ "event": "<白名单事件名>" }`，其余字段一律忽略或拒绝。允许的事件固定为以下 11 项：

1. `resume_created`：新建简历
2. `resume_imported`：导入旧简历（PDF / 文本 / JSON / JSON Resume / LinkedIn）
3. `checkup_viewed`：查看本地体检面板或报告
4. `screening_run`：配置个人 API 密钥后运行真实 5 种招聘视角首筛
5. `screening_preview`：无密钥状态下查看首筛效果预览（未调用模型）
6. `share_created`：主动创建脱敏分享链接
7. `export_pdf`：导出 PDF
8. `export_docx`：导出 Word（DOCX）
9. `export_json`：导出 JSON 备份
10. `export_md`：导出 Markdown
11. `returning_day_active`：跨自然日回访工作台（仅基于本机日期比较触发当日一次计数，无跨设备 ID）

### 隐私与数据最小化红线

- **零正文与零 PII**：严禁采集、传输或存储任何简历正文、文档名、姓名、联系方式、目标公司/岗位文本、模型提示词或输出结果。
- **零用户标识与零画像**：服务端不读取、不记录 IP、User-Agent、Cookie、Referer 或任何设备/账号指纹；不做单人行为路径追踪。
- **存储形态**：在 `SHARE_DB_PATH` 指向的 release 外 SQLite 数据库中建立汇总表 `workspace_event_counts(day TEXT, event TEXT, count INTEGER, PRIMARY KEY(day, event))`，仅对 `(日期, 事件名)` 原子累加整数 `count`。`GET /api/events` 仅返回不含个人数据的日/累计汇总计数。
- **环境与探测过滤**：遵循浏览器 Do Not Track（DNT）与 `navigator.webdriver` 自动化检测过滤；带 `X-Easy-Resume-Audit` 请求头的运维与验收请求一律不计入统计。

### 用户控制与透明度公示

- **随时可关闭**：在本地设置（`analyticsEnabled`，默认开启）与 `/settings`、`/privacy` 页面均提供显式开关；关闭后工作台不再发出任何 `/api/events` 请求。
- **隐私页公示与检查器留痕**：`/privacy` 页面完整公示上述 11 项事件的名称与中文含义；每次事件上报或因开关/DNT 跳过均记录到本地隐私检查器（保留最近 20 条记录），用户可随时核对实际发出的载荷。

### 复盘口径说明

- 工作台纯计数仅反映开启统计且未被 DNT/广告拦截屏蔽的聚合使用次数，无法拆解唯一用户数（UV）或单人转化漏斗；复盘时将其与公开页百度统计、站长平台数据分开核对，不混算、不外推。

---

## 2026-12-14 修订：公开工具转化与白名单渠道归类扩展（共 26 项）

在严格维持**零正文、零 PII、零 IP/UA、零原始 URL/Referer、可一键关闭**隐私红线的前提下，将 `/api/events` 白名单由 11 项扩展至 **26 项**（全部公示于 `/privacy` 与 `/settings`），用于打通公开页到工作台的转化漏斗观测，并支持每日自动化复盘：

1. **核心工作台操作（原有 11 项）**：`resume_created`、`resume_imported`、`checkup_viewed`、`screening_run`、`screening_preview`、`share_created`、`export_pdf`、`export_docx`、`export_json`、`export_md`、`returning_day_active`。
2. **公开免费工具与转化事件（新增 7 项）**：`workspace_entered`（每会话进入工作台计 1 次）、`tool_score_checked`、`tool_card_downloaded`、`tool_ats_checked`、`tool_jd_matched`、`tool_photo_exported`、`mobile_send_to_pc`。
3. **白名单渠道来源归类（新增 8 项，每会话首访计 1 次，不上传原始网址或搜索词）**：`src_baidu`、`src_bing`、`src_google`、`src_ai_search`、`src_xhs`、`src_zhihu`、`src_bilibili`、`src_community`。

同时将 `publicPageViewKey()` 的动态路径校验收紧为严格小写 kebab-case（`^[a-z0-9]+(?:-[a-z0-9]+)*$`），拦截类似 `/resume-examples/operations)` 的非法 404 路径污染百度统计与同源计数。

---

## 2026-12-14 修订（二）：全站接入 PostHog EU 同源反代与编辑器漏斗补齐（共 38 项白名单事件）

在保留中文公开页百度统计（不进入工作台与英文站）和同源 `/api/events` 计数的基础上，新增全站 **PostHog EU（经本站 `/_ph` Nginx 同源反代）** 产品行为与漏斗统计，覆盖 `resume.esaylab.com` 与 `en.esaylab.com` 的公开页及工作台：

1. **同源反代与隐私边界**：
   - Nginx 在中英文双站均挂载 `/_ph/static/`（转发至 `https://eu-assets.i.posthog.com/static/`）与 `/_ph/`（转发至 `https://eu.i.posthog.com/`），透传 `X-Real-IP` / `X-Forwarded-For` 以还原国内与海外访客地区。
   - PostHog SDK 随前端构建打包，禁用 `autocapture`、禁用录屏（`disable_session_recording: true`）、禁用外部脚本拉取（`disable_external_dependency_loading: true`）、禁用自动 PV。
   - 页面上报仅发送脱敏路径（`/editor/<id>` 归一化为 `/editor`，`/r/<code>` 归一化为 `/r/[code]`，不带查询参数与原始 referrer）；与 `/settings` 统计开关及 DNT 实时联动。
2. **新增 7 项编辑器深度行为与停留里程碑事件（同步写入 `/api/events` 白名单与 `/privacy` 清单）**：
   - `editor_opened`、`editor_first_edit`、`editor_saved`、`editor_stay_1m`、`editor_stay_5m`、`editor_stay_15m`、`editor_exported_session`。
   - PostHog 额外接收 `export_completed`（含 `format: pdf|docx|json|md`）与 `editor_engagement`（前台可见有效停留秒数 `visible_seconds`、`segment_seconds` 及分档 `bucket`）。
3. **修复漏报**：补齐 `HomeClient.tsx` 中通过 `?example=`、`?from=try`、`?template=` 自动建稿与复制简历时的 `resume_created` 上报，以及英文站编辑器的编辑、保存、JSON 导出与停留时长追踪。
