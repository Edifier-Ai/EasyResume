# Easy Resume · 生产部署手册（VPS）

生产形态：自建 VPS，systemd 守护 Next standalone（`server.js`，端口 3010，仅监听 127.0.0.1），
Nginx 终止 TLS 并反代到 `https://resume.esaylab.com`。替代早期 PRD 的「Cloudflare Workers + KV」
方案——VPS 单机自包含，无外部服务依赖。

## 组成

| 文件 | 用途 |
|------|------|
| `easy-resume.service` | systemd 单元：以 `easy-resume` 用户跑 standalone，注入端口 / `SHARE_DB_PATH` / `NEXT_PUBLIC_SITE_URL` |
| `resume.esaylab.com.nginx` | Nginx：80 → 443 跳转 + 443 SSL 反代到 `127.0.0.1:3010` |
| `baidu-seo.md` | 百度站长平台验证 + 主动推送脚手架（**未启用**，备案后按文档配 `BAIDU_SITE_VERIFICATION` / `BAIDU_ZZ_TOKEN` 即用） |

## 目录约定（VPS）

```
/opt/easy-resume/
├── current -> releases/<release-id>  # 指向当前版本的软链接
├── releases/          # 按版本保留 standalone 产物，用于原子切换和回滚
├── runtime/bin/node   # Node ≥ 22.5（node:sqlite 需要；建议与构建机同大版本）
└── data/shares.db     # 分享快照 SQLite（数据卷，不随 current 替换而丢）
```

**关键**：`SHARE_DB_PATH` 必须指向 `current/` 之外的持久目录（默认 `./data/shares.db` 相对
WorkingDirectory=current，发版替换 current 会被清掉）。service 里已注入
`/opt/easy-resume/data/shares.db`，确保 `easy-resume` 用户对该目录可写。

## 分享快照持久层（30 天 TTL）

- 实现：`web/src/lib/share-store.ts`，用 Node 内置 `node:sqlite`（WAL）落盘。
- 只存脱敏快照 JSON（不含简历正文）；`expiresAt` 到期后启动清理 + 读取惰性删除。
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

```bash
# 1. 本地构建（保证生产域名进入 canonical / sitemap）
cd web
CI=true NEXT_PUBLIC_SITE_URL=https://resume.esaylab.com pnpm build

# 2. standalone 不会自动携带 public 和静态切片，打包前同步进去
cp -a public .next/standalone/public
mkdir -p .next/standalone/.next
cp -a .next/static .next/standalone/.next/static

# 3. 将 .next/standalone 整体上传到 /opt/easy-resume/releases/<release-id>
#    验证 server.js / public/fonts / .next/static 存在后，再原子切换软链接
sudo ln -sfn /opt/easy-resume/releases/<release-id> /opt/easy-resume/current.next
sudo mv -Tf /opt/easy-resume/current.next /opt/easy-resume/current
sudo systemctl restart easy-resume

# 4. 应用、反代和公网回归
sudo systemctl is-active easy-resume nginx
curl -fsS https://resume.esaylab.com/ >/dev/null
curl -fsS https://resume.esaylab.com/llms.txt >/dev/null
```

切换失败时将 `current` 指回上一个 release 并重启即可；不要在原目录上覆盖文件。

## 发布凭证

每次发布必须保留“Git commit → release 目录”的映射，并在切流后记录：

```bash
git rev-parse HEAD
readlink -f /opt/easy-resume/current
sudo systemctl is-active easy-resume nginx
```

公网 HTTP 200 只能证明用户入口可访问，不能单独证明线上包含某个 commit。当前应用没有公开
release marker，因此需要以服务器上的 `current` 目标、构建 commit 记录和公网验收共同闭环。

## 验证

- `curl -I https://resume.esaylab.com/robots.txt` → 200，且 `Host:`/`Sitemap:` 指向正式域名。
- 分享一条报告 → 重启服务 → 原链接仍可打开（验证 SQLite 落盘不丢）。
- `curl https://resume.esaylab.com/sitemap.xml` → 29 条均 `https://resume.esaylab.com/...`。
