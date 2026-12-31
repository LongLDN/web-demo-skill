const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { HZ, mixer } = require('./synth.cjs');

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

function decode(input, raw, seconds) {
  if (!input) throw Error('Select a local WAV or MP3 again, or choose a generated style.');
  const format = path.extname(input).slice(1).toLowerCase();
  if (!['wav', 'mp3'].includes(format) || !fs.statSync(input).isFile()) throw Error('Choose a local WAV or MP3 file');
  const ffmpeg = process.env.WEB_DEMO_FFMPEG || require('@ffmpeg-installer/ffmpeg').path;
  execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-nostdin', '-protocol_whitelist', 'file',
    '-f', format, '-i', path.resolve(input), '-t', String(seconds), '-map', '0:a:0', '-ac', '2',
    '-ar', String(HZ), '-f', 'f32le', raw], { windowsHide: true });
  const frames = fs.statSync(raw).size / 8;
  if (!frames) throw Error('This audio file contains no samples');
  return frames;
}

function writeMix(plan, seconds, input, dir) {
  const output = path.join(dir, 'mix.wav');
  const frames = Math.round(seconds * HZ);
  if (frames > (0xffffffff - 36) / 4) throw Error('Split this video into shorter parts for WAV export');
  const custom = plan.sound.music === 'custom' && plan.sound.musicVolume;
  const raw = path.join(dir, 'track.pcm');
  const trackFrames = custom ? Math.min(frames, decode(input, raw, seconds)) : frames;
  const soft = plan.sound.music === 'soft-tech';
  const fade = Math.min(trackFrames / 3, HZ * (soft ? 2.7 : 1.2));
  const mix = mixer(plan, seconds);
  let src, dst;
  try {
    if (custom) src = fs.openSync(raw, 'r');
    dst = fs.openSync(output, 'wx');
    fs.writeFileSync(dst, header(frames));
    for (let offset = 0; offset < frames; offset += HZ) {
      const size = Math.min(HZ, frames - offset);
      const music = new Float32Array(size * 2);
      if (custom) {
        const bytes = Buffer.alloc(size * 8);
        const n = fs.readSync(src, bytes, 0, bytes.length, offset * 8);
        for (let i = 0; i < n / 4; i++) music[i] = bytes.readFloatLE(i * 4) * plan.sound.musicVolume / 100;
      }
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
    if (src !== undefined) fs.closeSync(src);
    if (dst !== undefined) fs.closeSync(dst);
  }
  return output;
}

// The browser file, decoded samples and mix never go into the scenario or the repository.
async function withAudio(plan, input, limit, use) {
  const { sound } = plan;
  if ((!sound.musicVolume || sound.music === 'off') && !plan.cues.length) return use(null);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'web-demo-mix-'));
  try {
    if (typeof input === 'function' && sound.music === 'custom' && sound.musicVolume) input = await input(dir);
    const file = writeMix(plan, Math.min(plan.duration, limit), input, dir);
    return await use(file);
  } finally {
    for (const name of ['mix.wav', 'track.pcm', 'selected.wav', 'selected.mp3']) {
      fs.rmSync(path.join(dir, name), { force: true });
    }
    fs.rmdirSync(dir);
  }
}
module.exports = { withAudio };
