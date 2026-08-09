# Easy Resume · 生产部署手册（VPS）

生产形态：自建 VPS，systemd 守护 Next standalone（`server.js`，端口 3010，仅监听 127.0.0.1），
Nginx 终止 TLS 并反代到 `https://resume.easylab.com`。替代早期 PRD 的「Cloudflare Workers + KV」
方案——VPS 单机自包含，无外部服务依赖。

## 组成

| 文件 | 用途 |
|------|------|
| `easy-resume.service` | systemd 单元：以 `easy-resume` 用户跑 standalone，注入端口 / `SHARE_DB_PATH` / `NEXT_PUBLIC_SITE_URL` |
| `resume.easylab.com.nginx` | Nginx：80 → 443 跳转 + 443 SSL 反代到 `127.0.0.1:3010` |

## 目录约定（VPS）

```
/opt/easy-resume/
├── current/           # standalone 产物（server.js 等），每次发布整体替换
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

canonical/OG/sitemap 统一产出 `https://resume.easylab.com`，不开 TLS 规范 URL 打不开：

```bash
sudo certbot --nginx -d resume.easylab.com
sudo nginx -t && sudo systemctl reload nginx
```

certbot 会填好 443 server 的证书路径并启用 80→443。续期由 certbot systemd timer 自动完成。

## 发布步骤（概要）

```bash
# 本地构建 standalone
cd web && pnpm build
# 产物在 web/.next/standalone（含 server.js + 裁剪后的 node_modules）
# 上传并替换 /opt/easy-resume/current，然后：
sudo systemctl restart easy-resume
curl -I https://resume.easylab.com   # 应 200
```

## 验证

- `curl -I https://resume.easylab.com/robots.txt` → 200，且 `Host:`/`Sitemap:` 指向正式域名。
- 分享一条报告 → 重启服务 → 原链接仍可打开（验证 SQLite 落盘不丢）。
- `curl https://resume.easylab.com/sitemap.xml` → 29 条均 `https://resume.easylab.com/...`。
