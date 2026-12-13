"use client";

import { useEffect, useState } from "react";
import { CloudOff } from "lucide-react";

/**
 * F8-5：全局断网横幅。
 * 监听浏览器 online/offline 事件 + navigator.onLine；断网时提示
 * 「离线模式：编辑和体检正常，首筛/分享需联网」。
 *
 * 初始状态固定 false（服务端渲染不渲染横幅），挂载后再读取真实网络状态，
 * 避免 hydration 不一致。
 */
export function OfflineBanner() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  if (!offline) return null;

  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 bg-warning px-4 py-1.5 text-center text-xs font-medium text-warning-foreground"
    >
      <CloudOff className="size-3.5 shrink-0" aria-hidden />
      <span>当前处于离线状态：简历编辑与本地体检正常可用，AI 功能与分享需联网</span>
    </div>
  );
}
