"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Code2, FileText, Globe, Menu, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { GLOBAL_SITE_NAME, SITE_REPO_URL, SITE_URL } from "@/lib/site";
import { cn } from "@/lib/utils";

const EN_NAV_LINKS = [
  { href: "/tools/resume-builder", label: "Resume Builder" },
  { href: "/tools", label: "Free Tools" },
  { href: "/examples", label: "Examples" },
  { href: "/guides", label: "Guides" },
  { href: "/compare/free-resume-builders", label: "Compare" },
] as const;

function stripLocalEn(pathname: string | null): string {
  if (!pathname) return "/";
  if (pathname === "/en") return "/";
  return pathname.startsWith("/en/") ? pathname.slice(3) : pathname;
}

export function EnSiteHeader() {
  const pathname = stripLocalEn(usePathname());
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-border/80 bg-background/85 backdrop-blur-md print:hidden">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-4">
        <Link
          href="/"
          className="flex items-center gap-2 font-semibold tracking-tight text-foreground"
        >
          <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
            <FileText className="size-4" />
          </span>
          <span className="text-sm sm:text-base">{GLOBAL_SITE_NAME}</span>
          <span className="hidden rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground lg:inline-block">
            Local-First · MIT
          </span>
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
          {EN_NAV_LINKS.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== "/tools" && pathname.startsWith(`${item.href}/`));
            return (
              <Button
                key={item.href}
                variant="ghost"
                size="sm"
                asChild
                className={cn(active && "bg-accent text-foreground")}
              >
                <Link href={item.href} prefetch={false}>
                  {item.label}
                </Link>
              </Button>
            );
          })}
          <Button variant="ghost" size="sm" asChild>
            <Link href="/privacy" prefetch={false}>
              <ShieldCheck className="size-4" /> Privacy
            </Link>
          </Button>
          <Button variant="ghost" size="sm" asChild>
            <a href={SITE_URL} hrefLang="zh-CN" title="切换中文站">
              <Globe className="size-3.5" /> 中文
            </a>
          </Button>
          <ThemeToggle />
          <Button size="sm" asChild className="ml-1">
            <Link href="/tools/resume-builder">Build Resume</Link>
          </Button>
        </nav>

        <div className="flex items-center gap-1 md:hidden">
          <ThemeToggle />
          <Button size="sm" asChild>
            <Link href="/tools/resume-builder">Build</Link>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? <X className="size-4" /> : <Menu className="size-4" />}
          </Button>
        </div>
      </div>

      {menuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-border bg-background px-4 py-3 md:hidden"
        >
          <div className="grid gap-1">
            {EN_NAV_LINKS.map((item) => {
              const active =
                pathname === item.href ||
                (item.href !== "/tools" && pathname.startsWith(`${item.href}/`));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={false}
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
              href="/privacy"
              prefetch={false}
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-accent"
            >
              <ShieldCheck className="size-4 text-primary" /> Local-First Privacy
            </Link>
            <a
              href={SITE_URL}
              hrefLang="zh-CN"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-accent"
            >
              <Globe className="size-4 text-primary" /> 中文主站（中国大陆优化）
            </a>
          </div>
        </nav>
      )}
    </header>
  );
}

export function EnSiteFooter() {
  return (
    <footer className="border-t border-border bg-muted/20 print:hidden">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3">
          <div className="flex items-center gap-2 font-semibold text-foreground">
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <FileText className="size-4" />
            </span>
            <span>{GLOBAL_SITE_NAME}</span>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Free, open-source, local-first resume builder and ATS toolkit. No sign-up walls, no
            watermarks, no resume database on our servers.
          </p>
          <div className="flex flex-wrap gap-3 pt-1 text-xs">
            <a
              href={SITE_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
            >
              <Code2 className="size-3.5" /> MIT Open Source
            </a>
            <a
              href={SITE_URL}
              hrefLang="zh-CN"
              className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
            >
              <Globe className="size-3.5" /> 中文站
            </a>
          </div>
        </div>

        <div>
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-foreground">
            Free Local Tools
          </h3>
          <ul className="space-y-2 text-xs text-muted-foreground">
            <li>
              <Link href="/tools/resume-builder" prefetch={false} className="hover:text-foreground">
                ATS Resume Builder (PDF &amp; DOCX)
              </Link>
            </li>
            <li>
              <Link href="/tools/ats-pdf-checker" prefetch={false} className="hover:text-foreground">
                ATS PDF Text-Layer Checker
              </Link>
            </li>
            <li>
              <Link href="/tools/resume-score" prefetch={false} className="hover:text-foreground">
                Instant Resume Score Checker
              </Link>
            </li>
            <li>
              <Link href="/tools/jd-keyword-match" prefetch={false} className="hover:text-foreground">
                Resume Keyword Matcher
              </Link>
            </li>
            <li>
              <Link href="/tools/resume-photo" prefetch={false} className="hover:text-foreground">
                Headshot &amp; Passport Photo Resizer
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-foreground">
            Examples &amp; Guides
          </h3>
          <ul className="space-y-2 text-xs text-muted-foreground">
            <li>
              <Link href="/examples" prefetch={false} className="hover:text-foreground">
                15 Role Resume Examples
              </Link>
            </li>
            <li>
              <Link href="/examples/software-engineer" prefetch={false} className="hover:text-foreground">
                Software Engineer Resume
              </Link>
            </li>
            <li>
              <Link href="/examples/product-manager" prefetch={false} className="hover:text-foreground">
                Product Manager Resume
              </Link>
            </li>
            <li>
              <Link href="/guides" prefetch={false} className="hover:text-foreground">
                ATS &amp; Career Guides
              </Link>
            </li>
            <li>
              <Link href="/guides/pdf-vs-word-resume" prefetch={false} className="hover:text-foreground">
                PDF vs Word (.docx) Resume
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-foreground">
            Comparisons &amp; Trust
          </h3>
          <ul className="space-y-2 text-xs text-muted-foreground">
            <li>
              <Link
                href="/compare/free-resume-builders"
                prefetch={false}
                className="hover:text-foreground"
              >
                Free Resume Builders Compared
              </Link>
            </li>
            <li>
              <Link
                href="/compare/zety-resume-io-alternatives"
                prefetch={false}
                className="hover:text-foreground"
              >
                Zety &amp; Resume.io Free Alternatives
              </Link>
            </li>
            <li>
              <Link href="/privacy" prefetch={false} className="hover:text-foreground">
                Local-First Privacy Architecture
              </Link>
            </li>
            <li>
              <a href="/llms.txt" className="hover:text-foreground">
                llms.txt (AI Search Index)
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-border/70 py-4 text-center text-xs text-muted-foreground">
        Easy Resume · MIT Licensed · Data stays on your device · Zero paywalls
      </div>
    </footer>
  );
}
