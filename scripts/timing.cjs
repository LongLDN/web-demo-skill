const CLICK = .27; // Cursor contact and the first frame of the screen change.
const TEMPO = Object.freeze({ technology: 90, corporate: 108, cinematic: 76, lofi: 82, energetic: 128 });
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
  scenes.forEach((s, i) => {
    if (!sound.sfxVolume) return;
    const start = cuts[i];
    if (i) add('whoosh', start);
    const at = start + Math.round((lengths[i] - 1) * CLICK);
    const pan = ((s.pointer?.[0] ?? .5) - .5) * .7;
    if (s.click) add('click', at, pan);
    if (s.action === 'press') add('key', at, pan);
    if (s.action === 'fill') {
      for (let k = 0; k < (s.keys ?? 3); k++) add('key', at + Math.round((.045 + k * .064) * fps), pan);
    }
    if (s.confirm || (i === scenes.length - 1 && s.action !== 'fill')) {
      add('ping', s.confirm ? at + Math.round(.32 * fps) : cuts[i + 1] - Math.round(.85 * fps));
    }
  });
  return { fps, sound, bpm, cuts, lengths, count, duration: count / fps, cues };
}

module.exports = { CLICK, TEMPO, soundOptions, schedule };
