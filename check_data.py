#!/usr/bin/env python3
"""Check scoped_rewards data files (the per-participant CSVs DataPipe saves).

Usage:  python3 check_data.py [--blind] FILE.csv [MORE.csv ...]   (or a folder of CSVs)

--blind: only report whether each file is complete and correct, plus timing (session length,
time per part, timeouts, lottery flags). Leaves out accuracy, points, RT and questionnaire
answers, so files can be checked during data collection without looking at results.

For each file it checks that the learning-task data is internally consistent with the design
(sequence, reward levels, noise, chosen fields, points, feedback screens) and that the
questionnaire scores are right, then prints a short summary. Exits with status 1 if any check
fails. Standard library only. See AGENTS.md ("Data columns") for what each column means.
"""
import csv
import json
import re
import statistics as st
import sys
from collections import Counter

# must match exp.js
PAYOFF_LEVELS = {
    1: [[11, 7], [6, 10], [9, 5], [4, 8], [7, 3], [2, 6]],
    2: [[7, 11], [10, 6], [5, 9], [8, 4], [3, 7], [6, 2]],
}
SEQUENCE = (
    "ff ab cd ef aa bc de af cc bd ae cf dd be ac df bb ce ad bf ee "
    "aa dc ef ba dd ce fb da ee cf db ea ff cb de fa cc eb df ca bb "
    "dd ef bc ad ee fb ca ed bb fc ea bd cc fa eb cd ff ba ec fd aa "
    "bb ce af db cc ea fd cb aa ef cd ab ff ed ca fb ee ad cf eb dd "
    "cc eb fd ac ee bf da ec ff bd ea fc dd ba ef dc bb fa ed bc aa"
).split()
BLOCK_SIZE, PENALTY, FAS_REVERSED = 21, 5, (4, 10)
EMAIL = re.compile(r"[^@\s\"]+@[^@\s\"]+\.[A-Za-z]{2,}")
KNOWN_EMAILS = {"pstill@bu.edu"}  # the researcher's address in the consent text


def load(path):
    with open(path, newline="") as f:
        return [{k: (None if v in ("", "null") else v) for k, v in r.items()} for r in csv.DictReader(f)]


def check(path):
    rows = load(path)
    errs = Counter()
    info = []
    first = rows[0]
    group = int(first["group"])
    info.append(f"pid {first['pid']} ({first['pid_source']}), group {group}, image set {first['image_set']}, "
                f"{len(rows)} rows, {float(rows[-1]['time_elapsed']) / 60000:.1f} min")

    # the email must never be in the main data file
    hits = [k for r in rows for k, v in r.items()
            if v and any(e not in KNOWN_EMAILS for e in EMAIL.findall(v))]
    if hits:
        errs[f"email address found in columns {sorted(set(hits))}"] += len(hits)

    pre = next((r for r in rows if r["trial_part"] == "preload"), None)
    if pre is None:  # e.g. a ?qonly test file: questionnaires and end screen only
        info.append("no learning task in this file (questionnaires-only test run?); skipped")
        return errs, info, {"total": None, "start": None, "task": None, "after": None, "quiz_attempts": 0}
    stim = {s["letter"]: s for s in json.loads(pre["stim_map"])}
    for s in stim.values():
        if PAYOFF_LEVELS[group][s["level"]] != [s["imm_base"], s["del_base"]]:
            errs["stim_map level vs group payoffs"] += 1

    ch = [r for r in rows if r["trial_part"] == "learn_choice"]
    fb = [r for r in rows if r["trial_part"] == "learn_feedback"]
    if len(ch) != len(SEQUENCE) or len(fb) != len(SEQUENCE):
        errs[f"expected {len(SEQUENCE)} choice and feedback rows, got {len(ch)} / {len(fb)}"] += 1

    noise, total, prev = Counter(), 0, None
    for i, (r, f) in enumerate(zip(ch, fb)):
        if int(r["learn_trial"]) != i + 1 or int(f["learn_trial"]) != i + 1:
            errs["trial order"] += 1
        if int(r["learn_block"]) != i // BLOCK_SIZE + 1:
            errs["block number"] += 1
        if sorted(r["left_stim"] + r["right_stim"]) != sorted(SEQUENCE[i]):
            errs["pair differs from SEQUENCE"] += 1
        for side in ("left", "right"):
            m = stim[r[f"{side}_stim"]]
            if r[f"{side}_image"] != m["image"] or r[f"{side}_type"] != m["type"]:
                errs["image/type vs stim_map"] += 1
            if (int(r[f"{side}_imm_base"]), int(r[f"{side}_del_base"])) != (m["imm_base"], m["del_base"]):
                errs["base rewards vs stim_map"] += 1
            if int(r[f"{side}_total_base"]) != m["imm_base"] + m["del_base"]:
                errs["total_base"] += 1
            for c in ("imm", "del"):
                n = int(r[f"{side}_{c}_noise"])
                noise[n] += 1
                if int(r[f"{side}_{c}"]) != int(r[f"{side}_{c}_base"]) + n:
                    errs["shown != base + noise"] += 1

        L, R = int(r["left_total_base"]), int(r["right_total_base"])
        better = None if L == R else ("left" if L > R else "right")
        if r["better_side"] != better:
            errs["better_side"] += 1
        if r["left_stim"] == r["right_stim"]:
            ptype = "same"
        elif r["left_type"] == r["right_type"]:
            ptype = f"both_{r['left_type']}"
        else:
            ptype = "congruent" if r[f"{better}_type"] == "desc" else "incongruent"
        if r["pair_type"] != ptype:
            errs["pair_type"] += 1

        side, timed_out = r["chosen_side"], r["timed_out"] == "true"
        if timed_out:
            if side != r["random_side"] or r["response"] is not None or r["rt"] is not None:
                errs["timeout row"] += 1
        elif r["response"] != side or r["rt"] is None:
            errs["response / rt"] += 1
        for c in ("stim", "image", "type", "imm", "del", "total_base"):
            if r[f"chosen_{c}"] != r[f"{side}_{c}"]:
                errs[f"chosen_{c}"] += 1
        if int(r["chose_left"]) != (side == "left"):
            errs["chose_left"] += 1
        if better is None:
            if r["chose_better"] is not None:
                errs["chose_better should be empty"] += 1
        elif int(r["chose_better"]) != (side == better):
            errs["chose_better"] += 1
        penalty = PENALTY if timed_out else 0
        if int(r["penalty"]) != penalty or int(r["points"]) != int(r["chosen_imm"]) + int(r["chosen_del"]) - penalty:
            errs["points"] += 1
        total += int(r["points"])
        if int(r["total_points"]) != total:
            errs["total_points"] += 1

        if f["fb_top_image"] != r["chosen_image"] or int(f["fb_top_points"]) != int(r["chosen_imm"]):
            errs["feedback top"] += 1
        if prev is None:
            if f["fb_bottom_points"] is not None or not f["fb_bottom_image"].endswith("blank.png"):
                errs["feedback bottom, trial 1"] += 1
        elif f["fb_bottom_image"] != prev["chosen_image"] or int(f["fb_bottom_points"]) != int(prev["chosen_del"]):
            errs["feedback bottom"] += 1
        prev = r

    for i in range(len(ch)):
        for j in (1, 2):
            if i + j < len(ch) and set(ch[i]["left_stim"] + ch[i]["right_stim"]) & set(ch[i + j]["left_stim"] + ch[i + j]["right_stim"]):
                errs["a circle reappears within 2 trials"] += 1
    if len(set(noise.values())) > 1:
        errs[f"noise not balanced {dict(noise)}"] += 1

    end = next((r for r in rows if r["trial_part"] == "task_end"), None)
    if end is None:
        errs["no task_end row"] += 1
    else:
        if int(end["total_points"]) != total:
            errs["task_end total_points"] += 1
        if end.get("response") is not None and "lottery_entered" in end:
            errs["task_end still has a response (could hold the email)"] += 1
        if end.get("lottery_entered") == "1" and end.get("lottery_saved") != "1":
            errs[f"lottery entry NOT saved (error: {end.get('lottery_save_error') or 'not recorded'})"] += 1

    # questionnaires
    q = {r["q_page"]: r for r in rows if r["trial_part"] == "questionnaire"}
    if "fas" in q:
        r = q["fas"]
        expect = sum((8 - int(r[f"fas_{i}"])) if i in FAS_REVERSED else int(r[f"fas_{i}"]) for i in range(1, 11))
        if int(r["fas_total"]) != expect:
            errs["fas_total"] += 1
    for when in ("night", "month"):
        r = q.get(f"sleep_{when}")
        if r:
            m = st.mean(int(r[f"sleep_{when}_{k}"]) for k in ("amount", "rested", "quality"))
            if abs(float(r[f"sleep_{when}_mean"]) - m) > 1e-9:
                errs[f"sleep_{when}_mean"] += 1
    missing = [p for p in ("rof_pre", "rof_post", "fas", "sleep_night", "sleep_month") if p not in q]
    if missing:
        info.append(f"questionnaire pages missing: {missing} (expected in files from before they were added)")

    # timing: minutes from the start to the end of each part
    def at(part, last=False):
        rs = [r for r in rows if r["trial_part"] == part]
        return float(rs[-1 if last else 0]["time_elapsed"]) / 60000 if rs else None
    t_consent, t_start = at("consent"), at("task_start")
    t_task_end = float(ch[-1]["time_elapsed"]) / 60000 if ch else None
    t_end = float(rows[-1]["time_elapsed"]) / 60000
    parts = []
    if t_consent is not None and t_start is not None:
        parts.append(f"start to task {t_start:.1f}")
    if t_start is not None and t_task_end is not None:
        parts.append(f"task {t_task_end - t_start:.1f}")
    if t_task_end is not None:
        parts.append(f"after task {t_end - t_task_end:.1f}")
    quiz = [r for r in rows if r["trial_part"] == "quiz"]
    timing = {"total": t_end, "start": t_start, "task": (t_task_end - t_start) if t_start is not None and t_task_end is not None else None,
              "after": (t_end - t_task_end) if t_task_end is not None else None, "quiz_attempts": len(quiz)}
    info.append(f"minutes: total {t_end:.1f} ({', '.join(parts)}); quiz attempts {len(quiz)}")

    if BLIND:
        info.append(f"timeouts {sum(r['timed_out'] == 'true' for r in ch)}")
        if end is not None and "lottery_entered" in end:
            info.append(f"lottery_entered {end['lottery_entered']}, lottery_saved {end['lottery_saved']}")
        return errs, info, timing

    # summary
    resp = [r for r in ch if r["timed_out"] != "true"]
    rts = [float(r["rt"]) for r in resp]
    acc = lambda rs: st.mean(int(r["chose_better"]) for r in rs) if rs else float("nan")
    info.append(f"timeouts {len(ch) - len(resp)}; total points {total}; chose left {st.mean(int(r['chose_left']) for r in ch):.0%}")
    if rts:
        info.append(f"RT (ms) median {st.median(rts):.0f}, range {min(rts):.0f}-{max(rts):.0f}")
    scored = [r for r in resp if r["chose_better"] is not None]
    info.append("accuracy " + f"{acc(scored):.0%}; by block " +
                " ".join(f"{acc([r for r in scored if int(r['learn_block']) == b]):.0%}" for b in range(1, 6)))
    info.append("accuracy by pair type: " + ", ".join(
        f"{p} {acc([r for r in scored if r['pair_type'] == p]):.0%} (n={len([r for r in scored if r['pair_type'] == p])})"
        for p in ("congruent", "incongruent", "both_asc", "both_desc")))
    rof = {k: v for p in ("rof_pre", "rof_post") if p in q for k, v in q[p].items() if k.startswith("rof") and v and k != "rof_pre_page"}
    if rof:
        info.append("fatigue ratings: " + ", ".join(f"{k} {v}" for k, v in rof.items() if k in
                    ("rof_pre", "rof_mental_pre", "rof_physical_pre", "rof_post", "rof_mental_post", "rof_physical_post")))
    if end is not None and "lottery_entered" in end:
        info.append(f"lottery_entered {end['lottery_entered']}, lottery_saved {end['lottery_saved']}")
    return errs, info, timing


BLIND = False


def main(args):
    global BLIND
    import os
    BLIND = "--blind" in args
    paths = []
    for a in (x for x in args if x != "--blind"):
        paths += sorted(os.path.join(a, f) for f in os.listdir(a) if f.endswith(".csv")) if os.path.isdir(a) else [a]
    bad, timings = False, []
    for path in paths:
        print(f"== {path}")
        errs, info, timing = check(path)
        timings.append(timing)
        for line in info:
            print("  " + line)
        if errs:
            bad = True
            print("  PROBLEMS:")
            for k, n in errs.items():
                print(f"    {k}: {n}")
        else:
            print("  all checks passed")
    if len(timings) > 1:
        def summ(key):
            xs = [t[key] for t in timings if t[key] is not None]
            return f"median {st.median(xs):.1f}, range {min(xs):.1f}-{max(xs):.1f}" if xs else "n/a"
        print(f"\n== {len(timings)} files; minutes: total {summ('total')}; start to task {summ('start')}; "
              f"task {summ('task')}; after task {summ('after')}")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1:])
