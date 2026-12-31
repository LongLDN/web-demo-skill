// Shared by the editor and node:test. Work in integer frames even at 24 fps.
function fit(scenes, seconds, fps) {
  const live = scenes.filter(s => s.enabled);
  const min = 1.5 * fps, max = 60 * fps;
  const total = Math.round(seconds * fps);
  if (!live.length || !Number.isFinite(total) || total < min * live.length || total > max * live.length)
    throw Error('Duration: ' + 1.5 * live.length + ' – ' + 60 * live.length + ' s');
  const frames = live.map(() => min);
  let rest = total - live.length * min;
  while (rest) {
    const weights = live.map((s,i) => frames[i] === max ? 0 : (s.priority ? 1.65 :
      s.kind === 'feature' ? 1.4 : s.kind === 'walkthrough' ? 1 : .7));
    let weight = weights.reduce((a,b) => a + b, 0);
    for (const [i,w] of weights.entries()) {
      if (!w) continue;
      const extra = Math.min(rest, max - frames[i], Math.round(rest * w / weight));
      frames[i] += extra;
      rest -= extra;
      weight -= w;
    }
  }
  live.forEach((s,i) => { s.seconds = frames[i] / fps; });
}

const topics = [
  ['pricing','price','plans','bang gia','chi phi','goi dich vu','gia'],
  ['signup','sign up','get started','register','dang ky','bat dau'],
  ['features','tools','tinh nang','cong cu'],
  ['search','find','loc','tim kiem','filter'],
  ['chart','analytics','thong ke','traffic','truy cap','bieu do'],
  ['comparison','compare','so sanh','30 days','30 ngay'],
  ['report','bao cao','insights'],
  ['review','testimonial','ratings','danh gia','nhan xet'],
  ['faq','questions','cau hoi'],
  ['contact','lien he','support','ho tro'],
  ['login','sign in','dang nhap'],
  ['checkout','cart','gio hang','thanh toan'],
  ['blog','posts','bai viet']
];
function terms(text) {
  const plain = ' ' + text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
    .replace(/đ/g,'d').replace(/[^\p{L}\p{N}]+/gu,' ').trim() + ' ';
  const words = new Set(plain.trim().split(' ').filter(w => w.length >= 3 &&
    !['cho','the','and','cac','show','demo','trong','cua','nhung','trang','focus','with','then'].includes(w)));
  topics.forEach((group,i) => {
    if (group.some(k => plain.includes(' ' + k + ' '))) words.add('#' + i);
  });
  return words;
}

// A leading minus hides matches. Other requests promote matching shots in the order given.
function suggest(scenes, brief) {
  const lines = brief.split(/[\n,;]+/).map(l=>l.trim().replace(/^(bỏ qua|bỏ|loại|skip|hide|exclude)\s+/iu,'-')).filter(Boolean);
  const hits = new Set();
  const ranked = scenes.map((s,i) => {
    const words = terms(s.caption);
    let order = Infinity, score = 0, hide = false;
    if (s.kind !== 'outro') lines.forEach((line,k) => {
      const match = [...terms(line)].reduce((n,t)=>n + (words.has(t) ? (t[0]==='#' ? 4 : 1) : 0), 0);
      if (!match) return;
      hits.add(k);
      if (line.startsWith('-')) hide = true;
      else if (k < order) { order = k; score = match; }
    });
    const priority = !hide && score > 0;
    const rank = s.kind === 'intro' ? -1 : s.kind === 'outro' ? lines.length + 1 :
      priority ? order : lines.length;
    return {scene:{...s, enabled: !hide, priority}, rank, score, i};
  });
  if (lines.length) ranked.sort((a,b)=> a.rank-b.rank || b.score-a.score || a.i-b.i);
  return {scenes:ranked.map(r=>r.scene), missing:lines.filter((_,k)=>!hits.has(k))};
}

const story = { fit, suggest };
if (typeof module !== 'undefined') module.exports = story;
