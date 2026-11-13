// Choice screen for the learning task: two discs, D (left) / K (right) keys, time limit.
// On a key press the chosen disc gets a ring for highlight_ms, then the trial ends.
// On timeout a message shows for timeout_ms and the side in random_side is used as the choice.
var jsPsychDiscChoice = (function (jspsych) {
  'use strict';

  const info = {
    name: 'disc-choice',
    version: '1.0.0',
    parameters: {
      left: { type: jspsych.ParameterType.IMAGE, default: undefined },
      right: { type: jspsych.ParameterType.IMAGE, default: undefined },
      time_limit: { type: jspsych.ParameterType.INT, default: 3000 },
      highlight_ms: { type: jspsych.ParameterType.INT, default: 500 },
      timeout_ms: { type: jspsych.ParameterType.INT, default: 1000 },
      timeout_message: { type: jspsych.ParameterType.HTML_STRING, default: 'Time out!' },
      random_side: { type: jspsych.ParameterType.STRING, default: 'left' }, // used on timeout
    },
    data: {
      response: { type: jspsych.ParameterType.STRING }, // 'left' (D) / 'right' (K) / null (timeout)
      rt: { type: jspsych.ParameterType.INT },
      timed_out: { type: jspsych.ParameterType.BOOL },
      chosen_side: { type: jspsych.ParameterType.STRING }, // response, or random_side on timeout
    },
  };

  class DiscChoicePlugin {
    constructor(jsPsych) {
      this.jsPsych = jsPsych;
    }

    trial(display_element, trial) {
      display_element.innerHTML = `
        <div class="disc_screen">
          <div class="disc disc_left" id="disc_left"><img src="${trial.left}"></div>
          <div class="disc disc_right" id="disc_right"><img src="${trial.right}"></div>
          <div class="disc_key disc_key_left">D key</div>
          <div class="disc_key disc_key_right">K key</div>
          <div class="disc_message" id="disc_message"></div>
        </div>`;
      display_element.focus?.();

      let done = false;
      const timers = [];
      const onset = performance.now();

      // Our own window-level (capture) listener, as in Beef-AMP: works even if keyboard focus
      // has left jsPsych's display element. Lowercased, so Caps Lock / Shift don't matter.
      const KEYS = { d: 'left', k: 'right' };
      const on_key = (e) => {
        if (done || e.repeat) return;
        const side = KEYS[String(e.key).toLowerCase()];
        if (!side) return;
        done = true;
        const rt = Math.round(performance.now() - onset);
        clearTimeout(limit_timer);
        window.removeEventListener('keydown', on_key, true);
        display_element.querySelector(`#disc_${side}`).classList.add('disc_chosen');
        timers.push(setTimeout(() => finish({
          response: side, rt: rt, timed_out: false, chosen_side: side,
        }), trial.highlight_ms));
      };
      window.addEventListener('keydown', on_key, true);

      const finish = (data) => {
        timers.forEach(clearTimeout);
        window.removeEventListener('keydown', on_key, true);
        display_element.innerHTML = '';
        this.jsPsych.finishTrial(data);
      };

      const limit_timer = setTimeout(() => {
        if (done) return;
        done = true;
        window.removeEventListener('keydown', on_key, true);
        display_element.querySelector('#disc_message').innerHTML = trial.timeout_message;
        timers.push(setTimeout(() => finish({
          response: null, rt: null, timed_out: true, chosen_side: trial.random_side,
        }), trial.timeout_ms));
      }, trial.time_limit);
      timers.push(limit_timer);
    }
  }
  DiscChoicePlugin.info = info;

  return DiscChoicePlugin;
})(jsPsychModule);
