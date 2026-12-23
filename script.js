(function () {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const EMAIL = 'nikunjpahwa2000@gmail.com';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const track = (name, data) => { try { if (window.gtag) window.gtag('event', name, data || {}); if (window.clarity) window.clarity('event', name); } catch (e) { /* analytics is optional */ } };
const TEST = /[?&]shot/.test(location.search);

/* ---------------- the section buttons, and moving between sections ---------------- */
const page = { ride: null, moving: false };
{
  const nav = $('#nav'), here = $('.here'), links = $$('a', nav), secs = $$('main > section'), root = document.documentElement;
  const linkFor = (id) => links.find((a) => a.hash === '#' + (id === 'try' ? 'work' : id));
  let now = links[0], busy = false, run = 0;
  /* a dark marker slides to the section you are in */
  const place = (still) => { if (still) here.style.transition = 'none'; here.style.width = now.offsetWidth + 'px'; here.style.transform = `translateX(${now.offsetLeft}px)`; if (still) { void here.offsetWidth; here.style.transition = ''; } };
  const light = (a) => { if (!a || a === now) return; now.removeAttribute('aria-current'); now = a; now.setAttribute('aria-current', 'true'); place(false); };
  const current = () => { const line = innerHeight * 0.42; let c = secs[0]; for (const s of secs) if (s.getBoundingClientRect().top <= line) c = s; return c.id; };
  let queued = false; addEventListener('scroll', () => { if (queued || busy) return; queued = true; requestAnimationFrame(() => { queued = false; if (!busy) light(linkFor(current())); }); }, { passive: true });
  new ResizeObserver(() => place(true)).observe(nav); if (document.fonts) document.fonts.ready.then(() => place(true));

  const top = (el) => el.id === 'top' ? 0 : Math.max(0, Math.min(root.scrollHeight - innerHeight, Math.round(el.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(root).scrollPaddingTop) || 0) * (el.matches('.contact') ? 0.72 : 1))));
  const land = (y) => { scrollTo(0, y); if (page.ride) page.ride.arrive(); light(linkFor(current())); };

  /* Near: glide there. Far: this page pulls away and the next one arrives, in the direction of travel. */
  async function move(y, ms) {
    const from = scrollY, far = Math.abs(y - from) / innerHeight, id = ++run; if (page.ride) page.ride.release();
    if (calm.matches || far < 0.002) { land(y); return; }
    busy = page.moving = true;
    if (far <= 2.2) {
      const len = ms || clamp(420 + far * 330, 480, 1000), t0 = performance.now(); let stop = false; const quit = () => { stop = true; }; ['wheel', 'touchstart', 'keydown'].forEach((e) => addEventListener(e, quit, { passive: true, once: true }));
      await new Promise((done) => { const step = (t) => { const k = clamp((t - t0) / len, 0, 1); if (stop || id !== run) return done(); scrollTo(0, mix(from, y, k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2)); if (k < 1) requestAnimationFrame(step); else done(); }; requestAnimationFrame(step); });
      ['wheel', 'touchstart', 'keydown'].forEach((e) => removeEventListener(e, quit));
    } else {
      root.style.setProperty('--way', y > from ? 1 : -1);
      if (document.startViewTransition) { const v = document.startViewTransition(() => land(y)); [v.ready, v.updateCallbackDone].forEach((q) => q.catch(() => {})); await v.finished.catch(() => {}); if (id === run && Math.abs(scrollY - y) > 2 && !v) land(y); }
      else { const veil = document.createElement('div'); veil.className = 'veil'; document.body.append(veil); await veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 170, easing: 'ease-in', fill: 'forwards' }).finished; land(y); await veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: 'ease-out', fill: 'forwards' }).finished; veil.remove(); }
    }
    if (id === run) { busy = page.moving = false; light(linkFor(current())); }
  }
  const note = (fn, y, hash) => { try { history[fn]({ y }, '', hash); } catch (e) { /* some previews don’t allow this */ } };
  function open(el, y, hash) { if (page.ride && current() === 'top' && el.id !== 'top') page.ride.leave(); note('replaceState', scrollY); note('pushState', y, hash); light(linkFor((el.closest('main > section') || el).id)); return move(y); }
  page.halt = () => { run++; busy = page.moving = false; };
  page.open = (el) => open(el, top(el), '#' + el.id);

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return; const el = document.getElementById(a.hash.slice(1)); if (!el) return; e.preventDefault();
    // the Ride button brings you back to the stop you left; your name, or a second tap, goes to the start
    const back = el.id === 'top' && page.ride && !a.hasAttribute('data-start') && current() !== 'top' ? page.ride.left() : 0;
    open(el, el.id === 'top' ? back : top(el), a.hash);
    if (!nav.contains(a)) { el.tabIndex = -1; el.style.outline = 'none'; el.focus({ preventScroll: true }); }
  });
  try { history.scrollRestoration = 'manual'; } catch (e) { /* fine without it */ }
  addEventListener('popstate', (e) => { const el = document.getElementById(location.hash.slice(1)); move(e.state && typeof e.state.y === 'number' ? e.state.y : el ? top(el) : 0); });
  addEventListener('pagehide', () => note('replaceState', scrollY));
  page.start = () => { const s = history.state, el = document.getElementById(location.hash.slice(1)); if (s && typeof s.y === 'number') scrollTo(0, s.y); else if (el && el.id !== 'top') scrollTo(0, top(el)); light(linkFor(current())); place(true); };
}

/* ---------------- the ride ---------------- */
(function () {
  const ride = $('.ride'), stage = $('.stage'), box = $('.city'), canvas = $('#city'), tagBox = $('.tags'), words = $$('.stop'), dots = $$('.track button'), you = $('.you'), next = $('.next'), back = $('.back'), count = $('#count');
  const city = new window.City(canvas), flat = !city.gl; if (flat) box.classList.add('flat');
  const N = words.length, names = dots.map((b) => b.textContent.trim());
  let W = 0, H = 0, at = [], mid = [], p = 0, v = 0, goal = 0, T = 6, last = 0, raf = 0, fly = null, drive = null, quiet = 0, slow = [], n = 0, shown = 0, seen = true, turn = 0, pointer = 0, idle = 0, held = false, base = 0, was = 0, rate = 0, fresh = false, kept = null;

  const tags = [];
  if (!flat) {
    city.stops.forEach((s, i) => { if (!i) return; const b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.textContent = names[i]; b.addEventListener('click', () => go(i)); tagBox.append(b); tags.push({ el: b, i, x: s.at[0], y: city.roof + 0.55, z: s.at[1] }); });
    city.notes.forEach((q) => { const b = document.createElement('span'); b.textContent = q.text; if (q.cls) b.className = q.cls; tagBox.append(b); tags.push({ el: b, i: q.stop, x: q.x, y: q.y, z: q.z, hook: q.hook, note: true }); });
  }

  /* Each stop gets a stretch of scrolling, longer where the next station is further away. */
  const HOLD = 0.24, legs = Array.from({ length: N - 1 }, (_, i) => flat ? 60 : city.stops[i + 1].s - city.stops[i].s);
  function measure() {
    base = ride.offsetTop;
    const h = stage.clientHeight; at = [0]; legs.forEach((d, i) => at.push(at[i] + h * (0.75 + 0.55 * clamp(d / 150, 0, 1.7)))); const tall = Math.round(at[N - 1] + h * 1.3) + 'px'; if (ride.style.height !== tall) ride.style.height = tall;
    const w = box.clientWidth, g = box.clientHeight; if (w !== W || g !== H) { W = w; H = g; if (!flat) { city.resize(W, H, window.devicePixelRatio || 1); tags.forEach((t) => { t.w = t.el.offsetWidth; t.h = t.el.offsetHeight; }); fresh = true; } }
    const o = $('.track').getBoundingClientRect().left; mid = dots.map((b) => { const r = b.firstElementChild.getBoundingClientRect(); return r.left + r.width / 2 - o; });
  }
  const toP = (y) => { let i = 0; while (i < N - 1 && y >= at[i + 1]) i++; return i >= N - 1 ? N - 1 : i + clamp(((y - at[i]) / (at[i + 1] - at[i]) - HOLD) / (1 - 2 * HOLD), 0, 1); };
  const toY = (q) => { const i = Math.min(N - 2, Math.floor(q)), f = q - i; return at[i] + (at[i + 1] - at[i]) * (f < 0.001 ? 0 : f > 0.999 ? 1 : HOLD + (1 - 2 * HOLD) * f); };
  const y0 = () => base;
  function read() { idle = 0; const y = scrollY - y0(); if (!page.moving && y < at[N - 1]) kept = null; goal = toP(y); if (calm.matches || flat) goal = Math.round(goal); quiet = 0; wake(); }

  /* Next and Back drive the train; a tap on the line flies there. */
  function go(i) {
    page.halt(); i = clamp(i, 0, N - 1); measure(); const from = Math.round(goal);
    if (calm.matches || flat || Math.abs(i - p) > 1.6) { drive = null; scrollTo(0, y0() + at[i]); read(); }
    else { const d = legs[Math.min(i, from)] || 60; fly = null; drive = { a: p, b: i, t: 0, soft: Math.abs(p - Math.round(p)) > 0.01, len: clamp(1.7 + d / 95, 1.9, 4.4) * Math.max(0.4, Math.abs(i - p)) }; wake(); }
    track('select_content', { content_type: 'metro_stop', item_id: names[i] });
  }
  next.addEventListener('click', () => { const i = drive ? drive.b : Math.round(goal); if (i >= N - 1) { page.open($('#work')); return; } go(i + 1); });
  back.addEventListener('click', () => go((drive ? drive.b : Math.round(goal)) - 1));
  dots.forEach((b, i) => b.addEventListener('click', () => go(i)));
  const release = () => { if (drive) { drive = null; v = rate; } idle = 0; }; // carry the speed over, so letting go is not a jolt
  ['wheel', 'touchstart'].forEach((ev) => addEventListener(ev, release, { passive: true }));
  addEventListener('touchstart', () => { held = true; }, { passive: true }); ['touchend', 'touchcancel'].forEach((ev) => addEventListener(ev, () => { held = false; idle = 0; }, { passive: true }));
  addEventListener('keydown', (e) => { if (!seen || e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return; if (e.key === 'ArrowRight') next.click(); else if (e.key === 'ArrowLeft') back.click(); else if (/^(Arrow|Page|Home|End| )/.test(e.key) && !/BUTTON|A|SUMMARY/.test(document.activeElement.tagName)) release(); });

  /* one message at a time */
  function show(i) {
    if (i === shown) return; shown = i;
    words.forEach((el, k) => { el.classList.toggle('on', k === i); el.inert = k !== i; });
    dots.forEach((b, k) => { if (k === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    stage.dataset.line = words[i].dataset.line; back.disabled = i === 0;
    if (i) { const b = document.createElement('b'); b.textContent = 'Stop '; count.replaceChildren(b, `${i} of ${N - 1}`); } else count.textContent = `${N - 1} stops`; const say = next.firstElementChild; if (i && i < N - 1) { const b = document.createElement('b'); b.textContent = 'Next: '; say.replaceChildren(b, names[i + 1]); next.setAttribute('aria-label', 'Next: ' + names[i + 1]); } else { say.textContent = i ? 'See the details' : 'Start the ride'; next.removeAttribute('aria-label'); }
  }

  function frame(now) {
    raf = 0; const gap = now - last, dt = clamp(gap / 1000, 0.001, 0.06); last = now; n++;
    if (calm.matches || flat) { p = goal; v = 0; T = 6; turn = 0; paint(null); return; }
    T += dt; quiet += dt; idle += dt;
    // stopped between two stations: roll on to the nearer one
    if (!drive && !fly && !held && idle > 0.7 && Math.abs(goal - Math.round(goal)) > 0.004) { const i = Math.round(goal); drive = { a: p, b: i, t: 0, soft: true, len: 0.9 + Math.abs(i - p) * 1.8 }; }
    turn += ((Math.sin(T * 0.16) * 0.07 + pointer * 0.12) - turn) * (1 - Math.exp(-dt * 2.5));
    let cam = null;
    if (drive && drive.y !== undefined && Math.abs(scrollY - drive.y) > 4) { drive = null; read(); } // the scrollbar was dragged: let go
    if (drive) { drive.t = Math.min(1, drive.t + clamp(gap / 1000, 0, 0.1) / drive.len); p = goal = mix(drive.a, drive.b, drive.soft ? drive.t * drive.t * (3 - 2 * drive.t) : drive.t); v = 0; quiet = 0; scrollTo(0, y0() + toY(p)); drive.y = scrollY; if (drive.t >= 1) drive = null; }
    else {
      if (!fly && Math.abs(goal - p) > 1.6) { fly = { from: city.at(p), p0: p, k: 0 }; v = 0; }
      if (fly) { fly.k = Math.min(1, fly.k + dt / 1.6); const e = ease(fly.k), to = city.at(goal), a = fly.from, far = Math.hypot(to.x - a.x, to.z - a.z); cam = {}; for (const k in to) cam[k] = mix(a[k], to[k], e); cam.D += Math.sin(Math.PI * e) * Math.min(18, far * 0.55); cam.pitch += Math.sin(Math.PI * e) * 0.14; p = mix(fly.p0, goal, e); if (fly.k >= 1) { fly = null; p = goal; } }
      else { const w = 6, x = p - goal, k = (v + w * x) * dt, d = Math.exp(-w * dt); v = (v - w * k) * d; p = goal + (x + k) * d; }
    }
    rate = clamp((p - was) / dt, -2, 2); was = p;
    // too slow to be smooth: draw a little less sharply. This has to come before the picture is drawn, or a blank one would show.
    if (gap < 200 && !TEST) { slow.push(gap); if (slow.length > 40) { const m = slow.sort((a, b) => a - b)[20]; slow = []; if (m > 21 && city.res > 0.5) { city.res = Math.max(0.5, city.res * 0.8); city.resize(W, H, window.devicePixelRatio || 1); fresh = true; } } }
    // when nobody has touched the page for a while, draw every second frame to save battery
    if (quiet < 8 || n % 2 || fresh) paint(cam);
    if (seen && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function wake() { if (!raf && seen) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  function paint(cam) {
    fresh = false;
    show(clamp(Math.round(fly ? goal : p), 0, N - 1));
    if (!flat) { city.draw(p, T, { cam, still: calm.matches, turn }); label(); if (!box.classList.contains('ready')) box.classList.add('ready'); }
    const i = Math.min(N - 2, Math.floor(p)), f = p - i; if (mid.length) you.style.transform = `translateX(${mix(mid[i], mid[i + 1], ease(clamp(f, 0, 1)))}px)`;
  }
  /* At a station, only its own scene is labelled. From far away, the stations are. */
  function label() {
    const near = Math.round(p), rest = Math.abs(p - near) < 0.2 && !fly, far = city.cam.D > 30 && !fly, used = [];
    [...tags].sort((a, b) => (b.note ? 1 : 0) - (a.note ? 1 : 0)).forEach((t) => {
      const [x, y, z] = city.project(t.x, t.y, t.z); let l = x - t.w * (t.hook === undefined ? 0.5 : t.hook); let u = y - t.h - 6; if (t.note) l = clamp(l, 8, W - t.w - 8); let on = z > 1 && (t.note ? rest && !far && t.i === near : far && near === 0);
      if (l < 6 || l + t.w > W - 6 || u < 6 || y > H - 4) on = false;
      const hits = () => used.some((q) => l < q[2] + 6 && l + t.w > q[0] - 6 && u < q[3] + 5 && u + t.h > q[1] - 5);
      if (on && t.note) for (let k = 0; k < 30 && hits(); k++) u -= 3; // a scene’s own labels step up rather than disappear
      if (on && (hits() || u < 6)) on = false;
      if (on) used.push([l, u, l + t.w, u + t.h]); if (on || t.was || (t.note && z > 1 && Math.abs(t.i - p) < 1)) t.el.style.transform = `translate(${l.toFixed(1)}px,${u.toFixed(1)}px)`; if (on !== t.was) { t.el.classList.toggle('on', on); t.was = on; }
    });
  }

  addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') { pointer = e.clientX / innerWidth - 0.5; quiet = 0; } }, { passive: true });
  addEventListener('scroll', () => { if (!drive) read(); }, { passive: true });
  const now = () => { if (fresh && W && !fly) paint(null); }; // a resized canvas is blank until it is drawn again
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
  new ResizeObserver(() => { const keep = goal; measure(); if (scrollY - y0() < at[N - 1] + 2 && scrollY > 4 && !drive && Number.isInteger(keep)) scrollTo(0, y0() + at[keep]); read(); now(); }).observe(stage);
  new ResizeObserver(() => { measure(); wake(); now(); }).observe(box);
  new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; if (seen) wake(); }).observe(ride);
  calm.addEventListener('change', read);
  if (!flat) canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); box.classList.add('flat'); tagBox.hidden = true; });

  page.ride = {
    release: () => { drive = null; fly = null; },
    leave: () => { kept = drive ? drive.b : Math.round(goal); }, left: () => base + at[kept === null ? shown : kept],
    arrive: () => { const y = scrollY - base; seen = y < ride.offsetHeight; if (!seen) return; if (y < at[N - 1] + 2) kept = null; goal = toP(y); if (calm.matches || flat) goal = Math.round(goal); p = was = goal; v = 0; paint(null); wake(); }
  };
  measure(); page.start(); read(); p = was = goal; paint(null); if (document.fonts) document.fonts.ready.then(() => { W = 0; measure(); read(); now(); });
  window.__ride = { city, go, set: (q, t) => { goal = p = q; v = 0; fly = drive = null; if (t !== undefined) T = t; paint(null); }, get: () => ({ p, goal, N, driving: !!drive, flying: !!fly }), at: () => at.map((y) => y + y0()) };
})();

/* ---------------- try it: plain English in, steps out ---------------- */
(function demo() {
  const box = $('#wish'), out = $('#steps-out'), note = $('#wish-note');
  const PICK = [
    'Get orders from PostgreSQL, keep only approved orders, match with customers from Oracle on customer_id, add up amount by city, then save to Redshift.',
    'Get loan applications from Kafka, remove duplicates by application_id, hide phone, then save to Databricks.',
    'Every night get only changed rows from the Postgres accounts table, keep the top 50 by balance, then save to SQL Server.'
  ];
  const DBS = [[/sql ?server|mssql/i, 'SQL Server'], [/oracle/i, 'Oracle'], [/postgres(?:ql)?/i, 'PostgreSQL'], [/mysql/i, 'MySQL'], [/mongo(?:db)?/i, 'MongoDB'], [/cassandra/i, 'Cassandra'], [/clickhouse/i, 'ClickHouse'], [/iceberg/i, 'Iceberg'], [/trino/i, 'Trino'], [/redshift/i, 'Redshift'], [/synapse/i, 'Synapse'], [/databricks|\bdelta\b/i, 'Databricks'], [/kafka/i, 'Kafka'], [/\bs3\b/i, 'Amazon S3'], [/azure blob|blob storage/i, 'Azure Blob'], [/minio/i, 'MinIO'], [/\bhive\b/i, 'Hive'], [/\bexcel\b|spreadsheet/i, 'Excel'], [/\bcsv\b|parquet|\bfiles?\b/i, 'a file']];
  const SKIP = /^(the|a|an|all|only|just|new|changed|updated|rows?|records?|data|every|night|nightly|daily|table|of|each|some|our|my|this|that|sql|server|oracle|postgres|postgresql|mysql|mongo|mongodb|cassandra|clickhouse|iceberg|trino|redshift|synapse|databricks|delta|kafka|s3|azure|blob|minio|hive|excel|csv|parquet|files?)$/i;
  const db = (s) => { for (const [re, name] of DBS) if (re.test(s)) return name; return null; };
  const words = (s) => s.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  const thing = (cl, verb) => { const m = cl.match(verb); if (!m) return ''; let rest = cl.slice(m.index + m[0].length); const cut = rest.search(/\b(from|on|in|into|to|where|by|using)\b/i); const seg = (cut >= 0 ? rest.slice(0, cut) : rest).split(/[^A-Za-z0-9_]+/).filter((w) => w && !SKIP.test(w)); if (seg.length) return words(seg.slice(0, 4).join(' ')); const t = cl.match(/\b([a-z]\w*)\s+table\b/i); return t && !SKIP.test(t[1]) ? words(t[1]) : ''; };
  /* Each step is a list of plain and [bold] pieces, always written to the page as text. */
  function read(text) {
    const steps = [], lost = []; let got = false, saved = false;
    const when = /\b(every night|nightly)\b/i.test(text) ? 'every night' : /\b(every day|daily)\b/i.test(text) ? 'every day' : /\b(hourly|every hour)\b/i.test(text) ? 'every hour' : '';
    const fresh = /\b(changed|new) (rows|records)|only changes|incremental\b/i.test(text);
    text.split(/\s*(?:[,;]|\.(?:\s|$)|\band then\b|\bthen\b|\bafter that\b)\s*/i).map((s) => s.trim()).filter(Boolean).forEach((cl) => {
      const d = db(cl);
      if (/\b(save|write|store|send|put|export|load|upsert)\b[^.]*\b(to|into|in|as)\b/i.test(cl) && d && !/\bfrom\b/i.test(cl)) { steps.push(['Save the result in ', [d]]); saved = true; return; }
      if (/\b(join|match|combine|enrich)\b/i.test(cl)) { const o = thing(cl, /\b(?:join|match|combine|enrich)\b(?:\s+(?:it|them))?\s*(?:with|to|against)?/i) || 'the other list', k = (cl.match(/\b(?:on|using|by)\s+([a-z_]\w*)/i) || [])[1]; const s = ['Match it with ', [o]]; if (d) s.push(' from ', [d]); if (k) s.push(', using the ', [words(k)]); steps.push(s); return; }
      const verb = /\b(get|read|take|pull|fetch|load|ingest|start with)\b/i;
      if (!got && (verb.test(cl) || (d && /\bfrom\b/i.test(cl)))) { got = true; const o = thing(cl, verb) || 'the data'; const s = [fresh ? 'Get only what is new or changed in ' : 'Get the list of ', [o]]; if (d) s.push(' from ', [d]); if (when) s.push(', ' + when); steps.push(s); return; }
      let hit = false;
      const top = cl.match(/\btop\s+(\d+)(?:\s+(?!by\b)\w+)?(?:\s+by\s+([a-z_]\w*))?/i);
      if (/\b(duplicates?|repeats?|dedup\w*|distinct)\b/i.test(cl)) { const k = (cl.match(/\b(?:by|on)\s+([a-z_]\w*)/i) || [])[1]; steps.push(k ? ['Remove repeats, so each ', [words(k)], ' appears once'] : ['Remove repeats']); hit = true; }
      else if (top) { const s = ['Keep only the top ', [top[1]]]; if (top[2]) s.push(', by ', [words(top[2])]); steps.push(s); hit = true; }
      else if (/\b(keep|only|filter|where|remove|drop|exclude)\b/i.test(cl)) { const drop = /\b(remove|drop|exclude)\b/i.test(cl), c = words(cl.replace(/^\s*(?:and\s+)?(?:filter(?:\s+for)?|keep|remove|drop|exclude)?\s*(?:only)?\s*/i, '').replace(/^(the|rows|records)\s+/i, '')); steps.push([drop ? 'Leave out ' : 'Keep only ', [c || 'the rows you asked for']]); hit = true; }
      const hide = cl.match(/\b(?:hide|mask|hash|anonymi[sz]e|redact|encrypt)\s+(?:the\s+)?([\w\s]+)/i); if (hide) { steps.push(['Hide each person’s ', [words(hide[1])], ', so it stays private']); hit = true; }
      const sum = cl.match(/\b(add up|sum|total|average|count|highest|lowest|maximum|minimum)\b(?:\s+(?:of|the|up))*\s+([a-z_]\w*)?/i);
      if (sum && !top) { const by = (cl.match(/\b(?:by|per|for each)\s+([a-z_]\w*)/i) || [])[1], f = sum[1].toLowerCase(), o = sum[2] && !/^(by|per|for)$/i.test(sum[2]) ? words(sum[2]) : 'rows'; const s = [f === 'count' ? 'Count the ' : f === 'average' ? 'Work out the average ' : /high|max/.test(f) ? 'Find the highest ' : /low|min/.test(f) ? 'Find the lowest ' : 'Add up the ', [o]]; if (by) s.push(' for each ', [words(by)]); steps.push(s); hit = true; }
      if (!hit && /\b(sort|order|rank)\b/i.test(cl)) { const b = (cl.match(/\bby\s+([a-z_]\w*)/i) || [])[1]; steps.push(b ? ['Put it in order of ', [words(b)]] : ['Put it in order']); hit = true; }
      if (!hit && !/^(and\s+)?(every|nightly|daily|hourly)\b/i.test(cl) && cl.split(/\s+/).length > 1) lost.push(cl);
    });
    let msg = '';
    if (!steps.length) msg = 'I couldn’t find a step in that. Start with something like “Get customers from Oracle”.';
    else if (!got) msg = 'I don’t know where the data is yet. Start with something like “Get customers from Oracle”.';
    else if (!saved) msg = 'I don’t know where to put the result yet. Add something like “then save to Excel”.';
    if (lost.length && steps.length) msg = (msg ? msg + ' ' : '') + 'I skipped “' + lost[0].slice(0, 60) + '”, because this small copy doesn’t understand it.';
    return { steps, msg };
  }
  function run() {
    const { steps, msg } = read(box.value); out.replaceChildren(...steps.map((s, i) => { const li = document.createElement('li'); li.style.animationDelay = i * 70 + 'ms'; s.forEach((p) => { if (Array.isArray(p)) { const b = document.createElement('b'); b.textContent = p[0]; li.append(b); } else li.append(p); }); return li; })); note.textContent = msg;
  }
  $('#wish-go').addEventListener('click', () => { run(); track('select_content', { content_type: 'demo', item_id: 'run' }); });
  $$('.ex button').forEach((b, i) => b.addEventListener('click', () => { box.value = PICK[i]; run(); }));
  run();
})();

/* ---------------- contact ---------------- */
(function contact() {
  const copy = $('#copy'); copy.addEventListener('click', async () => { try { await navigator.clipboard.writeText(EMAIL); copy.textContent = 'Copied'; } catch (e) { copy.textContent = 'Select the address above to copy it'; } track('contact_click', { method: 'copy_email' }); setTimeout(() => { copy.textContent = 'Copy my email'; }, 2400); });
  $$('[data-mail]').forEach((a) => a.addEventListener('click', () => track('contact_click', { method: 'email_link' })));

  const f = $('#msgForm'), status = $('#msgStatus'), btn = $('#msgSend'), T0 = Date.now();
  /* Web3Forms keys are meant to be public: this one can only send a message to Nikunj's inbox. */
  const ENDPOINT = 'https://api.web3forms.com/submit';
  const ACCESS_KEY='ddaeb09f-533b-4ab4-8fb3-231d047e337e';
  const say = (t, kind) => { status.textContent = t; status.dataset.kind = kind || ''; };
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = { name: f.elements.name.value.trim(), email: f.elements.email.value.trim(), message: f.elements.message.value.trim() };
    if (!d.name || !d.email || !d.message) { say('Please fill in your name, email and message first.', 'bad'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) { say('Please check your email address. It should look like name@example.com.', 'bad'); f.elements.email.focus(); return; }
    /* Two quiet traps for bots: a hidden field, and a form filled in under three seconds. */
    if (f.elements.website.value || Date.now() - T0 < 3000) { f.reset(); say('Message sent. I’ll reply to the address you gave.', 'ok'); return; }
    btn.disabled = true; say('Sending your message.');
    try {
      if (location.protocol === 'file:') throw new Error('local file');
      const r = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ access_key: ACCESS_KEY, subject: 'Portfolio message from ' + d.name, from_name: 'nik-o-o.github.io', name: d.name, email: d.email, message: d.message }) });
      const j = await r.json().catch(() => ({})); if (!r.ok || j.success !== true) throw new Error(j.message || 'not accepted');
      f.reset(); say('Message sent. I’ll reply to the address you gave.', 'ok'); track('generate_lead', { method: 'contact_form' });
    } catch (err) {
      say('The message could not be sent from here. Your email app should open with it filled in. If it doesn’t, write to ' + EMAIL + '.', 'bad');
      location.href = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent('Message from ' + d.name + ', via your portfolio') + '&body=' + encodeURIComponent(d.message + '\n\n' + d.name + '\n' + d.email);
    } finally { btn.disabled = false; }
  });
})();
})();
