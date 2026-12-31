#!/usr/bin/env node
const fs = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');
const { check, loadJSON, validatePlan, validateStyle, readTimeline } = require('./config.cjs');
const { soundOptions } = require('./timing.cjs');

const help = [
  'Web Demo 2.0  |  Agent skill  |  Node 20+ and Chrome or Edge',
  '  npm start -- "http://localhost:5173"    Tour the page without clicking',
  '  npm start -- story.json                 Follow a scenario',
  '  npm run sample                          Try an offline example',
  '  npm start -- --render web-demo-output   Reuse captured shots',
  '',
  '  --preview        Create cover and contact sheet, skip MP4 encoding',
  '  --out DIR        New capture directory (default web-demo-output, then -2, -3, ...)',
  '  --name TEXT      Product name',
  '  --fps N          24, 30 (default) or 60',
  '  --music STYLE    soft-tech, technology (default), corporate, cinematic, lofi, energetic or off',
  '  --seed N         Repeatable variation, 1 to 2147483647',
  '  --beat-sync      Align cuts to generated beats without changing total frames',
  '  --music-volume N Music level 0–100 (default 65)',
  '  --sfx-volume N   Effects level 0–100 (default 55)',
  '  --silent         Export without an audio track',
  '  --audio FILE     Use a local WAV or MP3 instead of generated music',
  '  --render DIR     Read DIR/timeline.json and replace rendered outputs in DIR',
  '  --product-reel   Apply product reel defaults to a new capture',
  '  --sample         Use the bundled offline site',
  '  --help           Show usage'
].join('\n');

function newDirectory(out, root = process.cwd()) {
  if (out) {
    const dir = path.resolve(out);
    check(!fs.existsSync(dir), 'Choose a new --out directory or use --render to reuse the shots.');
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  }
  for (let i = 1; ; i++) {
    const dir = path.resolve(root, 'web-demo-output' + (i === 1 ? '' : '-' + i));
    try { fs.mkdirSync(dir); return dir; }
    catch (err) { if (err.code !== 'EEXIST') throw err; }
  }
}

function chooseSound(opts, saved, preview) {
  check(!(opts.audio && opts.music), 'Choose --audio or --music');
  if (opts.silent) {
    check(!opts.audio && !opts.music && !opts['beat-sync'], 'Do not combine --silent with a track or beat sync');
    return soundOptions({ music: 'off', sfxVolume: 0 });
  }
  const sound = { ...soundOptions(saved) };
  if (opts.audio) {
    if (sound.music !== 'custom') {
      sound.musicVolume = 100;
      sound.sfxVolume = 0;
    }
    sound.music = 'custom';
  } else if (opts.music !== undefined) {
    check(opts.music !== 'custom', 'Use --audio FILE for custom music');
    sound.music = opts.music;
  }
  if (['off', 'custom'].includes(sound.music)) sound.beatSync = false;
  if (opts['beat-sync']) sound.beatSync = true;
  for (const [arg, key] of [['seed', 'seed'], ['music-volume', 'musicVolume'], ['sfx-volume', 'sfxVolume']]) {
    if (opts[arg] !== undefined) {
      check(opts[arg].trim(), 'Provide a number for --' + arg);
      sound[key] = Number(opts[arg]);
    }
  }
  if (sound.music === 'custom' && sound.musicVolume && !preview) {
    check(opts.audio, 'Reselect the file with --audio FILE or choose --music STYLE');
  }
  return soundOptions(sound);
}

function productReelDefaults(raw) {
  return {
    fps: 30, theme: 'aurora', ...raw,
    sound: {
      music: 'soft-tech', musicVolume: 70, sfxVolume: 34, seed: 17,
      beatSync: !['off', 'custom'].includes(raw.sound?.music), ...raw.sound
    }
  };
}

async function main() {
  const { values: opts, positionals } = parseArgs({ allowPositionals: true, options: {
    'product-reel': { type: 'boolean' }, sample: { type: 'boolean' }, help: { type: 'boolean', short: 'h' }, preview: { type: 'boolean' },
    name: { type: 'string' }, out: { type: 'string' }, fps: { type: 'string' },
    music: { type: 'string' }, seed: { type: 'string' }, silent: { type: 'boolean' },
    'beat-sync': { type: 'boolean' }, 'sfx-volume': { type: 'string' }, 'music-volume': { type: 'string' },
    audio: { type: 'string' }, render: { type: 'string' }
  } });
  if (opts.help) return console.log(help);
  if (!process.argv.slice(2).length) {
    if (!process.stdin.isTTY) return console.log(help);
    const prompt = require('node:readline/promises').createInterface({ input: process.stdin, output: process.stdout });
    try {
      const url = (await prompt.question('Website URL (https://... or http://localhost:...)  |  Enter = offline sample\n> ')).trim();
      if (url) {
        check(/^https?:\/\//i.test(url), 'The URL must start with http:// or https://');
        positionals.push(url);
      } else opts.sample = true;
    } finally { prompt.close(); }
  }
  check(positionals.length + Number(!!opts.sample) + Number(!!opts.render) === 1, 'Choose one URL, JSON file, --sample or --render DIR');
  check(!opts.render || !opts.out, '--render writes into its existing directory');
  if (opts.audio) check(/\.(wav|mp3)$/i.test(opts.audio) && fs.existsSync(opts.audio), 'Choose an existing WAV or MP3');
  const style = {};
  if (opts.name !== undefined) style.name = opts.name;
  if (opts.fps !== undefined) style.fps = Number(opts.fps);
  let dir, movie;
  check(!(opts.render && opts['product-reel']), 'Use --product-reel on capture. Saved takes already include their style.');
  if (opts.render) {
    dir = path.resolve(opts.render);
    movie = readTimeline(dir);
    movie.sound = chooseSound(opts, movie.sound, opts.preview);
    Object.assign(movie, style);
    validateStyle(movie);
  } else {
    const input = opts.sample ? path.join(__dirname, '../assets/sample.json') : positionals[0];
    const raw = /^https?:\/\//i.test(input) ? { url: input } : loadJSON(input);
    const plan = validatePlan({ ...(opts['product-reel'] ? productReelDefaults(raw) : raw), ...style });
    plan.sound = chooseSound(opts, plan.sound, opts.preview);
    dir = newDirectory(opts.out);
    console.log('Capturing into ' + dir);
    movie = await require('./capture.cjs').capture(plan, dir, opts.sample);
  }
  await require('./render.cjs').render(movie, dir, opts);
}

module.exports = { newDirectory, chooseSound, productReelDefaults };
if (require.main === module) main().catch(err => {
  console.error('Web Demo  ' + (err.message || err));
  if (err.code === 'MODULE_NOT_FOUND') console.error('Run npm ci in the web-demo folder.');
  process.exitCode = 1;
});
