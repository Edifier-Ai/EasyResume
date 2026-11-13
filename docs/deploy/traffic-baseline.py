#!/usr/bin/env python3
"""Aggregate only the new content-free public access logs; never export raw logs."""
import argparse
from collections import Counter
from datetime import datetime
import gzip
import json
from pathlib import Path
from zoneinfo import ZoneInfo

parser = argparse.ArgumentParser()
parser.add_argument("--log-dir", default="/var/log/nginx/easy-resume")
parser.add_argument("--since", required=True, help="Deployment baseline timestamp in ISO 8601")
args = parser.parse_args()
since = datetime.fromisoformat(args.since.replace("Z", "+00:00"))
if since.tzinfo is None:
    parser.error("--since must contain a timezone")
counts = Counter()
ignored = 0
for path in sorted(Path(args.log_dir).glob("public-access.log*")):
    opener = gzip.open if path.suffix == ".gz" else open
    with opener(path, "rt", encoding="utf-8") as stream:
        for line in stream:
            try:
                entry = json.loads(line)
                at = datetime.fromisoformat(entry["time"])
                if set(entry) != {"time", "key", "status", "requestTime"}:
                    ignored += 1
                    continue
                if at >= since and entry["status"] == 204:
                    day = at.astimezone(ZoneInfo("Asia/Shanghai")).date().isoformat()
                    counts[(day, entry["key"])] += 1
            except (ValueError, KeyError, TypeError):
                ignored += 1
print(json.dumps({
    "since": args.since, "timezone": "Asia/Shanghai",
    "metric": "public_page_beacons_not_unique_visitors",
    "total": sum(counts.values()), "ignoredLines": ignored,
    "daily": [{"date": day, "category": key, "views": count}
              for (day, key), count in sorted(counts.items())],
}, ensure_ascii=False, indent=2))
