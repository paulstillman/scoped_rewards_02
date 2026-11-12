// add ?nosave to the URL when testing: nothing is sent to DataPipe, there is no
// redirect, and the raw data is shown at the end instead
const NOSAVE = new URLSearchParams(location.search).has('nosave');

/* ---------- lab session router (see AGENTS.md, "Lab router") ---------- */

// The router sends participants here with ?pid=...; at the end we send them back with
// ?from=<SURVEY_ID>&pid=<pid>, like every Qualtrics study does with its own SurveyID.
// SURVEY_ID is our fixed stand-in for a Qualtrics SV_ ID: list this study in the lab sheet as
// https://paulstillman.github.io/scoped_rewards/?study=SV_ScopedRewards so the router can recognize it.
const SURVEY_ID = 'SV_ScopedRewards';
const ROUTER_URL = 'https://bostonu.qualtrics.com/jfe/form/SV_bPg2NmkSI0V5hwW';

// DataPipe experiment ID (Google Drive storage). TODO: fill in once it's made in the
// DataPipe dashboard. While it's empty, nothing is saved (same as ?nosave).
const DATAPIPE_ID = '';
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
  feedback: 2000,
  gap: 500,             // blank screen after each choice screen and each feedback screen (original: 2-6 s jitter for eye tracking)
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


/* ---------- instructions (rewritten from the original slides; lottery instead of cash) ---------- */

// small mock screens with gray discs standing in for the real images
const mock_disc = (shade, label = '', extra = '') =>
  `<div class="mock_disc ${extra}" style="background:${shade}">${label}</div>`;
const mock_choice = (a = '#ffffff', b = '#9a9a9a') =>
  `<div class="mock_screen mock_row">${mock_disc(a)}${mock_disc(b)}</div>`;
const mock_feedback = (top, bottom) =>
  `<div class="mock_screen mock_col">${top}${bottom}</div>`;
const mock_empty = `<div class="mock_disc mock_blank"></div>`;

const instr_page = (title, body, mock = '') => `
  <div class="instr">
    <div class="instr_text"><h2>${title}</h2>${body}</div>
    ${mock ? `<div class="instr_mock">${mock}</div>` : ''}
  </div>`;

const instruction_pages = [
  instr_page('Welcome!', `
    <p>Please read the instructions carefully. You can go back and forth through them with the buttons below.</p>
    <p>After the instructions there will be a <b>short quiz</b> to check that you understood the task.</p>`),
  instr_page('Your choices', `
    <p>In each round you will see <b>two images</b> and choose one of them.</p>
    <p>In the task these will be patterned discs. In these instructions they are shades of gray.</p>`,
    mock_choice()),
  instr_page('Rewards', `
    <p>Each image gives you <b>2 rewards</b>, in points.</p>
    <p>The <b>first reward</b> is shown right after you choose, on the image you just chose (<b>top</b>).</p>`,
    mock_feedback(mock_disc('#6e6e6e', '+2'), mock_empty)),
  instr_page('Rewards', `
    <p>The <b>second reward</b> is shown in the <b>next round</b>, after your next choice, on the image you chose before (<b>bottom</b>).</p>`,
    mock_feedback(mock_empty, mock_disc('#cfcfcf', '+4', 'mock_dark_text'))),
  instr_page('The feedback screen', `
    <p>This is what a feedback screen really looks like.</p>
    <p>The <b>top</b> image (dark gray) is the one <b>you just chose</b>. Its number is the <b>first reward</b> this image gave you.</p>
    <p>The <b>bottom</b> image (light gray) is the one <b>you chose in the previous round</b>. Its number is the <b>second reward</b> that image gave you.</p>
    <p>The first and second rewards from an image are usually different. Both count equally toward your points.</p>`,
    mock_feedback(mock_disc('#6e6e6e', '+2'), mock_disc('#cfcfcf', '+4', 'mock_dark_text'))),
  instr_page('Where the points come from', `
    <p>The rewards depend on the image you choose and on chance. <b>Each image has a different average reward</b>, but there is some randomness, so each reward can vary by a few points from round to round.</p>
    <p>Which two images appear in each round is random and does not depend on your choices. Sometimes both images are the same.</p>`),
  instr_page('Making your choice', `
    <p>Press the <b>LEFT arrow key</b> to choose the left image, or the <b>RIGHT arrow key</b> to choose the right image.</p>
    <p>You have <b>3 seconds</b> to choose. If you don't choose in time, the computer will choose an image at random for you and <b>subtract ${TIMEOUT_PENALTY} points</b>.</p>`,
    mock_choice()),
  instr_page('Your points and the lottery', `
    <p>Every point you earn is <b>an entry in a lottery</b> for a prize. The more points you earn, the more likely you are to win.</p>
    <p>So try to earn as many points as you can.</p>`),
  instr_page('Summary', `
    <ul>
      <li>In each round you choose between <b>2 images</b>, with the <b>left</b> or <b>right arrow key</b>, within <b>3 seconds</b>.</li>
      <li>Each image gives <b>2 rewards</b>: the first right away (top), the second in the next round (bottom).</li>
      <li>The first and second rewards from an image are usually different, and both count equally.</li>
      <li>Each image has a different average reward.</li>
      <li>More points means more lottery entries.</li>
    </ul>
    <p>Click &ldquo;Next&rdquo; to go to the quiz. You can still go back to the instructions first.</p>`),
];

var instructions = {
  type: jsPsychInstructions,
  pages: instruction_pages,
  show_clickable_nav: true,
  allow_backward: true,
  data: { trial_part: 'instructions' },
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
    options: ['The first reward for the dark gray image', 'Nothing relevant to the task',
      'The first reward for the white image', 'The second reward for the dark gray image'],
    correct: 'The first reward for the dark gray image',
    explain: 'The top image is the one just chosen, and its number is its first reward.',
  },
  {
    name: 'q2', prompt: 'What does the bottom number (+9) in Round 31 show?',
    options: ['Nothing relevant to the task', 'The first reward for the white image',
      'The second reward for the white image', 'The first reward for the dark gray image'],
    correct: 'The second reward for the white image',
    explain: 'The bottom image is the one chosen in the round before, and its number is its second reward.',
  },
  {
    name: 'q3', prompt: 'How many points did you get in Round 31?',
    options: ['4', '9', '11', '13'],
    correct: '13',
    explain: 'Both numbers on the screen count: 4 + 9 = 13.',
  },
  {
    name: 'q4', prompt: 'In total, how many points did the dark gray image (chosen in Round 31) give you?',
    options: ['12', '16', '13'],
    correct: '12',
    explain: 'Its first reward was 4 (Round 31, top) and its second reward was 8 (Round 32, bottom): 4 + 8 = 12.',
  },
  {
    name: 'q5', prompt: 'Which image was chosen in Round 32?',
    options: ['The dark gray image', 'The light gray image'],
    correct: 'The light gray image',
    explain: 'The image chosen in a round is always the one on top.',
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
    <p>These are the 6 images you will see in the task:</p>
    <div class="disc_lineup">${jsPsych.randomization.shuffle(disc_images).map(src =>
      `<div class="disc disc_small"><img src="${src}"></div>`).join('')}</div>
    <p>Which images appear in each round is random. Sometimes both images are the same.</p>
    <p>Use the <b>LEFT</b> and <b>RIGHT arrow keys</b> to choose. You have 3 seconds.</p>
    <p>Put your fingers on the arrow keys, and press the <b>space bar</b> to begin.</p>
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
  post_trial_gap: timing.gap,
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
      <p>When you are ready to continue, put your fingers on the arrow keys and press the <b>space bar</b>.</p></div>`,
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


/* ---------- end ---------- */

var task_end = {
  type: jsPsychHtmlKeyboardResponse,
  stimulus: () => `<div class="instr_center">
    <p>You have finished the task!</p>
    <p>You earned <b>${total_points} points</b>, which gives you ${Math.max(total_points, 0)} entries in the lottery.</p>
    <p>Press the <b>space bar</b> to continue.</p></div>`,
  choices: [' '],
  data: { trial_part: 'task_end' },
  on_finish: (data) => { data.total_points = total_points; },
};
timeline.push(task_end);


jsPsych.run(timeline);
