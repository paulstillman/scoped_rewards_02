// a script failed to load: index.html is already reloading or showing the RA message
if (window.SCRIPTS_FAILED) throw new Error('not starting: scripts failed to load');

// add ?nosave to the URL when testing: nothing is sent to DataPipe, there is no
// redirect, and the raw data is shown at the end instead
const NOSAVE = new URLSearchParams(location.search).has('nosave');

/* ---------- lab session router (see AGENTS.md, "Lab router") ---------- */

// The router sends participants here with ?pid=...; at the end we send them back with
// ?from=<SURVEY_ID>&pid=<pid>, like every Qualtrics study does with its own SurveyID.
// SURVEY_ID is our fixed stand-in for a Qualtrics SV_ ID: list this study in the lab sheet as
// https://paulstillman.github.io/scoped_rewards_02/?study=SV_ScopedRewards02 so the router can recognize it.
const SURVEY_ID = 'SV_ScopedRewards02';
const ROUTER_URL = 'https://bostonu.qualtrics.com/jfe/form/SV_bPg2NmkSI0V5hwW';

// DataPipe experiment ID (Google Drive storage, study 02's own experiment, set 2026-12-03).
// If it's ever emptied, nothing is saved (same as ?nosave).
const DATAPIPE_ID = 'eWsN89Gxg80B';
const SAVE = !NOSAVE && DATAPIPE_ID !== '';
if (!NOSAVE && !SAVE) console.warn('DATAPIPE_ID is not set: data will not be saved.');

// stream: false = the full CSV is submitted once, when the experiment ends
const jsPsych = initJsPsych({
  extensions: [
    {
      type: jsPsychExtensionPipe,
      params: {
        experiment_id: DATAPIPE_ID,
        filename: () => `${pid}.csv`,
        stream: false,
        enabled: SAVE,
      },
    },
  ],
  // runs after the extension has finished uploading
  on_finish: function () {
    const redirect = `${ROUTER_URL}?from=${SURVEY_ID}&pid=${encodeURIComponent(pid)}`;
    if (!SAVE) {
      jsPsych.data.displayData();
      console.log('would redirect to:', redirect);
    } else {
      window.location.href = redirect;
    }
  },
});


// pid comes from the router; if missing, make one with the SG_ (self-generated) prefix
let pid = jsPsych.data.getURLVariable('pid');
const pid_source = pid ? 'url' : 'self_generated';
if (!pid) {
  pid = `SG_${jsPsych.randomization.randomID(12)}`;
}
jsPsych.data.addProperties({ pid: pid, pid_source: pid_source, survey_id: SURVEY_ID });


let timeline = [];


/* ---------- settings (learning task, after Cotet, Poensgen & Krajbich, 2026, Study 2) ---------- */

const timing = {
  choice_limit: 3000,   // ms to choose, then a random pick and a penalty
  highlight: 500,       // chosen disc ringed before the screen clears
  timeout_message: 1000,
  feedback: 2500,       // points on screen (original: 2 s, about 2.5 s in practice); raised from 2000 on 2026-11-13
  gap: 500,             // blank screen after each choice screen (and after the start/break screens)
  between_trials: 1000, // blank screen after each feedback screen, before the next choice; raised from 500 on 2026-11-13
  // (original: 2-6 s jittered fixation before every choice and every feedback screen, for eye tracking)
};
// ?fast (testing only, with ?nosave): all task durations x 0.1
if (NOSAVE && new URLSearchParams(location.search).has('fast')) {
  Object.keys(timing).forEach(k => { timing[k] = Math.round(timing[k] / 10); });
}
const TIMEOUT_PENALTY = 5;
const BREAK_AFTER = 63; // halfway break after this many trials (as in the original)

// reward levels as [immediate, delayed]; totals 18, 16, 14, 12, 10, 8. Each group has the
// opposite split for each total, so ascending/descending alternate with value
const payoff_levels = {
  1: [[11, 7], [6, 10], [9, 5], [4, 8], [7, 3], [2, 6]],
  2: [[7, 11], [10, 6], [5, 9], [8, 4], [3, 7], [6, 2]],
};
const NOISE_VALUES = [0, 1, 2, 3]; // added to every reward component on every trial

// The original fixed sequence of 105 pairs (5 blocks x 21 = all 15 pairs + 6 same-image pairs).
// Letters a-f are stimuli; which image and which reward level each letter gets is randomized
// per participant. A stimulus never reappears within 2 trials of itself.
const SEQUENCE = [
  'ff', 'ab', 'cd', 'ef', 'aa', 'bc', 'de', 'af', 'cc', 'bd', 'ae', 'cf', 'dd', 'be', 'ac', 'df', 'bb', 'ce', 'ad', 'bf', 'ee',
  'aa', 'dc', 'ef', 'ba', 'dd', 'ce', 'fb', 'da', 'ee', 'cf', 'db', 'ea', 'ff', 'cb', 'de', 'fa', 'cc', 'eb', 'df', 'ca', 'bb',
  'dd', 'ef', 'bc', 'ad', 'ee', 'fb', 'ca', 'ed', 'bb', 'fc', 'ea', 'bd', 'cc', 'fa', 'eb', 'cd', 'ff', 'ba', 'ec', 'fd', 'aa',
  'bb', 'ce', 'af', 'db', 'cc', 'ea', 'fd', 'cb', 'aa', 'ef', 'cd', 'ab', 'ff', 'ed', 'ca', 'fb', 'ee', 'ad', 'cf', 'eb', 'dd',
  'cc', 'eb', 'fd', 'ac', 'ee', 'bf', 'da', 'ec', 'ff', 'bd', 'ea', 'fc', 'dd', 'ba', 'ef', 'dc', 'bb', 'fa', 'ed', 'bc', 'aa',
];
const BLOCK_SIZE = 21;


/* ---------- condition assignment and trial list ---------- */

// ?group=1|2 and ?set=1|2 override the random assignment (for testing)
const url_int = (name, options) => {
  const v = Number(jsPsych.data.getURLVariable(name));
  return options.includes(v) ? v : null;
};
const group = url_int('group', [1, 2]) || jsPsych.randomization.sampleWithoutReplacement([1, 2], 1)[0];
const image_set = url_int('set', [1, 2]) || jsPsych.randomization.sampleWithoutReplacement([1, 2], 1)[0];

const disc_dir = `./img/discs/set${image_set}`;
const disc_images = [1, 2, 3, 4, 5, 6].map(i => `${disc_dir}/disc${i}.png`);
const blank_disc = `${disc_dir}/blank.png`; // "previous choice" on trial 1

// stimulus (letter) -> reward level and image, both shuffled per participant
const letter_level = jsPsych.randomization.shuffle([0, 1, 2, 3, 4, 5]);
const letter_image = jsPsych.randomization.shuffle(disc_images);
const stim_info = 'abcdef'.split('').map((letter, k) => {
  const [imm, del] = payoff_levels[group][letter_level[k]];
  return {
    letter: letter, image: letter_image[k], level: letter_level[k],
    imm_base: imm, del_base: del, total_base: imm + del, type: imm > del ? 'desc' : 'asc',
  };
});

// noise: an equal number of each value, shuffled, one per reward component (105 x 2 options x 2)
const noise_pool = jsPsych.randomization.shuffle(
  NOISE_VALUES.flatMap(v => Array(SEQUENCE.length * 4 / NOISE_VALUES.length).fill(v))
);

const learning_trials = SEQUENCE.map((pair, i) => {
  const [l, r] = jsPsych.randomization.shuffle(pair.split('')).map(c => stim_info['abcdef'.indexOf(c)]);
  const side = (s, prefix) => {
    const imm_noise = noise_pool[i * 4 + (prefix === 'left' ? 0 : 2)];
    const del_noise = noise_pool[i * 4 + (prefix === 'left' ? 1 : 3)];
    return {
      [`${prefix}_stim`]: s.letter, [`${prefix}_image`]: s.image, [`${prefix}_type`]: s.type,
      [`${prefix}_imm_base`]: s.imm_base, [`${prefix}_del_base`]: s.del_base, [`${prefix}_total_base`]: s.total_base,
      [`${prefix}_imm_noise`]: imm_noise, [`${prefix}_del_noise`]: del_noise,
      [`${prefix}_imm`]: s.imm_base + imm_noise, [`${prefix}_del`]: s.del_base + del_noise,
    };
  };
  const better = l.total_base === r.total_base ? null : (l.total_base > r.total_base ? 'left' : 'right');
  let pair_type;
  if (l.letter === r.letter) pair_type = 'same';
  else if (l.type === r.type) pair_type = `both_${l.type}`;
  else {
    // congruent: the better option is descending (more immediate); incongruent: it's ascending
    const better_stim = better === 'left' ? l : r;
    pair_type = better_stim.type === 'desc' ? 'congruent' : 'incongruent';
  }
  return {
    learn_trial: i + 1, learn_block: Math.floor(i / BLOCK_SIZE) + 1,
    ...side(l, 'left'), ...side(r, 'right'),
    better_side: better, pair_type: pair_type,
    random_side: jsPsych.randomization.sampleWithoutReplacement(['left', 'right'], 1)[0],
  };
});

jsPsych.data.addProperties({ group: group, image_set: image_set });

const preload_images = [...disc_images, blank_disc];


/* ---------- preload ---------- */

// If any image fails to load (usually a network hiccup), reload the page automatically
// (same URL, so the router's pid is kept), up to MAX_LOAD_RETRIES times. Nothing has been
// saved yet, so a reload creates no duplicate files. After that, ask for the RA and stop,
// without saving (a saved file would block the participant's real file under the same name).
const MAX_LOAD_RETRIES = 2;
const RETRY_KEY = 'scoped_rewards_load_retries';
var preload = {
  type: jsPsychPreload,
  images: preload_images,
  continue_after_error: true,
  on_finish: function (data) {
    let retries = 0;
    try { retries = Number(sessionStorage.getItem(RETRY_KEY)) || 0; } catch (e) {}
    if (data.success) {
      data.load_retries = retries;
      try { sessionStorage.removeItem(RETRY_KEY); } catch (e) {}
      return;
    }
    jsPsych.pauseExperiment();
    if (retries < MAX_LOAD_RETRIES) {
      try { sessionStorage.setItem(RETRY_KEY, retries + 1); } catch (e) {}
      jsPsych.getDisplayElement().innerHTML = '<p class="consent_prompt">Loading&hellip;</p>';
      location.reload();
    } else {
      jsPsych.getDisplayElement().innerHTML =
        '<p class="consent_prompt">The study could not load. Please let the research assistant know.</p>';
    }
  },
  // which image and reward level each stimulus letter got, for this participant
  data: { trial_part: 'preload', stim_map: JSON.stringify(stim_info) },
};


/* ---------- consent (BU IRB text, same as Beef-AMP) ---------- */

var consent = {
  type: jsPsychHtmlButtonResponse,
  stimulus: `<div class="consent">
    <h2>Consent to Participate in Research</h2>

    <h3>Introduction</h3>
    <p>The purpose of this form is to provide you with important information about participation in this
    research study. You may print a copy of this form now, if you would like one for your records.</p>
    <p>The aim of this research is to understand the psychological processes involved in human judgment and
    decision-making. This research is funded by the Questrom School of Business at Boston University. The
    person in charge of this study is Dr. Paul Stillman, Assistant Professor of Marketing. Dr. Stillman can be
    reached at 595 Commonwealth Ave, Room 601, Boston, MA 02215, or by email at pstill@bu.edu. We will refer
    to this person as the &ldquo;researcher&rdquo; throughout this form.</p>
    <p>We are asking you to participate in this study because you are over 18 years of age, fluent in English,
    and can use a computer.</p>
    <p>This research is expected to take about 15 minutes to complete.</p>

    <h3>What will happen if I take part in this research study?</h3>
    <p>If you agree to take part in this study, we may ask you to do the following procedures (online). You may
    complete tasks on the computer related to human judgment and decision-making. You may make some financial
    decisions about bonus money that we give to you in the experiment. We may expose you to pictures, sounds,
    videos, or ask you to imagine/recall experiences. You will not be exposed to stimuli that are more
    disturbing (e.g., anger/sadness/disgust/fear-inducing) than what you might see in an R-rated movie or on
    YouTube. We may ask you about your demographic information, health, or mood.</p>

    <h3>Will I get paid for taking part in this research study?</h3>
    <p>You will earn study credit for participating in the URO pool.</p>

    <h3>If I have any questions or concerns about this research study, whom can I talk to?</h3>
    <p>You can call between 9am and 5pm ET with any concerns or questions. Please contact Dr. Paul Stillman,
    who can be reached via pstill@bu.edu. He can provide you with a copy of this document. If you have
    questions about your rights as a research subject or want to speak with someone independent of the
    research team, you may contact the Boston University IRB directly at 617.358.6115.</p>

    <p class="consent_prompt">If you agree to participate, please click the &ldquo;Next Page&rdquo; button below to proceed.</p>
  </div>`,
  choices: ['Next Page'],
  data: { trial_part: 'consent' },
};
timeline.push(preload, consent);

// fatigue ratings before the task (asked again right after it; see questionnaires.js)
timeline.push(rof_pre_page);

// sleep questions, also before the task (study 02)
timeline.push(...sleep_pages);


/* ---------- instructions (rewritten from the original slides; lottery instead of cash) ---------- */

// Mock screens with gray circles standing in for the patterned ones, shown as a sequence of
// screens with labeled arrows pointing at each reward (like Beef-AMP's instruction diagram).
const GRAY = { dark: '#6e6e6e', light: '#cfcfcf', white: '#ffffff' };
const mock_disc = (shade, label = '', extra = '') =>
  `<div class="mock_disc ${extra}" style="background:${shade}">${label}</div>`;
const mock_empty = `<div class="mock_disc mock_blank"></div>`;
const dark_text = (shade) => (shade === GRAY.dark ? '' : 'mock_dark_text');

// choice screen: two circles with their key labels; `chosen` = 'left'/'right' rings that circle
const mock_choice = (left = GRAY.white, right = GRAY.dark, chosen = null) => `
  <div class="mock_screen mock_row">
    <div class="mock_slot">${mock_disc(left, '', chosen === 'left' ? 'mock_chosen' : '')}<div class="mock_key">D key</div></div>
    <div class="mock_slot">${mock_disc(right, '', chosen === 'right' ? 'mock_chosen' : '')}<div class="mock_key">K key</div></div>
  </div>`;

// feedback screen (no labels): used by the quiz
const mock_feedback = (top, bottom) =>
  `<div class="mock_screen mock_col">${top}${bottom}</div>`;

// feedback screen with a labeled arrow pointing at each circle
const callout = (cls, text) => `<div class="mock_callout ${cls}"><span class="mock_pointer">&larr;</span><span>${text}</span></div>`;
const mock_feedback_labeled = (top, bottom, top_label, bottom_label) => `
  <div class="mock_fb_wrap">
    ${mock_feedback(top, bottom)}
    <div class="mock_callouts">${top_label}${bottom_label}</div>
  </div>`;

const panel = (caption, html) => `<div class="mock_panel"><div class="mock_caption">${caption}</div>${html}</div>`;
const step_arrow = `<div class="mock_step_arrow">&rarr;</div>`;
const sequence = (...panels) => `<div class="mock_sequence">${panels.join(step_arrow)}</div>`;

const instr_page = (title, body, mock = '') => `
  <div class="instr">
    <div class="instr_text"><h2>${title}</h2>${body}</div>
    ${mock ? `<div class="instr_mock">${mock}</div>` : ''}
  </div>`;
const instr_wide = (title, top, mock, bottom = '') => `
  <div class="instr_wide">
    <h2>${title}</h2>${top}${mock}${bottom}
  </div>`;

const R1 = 'reward_first', R2 = 'reward_second'; // colors for first / second rewards

// Example of two rounds, walked through over ROUND_STEPS instruction pages. Every page has the
// same layout (four mock screens in a 2 x 2 grid: Round 1 choice -> feedback, Round 2 choice ->
// feedback); each step reveals the next piece, with things not yet revealed hidden but still taking
// up space, so nothing moves between pages. Newly revealed pieces fade in. Arrows are drawn on top
// by draw_round_arrows():
//   gold   (step 2): Round 1 choice -> its first points (Round 1 feedback, top)
//   gold   (step 4): Round 2 choice -> its first points (Round 2 feedback, top)
//   purple (step 5): Round 1 choice -> its second points (Round 2 feedback, bottom), around the top and right
const ROUND_STEPS = 6;
const rd_disc = (shade, label = '', anchor = '', extra = '') =>
  `<div class="rd_disc ${extra}" style="background:${shade}" ${anchor ? `data-anchor="${anchor}"` : ''}>${label}</div>`;
const rd_choice = (left, right, chosen, anchor) => `
  <div class="rd_screen rd_choice">
    <div class="rd_slot">${rd_disc(left, '', chosen === 'left' ? anchor : '', chosen === 'left' ? 'rd_chosen' : '')}<div class="rd_key">D key</div></div>
    <div class="rd_slot">${rd_disc(right, '', chosen === 'right' ? anchor : '', chosen === 'right' ? 'rd_chosen' : '')}<div class="rd_key">K key</div></div>
  </div>`;
const rd_feedback = (top, bottom) => `<div class="rd_screen rd_feedback">${top}${bottom}</div>`;
const rd_panel = (cls, caption, html, note = '') =>
  `<div class="rd_panel ${cls}"><div class="rd_caption">${caption}</div>${html}<div class="rd_note">${note}</div></div>`;

function rounds_diagram(step) {
  // hidden until its step; fades in on its own step
  const at = (s) => (step < s ? 'rd_hidden' : step === s ? 'rd_new' : '');
  return `<div class="rd" id="rounds_diagram" data-step="${step}">
    <div class="rd_grid">
      ${rd_panel(at(1), '<b>Round 1:</b> choice', rd_choice(GRAY.white, GRAY.dark, 'right', 'r1_choice'), 'You choose the dark gray circle')}
      ${rd_panel(at(2), '<b>Round 1:</b> feedback', rd_feedback(rd_disc(GRAY.dark, '+2', 'r1_top'), rd_disc('transparent', '', '', 'rd_blank')),
        'Bottom is empty in Round 1')}
      ${rd_panel(at(3), '<b>Round 2:</b> choice', rd_choice(GRAY.white, GRAY.light, 'right', 'r2_choice'), 'You choose the light gray circle')}
      ${rd_panel(at(4), '<b>Round 2:</b> feedback', rd_feedback(rd_disc(GRAY.light, '+5', 'r2_top', 'rd_dark_text'),
        rd_disc(GRAY.dark, '+4', 'r2_bottom', at(5))))}
    </div>
    <svg class="rd_arrows" aria-hidden="true"></svg>
  </div>`;
}

function draw_round_arrows() {
  const root = document.getElementById('rounds_diagram');
  if (!root) return;
  const step = Number(root.dataset.step);
  const svg = root.querySelector('.rd_arrows');
  const box = root.getBoundingClientRect();
  const circle = (name) => {
    const r = root.querySelector(`[data-anchor="${name}"]`).getBoundingClientRect();
    return { x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height / 2, r: r.width / 2 };
  };
  const c1 = circle('r1_choice'), t1 = circle('r1_top'), c2 = circle('r2_choice'), t2 = circle('r2_top'), b2 = circle('r2_bottom');
  const grid = root.querySelector('.rd_grid').getBoundingClientRect();
  const gap = 7; // space between arrow ends and circles
  const top_y = 8;                                  // the purple arrow runs above everything...
  const right_x = grid.right - box.left + 40;       // ...and down the right-hand side
  const k = 14;                                     // corner radius

  const gold = getComputedStyle(root).getPropertyValue('--rd-first').trim() || '#f5c242';
  const purple = getComputedStyle(root).getPropertyValue('--rd-second').trim() || '#c792ea';
  const marker = (id, color) => `<marker id="${id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${color}"/></marker>`;
  const fade = (s) => (step === s ? 'class="rd_new"' : '');
  const line = (a, b, color, id, s) =>
    `<path ${fade(s)} d="M${a.x + a.r + gap},${a.y} L${b.x - b.r - gap},${b.y}" stroke="${color}" stroke-width="3" fill="none" marker-end="url(#${id})"/>`;
  const label = (x, y, color, lines, s, anchor = 'middle') => `<text ${fade(s)} x="${x}" y="${y}" fill="${color}" text-anchor="${anchor}" style="font: bold 13px 'Open Sans', Arial, sans-serif">${
    lines.map((str, i) => `<tspan x="${x}" dy="${i ? '1.2em' : 0}">${str}</tspan>`).join('')}</text>`;

  const sx = c1.x, sy = c1.y - c1.r - gap, ex = b2.x + b2.r + gap, ey = b2.y;
  const purple_path = `M${sx},${sy} V${top_y + k} Q${sx},${top_y} ${sx + k},${top_y} H${right_x - k} ` +
    `Q${right_x},${top_y} ${right_x},${top_y + k} V${ey - k} Q${right_x},${ey} ${right_x - k},${ey} H${ex}`;

  svg.setAttribute('width', box.width);
  svg.setAttribute('height', box.height);
  svg.innerHTML = `<defs>${marker('rd_gold', gold)}${marker('rd_purple', purple)}</defs>
    ${step >= 2 ? line(c1, t1, gold, 'rd_gold', 2) + label((c1.x + t1.x) / 2 + 10, (c1.y + t1.y) / 2 - 36, gold, ['first points', '(right away)'], 2) : ''}
    ${step >= 4 ? line(c2, t2, gold, 'rd_gold', 4) + label((c2.x + t2.x) / 2 + 10, (c2.y + t2.y) / 2 - 36, gold, ['first points', '(right away)'], 4) : ''}
    ${step >= 5 ? `<path ${fade(5)} d="${purple_path}" stroke="${purple}" stroke-width="3" fill="none" marker-end="url(#rd_purple)"/>` +
      label(right_x + 10, (top_y + ey) / 2, purple, ['second points', 'from the Round 1', 'choice (next round)'], 5, 'start') : ''}`;
}

// the text shown above the diagram at each step (fixed-height box, so the diagram doesn't move)
const round_step_text = {
  1: `Every choice gives you points <b>twice</b>: once <b>immediately</b> after you choose, and once more after you make your
      <b>next</b> choice. Here is an example of two rounds. Click &ldquo;Next&rdquo; to go through it step by step.<br>
      <b>Round 1:</b> you see two circles. Say you press K to choose the <b>dark gray</b> circle.`,
  2: `Right after you choose, the circle you chose appears on <b>top</b>, with its <b class="${R1}">first points</b>: <b>+2</b>.<br>
      In the first round, the bottom circle is empty.`,
  3: `<b>Round 2:</b> two circles appear again. Say this time you press K to choose the <b>light gray</b> circle.`,
  4: `Again, the circle you just chose appears on <b>top</b>, with its <b class="${R1}">first points</b>: <b>+5</b>.`,
  5: `On the <b>bottom</b> is the circle you chose in the round <b>before</b> (dark gray), with its <b class="${R2}">second points</b>: <b>+4</b>.`,
  6: `So the dark gray circle gave you <b class="${R1}">2</b> + <b class="${R2}">4</b> = <b>6 points</b> in total.
      The first and second points from a circle are usually different, and both count equally.
      It works this way in every round: <b>top</b> = the circle you just chose, <b>bottom</b> = the circle you chose in the round before.`,
};
const round_step_page = (step) => `
  <div class="instr_wide">
    <h2>How each round works <span class="rd_stepnum">(${step} of ${ROUND_STEPS})</span></h2>
    <div class="rd_text">${round_step_text[step]}</div>
    ${rounds_diagram(step)}
  </div>`;
window.addEventListener('resize', () => draw_round_arrows());


const instruction_pages = [
  instr_page('Welcome!', `
    <p>In this task, <b>your goal is to earn as many points as possible.</b></p>
    <p>Please read the instructions carefully. You can go back and forth through them with the buttons below.</p>
    <p>After the instructions there will be a <b>short quiz</b> to check that you understood the task.</p>`),

  instr_page('Your choices', `
    <p>In each round you will see <b>two circles</b> and choose one of them.</p>
    <p>Press the <b>D</b> key to choose the left circle, or the <b>K</b> key to choose the right circle.</p>
    <p>In the task the circles have patterns on them. In these instructions they are shades of gray.</p>`,
    mock_choice()),

  ...Array.from({ length: ROUND_STEPS }, (_, i) => round_step_page(i + 1)),

  instr_page('Where the points come from', `
    <p>The points depend on the circle you choose and on chance. <b>Each circle gives a different number of points on average</b>,
    but there is some randomness, so the points can vary a little from round to round.</p>
    <p>Which two circles appear in each round is random and does not depend on your choices. Sometimes both circles are the same.</p>
    <p><b>The task will be hard at first</b>, because you won't know anything about the circles yet. Your task is to try to figure out
    <b>which circles give you the most total points</b>.</p>`),

  instr_page('Be quick', `
    <p>You have <b>3 seconds</b> to choose. If you don't choose in time, the computer will choose a circle at random
    for you and <b>subtract ${TIMEOUT_PENALTY} points</b>.</p>`,
    mock_choice()),

  instr_page('Your points and the lottery', `
    <p>At the end of the study you can enter a <b>lottery for $25 Amazon gift cards</b>. We will draw <b>several winners</b>,
    and each winner gets a $25 Amazon gift card.</p>
    <p>Every point you earn is <b>one entry</b> in the lottery, so the more points you earn, the more likely you are to win.</p>
    <p>So try to earn as many points as you can.</p>`),

  instr_page('Summary', `
    <ul>
      <li>In each round you choose between <b>2 circles</b>, with the <b>D</b> (left) or <b>K</b> (right) key, within <b>3 seconds</b>.</li>
      <li>Each circle gives points <b>twice</b>: the <b class="${R1}">first points</b> right away (top), the <b class="${R2}">second points</b> in the next round (bottom).</li>
      <li>The first and second points from a circle are usually different, and both count equally.</li>
      <li>Each circle gives a different number of points on average. The task will be hard at first, but try to figure out
        <b>which circles give you the most total points</b>.</li>
      <li>Your goal is to earn as many points as possible: each point is one entry in the lottery for $25 Amazon gift cards (several winners will be drawn).</li>
    </ul>
    <p>Click &ldquo;Next&rdquo; to go to the quiz. You can still go back to the instructions first.</p>`),
];

var instructions = {
  type: jsPsychInstructions,
  pages: instruction_pages,
  show_clickable_nav: true,
  allow_backward: true,
  data: { trial_part: 'instructions' },
  // the arrows on the "How each round works" page are drawn after the page is laid out
  on_load: () => requestAnimationFrame(draw_round_arrows),
  on_page_change: () => requestAnimationFrame(draw_round_arrows),
};


/* ---------- comprehension quiz (adapted from the original; 4 of 5 correct to continue, else back to the instructions) ---------- */

const QUIZ_PASS = 4;
const quiz_examples = `
  <div class="quiz_examples">
    <div><p><b>Round 31</b>: feedback screen</p>${mock_feedback(mock_disc('#6e6e6e', '+4'), mock_disc('#ffffff', '+9', 'mock_dark_text'))}</div>
    <div><p><b>Round 32</b>: feedback screen</p>${mock_feedback(mock_disc('#cfcfcf', '+6', 'mock_dark_text'), mock_disc('#6e6e6e', '+8'))}</div>
  </div>
  <p>These are the feedback screens from two rounds in a row.</p>`;

const quiz_questions = [
  {
    name: 'q1', prompt: 'What does the top number (+4) in Round 31 show?',
    options: ['The first points from the dark gray circle', 'Nothing relevant to the task',
      'The first points from the white circle', 'The second points from the dark gray circle'],
    correct: 'The first points from the dark gray circle',
    explain: 'The top circle is the one just chosen, and its number is the first points it gave.',
  },
  {
    name: 'q2', prompt: 'What does the bottom number (+9) in Round 31 show?',
    options: ['Nothing relevant to the task', 'The first points from the white circle',
      'The second points from the white circle', 'The first points from the dark gray circle'],
    correct: 'The second points from the white circle',
    explain: 'The bottom circle is the one chosen in the round before, and its number is the second points it gave.',
  },
  {
    name: 'q3', prompt: 'How many points did you get in Round 31?',
    options: ['4', '9', '11', '13'],
    correct: '13',
    explain: 'Both numbers on the screen count: 4 + 9 = 13.',
  },
  {
    name: 'q4', prompt: 'In total, how many points did the dark gray circle (chosen in Round 31) give you?',
    options: ['12', '16', '13'],
    correct: '12',
    explain: 'Its first points were 4 (Round 31, top) and its second points were 8 (Round 32, bottom): 4 + 8 = 12.',
  },
  {
    name: 'q5', prompt: 'Which circle was chosen in Round 32?',
    options: ['The dark gray circle', 'The light gray circle'],
    correct: 'The light gray circle',
    explain: 'The circle chosen in a round is always the one on top.',
  },
];

let quiz_attempt = 0;
let quiz_passed = false;
var quiz = {
  type: jsPsychSurveyMultiChoice,
  preamble: quiz_examples,
  questions: quiz_questions.map(q => ({ name: q.name, prompt: q.prompt, options: q.options, required: true })),
  button_label: 'Submit',
  data: { trial_part: 'quiz' },
  on_finish: function (data) {
    quiz_attempt++;
    const correct = quiz_questions.map(q => data.response[q.name] === q.correct);
    data.quiz_attempt = quiz_attempt;
    data.quiz_n_correct = correct.filter(Boolean).length;
    quiz_questions.forEach((q, i) => { data[`quiz_${q.name}_correct`] = correct[i]; });
    quiz_passed = data.quiz_n_correct >= QUIZ_PASS;
  },
};

var quiz_feedback = {
  type: jsPsychHtmlButtonResponse,
  stimulus: function () {
    const last = jsPsych.data.get().filter({ trial_part: 'quiz' }).last(1).values()[0];
    const items = quiz_questions.map(q => {
      const ok = last[`quiz_${q.name}_correct`];
      return `<li><p>${q.prompt}<br>
        <span class="${ok ? 'quiz_ok' : 'quiz_wrong'}">${ok ? 'Correct' : 'Incorrect'}.</span>
        The answer is: <b>${q.correct}</b>. ${q.explain}</p></li>`;
    }).join('');
    const head = quiz_passed
      ? `<p>You answered ${last.quiz_n_correct} of 5 questions correctly. You're ready to start.</p>`
      : `<p>You answered ${last.quiz_n_correct} of 5 questions correctly. You need at least ${QUIZ_PASS}. Please read the explanations below, then go through the instructions again.</p>`;
    return `<div class="quiz_feedback">${quiz_examples}${head}<ol>${items}</ol></div>`;
  },
  choices: function () { return [quiz_passed ? 'Continue' : 'Back to the instructions']; },
  data: { trial_part: 'quiz_feedback' },
};

var instructions_loop = {
  timeline: [instructions, quiz, quiz_feedback],
  loop_function: () => !quiz_passed,
};
timeline.push(instructions_loop);


/* ---------- learning task ---------- */

var task_start = {
  type: jsPsychHtmlKeyboardResponse,
  stimulus: `<div class="instr_center">
    <p>These are the 6 circles you will see in the task:</p>
    <div class="disc_lineup">${jsPsych.randomization.shuffle(disc_images).map(src =>
      `<div class="disc disc_small"><img src="${src}"></div>`).join('')}</div>
    <p>Which circles appear in each round is random. Sometimes both circles are the same.</p>
    <p>Remember, your goal is to earn <b>as many points as possible</b>.</p>
    <p>Use the <b>D</b> key (left) and the <b>K</b> key (right) to choose. You have 3 seconds.</p>
    <p>Put your fingers on the D and K keys, and press the <b>space bar</b> to begin.</p>
  </div>`,
  choices: [' '],
  post_trial_gap: timing.gap,
  data: { trial_part: 'task_start' },
};
timeline.push(task_start);

let total_points = 0;
let prev_choice = null;  // {image, del} of the previous trial's choice
let feedback_info = null; // what the next feedback screen shows

var learning_choice = {
  type: jsPsychDiscChoice,
  left: jsPsych.timelineVariable('left_image'),
  right: jsPsych.timelineVariable('right_image'),
  random_side: jsPsych.timelineVariable('random_side'),
  time_limit: timing.choice_limit,
  highlight_ms: timing.highlight,
  timeout_ms: timing.timeout_message,
  timeout_message: `Time out! &minus;${TIMEOUT_PENALTY} points`,
  post_trial_gap: timing.gap,
  data: { trial_part: 'learn_choice' },
  on_finish: function (data) {
    const t = learning_trials[jsPsych.evaluateTimelineVariable('learn_trial') - 1];
    Object.assign(data, t);
    const s = data.chosen_side;
    Object.assign(data, {
      chosen_stim: t[`${s}_stim`], chosen_image: t[`${s}_image`], chosen_type: t[`${s}_type`],
      chosen_imm: t[`${s}_imm`], chosen_del: t[`${s}_del`], chosen_total_base: t[`${s}_total_base`],
      chose_left: s === 'left' ? 1 : 0,
      chose_better: t.better_side === null ? null : (s === t.better_side ? 1 : 0),
      penalty: data.timed_out ? TIMEOUT_PENALTY : 0,
    });
    // both rewards of the chosen image count now (the delayed one is shown on the next trial)
    data.points = data.chosen_imm + data.chosen_del - data.penalty;
    total_points += data.points;
    data.total_points = total_points;

    feedback_info = {
      fb_top_image: data.chosen_image, fb_top_points: data.chosen_imm,
      fb_bottom_image: prev_choice ? prev_choice.image : blank_disc,
      fb_bottom_points: prev_choice ? prev_choice.del : null,
    };
    prev_choice = { image: data.chosen_image, del: data.chosen_del };
  },
};

var learning_feedback = {
  type: jsPsychHtmlKeyboardResponse,
  stimulus: function () {
    const f = feedback_info;
    return `<div class="disc_screen">
      <div class="disc disc_top"><img src="${f.fb_top_image}"><div class="disc_points">+${f.fb_top_points}</div></div>
      <div class="disc disc_bottom"><img src="${f.fb_bottom_image}">${f.fb_bottom_points === null ? '' :
        `<div class="disc_points">+${f.fb_bottom_points}</div>`}</div>
    </div>`;
  },
  choices: 'NO_KEYS',
  trial_duration: timing.feedback,
  post_trial_gap: timing.between_trials,
  data: { trial_part: 'learn_feedback' },
  on_finish: function (data) {
    data.learn_trial = jsPsych.evaluateTimelineVariable('learn_trial');
    Object.assign(data, feedback_info);
  },
};

var learning_break = {
  timeline: [{
    type: jsPsychHtmlKeyboardResponse,
    stimulus: `<div class="instr_center"><p>You are halfway done! Take a short break if you like.</p>
      <p>When you are ready to continue, put your fingers on the D and K keys and press the <b>space bar</b>.</p></div>`,
    choices: [' '],
    post_trial_gap: timing.gap,
    data: { trial_part: 'break' },
  }],
  conditional_function: () => jsPsych.evaluateTimelineVariable('learn_trial') === BREAK_AFTER,
};

var learning_block = {
  timeline: [learning_choice, learning_feedback, learning_break],
  timeline_variables: learning_trials,
};
timeline.push(learning_block);


/* ---------- questionnaires (right after the task; defined in questionnaires.js, wording in questionnaires.md) ---------- */

timeline.push(...questionnaire_pages);


/* ---------- end ---------- */

// The lottery email is kept OUT of the main data: it is read from the form in on_finish and
// removed from the row before jsPsych records it (on_finish runs before the data is stored), and
// is saved as its own small file (email + points) under a random filename with no pid in it.
// LOTTERY_DATAPIPE_ID is a separate DataPipe experiment (study 02's own lottery, Google Drive,
// set 2026-12-03), so lottery files go to their own Drive folder, away from the data files.
const LOTTERY_DATAPIPE_ID = 'JxnonGzIrcD1';

// Returns { ok, error }: `error` is DataPipe's error code (e.g. an experiment that isn't
// collecting data) or the HTTP/network problem, so a failed save can be diagnosed from the
// main data (lottery_save_error) without the email ever being stored there.
async function save_lottery_entry(email, points) {
  const csv = 'email,points\n' + [email, points].map(v => `"${String(v).replace(/"/g, '""')}"`).join(',') + '\n';
  const filename = `lottery_${jsPsych.randomization.randomID(16)}.csv`;
  if (!SAVE) { console.log('would save lottery entry:', filename, csv); return { ok: true, error: null }; }
  try {
    // DataPipe's plain save endpoint (the same one the pipe extension uses for its final file)
    const res = await fetch('https://pipe.jspsych.org/api/data/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: '*/*' },
      body: JSON.stringify({ experimentID: LOTTERY_DATAPIPE_ID, filename: filename, data: csv }),
    });
    const body = await res.json().catch(() => null);
    if (res.ok && !(body && body.error)) return { ok: true, error: null };
    const error = (body && (body.error || body.message)) || `HTTP ${res.status}`;
    console.error('lottery entry could not be saved:', error, body);
    return { ok: false, error: String(error) };
  } catch (e) {
    console.error('lottery entry could not be saved', e);
    return { ok: false, error: 'network: ' + String(e && e.message || e) };
  }
}

var task_end = {
  type: jsPsychSurveyHtmlForm,
  preamble: () => `<div class="end_box">
    <h2>Thank you, you have finished the study!</h2>
    <p>In the task you earned <b>${total_points} points</b>, which gives you
       <b>${Math.max(total_points, 0)} ${Math.max(total_points, 0) === 1 ? 'entry' : 'entries'}</b>
       in the lottery for <b>$25 Amazon gift cards</b> (several winners will be drawn).</p>
  </div>`,
  html: `<div class="end_box">
    <p>To enter the lottery, type your email address below. We will only use it to contact you if you win.</p>
    <p><input type="email" name="lottery_email" class="end_email" placeholder="your email address" autocomplete="off"></p>
    <p class="end_note"><b>Entering your email is optional.</b> If you'd rather not enter the lottery, leave it blank and click &ldquo;Finish&rdquo;.
      Your email is saved in a separate file from your answers in this study. However, because that file also records your
      points, your responses would technically no longer be completely anonymous if you enter it.</p>
  </div>`,
  button_label: 'Finish',
  data: { trial_part: 'task_end' },
  on_finish: async function (data) {
    const email = String((data.response && data.response.lottery_email) || '').trim();
    // keep the email out of the main data file
    delete data.response;
    data.total_points = total_points;
    data.lottery_entered = email ? 1 : 0;
    const saved = email ? await save_lottery_entry(email, Math.max(total_points, 0)) : null;
    data.lottery_saved = saved ? (saved.ok ? 1 : 0) : null;
    data.lottery_save_error = saved && !saved.ok ? saved.error : null;
  },
};
timeline.push(task_end);


// ?qonly (testing only): skip straight to the questionnaires. Works with ?nosave, or for a
// real save test when the pid starts with TEST_ (a short file to check DataPipe; delete it after)
if (new URLSearchParams(location.search).has('qonly') && (NOSAVE || pid.startsWith('TEST_'))) {
  timeline = [...sleep_pages, ...questionnaire_pages, task_end];
}

jsPsych.run(timeline);
