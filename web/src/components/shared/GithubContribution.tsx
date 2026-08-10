"use client";

import { useEffect, useState } from "react";

/**
 * GitHub 贡献图（对齐 Magic Resume 的 Github 贡献模块）。
 * Local First：token 仅存浏览器本地，直连 api.github.com，不经任何服务端。
 */

export type ContributionWeeks = number[][]; // weeks × days(0-6) 的贡献数

interface ContributionResult {
  key: string;
  weeks: ContributionWeeks | null;
  failed: boolean;
}

const QUERY = `query($username: String!, $from: DateTime!) {
  user(login: $username) {
    contributionsCollection(from: $from) {
      contributionCalendar {
        weeks { contributionDays { contributionCount } }
      }
    }
  }
}`;

export async function fetchGithubContributions(
  token: string,
  username: string
): Promise<ContributionWeeks | null> {
  if (!token.trim() || !username.trim()) return null;
  const from = new Date();
  from.setFullYear(from.getFullYear() - 1);
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token.trim()}`,
    },
    body: JSON.stringify({
      query: QUERY,
      variables: { username: username.trim(), from: from.toISOString() },
    }),
  });
  if (!res.ok) return null;
  const json = await res.json();
  const weeks = json?.data?.user?.contributionsCollection?.contributionCalendar
    ?.weeks as { contributionDays: { contributionCount: number }[] }[] | undefined;
  if (!weeks) return null;
  return weeks.map((w) => w.contributionDays.map((d) => d.contributionCount));
}

function levelColor(count: number, accent: string): string {
  if (count <= 0) return "rgba(128,128,128,0.18)";
  if (count < 3) return `${accent}55`;
  if (count < 6) return `${accent}99`;
  return accent;
}

export function GithubContribution({
  token,
  username,
  accent = "#2563eb",
}: {
  token: string;
  username: string;
  accent?: string;
}) {
  const requestKey = `${token}\u0000${username}`;
  const [result, setResult] = useState<ContributionResult>({
    key: requestKey,
    weeks: null,
    failed: false,
  });

  useEffect(() => {
    let alive = true;
    fetchGithubContributions(token, username)
      .then((w) => {
        if (!alive) return;
        setResult({ key: requestKey, weeks: w, failed: !w });
      })
      .catch(() => {
        if (alive) setResult({ key: requestKey, weeks: null, failed: true });
      });
    return () => {
      alive = false;
    };
  }, [requestKey, token, username]);

  const current = result.key === requestKey ? result : null;

  if (!username.trim()) return null;
  if (current?.failed)
    return (
      <p className="text-xs opacity-70">
        GitHub 贡献图加载失败，请检查 token 与用户名
      </p>
    );
  if (!current?.weeks)
    return <p className="text-xs opacity-70">GitHub 贡献图加载中…</p>;

  return (
    <div
      className="flex gap-[3px]"
      title="近一年 GitHub 贡献"
      style={{ maxWidth: "100%", overflow: "hidden" }}
    >
      {current.weeks.map((week, wi) => (
        <div key={wi} className="flex flex-col gap-[3px]">
          {week.map((count, di) => (
            <span
              key={di}
              style={{
                width: 8,
                height: 8,
                borderRadius: 2,
                backgroundColor: levelColor(count, accent),
              }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
