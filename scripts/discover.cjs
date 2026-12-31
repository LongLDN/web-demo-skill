// Discover distinct views, including cards sharing a single screen. Never click a guessed control.
async function discover(page, masks) {
  return page.evaluate(selectors => {
    const limit = Math.max(0, document.documentElement.scrollHeight - innerHeight);
    const nodes = [...document.querySelectorAll('h1,h2,h3,[role=heading],main button,main a[href]')];
    const targets = nodes.flatMap(el => {
      const rect = el.getBoundingClientRect();
      const caption = el.innerText?.replace(/\s+/g,' ').trim().slice(0,100);
      if (!caption || rect.width < 8 || rect.height < 8 || rect.right <= 0 || rect.left >= innerWidth ||
        !el.checkVisibility({ opacityProperty:true, visibilityProperty:true }) ||
        selectors.some(sel => el.closest(sel) || el.querySelector(sel))) return [];
      return [{el, caption, top:Math.round(rect.top+scrollY), control:el.matches('a,button')}];
    }).sort((a,b)=>a.top-b.top);
    const first = targets.find(t=>!t.control && t.top >= 0 && t.top < innerHeight*.8);
    const stops = [{ y:0, kind:'intro', caption:first?.caption }];
    const names = new Set([first?.caption]);
    for (const t of targets) {
      if (t.control || t.top < 0 || names.has(t.caption)) continue;
      const y = Math.max(0,Math.min(limit,t.top-120));
      if (y - stops.at(-1).y < 260) continue;
      names.add(t.caption);
      stops.push({y, caption:t.caption});
      if (stops.length >= 12) break;
    }
    if (stops.length === 1 && limit > innerHeight * .35) {
      const count = Math.min(4,Math.ceil(limit/innerHeight));
      for (let n=1;n<=count;n++) stops.push({ y:Math.round(limit*n/count), caption:'Section ' + (n+1) });
    }
    if (stops.length <= 3) {
      for (const t of targets) {
        if (names.has(t.caption) || t.top < 0) continue;
        const y = Math.max(0,Math.min(limit,t.top-220));
        const box = t.el.getBoundingClientRect();
        names.add(t.caption);
        stops.push({y, caption:t.caption, kind:'feature', zoom:1.24,
          aim:[(box.left+box.width/2)/innerWidth,(t.top-y+box.height/2)/innerHeight].map(v=>Math.max(0,Math.min(1,v)))});
        if (stops.length === 6) break;
      }
    }
    return stops;
  }, ['input[type=password]', ...masks]);
}
module.exports = { discover };
