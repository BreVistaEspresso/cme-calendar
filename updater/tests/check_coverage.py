#!/usr/bin/env python3
"""Coverage check. Decides whether a monthly run is COMPLETE or PARTIAL. Never edits data.
Usage: python3 -I check_coverage.py <Data dir> YYYY-MM-DD [--out <markdown file>]
Exit: 0 = COMPLETE, 3 = PARTIAL (safe data may still be published, but the run must be reported as PARTIAL), 2 = bad input."""
import csv, sys, datetime as dt, os
if len(sys.argv) < 3: sys.exit(2)
D, T = sys.argv[1], dt.date.fromisoformat(sys.argv[2])
rd = lambda f: [{k: (v or "").strip() for k, v in r.items()} for r in csv.DictReader(open(os.path.join(D, f), encoding="utf-8-sig", newline=""))]
day = lambda s: dt.date.fromisoformat(s) if s else None
ev, wl, log = rd("events.csv"), rd("society_watchlist.csv"), rd("discovery_log.csv")
NEAR, FRESH, TARGET, QUARTER = 60, 60, 0.80, 100   # days ahead; days since verified; share; days between sweeps
why, out = [], []

# 1. discovery rotation: Jan/Apr/Jul/Oct = A, Feb/May/Aug/Nov = B, Mar/Jun/Sep/Dec = C
group = "CAB"[T.month % 3]
due = [r["Specialty"] for r in log if r["Group"] == group and not (day(r["Last_Swept"]) and (T - day(r["Last_Swept"])).days < 28)]
old = [r["Specialty"] for r in log if r["Group"] != group and day(r["Last_Swept"]) and (T - day(r["Last_Swept"])).days > QUARTER]
never = [r["Specialty"] for r in log if r["Group"] != group and not r["Last_Swept"]]
unlogged = sorted({e["Specialty"] for e in ev} - {r["Specialty"] for r in log})
if due: why.append(f"discovery not done for {len(due)} of this month's specialties")
if old: why.append(f"{len(old)} other specialties are overdue for discovery")
if unlogged: why.append("specialties missing from the discovery rotation: " + ", ".join(unlogged))
out += [f"- This month's discovery group: {group}. Still due: {', '.join(due) or 'none'}", f"- Overdue from other groups: {', '.join(old) or 'none'}", f"- Not yet swept since logging began (due in their own month): {len(never)}"]

# 2. freshness of what people will book next
near = [e for e in ev if e["Start_Date"] and T <= day(e["Start_Date"]) <= T + dt.timedelta(NEAR)]
fresh = [e for e in near if day(e["Verified_On"]) and (T - day(e["Verified_On"])).days <= FRESH]
share = len(fresh) / len(near) if near else 1
if share < TARGET: why.append(f"only {len(fresh)} of {len(near)} events in the next {NEAR} days were checked in the last {FRESH} days (target {TARGET:.0%})")
out.append(f"- Events starting within {NEAR} days checked in the last {FRESH} days: {len(fresh)}/{len(near)} ({share:.0%}; target {TARGET:.0%})")

# 3. society checklist: each needs an upcoming meeting, or a gap check with a note inside the last quarter
gaps, open_gaps, later = [], [], []
mine = {r["Specialty"] for r in log if r["Group"] == group}
for w in wl:
    ids = [i for i in w["Series_ID"].split(";") if i]
    up = [e for e in ev if e["Series_ID"] in ids and (day(e["End_Date"] or e["Start_Date"]) >= T if e["Start_Date"] else e["Status"] != "Completed")]
    if up: continue
    ok = day(w["Gap_Checked_On"]) and (T - day(w["Gap_Checked_On"])).days <= QUARTER and w["Gap_Note"]
    (gaps if ok else open_gaps if w["Specialty"] in mine else later).append(w)
if open_gaps: why.append(f"{len(open_gaps)} checklist societies in this month's specialties have no upcoming meeting and no recent gap check")
out.append(f"- Society checklist: {len(wl)} societies, {len(wl) - len(gaps) - len(open_gaps) - len(later)} with an upcoming meeting, {len(gaps)} gaps explained, {len(open_gaps)} gaps due this month, {len(later)} due in their own month")
out += [f"    - OPEN: {w['Society']} ({w['Acronym']}), {w['Specialty']}" for w in open_gaps]
out += [f"    - later: {w['Society']} ({w['Acronym']}), {w['Specialty']}" for w in later]

res = "PARTIAL" if why else "COMPLETE"
text = f"RUN STATUS: {res}\n" + "".join(f"- Reason: {x}\n" for x in why) + "\nCoverage detail\n" + "\n".join(out) + "\n"
print(text)
if "--out" in sys.argv: open(sys.argv[sys.argv.index("--out") + 1], "w", encoding="utf-8").write(text)
sys.exit(3 if why else 0)
