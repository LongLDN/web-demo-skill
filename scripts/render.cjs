const fs = require('node:fs');
const path = require('node:path');
const { spawn, execFileSync } = require('node:child_process');
const { once } = require('node:events');
const { createCanvas } = require('@napi-rs/canvas');
const { stage } = require('./stage.cjs');
const { check } = require('./config.cjs');
const { schedule } = require('./timing.cjs');
const { withAudio } = require('./audio.cjs');

function outputPrefix(movie) {
  return ['tall','square'].includes(movie.aspect) ? movie.aspect+'-' : '';
}

function verify(file, fps, frames, audio, {width:W,height:H}) {
  const ffprobe = process.env.WEB_DEMO_FFPROBE || require('@ffprobe-installer/ffprobe').path;
  const data = JSON.parse(execFileSync(ffprobe, ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file],
    { windowsHide: true, encoding: 'utf8' }));
  const v = data.streams.find(s => s.codec_type === 'video');
  const a = data.streams.find(s => s.codec_type === 'audio');
  check(v?.codec_name === 'h264' && v.width === W && v.height === H, 'Unexpected video format');
  check(+v.nb_frames === frames && Math.abs(+v.duration - frames / fps) < 1 / fps, 'Unexpected frame count or duration');
  check(audio ? a?.codec_name === 'aac' : !a, 'Unexpected audio format');
  if (a) {
    check(+a.sample_rate === 48000 && a.channels === 2, 'Expected 48 kHz stereo');
    check(Math.abs(+a.duration - frames / fps) <= .06, 'Audio is out of sync');
  }
  return { width: W, height: H, video: v.codec_name, audio: a?.codec_name || null, fps, frames,
    seconds: +v.duration, bytes: +data.format.size };
}

async function render(movie, dir, { preview, audio, progress = () => {} }) {
  const plan = schedule(movie);
  const { fps, lengths } = plan;
  const scenes = movie.scenes.map((s, i) => ({ ...s, seconds: lengths[i] / fps }));
  const { surface, draw, warnings } = stage({ ...movie, scenes }, dir, plan);
  for (const warning of warnings) console.warn('Check ' + warning);
  plan.warnings = warnings;
  const output = name => path.join(dir, outputPrefix(movie) + name);
  const columns = Math.min(scenes.length, 2);
  // An odd set uses a full-width first shot above the paired rows.
  const largeCover = columns === 2 && scenes.length % 2 === 1;
  const rows = largeCover ? 2 + (scenes.length - 1) / 2 : scenes.length / columns;
  const cw = surface.width === 1920 ? 640 : 360, ch = Math.round(cw*surface.height/surface.width);
  const sheet = createCanvas(cw * columns, ch * rows);
  const ctx = sheet.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  for (let i = 0; i < scenes.length; i++) {
    await draw(i, .88);
    if (!i) fs.writeFileSync(output('cover.jpg'), surface.toBuffer('image/jpeg', 95));
    if (largeCover && !i) ctx.drawImage(surface, 0, 0, cw*2, ch*2);
    else {
      const slot = largeCover ? i + 3 : i;
      ctx.drawImage(surface, (slot % columns) * cw, Math.floor(slot / columns) * ch, cw, ch);
    }
  }
  fs.writeFileSync(output('preview.jpg'), sheet.toBuffer('image/jpeg', 92));
  console.log('Preview  ' + output('preview.jpg'));
  if (preview) return;
  return withAudio(plan, audio, Infinity, mix => encode(plan, mix, surface, draw, progress, output));
}

async function encode(plan, audio, surface, draw, progress, output) {
  const { fps, lengths, count, duration } = plan;
  const args = ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pixel_format', 'rgba',
    '-video_size', surface.width + 'x' + surface.height, '-framerate', String(fps), '-i', 'pipe:0'];
  if (audio) {
    args.push('-f', 'wav', '-i', audio, '-map', '0:v:0', '-map', '1:a:0', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000');
  }
  const tmp = output('rendering.mp4');
  args.push('-t', String(duration), '-c:v', 'libx264', '-preset', 'veryfast', '-threads', '6',
    '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', tmp);
  const ffmpeg = process.env.WEB_DEMO_FFMPEG || require('@ffmpeg-installer/ffmpeg').path;
  const proc = spawn(ffmpeg, args, { windowsHide: true, stdio: ['pipe', 'ignore', 'inherit'] });
  const done = once(proc, 'close');
  let pipeError;
  proc.stdin.on('error', err => { pipeError = err; });
  try {
    for (const [i, length] of lengths.entries()) {
      console.log('Rendering ' + (i + 1) + '/' + lengths.length);
      progress(i + 1, lengths.length);
      for (let frame = 0; frame < length; frame++) {
        await draw(i, frame / (length - 1));
        check(proc.exitCode === null && !pipeError, 'Encoder stopped early');
        if (!proc.stdin.write(surface.data())) await once(proc.stdin, 'drain');
      }
    }
  } finally {
    proc.stdin.end();
    const [code] = await done;
    check(code === 0 && !pipeError, 'FFmpeg failed. Check the audio file and free disk space.');
  }
  const report = verify(tmp, fps, count, audio, surface);
  report.warnings = plan.warnings;
  report.mix = { ...plan.sound, bpm: plan.bpm, cuts: plan.cuts, cues: plan.cues };
  fs.renameSync(tmp, output('demo.mp4'));
  fs.writeFileSync(output('quality.json'), JSON.stringify(report, null, 2) + '\n');
  console.log('Verified ' + report.seconds + 's at ' + fps + ' fps  ' + output('demo.mp4'));
  return report;
}
module.exports = { render, outputPrefix, encode };
