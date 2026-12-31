/* Synth adapted from Web Demo. MIT License

Copyright (c) 2026 Web Demo contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
'use strict';
const fs=require('node:fs');
const path=require('node:path');
// Local score and sound design. A seed makes the edit preview and MP4 use the same takes.
const HZ = 48000;
const TAU = Math.PI * 2;
const styles = {
  'soft-tech': { tonic: 53 },
  drift:      { tonic: 49, chords: [3, 2, 0, 5], lead: 'piano', groove: [.23, 2.55], beat: [], pad: .076 },
  bounce:     { tonic: 55, chords: [0, 3, 1, 4], lead: 'glass', groove: [0, .75, 1.25, 2.5, 3, 3.75], beat: [0, 1.75, 2.5], pad: .027 },
  technology: { tonic: 50, chords: [3, 0, 5, 4], lead: 'glass', groove: [0, .75, 1.5, 2.5, 3.25], beat: [0, 2, 2.75], pad: .046 },
  corporate:  { tonic: 53, chords: [0, 4, 3, 5], lead: 'keys', groove: [0, 1, 1.5, 2.75, 3.5], beat: [0, 1.5, 2], pad: .033 },
  cinematic:  { tonic: 48, chords: [5, 3, 0, 1], lead: 'keys', groove: [0, 1.5, 3], beat: [0], pad: .067 },
  lofi:       { tonic: 51, chords: [1, 2, 5, 3], lead: 'felt', groove: [0, .58, 1.58, 2, 3.58], beat: [0, 1.58, 2.58], pad: .025 },
  energetic:  { tonic: 52, chords: [5, 0, 4, 3], lead: 'pulse', groove: [0, .5, 1.25, 1.75, 2, 2.75, 3.5], beat: [0, 1, 2, 3], pad: .035 }
};

function random(seed) {
  let n = seed >>> 0;
  return () => {
    n = (Math.imul(1664525, n) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}

// Start with spacious felt keys. Introduce the low pulse gradually and resolve before the end card.
function softTech(plan, seconds, add) {
  const beat = 60 / plan.bpm;
  const rnd = random(plan.sound.seed ^ 0x5ee123);
  const gain = plan.sound.musicVolume / 100;
  const root = styles['soft-tech'].tonic;
  const bars = [[0,4,7,11],[5,9,12,16],[9,12,16,19],[7,11,14,21]];
  const answer = Array.from({length:4},()=>Math.floor(rnd()*3));
  const end = plan.duration / beat;
  const cadence = Math.max(.25,Math.floor(end - Math.min(4,end*.18)));
  function play(kind, pos, pitch, beats, level, pan=0) {
    const time = pos * beat;
    if (time >= seconds) return;
    add(kind,time,root+pitch,beats*beat,level*gain,pan,true);
  }
  for(let b=0; b*4<Math.min(seconds/beat,cadence); b++) {
    const start = b*4, progress = start/end;
    const notes = bars[b%4];
    const lift = Math.min(1, progress*1.65);
    const energy = .69 + .31*lift;
    notes.forEach((n,i)=>{
      const spread = (i-1.5)*.39;
      play('pad',start,n,5.5,.067*energy,spread);
      play('piano',start+i*.027,n,3.45,(i===0?.158:.105)*energy,-spread*.6);
    });
    if (progress>.12) {
      play('bass',start,notes[0]-12,3.65,.178*energy);
      if (start+2.52<cadence && b%2) play('bass',start+2.52,notes[0]-5,1.36,.094);
    }
    for (const [i,offset] of (b%2 ? [.74,2.01,3.24] : [1.51,2.51,3.03]).entries()) {
      if (start+offset>=cadence || (i>0 && (progress<.22 || rnd()<.24))) continue;
      const note = notes[(answer[b%4]+i)%4]+12;
      const pos = start+offset+(rnd()-.5)*.042;
      const pan = (rnd()-.5)*.68;
      play('piano',pos,note,2.8,(.118+rnd()*.038)*energy,pan);
      play('piano',pos+.75,note,2.2,.025,-pan);
    }
    if (progress < .28 || b%8===6) continue;
    for (const offset of (lift<.8 ? [0,2] : [0,1.5,2.75])) {
      if (start+offset<cadence) play('kick',start+offset,0,.52,.12+.075*lift);
    }
    if (progress>.5) {
      for(let k=0;k<4;k++) {
        if (start+k+.51>=cadence) break;
        play('hat',start+k+.51,0,.2,.021+rnd()*.017,k%2?.22:-.22);
        if (k%2) play('brush',start+k,0,.45,.086,-.16);
      }
    }
  }
  for(const [i,n] of [0,7,12,16,26].entries()) {
    play('piano',cadence+i*.028,n,4.3,.14,(i-2)*.18);
    play('pad',cadence,n,4.1,.052,(2-i)*.22);
  }
  play('bass',cadence,-12,3.5,.173);
}

function score(plan, seconds, add) {
  if (plan.sound.music === 'soft-tech') return softTech(plan, seconds, add);
  const { music, seed, musicVolume } = plan.sound;
  const preset = styles[music];
  if (!preset || !musicVolume) return;
  const rnd = random(Math.imul(seed, 0x9e3779b1) ^ 0x51e21);
  const beat = 60 / plan.bpm;
  const gain = musicVolume / 100 * 1.32;
  const soft = music === 'lofi', wide = music === 'cinematic' || music === 'drift', fast = music === 'energetic';
  const scale = [0, 2, 4, 5, 7, 9, 11];
  const pitch = i => preset.tonic + scale[i % 7] + 12 * Math.floor(i / 7);
  const motif = preset.groove.map(() => Math.floor(rnd() * 4));
  function play(kind, pos, note, length, level, pan = 0) {
    add(kind, pos * beat, note, length * beat, level * gain, pan, true);
  }
  const end = plan.duration / beat;
  const resolve = Math.floor(end - 1.35);
  for (let bar = 0; bar * 4 < Math.min(seconds / beat, resolve); bar++) {
    const start = bar * 4;
    const degree = preset.chords[bar % 4];
    const triad = [0, 2, 4, 6].map(n => pitch(degree + n));
    const bass = triad[0] - 12;
    const calm = bar % 8 === 6;
    const chords = triad.map(n => n < 56 ? n + 12 : n);
    chords.forEach((n, i) => {
      play('pad', start, n, 4.55, preset.pad, [-.6, .48, -.3, .65][i]);
      if (soft || music === 'corporate') {
        play('felt', start + i * .022, n, 2.4, .084, (i - 1) * .26);
        if (start + 2.5 < resolve) play('felt', start + 2.5 + i * .015, n, 1.35, .047, (1 - i) * .3);
      }
    });
    for (const b of (wide ? [0] : fast ? [.5, 1.5, 2.5, 3.5] : [0, 1.5, 2.75])) {
      if (start + b < resolve) play('bass', start + b, bass, wide ? 3.9 : fast ? .5 : 1.25, fast ? .21 : .175);
    }
    preset.groove.forEach((offset, i) => {
      const pos = start + offset;
      if (pos >= resolve || (calm && i % 2) || (i > 1 && rnd() < .14)) return;
      const n = triad[(motif[i] + (bar % 2 && i === 2 ? 1 : 0)) % 4];
      const note = n + (n < 60 ? 12 : 0) + (i === 0 && bar % 4 === 3 ? 12 : 0);
      const velocity = (.135 + (i === 0 ? .035 : 0)) * (.9 + .2 * rnd());
      play(preset.lead, pos, note, wide ? 2.7 : 1.36, velocity, (rnd() - .5) * .6);
      play(preset.lead, pos + .75, note, 1.5, velocity * .22, i % 2 ? -.66 : .66);
    });
    if (music === 'bounce') {
      for (const off of [.5, 1.5, 3.5]) {
        if (start + off < resolve) play('felt', start + off, triad[1], .46, .113, -.38);
      }
    }
    if (calm) continue;
    for (const b of preset.beat) {
      if (start + b < resolve) play('kick', start + b, 0, .58, wide ? .16 : .33);
    }
    if (wide) continue;
    for (const b of [1, 3]) {
      if (start + b < resolve) play('snare', start + b + (soft ? .035 : 0), 0, .34, soft ? .09 : .13, -.08);
    }
    for (let h = 0; h < 8; h++) {
      const pos = start + h / 2 + (soft && h % 2 ? .085 : 0);
      if (pos < resolve) play('hat', pos, h % 3, .15, (h % 2 ? .067 : .027) * (.85 + rnd() * .25), h % 2 ? -.22 : .24);
    }
  }
  if (resolve >= 0 && resolve * beat < seconds) {
    for (const [i, n] of [0, 4, 7, 9, 14].entries()) {
      play('keys', resolve + i * .032, preset.tonic + n, 2.6, .09, (i - 2) * .23);
    }
    play('bass', resolve, preset.tonic - 12, 1.9, .13);
  }
}

function effects(plan, add) {
  const gain = plan.sound.sfxVolume / 100 * (plan.sound.music==='soft-tech' ? .55 : 1);
  const root = styles[plan.sound.music]?.tonic ?? 50;
  for (const [i, cue] of plan.cues.entries()) {
    const t = cue.frame / plan.fps;
    if (cue.type === 'whoosh') {
      add('sweep', t - .22, i % 3, .42, gain * .14, -.25);
      add('sweep', t - .16, (i + 1) % 3, .33, gain * .10, .36);
    } else if (cue.type === 'ping') {
      add('glass', t, root + 19, .61, gain * .19, -.15);
      add('glass', t + .085, root + 24, .72, gain * .22, .21);
    } else if (cue.type === 'click') {
      add('click', t, 0, .046, gain * .53, cue.pan);
      add('click', t + .051, 2, .033, gain * .23, cue.pan);
    } else if (cue.type === 'key') {
      add('key', t, i % 5, .049, gain * .34, cue.pan);
    }
  }
}

// Mono voices are reused across notes with the same pitch and duration.
function voice(kind, note, length) {
  const sample = new Float32Array(Math.ceil(length * HZ));
  const omega = TAU * 440 * 2 ** ((note - 69) / 12);
  const rng = random(742 + note * 139);
  const sin = Math.sin, exp = Math.exp;
  let lp = 0, slow = 0, last = 0;
  for (let i = 0; i < sample.length; i++) {
    const t = i / HZ, u = t / length, p = omega * t;
    let value;
    switch (kind) {
      case 'bass':
        value = (.82 * sin(p) + .18 * sin(2 * p) + .07 * sin(3 * p)) * (1 - exp(-82 * t)) * exp(-1.4 * u);
        break;
      case 'pad':
        value = (.5 * sin(.997 * p) + .45 * sin(1.003 * p) + .16 * sin(2 * p)) * sin(Math.PI * u) ** .75;
        break;
      case 'piano': {
        const strike = .29*sin(2.003*p)+.13*sin(3.006*p)+.055*sin(4.014*p);
        const tone = .74*sin(p)+.26*sin(1.0018*p);
        value = (tone+strike*exp(-3.8*t))*(1-exp(-64*t))*exp(-3.6*u);
        break;
      }
      case 'keys':
      case 'felt':
      case 'glass':
      case 'pulse': {
        const bright = kind === 'glass', muted = kind === 'felt';
        const a = sin(p + (bright ? 1.5 : .36) * exp(-14 * t) * sin(2.01 * p));
        const b = .27 * sin(2.002 * p) + .13 * sin(3.01 * p) + .06 * sin(5 * p);
        const body = kind === 'pulse' ? .82 * Math.tanh(1.3 * (a + b)) : a + b * exp(-(muted ? 32 : 6) * t);
        value = body * (1 - exp(-(muted ? 90 : 420) * t)) * exp(-(muted ? 4.2 : 5.3) * u);
        break;
      }
      case 'kick':
        value = sin(TAU * (49 * t + 2.5 * (1 - exp(-56 * t)))) * exp(-13 * t);
        break;
      default: {
        const n = rng() * 2 - 1;
        lp += (n - lp) * (kind === 'sweep' ? .045 + .26 * sin(Math.PI * u) ** 3 : .45);
        slow += (lp - slow) * .065;
        if (kind === 'snare') value = ((lp - slow) * 1.7 + .65 * sin(1190 * t) * exp(-37 * t)) * exp(-22 * t);
        if (kind === 'brush') value = (lp-slow)*1.16*exp(-21*t);
        if (kind === 'hat') value = (n - last) * .6 * exp(-65 * t);
        if (kind === 'sweep') value = (lp - slow) * sin(Math.PI * u) ** 2;
        if (kind === 'click') value = (lp + .54 * sin((11600 + note * 1670) * t) + .36 * sin(3340 * t)) * exp(-159 * t);
        if (kind === 'key') value = (lp - slow + .59 * sin((1890 + 178 * note) * t) + .27 * sin(5100 * t)) * exp(-107 * t);
        last = n;
      }
    }
    sample[i] = value * Math.min(1, i / 28, (sample.length - 1 - i) / Math.min(620, sample.length * .12));
  }
  return sample;
}

// Damped, cross-fed reflections add width to the instruments without smearing UI sounds.
function room(style) {
  const wet = style === 'cinematic' ? .26 : style === 'energetic' ? .09 : .15;
  const left = new Float32Array(2111), right = new Float32Array(2749);
  let l = 0, r = 0, a = 0, b = 0;
  return samples => {
    for (let i = 0; i < samples.length; i += 2) {
      a += .31 * (left[l] - a);
      b += .31 * (right[r] - b);
      left[l] = samples[i] + .38 * b;
      right[r] = samples[i + 1] + .38 * a;
      samples[i] += wet * a;
      samples[i + 1] += wet * b;
      l = (l + 1) % left.length;
      r = (r + 1) % right.length;
    }
  };
}

// Render in blocks. Memory for voices and active events is independent of video duration.
function mixer(plan, seconds) {
  const queue = [], cache = new Map();
  const reflect = styles[plan.sound.music] ? room(plan.sound.music) : null;
  function add(kind, time, note, length, gain, pan, music = false) {
    if (time >= seconds || !gain) return;
    const id = [kind, note, length].join(':');
    if (!cache.has(id)) cache.set(id, voice(kind, note, length));
    const sample = cache.get(id);
    const start = Math.round(time * HZ);
    queue.push({ start, end: start + sample.length, sample, music,
      l: gain * Math.sqrt(1 - pan), r: gain * Math.sqrt(1 + pan) });
  }
  score(plan, seconds, add);
  effects(plan, add);
  queue.sort((a, b) => a.start - b.start);
  let next = 0, active = [];
  return (start, frames, track) => {
    const stop = start + frames;
    const fx = new Float32Array(frames * 2);
    while (next < queue.length && queue[next].start < stop) active.push(queue[next++]);
    for (const event of active) {
      const buffer = event.music ? track : fx;
      const limit = Math.min(stop, event.end);
      for (let i = Math.max(start, event.start); i < limit; i++) {
        const at = (i - start) * 2, v = event.sample[i - event.start];
        buffer[at] += v * event.l;
        buffer[at + 1] += v * event.r;
      }
    }
    active = active.filter(e => e.end > stop);
    if (reflect) reflect(track);
    return fx;
  };
}

function header(frames) {
  const h = Buffer.alloc(44);
  h.write('RIFF'); h.writeUInt32LE(36 + frames * 4, 4);
  h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22);
  h.writeUInt32LE(HZ, 24); h.writeUInt32LE(HZ * 4, 28);
  h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(frames * 4, 40);
  return h;
}

function writeMix(plan, seconds, dir) {
  const output = path.join(dir, 'mix.wav');
  const frames = Math.round(seconds * HZ);
  if (frames > (0xffffffff - 36) / 4) throw Error('Split this video into shorter parts for WAV export');
  const trackFrames = frames;
  const soft = plan.sound.music === 'soft-tech';
  const fade = Math.min(trackFrames / 3, HZ * (soft ? 2.7 : 1.2));
  const mix = mixer(plan, seconds);
  let dst;
  try {
    dst = fs.openSync(output, 'wx');
    fs.writeFileSync(dst, header(frames));
    for (let offset = 0; offset < frames; offset += HZ) {
      const size = Math.min(HZ, frames - offset);
      const music = new Float32Array(size * 2);

      const effects = mix(offset, size, music);
      const pcm = Buffer.allocUnsafe(size * 4);
      for (let i = 0; i < size; i++) {
        const pos = offset + i;
        const tail = Math.max(0, Math.min(1, (trackFrames - 1 - pos) / fade));
        const gain = Math.min(1, pos / (HZ * (soft ? .18 : .012))) * Math.sin(tail * Math.PI / 2);
        const fxGain = Math.min(1, (frames - 1 - pos) / (HZ * .04));
        for (let ch = 0; ch < 2; ch++) {
          const j = i * 2 + ch;
          const x = music[j] * gain + effects[j] * fxGain;
          // Preserve the ordinary mix, soften transients and leave AAC headroom.
          const limited = Math.abs(x) < .68 ? x : Math.sign(x) * (.68 + .21 * Math.tanh((Math.abs(x) - .68) / .21));
          pcm.writeInt16LE(Math.round(limited * 32767), j * 2);
        }
      }
      fs.writeFileSync(dst, pcm);
    }
  } finally {
    if (dst !== undefined) fs.closeSync(dst);
  }
  return output;
}

function run(dir){
  const plan=JSON.parse(fs.readFileSync(path.join(dir,'plan.json'),'utf8'));
  if(!Number.isFinite(plan.duration)||plan.duration<=0||plan.duration>180)throw Error('Invalid duration');
  return writeMix(plan,plan.duration,dir);
}
if(require.main===module)console.log(run(process.argv[2]));
module.exports={run};
