"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Brand } from "@/components/shared/Brand";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/resume-builder", label: "简历制作" },
  { href: "/resume-templates", label: "模板库" },
  { href: "/resume-examples", label: "简历范文" },
  { href: "/guides", label: "写作指南" },
  { href: "/ai-resume-review", label: "简历体检" },
] as const;

/**
 * 公开站共享顶栏（含移动端折叠菜单）。
 * 挂载于 (site)/layout.tsx，使首页与全部 33 个公开内容页拥有一致导航与回首页/进工作台入口。
 */
export function SiteHeader() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur print:hidden">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-4">
        <Brand />

        {/* 桌面端导航 */}
        <nav aria-label="主导航" className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((item) => {
            const active =
              pathname === item.href ||
              Boolean(pathname?.startsWith(`${item.href}/`));
            return (
              <Button
                key={item.href}
                variant="ghost"
                size="sm"
                asChild
                className={cn(active && "bg-accent text-foreground")}
              >
                <Link href={item.href}>{item.label}</Link>
              </Button>
            );
          })}
          <Button variant="ghost" size="sm" asChild>
            <Link href="/privacy">
              <ShieldCheck className="size-4" /> 隐私
            </Link>
          </Button>
          <ThemeToggle />
          <Button size="sm" asChild className="ml-1">
            <Link href="/dashboard">进入工作台</Link>
          </Button>
        </nav>

        {/* 移动端右侧操作 + 折叠按钮 */}
        <div className="flex items-center gap-1 md:hidden">
          <ThemeToggle />
          <Button size="sm" asChild>
            <Link href="/dashboard">开始制作</Link>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label={menuOpen ? "关闭导航菜单" : "打开导航菜单"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? <X className="size-4" /> : <Menu className="size-4" />}
          </Button>
        </div>
      </div>

      {/* 移动端折叠抽屉菜单 */}
      {menuOpen && (
        <nav
          aria-label="移动端导航"
          className="border-t border-border bg-background px-4 py-3 md:hidden"
        >
          <div className="grid gap-1">
            {NAV_LINKS.map((item) => {
              const active =
                pathname === item.href ||
                Boolean(pathname?.startsWith(`${item.href}/`));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className={cn(
                    "rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-accent",
                    active ? "bg-accent text-foreground" : "text-muted-foreground"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
            <Link
              href="/ats-resume-check"
              onClick={() => setMenuOpen(false)}
              className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent"
            >
              ATS 简历检查
            </Link>
            <Link
              href="/privacy"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent"
            >
              <ShieldCheck className="size-4 text-primary" /> 隐私政策与自查
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
