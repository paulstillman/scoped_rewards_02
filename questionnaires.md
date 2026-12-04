# End-of-study questionnaires

**This file is the source of truth for the questionnaires shown after the learning task.** Edit it freely; the experiment's version is in `questionnaires.js` (built 2026-11-12), which must be updated to match any change here. The goal is to correlate each scale with the size of each participant's immediate/delayed asymmetry in the learning task.

**Conventions**
- Each questionnaire gets a short **prefix** for its data columns (e.g. `fas_1` … `fas_10`), plus a computed total.
- **Scale:** 7 points unless noted. If there aren't good labels for all 7 points, only the endpoints are labeled and points 2–6 show just the number.
- **Instructions** are shown above the items, exactly as written here (*italics* = italics on screen, **bold** = bold).
- **Time frames** ("at the moment", "last night", "over the last month") are shown <b><i><u>bold, italic and underlined</u></i></b> wherever they appear in instructions, items and questions, so people notice which period they're being asked about. Written here as `<b><i><u>…</u></i></b>` (Markdown has no underline).
- **(R)** marks a reverse-scored item: reversed score = 8 − response on a 1–7 scale.
- The source labels in brackets after some items (e.g. [WHOQOL]) say which scale the item was taken from. They're for reference only and aren't shown to participants.
- Items are shown in the order listed unless a questionnaire says otherwise.

**Order** (Paul, 2026-11-12):
- **Right after consent, before the instructions:** Rating-of-Fatigue (3 items, one page), as a pre-task baseline.
- **Right after the learning task:**
1. Rating-of-Fatigue again (same 3 items, one page), to see how fatiguing the task was
2. Fatigue Assessment Scale (past month; 10 items)
3. Sleep: last night, then over the last month
4. Brief Self-Control Scale (13 items; study 02)

---

## Rating-of-Fatigue scale (ROF): fatigue right now

**Source:** Micklewright, D., St Clair Gibson, A., Gladwell, V., & Al Salman, A. (2017). Development and validity of the Rating-of-Fatigue scale. *Sports Medicine, 47*(11), 2375–2393. https://doi.org/10.1007/s40279-017-0711-5 (`articles/rating-of-fatigue.pdf`; the published scale and instructions are in its Appendix A). Open access under CC BY 4.0.

**When:** **twice** (Paul, 2026-11-12): right after consent, before anything else (`_pre`), and right after the learning task, first among the questionnaires (`_post`), so the change shows how fatiguing the task is.

**Preamble above the items:** pre: "Before we begin, please answer a few quick questions." · post: "You have finished the task! Next, please answer a few questions."

**Prefix:** `rof`; every ID gets `_pre` or `_post` (e.g. `rof_mental_pre`, `rof_mental_post`)

**What it measures:** how fatigued someone feels *at this moment*. The published scale is a single general item, validated against heart rate, blood lactate, etc. during cycling to exhaustion and recovery, and against time awake and physical activity across a week. The mental/emotional and physical versions below are our additions (not part of the validated scale).

**Scale (all three items):** 0–10, laid out like the sleep quality item: one horizontal row of numbers, with the published descriptors over the numbers they cover. 1 and 9 have no descriptor.
0 = Not fatigued at all · 2–3 = A little fatigued · 4–6 = Moderately fatigued · 7–8 = Very fatigued · 10 = Total fatigue & exhaustion – nothing left

**Items, in this order:**

| ID | Instructions / question |
|---|---|
| `rof_pre` / `rof_post` | Please use the following scale to indicate how fatigued/exhausted you are <b><i><u>at the moment</u></i></b>. |
| `rof_mental_pre` / `_post` | Please use the following scale to indicate how **mentally/emotionally** fatigued/exhausted you are <b><i><u>at the moment</u></i></b>. |
| `rof_physical_pre` / `_post` | Please use the following scale to indicate how **physically** fatigued/exhausted you are <b><i><u>at the moment</u></i></b>. |

**Changes from the published scale:** much shorter instructions (the original has a paragraph of guidelines with example situations for 0 and 10); horizontal instead of vertical (the original runs 0 at the bottom to 10 at the top); no stick-figure drawings; two added versions (mental/emotional, physical).

**Scoring:** each item is its own score (0–10). Higher = more fatigued. Task fatigue = `_post` − `_pre`.

**Layout:** all three on **one page**, stacked in the order above, each with its own row of numbers (Paul, 2026-11-12). All required.

---

## Fatigue Assessment Scale (FAS)

**Source:** Michielsen, H. J., De Vries, J., & Van Heck, G. L. (2003). Psychometric qualities of a brief self-rated fatigue measure: The Fatigue Assessment Scale. *Journal of Psychosomatic Research, 54*(4), 345–352.

**Prefix:** `fas`

**Instructions:** The following 10 statements refer to how you have felt <b><i><u>over the past month</u></i></b>. Please answer each question referring to how you have generally felt over the last month, rather than how you feel in this moment.

**Scale:** 1–7. **Labels:** 1 = Never · 2 · 3 · 4 · 5 · 6 · 7 = Always (numbers only between).
The original scale is 5 points (1 Never · 2 Sometimes · 3 Regularly · 4 Often · 5 Always). Those labels don't extend to 7 points, so only the endpoints are labeled here.

| ID | Item | Reverse | Original source |
|---|---|---|---|
| `fas_1` | I am bothered by fatigue. | | WHOQOL |
| `fas_2` | I get tired very quickly. | | CIS |
| `fas_3` | I don't do much during the day. | | CIS |
| `fas_4` | I have enough energy for everyday life. | (R) | WHOQOL |
| `fas_5` | Physically, I feel exhausted. | | CIS |
| `fas_6` | I have problems starting things. | | FS |
| `fas_7` | I have problems thinking clearly. | | FS |
| `fas_8` | I feel no desire to do anything. | | CIS |
| `fas_9` | Mentally, I feel exhausted. | | (new FAS item) |
| `fas_10` | When I am doing something, I can concentrate quite well. | (R) | CIS |

**Scoring:** reverse items 4 and 10, then sum all 10 → `fas_total` (range 10–70 on the 7-point version; the published version is 10–50). Higher = more fatigue.
On the original 5-point scale, 22+ is the usual cutoff for substantial fatigue. That cutoff doesn't carry over to a 7-point scale.

**Open questions**
- Item order: fixed as above (the published order), or randomized per participant?
- One page for all 10 items?

---

## Sleep: last night and over the last month (custom items)

**Why custom:** a search (2026-11-12) found no validated scale of "circadian fatigue". The nearest validated measures each cover only part of what we want:
- **Consensus Sleep Diary** (Carney et al., 2012, *Sleep*): morning ratings of the night just past, e.g. how rested or refreshed you felt on waking (Not at all rested … Very well-rested) and sleep quality (Very poor … Very good). Free for non-profit use.
- **Pittsburgh Sleep Quality Index (PSQI)** (Buysse et al., 1989): sleep over the past month; 19 items, scored into 7 components. Too long for us.
- **Single-Item Sleep Quality Scale** (Snyder et al., 2018, *J Clin Sleep Med*): one 0–10 rating of sleep quality over the past 7 days.
- **Restorative Sleep Questionnaire** (Drake et al., 2014, *J Clin Sleep Med*): multi-item, aimed at clinical nonrestorative sleep.
- *(Used, reworded, below.)* The Single-Item Sleep Quality Scale's 0–10 rating is added to each page.
- **Karolinska Sleepiness Scale**: one 9-point item on sleepiness *right now* (not sleep).

So these are our own items. They cover the same three things the diaries ask about: **quantity** (enough sleep), **restedness** on waking, and **quality** (slept well).

**Scale:** 1–7, every point labeled: 1 Strongly disagree · 2 Disagree · 3 Somewhat disagree · 4 Neither agree nor disagree · 5 Somewhat agree · 6 Agree · 7 Strongly agree.

### Page 1: last night

**Prefix:** `sleep_night`

**Instructions:** The following statements are about your sleep <b><i><u>last night</u></i></b>. Please indicate how much you agree or disagree with each one.

| ID | Item |
|---|---|
| `sleep_night_amount` | I feel like I got a good amount of sleep <b><i><u>last night</u></i></b>. |
| `sleep_night_rested` | I woke up <b><i><u>this morning</u></i></b> feeling well rested. |
| `sleep_night_quality` | I slept well <b><i><u>last night</u></i></b>. |

**Then, below the agree/disagree items, the reworded Single-Item Sleep Quality Scale** (Snyder et al., 2018; original recall period is the past 7 days):

- **ID:** `sleep_night_sqs`
- **Text:** Thinking about your sleep <b><i><u>last night</u></i></b>, consider how many hours you slept, how easily you fell asleep, how often you woke up during the night (except to go to the bathroom), how often you woke up earlier than you had to, and how refreshing your sleep was.
  **<b><i><u>Last night</u></i></b>, how would you rate your sleep quality overall?**
- **Scale:** 0–10, one row of numbers with labels grouped over them: 0 = Terrible · 1–3 = Poor · 4–6 = Fair · 7–9 = Good · 10 = Excellent.

### Page 2: over the last month

**Prefix:** `sleep_month`

**Instructions:** The following statements are about your sleep <b><i><u>over the last month</u></i></b>. Please answer about how you have generally slept over the last month, rather than just last night.

| ID | Item |
|---|---|
| `sleep_month_amount` | <b><i><u>Over the last month</u></i></b>, I have generally gotten a good amount of sleep. |
| `sleep_month_rested` | <b><i><u>Over the last month</u></i></b>, I have usually woken up feeling well rested. |
| `sleep_month_quality` | <b><i><u>Over the last month</u></i></b>, I have generally slept well. |

**Then, below the agree/disagree items, the reworded Single-Item Sleep Quality Scale** (Snyder et al., 2018; original recall period is the past 7 days):

- **ID:** `sleep_month_sqs`
- **Text:** Thinking about your sleep <b><i><u>over the last month</u></i></b>, consider how many hours you slept, how easily you fell asleep, how often you woke up during the night (except to go to the bathroom), how often you woke up earlier than you had to, and how refreshing your sleep was.
  **<b><i><u>Over the last month</u></i></b>, how would you rate your sleep quality overall?**
- **Scale:** 0–10, one row of numbers with labels grouped over them: 0 = Terrible · 1–3 = Poor · 4–6 = Fair · 7–9 = Good · 10 = Excellent.

**Scoring:** none reversed. Mean of each page's 3 agree/disagree items → `sleep_night_mean`, `sleep_month_mean`. The SQS items (`sleep_night_sqs`, `sleep_month_sqs`) are on a different scale (0–10), so keep them as separate scores; higher = better sleep for everything.

**SQS note:** the original asks about "the past 7 days" and was validated only in that form (in clinical insomnia and depression samples), so these reworded versions are adaptations, not the validated scale. The exact printed wording is in Figure 1 of the paper (an image); the text above follows the paper's description and PsyToolkit's version, so check it against the PDF. The paper doesn't state whether the scale is free to use (the authors were at Merck, which funded it).

**Open questions**
- Third item: "I slept well" (quality) is a placeholder. Swap it if you had something else in mind.
- Add hours slept? E.g. "About how many hours did you sleep last night?" (number) and "On average, how many hours a night have you slept over the last month?". The PSQI and sleep diaries both ask this, and it's the most concrete measure.
- Add the Karolinska Sleepiness Scale for how sleepy people are right now (a single 9-point item, 1 = Extremely alert … 9 = Very sleepy, great effort to keep awake)?
- Order of the two pages, and where they go relative to the FAS.

---

## Brief Self-Control Scale (BSCS)

**Source:** Tangney, J. P., Baumeister, R. F., & Boone, A. L. (2004). High self-control predicts good adjustment, less pathology, better grades, and interpersonal success. *Journal of Personality, 72*(2), 271–324. Added 2026-12-03 (study 02).

**Prefix:** `bscs`

**Instructions:** For each item, indicate how much you agree or disagree with the following statement.

**Scale:** 1–7, every point labeled, as in the sleep items: 1 Strongly disagree · 2 Disagree · 3 Somewhat disagree · 4 Neither agree nor disagree · 5 Somewhat agree · 6 Agree · 7 Strongly agree. (The original is 5 points, 1 Not at all to 5 Very much, asking how much each statement reflects how you typically are.)

| ID | Item | Reverse |
|---|---|---|
| `bscs_1` | I am good at resisting temptation. |  |
| `bscs_2` | I have a hard time breaking bad habits. | (R) |
| `bscs_3` | I am lazy. | (R) |
| `bscs_4` | I say inappropriate things. | (R) |
| `bscs_5` | I do certain things that are bad for me, if they are fun. | (R) |
| `bscs_6` | I refuse things that are bad for me. |  |
| `bscs_7` | I wish I had more self-discipline. | (R) |
| `bscs_8` | People would say that I have iron self-discipline. |  |
| `bscs_9` | Pleasure and fun sometimes keep me from getting work done. | (R) |
| `bscs_10` | I have trouble concentrating. | (R) |
| `bscs_11` | I am able to work effectively toward long-term goals. |  |
| `bscs_12` | Sometimes I can't stop myself from doing something, even if I know it is wrong. | (R) |
| `bscs_13` | I often act without thinking through all the alternatives. | (R) |

**Scoring:** reverse the (R) items (8 − x), then average → `bscs_mean` (1–7). Higher = more self-control.

**Checked 2026-12-03** against the paper's appendix (pasted by Paul): all 13 items and the reversed items match. They are items 1, 2, 3, 4, 6, 13, 17, 22, 28, 29, 30, 31 and 32 of the full 36-item scale.
