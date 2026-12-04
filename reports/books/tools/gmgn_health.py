"""GMGN health for the valid11 live checks.
Usage: python3 -I gmgn_health.py <dir with newcoins.json + state.json> [since_unix]
Reports per hour: rows, GMGN answered, no answer, median/max wait;
plus every coin refused because GMGN failed AT THE BUY DECISION
(st.fees/top10 == "provider error") and whether its other checks passed.
"""
import json, sys, statistics as S
from datetime import datetime, timezone
from collections import defaultdict

d = sys.argv[1]
since = float(sys.argv[2]) if len(sys.argv) > 2 else 0
R = [r for r in json.load(open(f"{d}/newcoins.json"))["records"] if r["t"] >= since]
g = json.load(open(f"{d}/state.json"))["status"].get("gmgn", {})
hm = lambda t: datetime.fromtimestamp(t, timezone.utc).strftime("%H:%M")

print("GMGN counters since start:", {k: g.get(k) for k in ("calls", "errors", "limited", "banned", "lastErr")},
      "first-look:", g.get("first"), "queue:", g.get("queue"))
by = defaultdict(lambda: {"n": 0, "ok": 0, "noans": 0, "ms": []})
for r in R:
    b = by[datetime.fromtimestamp(r["t"], timezone.utc).strftime("%H:00")]
    b["n"] += 1
    if (r.get("g") or {}).get("answered"): b["ok"] += 1
    if "did not arrive" in (r.get("ev") or "") or "did not arrive" in (r.get("out") or ""): b["noans"] += 1
    if r.get("gmgn_ms"): b["ms"].append(r["gmgn_ms"])
for k in sorted(by):
    b = by[k]
    pct = 100 * b["noans"] / b["n"] if b["n"] else 0
    flag = "  <-- PROBLEM" if pct >= 10 else ""
    print(f"{k} rows {b['n']} answered {b['ok']} no-answer {b['noans']} ({pct:.0f}%) "
          f"wait median {int(S.median(b['ms'])/1000) if b['ms'] else '-'}s max {int(max(b['ms'])/1000) if b['ms'] else '-'}s{flag}")
pe = [r for r in R if "provider error" in ((r.get("st") or {}).get("fees"), (r.get("st") or {}).get("top10"))]
print(f"Refused at the BUY decision because GMGN failed: {len(pe)}")
for r in pe:
    other = {k: v for k, v in (r.get("st") or {}).items() if k not in ("fees", "top10") and v != "pass"}
    print(" ", hm(r["t"]), r.get("sym"), r["mint"][:6], r["book"], f"${round(r['mc'])}",
          "other checks all passed" if not other else f"also failed {other}")
