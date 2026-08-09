import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * F8-4 / F9-3：全局 404 兜底（拿不到路由参数，只做通用承接）。
 * 品牌化 + 转化钩子：把迷路流量引向「现场做一份简历」。
 */
export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <FileQuestion className="size-10 text-muted-foreground" aria-hidden />
      <p className="mt-5 text-5xl font-black tabular-nums tracking-tight">
        404
      </p>
      <h1 className="mt-3 text-xl font-bold">这一页没通过首筛</h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
        你要找的页面不存在，或者链接敲错了门。来都来了——不如花 6
        秒，现场给你的简历做个体检？
      </p>
      <div className="mt-6 flex items-center gap-2">
        <Button asChild>
          <Link href="/dashboard">现场做一份简历</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/">回首页</Link>
        </Button>
      </div>
    </div>
  );
}
