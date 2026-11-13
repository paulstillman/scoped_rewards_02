// Choice screen for the learning task: two discs, left/right arrow keys, time limit.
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
      response: { type: jspsych.ParameterType.STRING }, // 'left' / 'right' / null (timeout)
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
          <div class="disc_key disc_key_left">&larr; key</div>
          <div class="disc_key disc_key_right">&rarr; key</div>
          <div class="disc_message" id="disc_message"></div>
        </div>`;

      let done = false;
      let listener = null;
      const timers = [];

      const finish = (data) => {
        timers.forEach(clearTimeout);
        if (listener) this.jsPsych.pluginAPI.cancelKeyboardResponse(listener);
        display_element.innerHTML = '';
        this.jsPsych.finishTrial(data);
      };

      listener = this.jsPsych.pluginAPI.getKeyboardResponse({
        callback_function: (info) => {
          if (done) return;
          done = true;
          clearTimeout(limit_timer);
          // arrow keys aren't affected by Caps Lock or Shift, but compare lowercased anyway
          const side = String(info.key).toLowerCase() === 'arrowleft' ? 'left' : 'right';
          display_element.querySelector(`#disc_${side}`).classList.add('disc_chosen');
          timers.push(setTimeout(() => finish({
            response: side, rt: Math.round(info.rt), timed_out: false, chosen_side: side,
          }), trial.highlight_ms));
        },
        valid_responses: ['ArrowLeft', 'ArrowRight'],
        rt_method: 'performance',
        persist: false,
        allow_held_key: false,
      });

      const limit_timer = setTimeout(() => {
        if (done) return;
        done = true;
        this.jsPsych.pluginAPI.cancelKeyboardResponse(listener);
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
