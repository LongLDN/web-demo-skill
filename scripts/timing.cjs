const CLICK = .27; // Cursor contact and the first frame of the screen change.
const TEMPO = Object.freeze({ 'soft-tech': 90, technology: 90, corporate: 108, cinematic: 76, lofi: 82, energetic: 128, drift: 68, bounce: 116 });
const DEFAULTS = { music: 'technology', musicVolume: 65, sfxVolume: 55, beatSync: false, seed: 1 };

function soundOptions(raw = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('sound must be an object');
  for (const key of Object.keys(raw)) {
    if (!Object.hasOwn(DEFAULTS, key)) throw Error('Unknown sound option ' + key);
  }
  const s = { ...DEFAULTS, ...raw };
  if (![...Object.keys(TEMPO), 'off', 'custom'].includes(s.music)) throw Error('Unknown music style');
  for (const key of ['musicVolume', 'sfxVolume']) {
    if (!Number.isFinite(s[key]) || s[key] < 0 || s[key] > 100) throw Error(key + ' must be 0–100');
  }
  if (!Number.isInteger(s.seed) || s.seed < 1 || s.seed > 2147483647) throw Error('seed must be 1–2147483647');
  if (typeof s.beatSync !== 'boolean') throw Error('beatSync must be true or false');
  if (s.beatSync && !TEMPO[s.music]) throw Error('Beat sync requires generated music');
  return s;
}

function contact(step, index, count) {
  return step.at ?? (index + CLICK) / count;
}

// Schedule visible characters and key sounds from one frame clock, after beat snapping.
function events(scene, length) {
  const steps = scene.steps ?? [scene];
  const times = steps.map((s,i) => Math.round((length - 1) * contact(s, i, steps.length)));
  return steps.map((step,i) => {
    const at = times[i], end = times[i + 1] ?? length;
    if (end <= at) throw Error('Actions overlap at this fps. Increase seconds or separate action times.');
    const typing = [];
    const n = step.typing?.length || 0;
    if (n) {
      const span = Math.max(n, Math.round((end - at - 1) * .73));
      if (span >= end - at) throw Error('Typing needs more frames. Increase seconds or use fill.');
      for (let k = 1; k <= n; k++) {
        const fraction = k / n;
        const frame = at + k + Math.round((span - n) * (fraction + .02 * Math.sin(4 * Math.PI * fraction)));
        typing.push({frame, shot:step.typing[k-1]});
      }
    }
    return { step, at, end, typing };
  });
}

// Work in frames, including for non-integral beats. Never accumulate rounding drift.
function schedule(movie) {
  const { fps, scenes } = movie;
  const sound = soundOptions(movie.sound);
  const bpm = TEMPO[sound.music] || null;
  const cuts = [0];
  for (const scene of scenes) cuts.push(cuts.at(-1) + Math.round(scene.seconds * fps));
  if (sound.beatSync && sound.musicVolume) {
    const beat = fps * 60 / bpm;
    for (let i = 1; i < scenes.length; i++) {
      const target = Math.round(Math.round(cuts[i] / beat) * beat);
      const left = target - cuts[i - 1], right = cuts[i + 1] - target;
      if (Math.min(left, right) >= fps * 1.5 && Math.max(left, right) <= fps * 60) cuts[i] = target;
    }
  }
  const lengths = scenes.map((_, i) => cuts[i + 1] - cuts[i]);
  const count = cuts.at(-1);
  const cues = [];
  const add = (type, frame, pan = 0) => cues.push({ type, frame, pan });
  const tracks = scenes.map((s,i) => events(s, lengths[i]));
  scenes.forEach((s, i) => {
    if (!sound.sfxVolume) return;
    const start = cuts[i];
    const soft = sound.music === 'soft-tech';
    const sweep = s.transition === 'sweep' || (!s.transition && (!soft || s.kind === 'feature' || s.kind === 'outro'));
    if (i && sweep) add('whoosh', start);
    for (const { step, at, end, typing } of tracks[i]) {
      const pan = ((step.pointer?.[0] ?? .5) - .5) * .7;
      const cue = (type, frame, position = pan) => {
        if (frame < end) add(type, start + frame, position);
      };
      if (step.click) cue('click', at);
      if (step.action === 'press') cue('key', at);
      for (const item of typing) cue('key', item.frame);
      if (step.action === 'fill' && !typing.length) {
        for (let k = 0; k < (step.keys ?? 3); k++) cue('key', at + Math.round((.045 + k * .064) * fps));
      }
      if (step.confirm) cue('ping', at + Math.round(.32 * fps), 0);
      else if (end === lengths[i] && i === scenes.length - 1 && step.action !== 'fill' &&
        step.confirm !== false && !soft && !typing.length) cue('ping', end - Math.round(.85 * fps), 0);
    }
  });
  cues.sort((a,b) => a.frame - b.frame);
  return { fps, sound, bpm, cuts, lengths, count, duration: count / fps, cues, tracks };
}

module.exports = { CLICK, TEMPO, soundOptions, schedule, contact, events };
