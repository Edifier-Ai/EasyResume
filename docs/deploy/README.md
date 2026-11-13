# Easy Resume · 生产部署手册（VPS）

生产形态：自建 VPS，systemd 守护 Next standalone（`server.js`，端口 3010，仅监听 127.0.0.1），
Nginx 终止 TLS 并反代到 `https://resume.esaylab.com`。替代早期 PRD 的「Cloudflare Workers + KV」
方案——VPS 单机自包含，无外部服务依赖。

## 组成

| 文件 | 用途 |
|------|------|
| `easy-resume.service` | systemd 单元：以 `easy-resume` 用户跑 standalone，注入端口 / `SHARE_DB_PATH` / `NEXT_PUBLIC_SITE_URL` |
| `resume.esaylab.com.nginx` | Nginx：80 → 443 跳转 + 443 SSL 反代到 `127.0.0.1:3010` |
| `resume.esaylab.com.logrotate` | 站点访问/错误日志每日轮转、压缩且最多保留 14 天 |
| `align-server.sh` | 把线上 Nginx 与 logrotate 对齐到本目录的目标配置：默认只打印差异，`--apply` 时备份、安装、`nginx -t`、reload 并检查 `/api/health`，任一步失败自动回滚 |
| `baidu-seo.md` | 百度站长平台验证 + sitemap 清单校验；HTTP token 推送因链路不安全而禁用 |

## 目录约定（VPS）

```
/opt/easy-resume/
├── current -> releases/<release-id>  # 指向当前版本的软链接
├── releases/          # 按版本保留 standalone 产物，用于原子切换和回滚
├── runtime/bin/node   # Node 24.x（与 web/.node-version 和构建机保持一致）
└── data/shares.db     # 分享快照 SQLite（数据卷，不随 current 替换而丢）
```

**关键**：`SHARE_DB_PATH` 必须指向 `current/` 之外的持久目录（默认 `./data/shares.db` 相对
WorkingDirectory=current，发版替换 current 会被清掉）。service 里已注入
`/opt/easy-resume/data/shares.db`，确保 `easy-resume` 用户对该目录可写。

## 分享快照持久层（30 天 TTL）

- 实现：`web/src/lib/share-store.ts`，用 Node 内置 `node:sqlite`（WAL）落盘。
- 只存脱敏快照 JSON（不含简历正文）；创建、读取和健康检查会节流触发有界批次清理，
  `expiresAt` 到期后完整 payload 会迁移为最小过期墓碑。
- 单进程单机语义：`node:sqlite` 连接为进程内单例。**多实例/水平扩容需换外部存储**
  （如 Postgres / 托管 KV），单机 VPS 不受影响。

## HTTPS（必做）

canonical/OG/sitemap 统一产出 `https://resume.esaylab.com`，不开 TLS 规范 URL 打不开：

```bash
sudo certbot --nginx -d resume.esaylab.com
sudo nginx -t && sudo systemctl reload nginx
```

certbot 会填好 443 server 的证书路径并启用 80→443。续期由 certbot systemd timer 自动完成。

## 发布步骤（概要）

### 1. Windows PowerShell：提交前本地门禁

```powershell
Set-Location web
$releaseStatus = @(git status --porcelain --untracked-files=normal)
if ($releaseStatus.Count -gt 0) { throw "工作树不干净，不能建立 commit → artifact 凭证" }

$releaseSha = (git rev-parse HEAD).Trim()
$env:RELEASE_SHA = $releaseSha
$env:RELEASE_DIRTY = "false"
$env:RELEASE_BUILT_AT = [DateTime]::UtcNow.ToString("o")
$env:CI = "true"
$env:NEXT_PUBLIC_SITE_URL = "https://resume.esaylab.com"
pnpm build
if ($LASTEXITCODE -ne 0) { throw "生产构建失败" }

@(
  ".next/standalone/server.js",
  ".next/standalone/public",
  ".next/standalone/.next/static"
) | ForEach-Object {
  if (-not (Test-Path -LiteralPath $_)) { throw "standalone 产物缺失：$_" }
}

$env:EXPECT_RELEASE_SHA = $releaseSha
$env:EXPECT_RELEASE_DIRTY = "false"
pnpm test:e2e:standalone
if ($LASTEXITCODE -ne 0) { throw "standalone smoke 失败" }
```

Windows 门禁用于尽早发现本机问题，不作为 Linux 生产产物。推送后必须等待 Ubuntu CI 的
`verify` job 成功；它会对同一份 standalone 运行 E2E，再上传名为
`easy-resume-<完整 SHA>` 的 tar、SHA-256 和 manifest。禁止把 Windows `.next/standalone`
通过 ZIP/SFTP 直接作为生产包，避免 NTFS reparse point 在 Linux 上失真。

CI 工件保留 30 天。过期后在 GitHub Actions 的 CI 工作流上点 “Run workflow”（分支选 `main`），
会对当前 `main` HEAD 重新跑完整校验并上传新工件。

### 2. VPS：校验 CI 产物并原子切换（Bash）

从成功的 CI run 下载 `easy-resume-<完整 SHA>` artifact，将其中三个文件上传到 VPS
同一临时目录。release 目录必须使用完整 SHA，且不得覆盖已存在的目录：

```bash
set -euo pipefail
releaseSha='<40-char-commit-sha>'
[[ "$releaseSha" =~ ^[0-9a-f]{40}$ ]] || {
  printf 'invalid release SHA: %s\n' "$releaseSha" >&2
  exit 1
}
archive="easy-resume-${releaseSha}.tar.gz"
releaseDir="/opt/easy-resume/releases/${releaseSha}"

test "$(jq -r '.sha' release-manifest.json)" = "$releaseSha"
test "$(jq -r '.archive' release-manifest.json)" = "$archive"
sha256sum -c "${archive}.sha256"
test ! -e "$releaseDir"

sudo install -d -m 0700 -o easy-resume -g easy-resume /opt/easy-resume/data
sudo install -d -m 0755 -o root -g root "$releaseDir"
sudo tar -xzf "$archive" -C "$releaseDir"
sudo test -f "$releaseDir/server.js"
sudo test -d "$releaseDir/public/fonts"
sudo test -d "$releaseDir/.next/static"
sudo chown -R root:root "$releaseDir"
sudo chmod -R a-w "$releaseDir"

sudo ln -sfn "$releaseDir" /opt/easy-resume/current.next
sudo mv -Tf /opt/easy-resume/current.next /opt/easy-resume/current
sudo systemctl restart easy-resume

# 应用、反代、软链接与公网凭证必须全部硬断言
test "$(readlink -f /opt/easy-resume/current)" = "$releaseDir"
sudo systemctl is-active --quiet easy-resume
sudo systemctl is-active --quiet nginx

curlCommon=(
  --fail --silent --show-error
  --connect-timeout 3 --max-time 10
  --retry 10 --retry-delay 1 --retry-connrefused --retry-max-time 30
)
releaseJson="$(curl "${curlCommon[@]}" https://resume.esaylab.com/release.json)"
healthJson="$(curl "${curlCommon[@]}" https://resume.esaylab.com/api/health)"
printf '%s' "$releaseJson" | jq -e --arg sha "$releaseSha" \
  '.sha == $sha and .dirty == false' >/dev/null
printf '%s' "$healthJson" | jq -e \
  '.status == "ok" and .shareStore == "ok"' >/dev/null
curl "${curlCommon[@]}" https://resume.esaylab.com/llms.txt >/dev/null
```

切换失败时将 `current` 指回上一个 release 并重启即可；不要在原目录上覆盖文件。

## 发布凭证

每次发布必须保留“Git commit → CI artifact → release 目录”的映射，并在切流后记录：

```bash
printf '%s\n' "$releaseSha"
sha256sum "$archive"
readlink -f /opt/easy-resume/current
sudo systemctl is-active easy-resume nginx
curl -fsS https://resume.esaylab.com/release.json
```

`release.json.sha` 必须等于本次构建的完整 commit，且 `release.json.dirty` 必须为 `false`；
`api/health` 必须同时返回
`status=ok`、`shareStore=ok`。公网首页 HTTP 200 仍只能证明入口可访问，不能替代这两个检查和
服务器 `current` 软链接记录。

## 验证

- `curl -I https://resume.esaylab.com/robots.txt` → 200，且 `Host:`/`Sitemap:` 指向正式域名。
- 分享一条报告 → 重启服务 → 原链接仍可打开（验证 SQLite 落盘不丢）。
- `curl https://resume.esaylab.com/sitemap.xml` → 34 条均 `https://resume.esaylab.com/...`。

## 访问日志留存

Nginx access log 仅由 allowlist 内的 `/api/page-view/<固定分类>` beacon 写入，记录固定分类、
状态、耗时与访问时间，不包含 URI、查询串或 Referer；其他路由关闭 access
log。它只用于故障排查和公开页聚合计数。生产机应配置 `logrotate`：每日轮转、压缩、
`rotate 14 + maxage 14`。独立日志路径为 `/var/log/nginx/easy-resume/`，避免系统 nginx 通配规则重复轮转。访问日志不含 IP 或 User-Agent。日志为 `www-data:adm 0640`：Nginx 服务账号负责写入，仅 `adm`
运维组可额外读取。不要对 `/dashboard`、`/editor`、`/settings`、`/r/*` 做行为画像。

```bash
sudo install -m 0644 docs/deploy/resume.esaylab.com.logrotate \
  /etc/logrotate.d/resume.esaylab.com
sudo logrotate -d /etc/logrotate.d/resume.esaylab.com
```


## 统计基线（2026-11-13）

公开页与应用页使用独立根文档，跨界完整重载以卸载第三方统计。正式域名、production、自动化与 DNT 过滤规则以及周复盘口径见 [统计基线](analytics-baseline-2026-11-13.md)。部署日志配置前先创建 `/var/log/nginx/easy-resume`（0750 www-data:adm），运行 `nginx -t` 与全局 `logrotate -d /etc/logrotate.conf`。新配置兼容线上 nginx 1.24，保留证书配置；旧日志交由系统原有轮转自然到期。
## 对齐线上 Nginx 与 logrotate

线上配置若仍是 certbot 早期生成的版本（`client_max_body_size 10m`、全路由 access log），
用脚本对齐到本目录的目标形态。目标配置用 `listen 443 ssl http2`，兼容 Ubuntu 24.04 自带的 nginx 1.24
（`http2 on;` 需要 1.25.1+，在 1.24 上 `nginx -t` 会直接失败）。

```bash
# 把整个 docs/deploy/ 目录传到服务器后
sudo bash docs/deploy/align-server.sh          # 预演，只看差异
sudo bash docs/deploy/align-server.sh --apply  # 备份 → 安装 → nginx -t → reload → 健康检查，失败自动回滚
sudo certbot renew --dry-run                    # 确认续期不受影响
```

## 线上巡检

`.github/workflows/uptime.yml` 每小时从公网检查 `/api/health`、`/release.json` 与首页；
失败时自动开 issue「生产站点健康检查失败」，恢复后自动关闭。也可在 Actions 页面手动运行。
