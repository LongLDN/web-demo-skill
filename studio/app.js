'use strict';
const $ = id => document.getElementById(id);
const words = {
  en: {
    sound: 'Audio', music: 'Music style', musicVolume: 'Music volume', sfxVolume: 'Effects volume',
    beatSync: 'Sync cuts to the beat', mute: 'Mute all', shuffle: 'New melody', listen: 'Preview audio',
    custom: 'My WAV or MP3', off: 'No music', listening: 'Mixing audio', missing: 'Choose a WAV or MP3 on your device.',
    soundHint: 'Music and effects are generated offline. Capture scenes to hear up to 12 seconds of the mix.',
    syncHint: 'Cuts snap to nearby beats when possible. Total duration stays the same.',
    localHint: 'Select a track you have permission to use. The file stays local. Reselect it for future sessions.',
    variation: 'Melody', chooseTake: 'Capture scenes before previewing the mix.',
    title: 'Create a website walkthrough', local: 'Running locally', url: 'Website URL',
    hint: 'Open a public page or a running localhost site. The tour scrolls without clicking.',
    capture: 'Capture scenes', sample: 'Try the offline example', name: 'Project name', auto: 'Use page title',
    color: 'Accent color', fps: 'Frame rate', example: 'Example video frame', preview: 'Scene preview',
    folder: 'Open folder', export: 'Export MP4', scenes: 'Scenes', edit: 'Select a number to preview. Edit the caption and seconds below.',
    privacy: 'Captures stay on this computer. Review screenshots and captions for personal details before sharing.',
    capturing: 'Capturing scenes', exporting: 'Rendering video', saved: 'Video saved', ready: 'Review your scenes below before exporting.',
    caption: 'Caption', seconds: 'Seconds', scene: 'Scene', count: 'scenes', invalid: 'Fill in each caption and enter 1.5 to 60 seconds per scene.',
    changed: 'Capture the new address to update the preview.', failed: 'Could not finish this step.',
    address: 'Enter a full URL starting with http:// or https://.',
    load: 'Could not open the site. Check the URL and make sure the website is running.'
  },
  vi: {
    sound: 'Âm thanh', music: 'Phong cách nhạc', musicVolume: 'Âm lượng nhạc', sfxVolume: 'Âm lượng hiệu ứng',
    beatSync: 'Chuyển cảnh theo nhịp', mute: 'Tắt mọi âm thanh', shuffle: 'Giai điệu mới', listen: 'Nghe thử',
    custom: 'Tệp WAV hoặc MP3 của tôi', off: 'Không nhạc nền', listening: 'Đang phối âm', missing: 'Chọn tệp WAV hoặc MP3 trên máy.',
    soundHint: 'Nhạc và hiệu ứng được tạo ngoại tuyến. Chụp các cảnh để nghe thử tối đa 12 giây.',
    syncHint: 'Điểm chuyển cảnh sẽ dịch tới nhịp gần nhất khi có thể. Tổng thời lượng giữ nguyên.',
    localHint: 'Chọn tệp bạn có quyền sử dụng. Tệp được xử lý trên máy và cần chọn lại trong phiên mới.',
    variation: 'Giai điệu', chooseTake: 'Chụp các cảnh trước khi nghe thử.',
    title: 'Tạo video giới thiệu website', local: 'Chạy trên máy', url: 'Địa chỉ website',
    hint: 'Dán địa chỉ trang công khai hoặc localhost đang chạy. Công cụ tự cuộn trang, không nhấp nút.',
    capture: 'Chụp các cảnh', sample: 'Dùng thử ví dụ ngoại tuyến', name: 'Tên dự án', auto: 'Dùng tiêu đề trang',
    color: 'Màu nhấn', fps: 'Số khung/giây', example: 'Khung hình mẫu', preview: 'Xem trước cảnh',
    folder: 'Mở thư mục', export: 'Xuất MP4', scenes: 'Các cảnh', edit: 'Chọn số để xem cảnh. Bạn có thể sửa chú thích và số giây.',
    privacy: 'Ảnh được lưu trên máy này. Kiểm tra thông tin cá nhân trong ảnh và chú thích trước khi chia sẻ.',
    capturing: 'Đang chụp cảnh', exporting: 'Đang dựng video', saved: 'Đã lưu video', ready: 'Kiểm tra các cảnh bên dưới trước khi xuất video.',
    caption: 'Chú thích', seconds: 'Số giây', scene: 'Cảnh', count: 'cảnh', invalid: 'Nhập chú thích và thời lượng từ 1,5 đến 60 giây cho mỗi cảnh.',
    changed: 'Chụp lại địa chỉ mới để cập nhật bản xem trước.', failed: 'Không thể hoàn tất thao tác.',
    address: 'Nhập địa chỉ đầy đủ bắt đầu bằng http:// hoặc https://.',
    load: 'Không mở được website. Kiểm tra địa chỉ và đảm bảo trang đang chạy.'
  }
};
let take, job, index = 0, timer, pending = Promise.resolve();
let seed = 1;
const t = key => words[$('lang').value][key];
const dirty = () => take && take.source !== $('url').value.trim();
function status(message = '', error = false) {
  $('status').textContent = message;
  $('status').classList.toggle('error', error);
}
function showError(err) {
  const message = err.message.replace(/^.*?Error: /, '').split('\n')[0];
  status(/page.goto|net::ERR|Page returned HTTP/.test(message) ? t('load') : t('failed') + ' ' + message, true);
}
function soundSettings() {
  if ($('mute').checked) return { music: 'off', sfxVolume: 0, seed };
  const music = $('music').value;
  return { music, seed, musicVolume: Number($('musicVolume').value), sfxVolume: Number($('sfxVolume').value),
    beatSync: !['custom', 'off'].includes(music) && $('beatSync').checked };
}
function stopListening() {
  const player = $('player');
  if (player.hidden) return;
  player.pause();
  player.removeAttribute('src');
  player.load();
  player.hidden = true;
}
function hasTrack() {
  const s = soundSettings();
  if (s.music !== 'custom' || !s.musicVolume || $('track').files.length) return true;
  status(t('missing'), true);
  return false;
}
function updateAudio() {
  const s = soundSettings();
  const muted = $('mute').checked, custom = s.music === 'custom';
  const generated = s.music !== 'off' && !custom;
  $('musicLevel').textContent = $('musicVolume').value + '%';
  $('sfxLevel').textContent = $('sfxVolume').value + '%';
  $('track').hidden = !custom;
  $('shuffle').hidden = !generated;
  $('shuffle').disabled = !!job || !take || dirty();
  $('beatSync').closest('label').hidden = !generated;
  $('music').disabled = !!job || muted;
  $('musicVolume').disabled = !!job || s.music === 'off';
  $('sfxVolume').disabled = !!job || muted;
  $('listen').disabled = !!job || !take || dirty() || (!s.sfxVolume && (s.music === 'off' || !s.musicVolume));
  $('soundHint').textContent = t(custom ? 'localHint' : s.beatSync ? 'syncHint' : 'soundHint');
  if (generated && seed !== 1) $('soundHint').textContent += '  ·  ' + t('variation') + ' ' + seed;
}
function update() {
  updateAudio();
  $('export').disabled = !!job || !take || dirty();
  $('folder').hidden = !take;
  const scenes = take?.scenes;
  const fps = Number($('fps').value);
  const frames = scenes?.reduce((n, s) => n + Math.round(s.seconds * fps), 0);
  $('duration').textContent = scenes
    ? scenes.length + ' ' + (scenes.length === 1 && $('lang').value === 'en' ? 'scene' : t('count')) + ' · ' + (frames / fps).toFixed(1) + ' s · ' + fps + ' fps'
    : '4 ' + t('count') + ' · 14 s · 30 fps';
  for (const button of document.querySelectorAll('[data-color]')) {
    button.setAttribute('aria-pressed', button.dataset.color === $('accent').value);
  }
}
function translate() {
  document.documentElement.lang = $('lang').value;
  document.querySelectorAll('[data-t]').forEach(el => el.textContent = t(el.dataset.t));
  $('name').placeholder = take?.name || t('auto');
  $('accent').setAttribute('aria-label', t('color'));
  if (take) rows();
  update();
}
function edits() {
  return { scenes: take.scenes, name: $('name').value, accent: $('accent').value, fps: Number($('fps').value), sound: soundSettings(), index };
}
const valid = () => take.scenes.every(s => s.caption.trim() && s.seconds >= 1.5 && s.seconds <= 60);
function refresh() {
  clearTimeout(timer);
  update();
  if (!take || job || dirty() || !valid()) return;
  timer = setTimeout(() => {
    pending = pending.then(async () => {
      if (job) return;
      const image = await window.studio('frame', edits());
      $('preview').src = image;
      $('preview').alt = take.scenes[index].caption;
    }).catch(showError);
  }, 160);
}
function rows() {
  $('list').replaceChildren();
  take.scenes.forEach((s, i) => {
    const row = document.createElement('div');
    row.className = 'scene';
    const choose = document.createElement('button');
    choose.textContent = String(i + 1).padStart(2, '0');
    choose.setAttribute('aria-label', t('scene') + ' ' + (i + 1));
    choose.setAttribute('aria-pressed', i === index);
    const caption = document.createElement('input');
    const seconds = document.createElement('input');
    const unit = document.createElement('span');
    caption.value = s.caption;
    caption.maxLength = 140;
    caption.setAttribute('aria-label', t('caption') + ' ' + (i + 1));
    Object.assign(seconds, { type: 'number', min: 1.5, max: 60, step: .1, value: s.seconds });
    seconds.setAttribute('aria-label', t('seconds') + ' ' + (i + 1));
    unit.textContent = 's';
    function select() {
      index = i;
      document.querySelectorAll('.scene button').forEach(b => b.setAttribute('aria-pressed', b === choose));
      refresh();
    }
    choose.onclick = select;
    caption.oninput = () => { s.caption = caption.value; select(); };
    seconds.oninput = () => { stopListening(); s.seconds = Number(seconds.value); select(); };
    row.append(choose, caption, seconds, unit);
    $('list').append(row);
  });
}
window.showProgress = (n, all) => status(t(job) + '  ' + n + ' / ' + all);
async function run(key, action) {
  if (job) return;
  stopListening();
  clearTimeout(timer);
  job = key;
  const controls = [...document.querySelectorAll('button, input, select')];
  controls.forEach(c => c.disabled = true);
  status(t(key) + '…');
  try {
    await pending;
    await action();
  } catch (err) { showError(err); }
  finally {
    job = null;
    controls.forEach(c => c.disabled = false);
    update();
  }
}
async function capture(sample) {
  const url = $('url').value.trim();
  if (!sample && !/^https?:\/\//i.test(url)) return status(t('address'), true);
  await run('capturing', async () => {
    const result = await window.studio('capture', { url, sample, lang: $('lang').value });
    if (sample) $('url').value = '';
    take = { ...result, source: $('url').value.trim() };
    seed = result.seed;
    index = 0;
    $('viewTitle').dataset.t = 'preview';
    $('editor').hidden = false;
    translate();
    status(t('ready'));
  });
  refresh();
}
$('lang').value = navigator.language.toLowerCase().startsWith('vi') ? 'vi' : 'en';
$('lang').onchange = () => { translate(); status(dirty() ? t('changed') : ''); };
$('url').oninput = () => { stopListening(); status(dirty() ? t('changed') : ''); update(); };
$('capture').onsubmit = e => { e.preventDefault(); capture(false); };
$('sample').onclick = () => capture(true);
$('options').oninput = refresh;
$('fps').onchange = stopListening;
document.querySelector('.sound').oninput = () => { stopListening(); updateAudio(); };
$('shuffle').onclick = () => {
  seed = seed % 999999 + 1;
  stopListening();
  updateAudio();
};
$('listen').onclick = async () => {
  if (!take || dirty()) return status(t('chooseTake'), true);
  if (!valid()) return status(t('invalid'), true);
  if (!hasTrack()) return;
  await run('listening', async () => {
    const player = $('player');
    player.src = await window.studio('listen', edits());
    player.hidden = false;
    status();
    await player.play().catch(() => {}); // Native controls remain available if autoplay is blocked.
  });
};
document.querySelectorAll('[data-color]').forEach(b => b.onclick = () => {
  $('accent').value = b.dataset.color;
  refresh();
});
$('export').onclick = async () => {
  if (!valid()) return status(t('invalid'), true);
  if (!hasTrack()) return;
  await run('exporting', async () => {
    const report = await window.studio('export', edits());
    status(t('saved') + ' · ' + report.seconds + ' s · ' + report.file);
  });
  refresh();
};
$('folder').onclick = async () => {
  try { await pending; await window.studio('folder'); status(take.dir); }
  catch { status(take.dir); }
};
translate();
