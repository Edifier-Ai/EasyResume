#!/usr/bin/env bash
# Easy Resume · 把生产服务器的 Nginx 与 logrotate 对齐到仓库目标形态。
#
# 在 VPS 上以 root 运行（先把仓库的 docs/deploy/ 目录传到服务器任意位置）：
#   sudo bash docs/deploy/align-server.sh            # 预演：只打印差异，不改任何文件
#   sudo bash docs/deploy/align-server.sh --apply    # 备份 → 安装 → nginx -t → reload
#
# 失败即回滚：nginx -t 不通过或 reload 后健康检查失败，自动恢复备份并重新 reload。
# 不碰 /opt/easy-resume、证书与 systemd 单元；旧的完整 access log 不会被删除（见末尾提示）。
set -euo pipefail

SITE="resume.esaylab.com"
SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
NGINX_SRC="$SRC_DIR/$SITE.nginx"
LOGROTATE_SRC="$SRC_DIR/$SITE.logrotate"
NGINX_AVAILABLE="/etc/nginx/sites-available/$SITE"
NGINX_ENABLED="/etc/nginx/sites-enabled/$SITE"
LOGROTATE_DST="/etc/logrotate.d/$SITE"
BACKUP_DIR="/root/easy-resume-backups/$(date -u +%Y%m%dT%H%M%SZ)"
APPLY=false

case "${1:-}" in
  --apply) APPLY=true ;;
  "") ;;
  *) echo "用法：$0 [--apply]" >&2; exit 2 ;;
esac

[[ $EUID -eq 0 ]] || { echo "请用 root 运行" >&2; exit 1; }
for f in "$NGINX_SRC" "$LOGROTATE_SRC"; do
  [[ -f "$f" ]] || { echo "缺少 $f（请连同整个 docs/deploy/ 目录一起上传）" >&2; exit 1; }
done
command -v nginx >/dev/null || { echo "未找到 nginx" >&2; exit 1; }
[[ -f "/etc/letsencrypt/live/$SITE/fullchain.pem" ]] || {
  echo "未找到 $SITE 的证书，先确认 certbot 证书路径再对齐" >&2; exit 1;
}

# sites-enabled 里可能是软链接（指向 sites-available）也可能是普通文件。
if [[ -L "$NGINX_ENABLED" ]]; then
  CURRENT_NGINX="$(readlink -f "$NGINX_ENABLED")"
elif [[ -e "$NGINX_ENABLED" ]]; then
  CURRENT_NGINX="$NGINX_ENABLED"
else
  CURRENT_NGINX=""
fi

echo "== Nginx 差异（- 线上 / + 仓库）"
diff -u "${CURRENT_NGINX:-/dev/null}" "$NGINX_SRC" || true
echo
echo "== logrotate 差异（- 线上 / + 仓库）"
diff -u "$LOGROTATE_DST" "$LOGROTATE_SRC" 2>/dev/null || diff -u /dev/null "$LOGROTATE_SRC" || true
echo

if ! $APPLY; then
  echo "预演结束，未修改任何文件。确认差异后加 --apply 执行。"
  exit 0
fi

install -d -m 0700 "$BACKUP_DIR"
[[ -n "$CURRENT_NGINX" ]] && cp -a "$CURRENT_NGINX" "$BACKUP_DIR/nginx.conf"
if [[ -L "$NGINX_ENABLED" ]]; then
  readlink -f "$NGINX_ENABLED" > "$BACKUP_DIR/nginx.enabled-resolved"
  readlink "$NGINX_ENABLED" > "$BACKUP_DIR/nginx.enabled-link"
fi
[[ -f "$LOGROTATE_DST" ]] && cp -a "$LOGROTATE_DST" "$BACKUP_DIR/logrotate.conf"
echo "已备份到 $BACKUP_DIR"

rollback() {
  echo "!! 回滚到备份" >&2
  rm -f "$NGINX_ENABLED"
  if [[ -f "$BACKUP_DIR/nginx.enabled-resolved" && -f "$BACKUP_DIR/nginx.conf" ]]; then
    local resolved_target orig_link
    resolved_target="$(cat "$BACKUP_DIR/nginx.enabled-resolved")"
    orig_link="$(cat "$BACKUP_DIR/nginx.enabled-link")"
    cp -a "$BACKUP_DIR/nginx.conf" "$resolved_target"
    ln -sfn "$orig_link" "$NGINX_ENABLED"
  elif [[ -f "$BACKUP_DIR/nginx.conf" ]]; then
    cp -a "$BACKUP_DIR/nginx.conf" "$NGINX_ENABLED"
  fi
  if [[ -f "$BACKUP_DIR/logrotate.conf" ]]; then
    cp -a "$BACKUP_DIR/logrotate.conf" "$LOGROTATE_DST"
  else
    rm -f "$LOGROTATE_DST"
  fi
  nginx -t && systemctl reload nginx || true
}

install -d -m 0755 /var/www/certbot
install -d -m 0750 -o www-data -g adm /var/log/nginx/easy-resume
install -m 0644 "$NGINX_SRC" "$NGINX_AVAILABLE"
ln -sfn "$NGINX_AVAILABLE" "$NGINX_ENABLED"
install -m 0644 "$LOGROTATE_SRC" "$LOGROTATE_DST"

if ! nginx -t || ! logrotate -d /etc/logrotate.conf; then
  rollback
  exit 1
fi
if ! systemctl reload nginx; then
  rollback
  echo "nginx reload 失败，已回滚" >&2
  exit 1
fi

ok=false
for _ in $(seq 1 10); do
  if curl -fsS --max-time 5 "https://$SITE/api/health" | grep -q '"status":"ok"'; then
    ok=true
    break
  fi
  sleep 1
done
if ! $ok; then
  rollback
  echo "reload 后 /api/health 未恢复，已回滚" >&2
  exit 1
fi

logrotate -d "$LOGROTATE_DST" >/dev/null 2>&1 || { echo "logrotate -d 校验失败，请检查 $LOGROTATE_DST" >&2; }

echo "== 对齐完成"
echo "- HTTP→HTTPS：$(curl -s -o /dev/null -w '%{http_code}' "http://$SITE/")（期望 301）"
echo "- 健康检查：$(curl -fsS "https://$SITE/api/health")"
echo
echo "建议接着做："
echo "1. certbot renew --dry-run   # 确认证书续期不受新配置影响"
echo "2. 旧的 /var/log/nginx/access.log* 里含完整 URI 与 Referer；按隐私口径可删除，"
echo "   或等 14 天自然轮转。新配置仅把固定公开页分类写入 /var/log/nginx/easy-resume/public-access.log。"
echo "回滚：备份在 $BACKUP_DIR"
