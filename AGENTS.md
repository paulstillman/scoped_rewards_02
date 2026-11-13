# AGENTS.md

Guide for agents (and humans) working on this repo. **Keep this file updated** as the experiment changes. If you change structure, file roles, stimuli, timing, or data saving, update the relevant section here in the same change.

## What this project is

A psychology experiment ("scoped rewards") built with **jsPsych 8**, deployed as a static site on **GitHub Pages** (`github.com/paulstillman/scoped_rewards`), and saving data to **Paul's Google Drive through DataPipe** (`@jspsych/extension-pipe`). Participants come from, and return to, the lab's Qualtrics session router. Expected length: about 15 minutes.

The general setup (jsPsych, DataPipe, router, consent, preload retry) is copied from the sibling repo **Beef-AMP** (`../Beef-AMP`, see its `AGENTS.md`). The study design itself is different.

People: Paul Stillman (owner of this repo).

There is no build step, package manager, or test suite. Everything is plain HTML/CSS/JS loaded from CDNs.

## Status / where to pick up (last updated 2026-11-12)

- **Learning task built (2026-11-11):** a replication of Study 2 of Cotet, Poensgen & Krajbich (2026) without eye tracking (see "Reference task" and "Current experiment flow"). A full 105-trial `?nosave&fast` run was checked: 105 choice + 105 feedback rows, every feedback screen shows the right images/points (top = this trial's choice + immediate, bottom = last trial's choice + delayed), noise exactly 105 each of 0–3, timeouts give a random pick − 5, running total matches the end screen, one break.
- **Wording (Paul, 2026-11-12):** participants see the stimuli called **circles**, never "images" (instructions, quiz, start screen). Data columns still use `image`. Rewards are described as **points** ("first points" / "second points", "gives you points twice"), never "rewards". The goal ("earn as many points as possible") is stated on the first instruction page, in the summary and on the start screen.
- **Decisions (Paul, 2026-11-11):** copy the original discs; 0.5 s blank gaps (instead of 2–6 s jitter); points are **lottery entries** (prize amount TBD, not mentioned on screen yet); quiz failures loop back to the instructions.
- **Questionnaires (2026-11-12):** individual-difference measures to correlate with the size of each person's immediate/delayed asymmetry, collected in `questionnaires.md` (so far: FAS on a 7-point Never–Always scale; sleep last night / last month; Rating-of-Fatigue for fatigue right now). **Built 2026-11-12** (`questionnaires.js`), right after the learning task; checked with `?nosave&qonly`: required answers enforced, values saved as numbers, FAS total and sleep means computed correctly. Memory surveys from the original (rank / which reward larger / estimate points) are **not built**; Paul to decide.
- Estimated length at real speed: ~8 min for the 105 trials (≈4.5 s per trial) + instructions/quiz.
- **DataPipe set up (2026-11-12):** experiment ID `ZjjQq3jTVsld` (Google Drive, data validation on). Any page load **without** `?nosave` now opens a real DataPipe session. **A real save hasn't been verified yet:** run `https://paulstillman.github.io/scoped_rewards/?pid=TEST_paul&qonly` (questionnaires only, ~2 min), confirm `TEST_paul.csv` lands in the Drive folder, then delete it. Data collection must be switched on in the DataPipe dashboard.
- **Pushed to `main` (commit `9f36341`, 2026-11-11), but GitHub Pages wasn't on yet** (the site returned 404). Switch it on in repo Settings → Pages (deploy from branch `main`, `/ (root)`). Then: live https://paulstillman.github.io/scoped_rewards/, test URL https://paulstillman.github.io/scoped_rewards/?pid=TEST_paul&nosave, router sheet link `https://paulstillman.github.io/scoped_rewards/?study=SV_ScopedRewards`.
- **Not yet checked at real speed** (only the `fast` automated run) or on a lab computer.

## Reference task: Cotet, Poensgen & Krajbich (2026), Study 2 ("Patterns Task")

We build off **Study 2** of Cotet, M., Poensgen, D., & Krajbich, I. (2026). Delayed reward information is underweighted in reinforcement learning with dispersed feedback. *PLoS Comput Biol* 22(6): e1014459 (`articles/krajbich_paper.pdf`, appendix `articles/krajbich_paper_appendix.pdf`). **All eye tracking is stripped out** (Paul, 2026-11-11). Our design will differ in its details; this section records what the original did.

Original code (jsPsych 6, Node/Heroku, WebGazer): https://github.com/mgc93/learning-task (Study 2, the closest match; `condition` is hard-coded per deployment), `learning-task-main` (same task, Prolific version), `learning-task-main-rev` (Study 3, feedback positions reversed). Main file: `public/js/learning_task.js`; display plugins `binary-choice.js` / `binary-feedback.js`.

**Core idea:** each stimulus pays two rewards: an **immediate** one shown right after it's chosen, and a **delayed** one shown on the *next* trial. Both count equally toward pay (paid at the end), so they should be weighted equally; people overweight the immediate one (immediacy bias).

- **Stimuli:** 6 black-and-white abstract patterned **discs** (donut-shaped). Two sets of 6 (`img/fractals1/blue_1–6.svg`, `img/fractals2/black_1–6.svg`); each subject gets one set at random. `*_0.svg` is a blank disc used as the "previous choice" on trial 1. The SVGs are 1002×1002 wrappers around embedded rasters (300–900 KB each). Image → value assignment is shuffled per subject.
- **Rewards (immediate, delayed):** totals 8–18 in steps of 2; each split as total/2 ± 2.
  - Group 1: (11,7) (6,10) (9,5) (4,8) (7,3) (2,6)
  - Group 2: (7,11) (10,6) (5,9) (8,4) (3,7) (6,2)
  - So ascending (delayed > immediate) and descending alternate with total value, and each group has the opposite profile for each total. Between subjects.
  - Noise: each component gets + uniform {0,1,2,3} each trial (Study 1 used {1,2,3,4}). The code draws a near-balanced shuffled pool of noise values.
- **Trials:** 105 = 5 blocks × 21 (all 15 distinct pairs + 6 same-image pairs). A **fixed pre-made sequence** of placeholder letters (in `genSequence`) is mapped to a per-subject shuffle of the 6 levels; checked: every block has all 21 pairs, and no stimulus appears within 2 trials of its last appearance (so its delayed reward is never on screen while it's available). Left/right shuffled within each pair.
- **Choice screen:** two discs side by side (left/right, 20vw circles at 25%/75% width, black background). **Left/right arrow** keys (ours uses **D / K**, see below). **3 s** limit; the chosen disc gets a blue ring for 500 ms. On timeout: "Time out!", the computer picks at random, and **−5 points** (in the payment code a timed-out trial earns only −5, not the random pick's rewards).
- **Feedback screen (2 s, no response):** two discs stacked vertically: **top = disc just chosen with its immediate reward** number in the center; **bottom = disc chosen on the previous trial with its delayed reward**. Trial 1's bottom is the blank disc.
- **Timing:** jittered fixation (red dot) before every choice screen and before every feedback screen: fixed lists of durations, 2–6 s. With eye tracking out, these long gaps aren't needed.
- **Eye-tracking bits to drop:** calibrations/validations (start, after trials 21/42/84, recalibration at the halfway break after 63), red fixation dots, head-still instructions, calibration-failure exits.
- **Instructions:** 11 slides (`img/instructions1/Slide1–11.png`, white on black) using gray rectangles as example stimuli: two images per round; each gives 2 rewards; first shown right after choice (top), second in the next round after the next choice (bottom); each image has a different average reward plus randomness of up to 4 points; left/right arrows; 3 s or random choice and −5; payment explanation; summary. Then a screen showing the 6 discs ("which images appear each round is random… both images can be the same").
- **Comprehension quiz:** 5 multiple-choice questions on two example feedback screens (`img/control/control_img_1–2.png`); 4/5 needed to continue (failures were paid off and dismissed).
- **Halfway break** after 63 trials.
- **End-of-task memory surveys** (images labeled A–F in `img/memory/memory_img_1|2.png`): (1) rank: which image gave the highest … lowest points; (2) for each image, first payoff larger / equal / second larger (Likert); (3) estimate each image's average total points (text).
- **Pay:** $0.04 per point above 1,505 (min $9, max $14). Original sessions took ~37 min including eye tracking.
- **Exclusions (paper):** subjects < 60% accurate on trials where both options are ascending or both descending; drop identical-pair trials, block 1, and timeouts. Main DV: mixed-effects logit of choose-left on differences in experienced average immediate and delayed rewards (β_immediate vs β_delayed); congruent vs incongruent accuracy.

## File map

| Path | Role |
|---|---|
| `index.html` | Entry point. Loads jsPsych + plugins (pinned, unpkg), then our own files (`disc_choice_plugin.js`, `questionnaires.js`, `style.css`, `exp.js`) via `document.write` with a fresh `?t=<timestamp>`, so browsers never run a cached old copy of our code next to newer files (GitHub Pages allows 10-min caching; found 2026-11-12 when a stale `questionnaires.js` made the load check fail). Also holds the script-load check. |
| `exp.js` | **The experiment.** Router/DataPipe settings, task settings (`timing`, `payoff_levels`, `SEQUENCE`), trial list, preload, consent, instructions + quiz loop, learning task, end screen, `jsPsych.run`. |
| `disc_choice_plugin.js` | Custom jsPsych 8 plugin `jsPsychDiscChoice`: the choice screen (two discs, **D = left / K = right** (switched from the original's arrow keys 2026-11-12, to match Beef-AMP), time limit, highlight, timeout + random pick). Reads keys with its own window-level capture `keydown` listener (like Beef-AMP's AMP plugin), lowercased, so Caps Lock/Shift don't matter and it works even if focus leaves jsPsych's display element; held-key repeats ignored; RT from screen onset (`performance.now()`). |
| `style.css` | Styles: black background/white text; `.disc*` (task screens; square images cropped to circles), `.instr*`/`.mock_*` (instructions with gray example discs), `.quiz_*`, `.consent*`. |
| `img/discs/set1/`, `img/discs/set2/` | The original task's two disc sets (`disc1–6.png`, plus `blank.png` for trial 1's empty "previous choice"). Extracted from the original SVGs (which wrapped ~1000 px PNGs) and resized to 480 px. set1 = original `fractals1/blue_*`, set2 = `fractals2/black_*`. |
| `questionnaires.md` | **Source of truth for the end-of-study questionnaires** (wording, instructions, 7-point scales, item IDs, reverse-scored items, scoring). Paul edits it; then `exp.js` is updated to match. So far: Fatigue Assessment Scale (FAS), sleep last night / last month (custom agree/disagree items + reworded Single-Item Sleep Quality Scale), Rating-of-Fatigue scale (ROF, fatigue right now: general + mental/emotional + physical versions, 0–10 row like the sleep quality item). Order after the task: ROF → FAS → sleep (last night, then last month). Time frames ("at the moment", "last night", "over the last month") are shown bold + italic + underlined. Built in `questionnaires.js`; **change both files together**. |
| `questionnaires.js` | The questionnaire pages (loaded before `exp.js`): `scale_html()` builds a row of radio buttons with numbers under them and labels over the values they cover (CSS grid; multi-value labels get a bracket line); `q_page()` makes one jsPsychSurveyHtmlForm page, saves each answer as a number in a column named by its item ID, and adds scores. Exports `rof_pre_page` (pushed after consent) and `questionnaire_pages` (ROF post, FAS, sleep last night, sleep last month). Styles: `.q_*` in `style.css`. |
| `articles/` | Background papers: Krajbich paper + appendix; `rating-of-fatigue.pdf` (Micklewright et al., 2017, source of the ROF scale). |
| `.claude/launch.json` | Local static server (`python3 -m http.server 8000`) for previewing in the Claude desktop app. |

## Current experiment flow (`exp.js`)

1. `initJsPsych` registers the DataPipe extension. `on_finish` (runs after the upload) redirects to the router; when not saving it shows the raw data and logs the would-be redirect instead.
2. `pid` comes from the URL (sent by the router). If missing, it's self-generated as `SG_` + 12 random characters. Every row gets `pid`, `pid_source` (`url`/`self_generated`) and `survey_id` (`SV_ScopedRewards`). The data file is `${pid}.csv`.
3. `preload` (images in `preload_images`), **before consent**, with `continue_after_error: true`. On failure it pauses and reloads the page (same URL, so `pid` is kept), up to 2 times, tracked in `sessionStorage` (`scoped_rewards_load_retries`). After that it shows "The study could not load. Please let the research assistant know." and stops **without saving** (a saved file would block the participant's real file under the same name). On success the row records `load_retries`. Same code as Beef-AMP. **Tested 2026-11-12** by temporarily renaming `img/discs/set1/disc3.png` and loading `?nosave&set=1`: the page reloaded itself twice (pid kept in the URL), then showed the RA message; with the file back and the counter at 1, it loaded, went on to consent, recorded `load_retries: 1` and cleared the counter.
   **Script-load retry (added 2026-11-12):** an inline script in `index.html` (just before `exp.js`) checks that every script loaded (`initJsPsych`, `jsPsychModule`, each plugin, `jsPsychExtensionPipe`, `jsPsychDiscChoice`, `questionnaire_pages`, `rof_pre_page`). If any is missing (e.g. an unpkg hiccup), it sets `window.SCRIPTS_FAILED`, shows "Loading…" and reloads after 1 s, using the **same** `sessionStorage` counter and limit (2) as the image retry, so there are at most 2 reloads in all; then the RA message. `exp.js` throws at its first line when `SCRIPTS_FAILED` is set, so nothing starts and nothing is saved. **When adding a plugin or script, add its global to the `needed` list.** Tested 2026-11-12 by hiding `questionnaires.js` behind a cache-busting URL: 2 reloads, then the RA message, experiment never started; normal loads unaffected. (Browsers cache scripts, so hiding a file alone may not trigger it in a test.) Stylesheets aren't checked.
4. `consent` (jsPsychHtmlButtonResponse): BU IRB consent text, same as Beef-AMP ("about 15 minutes"). One "Next Page" button, no decline option (anyone who doesn't want to take part tells the RA). Row has `trial_part: 'consent'`.
4b. `rof_pre_page` (from `questionnaires.js`, added 2026-11-12): the three 0–10 fatigue-right-now ratings, before the instructions ("Before we begin, please answer a few quick questions."); asked again after the task, so post − pre = how fatiguing the task was.
5. **Setup (before the timeline):** `group` (1/2, reward splits) and `image_set` (1/2) assigned at random; `?group=` / `?set=` override for testing. Letters a–f get a shuffled reward level and a shuffled disc image (`stim_info`, saved as JSON in `stim_map` on the preload row). `learning_trials` = the original fixed 105-pair `SEQUENCE` (left/right shuffled per pair) with all rewards precomputed; noise is a shuffled pool with exactly 105 of each of 0–3. Every row gets `group` and `image_set`.
6. `instructions_loop`: `instructions` (7 HTML pages rewritten from the original slides, lottery wording). Pages: Welcome (goal: as many points as possible) → Your choices (choice mock with D/K key labels) → **How each round works** (one page, revised 2026-11-12 because separate round pages were confusing: four mock screens in a 2 × 2 grid, Round 1 choice → Round 1 feedback (+2 top, empty bottom), Round 2 choice → Round 2 feedback (+5 top, dark gray +4 bottom), with SVG arrows drawn by `draw_round_arrows()` once the page is laid out (on load, page change and resize): gold from each choice to its first points, and purple from the Round 1 choice, around the top and right, to its second points in Round 2; then "2 + 4 = 6 points") → Where the points come from → Be quick (3 s, −5) → Lottery → Summary. Colors: gold = first points, purple = second points (purple, not blue, so it isn't confused with the blue ring on the chosen circle). Fits a 1280 × 800 screen with the nav buttons just below → `quiz` (the original 5 questions, rebuilt with HTML example screens, one page) → `quiz_feedback` (score + correct answer and explanation for each). **4 of 5** correct to continue; otherwise "Back to the instructions" and the loop repeats.
7. `task_start`: shows the participant's 6 discs (random order), reminds of keys; space to begin.
8. `learning_block` (timeline variables = `learning_trials`, fixed order): `learning_choice` (3 s; **D** = left, **K** = right, with "D key" / "K key" labels under the circles; 0.5 s ring on the chosen disc; timeout → "Time out! −5 points" for 1 s and `random_side` is used) → 0.5 s blank → `learning_feedback` (2 s: top = chosen disc + immediate reward, bottom = previous trial's disc + delayed reward; each number sits on a black circle, 48% of the disc, so two-digit numbers don't run onto the pattern; trial 1's bottom is the blank disc with no number) → 0.5 s blank. `learning_break` after trial 63.
9. `questionnaire_pages` (from `questionnaires.js`; wording in `questionnaires.md`), one jsPsychSurveyHtmlForm page each, all items required (browser blocks Continue until every row has an answer), each page starts scrolled to the top: (1) `rof_post`: the same three 0–10 fatigue ratings as before the task, with "You have finished the task!" above; (2) `fas`: 10 items, 1 Never – 7 Always; (3) `sleep_night`: 3 agree/disagree items (1–7, all labeled) + 0–10 sleep quality; (4) `sleep_month`: same for the last month.
10. `task_end`: "Thank you, you have finished the study! In the task you earned N points, which gives you N entries in the lottery." Space to finish.
11. No save trial: the extension submits the full CSV automatically when the timeline ends, then redirects.

**Points:** each choice earns its immediate + delayed reward at once (`points`), minus 5 on timeout; `total_points` is the running sum. The last trial's delayed reward is never shown but is counted. *Difference from the original:* there a timed-out trial earned only −5 (the random pick's rewards weren't added), although its feedback was still shown; here the random pick's rewards count, which matches what the instructions say.

**Group difference to note in analysis (inherent to the original design):** with group 1 the better option is ascending on 3 of the 9 mixed pairs per block (15 incongruent / 30 congruent trials); with group 2 it's 6 of 9 (30 incongruent / 15 congruent).

### Data columns (learning task)

`learn_choice` rows (one per trial): `learn_trial` (1–105), `learn_block` (1–5), for each side (`left_*`, `right_*`): `stim` (a–f), `image`, `type` (`asc` = delayed > immediate, `desc`), `imm_base`, `del_base`, `total_base`, `imm_noise`, `del_noise`, `imm`, `del` (shown values); `better_side` (null when totals are equal), `pair_type` (`same` / `both_asc` / `both_desc` / `congruent` = better option is descending / `incongruent` = better option is ascending), `random_side`; response: `response` (`left`/`right`/null), `rt` (ms from screen onset), `timed_out`, `chosen_side`, `chosen_stim`, `chosen_image`, `chosen_type`, `chosen_imm`, `chosen_del`, `chosen_total_base`, `chose_left`, `chose_better` (null for equal totals), `penalty`, `points`, `total_points`.
`learn_feedback` rows: `learn_trial`, `fb_top_image`, `fb_top_points`, `fb_bottom_image`, `fb_bottom_points` (null on trial 1).
`quiz` rows: `response` (object), `quiz_attempt`, `quiz_n_correct`, `quiz_q1_correct` … `quiz_q5_correct`.

### Data columns (questionnaires)

One row per page, `trial_part == 'questionnaire'`, `q_page` = `rof_pre` / `rof_post` / `fas` / `sleep_night` / `sleep_month`; `response` holds the raw form (strings), and each item is also saved as a number in its own column:
- `rof_pre`, `rof_mental_pre`, `rof_physical_pre` (page `rof_pre`, after consent) and `rof_post`, `rof_mental_post`, `rof_physical_post` (page `rof_post`, after the task); 0–10, higher = more fatigued
- `fas_1` … `fas_10` (1–7, raw, not reversed) and `fas_total` (items 4 and 10 reversed as 8 − x, summed; 10–70, higher = more fatigued)
- `sleep_night_amount`, `sleep_night_rested`, `sleep_night_quality` (1–7), `sleep_night_mean`, `sleep_night_sqs` (0–10); the same with `sleep_month_`. Higher = better sleep.

## Data saving (DataPipe → Google Drive)

- DataPipe experiment ID **`ZjjQq3jTVsld`** (`DATAPIPE_ID` in `exp.js`; Google Drive storage; created 2026-11-12 with **data validation** on, so DataPipe checks each submission is valid CSV). Files land in this experiment's folder under `My Drive/DataPipe/`. Data collection must be switched on in the dashboard.
- Format: the extension submits `jsPsych.data.get().csv()` (its default; `format: 'json'` would switch it), matching the `.csv` filename.
- `@jspsych/extension-pipe@0.2.0`, registered in `initJsPsych({ extensions: [...] })`, with **`stream: false`**: one submission of `${pid}.csv` at the end. Participants who quit partway leave no data.
- **`?nosave` URL flag** sets the extension's `enabled: false`. Use it for all testing.
- Docs: https://pipe.jspsych.org/docs

## Lab router (Qualtrics)

Participants run in the lab's Qualtrics **session router** (Paul's `qualtrics-router` skill has the router's docs).
- **In:** the router sends participants to this study's link with `?pid=...` (sometimes plus `&Q_CHL=preview`, which we ignore).
- **Out:** `on_finish` redirects to `ROUTER_URL?from=SV_ScopedRewards&pid=<pid>`.
- **`SURVEY_ID = 'SV_ScopedRewards'`** is a made-up stand-in for a Qualtrics SurveyID; the router identifies studies by an `SV_\w+` match in their sheet link. **The sheet's Study Link must be `https://paulstillman.github.io/scoped_rewards/?study=SV_ScopedRewards`.** Don't change the ID without updating the sheet.
- `ROUTER_URL` = `https://bostonu.qualtrics.com/jfe/form/SV_bPg2NmkSI0V5hwW`.
- Preview runs (`pid` starting `PREVIEW_`) do save to Drive. Filter them out in analysis.

## Conventions / how to work here

- **Local testing:** serve the folder (`python3 -m http.server 8000`) and open `http://localhost:8000/?pid=TEST_paul&nosave`. **Always include `nosave`** (`DATAPIPE_ID` is set, so loading the page without it starts a real DataPipe session). Add `&fast` (only works with `nosave`) to run all task durations at 1/10 speed, and `&group=1|2&set=1|2` to fix the condition. `&qonly` skips straight to the questionnaires and the end screen; it works with `nosave`, or **without** it when the `pid` starts with `TEST_` (a quick real-save test; delete the file afterwards).
- Automated runs: dispatching `KeyboardEvent('keydown', {key: 'd', bubbles: true})` (or `'k'`) on `document.body` or `window` drives the choice screens (space via jsPsych for the other screens); the in-app browser's JS tool times out after 45 s, so start a full fast run and check the data in a second call.
- **Deployment:** push to `main`; GitHub Pages serves the repo root. Keep all paths relative.
- Code style in `exp.js`: plain globals, timeline objects pushed to `timeline` one at a time (matches Beef-AMP).
- Versions are pinned in `index.html`: jspsych 8.3.0, plugin-html-keyboard-response 2.2.0, plugin-html-button-response 2.1.0, plugin-instructions 2.1.0, plugin-survey-multi-choice 2.2.1, plugin-survey-html-form 2.1.0, plugin-preload 2.1.0, extension-pipe 0.2.0. Use jsPsych **v8** docs (read timeline variables inside functions with `jsPsych.evaluateTimelineVariable('x')`).
- Don't name data fields `trial_type` (it overwrites jsPsych's plugin name column; the pair classification is `pair_type`). Choice keys are D/K, compared lowercased (tested: uppercase `D`/`K` accepted, arrow keys ignored), so Caps Lock doesn't matter; the space bar has no case. Lessons carried over from Beef-AMP: resize images to ≤480 px on the longest side (`sips -Z 480 <file>`) so the browser doesn't spend time rescaling; lowercase key responses before scoring (Caps Lock); for brief timed displays use a single custom trial with pre-decoded images rather than many short jsPsych trials; Paul's browser has Vimium, which eats single-letter keys (exclude the site or use a private window when testing).
