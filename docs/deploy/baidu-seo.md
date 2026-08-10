# 百度 SEO：站长平台验证 + 主动推送（状态：未启用）

百度爬虫对新站慢且保守，sitemap 提交后往往要数周才抓取；**主动推送**（普通收录
API）可以在内容发布/更新当天把 URL 直接推给百度，是天级配额内效率最高的收录手段。
本仓库已备好全部代码脚手架——**默认不启用、密钥位留空**，完成备案并拿到站长平台
token 后按本文档填两个环境变量即可用。

## 前置条件（硬性，缺了推送只会报错）

1. **域名已完成 ICP 备案**。百度对未备案站点基本不给收录与推送配额——这是启用
   本篇一切功能的前提，未备案前请勿配置 token。
2. **站点在国内可正常访问**：`data.zz.baidu.com` 推送接口与站点本身都需要国内
   网络可达（VPS 在境内/有国内加速即可，脚本在 VPS 上跑天然满足）。
3. 已在[百度搜索资源平台](https://ziyuan.baidu.com)注册账号（需实名）。

## 启用步骤

### 1. 添加并验证站点

1. 登录百度搜索资源平台 →「用户中心 → 站点管理 → 添加网站」，填
   `https://resume.esaylab.com`（协议头与域名必须和线上完全一致，HTTPS 站需勾选
   HTTPS 认证）。
2. 验证方式选 **HTML 标签验证**，拿到形如
   `<meta name="baidu-site-verification" content="codeva-xxxx" />` 的 content 值。
3. 把该值配到环境变量 `BAIDU_SITE_VERIFICATION`（见下方 systemd 配置），重新发版/
   重启后，根 layout 会自动输出该 meta（`web/src/app/layout.tsx` 的
   `verification.other` 占位；**未配置时不渲染任何标签**）。
4. 回站长平台点「完成验证」。验证通过后该 meta 需**长期保留**，撤掉会导致已
   验证站点失效。

### 2. 获取主动推送 token

站点验证通过后：「搜索服务 → 普通收录 → 资源提交 → 主动推送」，页面会给出接口
调用地址，形如：

```
http://data.zz.baidu.com/urls?site=https://resume.esaylab.com&token=XXXXXXXX
```

其中 `token=` 后的字符串即推送密钥。token 与站点域名绑定，**换域名要重新验证
站点并换 token**。

### 3. 配置环境变量（systemd）

编辑 `/etc/systemd/system/easy-resume.service`（或按本仓库
`docs/deploy/easy-resume.service` 的口径维护），在 `[Service]` 段追加：

```ini
# 百度站长平台（docs/deploy/baidu-seo.md；备案 + 站点验证通过后启用）
Environment=BAIDU_SITE_VERIFICATION=codeva-xxxxxxxxxxxxxxxx
Environment=BAIDU_ZZ_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
# 可选：推送接口 site 参数，默认 https://resume.esaylab.com，一般不用设
# Environment=BAIDU_ZZ_SITE=https://resume.esaylab.com
```

然后：

```bash
sudo systemctl daemon-reload
sudo systemctl restart easy-resume
```

注意：`BAIDU_ZZ_TOKEN` 只需对**运行推送脚本的进程**可见。脚本在 VPS 上手动/cron
跑时继承 shell 环境即可，不放 systemd 也行（如 `~/.bashrc` 或 cron 行内注入），
放 service 里是为了口径统一。密钥不要提交进 git。

### 4. 推送

在 VPS 的部署目录（`/opt/easy-resume/current`，即 standalone 产物）或本地仓库
`web/` 下运行：

```bash
# 先干跑，确认 URL 清单无误（不需要 token）
pnpm baidu:push:dry        # 等价于 node scripts/baidu-push.mjs --dry-run

# 实际推送
pnpm baidu:push            # 等价于 node scripts/baidu-push.mjs
```

成功回执形如 `推送成功：29 条，当日剩余配额 remain=999971`。

URL 清单来自**线上 sitemap.xml**（默认抓取 `https://resume.esaylab.com/sitemap.xml`），
与 `src/app/sitemap.ts` 是同一份 SSOT 的产物——只含公开获客页，私密页
（/dashboard /editor /settings /r）本来就不在 sitemap 里，不会被误推。离线或未
部署时可用本地 sitemap：

```bash
node scripts/baidu-push.mjs --dry-run --sitemap .next/server/app/sitemap.xml.body
```

未配置 `BAIDU_ZZ_TOKEN` 时脚本打印提示并正常退出（退出码 0），不会报错崩溃——
便于先把 cron 挂上、备案后再补 token。

### 5. 定时推送（cron 示例）

主动推送是天级配额，内容稳定后每日一次足够；也可挂到发版脚本里发布后即时推：

```cron
# 每天 06:30 推送全量公开 URL（token 在行内注入，或全局环境已配置则省略）
30 6 * * * cd /opt/easy-resume/current && BAIDU_ZZ_TOKEN=xxxx node scripts/baidu-push.mjs >> /var/log/easy-resume-baidu-push.log 2>&1
```

注意：standalone 产物不含 `scripts/`，在 VPS 上跑脚本需把
`web/scripts/baidu-push.mjs` 一并上传（零依赖、Node ≥ 18，直接用运行时那棵
`runtime/bin/node` 跑即可）；本地 `web/` 下跑则无此问题。

## 配额与回执说明

- 接口：`POST http://data.zz.baidu.com/urls?site=SITE&token=TOKEN`，body 为纯文本、
  每行一个 URL，单次最多 2000 条（本站 29 条远低于上限）。
- 成功返回 `{"success":N,"remain":M}`：N 为本次受理条数，M 为**当日剩余配额**。
  配额量级由站点质量与备案/认证状态决定（新站通常每天数百到数千条）。
- 失败返回 `{"error":code,"message":"..."}`，脚本会原样打印。常见：
  - `site error` / `empty site`：token 与 site 不匹配，或站点未验证；
  - `over quota`：当日配额用完，明天再推；
  - `internal error` / 验签类错误：多为未备案或站点状态异常。
- 重复推送同一 URL 不扣额外效果，但会占配额——内容没变不必反复推。

## 与现有 SEO 基座的关系

- 本功能只**加速收录**，不改变索引边界：robots.ts 不 disallow 私密页、私密页靠
  页面级 `noindex`，sitemap 只收公开页——这些口径不变，推送清单 = sitemap 清单。
- canonical/OG 早已统一 `https://resume.esaylab.com`，推送的 URL 与 canonical
  一致，不会产生重复 URL 分散权重。
- 百度统计（hm.baidu.com）已在根 layout 接入，与本篇的站长平台/主动推送相互
  独立，不需要额外配置。
