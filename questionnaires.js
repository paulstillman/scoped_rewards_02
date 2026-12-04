// Questionnaires. questionnaires.md is the source of truth for wording, scales and scoring;
// keep this file in sync with it. Defines `rof_pre_page` (fatigue ratings, pushed by exp.js
// right after consent) and `questionnaire_pages` (pushed right after the learning task).

// time frames are shown bold + italic + underlined
const TF = (s) => `<b><i><u>${s}</u></i></b>`;

// A rating row: radio buttons for `values`, numbers under them, and labels above.
// `bands` = [{from, to, label}]: a label over the values it covers (from..to); values with no
// band get no label. Multi-value bands get a bracket line under the label.
function scale_html(name, values, bands) {
  const col = (v) => values.indexOf(v) + 1;
  const labels = bands.map(b => `
    <div class="q_band ${b.to > b.from ? 'q_band_span' : ''}"
         style="grid-column: ${col(b.from)} / ${col(b.to) + 1}">${b.label}</div>`).join('');
  const options = values.map((v, i) => `
    <label class="q_option" style="grid-column: ${i + 1}">
      <input type="radio" name="${name}" value="${v}" ${i === 0 ? 'required' : ''}>
      <span class="q_num">${v}</span>
    </label>`).join('');
  return `<div class="q_scale" style="grid-template-columns: repeat(${values.length}, 1fr)">
    ${labels}${options}</div>`;
}

const q_item = (name, prompt, values, bands) =>
  `<div class="q_item"><p class="q_prompt">${prompt}</p>${scale_html(name, values, bands)}</div>`;

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const each_point = (labels, start = 1) => labels.map((label, i) => ({ from: start + i, to: start + i, label }));

// scales
const SCALE_ROF = {
  values: range(0, 10),
  bands: [
    { from: 0, to: 0, label: 'Not fatigued at all' },
    { from: 2, to: 3, label: 'A little fatigued' },
    { from: 4, to: 6, label: 'Moderately fatigued' },
    { from: 7, to: 8, label: 'Very fatigued' },
    { from: 10, to: 10, label: 'Total fatigue &amp; exhaustion &ndash; nothing left' },
  ],
};
const SCALE_FAS = { values: range(1, 7), bands: [{ from: 1, to: 1, label: 'Never' }, { from: 7, to: 7, label: 'Always' }] };
const SCALE_AGREE = {
  values: range(1, 7),
  bands: each_point(['Strongly disagree', 'Disagree', 'Somewhat disagree', 'Neither agree nor disagree',
    'Somewhat agree', 'Agree', 'Strongly agree']),
};
const SCALE_SQS = {
  values: range(0, 10),
  bands: [
    { from: 0, to: 0, label: 'Terrible' },
    { from: 1, to: 3, label: 'Poor' },
    { from: 4, to: 6, label: 'Fair' },
    { from: 7, to: 9, label: 'Good' },
    { from: 10, to: 10, label: 'Excellent' },
  ],
};

// a page = survey-html-form trial. Responses are saved as numbers in columns named by item ID;
// `score(data)` adds computed scores.
function q_page(page, preamble, items, score) {
  return {
    type: jsPsychSurveyHtmlForm,
    preamble: preamble ? `<div class="q_preamble">${preamble}</div>` : '',
    html: `<div class="q_page">${items.map(([name, prompt, scale]) =>
      q_item(name, prompt, scale.values, scale.bands)).join('')}</div>`,
    button_label: 'Continue',
    data: { trial_part: 'questionnaire', q_page: page },
    on_load: () => window.scrollTo(0, 0), // pages are long; start each at the top
    on_finish: function (data) {
      items.forEach(([name]) => { data[name] = Number(data.response[name]); });
      if (score) score(data);
    },
  };
}
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;


/* ---------- 1. Rating-of-Fatigue (Micklewright et al., 2017), fatigue right now ---------- */

// Asked twice: right after consent (`_pre`) and right after the learning task (`_post`),
// to see how fatiguing the task is. Columns: rof_pre, rof_mental_pre, rof_physical_pre, and _post.
const rof_page = (when, preamble) => q_page(`rof_${when}`, preamble, [
  [`rof_${when}`, `Please use the following scale to indicate how fatigued/exhausted you are ${TF('at the moment')}.`, SCALE_ROF],
  [`rof_mental_${when}`, `Please use the following scale to indicate how <b>mentally/emotionally</b> fatigued/exhausted you are ${TF('at the moment')}.`, SCALE_ROF],
  [`rof_physical_${when}`, `Please use the following scale to indicate how <b>physically</b> fatigued/exhausted you are ${TF('at the moment')}.`, SCALE_ROF],
]);

const rof_pre_page = rof_page('pre', '<p>Before we begin, please answer a few quick questions.</p>');
const rof_post_page = rof_page('post', '<p>You have finished the task! Next, please answer a few questions.</p>');


/* ---------- 2. Fatigue Assessment Scale (Michielsen et al., 2003), past month, 7-point ---------- */

const fas_items = [
  'I am bothered by fatigue.',
  'I get tired very quickly.',
  "I don't do much during the day.",
  'I have enough energy for everyday life.',          // reversed
  'Physically, I feel exhausted.',
  'I have problems starting things.',
  'I have problems thinking clearly.',
  'I feel no desire to do anything.',
  'Mentally, I feel exhausted.',
  'When I am doing something, I can concentrate quite well.', // reversed
];
const FAS_REVERSED = [4, 10];

const fas_page = q_page('fas',
  `<p>The following 10 statements refer to how you have felt ${TF('over the past month')}. Please answer each question
   referring to how you have generally felt over the last month, rather than how you feel in this moment.</p>`,
  fas_items.map((text, i) => [`fas_${i + 1}`, text, SCALE_FAS]),
  (data) => {
    data.fas_total = fas_items.reduce((sum, _, i) => {
      const v = data[`fas_${i + 1}`];
      return sum + (FAS_REVERSED.includes(i + 1) ? 8 - v : v);
    }, 0);
  });


/* ---------- 3. Sleep: last night, then over the last month (custom items + reworded SQS, Snyder et al., 2018) ---------- */

const sqs_text = (when, when_cap) =>
  `Thinking about your sleep ${TF(when)}, consider how many hours you slept, how easily you fell asleep, how often you
   woke up during the night (except to go to the bathroom), how often you woke up earlier than you had to, and how
   refreshing your sleep was.<br><b>${TF(when_cap)}, how would you rate your sleep quality overall?</b>`;

const sleep_night_page = q_page('sleep_night',
  `<p>The following statements are about your sleep ${TF('last night')}. Please indicate how much you agree or disagree with each one.</p>`,
  [
    ['sleep_night_amount', `I feel like I got a good amount of sleep ${TF('last night')}.`, SCALE_AGREE],
    ['sleep_night_rested', `I woke up ${TF('this morning')} feeling well rested.`, SCALE_AGREE],
    ['sleep_night_quality', `I slept well ${TF('last night')}.`, SCALE_AGREE],
    ['sleep_night_sqs', sqs_text('last night', 'Last night'), SCALE_SQS],
  ],
  (data) => { data.sleep_night_mean = mean([data.sleep_night_amount, data.sleep_night_rested, data.sleep_night_quality]); });

const sleep_month_page = q_page('sleep_month',
  `<p>The following statements are about your sleep ${TF('over the last month')}. Please answer about how you have
   generally slept over the last month, rather than just last night.</p>`,
  [
    ['sleep_month_amount', `${TF('Over the last month')}, I have generally gotten a good amount of sleep.`, SCALE_AGREE],
    ['sleep_month_rested', `${TF('Over the last month')}, I have usually woken up feeling well rested.`, SCALE_AGREE],
    ['sleep_month_quality', `${TF('Over the last month')}, I have generally slept well.`, SCALE_AGREE],
    ['sleep_month_sqs', sqs_text('over the last month', 'Over the last month'), SCALE_SQS],
  ],
  (data) => { data.sleep_month_mean = mean([data.sleep_month_amount, data.sleep_month_rested, data.sleep_month_quality]); });


/* ---------- 4. Brief Self-Control Scale (Tangney et al., 2004), 7-point agree/disagree (study 02) ---------- */

const bscs_items = [
  "I am good at resisting temptation.",
  "I have a hard time breaking bad habits.", // reversed
  "I am lazy.", // reversed
  "I say inappropriate things.", // reversed
  "I do certain things that are bad for me, if they are fun.", // reversed
  "I refuse things that are bad for me.",
  "I wish I had more self-discipline.", // reversed
  "People would say that I have iron self-discipline.",
  "Pleasure and fun sometimes keep me from getting work done.", // reversed
  "I have trouble concentrating.", // reversed
  "I am able to work effectively toward long-term goals.",
  "Sometimes I can't stop myself from doing something, even if I know it is wrong.", // reversed
  "I often act without thinking through all the alternatives.", // reversed
];
const BSCS_REVERSED = [2, 3, 4, 5, 7, 9, 10, 12, 13];

const bscs_page = q_page('bscs',
  '<p>For each item, indicate how much you agree or disagree with the following statement.</p>',
  bscs_items.map((text, i) => [`bscs_${i + 1}`, text, SCALE_AGREE]),
  (data) => {
    data.bscs_mean = mean(bscs_items.map((_, i) => {
      const v = data[`bscs_${i + 1}`];
      return BSCS_REVERSED.includes(i + 1) ? 8 - v : v;
    }));
  });


// after the learning task (rof_pre_page is pushed separately, right after consent)
const questionnaire_pages = [rof_post_page, fas_page, sleep_night_page, sleep_month_page, bscs_page];
