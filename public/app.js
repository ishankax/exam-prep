// Eudora Exam Prep front end: hash router, no framework. All server text is inserted as text, never HTML
// (the only innerHTML is Mermaid's own sanitized SVG for diagrams in our study notes).
const app = document.getElementById('app');
let me = null;
let examsCache = null;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = {
  get: (k, d = null) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
};

function h(tag, attrs = {}, ...kids) {
  const el = tag === 'svg' || tag === 'circle' || tag === 'text' || tag === 'path' ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.setAttribute('class', v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) el.append(c instanceof Node ? c : String(c));
  return el;
}
let navDir = '';
const show = (...nodes) => {
  clearTimeout(skeletonTimer);
  const kids = nodes.flat(Infinity).filter((n) => n != null && n !== false);
  // Page changes use the View Transitions API when there is one (and motion is allowed); the old page stays until the
  // browser has a snapshot, so callers that need the new DOM in the document can await show()'s promise.
  const vt = !reduceMotion && document.startViewTransition && !document.body.classList.contains('exam-mode');
  const wrap = h('div', { class: vt ? 'view-vt' : `view-enter${navDir ? ` dir-${navDir}` : ''}` }, kids);
  document.getElementById('reading-bar').hidden = true;
  document.querySelectorAll('.diagram-full, .gloss-pop').forEach((o) => o.remove()); document.body.style.overflow = '';
  const swap = () => { app.replaceChildren(wrap); app.focus({ preventScroll: true }); window.scrollTo(0, 0); requestAnimationFrame(() => decorate(wrap)); };
  if (!vt) { swap(); return Promise.resolve(); }
  document.documentElement.dataset.nav = navDir || 'same';
  const t = document.startViewTransition(swap);
  t.ready.catch(() => {}); t.finished.catch(() => {}); // aborted when the tab is hidden; not an error
  return t.updateCallbackDone.catch(() => {});
};
// Loading placeholders appear only if a view takes longer than 180 ms; their shape follows the page being loaded.
let skeletonTimer = null;
const SKEL = {
  home: ['hero', 'line', 'card', 'grid'], exam: ['hero', 'tiles', 'card'], theory: ['title', 'text', 'text', 'text'], round: ['line', 'card tall', 'opts'],
};
const skelBlock = (k) => k === 'grid' || k === 'tiles' ? h('div', { class: `skel-${k}` }, [0, 1, 2, 3].map(() => h('div', { class: 'skeleton' })))
  : k === 'text' ? h('div', { class: 'skel-text' }, [96, 88, 92, 60].map((w) => h('i', { class: 'skeleton', style: `width:${w}%` })))
  : k === 'opts' ? h('div', { class: 'skel-text' }, [0, 1, 2, 3].map(() => h('i', { class: 'skeleton opt-skel' })))
  : h('div', { class: `skeleton skel-${k}` });
const skeleton = (kind = '') => {
  clearTimeout(skeletonTimer);
  skeletonTimer = setTimeout(() => app.replaceChildren(h('div', { class: 'skel-wrap', 'aria-busy': 'true', 'aria-label': 'Loading' },
    h('div', { class: 'skel-owl' }, owl('think', 46), h('span', { class: 'muted' }, 'Loading…')),
    (SKEL[kind] || ['card tall', 'card', 'card']).map(skelBlock))), 180);
};
const err = (msg) => h('div', { class: 'err', role: 'alert' }, msg);
const busy = (btn, on) => { btn.disabled = on; btn.classList.toggle('busy', on); };

// Icons: simple stroke paths (24px grid), aria-hidden; buttons carry their own text labels.
const ICONS = {
  home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  book: 'M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 5v16M8 7h7M8 11h7',
  cards: 'M7 4h11a2 2 0 012 2v11M4 8h11a2 2 0 012 2v9a2 2 0 01-2 2H4a2 2 0 01-2-2v-9a2 2 0 012-2z',
  gear: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z',
  play: 'M6 4l14 8-14 8z',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7z',
  target: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 17a5 5 0 100-10 5 5 0 000 10zM12 13a1 1 0 100-2 1 1 0 000 2z',
  upload: 'M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3',
  left: 'M15 18l-6-6 6-6', right: 'M9 18l6-6-6-6',
  check: 'M5 12.5l4.5 4.5L19 7', x: 'M6 6l12 12M18 6L6 18',
  palette: 'M12 21a9 9 0 110-18c5 0 9 3.6 9 8a4 4 0 01-4 4h-2a2 2 0 00-1.4 3.4A1 1 0 0112 21zM7.5 11h.01M10.5 7h.01M15 7.5h.01',
  out: 'M15 4h4a1 1 0 011 1v14a1 1 0 01-1 1h-4M10 17l5-5-5-5M15 12H3',
  link: 'M10 14a5 5 0 007 0l3-3a5 5 0 00-7-7l-1 1M14 10a5 5 0 00-7 0l-3 3a5 5 0 007 7l1-1',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  plus: 'M12 5v14M5 12h14', flame: 'M12 22c4 0 7-3 7-7 0-4-3-6-4-9-1 2-2 3-4 3 0-2 0-4-2-6-1 4-4 6-4 12 0 4 3 7 7 7z',
  spark: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6',
  star: 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z',
  flag: 'M5 21V4M5 4h11l-2 4 2 4H5', clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2',
  chat: 'M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z', alert: 'M12 9v4M12 17h.01M10.3 3.9L2 18a2 2 0 001.7 3h16.6a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z', cal: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4',
  bell: 'M6 8a6 6 0 0112 0c0 7 3 8 3 8H3s3-1 3-8M10 21h4', users: 'M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8zM22 21v-2a4 4 0 00-3-3.9M16 3.1a4 4 0 010 7.8', pen: 'M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4', search: 'M11 19a8 8 0 100-16 8 8 0 000 16zM21 21l-4.3-4.3', globe: 'M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18',
  db: 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',
  cpu: 'M7 7h10v10H7zM10 10h4v4h-4zM9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4',
  box: 'M21 8l-9-5-9 5v8l9 5 9-5zM3 8l9 5 9-5M12 13v8', key: 'M15 7a4 4 0 11-3.9 4.9L3 20v-3h3v-3h3l1.1-1.1A4 4 0 0115 7zM16 8h.01',
  rocket: 'M5 15c-1.5 1.5-2 5-2 5s3.5-.5 5-2M9 13l2 2M14.5 4.5C17 2 21 3 21 3s1 4-1.5 6.5L13 16l-5-5zM8 11H4l3-4h4M13 16v4l4-3v-4',
  coin: 'M12 21a9 9 0 100-18 9 9 0 000 18zM15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .9-3 2s1.3 1.7 3 2 3 .9 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.5M12 6v2M12 16v2',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2', layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17.5l9 5 9-5',
  lock: 'M6 11h12v10H6zM8 11V7a4 4 0 018 0v4', bulb: 'M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z',
  trophy: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0zM17 5h3v2a3 3 0 01-3 3M7 5H4v2a3 3 0 003 3',
  route: 'M6 19a2 2 0 100-4 2 2 0 000 4zM18 9a2 2 0 100-4 2 2 0 000 4zM6 15V9a4 4 0 014-4h6M18 9v6a4 4 0 01-4 4H8',
  lab: 'M9 3h6M10 3v6L4.5 18.5A2 2 0 006.2 21.5h11.6a2 2 0 001.7-3L14 9V3M7 15h10',
  cmd: 'M9 6a3 3 0 10-3 3h12a3 3 0 10-3-3v12a3 3 0 103-3H6a3 3 0 103 3z',
  sun: 'M12 17a5 5 0 100-10 5 5 0 000 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  moon: 'M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z', wifioff: 'M1 1l22 22M16.7 11.1A11 11 0 0119 12.6M5 12.6a11 11 0 015.2-2.5M10.7 5a16 16 0 0112.3 3.6M1 8.6a16 16 0 014.4-2.7M8.5 16.1a5 5 0 017 0M12 20h.01',
  download: 'M12 4v12M7 11l5 5 5-5M4 20h16', print: 'M6 9V3h12v6M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2M6 14h12v7H6z',
  medal: 'M12 22a6 6 0 100-12 6 6 0 000 12zM8.5 10.5L5 3h4l3 6M15.5 10.5L19 3h-4l-3 6M12 13.5l1 2 2 .3-1.5 1.4.4 2.1-1.9-1-1.9 1 .4-2.1L9 15.8l2-.3z',
};
// A picture for each lesson, picked from its title.
const TOPIC_ICONS = [[/secur|iam|identit|auth|polic|encrypt|kms|secret|rbac|access|compliance|guard|threat|firewall|waf|shield|tls|certif/i, 'shield'],
  [/network|vpc|subnet|dns|route|ingress|service discovery|load bal|cdn|traffic|gateway|peering|connect|istio|mesh/i, 'globe'],
  [/storage|volume|pv|backup|s3|blob|disk|ebs|efs|file|archive/i, 'db'], [/database|data|sql|cache|rds|dynamo|cosmos|etcd/i, 'db'],
  [/container|docker|image|pod|kubernetes|cluster|node|cce|cci|workload|deploy|statefulset|daemonset|job/i, 'box'],
  [/compute|vm|ec2|instance|serverless|lambda|function|scal|autoscal|cpu|resource/i, 'cpu'],
  [/monitor|log|metric|observab|insight|alert|trace|troubleshoot|health|probe/i, 'chart'], [/cost|pric|budget|billing|saving|reserved|spot/i, 'coin'],
  [/ci\/cd|devops|pipeline|release|rollout|upgrade|deliver|automation/i, 'rocket'], [/architect|design|pattern|microservice|resilien|availab|well-architected|decoupl/i, 'layers'],
  [/exam tips|remember/i, 'trophy'], [/big picture|overview|introduction/i, 'bulb']];
const topicIcon = (t) => (TOPIC_ICONS.find(([re]) => re.test(t)) || [, 'book'])[1];
const icon = (name, size = 22) => {
  const s = h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' });
  s.append(h('path', { d: ICONS[name] }));
  return s;
};

// Progress ring that animates from 0 to pct.
function ring(pct, { label = `${pct ?? 0}%`, cls = '' } = {}) {
  const r = 40, c = 2 * Math.PI * r;
  const val = h('circle', { class: 'val', cx: 50, cy: 50, r, 'stroke-dasharray': c, 'stroke-dashoffset': c });
  const s = h('svg', { class: `ring ${cls}`, viewBox: '0 0 100 100', role: 'img', 'aria-label': label },
    h('circle', { class: 'track', cx: 50, cy: 50, r }), val,
    h('text', { x: 50, y: 50, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, label));
  requestAnimationFrame(() => requestAnimationFrame(() => val.setAttribute('stroke-dashoffset', c * (1 - Math.max(0, Math.min(100, pct || 0)) / 100))));
  return s;
}
const bar = (pct) => { const i = h('i'); requestAnimationFrame(() => requestAnimationFrame(() => { i.style.width = `${pct || 0}%`; })); return h('div', { class: 'bar', role: 'progressbar', 'aria-valuenow': pct || 0, 'aria-valuemin': 0, 'aria-valuemax': 100 }, i); };

function confetti() {
  if (reduceMotion) return;
  const colors = ['var(--brand)', 'var(--accent)', '#22c55e', '#facc15', '#38bdf8'];
  const box = h('div', { class: 'confetti', 'aria-hidden': 'true' });
  for (let i = 0; i < 70; i++) {
    const p = h('i'); p.style.left = `${Math.random() * 100}%`; p.style.background = colors[i % colors.length];
    p.style.animationDelay = `${Math.random() * 0.5}s`; p.style.transform = `rotate(${Math.random() * 360}deg)`; box.append(p);
  }
  document.body.append(box); setTimeout(() => box.remove(), 2800);
}

// ---------- Visuals: original SVG art, vendor covers, counters, reveal, ripple ----------
// All art is drawn here from simple shapes (no vendor logos or stock images); it is decorative and aria-hidden.
const SVGNS = 'http://www.w3.org/2000/svg';
function svgEl(tag, attrs = {}, kids = []) {
  const n = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  for (const c of kids) n.append(c);
  return n;
}
// Scenes: 'cloud' (servers under a cloud), 'grid' (stacked blocks), 'wheel' (cluster of nodes), 'orbit' (rings).
function scene(kind = 'cloud', cls = 'hero-art') {
  const s = svgEl('svg', { viewBox: '0 0 200 160', class: cls, 'aria-hidden': 'true', focusable: 'false' });
  const W = 'rgba(255,255,255,', F = (a) => `${W}${a})`;
  if (kind === 'cloud') {
    s.append(svgEl('g', { class: 'float' }, [
      svgEl('path', { d: 'M52 78a26 26 0 0150-8 22 22 0 0137 18 18 18 0 01-4 36H58a24 24 0 01-6-46z', fill: F(.22), stroke: F(.55), 'stroke-width': 2 }),
      svgEl('circle', { cx: 92, cy: 100, r: 5, fill: F(.9) }), svgEl('circle', { cx: 112, cy: 100, r: 5, fill: F(.6) }), svgEl('circle', { cx: 132, cy: 100, r: 5, fill: F(.35) })]));
    for (const [x, d] of [[60, 0], [92, 1], [124, 2]]) {
      s.append(svgEl('g', { class: `rise d${d}` }, [
        svgEl('rect', { x, y: 128, width: 26, height: 22, rx: 4, fill: F(.18), stroke: F(.5), 'stroke-width': 1.5 }),
        svgEl('rect', { x: x + 5, y: 134, width: 16, height: 3, rx: 1.5, fill: F(.8) }), svgEl('rect', { x: x + 5, y: 141, width: 10, height: 3, rx: 1.5, fill: F(.5) })]));
    }
    s.append(svgEl('path', { d: 'M73 128v-6M105 128v-8M137 128v-6', stroke: F(.45), 'stroke-width': 2, 'stroke-dasharray': '2 3', class: 'flow' }));
  } else if (kind === 'grid') {
    const cubes = [[70, 70], [100, 55], [130, 70], [100, 85], [70, 100], [130, 100], [100, 115]];
    cubes.forEach(([x, y], i) => s.append(svgEl('g', { class: `rise d${i % 3}` }, [
      svgEl('path', { d: `M${x} ${y}l15-8 15 8-15 8z`, fill: F(.45) }),
      svgEl('path', { d: `M${x} ${y}v14l15 8V${y + 8}z`, fill: F(.22) }),
      svgEl('path', { d: `M${x + 30} ${y}v14l-15 8V${y + 8}z`, fill: F(.12) })])));
  } else if (kind === 'wheel') {
    const c = svgEl('g', { class: 'spin-slow' });
    const pts = [...Array(7)].map((_, i) => [100 + 46 * Math.cos((i * 2 * Math.PI) / 7), 80 + 46 * Math.sin((i * 2 * Math.PI) / 7)]);
    pts.forEach(([x, y]) => c.append(svgEl('line', { x1: 100, y1: 80, x2: x, y2: y, stroke: F(.35), 'stroke-width': 2 })));
    c.append(svgEl('circle', { cx: 100, cy: 80, r: 46, fill: 'none', stroke: F(.25), 'stroke-width': 2, 'stroke-dasharray': '4 6' }));
    pts.forEach(([x, y], i) => c.append(svgEl('rect', { x: x - 9, y: y - 9, width: 18, height: 18, rx: 5, fill: F(i % 2 ? .3 : .6) })));
    s.append(c, svgEl('circle', { cx: 100, cy: 80, r: 16, fill: F(.85) }), svgEl('circle', { cx: 100, cy: 80, r: 7, fill: F(.3) }));
  } else {
    s.append(svgEl('g', { class: 'spin-slow' }, [
      svgEl('ellipse', { cx: 100, cy: 80, rx: 70, ry: 26, fill: 'none', stroke: F(.35), 'stroke-width': 2, transform: 'rotate(-18 100 80)' }),
      svgEl('circle', { cx: 166, cy: 58, r: 6, fill: F(.9) })]));
    s.append(svgEl('g', { class: 'spin-rev' }, [
      svgEl('ellipse', { cx: 100, cy: 80, rx: 54, ry: 20, fill: 'none', stroke: F(.25), 'stroke-width': 2, transform: 'rotate(24 100 80)' }),
      svgEl('circle', { cx: 50, cy: 58, r: 5, fill: F(.7) })]));
    s.append(svgEl('circle', { cx: 100, cy: 80, r: 24, fill: F(.25), class: 'float' }), svgEl('circle', { cx: 100, cy: 80, r: 13, fill: F(.75), class: 'float' }));
  }
  // Sparkles
  for (const [x, y, d] of [[28, 30, 0], [176, 24, 1], [184, 120, 2], [20, 120, 1]]) s.append(svgEl('path', { d: `M${x} ${y - 6}v12M${x - 6} ${y}h12`, stroke: F(.7), 'stroke-width': 2, 'stroke-linecap': 'round', class: `twinkle d${d}` }));
  return s;
}
// Cover colours and art per vendor (generic shapes, not logos).
// Colours, art, monogram and photo (AI-generated, public/img; no vendor logos) per vendor.
const VENDOR_LOOK = [[/aws|amazon/i, ['#f59e0b', '#ea580c'], 'grid', 'AWS', 'aws'], [/microsoft|azure/i, ['#0ea5e9', '#4f46e5'], 'cloud', 'AZ', 'azure'],
  [/cncf|kubernetes/i, ['#14b8a6', '#2563eb'], 'wheel', 'K8s', 'k8s'], [/huawei/i, ['#f43f5e', '#9f1239'], 'orbit', 'HW', 'huawei'],
  [/google|gcp/i, ['#22c55e', '#0ea5e9'], 'cloud', 'GC', 'google'], [/hashicorp|terraform/i, ['#8b5cf6', '#4338ca'], 'grid', 'TF', 'terraform']];
function vendorLook(vendor, name = '') {
  const m = VENDOR_LOOK.find(([re]) => re.test(vendor) || re.test(name));
  return m ? { colors: m[1], art: m[2], mono: m[3], img: `/img/${m[4]}.jpg` } : { colors: ['var(--brand)', 'var(--accent)'], art: 'orbit', mono: (vendor || '?').slice(0, 2).toUpperCase(), img: null };
}
function cover(vendor, name) {
  const v = vendorLook(vendor, name);
  return h('div', { class: `cover ${v.img ? 'has-photo' : ''}`, style: `--c1:${v.colors[0]};--c2:${v.colors[1]}${v.img ? `;--photo:url(${v.img})` : ''}`, 'aria-hidden': 'true' }, scene(v.art, 'cover-art'), h('span', { class: 'mono' }, v.mono));
}
// Numbers count up from 0 when they appear.
function countUp(n, suffix = '') {
  const el = h('span', { class: 'count' }, `${n}${suffix}`);
  if (reduceMotion || !n) return el;
  el.textContent = `0${suffix}`;
  const t0 = performance.now(), dur = Math.min(1200, 400 + n * 4);
  const step = (t) => { const p = Math.min(1, (t - t0) / dur); el.textContent = `${Math.round(n * (1 - (1 - p) ** 3))}${suffix}`; if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
  return el;
}
// Cards below the fold fade up as they scroll into view.
const revealer = 'IntersectionObserver' in window && !reduceMotion
  ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); revealer.unobserve(e.target); } }), { rootMargin: '0px 0px -40px 0px' }) : null;
function decorate(root) {
  root.querySelectorAll('.hero').forEach((hero) => { if (!hero.querySelector('.hero-art')) hero.append(scene(hero.dataset.art || 'cloud')); });
  if (revealer) root.querySelectorAll('.card:not(.hero), .path .node, .badge').forEach((el) => {
    if (el.getBoundingClientRect().top > innerHeight) { el.classList.add('reveal'); revealer.observe(el); }
  });
}
// Press ripple on buttons and tiles.
addEventListener('pointerdown', (e) => {
  const b = e.target.closest?.('.btn, .tile, .bubble-icon');
  if (!b || reduceMotion || b.disabled) return;
  const r = b.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2;
  const rip = h('span', { class: 'ripple', 'aria-hidden': 'true' });
  rip.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
  b.append(rip); setTimeout(() => rip.remove(), 600);
}, { passive: true });

// Achievements from the numbers the home page already has.
function badgeList({ answered, rounds, streak, lessons }) {
  return [
    ['play', 'First round', 'Finish a practice round', rounds, 1], ['target', 'Ten rounds', 'Finish 10 rounds', rounds, 10],
    ['check', '100 answers', 'Answer 100 questions', answered, 100], ['trophy', '500 answers', 'Answer 500 questions', answered, 500],
    ['flame', '3-day streak', 'Study 3 days in a row', streak, 3], ['flame', '7-day streak', 'Study a whole week', streak, 7],
    ['route', 'Learner', 'Finish 5 lessons', lessons, 5], ['bulb', 'Scholar', 'Finish 25 lessons', lessons, 25],
    ['check', 'Perfect day', 'Score 5/5 in a daily challenge', counts.perfectDailies || 0, 1], ['flame', 'Daily devotee', 'Finish 7 daily challenges', counts.dailies || 0, 7],
    ['spark', 'Lightning fast', 'Finish a lightning round', counts.lightning || 0, 1], ['bolt', 'Storm chaser', 'Finish 10 lightning rounds', counts.lightning || 0, 10],
    ['star', 'Level 5', 'Reach level 5', xpInfo?.level || 1, 5], ['trophy', 'Level 10', 'Reach level 10', xpInfo?.level || 1, 10],
    ['cal', 'Month of study', 'Study on 30 different days', studyDays.length, 30], ['rocket', 'Centurion', 'Study on 100 different days', studyDays.length, 100],
  ];
}
function achievements(stats) {
  return h('div', { class: 'badges', role: 'list' }, badgeList(stats).map(([ic, t, how, have, need]) => {
    const got = have >= need;
    return h('div', { class: `badge ${got ? 'got' : ''}`, role: 'listitem', title: how },
      medal(ic, got), h('b', {}, t),
      h('small', {}, got ? 'Earned' : `${Math.min(have, need)}/${need}`),
      got ? null : h('i', { class: 'mini-bar', style: `--p:${Math.round((100 * Math.min(have, need)) / need)}%` }));
  }));
}

async function api(path, body) {
  const res = await fetch(path, body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({ error: 'Bad response from server' }));
  if (res.status === 401 && path !== '/api/login') { me = null; location.hash = '#/login'; }
  if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
  return data;
}
let examsStreak = 0, lessonsDone = 0, xpInfo = null, dailyStreak = 0, calendar = {}, studyDays = [], counts = {};
const getExams = async (fresh) => {
  if (fresh || !examsCache) {
    const d = await api('/api/exams');
    examsCache = d.exams; examsStreak = d.streak || 0; lessonsDone = d.lessonsDone || 0; xpInfo = d.xp || null; dailyStreak = d.dailyStreak || 0;
    calendar = d.calendar || {}; studyDays = d.studyDays || []; counts = d.counts || {};
  }
  return examsCache;
};

// ---------- Themes ----------
const THEMES = [
  ['auto', 'Auto', 'linear-gradient(135deg,#4f46e5 50%,#0c0f1a 50%)'], ['light', 'Indigo', '#4f46e5'], ['dark', 'Dark', '#161b2e'],
  ['ocean', 'Ocean', '#0e7490'], ['sunset', 'Sunset', '#c2410c'], ['forest', 'Forest', '#15803d'], ['midnight', 'Midnight', 'linear-gradient(135deg,#14141f 55%,#f5c542 55%)'],
  ['sun', 'Sunrise/sunset', 'linear-gradient(135deg,#fbbf24 50%,#1e1b4b 50%)'],
];
// "Sunrise/sunset": light from 06:00 to 18:00, dark otherwise (local time), re-checked every few minutes.
const sunTheme = () => { const hr = new Date().getHours(); return hr >= 6 && hr < 18 ? 'light' : 'dark'; };
setInterval(() => { if (store.get('theme', '') === 'sun' && document.documentElement.dataset.theme !== sunTheme()) setTheme('sun'); }, 300_000);
function setTheme(t) {
  if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t === 'sun' ? sunTheme() : t;
  store.set('theme', t === 'auto' ? '' : t);
  const meta = document.querySelector('meta[name=theme-color]');
  if (meta) meta.content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#4f46e5';
}

// ---------- Shell ----------
const NAV = [['home', 'Home', '#/'], ['book', 'Theory', '#/theory'], ['lab', 'Lab', '#/lab'], ['cards', 'Cards', '#/cards'], ['star', 'Saved', '#/saved'], ['gear', 'Settings', '#/settings']];
function renderShell() {
  const tabs = document.getElementById('tabs'), top = document.getElementById('top-nav'), who = document.getElementById('who');
  tabs.hidden = !me;
  const route = location.hash.slice(1).split('?')[0].split('/')[1] || '';
  const cur = (href) => { const r = href.slice(2).split('/')[0]; return r === route || (r === '' && ['', 'exam', 'round', 'mistakes', 'badges'].includes(route)) || (r === 'theory' && route === 'learn') ? 'page' : null; };
  // Bottom tabs stay at five (Saved is in the top bar, Settings and the command palette).
  const links = (withIcon) => me ? NAV.filter(([, , href]) => !withIcon || href !== '#/saved').map(([ic, t, href]) => h('a', { href, 'aria-current': cur(href) }, withIcon ? icon(ic) : null, t)) : [];
  tabs.replaceChildren(...links(true)); top.replaceChildren(...links(false));
  who.replaceChildren(...(me ? [
    h('a', { class: 'btn icon soft bell', href: '#/inbox', 'aria-label': 'Notifications' }, icon('bell', 20), h('span', { class: 'bell-dot', hidden: true })),
    h('button', { class: 'btn icon soft cmdk-btn', 'aria-label': 'Command palette (Ctrl+K)', title: 'Jump anywhere (Ctrl+K)', onclick: () => palette() }, icon('cmd', 20)),
    h('a', { class: 'btn icon soft', href: '#/search', 'aria-label': 'Search the notes' }, icon('search', 20)),
    h('button', { class: 'btn icon soft focus-btn', 'aria-label': 'Pomodoro timer: 25 minutes focus, 5 minutes break', onclick: toggleFocus }, icon('clock', 20)),
    h('a', { class: 'btn icon soft', href: '#/settings', 'aria-label': 'Themes and settings' }, icon('palette', 20))] : []));
}
// Unread count on the bell (refreshed on each page).
async function refreshBell() {
  try {
    const d = await api('/api/inbox?unread=1');
    const dot = document.querySelector('.bell-dot');
    if (dot) { dot.hidden = !d.unread; dot.textContent = d.unread > 9 ? '9+' : d.unread; dot.parentNode.setAttribute('aria-label', d.unread ? `Notifications, ${d.unread} unread` : 'Notifications'); }
  } catch {}
}
async function logout() {
  await api('/api/logout', {}).catch(() => {}); me = null; examsCache = null;
  try { await caches.delete('exam-prep-api'); localStorage.removeItem('pending-reviews'); } catch {}
  renderShell(); location.hash = '#/login';
}

// ---------- Login ----------
function viewLogin() {
  const msg = h('div');
  const name = h('input', { id: 'name', autocomplete: 'username', required: true, maxlength: 40 });
  const pin = h('input', { id: 'pin', type: 'password', autocomplete: 'current-password', required: true, minlength: 4, maxlength: 64 });
  const go = async (create, btn) => {
    msg.replaceChildren(); busy(btn, true);
    try { me = (await api('/api/login', { name: name.value, pin: pin.value, create })).user; renderShell(); location.hash = '#/'; }
    catch (e) { msg.replaceChildren(err(e.message)); } finally { busy(btn, false); }
  };
  const signIn = h('button', { class: 'btn block', type: 'submit' }, 'Sign in');
  const create = h('button', { class: 'btn ghost block', type: 'button', onclick: (e) => go(true, e.currentTarget) }, 'Create account');
  show(
    h('section', { class: 'card hero has-photo', 'data-art': 'orbit', style: '--photo:url(/img/login.jpg)' },
      h('span', { class: 'tag', style: 'background:rgba(255,255,255,.18);color:#fff' }, 'Huawei · AWS · Azure · Kubernetes'),
      h('h1', { style: 'margin-top:12px' }, 'Pass your cloud certification'),
      h('p', {}, 'Read simple theory with diagrams, practise with questions checked against the official material, and let the app drill your weak spots.')),
    h('div', { class: 'card' },
      h('form', { onsubmit: (e) => { e.preventDefault(); go(false, signIn); } },
        h('label', { for: 'name' }, 'Your name'), name,
        h('label', { for: 'pin' }, 'PIN or passphrase'), pin,
        h('div', { class: 'hint' }, 'At least 4 characters. New here? Type a name and PIN, then Create account.'),
        msg,
        h('div', { style: 'display:grid;gap:10px;margin-top:16px' }, signIn, create))),
    h('div', { class: 'tiles stagger' },
      [['book', 'Theory', 'Simple notes with diagrams, plus the full reference'], ['target', 'Practice', '10-question rounds weighted by the syllabus'], ['cards', 'Flashcards', 'Spaced repetition of what you missed']]
        .map(([i, t, s]) => h('div', { class: 'tile' }, h('span', { class: 'ico' }, icon(i)), h('b', {}, t), h('small', {}, s)))));
}

// ---------- Home ----------
async function viewHome() {
  const exams = await getExams(true);
  const answered = exams.reduce((s, e) => s + e.answered, 0);
  const acc = answered ? Math.round(exams.reduce((s, e) => s + (e.accuracy || 0) * e.answered, 0) / answered) : 0;
  const due = exams.reduce((s, e) => s + e.dueCards, 0);
  const streakDays = examsStreak;
  const totalRounds = exams.reduce((s, e) => s + e.rounds, 0);
  const hour = new Date().getHours();
  show(
    h('section', { class: 'card hero has-photo home-hero', style: '--photo:url(/img/home.jpg)' },
      h('div', { class: 'row between' },
        h('div', { class: 'hello' }, h('a', { href: '#/settings', 'aria-label': 'Change avatar' }, avatarEl(me.avatar, me.name, 52)),
          h('div', {}, h('p', { style: 'margin:0' }, hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'), h('h1', {}, me.name))),
        ring(acc, { label: answered ? `${acc}%` : '–' })),
      h('div', { class: 'stats' },
        h('div', { class: 'stat' }, h('b', {}, countUp(answered)), h('span', {}, 'answered')),
        h('div', { class: 'stat' }, h('b', {}, countUp(totalRounds)), h('span', {}, 'rounds')),
        h('a', { class: 'stat', href: '#/cards', style: 'color:inherit;text-decoration:none' }, h('b', {}, countUp(due)), h('span', {}, 'cards due')),
        h('div', { class: 'stat' }, h('b', {}, h('span', { class: streakDays ? `flame-on flame-${flameTier(streakDays)}` : '' }, icon('flame', 18)), ' ', countUp(streakDays)), h('span', {}, 'day streak')))),
    xpInfo ? levelCard(xpInfo) : null,
    streakRisk(exams),
    installSlot(),
    coachCard(),
    todayPlan(exams),
    recapCard(),
    expiryBanner(exams),
    countdownCard(exams),
    qotdCard(exams),
    dailyStrip(exams),
    h('div', { class: 'row between' }, h('h2', {}, 'Your exams'), h('div', { class: 'row', style: 'gap:8px' },
      h('button', { class: 'quiz-fab', onclick: quickQuiz, 'aria-label': 'Quick quiz: one true or false question' }, owl('idle', 34), h('span', {}, 'Quick quiz')),
      h('a', { class: 'btn small soft', href: '#/redeem' }, icon('key', 16), 'Have a key?'))),
    h('div', { class: 'grid stagger' }, exams.map((e) => e.locked ? lockedCard(e) : h('article', { class: 'card exam-card' },
      cover(e.vendor, e.name),
      e.accessEnds ? daysLeftChip(e.accessEnds) : null,
      h('div', { class: 'row between', style: 'flex-wrap:nowrap;align-items:flex-start' },
        h('div', { style: 'min-width:0' }, h('span', { class: 'tag' }, e.vendor), h('h3', { style: 'margin-top:8px' }, e.name)),
        ring(e.accuracy, { label: e.answered ? `${e.accuracy}%` : '–', cls: e.answered ? (e.accuracy >= e.passPct ? 'ok' : 'bad') : '' })),
      h('div', { class: 'muted', style: 'font-size:14px' }, `${e.level} · pass ${e.passPct}% · ${e.answered ? `${e.answered} answered` : 'not started'}`),
      e.readiness !== null ? h('div', { style: 'font-size:14px;font-weight:600' }, `Readiness ${e.readiness}%`, h('span', { class: 'muted', style: 'font-weight:400' }, e.readiness >= e.passPct ? ' · on track' : ` · aim for ${e.passPct}%`)) : null,
      h('div', { class: 'row', style: 'margin-top:auto;padding-top:6px' },
        h('a', { class: 'btn small', href: `#/exam/${e.id}` }, icon('play', 16), 'Practice'),
        e.theory ? h('a', { class: 'btn small soft', href: `#/learn/${e.id}` }, icon('route', 16), 'Learn') : null,
        e.dueCards ? h('a', { class: 'btn small soft', href: `#/cards/${e.id}` }, `${e.dueCards} cards`) : null)))),
    h('div', { class: 'grid2 stagger' },
      h('a', { class: 'card photo-link has-photo', href: '#/lab', style: '--photo:url(/img/lab.jpg)' }, icon('lab', 26), h('b', {}, 'Cloud Lab'), h('small', {}, 'Build and break cloud setups, hands on')),
      h('a', { class: 'card photo-link has-photo', href: '#/mistakes', style: '--photo:url(/img/focus.jpg)' }, icon('pen', 26), h('b', {}, 'Mistake journal'), h('small', {}, 'Every miss, grouped by domain'))),
    h('a', { class: 'card groups-link', href: '#/groups' }, h('span', { class: 'tile-ico' }, icon('users', 22)),
      h('span', { style: 'flex:1;min-width:0' }, h('b', { style: 'display:block' }, 'Study groups'), h('small', { class: 'muted' }, 'Study with your class or friends: group leaderboard and progress')), icon('right', 18)),
    h('h2', {}, 'This week'),
    weeklyGoal(),
    h('button', { class: 'btn soft block', style: 'margin-bottom:14px', onclick: (e) => weekReportImage(exams, e.currentTarget) }, icon('download', 18), 'Share my week (report card image)'),
    h('h2', {}, 'Study calendar'),
    heatmap(),
    h('h2', {}, 'When you study'),
    studyHoursChart(),
    h('div', { class: 'row between' }, h('h2', {}, 'Achievements'), h('a', { class: 'btn small soft', href: '#/badges' }, icon('medal', 16), 'All badges')),
    achievements({ answered, rounds: totalRounds, streak: streakDays, lessons: lessonsDone }),
    addExamForm());
  milestone(answered);
  if (!store.get('toured', '')) { if (!store.get('onboarded', '')) onboarding(() => setTimeout(tour, 400)); else setTimeout(tour, 900); }
  pullToRefresh();
}

// Floating shapes behind an exam's header (squares for grid vendors, circles for cloud, rings for orbit/wheel).
function particles(kind) {
  if (reduceMotion) return null;
  return h('div', { class: `particles p-${kind}`, 'aria-hidden': 'true' }, Array.from({ length: 14 }, (_, i) =>
    h('i', { style: `left:${(i * 37) % 100}%;--d:${6 + (i % 5) * 1.7}s;--delay:${-(i * 0.9)}s;--s:${6 + (i % 4) * 4}px` })));
}

// ---------- Images (original SVG, drawn here): Ollie the owl, chapter covers, medals ----------
// Ollie: moods idle (blinks), cheer (wings up, bounce), think (eyes up, question mark), sad (droopy).
function owl(mood = 'idle', size = 120) {
  const g = (k, a) => svgEl(k, a);
  const s = svgEl('svg', { viewBox: '0 0 120 130', class: `owl owl-${mood}`, width: size, height: size * 130 / 120, 'aria-hidden': 'true' });
  const body = svgEl('g', { class: 'owl-body' }, [
    g('path', { d: 'M26 40 L34 14 L48 32 M94 40 L86 14 L72 32', class: 'owl-ear' }),
    g('ellipse', { cx: 60, cy: 72, rx: 40, ry: 46, class: 'owl-fill' }),
    g('ellipse', { cx: 60, cy: 88, rx: 26, ry: 28, class: 'owl-belly' }),
    svgEl('g', { class: 'owl-wing owl-wing-l' }, [g('path', { d: 'M22 70 Q4 92 20 112 Q30 96 30 76 Z', class: 'owl-fill2' })]),
    svgEl('g', { class: 'owl-wing owl-wing-r' }, [g('path', { d: 'M98 70 Q116 92 100 112 Q90 96 90 76 Z', class: 'owl-fill2' })]),
    g('circle', { cx: 44, cy: 56, r: 15, class: 'owl-eye-w' }), g('circle', { cx: 76, cy: 56, r: 15, class: 'owl-eye-w' }),
    svgEl('g', { class: 'owl-pupils' }, [g('circle', { cx: 46, cy: 58, r: 7, class: 'owl-pupil' }), g('circle', { cx: 78, cy: 58, r: 7, class: 'owl-pupil' }),
      g('circle', { cx: 48, cy: 55, r: 2.2, fill: '#fff' }), g('circle', { cx: 80, cy: 55, r: 2.2, fill: '#fff' })]),
    svgEl('g', { class: 'owl-lids' }, [g('rect', { x: 28, y: 40, width: 32, height: 0, class: 'owl-fill owl-lid' }), g('rect', { x: 60, y: 40, width: 32, height: 0, class: 'owl-fill owl-lid' })]),
    g('path', { d: 'M54 70 L66 70 L60 80 Z', class: 'owl-beak' }),
    g('path', { d: 'M48 116 l-4 8 M54 117 l0 8 M66 117 l0 8 M72 116 l4 8', class: 'owl-feet' }),
  ]);
  s.append(body);
  if (mood === 'think') { const q = g('text', { x: 104, y: 22, class: 'owl-q' }); q.textContent = '?'; s.append(q); }
  if (mood === 'sad') s.append(g('path', { d: 'M30 44 L56 50 M90 44 L64 50', class: 'owl-brow' }));
  return s;
}
function emptyState(mood, title, text, action) {
  return h('div', { class: 'card empty-state' }, owl(mood, 110), h('h2', {}, title), h('p', { class: 'muted' }, text), action || null);
}
// Seeded random so a chapter always gets the same cover.
function seeded(str) {
  let h2 = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) h2 = Math.imul(h2 ^ str.charCodeAt(i), 3432918353), h2 = (h2 << 13) | (h2 >>> 19);
  return () => { h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507); h2 = Math.imul(h2 ^ (h2 >>> 13), 3266489909); return ((h2 ^= h2 >>> 16) >>> 0) / 4294967296; };
}
function chapterCover(seed, n, colors) {
  const rnd = seeded(seed), [c1, c2] = colors, id = `cg${Math.floor(rnd() * 1e9)}`;
  const s = svgEl('svg', { viewBox: '0 0 600 150', class: 'chapter-cover', preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true' });
  s.append(svgEl('defs', {}, [svgEl('linearGradient', { id, x1: 0, y1: 0, x2: 1, y2: 1 }, [svgEl('stop', { offset: 0, 'stop-color': c1 }), svgEl('stop', { offset: 1, 'stop-color': c2 })])]));
  s.append(svgEl('rect', { width: 600, height: 150, fill: `url(#${id})` }));
  const style = Math.floor(rnd() * 3);
  for (let i = 0; i < 18; i++) {
    const x = rnd() * 600, y = rnd() * 150, r = 6 + rnd() * 38, o = (0.08 + rnd() * 0.22).toFixed(2), d = (i % 6) * 0.4;
    const shape = style === 0 ? svgEl('circle', { cx: x, cy: y, r, fill: `rgba(255,255,255,${o})` })
      : style === 1 ? svgEl('rect', { x, y, width: r * 1.4, height: r * 1.4, rx: 6, fill: `rgba(255,255,255,${o})`, transform: `rotate(${Math.round(rnd() * 90)} ${x} ${y})` })
        : svgEl('circle', { cx: x, cy: y, r, fill: 'none', stroke: `rgba(255,255,255,${o})`, 'stroke-width': 3 });
    shape.setAttribute('class', 'cv-shape'); shape.setAttribute('style', `animation-delay:${d}s`);
    s.append(shape);
  }
  s.append(svgEl('path', { d: `M0 ${110 + rnd() * 20} Q150 ${80 + rnd() * 40} 300 ${100 + rnd() * 30} T600 ${95 + rnd() * 30} V150 H0 Z`, fill: 'rgba(255,255,255,.14)' }));
  const t = svgEl('text', { x: 560, y: 118, 'text-anchor': 'end', class: 'cv-num' }); t.textContent = String(n).padStart(2, '0'); s.append(t);
  return s;
}
// Achievement medals: a ribbon and a round medal; earned ones are gold and shine.
function medal(ic, got) {
  const id = `md${Math.random().toString(36).slice(2, 8)}`;
  const s = svgEl('svg', { viewBox: '0 0 64 76', class: 'medal-svg', 'aria-hidden': 'true' }, [
    svgEl('defs', {}, [svgEl('linearGradient', { id, x1: 0, y1: 0, x2: 1, y2: 1 }, got
      ? [svgEl('stop', { offset: 0, 'stop-color': '#fde68a' }), svgEl('stop', { offset: 0.5, 'stop-color': '#f59e0b' }), svgEl('stop', { offset: 1, 'stop-color': '#b45309' })]
      : [svgEl('stop', { offset: 0, 'stop-color': '#e5e7eb' }), svgEl('stop', { offset: 1, 'stop-color': '#9ca3af' })])]),
    svgEl('path', { d: 'M18 0 H30 L36 26 H24 Z', fill: got ? '#4f46e5' : '#cbd5e1' }), svgEl('path', { d: 'M46 0 H34 L28 26 H40 Z', fill: got ? '#ea580c' : '#94a3b8' }),
    svgEl('circle', { cx: 32, cy: 46, r: 24, fill: `url(#${id})` }), svgEl('circle', { cx: 32, cy: 46, r: 18, fill: 'none', stroke: 'rgba(255,255,255,.55)', 'stroke-width': 2 }),
  ]);
  const wrap = h('span', { class: `medal2 ${got ? 'got' : ''}` }, s, h('span', { class: 'medal-ico' }, icon(ic, 20)));
  return wrap;
}

// ---------- Exam journey map ----------
function journey(d) {
  const answered = d.domains.reduce((a, x) => a + x.total, 0);
  const steps = [
    ['play', 'First round', d.rounds.some((r) => r.pct != null)],
    ['book', 'All chapters read', d.exam.theory ? d.chaptersRead.length >= d.exam.theory : null],
    ['check', '100 answers', answered >= 100],
    ['target', `Readiness ${d.exam.passPct}%+`, answered > 0 && d.readiness.pct >= d.exam.passPct],
    ['trophy', 'Mock exam passed', d.rounds.some((r) => r.mode === 'mock' && r.passed)],
  ].filter((x) => x[2] !== null);
  const done = steps.filter((x) => x[2]).length;
  const W = 320, H = 70 + steps.length * 0, pts = steps.map((_, i) => [30 + (i * (W - 60)) / Math.max(1, steps.length - 1), i % 2 ? 26 : 54]);
  const path = `M${pts.map((p) => p.join(',')).join(' L')}`;
  const doneLen = done ? pts.slice(0, done).reduce((a, p, i) => a + (i ? Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0) : 0;
  const svg = svgEl('svg', { viewBox: `0 0 ${W} 80`, class: 'journey-svg', 'aria-hidden': 'true' }, [
    svgEl('path', { d: path, class: 'j-track' }),
    svgEl('path', { d: path, class: 'j-done', style: `--len:${doneLen + 0.01}` }),
    ...pts.map((p, i) => svgEl('circle', { cx: p[0], cy: p[1], r: 11, class: `j-node ${steps[i][2] ? 'on' : ''} ${i === done ? 'next' : ''}`, style: `--i:${i}` })),
  ]);
  return [h('h2', {}, 'Your journey'), h('div', { class: 'card journey' }, svg,
    h('ol', { class: 'j-list' }, steps.map(([ic, t, ok], i) => h('li', { class: ok ? 'on' : i === done ? 'next' : '' }, icon(ok ? 'check' : ic, 16), h('span', {}, t)))),
    h('p', { class: 'muted', style: 'margin:6px 0 0;font-size:13px' }, done === steps.length ? 'Journey complete. You look ready for the real exam!' : `${done} of ${steps.length} milestones. Next: ${steps[done][1]}.`))];
}

// ---------- Quick quiz (one True/False question) ----------
async function quickQuiz() {
  const list = (examsCache || []).filter((e) => !e.locked);
  const pool = list.filter((e) => e.answered).length ? list.filter((e) => e.answered) : list;
  const exam = pool[Math.floor(Math.random() * pool.length)];
  if (!exam) return;
  const box = h('div', { class: 'levelup', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Quick quiz', onclick: (e) => { if (e.target === box) box.remove(); } });
  const card = h('div', { class: 'levelup-card qq' }, owl('think', 70), h('p', { class: 'muted' }, 'Loading a question…'));
  box.append(card); document.body.append(box);
  let d;
  try { d = await api(`/api/blitz?exam=${encodeURIComponent(exam.id)}`); } catch (x) { card.replaceChildren(owl('sad', 70), h('p', {}, x.message), h('button', { class: 'btn block', onclick: () => box.remove() }, 'Close')); return; }
  const it = d.items[Math.floor(Math.random() * d.items.length)];
  const answer = (said) => {
    const ok = said === it.truth; feel(ok);
    card.replaceChildren(owl(ok ? 'cheer' : 'sad', 80), h('h2', {}, ok ? 'Right!' : 'Not this time'),
      h('p', { class: 'muted' }, it.truth ? 'That answer is correct.' : `The right answer: ${it.why}`),
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => { box.remove(); quickQuiz(); } }, 'Another one'), h('a', { class: 'btn ghost', href: `#/exam/${exam.id}`, onclick: () => box.remove() }, 'Practise this exam')));
    if (ok) confetti();
  };
  card.replaceChildren(h('span', { class: 'tag' }, d.name), h('p', { class: 'qq-q' }, it.q), h('div', { class: 'claim' }, h('small', {}, 'Is this the right answer?'), h('b', {}, it.claim)),
    h('div', { class: 'blitz-btns' }, h('button', { class: 'btn blitz-btn no', onclick: () => answer(false) }, icon('x', 20), 'False'), h('button', { class: 'btn blitz-btn yes', onclick: () => answer(true) }, icon('check', 20), 'True')));
}

// ---------- Highlighter for theory notes (kept in this browser) ----------
const hlKey = (exam, ch) => `hl-${exam}-${ch}`;
function applyHighlights(root, exam, ch) {
  for (const text of JSON.parse(store.get(hlKey(exam, ch), '[]'))) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const at = n.data.indexOf(text);
      if (at < 0 || n.parentNode.closest('mark.hl, .mermaid, svg')) continue;
      const r = document.createRange(); r.setStart(n, at); r.setEnd(n, at + text.length);
      r.surroundContents(h('mark', { class: 'hl' })); break;
    }
  }
}
function highlighter(root, exam, ch, onChange) {
  root.dataset.hlCh = ch; root.hlChange = onChange; // simple/full switch: same listeners, new key
  if (root.hlBound) return; root.hlBound = true;
  const btn = h('button', { class: 'hl-btn', hidden: true, onmousedown: (e) => e.preventDefault() }, icon('pen', 16), 'Highlight');
  document.body.append(btn);
  const hide = () => { btn.hidden = true; };
  const check = () => setTimeout(() => {
    const sel = getSelection(), text = sel?.toString().trim();
    if (!text || text.length < 3 || text.length > 400 || !root.contains(sel.anchorNode)) return hide();
    const r = sel.getRangeAt(0).getBoundingClientRect();
    btn.style.left = `${Math.max(8, Math.min(innerWidth - 130, r.left + r.width / 2 - 60))}px`; btn.style.top = `${r.top + scrollY - 46}px`; btn.hidden = false;
    btn.onclick = () => {
      try { sel.getRangeAt(0).surroundContents(h('mark', { class: 'hl new' })); } catch { /* across paragraphs: keep only the text */ }
      const key = hlKey(exam, root.dataset.hlCh), list = JSON.parse(store.get(key, '[]'));
      if (!list.includes(text)) store.set(key, JSON.stringify(list.concat(text).slice(-100)));
      sel.removeAllRanges(); hide(); root.hlChange?.();
    };
  }, 10);
  root.addEventListener('mouseup', check); root.addEventListener('touchend', check);
  addEventListener('hashchange', () => btn.remove(), { once: true });
}
function highlightsBox(exam, ch) {
  const box = h('div');
  const paint = () => {
    const list = JSON.parse(store.get(hlKey(exam, ch), '[]'));
    box.replaceChildren(list.length ? h('div', { class: 'card hl-list no-print' }, h('b', {}, icon('pen', 16), ` My highlights (${list.length})`),
      h('ul', {}, list.map((t) => h('li', {}, h('mark', { class: 'hl' }, t), h('button', { class: 'btn small ghost', 'aria-label': 'Remove highlight', onclick: () => {
        store.set(hlKey(exam, ch), JSON.stringify(list.filter((x) => x !== t))); paint(); document.querySelectorAll('mark.hl').forEach((m) => { if (m.textContent === t && !m.closest('.hl-list')) m.replaceWith(...m.childNodes); });
      } }, '×'))))) : '');
  };
  paint(); box.repaint = paint;
  return box;
}

// ---------- Notifications: inbox view and push switch ----------
async function viewInbox() {
  const d = await api('/api/inbox');
  const list = h('div', { class: 'stagger' }, d.items.map((n) => h('a', { class: `card inbox-item ${n.read_at ? '' : 'unread'}`, href: n.url || '#/inbox',
    onclick: () => { if (!n.read_at) api('/api/inbox/read', { id: n.id }).catch(() => {}); } },
    h('span', { class: 'inbox-dot', 'aria-hidden': 'true' }), h('span', { style: 'min-width:0' }, h('b', { style: 'display:block' }, n.title), h('span', { class: 'muted', style: 'font-size:14px' }, n.body),
      h('small', { class: 'muted', style: 'display:block;margin-top:4px' }, new Date(n.created_at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }))))));
  show(h('div', { class: 'row between' }, h('h1', {}, 'Notifications'),
      d.unread ? h('button', { class: 'btn small soft', onclick: async () => { await api('/api/inbox/read', {}); refreshBell(); viewInbox(); } }, 'Mark all read') : null),
    d.items.length ? list : emptyState('idle', 'All quiet', 'Streak reminders, due cards, challenge results and group news will show up here.', h('a', { class: 'btn', href: '#/settings' }, 'Turn on phone notifications')),
    d.items.length ? null : null);
}
function pushCard() {
  const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const status = h('small', { class: 'muted' }, supported ? (Notification.permission === 'denied' ? 'Blocked in your browser settings.' : 'Streak at risk, due cards, challenge results, access ending.') : 'Not supported in this browser or app. The Android app uses its daily reminder instead.');
  const sw = h('input', { type: 'checkbox', role: 'switch', disabled: !supported || Notification.permission === 'denied' });
  if (supported) navigator.serviceWorker.ready.then((reg) => reg.pushManager.getSubscription()).then((sub) => { sw.checked = !!sub; }).catch(() => {});
  sw.addEventListener('change', async () => {
    sw.disabled = true;
    try {
      const reg = await navigator.serviceWorker.ready;
      if (sw.checked) {
        if ((await Notification.requestPermission()) !== 'granted') throw new Error('Permission was not given.');
        const { vapidPublic } = await api('/api/inbox?unread=1');
        const key = Uint8Array.from(atob(vapidPublic.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
        const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
        await api('/api/push', { endpoint: sub.endpoint });
        status.textContent = 'On. You will get a test notification now.';
      } else {
        const sub = await reg.pushManager.getSubscription();
        if (sub) { await api('/api/push', { endpoint: sub.endpoint, remove: true }); await sub.unsubscribe(); }
        status.textContent = 'Off.';
      }
    } catch (x) { sw.checked = !sw.checked; status.textContent = x.message; }
    sw.disabled = false;
  });
  return h('label', { class: 'switch-row card', style: 'margin-bottom:12px' }, h('span', {}, h('b', {}, icon('bell', 16), ' Phone notifications'), status), sw);
}

// ---------- Study groups ----------
async function viewGroups() {
  const d = await api('/api/groups');
  const name = h('input', { id: 'g-name', maxlength: 60, placeholder: 'e.g. AWS evening class' }), code = h('input', { id: 'g-code', maxlength: 8, placeholder: 'e.g. 4F9A2C1B', autocapitalize: 'characters' });
  const msg = h('div');
  const act = (fn) => async (e) => { e.preventDefault(); const b = e.submitter || e.target.querySelector('button'); busy(b, true); msg.replaceChildren(); try { await fn(); } catch (x) { msg.replaceChildren(err(x.message)); busy(b, false); } };
  show(h('section', { class: 'card hero', 'data-art': 'orbit' }, h('h1', {}, 'Study groups'), h('p', { style: 'margin:0' }, 'Study together: a weekly group leaderboard, who studied this week, and shared progress.')),
    d.groups.length ? h('div', { class: 'stagger' }, d.groups.map((g) => h('a', { class: 'card group-row', href: `#/group/${g.id}` },
      h('span', { class: 'tile-ico' }, icon('users', 22)), h('span', { style: 'flex:1;min-width:0' }, h('b', { style: 'display:block' }, g.name), h('small', { class: 'muted' }, `${g.members} member${g.members === 1 ? '' : 's'}${g.owner ? ' · you run it' : ''}`)), icon('right', 18))))
      : emptyState('think', 'No groups yet', 'Create one for your class or friends, or join with a code someone shared.'),
    msg,
    h('div', { class: 'grid2' },
      h('form', { class: 'card', onsubmit: act(async () => { const r = await api('/api/groups', { name: name.value }); location.hash = `#/group/${r.id}`; }) },
        h('h3', {}, 'Create a group'), h('label', { for: 'g-name' }, 'Group name'), name, h('button', { class: 'btn block', style: 'margin-top:12px' }, icon('plus', 18), 'Create')),
      h('form', { class: 'card', onsubmit: act(async () => { const r = await api('/api/groups/join', { code: code.value }); location.hash = `#/group/${r.id}`; }) },
        h('h3', {}, 'Join a group'), h('label', { for: 'g-code' }, 'Invite code'), code, h('button', { class: 'btn block soft', style: 'margin-top:12px' }, 'Join'))));
}
async function viewJoin(code) {
  try { const r = await api('/api/groups/join', { code }); location.hash = `#/group/${r.id}`; }
  catch (x) { show(emptyState('sad', 'Could not join', x.message, h('a', { class: 'btn', href: '#/groups' }, 'Study groups'))); }
}
async function viewGroup(id) {
  const d = await api(`/api/groups/${encodeURIComponent(id)}`);
  const link = `${location.origin}/#/join/${d.code}`;
  const top = Math.max(1, ...d.members.map((m) => m.xp));
  show(h('a', { href: '#/groups', class: 'row', style: 'gap:4px;text-decoration:none;font-weight:600' }, icon('left', 18), 'Study groups'),
    h('section', { class: 'card hero', 'data-art': 'wheel' }, h('h1', {}, d.name),
      h('div', { class: 'stats' }, [[d.members.length, 'members'], [d.totals.active, 'active this week'], [d.totals.answers, 'answers this week'], [d.totals.xp, 'XP this week']]
        .map(([n, t]) => h('div', { class: 'stat' }, h('b', {}, countUp(n)), h('span', {}, t))))),
    h('div', { class: 'card invite' }, h('div', { style: 'min-width:0;flex:1' }, h('small', { class: 'muted' }, 'Invite code'), h('b', { class: 'invite-code' }, d.code)),
      h('button', { class: 'btn small', onclick: async (e) => { if (navigator.share) await navigator.share({ title: d.name, text: `Join my study group "${d.name}" on Eudora Exam Prep`, url: link }).catch(() => {}); else copyText(link, e.currentTarget); } }, icon('link', 16), 'Invite')),
    h('h2', {}, 'This week'),
    h('div', { class: 'card versus' }, d.members.map((m, i) => h('div', { class: `vs-row ${m.me ? 'me' : ''}`, style: `--i:${i}` }, avatarEl(m.avatar, m.name, 38),
      h('div', { style: 'flex:1;min-width:0' }, h('div', { class: 'row between' }, h('b', {}, `${i + 1}. ${m.name}${m.me ? ' (you)' : ''}`, m.owner ? h('small', { class: 'tag', style: 'margin-left:6px' }, 'organiser') : null),
        h('span', {}, `${m.xp} XP`)), h('div', { class: 'vs-bar' }, h('i', { style: `--p:${Math.round((100 * m.xp) / top)}%` })),
        h('small', { class: 'muted' }, `${m.answers} answers · ${m.daysActive} day${m.daysActive === 1 ? '' : 's'} active`))))),
    h('button', { class: 'btn ghost block', style: 'margin-top:16px', onclick: async () => {
      if (!confirm(d.owner ? `Delete "${d.name}" for everyone?` : `Leave "${d.name}"?`)) return;
      await api(`/api/groups/${d.id}/leave`, {}); location.hash = '#/groups';
    } }, d.owner ? 'Delete group' : 'Leave group'));
}

// ---------- AI study coach ----------
const COACH_ICON = { lesson: 'route', round: 'target', cards: 'cards', mock: 'clock', blitz: 'spark', daily: 'flame' };
async function coachAction(t) {
  if (t.type === 'lesson') return (location.hash = `#/learn/${t.exam}`);
  if (t.type === 'cards') return (location.hash = `#/cards/${t.exam}`);
  if (t.type === 'blitz') return (location.hash = `#/blitz/${t.exam}`);
  if (t.type === 'mock') return (location.hash = `#/exam/${t.exam}`);
  if (t.type === 'daily' && !t.exam) return (location.hash = '#/');
  try {
    const r = await api('/api/rounds', t.type === 'daily' ? { exam: t.exam, mode: 'daily' } : t.domain ? { exam: t.exam, mode: 'domain', domain: t.domain } : { exam: t.exam });
    location.hash = `#/round/${r.id}`;
  } catch (x) { alert(x.message); }
}
function coachTask(t, key, done, onTick) {
  const box = h('input', { type: 'checkbox', checked: done, 'aria-label': `Mark "${t.text}" done` });
  box.addEventListener('change', () => onTick(key, box.checked, box));
  return h('li', { class: `coach-task ${done ? 'done' : ''}` }, box, h('span', { class: 'coach-ico', 'aria-hidden': 'true' }, icon(COACH_ICON[t.type] || 'target', 16)),
    h('span', { style: 'flex:1;min-width:0' }, t.text, h('small', { class: 'muted' }, ` · ${t.minutes} min`)),
    h('button', { class: 'btn small soft', onclick: () => coachAction(t) }, 'Go'));
}
const todayIdx = () => (new Date().getDay() + 6) % 7;
function coachCard() {
  const box = h('div');
  api('/api/coach').then((d) => {
    if (!d.plan) {
      box.replaceChildren(h('div', { class: 'card coach-card' }, owl('think', 56), h('div', { style: 'flex:1;min-width:0' }, h('b', {}, 'Your study coach'),
        h('div', { class: 'muted', style: 'font-size:14px' }, 'Get a 7-day plan built from your weak areas and exam date.')), h('a', { class: 'btn small', href: '#/coach' }, 'Plan my week')));
      return;
    }
    const i = todayIdx(), day = d.plan.days[i], done = new Set(d.done);
    const tick = async (key, on, el) => { try { const r = await api('/api/coach/tick', { key, done: on }); el.closest('li').classList.toggle('done', on); if (r.done.length && day.tasks.every((_, j) => r.done.includes(`${i}-${j}`))) confetti(); } catch { el.checked = !on; } };
    box.replaceChildren(h('div', { class: 'card coach-today' }, h('div', { class: 'row between' }, h('b', {}, icon('bulb', 18), ` Coach: ${day.day}`), h('a', { href: '#/coach', class: 'muted', style: 'font-size:13px' }, 'Whole week')),
      h('p', { class: 'muted', style: 'margin:4px 0 8px;font-size:14px' }, `Focus: ${day.focus}`),
      h('ul', { class: 'coach-list' }, day.tasks.map((t, j) => coachTask(t, `${i}-${j}`, done.has(`${i}-${j}`), tick)))));
  }).catch(() => {});
  return box;
}
async function viewCoach() {
  const d = await api('/api/coach');
  const body = h('div');
  const paint = (d2) => {
    if (!d2.plan) return body.replaceChildren(emptyState('think', 'No plan for this week yet', 'Your coach looks at your weakest domains, exam date and due cards, then plans 7 days. It uses one of your daily AI calls.',
      h('button', { class: 'btn', onclick: make }, icon('bulb', 18), 'Make my plan')));
    const done = new Set(d2.done), ti = todayIdx();
    const tick = async (key, on, el) => { try { const r = await api('/api/coach/tick', { key, done: on }); done.clear(); r.done.forEach((k) => done.add(k)); el.closest('li').classList.toggle('done', on); prog(); } catch { el.checked = !on; } };
    const total = d2.plan.days.reduce((a, x) => a + x.tasks.length, 0), bar = h('i'), lbl = h('span');
    const prog = () => { const n = done.size; bar.style.width = `${Math.round((100 * n) / Math.max(1, total))}%`; lbl.textContent = `${n} of ${total} tasks done`; };
    body.replaceChildren(
      h('div', { class: 'card coach-summary' }, owl('cheer', 64), h('div', {}, h('p', { style: 'margin:0' }, d2.plan.summary),
        h('small', { class: 'muted' }, d2.source === 'ai' ? 'Planned by your AI coach from your results.' : 'Planned from your results (AI was not available).'))),
      h('div', { class: 'coach-progress' }, h('div', { class: 'bar' }, bar), lbl),
      h('div', { class: 'stagger' }, d2.plan.days.map((day, i) => h('details', { class: `card coach-day ${i === ti ? 'today' : ''}`, open: i === ti },
        h('summary', {}, h('b', {}, day.day), i === ti ? h('span', { class: 'tag accent', style: 'margin-left:8px' }, 'Today') : null, h('span', { class: 'muted', style: 'margin-left:auto;font-size:13px' }, day.focus)),
        h('ul', { class: 'coach-list' }, day.tasks.map((t, j) => coachTask(t, `${i}-${j}`, done.has(`${i}-${j}`), tick)))))),
      h('button', { class: 'btn ghost block', style: 'margin-top:14px', onclick: make }, 'Make a new plan'));
    prog();
  };
  async function make(e) {
    const b = e?.currentTarget; if (b) busy(b, true);
    body.replaceChildren(h('div', { class: 'card', style: 'text-align:center' }, owl('think', 80), h('p', {}, 'Your coach is planning your week…')));
    try { paint(await api('/api/coach', {})); } catch (x) { body.replaceChildren(err(x.message)); }
  }
  show(h('section', { class: 'card hero', 'data-art': 'wheel' }, h('h1', {}, 'Study coach'), h('p', { style: 'margin:0' }, 'A weekly plan for your weakest areas, with a daily check-in.')), body);
  paint(d);
}

// ---------- Avatars ----------
const AVATAR_ICONS = ['star', 'flame', 'rocket', 'bolt', 'trophy', 'target', 'bulb', 'spark', 'shield', 'globe', 'route', 'cards'];
const AVATAR_COLORS = ['#4f46e5', '#0e7490', '#15803d', '#c2410c', '#be123c', '#7c3aed', '#b45309', '#0f766e'];
function avatarEl(av, name = '?', size = 40) {
  const [ic, col] = (av || '').split('|');
  const el = h('span', { class: 'avatar', style: `width:${size}px;height:${size}px;background:${col || 'linear-gradient(135deg,var(--brand),var(--accent))'}`, 'aria-hidden': 'true' },
    ic && AVATAR_ICONS.includes(ic) ? icon(ic, Math.round(size * 0.5)) : h('b', { style: `font-size:${Math.round(size * 0.42)}px` }, (name || '?').trim().slice(0, 1).toUpperCase()));
  return el;
}
function avatarPicker() {
  let [ic, col] = (me.avatar || 'star|#4f46e5').split('|');
  const preview = h('span');
  const paint = () => preview.replaceChildren(avatarEl(`${ic}|${col}`, me.name, 64));
  const save = async () => { paint(); preview.firstChild.classList.add('pop'); try { await api('/api/settings', { avatar: `${ic}|${col}` }); me.avatar = `${ic}|${col}`; } catch (x) { alert(x.message); } };
  paint();
  return h('div', { class: 'card avatar-pick', style: 'margin-bottom:12px' },
    h('div', { class: 'row', style: 'flex-wrap:nowrap;gap:14px' }, preview, h('div', {}, h('b', {}, 'Your avatar'), h('div', { class: 'muted', style: 'font-size:13px' }, 'Shown on the leaderboard and in challenges.'))),
    h('div', { class: 'av-icons' }, AVATAR_ICONS.map((x) => h('button', { class: 'av-opt', 'aria-label': x, 'aria-pressed': String(x === ic), onclick: (e) => { ic = x; e.currentTarget.parentNode.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); save(); } }, icon(x, 20)))),
    h('div', { class: 'av-colors' }, AVATAR_COLORS.map((c) => h('button', { class: 'av-col', style: `background:${c}`, 'aria-label': `Colour ${c}`, 'aria-pressed': String(c === col), onclick: (e) => { col = c; e.currentTarget.parentNode.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); save(); } }))));
}

// ---------- Friend challenges ----------
async function challengeFriend(r, btn) {
  busy(btn, true);
  try {
    const { code } = await api('/api/challenges', { roundId: r.id });
    const url = `${location.origin}/#/challenge/${code}`, text = `Can you beat my score on ${r.examName}? Same ${r.questions.length} questions.`;
    if (navigator.share) await navigator.share({ title: 'Exam practice challenge', text, url }).catch(() => {});
    else { await copyText(`${text} ${url}`, btn); btn.lastChild.textContent = 'Link copied. Send it to a friend!'; }
    sessionStorage.setItem(`challenge-${r.id}`, code);
  } catch (x) { alert(x.message); }
  busy(btn, false);
}
async function viewChallenge(code) {
  const d = await api(`/api/challenges/${encodeURIComponent(code)}`);
  const top = Math.max(1, ...d.results.map((r) => r.total || 1));
  const play = async (e) => {
    busy(e.currentTarget, true);
    try {
      const r = await api('/api/rounds', { exam: d.exam, mode: 'challenge', challenge: code });
      sessionStorage.setItem(`challenge-${r.id}`, code); location.hash = `#/round/${r.id}`;
    } catch (x) { alert(x.message); busy(e.currentTarget, false); }
  };
  show(h('section', { class: 'card hero', 'data-art': 'orbit' },
      h('div', { class: 'row', style: 'flex-wrap:nowrap;gap:14px' }, avatarEl(d.ownerAvatar, d.owner, 56),
        h('div', { style: 'min-width:0' }, h('p', { style: 'margin:0' }, `${d.owner} challenges you`), h('h1', { style: 'margin:4px 0' }, d.examName),
          h('p', { style: 'margin:0' }, `${d.questions} questions · the same ones for everyone`)))),
    d.locked ? h('div', { class: 'card' }, h('p', {}, 'This exam needs an access key.'), h('a', { class: 'btn', href: `#/redeem?exam=${d.exam}` }, icon('key', 18), 'Unlock with a key'))
      : !d.played ? h('button', { class: 'btn block big-cta', onclick: play }, icon('play', 20), 'Accept the challenge')
        : !d.finished ? h('a', { class: 'btn block', href: `#/round/${d.roundId}` }, 'Finish your round') : null,
    h('h2', {}, 'Scores'),
    d.results.length ? h('div', { class: 'card versus' }, d.results.map((r, i) => h('div', { class: `vs-row ${r.me ? 'me' : ''}`, style: `--i:${i}` },
      avatarEl(r.avatar, r.name, 36), h('div', { style: 'flex:1;min-width:0' },
        h('div', { class: 'row between' }, h('b', {}, `${i + 1}. ${r.name}${r.me ? ' (you)' : ''}`), h('span', {}, `${r.score}/${r.total}`, h('small', { class: 'muted' }, ` · ${Math.floor(r.seconds / 60)}m ${r.seconds % 60}s`))),
        h('div', { class: 'vs-bar' }, h('i', { style: `--p:${Math.round((100 * r.score) / top)}%` }))))))
      : h('div', { class: 'card' }, 'No scores yet.'),
    h('button', { class: 'btn soft block', onclick: (e) => copyText(`${location.origin}/#/challenge/${code}`, e.currentTarget) }, icon('link', 18), 'Copy challenge link'));
}

// ---------- Today's plan, streak at risk ----------
function todayPlan(exams) {
  const t = new Date().toISOString().slice(0, 10);
  const items = [
    ['flame', 'Do a daily challenge', exams.some((e) => e.daily), null],
    ['check', 'Answer 20 questions', (calendar[t] || 0) >= 20, `${Math.min(20, calendar[t] || 0)}/20`],
    ['cards', 'Clear your due flashcards', exams.reduce((s, e) => s + (e.locked ? 0 : e.dueCards), 0) === 0, '#/cards'],
  ];
  const done = items.filter((x) => x[2]).length;
  if (done === items.length && store.get('planDone', '') !== t) { store.set('planDone', t); setTimeout(confetti, 600); }
  return h('div', { class: 'card plan' }, h('div', { class: 'row between' }, h('b', {}, icon('target', 18), " Today's plan"), h('span', { class: 'muted', style: 'font-size:14px' }, `${done}/${items.length} done`)),
    h('ul', {}, items.map(([ic, text, ok, extra], i) => h('li', { class: ok ? 'ok' : '', style: `--i:${i}` },
      h('span', { class: 'tick' }, ok ? h('svg', { viewBox: '0 0 24 24' }, h('path', { d: 'M5 12.5l4.5 4.5L19 7' })) : icon(ic, 16)),
      h('span', {}, text), extra && !ok ? (extra.startsWith('#') ? h('a', { href: extra, class: 'muted', style: 'margin-left:auto;font-size:13px' }, 'Open') : h('small', { class: 'muted', style: 'margin-left:auto' }, extra)) : null))));
}
// Streak shields: one for every 7 days in a row, up to 2. Shown in this browser only; the server streak is unchanged.
const streakShields = (n) => Math.min(2, Math.floor(n / 7));
function streakRisk(exams = []) {
  const t = new Date().toISOString().slice(0, 10);
  if (!examsStreak || studyDays.includes(t) || new Date().getHours() < 18) return null;
  const target = exams.find((e) => !e.locked && !e.daily);
  const shields = streakShields(examsStreak);
  const save = target ? h('button', { class: 'btn small', onclick: async (e) => {
    busy(e.currentTarget, true);
    try { const r = await api('/api/rounds', { exam: target.id, mode: 'daily' }); location.hash = `#/round/${r.id}`; } catch (x) { alert(x.message); busy(e.currentTarget, false); }
  } }, icon('flame', 16), 'Save my streak') : h('a', { class: 'btn small', href: '#/cards' }, 'Review cards');
  return h('div', { class: 'card risk has-photo saver', role: 'status', style: '--photo:url(/img/night.jpg)' }, h('span', { class: `flame-on flame-${flameTier(examsStreak)}` }, icon('flame', 26)),
    h('div', { style: 'flex:1;min-width:0' }, h('b', {}, `Your ${examsStreak}-day streak ends at midnight`),
      h('div', { style: 'font-size:14px;opacity:.92' }, target ? `A 5-question daily challenge on ${target.name} keeps it alive. About 3 minutes.` : 'Answer a few questions or review cards to keep it alive.'),
      shields ? h('div', { class: 'shield-chip' }, icon('shield', 14), ` ${shields} streak shield${shields > 1 ? 's' : ''} earned`) : null,
      h('div', { class: 'row', style: 'margin-top:8px' }, save)));
}
const flameTier = (n) => (n >= 30 ? 4 : n >= 14 ? 3 : n >= 7 ? 2 : n >= 3 ? 1 : 0);

// ---------- Domain radar ----------
function radar(domains, passPct) {
  const ds = domains.filter((x) => x.total);
  if (domains.length < 3 || !ds.length) return null;
  const n = domains.length, R = 110, cx = 150, cy = 140;
  const pt = (i, f) => { const a = -Math.PI / 2 + (2 * Math.PI * i) / n; return [cx + R * f * Math.cos(a), cy + R * f * Math.sin(a)]; };
  const ns = 'http://www.w3.org/2000/svg', el = (t, a) => { const x = document.createElementNS(ns, t); for (const [k, v] of Object.entries(a)) x.setAttribute(k, v); return x; };
  const svg = el('svg', { viewBox: '0 0 300 285', class: 'radar', role: 'img', 'aria-label': `Accuracy by domain: ${domains.map((x) => `${x.domain} ${x.total ? Math.round((100 * x.correct) / x.total) : 0}%`).join(', ')}` });
  for (const f of [0.25, 0.5, 0.75, 1]) svg.append(el('polygon', { points: domains.map((_, i) => pt(i, f).join(',')).join(' '), class: 'grid' }));
  domains.forEach((_, i) => svg.append(el('line', { x1: cx, y1: cy, x2: pt(i, 1)[0], y2: pt(i, 1)[1], class: 'grid' })));
  svg.append(el('polygon', { points: domains.map((_, i) => pt(i, passPct / 100).join(',')).join(' '), class: 'pass' }));
  const acc = domains.map((x) => (x.total ? x.correct / x.total : 0));
  svg.append(el('polygon', { points: acc.map((f, i) => pt(i, Math.max(0.02, f)).join(',')).join(' '), class: 'area' }));
  acc.forEach((f, i) => {
    const [x, y] = pt(i, Math.max(0.02, f)); svg.append(el('circle', { cx: x, cy: y, r: 4, class: 'dot', style: `--i:${i}` }));
    const [lx, ly] = pt(i, 1.16); const t = el('text', { x: lx, y: ly + 4, 'text-anchor': 'middle', class: 'lbl' }); t.textContent = i + 1; svg.append(t);
  });
  return [h('h2', {}, 'Domain radar'), h('div', { class: 'card radar-card' }, svg,
    h('ol', { class: 'radar-key' }, domains.map((x) => h('li', {}, h('span', {}, x.domain), h('b', {}, x.total ? `${Math.round((100 * x.correct) / x.total)}%` : '–')))),
    h('p', { class: 'muted', style: 'font-size:13px;margin:6px 0 0' }, `Filled shape: your accuracy per domain. Dashed line: the ${passPct}% pass mark.`))];
}

// ---------- Pace gauge, score card image ----------
function paceGauge(p) {
  const ratio = p.perQ / Math.max(1, p.examPerQ), ang = Math.max(-90, Math.min(90, (ratio - 1) * 90));
  const verdict = ratio <= 0.8 ? 'Comfortably inside exam pace' : ratio <= 1.05 ? 'Right on exam pace' : ratio <= 1.5 ? 'A little slower than exam pace' : 'Much slower than exam pace (fine while learning)';
  return h('div', { class: 'card pace' }, h('div', { class: 'gauge', style: `--ang:${ang}deg`, 'aria-hidden': 'true' }, h('i', { class: 'needle' }), h('span', { class: 'g-l' }, 'fast'), h('span', { class: 'g-r' }, 'slow')),
    h('div', {}, h('b', {}, `${p.perQ}s per question`), h('div', { class: 'muted', style: 'font-size:14px' }, `The real exam allows about ${p.examPerQ}s each. ${verdict}.`)));
}
async function scoreImage(r, res) {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1080;
  const x = c.getContext('2d'), cs = getComputedStyle(document.documentElement), v = vendorLook(r.examName, r.examName);
  const g = x.createLinearGradient(0, 0, 1080, 1080); g.addColorStop(0, v.colors[0].startsWith('#') ? v.colors[0] : '#4f46e5'); g.addColorStop(1, v.colors[1].startsWith('#') ? v.colors[1] : '#ea580c');
  x.fillStyle = g; x.fillRect(0, 0, 1080, 1080);
  x.fillStyle = 'rgba(255,255,255,.12)'; for (let i = 0; i < 14; i++) { x.beginPath(); x.arc(Math.random() * 1080, Math.random() * 1080, 30 + Math.random() * 120, 0, 7); x.fill(); }
  x.fillStyle = '#fff'; x.textAlign = 'center';
  const font = cs.getPropertyValue('--font') || 'sans-serif';
  x.font = `600 40px ${font}`; x.fillText('PRACTICE RESULT', 540, 190);
  x.font = `800 230px ${font}`; x.fillText(`${res.pct}%`, 540, 520);
  x.font = `600 46px ${font}`; x.fillText(`${res.score} of ${res.total} correct${res.passed ? ' · passed' : ''}`, 540, 610);
  x.font = `700 44px ${font}`;
  const words = r.examName.split(' '); let line = '', y = 740;
  for (const w of words) { if (x.measureText(`${line} ${w}`).width > 900) { x.fillText(line.trim(), 540, y); line = ''; y += 56; } line += ` ${w}`; }
  x.fillText(line.trim(), 540, y);
  x.font = `500 32px ${font}`; x.fillText(`${me.name} · ${new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}`, 540, 960);
  x.font = `500 26px ${font}`; x.fillStyle = 'rgba(255,255,255,.8)'; x.fillText('Eudora Exam Prep · practice score, not an official exam result', 540, 1010);
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/png'));
  const file = new File([blob], `score-${r.exam}.png`, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file], title: 'My practice score' }).catch(() => {});
  const a = h('a', { href: URL.createObjectURL(blob), download: file.name }); document.body.append(a); a.click(); a.remove();
}

// ---------- True/False blitz ----------
async function viewBlitz(examId) {
  const d = await api(`/api/blitz?exam=${encodeURIComponent(examId)}`);
  const bestKey = `blitz-best-${examId}`, best = +store.get(bestKey, '0');
  const stage = h('div', { class: 'blitz' });
  show(h('a', { href: `#/exam/${examId}`, class: 'row', style: 'gap:4px;text-decoration:none;font-weight:600' }, icon('left', 18), d.name),
    h('h1', {}, 'True/False blitz'), stage);
  const intro = () => stage.replaceChildren(h('div', { class: 'card blitz-intro pop' },
    h('div', { class: 'blitz-logo', 'aria-hidden': 'true' }, 'T', h('span', {}, '/'), 'F'),
    h('p', {}, 'You see a question and one possible answer. Is it the right answer? Tap True or False (or press ← and →).'),
    h('p', { class: 'muted' }, `60 seconds. Right answers build a combo up to x5. ${best ? `Your best: ${best}.` : ''}`),
    h('button', { class: 'btn block', onclick: play }, icon('play', 18), 'Start')));
  function play() {
    let i = 0, score = 0, combo = 0, right = 0, done = 0, over = false;
    const end = Date.now() + 60_000;
    const time = h('b', {}, '60'), sc = h('b', { class: 'blitz-score' }, '0'), cb = h('span', { class: 'combo' }, '');
    const card = h('div', { class: 'blitz-card' });
    const head = h('div', { class: 'blitz-head' }, h('span', {}, icon('clock', 16), ' ', time), cb, h('span', {}, 'Score ', sc));
    const tBtn = h('button', { class: 'btn blitz-btn yes', onclick: () => answer(true) }, icon('check', 20), 'True');
    const fBtn = h('button', { class: 'btn blitz-btn no', onclick: () => answer(false) }, icon('x', 20), 'False');
    stage.replaceChildren(head, h('div', { class: 'blitz-timebar' }, h('i')), card, h('div', { class: 'blitz-btns' }, fBtn, tBtn));
    requestAnimationFrame(() => { const bar = stage.querySelector('.blitz-timebar i'); bar.style.transition = 'width 60s linear'; bar.style.width = '0%'; });
    const showItem = () => {
      const it = d.items[i % d.items.length];
      card.replaceChildren(h('div', { class: 'blitz-q fly-in' }, h('small', { class: 'tag' }, it.domain), h('p', {}, it.q), h('div', { class: 'claim' }, h('small', {}, 'Answer:'), h('b', {}, it.claim))));
    };
    const keys = (e) => { if (!document.contains(card)) return removeEventListener('keydown', keys); if (e.key === 'ArrowRight' || e.key === 't') answer(true); if (e.key === 'ArrowLeft' || e.key === 'f') answer(false); };
    addEventListener('keydown', keys);
    function answer(said) {
      if (over) return;
      const it = d.items[i % d.items.length], ok = said === it.truth, q = card.firstChild;
      done++;
      if (ok) { right++; combo = Math.min(5, combo + 1); score += 10 * combo; feel(true); sparkle(said ? tBtn : fBtn); }
      else { combo = 0; feel(false); card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake'); }
      sc.textContent = score; sc.classList.remove('bump'); void sc.offsetWidth; sc.classList.add('bump');
      cb.textContent = combo > 1 ? `x${combo} combo` : ''; cb.classList.toggle('hot', combo >= 3);
      q.classList.add(ok ? 'fly-right' : 'fly-left');
      if (!ok) card.append(h('div', { class: 'blitz-why' }, it.truth ? 'It was TRUE.' : `It was FALSE. Right answer: ${it.why}`));
      i++;
      setTimeout(() => { if (!over) showItem(); }, ok ? 220 : 1200);
    }
    showItem();
    const timer = setInterval(() => {
      if (!document.contains(card)) return clearInterval(timer);
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      time.textContent = left; head.classList.toggle('low', left <= 10);
      if (left) return;
      clearInterval(timer); over = true; removeEventListener('keydown', keys);
      const newBest = score > best;
      if (newBest) { store.set(bestKey, String(score)); confetti(); }
      stage.replaceChildren(h('div', { class: 'card blitz-intro pop' }, h('p', { class: 'muted', style: 'margin:0' }, 'Time!'),
        h('div', { class: 'blitz-final' }, countUp(score)), h('p', {}, `${right} of ${done} right${done ? ` (${Math.round((100 * right) / done)}%)` : ''}.`),
        newBest ? h('p', { class: 'tag chip-ok' }, 'New best score!') : h('p', { class: 'muted' }, `Best: ${Math.max(best, score)}`),
        h('div', { class: 'row' }, h('button', { class: 'btn', onclick: play }, icon('play', 18), 'Play again'), h('a', { class: 'btn ghost', href: `#/exam/${examId}` }, 'Back to exam'))));
    }, 250);
  }
  intro();
}

// ---------- Where next: a simple certification path ----------
const NEXT_EXAMS = {
  'az-900': ['az-104', 'ai-901', 'dp-900'], 'ai-901': ['ai-103', 'ai-200'], 'dp-900': ['az-104'], 'az-104': ['az-305', 'az-700', 'az-400', 'sc-500'],
  'aws-clf-c02': ['aws-saa-c03', 'aws-dva-c03', 'aws-soa-c03'], 'aws-saa-c03': ['aws-dva-c03', 'aws-soa-c03'], 'aws-dva-c03': ['aws-soa-c03'],
  cka: ['cks', 'ckad'], ckad: ['cka'], 'hcia-cloud-service': ['hcip-cloud-architect', 'hccda-cloud-native'], 'hcia-datacom': ['hcia-cloud-service'],
  'gcp-ace': ['gcp-pca'], 'terraform-004': ['cka', 'aws-saa-c03'],
};
function nextExams(id) {
  const all = examsCache || [];
  const list = (NEXT_EXAMS[id] || []).map((n) => all.find((e) => e.id === n)).filter(Boolean);
  if (!list.length) return null;
  return [h('h2', {}, 'Where next?'), h('div', { class: 'next-exams' }, list.map((e) => h('a', { class: 'card next-exam', href: e.locked ? `#/redeem?exam=${e.id}` : `#/exam/${e.id}` },
    h('span', { class: 'daily-ico', style: `--c1:${vendorLook(e.vendor, e.name).colors[0]};--c2:${vendorLook(e.vendor, e.name).colors[1]}` }, h('b', {}, vendorLook(e.vendor, e.name).mono)),
    h('span', { style: 'min-width:0' }, h('b', { style: 'display:block' }, e.name), h('small', { class: 'muted' }, e.locked ? 'Needs a key' : e.answered ? `${e.answered} answered` : `${e.level} · not started`)), icon('right', 18))))];
}

// ---------- Weekly recap, milestones, welcome tour, pull to refresh ----------
function recapCard() {
  const box = h('div');
  api('/api/recap').then((d) => {
    const key = `recap-${new Date(d.end).toISOString().slice(0, 10)}`;
    if (!d.answered || store.get(key, '')) return;
    box.replaceChildren(h('div', { class: 'card recap pop' },
      h('div', { class: 'row between' }, h('b', {}, icon('chart', 18), ' Your last week'), h('button', { class: 'btn small ghost', 'aria-label': 'Hide recap', onclick: () => { store.set(key, '1'); box.replaceChildren(); } }, '×')),
      h('div', { class: 'recap-stats' }, [[d.answered, 'answers'], [d.accuracy != null ? `${d.accuracy}%` : '–', 'accuracy'], [d.days, `day${d.days === 1 ? '' : 's'} studied`], [`+${d.xp}`, 'XP']]
        .map(([n, t], i) => h('div', { style: `--i:${i}` }, h('b', {}, typeof n === 'number' ? countUp(n) : n), h('small', {}, t)))),
      d.topExam ? h('p', { class: 'muted', style: 'margin:8px 0 0;font-size:14px' }, `Most practised: ${d.topExam.name} (${d.topExam.answered} answers).`) : null));
  }).catch(() => {});
  return box;
}
const MILESTONES = [100, 250, 500, 1000, 2500, 5000];
function milestone(answered) {
  const last = +store.get('milestone', '0');
  const hit = MILESTONES.filter((m) => answered >= m && m > last).pop();
  if (!last) { store.set('milestone', String(MILESTONES.filter((m) => answered >= m).pop() || 1)); return; } // first visit: no fanfare for old totals
  if (!hit) return;
  store.set('milestone', String(hit)); confetti();
  const t = h('div', { class: 'milestone', role: 'status' }, h('b', {}, countUp(hit)), h('span', {}, 'questions answered!'));
  document.body.append(t); setTimeout(() => t.classList.add('out'), 3200); setTimeout(() => t.remove(), 3800);
}
const TOUR = [['.level-card', 'Your level and XP. Every answer earns XP; tap to see the weekly leaderboard.'],
  ['.daily-strip', 'A 5-question daily challenge for each exam. Keep a streak for bonus XP.'],
  ['.exam-card', 'Your exams. Practise, take a mock exam, or learn step by step.'],
  ['a[href="#/search"]', 'Search every chapter of the notes.'],
  ['.focus-btn', 'Start a 25-minute focus timer.'],
  ['a[href="#/settings"]', 'Themes, text size, sounds and more.']];
function tour(step = 0) {
  document.querySelector('.tour')?.remove();
  const item = TOUR.slice(step).find(([sel]) => document.querySelector(sel));
  if (!item || location.hash.replace(/^#\/?/, '') !== '') { store.set('toured', '1'); return; }
  const idx = TOUR.indexOf(item), el = document.querySelector(item[0]);
  el.scrollIntoView({ block: 'center' });
  const last = !TOUR.slice(idx + 1).some(([sel]) => document.querySelector(sel));
  const spot = h('div', { class: 'tour-spot' });
  let raf = 0;
  const close = () => { cancelAnimationFrame(raf); wrap.remove(); store.set('toured', '1'); };
  const tip = h('div', { class: 'tour-tip', role: 'dialog', 'aria-label': 'Welcome tour' },
    h('small', { class: 'muted' }, `Tip ${idx + 1} of ${TOUR.length}`), h('p', {}, item[1]),
    h('div', { class: 'row between' }, h('button', { class: 'btn small ghost', onclick: close }, 'Skip'),
      h('button', { class: 'btn small', onclick: () => { close(); if (last) confetti(); else { store.set('toured', ''); tour(idx + 1); } } }, last ? 'Done' : 'Next')));
  const wrap = h('div', { class: 'tour' }, spot, tip);
  // Spotlight and tip follow the element every frame (the page may scroll or re-render under the tour).
  function place() {
    const cur = document.querySelector(item[0]);
    if (!cur) return close();
    const r = cur.getBoundingClientRect(), pad = 6, below = r.bottom + 170 < innerHeight;
    spot.style.cssText = `left:${r.left - pad}px;top:${r.top - pad}px;width:${r.width + 2 * pad}px;height:${r.height + 2 * pad}px`;
    tip.style.cssText = `left:${Math.max(12, Math.min(innerWidth - 292, r.left))}px;${below ? `top:${r.bottom + 14}px` : `top:${Math.max(12, r.top - 160)}px`}`;
    raf = requestAnimationFrame(place);
  }
  place();
  document.body.append(wrap); tip.querySelector('.btn:not(.ghost)').focus();
}
let pullBound = false;
function pullToRefresh() {
  if (pullBound) return; pullBound = true;
  const ind = h('div', { class: 'ptr', 'aria-hidden': 'true' }, icon('route', 20)); document.body.append(ind);
  let y0 = null, dy = 0;
  addEventListener('touchstart', (e) => { y0 = scrollY === 0 && location.hash.replace(/^#\/?/, '') === '' ? e.touches[0].clientY : null; dy = 0; }, { passive: true });
  addEventListener('touchmove', (e) => {
    if (y0 === null) return;
    dy = Math.max(0, Math.min(140, e.touches[0].clientY - y0));
    ind.style.transform = `translate(-50%, ${dy - 50}px) rotate(${dy * 3}deg)`; ind.style.opacity = String(Math.min(1, dy / 80));
    ind.classList.toggle('ready', dy > 80);
  }, { passive: true });
  addEventListener('touchend', async () => {
    if (y0 === null) return;
    y0 = null;
    if (dy > 80) { ind.classList.add('spin'); examsCache = null; try { await viewHome(); } catch {} }
    ind.classList.remove('spin', 'ready'); ind.style.transform = ''; ind.style.opacity = '0';
  });
}

// ---------- Settings helpers, text size ----------
function settingSwitch(key, title, sub) {
  return h('label', { class: 'switch-row card', style: 'margin-bottom:12px' }, h('span', {}, h('b', {}, title), h('small', { class: 'muted' }, sub)),
    h('input', { type: 'checkbox', role: 'switch', checked: store.get(key, '0') === '1', onchange: (e) => { store.set(key, e.target.checked ? '1' : '0'); if (e.target.checked) feel(true); } }));
}
function setTextSize(v) { document.documentElement.dataset.text = v; store.set('textSize', v); }
if (store.get('textSize', 'm') !== 'm') document.documentElement.dataset.text = store.get('textSize', 'm');

// ---------- Study calendar (heatmap) and weekly goal ----------
const isoDay = (d) => d.toISOString().slice(0, 10);
function heatmap() {
  const weeks = 26, end = new Date(); end.setUTCHours(0, 0, 0, 0);
  const start = new Date(end); start.setUTCDate(end.getUTCDate() - (weeks * 7 - 1));
  start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7)); // back to Monday
  const max = Math.max(1, ...Object.values(calendar));
  const cells = [];
  let activeDays = 0, total = 0;
  for (let d = new Date(start), i = 0; d <= end; d.setUTCDate(d.getUTCDate() + 1), i++) {
    const n = calendar[isoDay(d)] || 0, lvl = n ? Math.min(4, 1 + Math.floor((3 * n) / max)) : 0;
    if (n) { activeDays++; total += n; }
    cells.push(h('i', { class: `l${lvl}`, style: `--i:${i}`, title: `${d.toDateString()}: ${n} answer${n === 1 ? '' : 's'}` }));
  }
  return h('div', { class: 'card heat-card' },
    h('div', { class: 'heat', role: 'img', 'aria-label': `Answers per day for the last ${weeks} weeks: ${total} answers on ${activeDays} days` }, cells),
    h('div', { class: 'row between', style: 'margin-top:10px;font-size:13px' },
      h('span', { class: 'muted' }, `${total} answer${total === 1 ? '' : 's'} on ${activeDays} day${activeDays === 1 ? '' : 's'} · last ${weeks} weeks`),
      h('span', { class: 'heat-legend', 'aria-hidden': 'true' }, 'Less', [0, 1, 2, 3, 4].map((l) => h('i', { class: `l${l}` })), 'More')));
}
function weeklyGoal() {
  const goal = +store.get('weeklyGoal', '100');
  const mon = new Date(); mon.setHours(0, 0, 0, 0); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
  let done = 0;
  for (const [day, n] of Object.entries(calendar)) if (Date.parse(`${day}T12:00:00`) >= mon.getTime()) done += n;
  const pct = Math.min(100, Math.round((100 * done) / goal));
  const weekKey = isoDay(mon);
  if (pct >= 100 && store.get('goalDone', '') !== weekKey) { store.set('goalDone', weekKey); setTimeout(confetti, 700); }
  const pick = h('select', { 'aria-label': 'Weekly goal', onchange: (e) => { store.set('weeklyGoal', e.target.value); viewHome(); } },
    [25, 50, 100, 150, 200, 300, 500].map((n) => h('option', { value: n, selected: n === goal }, `${n} questions`)));
  return h('div', { class: 'card goal-card' }, ring(pct, { label: `${pct}%`, cls: pct >= 100 ? 'ok' : '' }),
    h('div', { style: 'min-width:0;flex:1' }, h('b', {}, pct >= 100 ? 'Weekly goal reached!' : 'Weekly goal'),
      h('div', { class: 'muted', style: 'font-size:14px;margin:2px 0 8px' }, `${done} of ${goal} questions this week${pct < 100 ? ` · ${goal - done} to go` : ''}`), pick));
}

// ---------- Theory search ----------
async function viewSearch(q) {
  const input = h('input', { name: 'q', type: 'search', value: q, placeholder: 'Search all notes', 'aria-label': 'Search all notes' });
  const out = h('div', { 'aria-live': 'polite' });
  show(h('h1', {}, 'Search the notes'),
    h('form', { class: 'searchbar', onsubmit: (e) => { e.preventDefault(); location.hash = `#/search?q=${encodeURIComponent(input.value)}`; } }, input, h('button', { class: 'btn', type: 'submit' }, 'Search')), out).then(() => input.focus());
  if (!q.trim()) return out.replaceChildren(h('p', { class: 'muted' }, 'Search every chapter of every exam you can open. Try "least privilege", "NAT gateway" or "etcd backup".'));
  const d = await api(`/api/search?q=${encodeURIComponent(q)}`);
  const mark = (text) => {
    const re = new RegExp(`(${d.words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
    return text.split(re).map((part, i) => (i % 2 ? h('mark', {}, part) : part));
  };
  out.replaceChildren(h('p', { class: 'muted' }, `${d.results.length} chapter${d.results.length === 1 ? '' : 's'} found`),
    h('div', { class: 'stagger' }, d.results.map((r) => h('a', { class: 'card result', href: `#/theory/${r.exam}/${r.chapter}` },
      h('span', { class: 'tag' }, r.examName), h('b', { style: 'display:block;margin:6px 0 4px' }, r.title), h('p', { class: 'muted', style: 'margin:0;font-size:14px' }, mark(r.snippet), '…')))));
}

// ---------- Pomodoro timer (25 min focus, then 5 min break), stays across pages and reloads ----------
let focusTick = null;
const POMO = { work: 25 * 60_000, break: 5 * 60_000 };
function toggleFocus() {
  if (document.querySelector('.focus')) { document.querySelector('.focus').remove(); clearInterval(focusTick); store.set('focusEnd', ''); return; }
  store.set('focusPhase', 'work'); store.set('focusEnd', String(Date.now() + POMO.work)); focusWidget();
}
function focusWidget() {
  if (!+store.get('focusEnd', '0') || document.querySelector('.focus')) return;
  const r = 26, c = 2 * Math.PI * r, val = h('circle', { cx: 30, cy: 30, r, class: 'val', 'stroke-dasharray': c });
  const label = h('b', {}), phaseEl = h('small', {});
  const w = h('div', { class: 'focus', role: 'timer', 'aria-label': 'Pomodoro timer' },
    h('svg', { viewBox: '0 0 60 60' }, h('circle', { cx: 30, cy: 30, r, class: 'track' }), val), h('span', { class: 'focus-txt' }, phaseEl, label),
    h('button', { class: 'focus-x', 'aria-label': 'Stop the timer', onclick: toggleFocus }, icon('x', 18)));
  document.body.append(w);
  const upd = () => {
    const phase = store.get('focusPhase', 'work'), end = +store.get('focusEnd', '0'), left = Math.max(0, end - Date.now());
    w.classList.toggle('on-break', phase === 'break');
    phaseEl.textContent = phase === 'break' ? 'Break' : 'Focus';
    label.textContent = `${Math.floor(left / 60000)}:${String(Math.floor((left % 60000) / 1000)).padStart(2, '0')}`;
    val.setAttribute('stroke-dashoffset', c * (1 - left / POMO[phase]));
    if (left) return;
    chime(); feel(true);
    if (phase === 'work') { store.set('focusPhase', 'break'); store.set('focusEnd', String(Date.now() + POMO.break)); confetti(); toast('Focus done. Take a 5-minute break.', 'check'); return; }
    clearInterval(focusTick); store.set('focusEnd', ''); w.classList.add('done'); phaseEl.textContent = 'Break over'; label.textContent = 'Ready?';
    setTimeout(() => w.remove(), 8000);
  };
  upd(); focusTick = setInterval(upd, 1000);
}
setTimeout(focusWidget, 500);

// Exam cards lean toward the pointer (mouse and pen only; off with reduced motion).
addEventListener('pointermove', (e) => {
  if (reduceMotion || e.pointerType === 'touch') return;
  const card = e.target.closest?.('.exam-card');
  document.querySelectorAll('.exam-card.tilt').forEach((c) => { if (c !== card) { c.classList.remove('tilt'); c.style.removeProperty('--rx'); c.style.removeProperty('--ry'); } });
  if (!card) return;
  const b = card.getBoundingClientRect();
  card.classList.add('tilt');
  card.style.setProperty('--ry', `${((e.clientX - b.left) / b.width - 0.5) * 8}deg`);
  card.style.setProperty('--rx', `${(0.5 - (e.clientY - b.top) / b.height) * 6}deg`);
}, { passive: true });

// ---------- Read aloud, sounds, vibration, shortcuts, sharing ----------
let roundKeys = null;
addEventListener('keydown', (e) => roundKeys?.(e));
addEventListener('hashchange', () => { roundKeys = null; try { speechSynthesis.cancel(); } catch {} });
function speak(q) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(`${q.question}. ${Object.entries(q.options).map(([k, t]) => `Option ${k}. ${t}`).join('. ')}`);
  u.rate = +store.get('speechRate', '1'); speechSynthesis.speak(u);
}
const speakBtn = (q) => ('speechSynthesis' in window ? h('button', { class: 'btn small ghost', onclick: () => speak(q), title: 'Read aloud (R)' }, icon('chat', 16), 'Read aloud') : null);
// Optional chime and vibration for answers (Settings, off by default).
let audioCtx = null;
function tones(notes, type = 'sine', gap = 0.11, len = 0.22, vol = 0.18) {
  try {
    audioCtx ??= new AudioContext();
    notes.forEach((f, i) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain(), t = audioCtx.currentTime + i * gap;
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g).connect(audioCtx.destination); o.start(t); o.stop(t + len + 0.03);
    });
  } catch {}
}
// Sound effects (Settings > Sounds, off by default). No audio files: WebAudio tones only.
const SFX = { good: [[660, 880], 'sine'], bad: [[220, 180], 'triangle'], level: [[523, 659, 784, 1047], 'sine', 0.12, 0.3], win: [[523, 784, 1047], 'sine', 0.14, 0.35], soft: [[392, 330], 'sine', 0.16, 0.3, 0.1], badge: [[880, 1175, 1568], 'triangle', 0.09, 0.25, 0.12] };
const sfx = (name) => { if (store.get('sounds', '0') === '1') tones(...SFX[name]); };
// The focus timer's chime plays even with sounds off: it is the timer's alarm, and it is soft.
const chime = () => tones([784, 988, 1319], 'sine', 0.22, 0.9, 0.12);
function feel(good) {
  if (store.get('haptics', '0') === '1') navigator.vibrate?.(good ? 30 : [60, 40, 60]);
  sfx(good ? 'good' : 'bad');
}
function shortcutHelp() {
  if (document.querySelector('.levelup')) return;
  const box = h('div', { class: 'levelup', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Keyboard shortcuts', onclick: (e) => { if (e.target === box || e.target.closest('button')) box.remove(); } },
    h('div', { class: 'levelup-card', style: 'text-align:left' }, h('h2', { style: 'margin-top:0' }, 'Keyboard shortcuts'),
      h('table', {}, h('tbody', {}, [['1-6 or A-F', 'Choose an option'], ['Enter', 'Check answer / next'], ['← →', 'Previous / next question'], ['R', 'Read aloud'], ['?', 'This help']]
        .map(([k, t]) => h('tr', {}, h('td', {}, h('kbd', {}, k)), h('td', {}, t))))),
      h('button', { class: 'btn block', style: 'margin-top:14px' }, 'Got it')));
  document.body.append(box); box.querySelector('button').focus();
}
async function shareResult(r, res, btn) {
  const text = `I scored ${res.pct}% (${res.score}/${res.total}) on ${r.examName} practice${res.passed ? ' and passed' : ''} on Eudora Exam Prep.${res.xp ? ` +${res.xp} XP` : ''}`;
  try {
    if (navigator.share) await navigator.share({ title: 'My exam practice score', text, url: location.origin });
    else { await copyText(`${text} ${location.origin}`, btn); btn.lastChild.textContent = 'Copied'; }
  } catch {}
}

// ---------- XP, levels, countdown, daily challenge, leaderboard ----------
function levelCard(x) {
  setTimeout(() => checkLevelUp(x), 600);
  return h('a', { class: 'card level-card', href: '#/leaderboard', 'aria-label': `Level ${x.level}, ${x.xp} XP. Open the leaderboard.` },
    h('span', { class: 'lvl-badge' }, h('small', {}, 'LEVEL'), h('b', {}, x.level)),
    h('div', { style: 'flex:1;min-width:0' },
      h('div', { class: 'row between', style: 'font-weight:700' }, h('span', {}, countUp(x.xp), ' XP'), h('span', { class: 'muted', style: 'font-weight:500;font-size:14px' }, `${x.next - x.xp} to level ${x.level + 1}`)),
      h('div', { class: 'xp-bar' }, h('i', { style: `--p:${x.pct}%` })),
      h('div', { class: 'muted', style: 'font-size:13px;margin-top:6px' }, dailyStreak ? `${dailyStreak}-day challenge streak · ` : '', 'See this week’s leaderboard')),
    icon('trophy', 22));
}
// A level-up since the last visit gets a celebration (the level is remembered in this browser).
function checkLevelUp(x) {
  const before = +store.get('level', '0');
  store.set('level', String(x.level));
  if (!before || x.level <= before) return;
  confetti(); sfx('level');
  const close = () => box.remove();
  const box = h('div', { class: 'levelup', role: 'dialog', 'aria-modal': 'true', 'aria-label': `Level ${x.level}`, onclick: (e) => { if (e.target === box) close(); } },
    h('div', { class: 'levelup-card' }, h('div', { class: 'burst', 'aria-hidden': 'true' }),
      h('span', { class: 'lvl-badge big' }, h('small', {}, 'LEVEL'), h('b', {}, x.level)),
      h('h2', {}, 'Level up!'), h('p', { class: 'muted' }, `You reached level ${x.level} with ${x.xp} XP. Keep going: level ${x.level + 1} is ${x.next - x.xp} XP away.`),
      h('button', { class: 'btn block', onclick: close }, 'Nice!')));
  document.body.append(box); box.querySelector('button').focus();
}
// "+10 XP" floats up from an element.
function floatXp(el, n) {
  if (!el || reduceMotion) return;
  const r = el.getBoundingClientRect(), f = h('span', { class: 'xp-float', 'aria-hidden': 'true' }, `+${n} XP`);
  f.style.left = `${r.left + r.width / 2}px`; f.style.top = `${r.top + scrollY}px`;
  document.body.append(f); setTimeout(() => f.remove(), 1200);
}
// Sparkles burst out of a correct option.
function sparkle(el) {
  if (!el || reduceMotion) return;
  const b = h('span', { class: 'sparkles', 'aria-hidden': 'true' });
  for (let i = 0; i < 12; i++) { const s = h('i'); s.style.setProperty('--a', `${i * 30}deg`); s.style.setProperty('--d', `${36 + (i % 3) * 14}px`); b.append(s); }
  el.append(b); setTimeout(() => b.remove(), 900);
}
const daysUntil = (d) => Math.round((Date.parse(`${d}T00:00:00`) - new Date(new Date().toDateString()).getTime()) / 86_400_000);
function countdownCard(exams) {
  const next = exams.filter((e) => e.examDate && !e.locked && daysUntil(e.examDate) >= 0).sort((a, b) => a.examDate.localeCompare(b.examDate))[0];
  if (!next) return null;
  const d = daysUntil(next.examDate), left = Math.max(0, 300 - next.answered);
  const perDay = d ? Math.ceil(left / d) : left;
  const digits = String(d).padStart(2, '0').split('');
  return h('a', { class: 'card countdown', href: `#/exam/${next.id}` },
    h('div', { class: 'flipdigits', 'aria-hidden': 'true' }, digits.map((n, i) => h('span', { style: `--i:${i}` }, n))),
    h('div', { style: 'min-width:0' }, h('small', { class: 'muted' }, d === 0 ? 'Exam day' : `day${d === 1 ? '' : 's'} until your exam`),
      h('b', {}, next.name),
      h('div', { class: 'muted', style: 'font-size:13px' }, d === 0 ? 'Good luck! A short warm-up round is plenty today.' : left ? `Aim for about ${perDay} question${perDay === 1 ? '' : 's'} a day to reach 300.` : 'You have answered 300+ questions. Mock exams now.')));
}
function dailyStrip(exams) {
  const list = exams.filter((e) => !e.locked).sort((a, b) => (b.answered > 0) - (a.answered > 0) || b.answered - a.answered).slice(0, 12);
  if (!list.length) return null;
  const done = list.filter((e) => e.daily).length;
  const start = (e) => async (ev) => {
    if (e.daily) return;
    busy(ev.currentTarget, true);
    try { const r = await api('/api/rounds', { exam: e.id, mode: 'daily' }); location.hash = `#/round/${r.id}`; }
    catch (x) { alert(x.message); busy(ev.currentTarget, false); }
  };
  return [h('div', { class: 'row between' }, h('h2', {}, h('span', { class: dailyStreak ? 'flame-on' : '' }, icon('flame', 20)), ' Daily challenge'),
      h('span', { class: 'muted', style: 'font-size:14px' }, `${done}/${list.length} done today`)),
    h('div', { class: 'daily-strip', role: 'list' }, list.map((e) => h('button', { class: `daily ${e.daily ? 'done' : ''}`, role: 'listitem', onclick: start(e), 'aria-label': e.daily ? `${e.name}: done, ${e.daily.score} of ${e.daily.total}` : `Start today's 5-question challenge for ${e.name}` },
      h('span', { class: 'daily-ico', style: `--c1:${vendorLook(e.vendor, e.name).colors[0]};--c2:${vendorLook(e.vendor, e.name).colors[1]}` }, e.daily ? icon('check', 20) : h('b', {}, vendorLook(e.vendor, e.name).mono)),
      h('b', {}, e.name.replace(/\s*\(.*\)$/, '').replace(/^(AWS Certified|Microsoft Azure|Microsoft|Certified|Google Cloud|HashiCorp Certified:?)\s+/, '')),
      h('small', {}, e.daily ? `${e.daily.score}/${e.daily.total}${e.daily.score === e.daily.total ? ' · perfect' : ''}` : '5 questions · +20 XP'))))];
}
async function viewLeaderboard(examId) {
  const exams = (await getExams()).filter((e) => !e.locked);
  const d = await api(`/api/leaderboard${examId ? `?exam=${encodeURIComponent(examId)}` : ''}`);
  const pick = h('select', { 'aria-label': 'Leaderboard for', onchange: (e) => { location.hash = e.target.value ? `#/leaderboard/${e.target.value}` : '#/leaderboard'; } },
    h('option', { value: '' }, 'All exams'), exams.map((e) => h('option', { value: e.id, selected: e.id === examId }, e.name)));
  const top = d.rows.slice(0, 3), rest = d.rows.slice(3);
  const podium = top.length ? h('div', { class: 'podium' }, [top[1], top[0], top[2]].map((r, i) => r ? h('div', { class: `step s${r.rank} ${r.me ? 'me' : ''}`, style: `--i:${i}` },
    avatarEl(r.avatar, r.name, r.rank === 1 ? 60 : 48), h('b', {}, r.name), h('small', {}, `${r.xp} XP`), h('div', { class: 'block' }, r.rank)) : h('div', { class: 'step empty' }))) : null;
  show(h('h1', {}, 'Leaderboard'),
    h('p', { class: 'muted', style: 'margin-top:-6px' }, `This week, since Monday ${new Date(d.since).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}. XP from answers, lessons and daily challenges.`),
    pick,
    podium || emptyState('think', 'Nobody on the board yet', 'No XP yet this week. Answer a few questions to be first!', h('a', { class: 'btn', href: '#/' }, 'Start practising')),
    rest.length ? h('ol', { class: 'card board', start: 4 }, rest.map((r) => h('li', { class: r.me ? 'me' : '' }, h('span', { class: 'rank' }, r.rank), avatarEl(r.avatar, r.name, 30), h('b', {}, r.name), h('span', { class: 'muted' }, `${r.xp} XP`)))) : null,
    h('div', { class: 'card me-rank' }, d.me.rank ? `You are #${d.me.rank} this week with ${d.me.xp} XP.` : 'You have no XP this week yet.',
      d.hidden ? h('div', { class: 'muted', style: 'font-size:13px' }, 'You are hidden from others (Settings).') : null));
}

// ---------- Access keys ----------
const DAY = 86_400_000;
const daysLeft = (t) => Math.max(0, Math.ceil((t - Date.now()) / DAY));
const fmtDate = (t) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
function daysLeftChip(t) {
  const d = daysLeft(t);
  return h('span', { class: `tag access-chip ${d <= 7 ? 'chip-warn' : ''}`, title: `Access until ${fmtDate(t)}` }, icon('clock', 14), d ? `${d} day${d > 1 ? 's' : ''} left` : 'ends today');
}
function lockedCard(e) {
  return h('article', { class: 'card exam-card locked' },
    cover(e.vendor, e.name),
    h('div', { class: 'lock-badge', 'aria-hidden': 'true' }, icon('lock', 18)),
    h('span', { class: 'tag' }, e.vendor), h('h3', { style: 'margin-top:8px' }, e.name),
    h('div', { class: 'muted', style: 'font-size:14px' }, e.accessEnds ? `Your access ended on ${fmtDate(e.accessEnds)}.` : `${e.level} · ${e.theory ? `${e.theory} theory chapters, ` : ''}practice rounds and mock exams`),
    h('div', { class: 'row', style: 'margin-top:auto;padding-top:6px' },
      h('a', { class: 'btn small', href: `#/redeem?exam=${e.id}` }, icon('key', 16), e.accessEnds ? 'Renew with a key' : 'Unlock with a key')));
}
// Premium access that ends within 7 days, nearest first.
function expiryBanner(exams) {
  const soon = exams.filter((e) => e.accessEnds && !e.locked && daysLeft(e.accessEnds) <= 7).sort((a, b) => a.accessEnds - b.accessEnds);
  if (!soon.length) return null;
  const first = soon[0], d = daysLeft(first.accessEnds);
  return h('div', { class: 'card expiry', role: 'status' }, h('span', { class: 'expiry-ico' }, icon('clock', 20)),
    h('div', { style: 'min-width:0;flex:1' }, h('b', {}, `${first.name}: ${d ? `${d} day${d > 1 ? 's' : ''} of access left` : 'access ends today'}`),
      h('div', { class: 'muted', style: 'font-size:14px' }, soon.length > 1 ? `and ${soon.length - 1} more exam${soon.length > 2 ? 's' : ''} ending soon. ` : '', `Ends ${fmtDate(first.accessEnds)}. Enter a new key to add more days.`)),
    h('a', { class: 'btn small', href: '#/redeem' }, 'Renew'));
}

// Keys are typed as EXAM-XXXX-XXXX-XXXX; the box adds the dashes and upper-cases as you type.
function formatKeyInput(v) {
  const s = v.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^EXAM/, '').slice(0, 12);
  return s ? `EXAM-${s.match(/.{1,4}/g).join('-')}` : '';
}
async function viewRedeem(examId) {
  const target = examId ? (await getExams()).find((e) => e.id === examId) : null;
  const lock = h('div', { class: 'padlock', 'aria-hidden': 'true' }, padlockSvg());
  const input = h('input', { id: 'key', class: 'key-input', placeholder: 'EXAM-XXXX-XXXX-XXXX', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', inputmode: 'text', maxlength: 19 });
  input.addEventListener('input', () => { const at = input.selectionStart === input.value.length; input.value = formatKeyInput(input.value); if (at) input.setSelectionRange(input.value.length, input.value.length); });
  const msg = h('div', { 'aria-live': 'polite' });
  const btn = h('button', { class: 'btn block', type: 'submit' }, icon('key', 18), 'Unlock');
  const card = h('section', { class: 'card redeem' }, lock,
    h('h1', { style: 'text-align:center' }, 'Unlock an exam'),
    h('p', { class: 'muted', style: 'text-align:center;margin-top:0' }, target ? `Enter your access key for ${target.name}.` : 'Enter the access key you received. It unlocks the exams it was made for.'),
    h('form', { onsubmit: async (ev) => {
      ev.preventDefault(); busy(btn, true); msg.replaceChildren(); card.classList.remove('shake');
      try {
        const r = await api('/api/redeem', { code: input.value });
        examsCache = null;
        lock.classList.add('open'); confetti();
        setTimeout(() => card.replaceChildren(h('div', { class: 'padlock open done', 'aria-hidden': 'true' }, padlockSvg()),
          h('h1', { style: 'text-align:center' }, 'Unlocked!'),
          h('p', { class: 'muted', style: 'text-align:center;margin-top:0' }, `${r.days} days of access added.`),
          h('div', { class: 'stagger' }, r.granted.map((g) => h('a', { class: 'tile unlocked', href: `#/exam/${g.exam}` }, h('span', { class: 'ico' }, icon('check', 20)),
            h('span', { style: 'min-width:0' }, h('b', {}, g.name), h('small', {}, `Until ${fmtDate(g.endsAt)}`)), icon('right', 18)))),
          h('a', { class: 'btn block soft', href: '#/', style: 'margin-top:14px' }, 'Go to my exams')), reduceMotion ? 0 : 900);
      } catch (x) { msg.replaceChildren(err(x.message)); card.classList.add('shake'); busy(btn, false); input.focus(); }
    } }, h('label', { for: 'key' }, 'Access key'), input, msg, h('div', { style: 'margin-top:14px' }, btn)),
    h('p', { class: 'muted', style: 'font-size:13px;text-align:center' }, 'Each key works once per account. Days are added to any access you already have.'));
  show(h('a', { href: '#/', class: 'row', style: 'gap:4px;text-decoration:none;font-weight:600' }, icon('left', 18), 'All exams'), card).then(() => input.focus());
}
function padlockSvg() {
  const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 64 72');
  svg.innerHTML = '<path class="shackle" d="M18 32V22a14 14 0 0128 0v10" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>'
    + '<rect class="body" x="8" y="30" width="48" height="38" rx="10" fill="currentColor"/><circle cx="32" cy="46" r="5" fill="var(--card)"/><rect x="30" y="48" width="4" height="10" rx="2" fill="var(--card)"/>';
  return svg;
}
function addExamForm() {
  const msg = h('div');
  const f = {
    name: h('input', { id: 'ce-name', placeholder: 'e.g. Google Cloud Associate Cloud Engineer', maxlength: 120 }),
    vendor: h('input', { id: 'ce-vendor', placeholder: 'e.g. Google Cloud', maxlength: 60 }),
    domains: h('textarea', { id: 'ce-domains', rows: 5, placeholder: 'Setting up a cloud environment: 20\nPlanning and configuring a solution: 17.5' }),
    passPct: h('input', { id: 'ce-pass', type: 'number', min: 1, max: 100, value: 70, inputmode: 'numeric' }),
    level: h('select', { id: 'ce-level' }, ['Foundational', 'Associate', 'Professional'].map((l) => h('option', { selected: l === 'Associate' }, l))),
  };
  const btn = h('button', { class: 'btn', type: 'submit' }, icon('plus', 18), 'Add exam');
  return h('details', { class: 'card' },
    h('summary', {}, 'Add another certificate'),
    h('p', { class: 'muted' }, 'Questions for added exams are written by AI from the domains you list. Use the official exam guide for domain names and weights.'),
    h('form', { onsubmit: async (e) => {
      e.preventDefault(); busy(btn, true); msg.replaceChildren();
      try { const { id } = await api('/api/exams', Object.fromEntries(Object.entries(f).map(([k, el]) => [k, el.value]))); examsCache = null; location.hash = `#/exam/${id}`; }
      catch (x) { msg.replaceChildren(err(x.message)); } finally { busy(btn, false); }
    } },
      h('label', { for: 'ce-name' }, 'Exam name'), f.name,
      h('label', { for: 'ce-vendor' }, 'Vendor'), f.vendor,
      h('label', { for: 'ce-domains' }, 'Domains and weights'), f.domains, h('div', { class: 'hint' }, 'One per line, like "Networking: 20".'),
      h('div', { class: 'row', style: 'align-items:flex-start' }, h('div', { style: 'flex:1;min-width:120px' }, h('label', { for: 'ce-pass' }, 'Pass mark %'), f.passPct),
        h('div', { style: 'flex:1;min-width:140px' }, h('label', { for: 'ce-level' }, 'Level'), f.level)),
      msg, h('div', { style: 'margin-top:16px' }, btn)));
}

// Exam chooser used by the Theory and Cards tabs.
async function viewPicker(kind) {
  const exams = await getExams();
  const list = kind === 'theory' ? exams.filter((e) => e.theory) : exams;
  show(h('h1', {}, kind === 'theory' ? 'Theory' : 'Flashcards'),
    kind === 'theory' ? h('form', { class: 'searchbar', onsubmit: (e) => { e.preventDefault(); location.hash = `#/search?q=${encodeURIComponent(e.target.q.value)}`; } },
      h('input', { name: 'q', type: 'search', placeholder: 'Search all notes, e.g. "VPC endpoint"', 'aria-label': 'Search all notes' }), h('button', { class: 'btn', type: 'submit' }, 'Search')) : null,
    h('p', { class: 'muted' }, kind === 'theory' ? 'Learn in small visual steps with a quick check after each one. The full notes stay one tap away.' : 'Cards come back on a spaced schedule. Missed questions become cards automatically.'),
    h('div', { class: 'card' }, h('div', { class: 'list stagger' }, list.map((e) => h('a', { href: kind === 'theory' ? `#/learn/${e.id}` : `#/${kind}/${e.id}` },
      h('span', { style: 'display:flex;gap:12px;align-items:center;min-width:0' }, h('span', { class: 'tile', style: 'min-height:0;padding:8px;box-shadow:none' }, icon(kind === 'theory' ? 'book' : 'cards')),
        h('span', { style: 'min-width:0' }, h('b', { style: 'display:block' }, e.name), h('small', { class: 'muted' }, kind === 'theory' ? `${e.theory} chapters` : `${e.dueCards} due`))),
      icon('right'))))));
}

// ---------- Exam ----------
async function viewExam(id) {
  const [d, mats] = await Promise.all([api(`/api/exams/${id}`), api(`/api/materials?exam=${encodeURIComponent(id)}`)]);
  const msg = h('div', { 'aria-live': 'polite' });
  const answered = d.domains.reduce((s, x) => s + x.total, 0);
  const acc = answered ? Math.round(100 * d.domains.reduce((s, x) => s + x.correct, 0) / answered) : null;
  const start = (mode) => async (e) => {
    const b = e.currentTarget;
    if (mode === 'mock' && !confirm(`Start a ${d.exam.mockQuestions}-question mock exam with a ${d.exam.mockMinutes}-minute timer? Results show only at the end.`)) return;
    busy(b, true);
    msg.replaceChildren(h('div', { class: 'note', role: 'status' }, 'Preparing your round…'));
    try {
      const r = await api('/api/rounds', { exam: id, mode });
      sessionStorage.setItem(`round-note-${r.id}`, r.note || '');
      location.hash = `#/round/${r.id}`;
    } catch (x) { msg.replaceChildren(err(x.message)); busy(b, false); }
  };
  const started = answered > 0;
  const look = vendorLook(d.exam.vendor, d.exam.name);
  const tile = (ic, title, sub, attrs, cls = '') => h(attrs.href ? 'a' : 'button', { class: `tile ${cls}`, ...attrs }, h('span', { class: 'ico' }, icon(ic)), h('b', {}, title), h('small', {}, sub));
  show(
    h('a', { href: '#/', class: 'row', style: 'gap:4px;text-decoration:none;font-weight:600' }, icon('left', 18), 'All exams'),
    h('section', { class: `card hero vendor-hero ${look.img ? 'has-photo' : ''}`, 'data-art': look.art, style: `--c1:${look.colors[0]};--c2:${look.colors[1]}${look.img ? `;--photo:url(${look.img})` : ''}` }, particles(look.art),
      h('div', { class: 'row between', style: 'flex-wrap:nowrap' },
        h('div', { style: 'min-width:0' }, h('span', { class: 'tag', style: 'background:rgba(255,255,255,.18);color:#fff' }, d.exam.vendor), h('h1', { style: 'margin-top:10px' }, d.exam.name),
          h('p', { style: 'margin:0' }, `${d.exam.level} · pass mark ${d.exam.passPct}% · ${answered} answered`)),
        ring(d.readiness.pct, { label: started ? `${d.readiness.pct}%` : '–', cls: started ? (d.readiness.pct >= d.exam.passPct ? 'ok' : 'bad') : '' })),
      h('p', { style: 'margin:8px 0 0;font-size:14px' }, started
        ? `Readiness ${d.readiness.pct}% (predicted score from your last 40 answers per domain, weighted by the syllabus; ${d.readiness.coverage}% of the syllabus has enough answers to judge).`
        : 'Readiness appears after your first round.'),
      d.streak ? h('p', { style: 'margin:4px 0 0;font-size:14px;font-weight:600' }, icon('flame', 16), ` ${d.streak}-day study streak`) : null),
    planCard(id, d, msg),
    targetGauge(id, started ? d.readiness.pct : 0, d.exam.passPct, started),
    h('div', { class: 'tiles stagger' },
      tile('play', 'New round', '10 questions across the syllabus', { onclick: start('same') }),
      tile('clock', 'Mock exam', `${d.exam.mockQuestions} questions · ${d.exam.mockMinutes} min, like the real exam`, { onclick: start('mock') }, 'accent'),
      tile('bolt', 'Harder round', started ? '60% on your weak domains' : 'Finish one round first', { onclick: start('harder'), disabled: !started }, 'accent'),
      tile('spark', 'Lightning round', '10 questions · 30 seconds each', { onclick: start('lightning') }),
      tile('target', 'True/False blitz', '60-second game · build a combo', { href: `#/blitz/${id}` }, 'accent'),
      tile('target', 'Retry my mistakes', started ? 'Only questions you got wrong' : 'Finish one round first', { onclick: start('missed'), disabled: !started }),
      tile('star', 'Saved questions', 'Practise the ones you starred', { onclick: start('saved') }),
      d.exam.theory ? tile('route', 'Learn step by step', 'Short visual lessons, each with a quick check', { href: `#/learn/${id}` }, 'accent') : null,
      d.exam.theory ? tile('book', 'Full notes', `${d.exam.theory} chapters, simple and full`, { href: `#/theory/${id}` }) : null,
      tile('target', 'Missed concepts', 'Flashcards for what you got wrong', { href: `#/cards/${id}?only=missed` }, 'accent'),
      tile('cards', 'All flashcards', 'Spaced repetition', { href: `#/cards/${id}` }),
      tile('upload', 'From my material', mats.materials.length ? `${mats.materials.length} sources loaded` : 'Upload course material below', { onclick: start('materials'), disabled: !mats.materials.length })),
    msg,
    scoreChart(d.rounds, d.exam.passPct),
    journey(d),
    radar(d.domains, d.exam.passPct),
    nextExams(id),
    h('h2', {}, 'Domain progress'),
    h('div', { class: 'card' }, d.domains.map((x) => h('div', { class: 'domain-row' },
      h('div', { style: 'min-width:0' }, h('b', { style: 'font-size:15px' }, x.domain), h('div', { class: 'muted', style: 'font-size:13px' }, `Weight ${x.weight}% · ${x.correct}/${x.total} correct`)),
      h('span', { class: `tag ${x.status === 'Strong' ? 'chip-ok' : x.status === 'Weak' ? 'chip-bad' : x.status === 'Borderline' ? 'chip-warn' : ''}` }, x.pct === null ? 'Not started' : `${x.pct}% · ${x.status}`),
      bar(x.pct)))),
    d.rounds.length ? h('h2', {}, 'Recent rounds') : null,
    d.rounds.length ? h('div', { class: 'card' }, h('div', { class: 'list' }, d.rounds.map((r) => h('a', { href: `#/round/${r.id}` },
      h('span', {}, h('b', { style: 'display:block' }, ({ harder: 'Harder', materials: 'From material', domain: 'One chapter', mock: 'Mock exam' })[r.mode] || 'Standard', ` · ${r.level}`),
        h('small', { class: 'muted' }, new Date(r.created_at).toLocaleString())),
      h('span', { class: `tag ${r.passed ? 'chip-ok' : r.passed === false ? 'chip-bad' : ''}` }, r.pct === null ? 'Continue' : `${r.pct}%`))))) : null,
    materialsPanel(id, mats.materials),
    d.exam.links.length ? h('details', { class: 'card' }, h('summary', {}, 'Official practice material'),
      h('p', { class: 'muted' }, 'Free questions from the exam vendor, closest to the real exam style.'),
      h('div', { class: 'list' }, d.exam.links.map(([t, u]) => h('a', { href: u, target: '_blank', rel: 'noopener' }, h('span', {}, t), icon('link', 18))))) : null);
}

// Study plan: exam date -> daily targets.
function planCard(examId, d, msg) {
  const date = h('input', { id: 'plan-date', type: 'date', value: d.plan?.examDate || '', min: new Date(Date.now() + 86_400_000).toISOString().slice(0, 10) });
  const save = async (val) => {
    try { await api('/api/plan', { exam: examId, examDate: val }); viewExam(examId); } catch (x) { msg.replaceChildren(err(x.message)); }
  };
  const p = d.plan;
  const read = d.chaptersRead.length, total = d.exam.theory;
  return h('div', { class: 'card' },
    h('div', { class: 'row between' }, h('h3', { style: 'margin:0' }, icon('cal', 18), ' Study plan'),
      p ? h('span', { class: `tag ${p.daysLeft <= 7 ? 'chip-warn' : ''}` }, `${p.daysLeft} day${p.daysLeft > 1 ? 's' : ''} to exam`) : null),
    p ? h('ul', { class: 'tight', style: 'margin:10px 0' },
      total ? h('li', {}, `Theory: ${read}/${total} chapters read`, p.chaptersPerDay ? ` · read ${p.chaptersPerDay} a day` : ' · done') : null,
      h('li', {}, `Practice: ${p.roundsPerDay} round${p.roundsPerDay > 1 ? 's' : ''} a day`),
      h('li', {}, `Flashcards: ${p.cardsToday} due today`),
      p.daysLeft <= 10 ? h('li', {}, 'Take a mock exam this week and drill the weak domains it shows.') : null)
      : h('p', { class: 'muted', style: 'margin:8px 0' }, 'Set your exam date and get daily targets for theory, practice and flashcards.'),
    h('div', { class: 'row' }, h('label', { for: 'plan-date', class: 'sr-only' }, 'Exam date'), date,
      h('button', { class: 'btn small', onclick: () => date.value && save(date.value) }, p ? 'Update' : 'Set date'),
      p ? h('button', { class: 'btn small ghost', onclick: () => save('') }, 'Clear') : null));
}

// Score over time: last graded rounds, oldest first, with the pass line.
function scoreChart(rounds, passPct) {
  const pts = rounds.filter((r) => r.pct !== null).reverse();
  if (pts.length < 2) return null;
  const W = 320, H = 110, x = (i) => 12 + (i * (W - 24)) / (pts.length - 1), y = (v) => H - 10 - (v * (H - 20)) / 100;
  const ns = 'http://www.w3.org/2000/svg', el = (t, a) => { const n = document.createElementNS(ns, t); for (const [k, v] of Object.entries(a)) n.setAttribute(k, v); return n; };
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': `Scores of your last ${pts.length} rounds; latest ${pts[pts.length - 1].pct}%` });
  svg.append(el('line', { x1: 0, x2: W, y1: y(passPct), y2: y(passPct), class: 'pass-line' }));
  svg.append(el('polyline', { points: pts.map((r, i) => `${x(i)},${y(r.pct)}`).join(' '), class: 'score-line' }));
  pts.forEach((r, i) => { const c = el('circle', { cx: x(i), cy: y(r.pct), r: r.mode === 'mock' ? 5 : 3.5, class: r.passed ? 'pt ok' : 'pt bad' }); c.append(el('title', {})); c.firstChild.textContent = `${r.pct}%${r.mode === 'mock' ? ' (mock)' : ''}`; svg.append(c); });
  return h('div', { class: 'card' }, h('div', { class: 'row between' }, h('h3', { style: 'margin:0' }, 'Score trend'), h('small', { class: 'muted' }, `dashed line = pass ${passPct}% · big dots = mock exams`)), svg);
}

function materialsPanel(examId, materials) {
  const msg = h('div');
  const file = h('input', { id: 'm-file', type: 'file', accept: '.pdf,.docx,.odt,.html,.htm,.xlsx,.csv,.txt,.md' });
  const title = h('input', { id: 'm-title', maxlength: 120, placeholder: 'e.g. Chapter 3 Kubernetes slides' });
  const text = h('textarea', { id: 'm-text', rows: 4, placeholder: 'Or paste course notes or lesson text here' });
  const btn = h('button', { class: 'btn', type: 'submit' }, icon('upload', 18), 'Upload');
  const del = (m) => async () => {
    if (!confirm(`Delete "${m.title}"? Questions already written from it stay.`)) return;
    try { await api(`/api/materials/${m.id}/delete`, {}); viewExam(examId); } catch (e) { msg.replaceChildren(err(e.message)); }
  };
  return h('details', { class: 'card' },
    h('summary', {}, `Course material (${materials.length})`),
    h('p', { class: 'muted' }, 'Upload a course PDF, slides, Word notes or pasted text. New AI questions for this exam are then based on it. Only questions are shared, never your files.'),
    materials.length ? h('div', { class: 'list' }, materials.map((m) => h('div', { class: 'li' },
      h('span', { style: 'min-width:0' }, h('b', { style: 'display:block' }, m.title), h('small', { class: 'muted' }, `${Math.round(m.chars / 1000)}k characters · ${m.mine ? 'you' : m.owner || 'official source'}`)),
      m.mine ? h('button', { class: 'btn ghost small', onclick: del(m) }, 'Delete') : null))) : null,
    h('form', { onsubmit: async (e) => {
      e.preventDefault(); msg.replaceChildren(); busy(btn, true);
      const fd = new FormData();
      fd.append('exam', examId); fd.append('title', title.value); fd.append('text', text.value);
      if (file.files[0]) fd.append('file', file.files[0]);
      try {
        const res = await fetch('/api/materials', { method: 'POST', body: fd });
        const data = await res.json().catch(() => ({ error: `Error ${res.status}` }));
        if (!res.ok) throw new Error(data.error);
        viewExam(examId);
      } catch (x) { msg.replaceChildren(err(x.message)); busy(btn, false); }
    } },
      h('label', { for: 'm-file' }, 'File'), file, h('div', { class: 'hint' }, 'PDF, Word, HTML, Excel/CSV, text. Up to 15 MB.'),
      h('label', { for: 'm-title' }, 'Title (optional)'), title,
      h('label', { for: 'm-text' }, 'Or paste text'), text,
      msg, h('div', { style: 'margin-top:16px' }, btn)));
}

// ---------- Round: one question per screen ----------
async function viewRound(id) {
  const r = await api(`/api/rounds/${id}`);
  svcOn = /^aws-/.test(r.exam || ''); // the chips are AWS services; other vendors would get false matches
  if (r.result) return viewResult(r, r.result);
  // Answers and flags survive a refresh (a mock exam runs for up to two hours).
  const saved = JSON.parse(store.get(`round-${id}`, '{}'));
  const answers = Object.fromEntries(r.questions.map((q) => [q.id, saved.a?.[q.id] || []]));
  const flags = new Set(saved.f || []);
  // Learn mode (default on, not in mock exams): each answer is checked and explained right away, then locked.
  const feedback = saved.r || {};
  const guessed = {};
  let learn = !r.endsAt && store.get('learnMode', '1') === '1';
  const persist = () => store.set(`round-${id}`, JSON.stringify({ a: answers, f: [...flags], r: feedback }));
  // Kept in this browser for the result page: confidence per answer (c), seconds per question (t), crossed-out options (x).
  const meta = Object.assign({ c: {}, t: {}, x: {} }, getMeta(id));
  const saveMeta = () => store.set(`rmeta-${id}`, JSON.stringify(meta));
  let shownQ = null, shownAt = 0;
  const flushTime = () => { if (shownQ) meta.t[shownQ] = (meta.t[shownQ] || 0) + Math.min(600_000, Date.now() - shownAt); shownQ = null; saveMeta(); };
  const note = sessionStorage.getItem(`round-note-${id}`);
  let cur = 0;
  const stage = h('div');
  const progress = h('div');
  const dots = h('div', { class: 'dots', role: 'tablist', 'aria-label': 'Questions' });
  const msg = h('div');
  const prev = h('button', { class: 'btn ghost', onclick: () => go(cur - 1, 'right'), 'aria-label': 'Previous question' }, icon('left', 18), h('span', {}, 'Back'));
  const next = h('button', { class: 'btn', onclick: () => (cur < r.questions.length - 1 ? go(cur + 1, 'left') : submit()) });
  const doneCount = () => Object.values(answers).filter((a) => a.length).length;

  function renderQ(dir) {
    const q = r.questions[cur];
    if (shownQ !== q.id) { flushTime(); shownQ = q.id; shownAt = Date.now(); }
    const multi = q.type === 'multi_select';
    const struck = new Set(meta.x[q.id] || []);
    const strike = (k, lab) => {
      struck.has(k) ? struck.delete(k) : struck.add(k); meta.x[q.id] = [...struck]; saveMeta();
      lab.classList.toggle('struck', struck.has(k)); lab.querySelector('.strike-btn')?.setAttribute('aria-pressed', String(struck.has(k)));
    };
    const flagBtn = h('button', { class: `btn small ${flags.has(q.id) ? 'accent' : 'ghost'}`, 'aria-pressed': String(flags.has(q.id)), onclick: () => { flags.has(q.id) ? flags.delete(q.id) : flags.add(q.id); persist(); renderQ(); } }, icon('flag', 16), flags.has(q.id) ? 'Flagged' : 'Flag for review');
    const fb = feedback[q.id];
    const checkBtn = h('button', { class: 'btn block', hidden: !(learn && multi && !fb && answers[q.id].length), onclick: () => reveal(q) }, icon('check', 18), 'Check answer');
    const guessBox = learn && !fb ? h('label', { class: 'guess' }, h('input', { type: 'checkbox', checked: !!guessed[q.id], onchange: (e) => { guessed[q.id] = e.target.checked; } }),
      h('span', {}, 'I\u2019m guessing (add it to my flashcards even if I\u2019m right)')) : null;
    const opts = Object.entries(q.options).map(([k, text]) => {
      const checked = answers[q.id].includes(k);
      const input = h('input', { type: multi ? 'checkbox' : 'radio', name: `q-${q.id}`, value: k, checked, disabled: !!fb });
      const mark = fb ? (fb.correctAnswer.includes(k) ? ' right' : checked ? ' wrong' : '') : '';
      const lab = h('label', { class: `opt${checked ? ' sel' : ''}${mark}${struck.has(k) && !fb ? ' struck' : ''}` }, input, h('span', { class: 'key' }, k),
        h('span', { class: 'opt-text' }, text, fb && fb.correctAnswer.includes(k) ? ' · correct' : fb && checked ? ' · your answer' : ''),
        fb ? null : h('button', { type: 'button', class: 'strike-btn', 'aria-label': `Cross out option ${k}`, 'aria-pressed': String(struck.has(k)), title: 'Cross out (or long-press / right-click the option)',
          onclick: (e) => { e.preventDefault(); e.stopPropagation(); strike(k, lab); } }, icon('x', 14)));
      if (!fb) strikeGesture(lab, () => strike(k, lab));
      input.addEventListener('change', () => {
        const was = answers[q.id].length;
        answers[q.id] = multi ? [...stage.querySelectorAll('input:checked')].map((x) => x.value) : [k];
        stage.querySelectorAll('.opt').forEach((o) => o.classList.toggle('sel', o.querySelector('input').checked));
        persist(); update();
        if (!was && answers[q.id].length) logHour();
        if (learn) { if (multi) checkBtn.hidden = !answers[q.id].length; else reveal(q); return; }
        if (!multi && cur < r.questions.length - 1) setTimeout(() => go(cur + 1, 'left'), reduceMotion ? 0 : 280);
      });
      return lab;
    });
    stage.replaceChildren(h('fieldset', { class: `card ${dir ? `slide-${dir}` : ''}`, style: 'border:1px solid var(--line)' },
      h('legend', { class: 'sr-only' }, `Question ${cur + 1}`),
      h('div', { class: 'qmeta' }, h('span', { class: 'tag' }, q.domain), multi ? h('span', { class: 'tag accent' }, 'Choose all that apply') : null),
      h('p', { class: 'q' }, q.question), serviceChips(`${q.question} ${Object.values(q.options).join(' ')}`), confidencePicker(q, meta, saveMeta, (lvl) => { if (learn && !fb) { guessed[q.id] = lvl === 'guess'; const g = stage.querySelector('.guess input'); if (g) g.checked = guessed[q.id]; } }),
      opts, guessBox, checkBtn,
      fb ? feedbackPanel(q, fb) : null,
      h('div', { class: 'row', style: 'margin-top:12px' }, flagBtn, saveBtn(r.id, q.id), reportBtn(r.exam, q.id), speakBtn(q))));
    update();
    lightningTimer(q);
  }
  // Lightning: 30 seconds per question. Time up checks whatever is chosen (nothing counts as wrong) and moves on.
  let tick = null;
  function lightningTimer(q) {
    clearInterval(tick);
    if (r.mode !== 'lightning' || feedback[q.id]) return;
    const total = 30, endAt = Date.now() + total * 1000;
    const val = h('i'), num = h('b', {}, total);
    const box = h('div', { class: 'qtimer', role: 'timer', 'aria-label': 'Seconds left' }, h('span', { class: 'qtimer-bar' }, val), num);
    stage.querySelector('.qmeta')?.append(box);
    requestAnimationFrame(() => { val.style.transition = `width ${total}s linear`; val.style.width = '0%'; });
    tick = setInterval(() => {
      if (!document.contains(box)) return clearInterval(tick);
      const left = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      num.textContent = left; box.classList.toggle('low', left <= 5);
      if (left === 0) { clearInterval(tick); reveal(q).then(() => setTimeout(() => cur < r.questions.length - 1 && r.questions[cur].id === q.id && go(cur + 1, 'left'), 1400)); }
    }, 250);
  }
  // Keyboard extras: Enter checks or goes next, R reads aloud, ? shows help (options and arrows: the round's own handler).
  roundKeys = (e) => {
    if (!document.contains(stage) || e.target.closest?.('input[type=text], textarea, select') || e.metaKey || e.ctrlKey || e.altKey) return;
    // Options (1-6, A-F) and arrows are handled by the round's own key handler below; these are the extras.
    const q = r.questions[cur], k = e.key.toLowerCase();
    if (k === 'enter') { const c = stage.querySelector('.btn.block:not([hidden])'); (c && !c.disabled ? c : next).click(); e.preventDefault(); }
    else if (k === 'r') speak(q);
    else if (k === '?' || (k === '/' && e.shiftKey)) shortcutHelp();
  };
  async function reveal(q) {
    stage.querySelectorAll('input').forEach((x) => { x.disabled = true; });
    try { feedback[q.id] = await api(`/api/rounds/${id}/check`, { questionId: q.id, answer: answers[q.id], guessed: !!guessed[q.id] }); persist(); }
    catch (x) { msg.replaceChildren(err(x.message)); stage.querySelectorAll('input').forEach((i) => { i.disabled = false; }); return; }
    if (r.questions[cur].id === q.id) {
      renderQ();
      const fb = feedback[q.id], card = stage.querySelector('fieldset');
      if (fb.correct) { const opt = stage.querySelector('.opt.right'); opt?.classList.add('bounce'); sparkle(opt); floatXp(opt, 10); feel(true); }
      else { card?.classList.add('shake'); floatXp(stage.querySelector('.opt.wrong'), 2); feel(false); }
      stage.querySelector('.feedback')?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
    }
  }
  function feedbackPanel(q, fb) {
    const [ask, box] = tutorBox(r.id, q.id);
    return h('div', { class: `feedback ${fb.correct ? 'ok' : 'bad'} pop`, role: 'status' },
      owl(fb.correct ? 'cheer' : 'sad', 54),
      h('h3', {}, icon(fb.correct ? 'check' : 'x', 20), fb.correct ? ' Correct' : ` Not quite: the answer is ${fb.correctAnswer.join(', ')}`),
      fb.before?.seen ? h('p', { class: 'attempts' }, icon('clock', 14), ` Seen ${fb.before.seen} time${fb.before.seen > 1 ? 's' : ''} before`,
        fb.before.wrong ? `, missed ${fb.before.wrong}` : ', always right', fb.correct && fb.before.wrong ? '. Now you have it!' : '.') : null,
      fb.carded ? h('p', { class: 'attempts' }, icon('cards', 14), ' Added to your flashcards because you guessed.') : null,
      fb.rationale ? h('p', { class: 'why' }, fb.rationale) : null,
      fb.rationale ? serviceChips(fb.rationale) : null,
      fb.whyYoursFails.length ? h('ul', { class: 'tight' }, fb.whyYoursFails.map((w) => h('li', {}, w))) : null,
      fb.evidence ? h('blockquote', {}, `From the source: “${fb.evidence}”`) : null,
      fb.theory ? h('div', { class: 'mini-theory' }, h('div', { class: 'row between' }, h('b', {}, icon('book', 16), ` Theory: ${fb.theory.title}`),
        h('a', { href: `#/theory/${fb.theory.exam}/${fb.theory.chapter}` }, 'Read chapter')), renderMd(fb.theory.md)) : null,
      h('div', { class: 'row', style: 'margin-top:8px' }, ask), box);
  }
  const learnToggle = r.endsAt ? null : h('label', { class: 'learn-toggle' },
    h('input', { type: 'checkbox', checked: learn, onchange: (e) => { learn = e.target.checked; store.set('learnMode', learn ? '1' : '0'); renderQ(); } }),
    h('span', {}, 'Learn mode: show the answer and theory right away'));
  function update() {
    const done = doneCount();
    progress.replaceChildren(h('div', { class: 'row between', style: 'font-size:14px;font-weight:600;margin-bottom:6px' },
      h('span', {}, `Question ${cur + 1} of ${r.questions.length}`), h('span', { class: 'muted' }, `${done} answered`)), bar(Math.round(100 * done / r.questions.length)));
    dots.replaceChildren(...r.questions.map((q, i) => h('button', { class: `${answers[q.id].length ? 'done' : ''}${flags.has(q.id) ? ' flagged' : ''}`, title: flags.has(q.id) ? 'Flagged' : null, 'aria-current': i === cur ? 'true' : null, 'aria-label': `Question ${i + 1}`, onclick: () => go(i, i > cur ? 'left' : 'right') }, i + 1)));
    prev.disabled = cur === 0;
    next.replaceChildren(...(cur < r.questions.length - 1 ? [h('span', {}, 'Next'), icon('right', 18)] : [icon('check', 18), h('span', {}, 'Submit')]));
  }
  function go(i, dir) { if (i < 0 || i >= r.questions.length) return; cur = i; renderQ(dir); window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }); }
  // Exam simulator (mock exams): Submit first opens a review screen, like the real exam's end-of-exam review.
  let reviewing = false;
  function reviewScreen() {
    reviewing = true; clearInterval(tick);
    const blank = r.questions.length - doneCount(), firstFlag = r.questions.findIndex((q) => flags.has(q.id)), firstBlank = r.questions.findIndex((q) => !answers[q.id].length);
    const back = (i) => () => { reviewing = false; go(i, 'left'); };
    stage.replaceChildren(h('div', { class: 'card review pop' },
      h('h2', { style: 'margin-top:0' }, 'Review before you finish'),
      h('p', { class: 'muted' }, `${doneCount()} answered · ${blank} unanswered · ${flags.size} marked for review. Tap a number to go back to it.`),
      h('div', { class: 'review-grid' }, r.questions.map((q, i) => h('button', { class: `rv ${answers[q.id].length ? 'done' : ''} ${flags.has(q.id) ? 'flagged' : ''}`, style: `--i:${i}`,
        'aria-label': `Question ${i + 1}${answers[q.id].length ? ', answered' : ', unanswered'}${flags.has(q.id) ? ', marked for review' : ''}`, onclick: back(i) }, i + 1))),
      h('div', { class: 'rv-legend', 'aria-hidden': 'true' }, h('span', { class: 'rv done' }, ''), 'Answered', h('span', { class: 'rv' }, ''), 'Unanswered', h('span', { class: 'rv flagged' }, ''), 'Marked'),
      h('div', { class: 'row', style: 'margin-top:14px' },
        firstFlag >= 0 ? h('button', { class: 'btn soft', onclick: back(firstFlag) }, icon('flag', 16), 'Review marked') : null,
        firstBlank >= 0 ? h('button', { class: 'btn soft', onclick: back(firstBlank) }, 'Go to unanswered') : null,
        h('button', { class: 'btn', onclick: () => submit(false, true) }, icon('check', 18), 'End exam and see my score'))));
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  }
  async function submit(timeUp, confirmed) {
    if (r.endsAt && !timeUp && !confirmed && !reviewing) return reviewScreen();
    if (reviewing) confirmed = true; // on the review screen, Submit ends the exam
    const blank = r.questions.length - doneCount();
    if (!timeUp && !confirmed && (blank || flags.size) && !confirm(`${blank ? `${blank} unanswered` : ''}${blank && flags.size ? ', ' : ''}${flags.size ? `${flags.size} flagged` : ''}. Submit anyway?`)) return;
    busy(next, true); clearInterval(timer); flushTime();
    try { const { result } = await api(`/api/rounds/${id}/submit`, { answers }); examsCache = null; store.set(`round-${id}`, ''); document.body.classList.remove('exam-mode'); if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {}); viewResult(r, result, true); }
    catch (e) { msg.replaceChildren(err(e.message)); busy(next, false); }
  }
  // Mock exam timer: submits automatically at zero. Mock exams run in exam mode (no app navigation, optional full screen).
  const clock = h('span', { class: 'tag', role: 'timer', 'aria-live': 'off' });
  if (r.endsAt) {
    document.body.classList.add('exam-mode');
    addEventListener('hashchange', () => { document.body.classList.remove('exam-mode'); if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {}); }, { once: true });
  }
  const fullBtn = r.endsAt && document.documentElement.requestFullscreen ? h('button', { class: 'btn small ghost', 'aria-label': 'Full screen', onclick: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}) }, icon('layers', 16), 'Full screen') : null;
  let timer = null;
  if (r.endsAt) {
    const tick = () => {
      if (!document.body.contains(clock)) return clearInterval(timer);
      const left = Math.max(0, r.endsAt - Date.now()), m = Math.floor(left / 60000), sec = Math.floor((left % 60000) / 1000);
      clock.replaceChildren(icon('clock', 14), ` ${m}:${String(sec).padStart(2, '0')}`);
      clock.classList.toggle('chip-bad', left < 5 * 60000);
      if (!left) { clearInterval(timer); submit(true); }
    };
    tick(); timer = setInterval(tick, 1000);
  }
  // Swipe and keyboard: left/right to move, A-F or 1-6 to pick.
  let sx = null;
  stage.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
  stage.addEventListener('touchend', (e) => { if (sx === null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 70) go(cur + (dx < 0 ? 1 : -1), dx < 0 ? 'left' : 'right'); });
  const onKey = (e) => {
    if (!document.body.contains(stage)) return removeEventListener('keydown', onKey);
    if (e.target.matches('input[type=text],textarea')) return;
    if (e.key === 'ArrowRight') go(cur + 1, 'left'); else if (e.key === 'ArrowLeft') go(cur - 1, 'right');
    else { const k = e.key.toUpperCase(); const idx = '123456'.indexOf(k); const letter = idx >= 0 ? 'ABCDEF'[idx] : k; stage.querySelector(`input[value="${letter}"]`)?.click(); }
  };
  addEventListener('keydown', onKey);
  show(
    h('div', { class: 'quiz-top' }, h('div', { class: 'row between', style: 'margin-bottom:8px' },
      h('a', { href: `#/exam/${r.exam}`, class: 'row', style: 'gap:4px;text-decoration:none;font-weight:600' }, icon('left', 18), r.endsAt ? 'Exit exam' : r.examName), r.endsAt ? h('div', { class: 'row', style: 'gap:6px' }, h('span', { class: 'tag accent' }, 'Exam simulator'), clock, fullBtn) : r.mode === 'daily' ? h('span', { class: 'tag accent' }, icon('flame', 14), 'Daily challenge') : r.mode === 'lightning' ? h('span', { class: 'tag accent' }, icon('spark', 14), 'Lightning') : r.mode === 'missed' ? h('span', { class: 'tag' }, 'Retry mistakes') : r.mode === 'saved' ? h('span', { class: 'tag' }, 'Saved') : h('span', { class: 'tag' }, r.level)), progress),
    note ? h('div', { class: 'note' }, note) : null,
    learnToggle, stage, dots, msg, h('div', { style: 'height:90px' }),
    h('div', { class: 'quiz-nav' }, h('div', { class: 'inner' }, prev, next)));
  renderQ();
}

// Save (bookmark) a question from one of my rounds. Saved state is cached per session.
const savedIds = new Set(JSON.parse(sessionStorage.getItem('saved-ids') || '[]'));
function saveBtn(roundId, qid) {
  const b = h('button', { class: 'btn small ghost', onclick: async () => {
    const on = !savedIds.has(qid);
    busy(b, true);
    try {
      await api('/api/bookmarks', on ? { roundId, questionId: qid } : { action: 'remove', questionId: qid });
      on ? savedIds.add(qid) : savedIds.delete(qid); sessionStorage.setItem('saved-ids', JSON.stringify([...savedIds])); paint();
    } catch (x) { alert(x.message); } finally { busy(b, false); }
  } });
  const paint = () => { b.replaceChildren(icon('star', 16), savedIds.has(qid) ? 'Saved' : 'Save'); b.setAttribute('aria-pressed', String(savedIds.has(qid))); };
  paint();
  return b;
}

// Report a wrong or unclear question. Two reports hide it until an admin reviews it.
function reportBtn(examId, qid) {
  return h('button', { class: 'btn small ghost', onclick: () => {
    const reason = h('select', { id: 'rp-reason' }, [['wrong-answer', 'The marked answer is wrong'], ['unclear', 'Unclear or two answers fit'], ['outdated', 'Outdated (service or feature changed)'], ['typo', 'Typo or formatting'], ['other', 'Other']].map(([v, t]) => h('option', { value: v }, t)));
    const note = h('textarea', { id: 'rp-note', rows: 3, maxlength: 500, placeholder: 'What is wrong? A link to the docs helps.' });
    const msg = h('div');
    const dlg = h('dialog', { class: 'card dialog', 'aria-labelledby': 'rp-title' },
      h('h3', { id: 'rp-title' }, 'Report this question'),
      h('label', { for: 'rp-reason' }, 'Problem'), reason, h('label', { for: 'rp-note' }, 'Details (optional)'), note, msg,
      h('div', { class: 'row', style: 'margin-top:14px;justify-content:flex-end' },
        h('button', { class: 'btn ghost', onclick: () => dlg.close() }, 'Cancel'),
        h('button', { class: 'btn', onclick: async (e) => {
          busy(e.currentTarget, true);
          try { await api('/api/reports', { exam: examId, questionId: qid, reason: reason.value, note: note.value }); msg.replaceChildren(h('div', { class: 'note' }, 'Thanks, reported.')); setTimeout(() => dlg.close(), 900); }
          catch (x) { msg.replaceChildren(err(x.message)); busy(e.currentTarget, false); }
        } }, 'Send report')));
    dlg.addEventListener('close', () => dlg.remove());
    document.body.append(dlg); dlg.showModal();
  } }, icon('alert', 16), 'Report');
}

// Tutor chat about one question of a graded round. Replies are shown as plain text.
function tutorBox(roundId, qid) {
  const log = h('div', { class: 'chat-log', 'aria-live': 'polite' });
  const messages = [];
  const input = h('textarea', { rows: 2, maxlength: 1500, 'aria-label': 'Ask the tutor', placeholder: 'e.g. Why is B not enough here?' });
  const send = h('button', { class: 'btn small', type: 'submit' }, 'Ask');
  const add = (role, text) => {
    if (role !== 'assistant' || reduceMotion) return log.append(h('div', { class: `bubble ${role}` }, role === 'assistant' ? renderMd(text) : text));
    // The tutor's answer types out word by word, then becomes formatted text.
    const b = h('div', { class: 'bubble assistant typing' }); log.append(b);
    const words = text.split(/(\s+)/); let i = 0;
    const step = () => { b.textContent = words.slice(0, i += 3).join(''); if (i < words.length) setTimeout(step, 28); else { b.classList.remove('typing'); b.replaceChildren(renderMd(text)); } };
    step();
  };
  const ask = async (text) => {
    if (!text.trim()) return;
    messages.push({ role: 'user', content: text }); add('user', text); input.value = ''; busy(send, true);
    const wait = h('div', { class: 'bubble assistant muted' }, 'Thinking…'); log.append(wait);
    try { const { reply } = await api('/api/tutor', { roundId, questionId: qid, messages }); messages.push({ role: 'assistant', content: reply }); wait.remove(); add('assistant', reply); }
    catch (x) { wait.remove(); messages.pop(); log.append(err(x.message)); } finally { busy(send, false); }
  };
  const box = h('div', { class: 'tutor', hidden: true }, log,
    h('form', { class: 'row', style: 'align-items:flex-end;flex-wrap:nowrap', onsubmit: (e) => { e.preventDefault(); ask(input.value); } }, input, send));
  const open = h('button', { class: 'btn small soft', onclick: () => { box.hidden = false; open.hidden = true; ask('Explain why the correct answer is right and why mine is wrong, simply.'); } }, icon('chat', 16), 'Ask tutor');
  return [open, box];
}

function viewResult(r, res, fresh = false) {
  const qById = Object.fromEntries(r.questions.map((q) => [q.id, q]));
  recordRound(r, res, fresh);
  if (res.passed) setTimeout(confetti, 400);
  if (fresh) sfx(res.passed ? 'win' : 'soft');
  if (res.xp) { examsCache = null; getExams(true).then(() => xpInfo && setTimeout(() => checkLevelUp(xpInfo), 900)).catch(() => {}); }
  show(
    h('a', { href: `#/exam/${r.exam}`, class: 'row', style: 'gap:4px;text-decoration:none;font-weight:600' }, icon('left', 18), r.examName),
    h('section', { class: `card hero ${res.passed ? 'has-photo' : ''}`, style: res.passed ? '--photo:url(/img/summit.jpg)' : '' }, h('div', { class: 'score-hero' },
      ring(res.pct, { label: `${res.pct}%` }),
      h('div', { style: 'min-width:0;flex:1' }, h('p', { style: 'margin:0' }, 'Scorecard'), h('h1', {}, res.passed ? 'Passed' : 'Not yet'),
        h('p', { style: 'margin:0' }, countUp(res.score), ` of ${res.total} correct · pass mark ${res.passPct}% · ${res.level || r.level}`)), owl(res.passed ? 'cheer' : 'think', 86))),
    res.xp ? h('div', { class: 'card xp-earned pop' }, h('span', { class: 'xp-big' }, '+', countUp(res.xp), ' XP'),
      h('span', { class: 'muted' }, res.dailyXp ? `includes ${res.dailyXp} XP daily-challenge bonus${res.dailyStreak > 1 ? ` (${res.dailyStreak}-day streak)` : ''}` : 'for this round'),
      h('a', { class: 'btn small soft', href: '#/leaderboard' }, icon('trophy', 16), 'Leaderboard')) : null,
    h('button', { class: 'btn soft block', style: 'margin-bottom:14px', onclick: (e) => shareResult(r, res, e.currentTarget) }, icon('link', 18), 'Share my score'),
    r.mode === 'challenge' && sessionStorage.getItem(`challenge-${r.id}`) ? h('a', { class: 'btn block', style: 'margin-bottom:14px', href: `#/challenge/${sessionStorage.getItem(`challenge-${r.id}`)}` }, icon('trophy', 18), 'See how you compare')
      : h('button', { class: 'btn block', style: 'margin-bottom:14px', onclick: (e) => challengeFriend(r, e.currentTarget) }, icon('target', 18), 'Challenge a friend with these questions'),
    h('button', { class: 'btn soft block', style: 'margin-bottom:14px', onclick: () => scoreImage(r, res) }, icon('upload', 18), 'Save score card image'),
    res.pace ? paceGauge(res.pace) : null,
    res.passed ? nextExams(r.exam) : null,
    h('div', { class: 'tiles stagger' },
      h('a', { class: 'tile', href: `#/exam/${r.exam}` }, h('span', { class: 'ico' }, icon('play')), h('b', {}, 'Next round'), h('small', {}, 'New or harder batch')),
      h('a', { class: 'tile accent', href: `#/cards/${r.exam}?only=missed` }, h('span', { class: 'ico' }, icon('target')), h('b', {}, 'Drill misses'), h('small', {}, 'Flashcards for what you missed')),
      h('a', { class: 'tile', href: '#/mistakes' }, h('span', { class: 'ico' }, icon('pen')), h('b', {}, 'Mistake journal'), h('small', {}, 'Every miss, grouped by domain'))),
    resultCharts(r, res),
    h('h2', {}, 'Domain breakdown'),
    h('div', { class: 'card' }, res.breakdown.map((b) => h('div', { class: 'domain-row' },
      h('b', { style: 'font-size:15px' }, b.domain), h('span', { class: `tag ${b.status === 'Strong' ? 'chip-ok' : b.status === 'Weak' ? 'chip-bad' : 'chip-warn'}` }, `${b.correct}/${b.total} · ${b.status}`), bar(b.pct)))),
    res.weakSpots.length ? h('h2', {}, 'Weak spots') : null,
    res.weakSpots.length ? h('div', { class: 'card' }, h('ul', { class: 'tight' }, res.weakSpots.map((w) => h('li', {}, w)))) : null,
    res.missed.length ? h('h2', {}, `Review ${res.missed.length} missed question${res.missed.length > 1 ? 's' : ''}`) : h('p', { class: 'card pass pop' }, 'Perfect round. Nothing missed.'),
    res.missed.map((m, i) => h('details', { class: 'card', open: i === 0 },
      h('summary', {}, h('span', { style: 'min-width:0' }, h('span', { class: 'tag chip-bad' }, m.domain), h('div', { style: 'margin-top:6px;font-weight:600' }, m.question.length > 110 ? `${m.question.slice(0, 110)}…` : m.question))),
      h('p', { class: 'q' }, m.question),
      Object.entries(m.options).map(([k, t]) => h('div', { class: `opt ${m.correctAnswer.includes(k) ? 'right' : m.yourAnswer.includes(k) ? 'wrong' : ''}` },
        h('span', { class: 'key' }, k), h('span', {}, t, m.correctAnswer.includes(k) ? ' · correct' : m.yourAnswer.includes(k) ? ' · your answer' : ''))),
      h('p', { class: 'why' }, h('b', {}, 'Why it is correct: '), m.rationale), serviceChips(`${m.question} ${m.rationale}`),
      m.evidence ? h('blockquote', {}, `From the source${m.basedOn ? ` (${m.basedOn.replace(/^Course slides: /, '')})` : ''}: “${m.evidence}”`) : null,
      h('div', {}, h('b', {}, 'Why your answer fails'), h('ul', { class: 'tight' }, m.whyYoursFails.map((w) => h('li', {}, w)))),
      qById[m.id]?.source === 'ai' && !m.evidence ? h('p', { class: 'muted', style: 'font-size:13px' }, 'AI-written question: check the rationale against official docs if it looks wrong.') : null,
      (() => { const [open, box] = tutorBox(r.id, m.id); return [h('div', { class: 'row', style: 'margin-top:10px' }, open, saveBtn(r.id, m.id), reportBtn(r.exam, m.id)), box]; })())));
}

// ---------- Theory ----------
function inline(text) {
  const out = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const t = m[0];
    out.push(t.startsWith('**') ? h('strong', {}, inline(t.slice(2, -2))) : t.startsWith('`') ? h('code', {}, t.slice(1, -1)) : h('em', {}, inline(t.slice(1, -1))));
    last = m.index + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
function renderMd(md) {
  const lines = md.replace(/\r/g, '').split('\n');
  const root = h('div', { class: 'md' });
  let i = 0;
  const cells = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    let m;
    if (/^\s*```/.test(l)) {
      const lang = l.trim().slice(3).trim().toLowerCase();
      const ind = l.search(/\S/), buf = []; i++;
      while (i < lines.length && !/^\s*```/.test(lines[i])) buf.push(lines[i++].slice(Math.min(ind, lines[i - 1].search(/\S|$/))));
      i++; root.append(lang === 'mermaid' ? h('figure', { class: 'diagram loading', 'data-src': buf.join('\n'), role: 'img', 'aria-label': 'Diagram' }) : h('pre', {}, h('code', {}, buf.join('\n')))); continue;
    }
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(l)) { root.append(h('hr', {})); i++; continue; }
    if ((m = l.match(/^(#{1,4})\s+(.*)$/))) { root.append(h(`h${Math.min(4, m[1].length + 1)}`, {}, inline(m[2]))); i++; continue; }
    if (/^\s*\|/.test(l) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
      const head = cells(l); i += 2; const rows = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(cells(lines[i++]));
      root.append(h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, head.map((c) => h('th', {}, inline(c))))),
        h('tbody', {}, rows.map((r) => h('tr', {}, r.map((c) => h('td', {}, inline(c)))))))));
      continue;
    }
    if (/^\s*([-*]|\d+\.)\s+/.test(l)) {
      // Nested lists by indentation (2+ spaces per level).
      const n0 = l.match(/^\s*(\d+)\./);
      // Markdown sources often number every step "1."; continue the count across code blocks between steps.
      const prev = root.lastElementChild?.tagName === 'PRE' ? root.lastElementChild.previousElementSibling : null;
      const start = !n0 ? null : n0[1] !== '1' ? +n0[1] : prev?.tagName === 'OL' ? (+prev.getAttribute('start') || 1) + prev.children.length : 1;
      const top = h(n0 ? 'ol' : 'ul', start > 1 ? { start } : {});
      const stack = [{ ind: l.search(/\S/), el: top }];
      while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) {
        const cur = lines[i], ind = cur.search(/\S/), ordered = /^\s*\d+\./.test(cur);
        const item = h('li', {}, inline(cur.replace(/^\s*([-*]|\d+\.)\s+/, '')));
        while (stack.length > 1 && ind < stack[stack.length - 1].ind) stack.pop();
        if (ind > stack[stack.length - 1].ind + 1) {
          const sub = h(ordered ? 'ol' : 'ul', {});
          (stack[stack.length - 1].el.lastElementChild || stack[stack.length - 1].el).append(sub);
          stack.push({ ind, el: sub });
        }
        stack[stack.length - 1].el.append(item); i++;
      }
      root.append(top); continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^(#|\s*```|\s*\||\s*([-*]|\d+\.)\s)/.test(lines[i])) para.push(lines[i++].trim());
    if (!para.length) para.push(lines[i++].trim());
    root.append(h('p', {}, inline(para.join(' '))));
  }
  return root;
}


// Diagrams: Mermaid is loaded only when a page has diagrams. Its strict security level sanitizes the SVG.
let mermaidReady = null;
function loadMermaid() {
  mermaidReady ??= new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/mermaid@10.9.1/dist/mermaid.min.js';
    s.onload = () => ok(window.mermaid); s.onerror = no; document.head.append(s);
  });
  return mermaidReady;
}
async function renderDiagrams(root) {
  const figs = [...root.querySelectorAll('figure.diagram[data-src]')];
  if (!figs.length) return;
  try {
    const mermaid = await loadMermaid();
    // Load the label font before Mermaid measures text, or boxes come out too small and clip.
    await Promise.all(['400', '600'].map((w) => document.fonts?.load(`${w} 16px "Plus Jakarta Sans"`).catch(() => {})));
    const dark = matchMedia('(prefers-color-scheme: dark)').matches && !document.documentElement.dataset.theme || ['dark', 'midnight'].includes(document.documentElement.dataset.theme);
    const css = getComputedStyle(document.documentElement);
    mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'base', fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
      themeVariables: { primaryColor: css.getPropertyValue('--brand-2').trim(), primaryTextColor: css.getPropertyValue('--text').trim(), primaryBorderColor: css.getPropertyValue('--brand').trim(),
        lineColor: css.getPropertyValue('--muted').trim(), secondaryColor: css.getPropertyValue('--accent-2').trim(), tertiaryColor: css.getPropertyValue('--bg-2').trim(), darkMode: dark,
        background: css.getPropertyValue('--card').trim(), mainBkg: css.getPropertyValue('--brand-2').trim(), nodeTextColor: css.getPropertyValue('--text').trim() } });
    for (const [i, f] of figs.entries()) {
      try {
        const { svg } = await mermaid.render(`dg-${Date.now()}-${i}`, f.dataset.src);
        f.classList.remove('loading'); f.innerHTML = svg; // sanitized by Mermaid (securityLevel strict)
        f.removeAttribute('data-src');
        // Re-fit the frame to the drawn content: Mermaid can measure labels too small (font timing) and clip edges.
        const el = f.querySelector('svg');
        try {
          const b = el.getBBox();
          if (b.width && b.height) { el.setAttribute('viewBox', `${b.x - 10} ${b.y - 10} ${b.width + 20} ${b.height + 20}`); el.style.maxWidth = `${Math.ceil(b.width + 20)}px`; }
        } catch { /* not laid out yet; keep Mermaid's own frame */ }
        const vb = el?.viewBox?.baseVal;
        f.append(h('figcaption', {}, 'Tap to enlarge'));
        f.addEventListener('click', () => {
          const close = () => { ov.remove(); document.body.style.overflow = ''; removeEventListener('keydown', esc); };
          const esc = (e) => { if (e.key === 'Escape') close(); };
          const big = f.querySelector('svg').cloneNode(true);
          const ov = h('div', { class: 'diagram-full', role: 'dialog', 'aria-label': 'Diagram', onclick: (e) => { if (e.target === ov) close(); } },
            h('button', { class: 'btn icon soft close', 'aria-label': 'Close diagram', onclick: close }, icon('x', 18)), big);
          big.style.width = `${Math.max(innerWidth - 32, (vb?.width || 600) * 1.3)}px`;
          document.body.append(ov); document.body.style.overflow = 'hidden'; addEventListener('keydown', esc);
        });
      } catch { f.remove(); } // a diagram that fails to parse is dropped; the notes around it still teach the topic
    }
  } catch { figs.forEach((f) => f.remove()); }
}

async function viewTheory(examId, chId) {
  const [list, exam] = await Promise.all([api(`/api/theory?exam=${encodeURIComponent(examId)}`), api(`/api/exams/${examId}`)]);
  const back = h('a', { class: 'row no-print', href: chId ? `#/theory/${examId}` : `#/exam/${examId}`, style: 'gap:4px;text-decoration:none;font-weight:600' }, icon('left', 18), chId ? 'Chapters' : exam.exam.name);
  if (!chId) {
    return show(back,
      h('section', { class: 'card hero' }, h('h1', {}, 'Theory'), h('p', {}, `${exam.exam.name}. Start with the simple version of each chapter, switch to the full notes for detail, then quiz yourself.`),
        h('div', { class: 'row', style: 'margin-top:10px' }, h('a', { class: 'btn', href: `#/learn/${examId}` }, icon('route', 16), 'Learn step by step'),
          h('a', { class: 'btn ghost', href: `#/theory/${examId}/${list.chapters[0]?.id}` }, icon('book', 16), 'Read chapters'),
          h('a', { class: 'btn ghost', href: `#/theory/${examId}/all` }, 'All chapters (print / PDF)'),
          h('button', { class: 'btn ghost', onclick: async (e) => {
            const b = e.currentTarget; busy(b, true);
            await Promise.all(list.chapters.map((c) => fetch(`/api/theory?exam=${encodeURIComponent(examId)}&ch=${c.id}`).catch(() => {})));
            busy(b, false); b.textContent = 'Saved for offline';
          } }, 'Save for offline'))),
      h('div', { class: 'grid stagger' }, list.chapters.map((c, i) => h('a', { class: 'card exam-card chapter-card', href: `#/theory/${examId}/${c.id}`, style: 'text-decoration:none;color:inherit' },
        chapterCover(`${examId}/${c.id}`, i + 1, vendorLook(exam.exam.vendor, exam.exam.name).colors),
        h('span', { class: 'tag' }, `Chapter ${i + 1}`), h('h3', { style: 'margin-top:6px' }, c.title.replace(/^(Chapter|Domain) \d+:\s*/, '')),
        h('small', { class: 'muted' }, c.simple ? 'Simple + full notes' : 'Full notes'), readChip(examId, c.id)))));
  }
  const chapters = chId === 'all' ? list.chapters : list.chapters.filter((c) => c.id === chId);
  const docs = await Promise.all(chapters.map((c) => api(`/api/theory?exam=${encodeURIComponent(examId)}&ch=${c.id}`)));
  const msg = h('div');
  let mode = chId === 'all' ? 'full' : store.get('theoryMode', 'simple');
  const body = h('div');
  const hlBox = chId !== 'all' ? highlightsBox(examId, chId) : null;
  const readTime = h('span', { class: 'tag read-time' });
  const renderBody = () => {
    const look = vendorLook(exam.exam.vendor, exam.exam.name);
    body.replaceChildren(...docs.map((d) => {
      const md = mode === 'simple' && d.simple ? d.simple : d.md;
      const n = list.chapters.findIndex((c) => c.id === d.id) + 1;
      return h('article', { class: 'card theory' }, chId !== 'all' ? chapterCover(`${examId}/${d.id}`, n, look.colors) : null, renderMd(md));
    }));
    const words = docs.reduce((a, d) => a + (mode === 'simple' && d.simple ? d.simple : d.md).split(/\s+/).length, 0);
    readTime.replaceChildren(icon('clock', 14), ` ${Math.max(1, Math.round(words / 200))} min read`);
    renderDiagrams(body);
    if (chId !== 'all') glossary(body, examId);
    if (chId !== 'all') { applyHighlights(body, examId, `${chId}-${mode}`); highlighter(body, examId, `${chId}-${mode}`, () => { hlBox.replaceChildren(highlightsBox(examId, `${chId}-${mode}`)); }); hlBox.replaceChildren(highlightsBox(examId, `${chId}-${mode}`)); }
  };
  const seg = h('div', { class: 'seg no-print', role: 'group', 'aria-label': 'Notes version' });
  const paintSeg = () => seg.replaceChildren(...[['simple', 'Simple'], ['full', 'Full notes']].map(([m, t]) => h('button', { 'aria-pressed': String(mode === m), disabled: m === 'simple' && !docs[0]?.simple, onclick: () => { mode = m; store.set('theoryMode', m); paintSeg(); renderBody(); window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }); } }, t)));
  if (!docs[0]?.simple) mode = 'full';
  paintSeg();
  const idx = list.chapters.findIndex((c) => c.id === chId);
  const quiz = chId !== 'all' ? h('button', { class: 'btn fab no-print', onclick: async (e) => {
    const b = e.currentTarget; busy(b, true); msg.replaceChildren(h('div', { class: 'note' }, 'Preparing a 10-question round on this chapter…'));
    try { const r = await api('/api/rounds', { exam: examId, mode: 'domain', domain: docs[0].domain }); location.hash = `#/round/${r.id}`; }
    catch (x) { msg.replaceChildren(err(x.message)); busy(b, false); }
  } }, icon('target', 18), 'Quiz me') : null;
  show(
    h('div', { class: 'theory-head no-print' }, back, chId !== 'all' ? seg : h('button', { class: 'btn', onclick: () => print() }, 'Print / save as PDF')),
    chId !== 'all' ? h('div', { class: 'row no-print', style: 'margin:-4px 0 8px;gap:8px' }, readTime,
      h('button', { class: 'btn small soft', onclick: () => cheatSheet(docs[0].title || chapters[0]?.title || 'Chapter', docs[0].simple || docs[0].md) }, icon('print', 16), 'Cheat sheet'),
      h('span', { class: 'muted', style: 'font-size:13px' }, 'Select text to highlight it. Dotted words open a flashcard.')) : null,
    msg, body, hlBox,
    chId !== 'all' ? notesBox(examId, chId) : null,
    chId !== 'all' ? h('div', { class: 'row between no-print', style: 'margin:18px 0 70px' },
      idx > 0 ? h('a', { class: 'btn ghost', href: `#/theory/${examId}/${list.chapters[idx - 1].id}` }, icon('left', 18), 'Previous') : h('span'),
      idx < list.chapters.length - 1 ? h('a', { class: 'btn', href: `#/theory/${examId}/${list.chapters[idx + 1].id}` }, 'Next chapter', icon('right', 18)) : null) : null,
    quiz);
  renderBody();
  // Reading progress bar.
  const rb = document.getElementById('reading-bar'); rb.hidden = false;
  let marked = chId === 'all', attached = false, saveT = Date.now() + 1500; // no saving until the resume below has run
  const posKey = `pos-${examId}-${chId}`;
  if (chId !== 'all') resumeReading(posKey, body);
  const onScroll = () => {
    // With view transitions the page joins the document a frame later: only stop once it has been shown and left.
    if (!body.isConnected) { if (attached) { removeEventListener('scroll', onScroll); rb.hidden = true; } return; }
    attached = true;
    const max = document.documentElement.scrollHeight - innerHeight, pct = max > 0 ? (100 * scrollY) / max : 0; rb.style.transform = `scaleX(${pct / 100})`;
    // Remember where the reader is (continue where you left off).
    if (chId !== 'all' && Date.now() - saveT > 400 && !document.body.classList.contains('print-cheat')) { saveT = Date.now(); store.set(posKey, JSON.stringify({ pct: Math.round(pct), mode })); }
    // Reaching the end of a chapter counts as read (study plan and streak).
    if (!marked && pct > 85) { marked = true; api('/api/theory/read', { exam: examId, chapter: chId }).catch(() => { marked = false; }); }
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
}

// My notes for a chapter: saved to the account a moment after typing stops.
function notesBox(examId, chId) {
  const status = h('small', { class: 'muted', 'aria-live': 'polite' });
  const ta = h('textarea', { id: 'ch-notes', rows: 5, maxlength: 20000, placeholder: 'Your own notes for this chapter: mnemonics, gotchas, links…' });
  let t = null;
  const save = async () => { try { await api('/api/notes', { exam: examId, chapter: chId, text: ta.value }); status.textContent = 'Saved'; } catch (x) { status.textContent = x.message; } };
  ta.addEventListener('input', () => { status.textContent = 'Saving…'; clearTimeout(t); t = setTimeout(save, 800); });
  api(`/api/notes?exam=${encodeURIComponent(examId)}&ch=${encodeURIComponent(chId)}`).then((n) => { if (!ta.value) ta.value = n.text; }).catch(() => {});
  return h('div', { class: 'card no-print' }, h('div', { class: 'row between' }, h('label', { for: 'ch-notes', style: 'margin:0' }, h('b', {}, 'My notes')), status), ta);
}

// ---------- Learn path: small visual lessons, each followed by a quick check ----------
async function viewLearnPath(examId) {
  const d = await api(`/api/learn?exam=${encodeURIComponent(examId)}`);
  const all = d.chapters.flatMap((c) => c.lessons.map((l) => ({ ...l, ch: c.id })));
  const done = all.filter((l) => l.status === 'done').length;
  const next = all.find((l) => l.status !== 'done');
  const href = (ch, l) => `#/learn/${examId}/${ch}/${l}`;
  show(
    h('a', { href: `#/exam/${examId}`, class: 'row', style: 'gap:4px;text-decoration:none;font-weight:600' }, icon('left', 18), d.exam.name),
    h('section', { class: 'card hero', 'data-art': 'wheel' },
      h('div', { class: 'row between', style: 'flex-wrap:nowrap' },
        h('div', { style: 'min-width:0' }, h('span', { class: 'tag', style: 'background:rgba(255,255,255,.18);color:#fff' }, 'Learn step by step'),
          h('h1', { style: 'margin-top:10px' }, 'Your learning path'),
          h('p', { style: 'margin:0' }, 'Short visual lessons. After each one, 3 questions check what stuck; a miss takes you back to the part you need.')),
        ring(all.length ? Math.round((100 * done) / all.length) : 0, { label: `${done}/${all.length}` })),
      h('div', { class: 'row', style: 'margin-top:12px' },
        next ? h('a', { class: 'btn', href: href(next.ch, next.id) }, icon('play', 16), done ? `Continue: ${next.title}` : 'Start the first lesson') : h('span', { class: 'tag chip-ok' }, 'Every lesson done'),
        h('a', { class: 'btn ghost', href: `#/theory/${examId}` }, icon('book', 16), 'Full notes'))),
    d.chapters.map((c, ci) => {
      const cd = c.lessons.filter((l) => l.status === 'done').length;
      return h('section', { class: 'path-chapter' },
        h('div', { class: 'card path-head' }, h('span', { class: 'tag' }, `Chapter ${ci + 1}`),
          h('h3', { style: 'margin:6px 0' }, c.title.replace(/^(Chapter|Domain) \d+:\s*/, '')),
          h('div', { class: 'row between', style: 'font-size:13px' }, h('span', { class: 'muted' }, `${cd} of ${c.lessons.length} lessons`), h('span', { class: 'muted' }, `${Math.round((100 * cd) / (c.lessons.length || 1))}%`)),
          bar(Math.round((100 * cd) / (c.lessons.length || 1)))),
        h('ol', { class: 'path' }, c.lessons.map((l, li) => {
          const isNext = next && next.ch === c.id && next.id === l.id;
          const state = l.status === 'done' ? 'done' : l.status === 'review' ? 'review' : isNext ? 'next' : 'todo';
          return h('li', { class: `node ${state}`, style: `--i:${li}` },
            h('a', { href: href(c.id, l.id), 'aria-label': `${l.title}: ${state === 'done' ? 'done' : state === 'review' ? 'needs review' : isNext ? 'up next' : 'not started'}` },
              h('span', { class: 'bubble-icon' }, icon(state === 'done' ? 'check' : topicIcon(l.title), 26)),
              h('span', { class: 'node-label' }, l.title, l.total ? h('small', {}, `${l.score}/${l.total} right`) : isNext ? h('small', {}, 'Up next') : null)));
        })));
    }));
  document.querySelector('.node.next')?.scrollIntoView({ block: 'center', behavior: 'auto' });
}

// Split lesson Markdown into blocks, then pack them into short slides: a diagram or a table gets a slide of its own,
// text is packed up to about 450 characters.
function lessonSlides(md) {
  const lines = md.replace(/\r/g, '').split('\n');
  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    const start = i;
    let kind = 'text';
    if (/^\s*```/.test(l)) { kind = /mermaid/i.test(l) ? 'visual' : 'text'; i++; while (i < lines.length && !/^\s*```/.test(lines[i])) i++; i++; }
    else if (/^\s*\|/.test(l)) { kind = 'visual'; while (i < lines.length && /^\s*\|/.test(lines[i])) i++; }
    else if (/^#{3,6}\s/.test(l)) { kind = 'heading'; i++; }
    else if (/^\s*([-*]|\d+\.)\s/.test(l)) { while (i < lines.length && (/^\s*([-*]|\d+\.)\s/.test(lines[i]) || /^\s{2,}\S/.test(lines[i]))) i++; }
    else { while (i < lines.length && lines[i].trim() && !/^(#|\s*```|\s*\||\s*([-*]|\d+\.)\s)/.test(lines[i])) i++; }
    blocks.push({ kind, md: lines.slice(start, i).join('\n') });
  }
  const slides = [];
  let cur = [], size = 0;
  const flush = () => { if (cur.length) slides.push(cur.join('\n\n')); cur = []; size = 0; };
  for (const [n, b] of blocks.entries()) {
    if (b.kind === 'heading') { flush(); cur.push(b.md); continue; }
    if (b.kind === 'visual') {
      // Keep a short lead-in sentence with its diagram or table.
      if (size > 260) flush();
      cur.push(b.md); flush(); continue;
    }
    if (size && size + b.md.length > 450 && blocks[n - 1]?.kind !== 'heading') flush();
    cur.push(b.md); size += b.md.length;
  }
  flush();
  return slides;
}

// Render a slide: top-level list items become numbered idea cards; everything else uses the notes renderer.
function slideBody(md) {
  const el = renderMd(md);
  el.classList.add('lesson-md');
  el.querySelectorAll(':scope > ul, :scope > ol').forEach((list) => {
    list.classList.add('ideas');
    [...list.children].forEach((li, k) => { li.prepend(h('span', { class: 'idea-n', 'aria-hidden': 'true' }, list.tagName === 'OL' ? k + 1 : icon('spark', 14))); });
  });
  return el;
}

const keyWords = (t) => new Set((String(t).toLowerCase().match(/[a-z0-9][a-z0-9.-]{3,}/g) || []));

async function viewLesson(examId, chId, lessonId) {
  const d = await api(`/api/learn?exam=${encodeURIComponent(examId)}&ch=${encodeURIComponent(chId)}&lesson=${encodeURIComponent(lessonId)}`);
  const slides = lessonSlides(d.lesson.md);
  const ic = topicIcon(d.lesson.title);
  const pathHref = `#/learn/${examId}`;
  let cur = 0, phase = 'read', returnTo = null;
  const stage = h('div', { class: 'lesson-stage', 'aria-live': 'polite' });
  const segs = h('div', { class: 'segs', 'aria-hidden': 'true' });
  const counter = h('span', { class: 'muted', style: 'font-size:13px;font-variant-numeric:tabular-nums' });
  const back = h('button', { class: 'btn ghost', onclick: () => go(cur - 1, 'right') }, icon('left', 18), h('span', {}, 'Back'));
  const fwd = h('button', { class: 'btn' });
  const nav = h('div', { class: 'quiz-nav' }, h('div', { class: 'inner' }, back, fwd));

  function paintTop() {
    segs.replaceChildren(...slides.map((_, k) => h('i', { class: k < cur ? 'on' : k === cur && phase === 'read' ? 'cur' : phase !== 'read' ? 'on' : '' })), h('i', { class: `quiz-seg ${phase !== 'read' ? 'cur' : ''}` }));
    counter.textContent = phase === 'read' ? `Slide ${cur + 1} of ${slides.length}` : 'Quick check';
  }
  function go(k, dir) {
    if (phase !== 'read' || k < 0) return;
    if (k >= slides.length) return startQuiz();
    cur = k; renderSlide(dir);
    history.replaceState(null, '', `#/learn/${examId}/${chId}/${lessonId}?s=${cur + 1}`);
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  }
  function renderSlide(dir) {
    paintTop();
    const first = cur === 0;
    const card = h('article', { class: `card slide ${dir ? `slide-${dir}` : ''}` },
      first ? h('header', { class: 'lesson-hero' },
        h('span', { class: 'blob', 'aria-hidden': 'true' }, icon(ic, 44)),
        h('div', {}, h('small', {}, `Lesson ${d.index + 1} of ${d.count} · ${d.chapter.title.replace(/^(Chapter|Domain) \d+:\s*/, '')}`),
          h('h1', {}, d.lesson.title),
          h('small', {}, `${slides.length} short slide${slides.length > 1 ? 's' : ''}, then 3 quick questions`))) : null,
      slideBody(slides[cur]));
    stage.replaceChildren(...[returnTo ? h('div', { class: 'note', role: 'status' }, 'Review this part, then go back to the question.') : null, card].filter(Boolean));
    renderDiagrams(card);
    back.disabled = cur === 0; fwd.hidden = false;
    fwd.onclick = returnTo ? () => returnTo() : () => go(cur + 1, 'left');
    fwd.replaceChildren(...(returnTo ? [icon('target', 18), h('span', {}, 'Back to the question')]
      : cur < slides.length - 1 ? [h('span', {}, 'Next'), icon('right', 18)] : [icon('target', 18), h('span', {}, 'Quick check')]));
  }

  // ---- Quick check: instant feedback; a wrong answer offers the slide that explains it, then a retry.
  let quiz = null, qi = 0;
  const first = {}; // first attempt per question, for the score and the round record
  let score = 0;
  async function startQuiz() {
    phase = 'quiz'; paintTop(); busy(fwd, true);
    stage.replaceChildren(h('div', { class: 'card' }, h('p', { class: 'muted' }, 'Picking questions for this lesson…')));
    try { quiz = quiz || await api('/api/learn/quiz', { exam: examId, ch: chId, lesson: lessonId }); }
    catch (x) { stage.replaceChildren(err(x.message)); busy(fwd, false); return; }
    busy(fwd, false);
    if (!quiz.id) return finish();
    back.disabled = true; renderQuestion();
  }
  function bestSlide(q, fb) {
    const kw = keyWords(`${q.question} ${fb.correctAnswer.map((k) => q.options[k]).join(' ')} ${fb.concept || ''}`);
    let best = 0, top = -1;
    slides.forEach((sl, k) => { const n = [...keyWords(sl)].filter((w) => kw.has(w)).length; if (n > top) { top = n; best = k; } });
    return best;
  }
  function renderQuestion(retry) {
    const q = quiz.questions[qi];
    const multi = q.type === 'multi_select';
    let chosen = [];
    const check = h('button', { class: 'btn block', hidden: true, onclick: () => submitAnswer() }, icon('check', 18), 'Check answer');
    const opts = Object.entries(q.options).map(([k, t]) => {
      const input = h('input', { type: multi ? 'checkbox' : 'radio', name: `lq-${q.id}`, value: k });
      input.addEventListener('change', () => {
        chosen = multi ? [...stage.querySelectorAll('input:checked')].map((x) => x.value) : [k];
        stage.querySelectorAll('.opt').forEach((o) => o.classList.toggle('sel', o.querySelector('input').checked));
        if (multi) check.hidden = !chosen.length; else submitAnswer();
      });
      return h('label', { class: 'opt' }, input, h('span', { class: 'key' }, k), h('span', {}, t));
    });
    const box = h('fieldset', { class: 'card slide-left', style: 'border:1px solid var(--line)' },
      h('legend', { class: 'sr-only' }, `Question ${qi + 1}`),
      h('div', { class: 'qmeta' }, h('span', { class: 'tag' }, `Question ${qi + 1} of ${quiz.questions.length}`), retry ? h('span', { class: 'tag accent' }, 'Second try') : null, multi ? h('span', { class: 'tag accent' }, 'Choose all that apply') : null),
      h('p', { class: 'q' }, q.question), opts, check);
    stage.replaceChildren(box);
    fwd.hidden = true;
    async function submitAnswer() {
      stage.querySelectorAll('input').forEach((x) => { x.disabled = true; });
      check.hidden = true;
      let fb;
      try { fb = await api(`/api/rounds/${quiz.id}/check`, { questionId: q.id, answer: chosen }); }
      catch (x) { box.append(err(x.message)); stage.querySelectorAll('input').forEach((i) => { i.disabled = false; }); return; }
      if (!(q.id in first)) { first[q.id] = chosen; if (fb.correct) score++; }
      stage.querySelectorAll('.opt').forEach((o) => {
        const k = o.querySelector('input').value;
        o.classList.toggle('right', fb.correctAnswer.includes(k)); o.classList.toggle('wrong', !fb.correctAnswer.includes(k) && chosen.includes(k));
      });
      const actions = h('div', { class: 'row', style: 'margin-top:10px' });
      if (!fb.correct) {
        const k = bestSlide(q, fb);
        actions.append(h('button', { class: 'btn', onclick: () => {
          phase = 'read'; cur = k;
          returnTo = () => { returnTo = null; phase = 'quiz'; paintTop(); back.disabled = true; renderQuestion(true); window.scrollTo(0, 0); };
          renderSlide('right'); window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
        } }, icon('book', 18), 'Review the lesson'));
      }
      actions.append(h('button', { class: `btn ${fb.correct ? '' : 'ghost'}`, onclick: () => { qi++; qi < quiz.questions.length ? renderQuestion() : finish(); } },
        qi < quiz.questions.length - 1 ? 'Next question' : 'See my result', icon('right', 18)));
      box.append(h('div', { class: `feedback ${fb.correct ? 'ok' : 'bad'} pop`, role: 'status' },
        h('h3', {}, icon(fb.correct ? 'check' : 'x', 20), fb.correct ? ' Correct' : ` Not quite: the answer is ${fb.correctAnswer.join(', ')}`),
        fb.rationale ? h('p', { class: 'why' }, fb.rationale) : null,
        fb.whyYoursFails.length ? h('ul', { class: 'tight' }, fb.whyYoursFails.map((w) => h('li', {}, w))) : null), actions);
      box.querySelector('.feedback').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
    }
  }
  async function finish() {
    phase = 'done'; paintTop(); nav.hidden = true;
    const total = quiz?.questions?.length || 0;
    if (quiz?.id) api(`/api/rounds/${quiz.id}/submit`, { answers: first }).then(() => { examsCache = null; }).catch(() => {});
    let status = 'done';
    try { status = (await api('/api/learn/progress', { exam: examId, ch: chId, lesson: lessonId, score, total })).status; } catch {}
    if (status === 'done') confetti();
    const stars = total ? h('div', { class: 'stars', role: 'img', 'aria-label': `${score} of ${total} right first time` },
      Array.from({ length: total }, (_, k) => h('span', { class: k < score ? 'on' : '' }, icon('star', 34)))) : null;
    const nx = d.next ? `#/learn/${examId}/${d.next.ch}/${d.next.lesson}` : pathHref;
    stage.replaceChildren(h('section', { class: 'card hero pop', style: 'text-align:center' },
      stars,
      h('h1', {}, status === 'done' ? (score === total ? 'Nailed it' : 'Lesson done') : 'Worth another look'),
      h('p', {}, total ? `${score} of ${total} right first time. ${status === 'done' ? 'Missed questions are now flashcards.' : 'Read it once more, then try the check again.'}` : 'No questions for this lesson yet. Marked as read.'),
      h('div', { class: 'row', style: 'justify-content:center;margin-top:12px' },
        status === 'done' && d.next ? h('a', { class: 'btn', href: nx }, 'Next lesson', icon('right', 18))
          : h('button', { class: 'btn', onclick: () => viewLesson(examId, chId, lessonId) }, icon('book', 18), 'Read it again'),
        h('a', { class: 'btn ghost', href: pathHref }, icon('route', 18), 'Learning path'))));
  }

  // Swipe and arrow keys move between slides (buttons do the same).
  let sx = null;
  stage.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
  stage.addEventListener('touchend', (e) => { if (sx === null || phase !== 'read') return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 70 && !returnTo) go(cur + (dx < 0 ? 1 : -1), dx < 0 ? 'left' : 'right'); });
  const onKey = (e) => {
    if (!document.body.contains(stage)) return removeEventListener('keydown', onKey);
    if (phase !== 'read' || returnTo || e.target.matches('input,textarea')) return;
    if (e.key === 'ArrowRight') go(cur + 1, 'left'); else if (e.key === 'ArrowLeft') go(cur - 1, 'right');
  };
  addEventListener('keydown', onKey);
  const sParam = +new URLSearchParams(location.hash.split('?')[1] || '').get('s');
  if (sParam > 0 && sParam <= slides.length) cur = sParam - 1;
  show(h('div', { class: 'quiz-top lesson-top' },
      h('div', { class: 'row between', style: 'margin-bottom:8px;flex-wrap:nowrap' },
        h('a', { href: pathHref, class: 'btn icon soft', 'aria-label': 'Close lesson' }, icon('x', 18)), counter), segs),
    stage, h('div', { style: 'height:90px' }), nav);
  renderSlide();
}

// ---------- Saved questions ----------
async function viewSaved() {
  const [{ bookmarks }, exams] = await Promise.all([api('/api/bookmarks'), getExams()]);
  const names = Object.fromEntries(exams.map((e) => [e.id, e.name]));
  const item = (b) => {
    const d = b.data;
    const note = h('textarea', { rows: 2, maxlength: 2000, 'aria-label': 'Note', placeholder: 'Add a note' });
    note.value = b.note || '';
    let t = null;
    note.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => api('/api/bookmarks', { action: 'note', questionId: b.id, note: note.value }).catch(() => {}), 800); });
    const el = h('details', { class: 'card' },
      h('summary', {}, h('span', { style: 'min-width:0' }, h('span', { class: 'tag' }, d.domain), h('div', { style: 'margin-top:6px;font-weight:600' }, d.question.length > 110 ? `${d.question.slice(0, 110)}…` : d.question))),
      h('p', { class: 'q' }, d.question),
      Object.entries(d.options).map(([k, t2]) => h('div', { class: `opt ${d.correctAnswer.includes(k) ? 'right' : ''}` }, h('span', { class: 'key' }, k), h('span', {}, t2, d.correctAnswer.includes(k) ? ' · correct' : ''))),
      d.rationale ? h('p', { class: 'why' }, h('b', {}, 'Why: '), d.rationale) : null,
      d.evidence ? h('blockquote', {}, `From the source: “${d.evidence}”`) : null,
      note,
      h('button', { class: 'btn small ghost', style: 'margin-top:8px', onclick: async () => { await api('/api/bookmarks', { action: 'remove', questionId: b.id }).catch(() => {}); savedIds.delete(b.id); el.remove(); } }, 'Remove'));
    return el;
  };
  const groups = {};
  for (const b of bookmarks) (groups[b.exam] ??= []).push(b);
  show(h('div', { class: 'row between' }, h('h1', {}, 'Saved questions'),
      bookmarks.length ? h('button', { class: 'btn small soft no-print', onclick: () => { document.querySelectorAll('#app details').forEach((d) => { d.open = true; }); setTimeout(() => print(), 100); } }, icon('upload', 16), 'Print or save as PDF') : null),
    h('p', { class: 'muted' }, 'Questions you saved from rounds, with the answer and your notes. Use Save on any question.'),
    bookmarks.length ? Object.entries(groups).map(([ex, list]) => [h('h2', {}, names[ex] || ex), list.map(item)])
      : emptyState('idle', 'Nothing saved yet', 'Tap Save on a question during a round or on the results page, and it will wait here with its answer.', h('a', { class: 'btn', href: '#/' }, 'Go practise')));
}

// ---------- Admin ----------
// Tabs: monitoring (dashboard, live feed, users, reports, broadcast, health, audit) and the older keys, access, sales and question review.
const ADMIN_TABS = [['dashboard', 'Dashboard', 'target'], ['live', 'Live', 'bolt'], ['users', 'Users', 'users'], ['reports', 'Reports', 'flag'], ['broadcast', 'Broadcast', 'bell'],
  ['health', 'Health', 'cpu'], ['audit', 'Audit', 'list'], ['keys', 'Keys', 'key'], ['access', 'Access', 'lock'], ['sales', 'Sales', 'chart'], ['questions', 'Questions', 'shield']];
const lkr = (n) => `Rs ${Number(n || 0).toLocaleString()}`;
const ADMIN_TAB_FNS = { dashboard: () => adminDashboardTab(), live: () => adminLiveTab(), users: () => adminUsersTab(), reports: () => adminReportsTab(), broadcast: () => adminBroadcastTab(),
  health: () => adminHealthTab(), audit: () => adminAuditTab(), keys: () => adminKeysTab(), access: () => adminAccessTab(), sales: () => adminSalesTab(), questions: () => adminQuestionsTab() };
async function viewAdmin(tab = 'dashboard') {
  if (!ADMIN_TABS.some(([t]) => t === tab)) tab = 'dashboard';
  const nav = h('nav', { class: 'seg adm-nav', 'aria-label': 'Admin sections' }, ADMIN_TABS.map(([t, label, ic]) =>
    h('a', { href: `#/admin/${t}`, 'aria-current': t === tab ? 'page' : null }, icon(ic, 16), label)));
  const body = await ADMIN_TAB_FNS[tab]();
  await show(h('h1', {}, 'Admin'), nav, ...[].concat(body));
  nav.querySelector('[aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
}

// ----- Admin helpers -----
const admAgo = (sec) => {
  if (!sec) return 'never';
  const d = Math.max(0, Math.floor(Date.now() / 1000 - sec));
  return d < 60 ? 'just now' : d < 3600 ? `${Math.floor(d / 60)} min ago` : d < 86400 ? `${Math.floor(d / 3600)} h ago` : d < 7 * 86400 ? `${Math.floor(d / 86400)} d ago` : fmtDate(sec * 1000);
};
const admTime = (sec) => new Date(sec * 1000).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const admNum = (n) => Number(n || 0).toLocaleString();

// Number that counts up once (instantly with reduced motion). The final value is always the text content.
function admCountUp(value, fmt = admNum) {
  const el = h('b', {}, fmt(value));
  if (!reduceMotion && value > 0) {
    const t0 = performance.now(), ms = 700;
    const tick = (t) => { const p = Math.min(1, Math.max(0, (t - t0) / ms)); el.textContent = fmt(Math.round(value * (1 - (1 - p) ** 3))); if (p < 1 && el.isConnected !== false) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    setTimeout(() => { el.textContent = fmt(value); }, ms + 150); // rAF pauses in background tabs
  }
  return el;
}
const admTile = (value, label, { fmt, sub, tone } = {}) => h('div', { class: `adm-tile ${tone || ''}` }, admCountUp(value, fmt), h('span', {}, label), sub ? h('small', {}, sub) : null);

// Confirmation dialog for any admin action. fields: [{ id, label, type, value, min, max, options: [[value, text]], hint }].
// Resolves to an object of field values, or null when cancelled. Cancel has the initial focus so Enter never confirms by accident.
function adminConfirm({ title, text, confirm = 'Confirm', danger = false, fields = [] }) {
  return new Promise((resolve) => {
    const err1 = h('div'), inputs = {};
    const controls = fields.map((f) => {
      const c = f.options ? h('select', { id: `ac-${f.id}` }, f.options.map(([v, t]) => h('option', { value: v }, t)))
        : h('input', { id: `ac-${f.id}`, type: f.type || 'text', min: f.min, max: f.max, minlength: f.minlength, maxlength: f.maxlength, autocomplete: 'off', required: true, value: f.value ?? '' });
      if (f.value != null && f.options) c.value = f.value;
      inputs[f.id] = c;
      return [h('label', { for: `ac-${f.id}` }, f.label), c, f.hint ? h('div', { class: 'hint' }, f.hint) : null];
    });
    const cancel = h('button', { class: 'btn ghost', type: 'button', autofocus: !fields.length, onclick: () => dlg.close('cancel') }, 'Cancel');
    const dlg = h('dialog', { class: `card dialog adm-confirm ${danger ? 'is-danger' : ''}`, 'aria-labelledby': 'ac-title', 'aria-describedby': 'ac-text' },
      h('form', { onsubmit: (e) => { e.preventDefault(); dlg.close('ok'); } },
        h('h3', { id: 'ac-title', style: 'margin-top:0' }, title), h('p', { id: 'ac-text', class: 'muted' }, text), controls, err1,
        h('div', { class: 'row', style: 'margin-top:16px;justify-content:flex-end' }, cancel, h('button', { class: `btn ${danger ? 'adm-danger' : ''}`, type: 'submit' }, confirm))));
    dlg.addEventListener('close', () => { resolve(dlg.returnValue === 'ok' ? Object.fromEntries(Object.entries(inputs).map(([k, c]) => [k, c.value])) : null); dlg.remove(); });
    document.body.append(dlg); dlg.showModal();
    if (fields.length) inputs[fields[0].id].focus();
  });
}

// Chart of one daily series: bars or a line, 30 points, tooltip on hover, arrow keys when focused, and a table fallback.
function admTrend(days, key, label, type = 'bar') {
  const W = 400, H = 170, L = 34, B = 24, T = 12, n = days.length, vals = days.map((d) => d[key]);
  const max = Math.max(1, ...vals), step = niceStep(max / 4), top = Math.ceil(max / step) * step, y = (v) => T + (H - T - B) * (1 - v / top);
  const slot = (W - L) / n, x = (i) => L + slot * i + slot / 2;
  const ns = 'http://www.w3.org/2000/svg', el = (t, a) => { const e = document.createElementNS(ns, t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); return e; };
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'bars adm-svg', role: 'img', 'aria-label': `${label}, last 30 days. Total ${admNum(vals.reduce((a, b) => a + b, 0))}, highest day ${admNum(Math.max(...vals))}.` });
  for (let v = 0; v <= top; v += step) {
    svg.append(el('line', { x1: L, x2: W, y1: y(v), y2: y(v), class: 'grid' }));
    const t = el('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end', class: 'axis' }); t.textContent = v >= 1000 ? `${v / 1000}k` : v; svg.append(t);
  }
  days.forEach((d, i) => { if (i % 7 === n % 7 || i === n - 1) { const t = el('text', { x: x(i), y: H - 6, 'text-anchor': i === n - 1 ? 'end' : 'middle', class: 'axis' }); t.textContent = d.day.slice(5); svg.append(t); } });
  if (type === 'line') {
    const pts = vals.map((v, i) => `${x(i)},${y(v)}`);
    svg.append(el('path', { d: `M${x(0)},${y(0)} L${pts.join(' L')} L${x(n - 1)},${y(0)} Z`, class: 'adm-area' }), el('path', { d: `M${pts.join(' L')}`, class: 'adm-line' }));
  } else vals.forEach((v, i) => { if (v) { const w = Math.max(3, slot - 3), x0 = x(i) - w / 2, r = Math.min(3, w / 2); svg.append(el('path', { d: `M${x0},${y(0)} V${y(v) + r} q0,-${r} ${r},-${r} h${w - 2 * r} q${r},0 ${r},${r} V${y(0)} Z`, class: 'mark', style: `--i:${Math.min(i, 29) / 2}` })); } });
  const cursor = el('line', { y1: T, y2: y(0), class: 'adm-cursor', visibility: 'hidden' }), dot = el('circle', { r: 4, class: 'adm-dot', visibility: 'hidden' });
  svg.append(cursor, dot);
  const tip = h('div', { class: 'chart-tip', hidden: true, role: 'status' });
  const at = (i) => {
    i = Math.max(0, Math.min(n - 1, i));
    cursor.setAttribute('x1', x(i)); cursor.setAttribute('x2', x(i)); cursor.setAttribute('visibility', 'visible');
    dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(vals[i])); dot.setAttribute('visibility', type === 'line' ? 'visible' : 'hidden');
    tip.hidden = false; tip.replaceChildren(h('b', {}, admNum(vals[i])), h('span', {}, `${label} · ${days[i].day}`));
    tip.style.left = `${Math.min(80, Math.max(20, (x(i) / W) * 100))}%`;
    return i;
  };
  let cur = n - 1;
  const hide = () => { tip.hidden = true; cursor.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden'); };
  const wrap = h('div', { class: 'adm-chart', tabindex: 0, 'aria-label': `${label}: use left and right arrow keys to read each day`,
    onpointermove: (e) => { const r = svg.getBoundingClientRect(); cur = at(Math.floor(((e.clientX - r.left) / r.width * W - L) / slot)); },
    onpointerleave: hide, onblur: hide, onfocus: () => { cur = at(cur); },
    onkeydown: (e) => { const d = { ArrowLeft: -1, ArrowRight: 1, Home: -n, End: n }[e.key]; if (d) { e.preventDefault(); cur = at(cur + d); } } }, svg, tip);
  return h('div', {}, wrap, h('details', { class: 'adm-table-fallback' }, h('summary', {}, 'Show as a table'), h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Day'), h('th', {}, label))),
    h('tbody', {}, days.slice().reverse().map((d) => h('tr', {}, h('td', {}, d.day), h('td', {}, admNum(d[key])))))))));
}

// ----- Dashboard -----
async function adminDashboardTab() {
  const m = await api('/api/admin/metrics');
  const tiles = [
    admTile(m.users.total, 'users', { sub: `${m.users.new7d} new this week` }), admTile(m.users.active1d, 'active today', { sub: `${m.users.active7d} in 7 days` }),
    admTile(m.answers.today, 'answers today', { sub: `${admNum(m.answers.d7)} in 7 days` }), admTile(m.rounds.today, 'rounds today', { sub: `${m.rounds.d7} in 7 days, ${m.rounds.mocks7d} mocks` }),
    admTile(m.answers.accuracy7d, 'accuracy, 7 days', { fmt: (n) => `${n}%` }), admTile(m.keys.activeGrants, 'active grants', { sub: `${m.keys.redeemed7d} keys redeemed this week` }),
    admTile(m.ai.calls1d, 'AI calls today', { sub: `${admNum(m.ai.calls7d)} in 7 days` }), admTile(m.ai.errors1d, 'AI errors today', { tone: m.ai.errors1d ? 'bad' : '' }),
  ];
  const chart = (title, key, type) => h('section', { class: 'card adm-card' }, h('h2', { style: 'margin-top:0' }, title), admTrend(m.daily, key, title, type));
  return [
    h('section', { 'aria-label': 'Key numbers', class: 'adm-tiles' }, tiles),
    m.users.disabled ? h('p', { class: 'muted' }, `${m.users.disabled} account${m.users.disabled > 1 ? 's are' : ' is'} disabled.`) : null,
    h('div', { class: 'adm-grid' }, chart('Answers per day', 'answers', 'bar'), chart('Active users per day', 'activeUsers', 'line'), chart('Rounds per day', 'rounds', 'bar'), chart('New users per day', 'newUsers', 'line')),
    h('section', { class: 'card' }, h('h2', { style: 'margin-top:0' }, 'Exams, last 7 days'),
      m.exams.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'adm-table' }, h('thead', {}, h('tr', {}, ['Exam', 'Answers', 'Users', 'Accuracy'].map((t) => h('th', {}, t)))),
        h('tbody', {}, m.exams.map((e) => h('tr', {}, h('td', {}, e.name), h('td', {}, admNum(e.answers7d)), h('td', {}, e.users7d),
          h('td', { class: 'adm-acc' }, h('span', {}, `${e.accuracy7d}%`), hbar(Math.round(e.accuracy7d), e.accuracy7d >= 70 ? 'ok' : e.accuracy7d < 50 ? 'bad' : '')))))))
        : h('p', { class: 'muted' }, 'No answers in the last 7 days.')),
  ];
}

// ----- Live activity -----
const FEED_ICONS = { login: 'lock', round: 'play', mock: 'target', redeem: 'key', signup: 'plus', report: 'flag', group: 'users', challenge: 'bolt' };
const FEED_LABELS = { login: 'Sign-ins', round: 'Rounds', mock: 'Mocks', redeem: 'Keys', signup: 'New users', report: 'Reports', group: 'Groups', challenge: 'Challenges' };
async function adminLiveTab() {
  const first = await api('/api/admin/activity?limit=100');
  let events = first.events, filter = new Set();
  const list = h('ul', { class: 'adm-feed' }), status = h('small', { class: 'muted', role: 'status' }), chips = h('div', { class: 'adm-chips', role: 'group', 'aria-label': 'Filter by type' });
  const draw = () => {
    const shown = events.filter((e) => !filter.size || filter.has(e.type));
    list.replaceChildren(...(shown.length ? shown.map((e) => h('li', { class: `adm-ev t-${e.type}` }, h('span', { class: 'adm-ev-ic' }, icon(FEED_ICONS[e.type] || 'list', 18)),
      h('div', { class: 'adm-ev-body' }, h('b', {}, e.userName), h('span', {}, ` ${e.detail}`), e.exam ? h('span', { class: 'tag' }, e.exam) : null),
      h('time', { datetime: new Date(e.at * 1000).toISOString(), title: admTime(e.at) }, admAgo(e.at)))) : [h('li', { class: 'muted adm-ev-empty' }, 'No activity yet.')]));
    status.textContent = `Updated ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}. Refreshes every 20 seconds while this tab is open.`;
  };
  const drawChips = () => chips.replaceChildren(h('button', { class: 'adm-chip', 'aria-pressed': String(!filter.size), onclick: () => { filter.clear(); drawChips(); draw(); } }, 'All'),
    ...Object.entries(FEED_LABELS).map(([t, label]) => h('button', { class: 'adm-chip', 'aria-pressed': String(filter.has(t)), onclick: () => { filter.has(t) ? filter.delete(t) : filter.add(t); drawChips(); draw(); } }, icon(FEED_ICONS[t], 14), label)));
  const refresh = async () => { try { events = (await api('/api/admin/activity?limit=100')).events; draw(); } catch (x) { status.textContent = `Could not refresh: ${x.message}`; } };
  const timer = setInterval(() => { if (!list.isConnected) return clearInterval(timer); if (!document.hidden) refresh(); }, 20_000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && list.isConnected) refresh(); });
  drawChips(); draw();
  return [h('section', { class: 'card' }, h('div', { class: 'row between' }, h('h2', { style: 'margin:0' }, 'Live activity'), h('button', { class: 'btn small soft', onclick: refresh }, 'Refresh now')), status, chips, list)];
}

// ----- Users -----
let admExamList = null;
const admExams = async () => (admExamList ??= (await api('/api/admin/keys?batch=none')).exams);
async function adminUsersTab() {
  const PAGE = 25;
  let q = '', offset = 0, total = 0;
  const body = h('div'), count = h('small', { class: 'muted', role: 'status' }), pager = h('div', { class: 'row between' });
  const search = h('input', { type: 'search', id: 'u-search', placeholder: 'Search by name', 'aria-label': 'Search users by name', maxlength: 40, autocomplete: 'off' });
  let timer;
  search.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { q = search.value.trim(); offset = 0; load(); }, 300); });
  const load = async () => {
    try {
      const d = await api(`/api/admin/users?q=${encodeURIComponent(q)}&limit=${PAGE}&offset=${offset}`);
      total = d.total;
      count.textContent = total ? `Showing ${offset + 1} to ${offset + d.users.length} of ${admNum(total)}` : 'No users match.';
      body.replaceChildren(d.users.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'adm-table adm-users' }, h('thead', {}, h('tr', {}, ['User', 'Last seen', 'Answers', 'XP', 'Streak'].map((t) => h('th', {}, t)))),
        h('tbody', {}, d.users.map((u) => h('tr', { class: u.disabled ? 'is-off' : '' },
          h('td', {}, h('button', { class: 'adm-link', onclick: () => admUserDrawer(u.id, load) }, u.name), u.isAdmin ? h('span', { class: 'tag' }, 'admin') : null, u.disabled ? h('span', { class: 'tag chip-bad' }, 'disabled') : null,
            u.grants.length ? h('span', { class: 'tag accent' }, `${u.grants.length} access`) : null),
          h('td', {}, admAgo(u.lastSeen)), h('td', {}, admNum(u.answers)), h('td', {}, admNum(u.xp)), h('td', {}, u.streak)))))) : h('p', { class: 'muted' }, 'No users match.'));
      pager.replaceChildren(h('button', { class: 'btn small soft', disabled: offset === 0, onclick: () => { offset = Math.max(0, offset - PAGE); load(); } }, icon('left', 16), 'Previous'),
        h('button', { class: 'btn small soft', disabled: offset + PAGE >= total, onclick: () => { offset += PAGE; load(); } }, 'Next', icon('right', 16)));
    } catch (x) { body.replaceChildren(err(x.message)); }
  };
  await load();
  return [h('section', { class: 'card' }, h('h2', { style: 'margin-top:0' }, 'Users'), h('label', { for: 'u-search', class: 'sr-only' }, 'Search users'), search, count, body, pager)];
}

// Side drawer with one user's details and the account actions. Every action asks first.
async function admUserDrawer(id, onChange) {
  const dlg = h('dialog', { class: 'adm-drawer', 'aria-labelledby': 'dr-title', onclick: (e) => { if (e.target === dlg) dlg.close(); } });
  dlg.addEventListener('close', () => dlg.remove());
  addEventListener('hashchange', () => dlg.open && dlg.close(), { once: true });
  document.body.append(dlg); dlg.showModal();
  const render = async () => {
    let u;
    try { u = await api(`/api/admin/user?id=${encodeURIComponent(id)}`); } catch (x) { dlg.replaceChildren(err(x.message), h('button', { class: 'btn ghost', onclick: () => dlg.close() }, 'Close')); return; }
    const self = String(me.id) === u.id, exams = await admExams().catch(() => []), names = Object.fromEntries(exams.map((e) => [e.id, e.name]));
    const run = (title, text, confirm, make, { danger = false, fields = [] } = {}) => async (e) => {
      const btn = e.currentTarget, v = await adminConfirm({ title, text, confirm, danger, fields });
      if (!v) return;
      busy(btn, true);
      try { await api('/api/admin/users/update', { userId: u.id, ...make(v) }); toast('Done'); onChange?.(); await render(); } catch (x) { toast(x.message, 'alert'); busy(btn, false); }
    };
    const act = (label, ic, fn, cls = 'soft') => h('button', { class: `btn small ${cls}`, onclick: fn }, icon(ic, 16), label);
    dlg.replaceChildren(
      h('div', { class: 'row between' }, h('h2', { id: 'dr-title', style: 'margin:0' }, u.name), h('button', { class: 'btn small ghost', 'aria-label': 'Close', onclick: () => dlg.close() }, icon('x', 16), 'Close')),
      h('div', { class: 'row', style: 'margin:8px 0' }, u.isAdmin ? h('span', { class: 'tag' }, 'admin') : null, u.disabled ? h('span', { class: 'tag chip-bad' }, 'disabled') : h('span', { class: 'tag chip-ok' }, 'active'), self ? h('span', { class: 'tag accent' }, 'you') : null),
      h('div', { class: 'adm-tiles small' }, admTile(u.answers, 'answers'), admTile(u.xp, 'XP'), admTile(u.streak, 'day streak'), admTile(u.sessions, 'sessions')),
      h('p', { class: 'muted' }, `Joined ${fmtDate(u.createdAt * 1000)}. Last seen ${admAgo(u.lastSeen)}.`),
      h('h3', {}, 'Access'),
      u.grants.length ? h('ul', { class: 'adm-list' }, u.grants.map((g) => h('li', {}, h('span', {}, h('b', {}, names[g.exam] || g.exam), h('small', { class: 'muted' }, ` until ${fmtDate(g.endsAt * 1000)}`)),
        h('button', { class: 'btn small ghost', onclick: run('Revoke access?', `${u.name} loses access to ${names[g.exam] || g.exam} immediately.`, 'Revoke', () => ({ revokeGrant: g.exam }), { danger: true }) }, 'Revoke'))))
        : h('p', { class: 'muted' }, 'No active grants.'),
      act('Grant access', 'plus', run('Grant exam access', `Adds days to any access ${u.name} already has.`, 'Grant', (v) => ({ grant: { exam: v.exam, days: +v.days } }),
        { fields: [{ id: 'exam', label: 'Exam', options: exams.map((e) => [e.id, e.name]) }, { id: 'days', label: 'Days', type: 'number', min: 1, max: 3650, value: 30 }] })),
      h('h3', {}, 'Recent rounds'),
      u.recent.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'adm-table' }, h('thead', {}, h('tr', {}, ['When', 'Exam', 'Mode', 'Score'].map((t) => h('th', {}, t)))),
        h('tbody', {}, u.recent.map((r) => h('tr', {}, h('td', {}, admAgo(r.at)), h('td', {}, names[r.exam] || r.exam), h('td', {}, r.mode), h('td', {}, r.score == null ? 'not finished' : `${r.score}%`)))))) : h('p', { class: 'muted' }, 'No rounds yet.'),
      h('h3', {}, 'Account actions'),
      h('div', { class: 'row adm-actions' },
        self ? null : (u.disabled ? act('Enable account', 'check', run('Enable this account?', `${u.name} will be able to sign in again.`, 'Enable', () => ({ disabled: false })))
          : act('Disable account', 'lock', run('Disable this account?', `${u.name} is signed out everywhere and cannot sign in until you enable the account again.`, 'Disable', () => ({ disabled: true }), { danger: true }), 'ghost')),
        self ? null : (u.isAdmin ? act('Remove admin', 'shield', run('Remove admin rights?', `${u.name} will lose access to this admin area.`, 'Remove admin', () => ({ isAdmin: false }), { danger: true }), 'ghost')
          : act('Make admin', 'shield', run('Make this user an admin?', `${u.name} will be able to see all users and change accounts, keys and questions.`, 'Make admin', () => ({ isAdmin: true }), { danger: true }))),
        act('Reset PIN', 'key', run('Reset PIN', `Sets a new PIN for ${u.name}. They are signed out everywhere. Tell them the new PIN yourself.`, 'Reset PIN', (v) => ({ resetPin: v.pin }),
          { danger: true, fields: [{ id: 'pin', label: 'New PIN (4 to 12 characters)', type: 'text', minlength: 4, maxlength: 12 }] })),
        act('Sign out everywhere', 'out', run('Sign out everywhere?', `${u.name} will have to sign in again on every device.`, 'Sign out', () => ({ signOut: true })))));
  };
  await render();
}

// ----- Reports -----
async function adminReportsTab() {
  let status = 'open';
  const list = h('div'), chips = h('div', { class: 'adm-chips', role: 'group', 'aria-label': 'Report status' });
  const load = async () => {
    chips.replaceChildren(...['open', 'resolved'].map((s) => h('button', { class: 'adm-chip', 'aria-pressed': String(s === status), onclick: () => { status = s; load(); } }, s[0].toUpperCase() + s.slice(1))));
    try {
      const d = await api(`/api/admin/reports?status=${status}`);
      list.replaceChildren(...(d.reports.length ? d.reports.map((r) => {
        const card = h('article', { class: 'card adm-report' }, h('div', { class: 'row' }, h('span', { class: 'tag' }, r.exam), r.hidden ? h('span', { class: 'tag chip-bad' }, 'hidden') : null, h('small', { class: 'muted' }, `${r.userName} · ${admAgo(r.at)}`)),
          h('p', { class: 'q' }, r.question), h('p', {}, h('b', {}, 'Reason: '), r.reason),
          status === 'open' ? h('div', { class: 'row' },
            ...[['resolve', 'Resolve', 'check', 'Mark this report as handled? The question stays as it is.', false], ['dismiss', 'Dismiss', 'x', 'Dismiss this report and keep the question visible for everyone?', false],
              ['hide-question', 'Hide question', 'shield', 'Hide this question from every user? All reports on it are closed.', true]].map(([action, label, ic, text, danger]) =>
              h('button', { class: `btn small ${action === 'resolve' ? '' : 'soft'}`, onclick: async (e) => {
                const btn = e.currentTarget;
                if (!(await adminConfirm({ title: `${label}?`, text, confirm: label, danger }))) return;
                busy(btn, true);
                try { await api('/api/admin/reports/resolve', { id: r.id, action }); toast(`${label}: done`); load(); } catch (x) { toast(x.message, 'alert'); busy(btn, false); }
              } }, icon(ic, 16), label))) : null);
        return card;
      }) : [emptyState('idle', status === 'open' ? 'No open reports' : 'Nothing resolved yet', status === 'open' ? 'Reports from learners appear here.' : 'Resolved reports show up here.')]));
    } catch (x) { list.replaceChildren(err(x.message)); }
  };
  await load();
  return [h('section', { class: 'card' }, h('h2', { style: 'margin-top:0' }, 'Question reports'), chips), list];
}
// ----- Broadcast -----
async function adminBroadcastTab() {
  const picked = new Map();
  let everyone = true;
  const title = h('input', { id: 'bc-title', maxlength: 80, placeholder: 'e.g. New practice questions are live', required: true });
  const text = h('textarea', { id: 'bc-body', rows: 4, maxlength: 500, placeholder: 'Keep it short. Learners see this in their inbox.', required: true });
  const tCount = h('small', { class: 'muted' }), bCount = h('small', { class: 'muted' });
  const preview = h('div', { class: 'card adm-preview', 'aria-live': 'polite' });
  const audience = h('div', { class: 'adm-chips', role: 'group', 'aria-label': 'Audience' });
  const finder = h('div', { hidden: true });
  const chosen = h('div', { class: 'adm-chips', 'aria-label': 'Selected users' }), results = h('ul', { class: 'adm-list' }), who = h('input', { type: 'search', id: 'bc-who', placeholder: 'Search users to add', maxlength: 40, autocomplete: 'off', 'aria-label': 'Search users to add' });
  const msg = h('div'), send = h('button', { class: 'btn', type: 'submit' }, icon('bell', 18), 'Review and send');
  const drawPreview = () => {
    tCount.textContent = `${title.value.length}/80`; bCount.textContent = `${text.value.length}/500`;
    preview.replaceChildren(h('small', { class: 'muted' }, 'Preview of the inbox item'), h('div', { class: 'adm-pv' }, icon('bell', 18), h('div', {}, h('b', {}, title.value.trim() || 'Title'), h('p', {}, text.value.trim() || 'Message'), h('small', { class: 'muted' }, 'just now'))));
  };
  const drawAudience = () => {
    audience.replaceChildren(...[[true, 'Everyone'], [false, 'Selected users']].map(([v, l]) => h('button', { type: 'button', class: 'adm-chip', 'aria-pressed': String(everyone === v), onclick: () => { everyone = v; drawAudience(); } }, l)));
    finder.hidden = everyone;
    chosen.replaceChildren(...[...picked].map(([id, name]) => h('button', { type: 'button', class: 'adm-chip', 'aria-label': `Remove ${name}`, onclick: () => { picked.delete(id); drawAudience(); } }, name, icon('x', 14))));
  };
  let timer;
  who.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(async () => {
    if (!who.value.trim()) return results.replaceChildren();
    try {
      const d = await api(`/api/admin/users?q=${encodeURIComponent(who.value.trim())}&limit=8`);
      results.replaceChildren(...d.users.map((u) => h('li', {}, h('span', {}, u.name), h('button', { type: 'button', class: 'btn small soft', disabled: picked.has(u.id), onclick: () => { picked.set(u.id, u.name); drawAudience(); } }, picked.has(u.id) ? 'Added' : 'Add'))));
    } catch (x) { results.replaceChildren(err(x.message)); }
  }, 300); });
  title.addEventListener('input', drawPreview); text.addEventListener('input', drawPreview);
  finder.append(h('label', { for: 'bc-who' }, 'Recipients'), who, results, chosen);
  const form = h('form', { class: 'card', onsubmit: async (e) => {
    e.preventDefault(); msg.replaceChildren();
    if (!everyone && !picked.size) return msg.replaceChildren(err('Add at least one recipient.'));
    const target = everyone ? 'every user' : `${picked.size} selected user${picked.size > 1 ? 's' : ''}`;
    if (!(await adminConfirm({ title: 'Send this message?', text: `"${title.value.trim()}" goes to ${target}. It cannot be taken back.`, confirm: 'Send', danger: everyone }))) return;
    busy(send, true);
    try {
      const d = await api('/api/admin/broadcast', { title: title.value, body: text.value, ...(everyone ? {} : { userIds: [...picked.keys()] }) });
      toast(`Sent to ${d.sent} user${d.sent === 1 ? '' : 's'}`); title.value = ''; text.value = ''; picked.clear(); drawPreview(); drawAudience();
    } catch (x) { msg.replaceChildren(err(x.message)); }
    busy(send, false);
  } }, h('h2', { style: 'margin-top:0' }, 'Broadcast to the inbox'),
    h('label', { for: 'bc-title' }, 'Title'), title, tCount, h('label', { for: 'bc-body' }, 'Message'), text, bCount,
    h('label', {}, 'Audience'), audience, finder, msg, h('div', { style: 'margin-top:14px' }, send));
  drawPreview(); drawAudience();
  return [form, preview];
}

// ----- System health -----
async function adminHealthTab() {
  const d = await api('/api/admin/health');
  const aiTone = d.aiErrors1d ? 'bad' : '';
  return [
    h('div', { class: 'row between' }, h('h2', { style: 'margin:0' }, 'System health'), h('button', { class: 'btn small soft', onclick: () => viewAdmin('health') }, 'Refresh')),
    h('section', { class: 'adm-tiles', 'aria-label': 'Health summary' },
      admTile(d.dbLatencyMs, 'database latency', { fmt: (n) => `${n} ms`, tone: d.dbLatencyMs > 500 ? 'bad' : '' }), admTile(d.errors.length, 'recent errors (7 days)', { tone: d.errors.length ? 'bad' : '' }),
      admTile(d.aiErrors1d, 'AI errors today', { tone: aiTone }),
      h('div', { class: 'adm-tile' }, h('b', { class: 'adm-sm' }, d.cron.lastRun ? admAgo(d.cron.lastRun) : 'not yet'), h('span', {}, 'last scheduled job'), h('small', {}, d.cron.lastRun ? admTime(d.cron.lastRun) : 'No run recorded')),
      h('div', { class: 'adm-tile' }, h('b', { class: 'adm-sm' }, String(d.version).slice(0, 12)), h('span', {}, 'worker version'), h('small', {}, `Checked ${admTime(d.time)}`))),
    h('section', { class: 'card' }, h('h2', { style: 'margin-top:0' }, 'Table sizes'),
      h('div', { class: 'table-wrap' }, h('table', { class: 'adm-table' }, h('thead', {}, h('tr', {}, h('th', {}, 'Table'), h('th', {}, 'Rows'))),
        h('tbody', {}, d.tables.map((t) => h('tr', {}, h('td', {}, t.name), h('td', {}, admNum(t.rows)))))))),
    h('section', { class: 'card' }, h('h2', { style: 'margin-top:0' }, 'Recent errors'),
      d.errors.length ? h('ul', { class: 'adm-errors' }, d.errors.map((e) => h('li', {}, h('div', { class: 'row' }, h('code', {}, e.path), h('small', { class: 'muted' }, admTime(e.at))), h('p', {}, e.message))))
        : h('p', { class: 'muted' }, 'No unhandled errors in the last 7 days.')),
  ];
}

// ----- Audit log -----
async function adminAuditTab() {
  const d = await api('/api/admin/audit?limit=200');
  return [h('section', { class: 'card' }, h('h2', { style: 'margin-top:0' }, 'Audit log'), h('p', { class: 'muted', style: 'margin-top:0' }, 'Every admin change, newest first. Showing up to 200.'),
    d.entries.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'adm-table' }, h('thead', {}, h('tr', {}, ['When', 'Admin', 'Action', 'Detail'].map((t) => h('th', {}, t)))),
      h('tbody', {}, d.entries.map((e) => h('tr', {}, h('td', { title: admTime(e.at) }, admAgo(e.at)), h('td', {}, e.adminName), h('td', {}, h('span', { class: 'tag' }, e.action)), h('td', {}, e.detail))))))
      : h('p', { class: 'muted' }, 'No admin changes recorded yet.'))];
}

async function adminKeysTab(made) {
  const batch = new URLSearchParams(location.hash.split('?')[1] || '').get('batch') || '';
  const d = await api(`/api/admin/keys${batch ? `?batch=${encodeURIComponent(batch)}` : ''}`);
  const name = Object.fromEntries(d.exams.map((e) => [e.id, e.name]));
  const msg = h('div'), result = h('div');
  const pick = h('div', { class: 'exam-picks' }, d.exams.slice().sort((a, b) => b.premium - a.premium).map((e) => h('label', { class: `pick ${e.premium ? 'is-premium' : ''}` },
    h('input', { type: 'checkbox', value: e.id, checked: e.premium && d.exams.filter((x) => x.premium).length === 1 }),
    h('span', {}, e.name), e.premium ? h('span', { class: 'tag' }, 'premium') : null)));
  const f = {
    days: h('input', { id: 'k-days', type: 'number', min: 1, max: 3650, value: 30, inputmode: 'numeric' }),
    price: h('input', { id: 'k-price', type: 'number', min: 0, value: 0, inputmode: 'numeric' }),
    count: h('input', { id: 'k-count', type: 'number', min: 1, max: 500, value: 1, inputmode: 'numeric' }),
    maxUses: h('input', { id: 'k-uses', type: 'number', min: 1, max: 1000, value: 1, inputmode: 'numeric' }),
    redeemBy: h('input', { id: 'k-by', type: 'date' }),
    note: h('input', { id: 'k-note', maxlength: 120, placeholder: 'e.g. Batch for the March class, or buyer name' }),
  };
  const btn = h('button', { class: 'btn', type: 'submit' }, icon('key', 18), 'Create keys');
  const field = (id, label, el) => h('div', { style: 'flex:1;min-width:130px' }, h('label', { for: id }, label), el);
  const showMade = (r) => result.replaceChildren(h('div', { class: 'card made pop' },
    h('div', { class: 'row between' }, h('h3', { style: 'margin:0' }, `${r.codes.length} key${r.codes.length > 1 ? 's' : ''} ready`),
      h('div', { class: 'row' }, h('button', { class: 'btn small soft', onclick: (e) => copyText(r.codes.join('\n'), e.currentTarget) }, 'Copy all'),
        h('a', { class: 'btn small soft', href: `/api/admin/keys.csv?batch=${r.batch}` }, 'Download CSV'))),
    h('p', { class: 'muted', style: 'margin:6px 0' }, `${r.exams.map((e) => name[e]).join(', ')} · ${r.days} days · ${lkr(r.price)} · ${r.maxUses} use${r.maxUses > 1 ? 's' : ''} each`),
    h('div', { class: 'codes' }, r.codes.map((c) => h('button', { class: 'code', title: 'Copy', onclick: (e) => copyText(c, e.currentTarget) }, c)))));
  const form = h('form', { class: 'card', onsubmit: async (e) => {
    e.preventDefault(); busy(btn, true); msg.replaceChildren();
    try {
      const exams = [...pick.querySelectorAll('input:checked')].map((x) => x.value);
      const r = await api('/api/admin/keys', { exams, ...Object.fromEntries(Object.entries(f).map(([k, el]) => [k, el.value])) });
      showMade(r); refreshList();
    } catch (x) { msg.replaceChildren(err(x.message)); } finally { busy(btn, false); }
  } },
    h('h2', { style: 'margin-top:0' }, 'Create keys'),
    h('label', {}, 'Exams this key unlocks'), pick,
    h('div', { class: 'hint' }, 'Only exams marked premium (Access tab) need a key. Others are free for everyone.'),
    h('div', { class: 'row', style: 'align-items:flex-start' }, field('k-days', 'Days of access', f.days), field('k-price', 'Price (LKR, for your records)', f.price)),
    h('div', { class: 'row', style: 'align-items:flex-start' }, field('k-count', 'How many keys', f.count), field('k-uses', 'Uses per key', f.maxUses), field('k-by', 'Redeem by (optional)', f.redeemBy)),
    h('label', { for: 'k-note' }, 'Note'), f.note, msg, h('div', { style: 'margin-top:14px' }, btn));
  const list = h('div');
  const search = h('input', { type: 'search', placeholder: 'Search code or note', 'aria-label': 'Search keys' });
  const statusTag = (st) => h('span', { class: `tag ${st === 'unused' ? 'chip-ok' : st === 'revoked' || st === 'expired' ? 'chip-bad' : ''}` }, st);
  function renderList(keys) {
    list.replaceChildren(keys.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'keys' },
      h('thead', {}, h('tr', {}, ['Key', 'Exams', 'Days', 'Price', 'Used', 'Status', ''].map((t) => h('th', {}, t)))),
      h('tbody', {}, keys.map((k) => h('tr', {},
        h('td', {}, h('button', { class: 'code small', title: 'Copy', onclick: (e) => copyText(k.code, e.currentTarget) }, k.code), k.note ? h('div', { class: 'muted', style: 'font-size:12px' }, k.note) : null),
        h('td', { style: 'font-size:13px' }, k.exams.map((e) => name[e] || e).join(', ')),
        h('td', {}, k.days), h('td', {}, lkr(k.price)),
        h('td', { title: k.users || '' }, `${k.uses}/${k.maxUses}`, k.users ? h('div', { class: 'muted', style: 'font-size:12px' }, k.users) : null),
        h('td', {}, statusTag(k.status)),
        h('td', {}, k.status !== 'revoked' ? h('button', { class: 'btn small ghost', onclick: async (e) => {
          const end = k.uses ? confirm(`Cancel ${k.code}.\n\nOK also ends the access it already gave (${k.users}).\nCancel keeps that access and only stops new use.`) : false;
          if (!k.uses && !confirm(`Cancel unused key ${k.code}?`)) return;
          busy(e.currentTarget, true); await api('/api/admin/keys/revoke', { id: k.id, endAccess: end }).catch((x) => alert(x.message)); refreshList();
        } }, 'Cancel') : null)))))) : h('p', { class: 'muted' }, 'No keys yet.'));
  }
  let all = d.keys;
  search.addEventListener('input', () => { const q = search.value.trim().toUpperCase(); renderList(all.filter((k) => !q || k.code.includes(q) || (k.note || '').toUpperCase().includes(q))); });
  async function refreshList() { const r = await api(`/api/admin/keys${batch ? `?batch=${encodeURIComponent(batch)}` : ''}`); all = r.keys; search.dispatchEvent(new Event('input')); }
  renderList(all);
  const batchSel = h('select', { 'aria-label': 'Filter by batch', onchange: (e) => { location.hash = e.target.value ? `#/admin/keys?batch=${e.target.value}` : '#/admin/keys'; } },
    h('option', { value: '' }, 'All keys'), d.batches.map((b) => h('option', { value: b.batch, selected: b.batch === batch }, `${b.batch} (${b.n})${b.note ? ` · ${b.note}` : ''}`)));
  if (made) showMade(made);
  return [form, result,
    h('div', { class: 'row between', style: 'margin-top:8px' }, h('h2', {}, 'Keys'),
      h('a', { class: 'btn small soft', href: `/api/admin/keys.csv${batch ? `?batch=${batch}` : ''}` }, 'Export CSV')),
    h('div', { class: 'row', style: 'margin-bottom:10px' }, h('div', { style: 'flex:1;min-width:180px' }, search), h('div', { style: 'flex:1;min-width:180px' }, batchSel)),
    h('div', { class: 'card' }, list)];
}

async function copyText(t, el) {
  try { await navigator.clipboard.writeText(t); } catch { const a = h('textarea', {}, t); document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); }
  if (el) { el.classList.add('copied'); setTimeout(() => el.classList.remove('copied'), 900); }
}

async function adminAccessTab() {
  const [k, g] = await Promise.all([api('/api/admin/keys?batch=none'), api('/api/admin/grants')]);
  const premium = h('div', { class: 'card' }, h('h2', { style: 'margin-top:0' }, 'Premium exams'),
    h('p', { class: 'muted', style: 'margin-top:0' }, 'Premium exams are locked for everyone except admins and people with an active key.'),
    h('div', { class: 'switch-list' }, k.exams.map((e) => {
      const sw = h('input', { type: 'checkbox', role: 'switch', checked: e.premium, 'aria-label': `${e.name} needs a key` });
      sw.addEventListener('change', async () => { sw.disabled = true; try { await api('/api/admin/premium', { exam: e.id, premium: sw.checked }); examsCache = null; } catch (x) { alert(x.message); sw.checked = !sw.checked; } sw.disabled = false; });
      return h('label', { class: 'switch-row' }, h('span', {}, h('b', {}, e.name), h('small', { class: 'muted' }, e.vendor)), sw);
    })));
  const gName = h('input', { id: 'g-name', placeholder: 'Exact account name' }), gDays = h('input', { id: 'g-days', type: 'number', min: 0, max: 3650, value: 30 });
  const gExam = h('select', { id: 'g-exam' }, k.exams.map((e) => h('option', { value: e.id }, e.name)));
  const gMsg = h('div'), gBtn = h('button', { class: 'btn', type: 'submit' }, 'Give access');
  const grant = (body) => api('/api/admin/grants', body).then(() => viewAdmin('access'));
  const manual = h('form', { class: 'card', onsubmit: async (e) => {
    e.preventDefault(); busy(gBtn, true); gMsg.replaceChildren();
    try { await grant({ name: gName.value, exam: gExam.value, days: gDays.value }); } catch (x) { gMsg.replaceChildren(err(x.message)); busy(gBtn, false); }
  } }, h('h2', { style: 'margin-top:0' }, 'Give access without a key'),
    h('div', { class: 'row', style: 'align-items:flex-start' }, h('div', { style: 'flex:1;min-width:150px' }, h('label', { for: 'g-name' }, 'Account'), gName),
      h('div', { style: 'flex:2;min-width:200px' }, h('label', { for: 'g-exam' }, 'Exam'), gExam), h('div', { style: 'width:110px' }, h('label', { for: 'g-days' }, 'Days'), gDays)),
    h('div', { class: 'hint' }, 'Days are added to any access already running. 0 ends it now.'), gMsg, h('div', { style: 'margin-top:12px' }, gBtn));
  const rows = g.grants.map((r) => h('tr', { class: r.active ? '' : 'muted' },
    h('td', {}, h('b', {}, r.name)), h('td', { style: 'font-size:13px' }, r.examName),
    h('td', {}, r.active ? daysLeftChip(r.endsAt) : h('span', { class: 'tag chip-bad' }, 'ended'), h('div', { class: 'muted', style: 'font-size:12px' }, fmtDate(r.endsAt))),
    h('td', { style: 'font-size:12px' }, r.code || 'manual'),
    h('td', {}, h('div', { class: 'row', style: 'gap:6px;flex-wrap:nowrap' },
      h('button', { class: 'btn small soft', onclick: () => grant({ userId: r.userId, exam: r.exam, days: 30 }).catch((x) => alert(x.message)) }, '+30 days'),
      r.active ? h('button', { class: 'btn small ghost', onclick: () => confirm(`End ${r.name}'s access to ${r.examName} now?`) && grant({ userId: r.userId, exam: r.exam, days: 0 }).catch((x) => alert(x.message)) }, 'End') : null))));
  return [premium, manual, h('h2', {}, `People with access (${g.grants.filter((r) => r.active).length} active)`),
    h('div', { class: 'card' }, rows.length ? h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Account', 'Exam', 'Access', 'Key', ''].map((t) => h('th', {}, t)))), h('tbody', {}, rows))) : h('p', { class: 'muted' }, 'Nobody has redeemed a key yet.'))];
}

async function adminSalesTab() {
  const d = await api('/api/admin/sales');
  const tiles = [[lkr(d.revenue), 'revenue (all time)'], [d.redemptions, 'keys redeemed'], [d.activeUsers, 'people with access now'], [`${d.keys}`, `keys made (${d.seats} uses)`]];
  return [h('div', { class: 'card hero', 'data-art': 'grid' }, h('div', { class: 'stats' }, tiles.map(([n, t]) => h('div', { class: 'stat' }, h('b', {}, n), h('span', {}, t))))),
    h('div', { class: 'card' }, h('h2', { style: 'margin-top:0' }, 'Revenue by month (LKR)'), barChart(d.months.map((m) => ({ label: m.month, value: m.revenue, note: `${m.redemptions} redeemed` })), lkr),
      h('details', {}, h('summary', {}, 'Show as a table'), h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Month', 'Keys redeemed', 'Revenue'].map((t) => h('th', {}, t)))),
        h('tbody', {}, d.months.slice().reverse().map((m) => h('tr', {}, h('td', {}, m.month), h('td', {}, m.redemptions), h('td', {}, lkr(m.revenue))))))))),
    h('div', { class: 'card' }, h('h2', { style: 'margin-top:0' }, 'Redemptions by exam'),
      d.byExam.length ? h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Exam', 'Keys redeemed'].map((t) => h('th', {}, t)))),
        h('tbody', {}, d.byExam.map((e) => h('tr', {}, h('td', {}, e.name), h('td', {}, e.redemptions)))))) : h('p', { class: 'muted' }, 'No keys redeemed yet.'))];
}

// One-series bar chart (inline SVG): brand-colour bars, 4px rounded tops on the baseline, recessive grid, hover tooltips.
function barChart(points, fmt) {
  const W = 400, H = 200, L = 40, B = 24, T = 52, max = Math.max(1, ...points.map((p) => p.value));
  const step = niceStep(max / 4), top = Math.ceil(max / step) * step, y = (v) => T + (H - T - B) * (1 - v / top);
  const bw = (W - L) / points.length, ns = 'http://www.w3.org/2000/svg';
  const el = (t, a) => { const n = document.createElementNS(ns, t); for (const [k, v] of Object.entries(a)) n.setAttribute(k, v); return n; };
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'bars', role: 'img', 'aria-label': `Revenue by month, highest ${fmt(max)}` });
  for (let v = 0; v <= top; v += step) {
    svg.append(el('line', { x1: L, x2: W, y1: y(v), y2: y(v), class: 'grid' }));
    const t = el('text', { x: L - 8, y: y(v) + 4, 'text-anchor': 'end', class: 'axis' }); t.textContent = v >= 1000 ? `${v / 1000}k` : v; svg.append(t);
  }
  const tip = h('div', { class: 'chart-tip', hidden: true });
  points.forEach((p, i) => {
    const x = L + i * bw + 2, w = Math.max(4, bw - 6), yy = y(p.value), hgt = H - B - yy;
    const g = el('g', { class: 'bar', tabindex: 0 });
    g.append(el('rect', { x: L + i * bw, y: T, width: bw, height: H - T - B, class: 'hit' }));
    if (p.value) g.append(el('path', { d: `M${x},${H - B} V${yy + 4} q0,-4 4,-4 h${w - 8} q4,0 4,4 V${H - B} Z`, class: 'mark', style: `--i:${i}` }));
    const lab = el('text', { x: x + w / 2, y: H - 8, 'text-anchor': 'middle', class: 'axis' }); lab.textContent = p.label.slice(5); g.append(lab);
    const showTip = () => { tip.hidden = false; tip.replaceChildren(h('b', {}, fmt(p.value)), h('span', {}, `${p.label} · ${p.note}`)); tip.style.left = `${Math.min(68, Math.max(32, ((x + w / 2) / W) * 100))}%`; };
    g.addEventListener('pointerenter', showTip); g.addEventListener('focus', showTip);
    g.addEventListener('pointerleave', () => { tip.hidden = true; }); g.addEventListener('blur', () => { tip.hidden = true; });
    svg.append(g);
  });
  return h('div', { class: 'chart' }, svg, tip);
}
const niceStep = (raw) => { const p = 10 ** Math.floor(Math.log10(raw || 1)); return [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw) || p * 10; };

async function adminQuestionsTab() {
  const d = await api('/api/admin/overview');
  const act = (q, action) => async (e) => {
    if (action === 'delete' && !confirm('Delete this AI question for everyone?')) return;
    busy(e.currentTarget, true);
    try { await api('/api/admin/question', { id: q.id, exam: q.exam, action }); viewAdmin('questions'); } catch (x) { alert(x.message); busy(e.currentTarget, false); }
  };
  return [
    h('div', { class: 'card hero' }, h('div', { class: 'stats' },
      [[d.users, 'users'], [d.activeWeek, 'active 7 days'], [d.roundsWeek, 'rounds 7 days'], [d.aiToday, 'AI calls today']].map(([n, t]) => h('div', { class: 'stat' }, h('b', {}, n), h('span', {}, t))))),
    h('h2', {}, 'Question bank'),
    h('div', { class: 'card' }, h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Exam', 'AI questions', 'Re-checked', 'Hidden'].map((t) => h('th', {}, t)))),
      h('tbody', {}, d.bank.map((b) => h('tr', {}, h('td', {}, b.exam), h('td', {}, b.n), h('td', {}, b.checked || 0), h('td', {}, b.hidden || 0))))))),
    h('h2', {}, `Review queue (${d.queue.length})`),
    d.queue.length ? d.queue.map((q) => h('div', { class: 'card' },
      h('div', { class: 'row' }, h('span', { class: 'tag' }, q.exam), q.status ? h('span', { class: `tag ${q.status === 'hidden' ? 'chip-bad' : 'chip-warn'}` }, q.status) : null,
        q.reports ? h('span', { class: 'tag chip-bad' }, `${q.reports} report${q.reports > 1 ? 's' : ''}`) : null, h('span', { class: 'tag' }, q.source)),
      h('p', { class: 'q' }, q.question),
      Object.entries(q.options).map(([k, t]) => h('div', { class: `opt ${q.correctAnswer.includes(k) ? 'right' : ''}` }, h('span', { class: 'key' }, k), h('span', {}, t))),
      q.rationale ? h('p', { class: 'why' }, h('b', {}, 'Rationale: '), q.rationale) : null,
      q.evidence ? h('blockquote', {}, q.evidence) : null,
      q.reasons ? h('p', {}, h('b', {}, 'Reports: '), q.reasons) : null,
      q.flag_note ? h('p', { class: 'muted' }, q.flag_note) : null,
      h('div', { class: 'row' }, h('button', { class: 'btn small', onclick: act(q, 'keep') }, 'Keep'), h('button', { class: 'btn small ghost', onclick: act(q, 'hide') }, 'Hide'),
        q.source === 'ai' ? h('button', { class: 'btn small ghost', onclick: act(q, 'delete') }, 'Delete') : null)))
      : h('div', { class: 'card' }, 'Nothing to review.')];
}

// ---------- Flashcards ----------
// Reviews made offline wait in localStorage and are sent when the connection returns.
const pending = () => JSON.parse(store.get('pending-reviews', '[]'));
function sendReview(r) {
  api('/api/cards/review', r).catch(() => store.set('pending-reviews', JSON.stringify(pending().concat(r).slice(-500))));
}
async function flushReviews() {
  const list = pending(); if (!list.length || !me) return;
  store.set('pending-reviews', '[]');
  for (const r of list) await api('/api/cards/review', r).catch(() => {});
}
addEventListener('online', flushReviews);
async function viewCards(examId, onlyMissed) {
  if (!examId) return viewPicker('cards');
  const { exam, cards } = await api(`/api/cards?exam=${encodeURIComponent(examId)}${onlyMissed ? '&only=missed' : ''}`);
  let i = 0, known = 0;
  const box = h('div');
  const next = async (knew) => {
    const c = cards[i];
    sendReview({ exam: examId, cardId: c.id, knew });
    if (knew) known++; else cards.push(c); // see it again this session
    i++; render('left');
  };
  function render(dir) {
    if (i >= cards.length) {
      if (cards.length) confetti();
      box.replaceChildren(h('section', { class: 'card hero pop owl-hero' }, owl(cards.length ? 'cheer' : 'idle', 96), h('h1', {}, cards.length ? 'All caught up' : 'Nothing due'),
        h('p', {}, onlyMissed ? 'No missed-concept cards are due. Do a practice round to find more gaps.' : 'Cards come back on a spaced schedule (1, 2, 4, 8, 16, 32 days).'),
        h('div', { class: 'row', style: 'margin-top:10px' }, h('a', { class: 'btn', href: `#/exam/${examId}` }, 'Practice now'), h('a', { class: 'btn ghost', href: '#/cards' }, 'Other exams'))));
      return;
    }
    const c = cards[i];
    let dragged = false;
    const flip = h('div', { class: `flip ${dir ? `slide-${dir}` : ''}`, role: 'button', tabindex: 0, 'aria-label': 'Flip card', onclick: () => { if (!dragged) turn(); }, onkeydown: (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); turn(); } } },
      h('div', { class: 'flip-inner' },
        h('div', { class: 'face front' }, h('small', {}, c.domain || 'Question'), h('div', {}, c.front), h('small', {}, 'Tap to flip, then swipe: right = knew it, left = again')),
        h('div', { class: 'face back', 'aria-hidden': 'true' }, h('small', {}, 'Answer'), h('div', {}, c.back))));
    const grades = h('div', { class: 'row', style: 'display:grid;grid-template-columns:1fr 1fr;gap:10px', hidden: true },
      h('button', { class: 'btn ghost', onclick: () => next(false) }, icon('x', 18), 'Again'),
      h('button', { class: 'btn', onclick: () => next(true) }, icon('check', 18), 'I knew it'));
    const reveal = h('button', { class: 'btn block soft', onclick: () => turn() }, 'Show answer');
    // After flipping, swipe right for "I knew it" or left for "Again"; the card follows the finger and flies off.
    let x0 = null, dx = 0;
    flip.addEventListener('pointerdown', (e) => { x0 = e.clientX; dx = 0; dragged = false; });
    flip.addEventListener('pointermove', (e) => {
      if (x0 === null || !flip.classList.contains('flipped')) return;
      dx = e.clientX - x0;
      if (Math.abs(dx) > 8) { dragged = true; flip.setPointerCapture?.(e.pointerId); }
      if (!dragged) return;
      flip.style.transition = 'none'; flip.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`;
      flip.dataset.swipe = dx > 40 ? 'knew' : dx < -40 ? 'again' : '';
    });
    const release = () => {
      if (x0 === null) return;
      x0 = null; flip.style.transition = '';
      if (Math.abs(dx) > 90) {
        const knew = dx > 0;
        flip.style.transform = `translateX(${knew ? 140 : -140}%) rotate(${knew ? 24 : -24}deg)`; flip.style.opacity = '0';
        setTimeout(() => next(knew), reduceMotion ? 0 : 260);
      } else { flip.style.transform = ''; flip.dataset.swipe = ''; }
      setTimeout(() => { dragged = false; }, 50);
    };
    flip.addEventListener('pointerup', release); flip.addEventListener('pointercancel', release);
    function turn() { flip.classList.toggle('flipped'); const open = flip.classList.contains('flipped'); flip.querySelector('.back').setAttribute('aria-hidden', String(!open)); grades.hidden = !open; reveal.hidden = open; }
    box.replaceChildren(
      h('div', { class: 'row between', style: 'font-size:14px;font-weight:600' }, h('span', {}, `Card ${Math.min(i + 1, cards.length)} of ${cards.length}`), h('span', { class: 'muted' }, `${known} known`)),
      bar(Math.round((100 * i) / cards.length)),
      h('div', { class: 'qmeta', style: 'margin-top:10px' }, h('span', { class: `tag ${c.kind === 'missed' ? 'chip-bad' : ''}` }, c.kind === 'missed' ? 'Missed in a round' : c.kind === 'new' ? 'New' : `Box ${c.box}`)),
      flip, reveal, grades);
  }
  show(h('a', { href: '#/cards', class: 'row', style: 'gap:4px;text-decoration:none;font-weight:600' }, icon('left', 18), 'Flashcards'),
    h('h1', {}, exam.name), h('p', { class: 'muted' }, onlyMissed ? 'Missed concepts only' : 'Tap the card to flip it, then rate yourself.'), box);
  render();
}

// ---------- Settings ----------
// Daily study reminder: only inside the Android app, which provides window.EudoraApp.
function reminderCard() {
  const app = window.EudoraApp;
  if (!app?.setReminder) return null;
  let cur = '';
  try { cur = app.getReminder(); } catch {}
  const time = h('input', { id: 'rem-time', type: 'time', value: cur || '19:00' });
  const status = h('small', { class: 'muted', 'aria-live': 'polite' }, cur ? `On, every day at ${cur}` : 'Off');
  const on = h('input', { type: 'checkbox', id: 'rem-on', checked: !!cur, role: 'switch' });
  const apply = () => {
    if (on.checked) {
      const [hh, mm] = (time.value || '19:00').split(':').map(Number);
      status.textContent = app.setReminder(hh, mm) ? `On, every day at ${time.value}` : 'Could not set the reminder';
    } else { app.cancelReminder(); status.textContent = 'Off'; }
  };
  on.addEventListener('change', apply); time.addEventListener('change', () => { if (on.checked) apply(); });
  return h('div', { class: 'card' }, h('h3', {}, icon('clock', 18), ' Daily study reminder'),
    h('p', { class: 'muted', style: 'margin-top:0' }, 'A notification each day to do one lesson and your due flashcards.'),
    h('label', { class: 'learn-toggle', for: 'rem-on' }, on, h('span', {}, 'Remind me every day')),
    h('div', { class: 'row' }, h('label', { for: 'rem-time', style: 'margin:0' }, 'Time'), time), status);
}

function viewSettings() {
  const cur = store.get('theme', '') || 'auto';
  const sw = h('div', { class: 'swatches stagger' });
  sw.append(...THEMES.map(([id, name, bg]) => h('button', { class: 'swatch', 'data-id': id, 'aria-pressed': String(cur === id), onclick: () => {
    const run = () => setTheme(id);
    if (document.startViewTransition && !reduceMotion) {
      const b = sw.querySelector(`[data-id="${id}"]`).getBoundingClientRect();
      document.documentElement.style.setProperty('--vx', `${b.left + b.width / 2}px`); document.documentElement.style.setProperty('--vy', `${b.top + b.height / 2}px`);
      const t = document.startViewTransition(run); t.ready.catch(() => {}); t.finished.catch(() => {});
    } else run();
    sw.querySelectorAll('.swatch').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === id)));
  } }, h('span', { class: 'dot', style: `background:${bg}` }), name)));
  show(h('h1', {}, 'Settings'),
    h('div', { class: 'card' }, h('h3', {}, 'Theme'), h('p', { class: 'muted' }, 'Auto follows your phone or computer. Sunrise/sunset is light from 6:00 to 18:00 and dark at night.'), sw),
    h('div', { class: 'card' }, h('h3', {}, 'Account'),
      h('div', { class: 'list' }, h('div', { class: 'li' }, h('span', {}, 'Signed in as'), h('b', {}, me.name)),
        h('div', { class: 'li' }, h('span', {}, 'Theory default'), h('b', {}, store.get('theoryMode', 'simple') === 'simple' ? 'Simple' : 'Full notes'))),
      h('button', { class: 'btn ghost block', style: 'margin-top:12px', onclick: logout }, icon('out', 18), 'Sign out')),
    reminderCard(),
    avatarPicker(),
    pushCard(),
    h('a', { class: 'btn soft block', href: '#/redeem', style: 'margin-bottom:12px' }, icon('key', 18), 'Redeem an access key'),
    h('a', { class: 'btn soft block', href: '#/leaderboard', style: 'margin-bottom:12px' }, icon('trophy', 18), 'Weekly leaderboard'),
    h('a', { class: 'btn soft block', href: '#/saved', style: 'margin-bottom:12px' }, icon('star', 18), 'Saved questions'),
    h('a', { class: 'btn soft block', href: '#/badges', style: 'margin-bottom:12px' }, icon('medal', 18), 'Badge showcase'),
    h('div', { class: 'card', style: 'margin-bottom:12px' }, h('b', {}, 'Text size'),
      h('div', { class: 'seg', role: 'radiogroup', style: 'margin:8px 0 0' }, [['s', 'Small'], ['m', 'Normal'], ['l', 'Large'], ['xl', 'Extra large']].map(([v, t]) =>
        h('a', { href: '#', role: 'radio', 'aria-checked': String((store.get('textSize', 'm')) === v), 'aria-current': store.get('textSize', 'm') === v ? 'page' : null,
          onclick: (e) => { e.preventDefault(); setTextSize(v); e.currentTarget.parentNode.querySelectorAll('a').forEach((a) => { const on = a === e.currentTarget; a.setAttribute('aria-current', on ? 'page' : ''); a.setAttribute('aria-checked', String(on)); }); } }, t)))),
    settingSwitch('sounds', 'Sound effects', 'Soft tones for right and wrong answers, level-ups, badges and results. Off by default.'),
    settingSwitch('haptics', 'Vibration', 'A tap on your phone for each answer (Android).'),
    h('label', { class: 'switch-row card', style: 'margin-bottom:12px' }, h('span', {}, h('b', {}, 'Show me on leaderboards'), h('small', { class: 'muted' }, 'Others see your name and weekly XP only.')),
      h('input', { type: 'checkbox', role: 'switch', checked: !me.hideLeaderboard, onchange: async (e) => {
        const sw = e.target; sw.disabled = true;
        try { await api('/api/settings', { hideLeaderboard: !sw.checked }); me.hideLeaderboard = !sw.checked; } catch (x) { alert(x.message); sw.checked = !sw.checked; }
        sw.disabled = false;
      } })),
    me.isAdmin ? h('a', { class: 'btn soft block', href: '#/admin', style: 'margin-bottom:16px' }, icon('shield', 18), 'Admin: keys, sales and question review') : null,
    h('div', { class: 'card' }, h('h3', {}, 'About'), h('p', { class: 'muted', style: 'margin:0' }, 'Eudora Exam Prep by Eudora Technology. Notes and questions are written from official course material and documentation; they are study aids, not official exam content.')));
}

// ---------- Batch 6: study extras ----------
// Small helpers shared by the extras below.
const readJson = (k, d) => { try { return JSON.parse(store.get(k, '') || 'null') ?? d; } catch { return d; } };
const getMeta = (id) => readJson(`rmeta-${id}`, {});
const mondayKey = () => { const m = new Date(); m.setHours(0, 0, 0, 0); m.setDate(m.getDate() - ((m.getDay() + 6) % 7)); return isoDay(new Date(m.getTime() - m.getTimezoneOffset() * 60_000)); };
// Answers per hour of the day, logged in this browser when a question is first answered.
function logHour() {
  const a = readJson('studyHours', []), hr = new Date().getHours();
  store.set('studyHours', JSON.stringify(Array.from({ length: 24 }, (_, i) => (a[i] || 0) + (i === hr ? 1 : 0))));
}
function toast(text, ic = 'check') {
  document.querySelector('.toast')?.remove();
  const t = h('div', { class: 'toast', role: 'status' }, icon(ic, 18), h('span', {}, text));
  document.body.append(t); setTimeout(() => t.classList.add('out'), 3000); setTimeout(() => t.remove(), 3500);
}
// Horizontal bar that grows with a transform (scaleX), never width.
const hbar = (pct, cls = '') => h('div', { class: `hbar ${cls}`, role: 'img', 'aria-label': `${pct}%` }, h('i', { style: `--s:${Math.max(0, Math.min(100, pct)) / 100}` }));

// Service icon chips from the Lab agent's icons.js (optional module: no chips if it is missing).
let iconsMod;
let svcOn = false;
const loadIcons = () => (iconsMod ??= import('./icons.js').catch(() => null));
// icons.js is our own static module: its SVG strings are parsed here, never server text. Only an <svg> root is kept.
const svgFrom = (str) => {
  const t = document.createElement('template'); t.innerHTML = String(str || '').trim();
  const el = t.content.firstElementChild;
  if (!el || el.tagName.toLowerCase() !== 'svg') return null;
  el.querySelectorAll('script, foreignObject').forEach((x) => x.remove());
  el.setAttribute('aria-hidden', 'true'); return el;
};
function serviceChips(text) {
  if (!svcOn) return null;
  const box = h('div', { class: 'svc-chips', role: 'list', 'aria-label': 'Cloud services mentioned' });
  loadIcons().then((m) => {
    const list = (m?.serviceIcons?.(text) || []).slice(0, 8);
    if (!list.length) return box.remove();
    box.replaceChildren(...list.map((x, i) => h('span', { class: 'svc-chip', role: 'listitem', style: `--i:${i}` }, svgFrom(x.svg), x.label || x.name)));
  }).catch(() => box.remove());
  return box;
}

// Answer elimination: long-press (touch) or right-click an option to cross it out. Not sent to the server.
function strikeGesture(lab, toggle) {
  let timer = 0, firedAt = 0;
  lab.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') timer = setTimeout(() => { firedAt = Date.now(); toggle(); navigator.vibrate?.(15); }, 550); });
  ['pointerup', 'pointerleave', 'pointercancel', 'pointermove'].forEach((ev) => lab.addEventListener(ev, (e) => { if (ev !== 'pointermove' || Math.abs(e.movementX) + Math.abs(e.movementY) > 6) clearTimeout(timer); }));
  lab.addEventListener('contextmenu', (e) => { e.preventDefault(); if (Date.now() - firedAt > 800) toggle(); });
  lab.addEventListener('click', (e) => { if (Date.now() - firedAt < 600) e.preventDefault(); }, true); // the long press is not a pick
}
// Confidence per answer (Sure / Unsure / Guess), kept in this browser for the calibration chart.
const CONF = [['sure', 'Sure'], ['unsure', 'Unsure'], ['guess', 'Guess']];
function confidencePicker(q, meta, save, onPick) {
  const box = h('div', { class: 'conf', role: 'group', 'aria-label': 'How sure are you?' }, h('small', { class: 'muted' }, 'How sure?'));
  const paint = () => box.querySelectorAll('.conf-btn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === meta.c[q.id])));
  box.append(...CONF.map(([k, t]) => h('button', { type: 'button', class: `conf-btn c-${k}`, 'data-k': k, onclick: () => {
    if (meta.c[q.id] === k) delete meta.c[q.id]; else meta.c[q.id] = k;
    save(); paint(); onPick?.(meta.c[q.id]);
  } }, t)));
  paint();
  return box;
}

// After a round: the mistake journal, this week's domain tallies and the calibration totals (each round counted once).
function recordRound(r, res, fresh) {
  const missedIds = new Set(res.missed.map((m) => m.id));
  const inRound = new Set(r.questions.map((q) => q.id));
  let log = readJson('mistakes', []).filter((m) => !(inRound.has(m.id) && !missedIds.has(m.id))); // answered right since: resolved
  const opt = (m, keys) => keys.map((k) => `${k}. ${m.options[k] ?? ''}`);
  for (const m of res.missed) {
    log = log.filter((x) => x.id !== m.id);
    log.unshift({ id: m.id, exam: r.exam, examName: r.examName, domain: m.domain, q: m.question, right: opt(m, m.correctAnswer), your: opt(m, m.yourAnswer), why: String(m.rationale || '').slice(0, 700), at: Date.now() });
  }
  store.set('mistakes', JSON.stringify(log.slice(0, 200)));
  if (!fresh || store.get(`logged-${r.id}`, '')) return;
  store.set(`logged-${r.id}`, '1');
  const wk = `wk-${mondayKey()}`, w = readJson(wk, {});
  for (const b of res.breakdown) { const x = (w[b.domain] ||= [0, 0]); x[0] += b.correct; x[1] += b.total; }
  store.set(wk, JSON.stringify(w));
  const cal = readJson('calib', {});
  for (const [qid, c] of Object.entries(getMeta(r.id).c || {})) { const x = (cal[c] ||= [0, 0]); x[1]++; if (!missedIds.has(qid)) x[0]++; }
  store.set('calib', JSON.stringify(cal));
}

// ---------- Result charts: domain donut, time per question, confidence calibration ----------
function resultCharts(r, res) {
  const missedIds = new Set(res.missed.map((m) => m.id));
  return h('div', { class: 'result-charts' }, domainDonut(res), timeStrip(r, getMeta(r.id), missedIds), calibChart(getMeta(r.id), missedIds));
}
// One ring, one arc per domain sized by its questions; the solid part is what was right. Status is also written out.
function domainDonut(res) {
  const ds = res.breakdown.filter((b) => b.total);
  if (!ds.length) return null;
  const total = ds.reduce((s, b) => s + b.total, 0), R = 42, C = 2 * Math.PI * R, gap = ds.length > 1 ? 1.2 : 0;
  const s = svgEl('svg', { viewBox: '0 0 100 100', class: 'donut', role: 'img', 'aria-label': `Score by domain: ${ds.map((b) => `${b.domain} ${b.correct} of ${b.total}`).join('; ')}` });
  s.append(svgEl('circle', { cx: 50, cy: 50, r: R, class: 'donut-track' }));
  let at = 0;
  ds.forEach((b, i) => {
    const len = (C * b.total) / total, good = (len - gap) * (b.correct / b.total);
    const st = b.status === 'Strong' ? 'ok' : b.status === 'Weak' ? 'bad' : 'warn';
    const seg = svgEl('circle', { cx: 50, cy: 50, r: R, class: `donut-seg st-${st}`, 'stroke-dasharray': `${Math.max(0, good)} ${C}`, transform: `rotate(${-90 + (360 * at) / C} 50 50)`, style: `--len:${good};--i:${i}` });
    const rest = svgEl('circle', { cx: 50, cy: 50, r: R, class: 'donut-rest', 'stroke-dasharray': `${Math.max(0, len - gap - good)} ${C}`, transform: `rotate(${-90 + (360 * (at + good)) / C} 50 50)` });
    const tip = svgEl('title'); tip.textContent = `${b.domain}: ${b.correct}/${b.total} (${b.pct}%) · ${b.status}`;
    seg.append(tip); s.append(rest, seg); at += len;
  });
  const t = svgEl('text', { x: 50, y: 47, 'text-anchor': 'middle', class: 'donut-num' }); t.textContent = `${res.pct}%`;
  const t2 = svgEl('text', { x: 50, y: 61, 'text-anchor': 'middle', class: 'donut-sub' }); t2.textContent = 'overall';
  s.append(t, t2);
  return h('div', { class: 'card chart-card' }, h('h3', {}, icon('chart', 18), ' Score by domain'),
    h('div', { class: 'donut-wrap' }, s, h('ul', { class: 'legend stagger' }, ds.map((b) => {
      const st = b.status === 'Strong' ? 'ok' : b.status === 'Weak' ? 'bad' : 'warn';
      return h('li', {}, h('i', { class: `sw st-${st}`, 'aria-hidden': 'true' }), h('span', { class: 'lg-name' }, b.domain), h('b', {}, `${b.correct}/${b.total}`), h('small', { class: `tag chip-${st}` }, b.status));
    }))),
    h('p', { class: 'muted chart-note' }, 'Each arc is one domain, sized by its questions; the solid part is what you got right.'));
}
// Seconds per question (timed in this browser). The slowest two are highlighted; wrong ones are marked under the bar.
function timeStrip(r, meta, missedIds) {
  const secs = r.questions.map((q) => Math.round((meta.t?.[q.id] || 0) / 1000));
  if (secs.filter(Boolean).length < 2) return null;
  const n = secs.length, max = Math.max(...secs), step = 24, H = 70, avg = Math.round(secs.reduce((a, b) => a + b, 0) / n);
  const slow = secs.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).slice(0, 2).filter(([v]) => v > avg).map(([, i]) => i);
  const s = svgEl('svg', { viewBox: `0 0 ${n * step} ${H + 30}`, class: 'tstrip', role: 'img', 'aria-label': `Seconds per question: ${secs.map((v, i) => `Q${i + 1} ${v}s`).join(', ')}` });
  s.append(svgEl('line', { x1: 0, x2: n * step, y1: H, y2: H, class: 'axis' }));
  const avgY = H - (H - 12) * (avg / max);
  s.append(svgEl('line', { x1: 0, x2: n * step, y1: avgY, y2: avgY, class: 'avg-line' }));
  secs.forEach((v, i) => {
    const bh = Math.max(2, (H - 12) * (v / max)), wrong = missedIds.has(r.questions[i].id);
    const rect = svgEl('rect', { x: i * step + 4, y: H - bh, width: step - 8, height: bh, rx: 4, class: `tbar ${slow.includes(i) ? 'slow' : ''}`, style: `--i:${i}` });
    const tip = svgEl('title'); tip.textContent = `Question ${i + 1}: ${v} s${wrong ? ', wrong' : ', right'}`; rect.append(tip);
    const lab = svgEl('text', { x: i * step + step / 2, y: H + 14, 'text-anchor': 'middle', class: `tlab ${wrong ? 'wrong' : ''}` }); lab.textContent = wrong ? `${i + 1}✕` : i + 1;
    s.append(rect, lab);
    if (slow.includes(i)) { const vl = svgEl('text', { x: i * step + step / 2, y: H - bh - 4, 'text-anchor': 'middle', class: 'tval' }); vl.textContent = `${v}s`; s.append(vl); }
  });
  return h('div', { class: 'card chart-card' }, h('h3', {}, icon('clock', 18), ' Time per question'), s,
    h('p', { class: 'muted chart-note' }, `Average ${avg} s per question (dashed line).${slow.length ? ` Slowest: ${slow.map((i) => `Q${i + 1} (${secs[i]} s)`).join(', ')}.` : ''} Numbers with ✕ were wrong.`));
}
function calibChart(meta, missedIds) {
  const round = {};
  for (const [qid, c] of Object.entries(meta.c || {})) { const x = (round[c] ||= [0, 0]); x[1]++; if (!missedIds.has(qid)) x[0]++; }
  const all = readJson('calib', {});
  if (!Object.keys(round).length && !Object.keys(all).length) return h('div', { class: 'card chart-card' }, h('h3', {}, icon('target', 18), ' Confidence check'),
    h('p', { class: 'muted', style: 'margin:0' }, 'Tap Sure, Unsure or Guess on each question next round, and this chart shows how well your confidence matches your results.'));
  const row = (k, t, d) => { const [ok, n] = d[k] || [0, 0], pct = n ? Math.round((100 * ok) / n) : 0; return n ? h('div', { class: 'cal-row' }, h('span', {}, t), hbar(pct, `c-${k}`), h('b', {}, `${pct}%`), h('small', { class: 'muted' }, `${ok}/${n}`)) : null; };
  const sure = all.sure ? Math.round((100 * all.sure[0]) / all.sure[1]) : null, guess = all.guess ? Math.round((100 * all.guess[0]) / all.guess[1]) : null;
  const tip = sure !== null && all.sure[1] >= 5 && sure < 70 ? 'You are often wrong when you feel sure: slow down and read every option.'
    : guess !== null && all.guess[1] >= 5 && guess >= 60 ? 'Your guesses are mostly right: you know more than you think.'
    : sure !== null && all.sure[1] >= 5 && sure >= 85 ? 'Well calibrated: when you are sure, you are right.' : 'Accuracy for each confidence level. Well calibrated means Sure > Unsure > Guess.';
  return h('div', { class: 'card chart-card' }, h('h3', {}, icon('target', 18), ' Confidence check'),
    Object.keys(round).length ? [h('small', { class: 'muted' }, 'This round'), CONF.map(([k, t]) => row(k, t, round))] : null,
    Object.keys(all).length ? [h('small', { class: 'muted', style: 'display:block;margin-top:8px' }, 'All rounds on this device'), CONF.map(([k, t]) => row(k, t, all))] : null,
    h('p', { class: 'muted chart-note' }, tip));
}

// ---------- Mistake journal (#/mistakes): misses from results on this device, grouped by exam and domain ----------
async function viewMistakes() {
  const log = readJson('mistakes', []);
  const hero = h('section', { class: 'card hero has-photo', style: '--photo:url(/img/focus.jpg)', 'data-art': 'grid' }, h('h1', {}, 'Mistake journal'),
    h('p', {}, log.length ? `${log.length} question${log.length === 1 ? '' : 's'} to fix. A question leaves the journal when you get it right in a later round.` : 'Questions you miss land here, grouped by domain.'));
  if (!log.length) return show(hero, emptyState('cheer', 'No mistakes logged', 'Finish a practice round and every question you miss will wait here with the right answer and why.', h('a', { class: 'btn', href: '#/' }, 'Pick an exam')));
  const byExam = {};
  for (const m of log) ((byExam[m.exam] ||= { name: m.examName, domains: {} }).domains[m.domain] ||= []).push(m);
  const msg = h('div', { 'aria-live': 'polite' });
  const retry = (exam) => async (e) => {
    busy(e.currentTarget, true);
    try { const r = await api('/api/rounds', { exam, mode: 'missed' }); location.hash = `#/round/${r.id}`; } catch (x) { msg.replaceChildren(err(x.message)); busy(e.currentTarget, false); }
  };
  const drop = (id, el) => { store.set('mistakes', JSON.stringify(readJson('mistakes', []).filter((m) => m.id !== id))); el.classList.add('gone'); setTimeout(() => (readJson('mistakes', []).length ? el.remove() : viewMistakes()), reduceMotion ? 0 : 280); };
  show(hero, msg, Object.entries(byExam).map(([exam, x]) => {
    const n = Object.values(x.domains).reduce((s, l) => s + l.length, 0);
    return h('section', { class: 'mistake-exam' },
      h('div', { class: 'row between' }, h('h2', {}, x.name), h('button', { class: 'btn small', onclick: retry(exam) }, icon('target', 16), `Retry these (${n})`)),
      Object.entries(x.domains).sort((a, b) => b[1].length - a[1].length).map(([dom, list], di) => h('details', { class: 'card mistake-dom', open: di === 0 },
        h('summary', {}, h('b', {}, dom), h('span', { class: 'tag chip-bad' }, `${list.length} missed`)),
        h('ul', { class: 'mistake-list stagger' }, list.map((m) => {
          const li = h('li', {}, h('p', { class: 'q' }, m.q),
            m.your.length ? h('div', { class: 'opt wrong' }, h('span', { class: 'key' }, icon('x', 14)), h('span', {}, `Your answer: ${m.your.join('; ')}`)) : h('div', { class: 'muted' }, 'Not answered'),
            h('div', { class: 'opt right' }, h('span', { class: 'key' }, icon('check', 14)), h('span', {}, `Right answer: ${m.right.join('; ')}`)),
            m.why ? h('p', { class: 'why' }, m.why) : null,
            h('div', { class: 'row', style: 'justify-content:space-between' }, h('small', { class: 'muted' }, new Date(m.at).toLocaleDateString()),
              h('button', { class: 'btn small ghost', onclick: (e) => drop(m.id, e.currentTarget.closest('li')) }, icon('check', 16), 'Got it now')));
          return li;
        })))));
  }));
}

// ---------- Badge showcase (#/badges) ----------
async function viewBadges() {
  const exams = await getExams(true);
  const answered = exams.reduce((s, e) => s + e.answered, 0), rounds = exams.reduce((s, e) => s + e.rounds, 0);
  const list = badgeList({ answered, rounds, streak: examsStreak, lessons: lessonsDone });
  const seen = new Set(readJson('badgesSeen', []));
  const got = list.filter(([, , , have, need]) => have >= need);
  const fresh = got.filter(([, t]) => !seen.has(t));
  store.set('badgesSeen', JSON.stringify(got.map(([, t]) => t)));
  const shields = streakShields(examsStreak);
  show(h('section', { class: 'card hero has-photo', style: '--photo:url(/img/mastery.jpg)', 'data-art': 'orbit' },
    h('div', { class: 'row between', style: 'flex-wrap:nowrap' }, h('div', {}, h('h1', {}, 'Badges'), h('p', { style: 'margin:0' }, countUp(got.length), ` of ${list.length} earned`),
      shields ? h('p', { class: 'shield-chip', style: 'margin-top:8px' }, icon('shield', 14), ` ${shields} streak shield${shields > 1 ? 's' : ''} (one per 7-day run, up to 2)`) : null),
      ring(Math.round((100 * got.length) / list.length), { label: `${got.length}/${list.length}` }))),
    h('div', { class: 'badge-grid', role: 'list' }, list.map(([ic, t, how, have, need], i) => {
      const ok = have >= need, isNew = fresh.some(([, ft]) => ft === t);
      return h('div', { class: `badge-tile ${ok ? 'got' : 'locked'} ${isNew ? 'unlock' : ''}`, role: 'listitem', style: `--i:${i}`, 'aria-label': `${t}: ${ok ? 'earned' : `locked, ${Math.min(have, need)} of ${need}`}. ${how}` },
        h('div', { class: 'medal-wrap' }, medal(ic, ok), ok ? null : h('span', { class: 'lock-ico' }, icon('lock', 16))),
        h('b', {}, ok ? t : t), h('small', { class: 'muted' }, how),
        ok ? h('small', { class: 'tag chip-ok' }, isNew ? 'New!' : 'Earned') : h('div', { class: 'mini-prog' }, hbar(Math.round((100 * Math.min(have, need)) / need)), h('small', { class: 'muted' }, `${Math.min(have, need)}/${need}`)));
    })));
  if (fresh.length && seen.size) { setTimeout(() => { confetti(); sfx('badge'); }, 500); }
}

// ---------- Lab (#/lab, #/lab/<sub>): public/lab.js from the Lab agent, loaded on demand ----------
async function viewLabRoute(sub) {
  const mod = await import('./lab.js').catch(() => null);
  if (!mod?.viewLab) return show(h('a', { href: '#/', class: 'row', style: 'gap:4px;text-decoration:none;font-weight:600' }, icon('left', 18), 'Home'),
    emptyState('think', 'The Lab is getting ready', 'Hands-on cloud labs are on their way. Check back after the next update.', h('a', { class: 'btn', href: '#/' }, 'Go home')));
  clearTimeout(skeletonTimer);
  await show(h('div', { class: 'lab-root' }));
  const main = app.querySelector('.lab-root') || app;
  return mod.viewLab(main, sub, { api, h, me });
}

// ---------- Question of the day: one blitz item per day (picked once, kept for the day), 3D flip to reveal ----------
function qotdCard(exams) {
  const today = isoDay(new Date()), box = h('div', { class: 'qotd-slot' });
  const list = exams.filter((e) => !e.locked).sort((a, b) => a.id.localeCompare(b.id));
  if (!list.length) return null;
  const paint = (it) => {
    const flip = h('div', { class: 'flip qotd', role: 'button', tabindex: 0, 'aria-label': 'Question of the day. Tap to reveal the answer.', onclick: () => turn(), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); turn(); } } },
      h('div', { class: 'flip-inner' },
        h('div', { class: 'face front' }, h('small', {}, icon('bulb', 14), ' Question of the day · ', it.name), h('div', { class: 'qotd-q' }, it.q),
          h('div', { class: 'claim' }, h('small', {}, 'Is this the right answer?'), h('b', {}, it.claim)), h('small', {}, 'Tap to reveal')),
        h('div', { class: 'face back', 'aria-hidden': 'true' }, h('small', {}, 'Answer'),
          h('div', { class: 'qotd-a' }, h('b', { class: it.truth ? 'ok-ink' : 'bad-ink' }, it.truth ? 'True' : 'False'), it.truth ? ' That answer is right.' : ` The right answer: ${it.why}`),
          h('a', { class: 'btn small', href: `#/exam/${it.exam}`, onclick: (e) => e.stopPropagation() }, 'Practise this exam'))));
    const turn = () => { flip.classList.toggle('flipped'); const open = flip.classList.contains('flipped'); flip.querySelector('.back').setAttribute('aria-hidden', String(!open)); flip.querySelector('.front').setAttribute('aria-hidden', String(open)); if (open) feel(true); };
    box.replaceChildren(flip);
  };
  const saved = readJson('qotd', null);
  if (saved?.date === today && list.some((e) => e.id === saved.exam)) { paint(saved); return box; }
  // Deterministic per date: the exam is picked from the date, the item is the first in a date-seeded order.
  const rnd = seeded(today), pool = list.filter((e) => e.answered).length ? list.filter((e) => e.answered) : list;
  const first = Math.floor(rnd() * pool.length), tries = [...pool.slice(first), ...pool.slice(0, first)].slice(0, 3);
  (async () => {
    for (const exam of tries) {
      const d = await api(`/api/blitz?exam=${encodeURIComponent(exam.id)}`).catch(() => null); // exams with a small bank answer 400
      if (!d?.items?.length) continue;
      const items = d.items.slice().sort((a, b) => (a.q + a.claim).localeCompare(b.q + b.claim));
      const it = items[Math.floor(rnd() * items.length)];
      const q = { date: today, exam: exam.id, name: d.name || exam.name, q: it.q, claim: it.claim, truth: it.truth, why: it.why };
      store.set('qotd', JSON.stringify(q)); return paint(q);
    }
    box.remove();
  })();
  return box;
}

// ---------- PWA install card (beforeinstallprompt), dismissible ----------
let installEvt = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; const slot = document.querySelector('.install-slot'); if (slot) slot.replaceChildren(installCard() || ''); });
addEventListener('appinstalled', () => { installEvt = null; document.querySelector('.install-card')?.remove(); toast('Installed. Find Exam Prep on your home screen.'); });
const installSlot = () => h('div', { class: 'install-slot' }, installCard());
function installCard() {
  if (!installEvt || store.get('installDismissed', '')) return null;
  const card = h('div', { class: 'card install-card pop' }, h('span', { class: 'tile-ico' }, icon('download', 22)),
    h('div', { style: 'flex:1;min-width:0' }, h('b', { style: 'display:block' }, 'Install Exam Prep'), h('small', { class: 'muted' }, 'Opens like an app, works offline for saved notes and cards.')),
    h('div', { class: 'row', style: 'gap:6px' },
      h('button', { class: 'btn small', onclick: async () => { const ev = installEvt; installEvt = null; ev?.prompt(); const c = await ev?.userChoice.catch(() => null); if (c?.outcome === 'accepted' || !installEvt) card.remove(); } }, 'Install'),
      h('button', { class: 'btn small ghost', 'aria-label': 'Not now', onclick: () => { store.set('installDismissed', '1'); card.classList.add('gone'); setTimeout(() => card.remove(), 300); } }, icon('x', 16))));
  return card;
}

// ---------- Offline banner and back-online toast ----------
function netBanner() {
  let b = document.querySelector('.net-banner');
  if (navigator.onLine) { b?.remove(); return; }
  const n = pending().length;
  if (!b) { b = h('div', { class: 'net-banner', role: 'status' }); document.body.append(b); }
  b.replaceChildren(icon('wifioff', 18), h('span', {}, 'You are offline. ', n ? `${n} card review${n === 1 ? '' : 's'} waiting to sync.` : 'Saved notes and cards still work.'));
}
addEventListener('offline', netBanner);
addEventListener('online', () => { const n = pending().length; netBanner(); toast(n ? `Back online. Syncing ${n} review${n === 1 ? '' : 's'}…` : 'Back online', 'check'); });
setTimeout(netBanner, 300);

// ---------- Onboarding slides (first sign-in, before the tour) ----------
const ONBOARD = [['/img/onboard1.jpg', 'route', 'Learn in small steps', 'Short visual lessons and simple notes for each exam domain.'],
  ['/img/onboard2.jpg', 'target', 'Practise like the real exam', 'Scenario rounds, mock exams with a timer, and strict grading by domain.'],
  ['/img/onboard3.jpg', 'flame', 'Keep it going', 'Daily challenges, streaks, flashcards and a study coach keep you on track.']];
function onboarding(done) {
  let i = 0;
  const finish = () => { store.set('onboarded', '1'); box.remove(); done?.(); };
  const slide = h('div', { class: 'onb-slide' });
  const box = h('div', { class: 'levelup onboard', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Welcome' }, h('div', { class: 'levelup-card onb-card' }, slide));
  const paint = () => {
    const [img, ic, t, txt] = ONBOARD[i], last = i === ONBOARD.length - 1;
    slide.replaceChildren(h('div', { class: 'onb-photo has-photo', style: `--photo:url(${img})` }, icon(ic, 40)),
      h('h2', {}, t), h('p', { class: 'muted' }, txt),
      h('div', { class: 'onb-dots', 'aria-hidden': 'true' }, ONBOARD.map((_, j) => h('i', { class: j === i ? 'on' : '' }))),
      h('div', { class: 'row between' }, h('button', { class: 'btn ghost small', onclick: finish }, 'Skip'),
        h('button', { class: 'btn', onclick: () => { if (last) finish(); else { i++; paint(); } } }, last ? 'Start' : 'Next', icon('right', 18))));
    slide.classList.remove('slide-left'); void slide.offsetWidth; slide.classList.add('slide-left');
    slide.querySelector('.btn:not(.ghost)').focus();
  };
  document.body.append(box); paint();
  addEventListener('hashchange', () => { if (box.isConnected) { store.set('onboarded', '1'); box.remove(); } }, { once: true });
}

// ---------- Command palette (Ctrl/Cmd+K) ----------
let paletteChapters = null;
async function palette() {
  if (!me || document.querySelector('.cmdk')) return;
  const input = h('input', { type: 'text', placeholder: 'Jump to an exam, chapter, page or action', 'aria-label': 'Search commands', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'cmdk-list', 'aria-autocomplete': 'list', autocomplete: 'off', spellcheck: 'false' });
  const list = h('ul', { id: 'cmdk-list', role: 'listbox', 'aria-label': 'Results' });
  const dlg = h('dialog', { class: 'cmdk', 'aria-label': 'Command palette' }, h('div', { class: 'cmdk-in' }, icon('search', 20), input, h('kbd', {}, 'Esc')), list);
  const go = (hash) => () => { location.hash = hash; };
  const items = [
    ...[['home', 'Home', '#/'], ['book', 'Theory', '#/theory'], ['lab', 'Cloud Lab', '#/lab'], ['cards', 'Flashcards', '#/cards'], ['star', 'Saved questions', '#/saved'], ['pen', 'Mistake journal', '#/mistakes'],
      ['medal', 'Badges', '#/badges'], ['trophy', 'Leaderboard', '#/leaderboard'], ['users', 'Study groups', '#/groups'], ['bulb', 'Study coach', '#/coach'], ['bell', 'Notifications', '#/inbox'],
      ['search', 'Search the notes', '#/search'], ['key', 'Redeem an access key', '#/redeem'], ['gear', 'Settings', '#/settings']].map(([ic, t, href]) => ({ icon: ic, text: t, group: 'Page', go: go(href) })),
    ...(examsCache || []).filter((e) => !e.locked).flatMap((e) => [
      { icon: 'play', text: `Practise ${e.name}`, group: 'Exam', go: go(`#/exam/${e.id}`) },
      e.theory ? { icon: 'route', text: `Learn ${e.name}`, group: 'Exam', go: go(`#/learn/${e.id}`) } : null,
      { icon: 'cards', text: `Flashcards: ${e.name}`, group: 'Exam', go: go(`#/cards/${e.id}`) },
      { icon: 'bolt', text: `Blitz: ${e.name}`, group: 'Exam', go: go(`#/blitz/${e.id}`) }]).filter(Boolean),
    { icon: 'clock', text: 'Start or stop the pomodoro timer', group: 'Action', go: toggleFocus },
    { icon: 'spark', text: 'Quick quiz (one true or false question)', group: 'Action', go: quickQuiz },
    ...THEMES.map(([id, name]) => ({ icon: id === 'dark' || id === 'midnight' ? 'moon' : id === 'sun' ? 'sun' : 'palette', text: `Theme: ${name}`, group: 'Action', go: () => setTheme(id) })),
    { icon: 'out', text: 'Sign out', group: 'Action', go: logout },
  ];
  let sel = 0, shown = [];
  const paint = () => {
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    shown = [...items, ...(paletteChapters || [])].filter((it) => words.every((w) => `${it.text} ${it.group}`.toLowerCase().includes(w))).slice(0, 50);
    sel = Math.min(sel, Math.max(0, shown.length - 1));
    list.replaceChildren(...(shown.length ? shown.map((it, i) => h('li', { role: 'option', id: `cmdk-${i}`, 'aria-selected': String(i === sel), onclick: () => run(it), onpointermove: () => { if (sel !== i) { sel = i; mark(); } } },
      icon(it.icon, 18), h('span', {}, it.text), h('small', {}, it.group))) : [h('li', { class: 'cmdk-empty' }, 'No matches. Try an exam name or "theme".')]));
    mark();
  };
  const mark = () => { list.querySelectorAll('[role=option]').forEach((li, i) => li.setAttribute('aria-selected', String(i === sel))); input.setAttribute('aria-activedescendant', shown.length ? `cmdk-${sel}` : ''); list.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }); };
  const run = (it) => { dlg.close(); it.go(); };
  input.addEventListener('input', () => { sel = 0; paint(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { sel = (sel + 1) % Math.max(1, shown.length); mark(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { sel = (sel - 1 + shown.length) % Math.max(1, shown.length); mark(); e.preventDefault(); }
    else if (e.key === 'Enter' && shown[sel]) { e.preventDefault(); run(shown[sel]); }
  });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg); dlg.showModal(); input.focus(); paint();
  // Theory chapters: fetched once per session for the exams that have notes.
  if (!paletteChapters) {
    const exams = (examsCache || await getExams().catch(() => [])).filter((e) => !e.locked && e.theory);
    const lists = await Promise.all(exams.map((e) => api(`/api/theory?exam=${encodeURIComponent(e.id)}`).then((l) => [e, l.chapters]).catch(() => [e, []])));
    paletteChapters = lists.flatMap(([e, chs]) => chs.map((c) => ({ icon: 'book', text: `${c.title} (${e.name})`, group: 'Chapter', go: go(`#/theory/${e.id}/${c.id}`) })));
    if (dlg.open) paint();
  }
}
addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && !document.body.classList.contains('exam-mode')) { e.preventDefault(); palette(); } });

// ---------- Theory extras: reading progress chips, continue reading, glossary popovers, cheat sheet ----------
function readChip(examId, chId) {
  const p = readJson(`pos-${examId}-${chId}`, null)?.pct;
  return p ? h('span', { class: `read-chip ${p >= 85 ? 'done' : ''}` }, p >= 85 ? 'Read' : `${p}% read`) : null;
}
function resumeReading(key, body) {
  const pos = readJson(key, null);
  if (!pos || pos.pct < 5 || pos.pct >= 95) return;
  // Wait for diagrams to settle the page height, then go back to the same place.
  setTimeout(() => {
    if (!body.isConnected || scrollY > 50) return;
    const max = document.documentElement.scrollHeight - innerHeight;
    window.scrollTo({ top: (max * pos.pct) / 100, behavior: 'auto' });
    const t = h('div', { class: 'toast resume', role: 'status' }, icon('book', 18), h('span', {}, `Continued where you left off (${pos.pct}%)`),
      h('button', { class: 'btn small ghost', onclick: () => { window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }); t.remove(); } }, 'Start over'));
    document.querySelector('.toast')?.remove(); document.body.append(t);
    setTimeout(() => t.classList.add('out'), 5000); setTimeout(() => t.remove(), 5600);
  }, 700);
}
const glossCache = {};
async function glossary(root, examId) {
  const cards = await (glossCache[examId] ??= api(`/api/cards?exam=${encodeURIComponent(examId)}`).then((d) => d.cards).catch(() => []));
  const terms = new Map();
  // Terms from each card's front: "What is X?", short term-style fronts ("Namespaces vs cgroups" gives both sides) and
  // capitalised names such as "S3 Object Lock" or "CloudFront OAC". The popover shows that card.
  const QW = /^(What|When|Why|How|Who|Which|Where|Does|Do|Is|Are|Can|Should|In|For|The|A|An)\s+/;
  for (const c of cards) {
    const f = String(c.front || '').trim(), found = [];
    const m = f.match(/^what (?:is|are) (?:an? |the )?([^?]{3,40})\?$/i);
    if (m) found.push(m[1]);
    else if (!/[?.]/.test(f) && f.split(/\s+/).length <= 5) found.push(...f.split(/\s+vs\.?\s+|:\s*/i));
    for (const x of f.match(/\b[A-Z0-9][\w-]*(?:\s+[A-Z0-9][\w-]*){1,3}/g) || []) found.push(x.replace(QW, '').replace(QW, ''));
    for (const t0 of found) {
      const t = t0.trim().replace(/[()]/g, '');
      if (t.length >= 3 && t.length <= 40 && /\s|[A-Z]{2}/.test(t) && !terms.has(t.toLowerCase())) terms.set(t.toLowerCase(), { term: t, front: f, back: String(c.back || '') });
    }
  }
  if (!terms.size || !root.isConnected && !root.parentNode) return;
  const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`\\b(${[...terms.values()].sort((a, b) => b.term.length - a.term.length).slice(0, 80).map((x) => esc(x.term)).join('|')})\\b`, 'gi');
  const used = new Set(), nodes = [];
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) if (!n.parentNode.closest('code, pre, a, mark, h1, h2, h3, h4, .mermaid, svg, .gloss, button, .chapter-cover, table')) nodes.push(n);
  for (const n of nodes) {
    if (used.size >= 40) break;
    const parts = []; let last = 0, m;
    re.lastIndex = 0;
    while ((m = re.exec(n.data))) {
      const key = m[0].toLowerCase();
      if (used.has(key) || !terms.has(key)) continue;
      used.add(key); parts.push(n.data.slice(last, m.index), h('span', { class: 'gloss', role: 'button', tabindex: 0, 'data-term': key, 'aria-label': `${m[0]}: show definition` }, m[0])); last = m.index + m[0].length;
    }
    if (parts.length) n.replaceWith(...parts, n.data.slice(last));
  }
  if (root.glossBound) return; root.glossBound = true;
  const open = (el) => {
    document.querySelector('.gloss-pop')?.remove();
    const t = terms.get(el.dataset.term); if (!t) return;
    const pop = h('div', { class: 'gloss-pop', role: 'dialog', 'aria-label': t.term }, h('small', { class: 'muted' }, icon('cards', 14), ' Flashcard'), h('b', { style: 'display:block' }, t.front || t.term), h('p', {}, t.back.length > 320 ? `${t.back.slice(0, 320)}…` : t.back),
      h('button', { class: 'btn small ghost', onclick: () => { pop.remove(); el.focus(); } }, 'Close'));
    document.body.append(pop);
    const r = el.getBoundingClientRect(), w = Math.min(300, innerWidth - 24);
    pop.style.cssText = `width:${w}px;left:${Math.max(12, Math.min(innerWidth - w - 12, r.left))}px;top:${r.bottom + scrollY + 8}px`;
    pop.querySelector('button').focus({ preventScroll: true });
  };
  root.addEventListener('click', (e) => { const g = e.target.closest('.gloss'); if (g) { e.stopPropagation(); open(g); } });
  root.addEventListener('keydown', (e) => { const g = e.target.closest?.('.gloss'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(g); } });
}
document.addEventListener('click', (e) => { if (!e.target.closest('.gloss-pop, .gloss')) document.querySelector('.gloss-pop')?.remove(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.querySelector('.gloss-pop')?.remove(); });
// Cheat sheet: the chapter's key ideas and exam focus, printed on their own (print stylesheet hides everything else).
function cheatSheet(title, md) {
  const keep = /one minute|key idea|remember|exam|tip|focus|summary|trap|compare/i;
  const out = []; let on = false;
  for (const line of md.split('\n')) {
    if (/^#{1,2}\s/.test(line)) { on = keep.test(line); if (on) out.push(line.replace(/^#\s/, '## ')); continue; }
    if (!on) { if (/^###\s/.test(line)) out.push(line); continue; }
    if (/^```/.test(line) || /^\|/.test(line)) continue;
    out.push(line.length > 260 && !/^\s*[-*]/.test(line) ? `${line.slice(0, 260)}…` : line);
  }
  const sheet = h('div', { class: 'cheat' }, h('h1', {}, `${title.replace(/^(Chapter|Domain) \d+:\s*/, '')}: cheat sheet`), renderMd(out.join('\n') || md),
    h('p', { class: 'cheat-foot' }, 'Eudora Exam Prep · study aid, not official exam content'));
  document.body.append(sheet); document.body.classList.add('print-cheat');
  const done = () => { sheet.remove(); document.body.classList.remove('print-cheat'); };
  addEventListener('afterprint', done, { once: true });
  print();
  setTimeout(() => { if (document.body.classList.contains('print-cheat') && !matchMedia('print').matches) done(); }, 1500);
}

// ---------- Target score per exam: half gauge with readiness and a target marker ----------
function targetGauge(examId, readiness, passPct, started) {
  const box = h('div', { class: 'card target-card' });
  const opts = [...new Set([passPct, ...[70, 75, 80, 85, 90, 95, 100].filter((v) => v > passPct)])];
  const paint = () => {
    const target = +store.get(`target-${examId}`, String(opts[1] ?? passPct));
    const pt = (pct, rad) => { const a = Math.PI * (1 - pct / 100); return [100 + rad * Math.cos(a), 100 - rad * Math.sin(a)]; };
    const arc = 'M 20 100 A 80 80 0 0 1 180 100';
    const s = svgEl('svg', { viewBox: '0 0 200 118', class: 'tgauge', role: 'img', 'aria-label': `Readiness ${readiness}%, target ${target}%, pass mark ${passPct}%` });
    s.append(svgEl('path', { d: arc, class: 'g-track', pathLength: 100 }), svgEl('path', { d: arc, class: `g-val ${readiness >= target ? 'ok' : ''}`, pathLength: 100, style: `--v:${started ? readiness : 0}` }));
    const [px1, py1] = pt(passPct, 66), [px2, py2] = pt(passPct, 94), [tx1, ty1] = pt(target, 62), [tx2, ty2] = pt(target, 98);
    s.append(svgEl('line', { x1: px1, y1: py1, x2: px2, y2: py2, class: 'g-pass' }), svgEl('line', { x1: tx1, y1: ty1, x2: tx2, y2: ty2, class: 'g-target' }));
    const needle = svgEl('g', { class: 'g-needle', style: `--deg:${(started ? readiness : 0) * 1.8 - 90}deg` }, [svgEl('line', { x1: 100, y1: 100, x2: 100, y2: 34 }), svgEl('circle', { cx: 100, cy: 100, r: 6 })]);
    s.append(needle);
    const t = svgEl('text', { x: 100, y: 84, 'text-anchor': 'middle', class: 'g-num' }); t.textContent = started ? `${readiness}%` : '–'; s.append(t);
    const sel = h('select', { 'aria-label': 'Target score', onchange: (e) => { store.set(`target-${examId}`, e.target.value); paint(); } }, opts.map((v) => h('option', { value: v, selected: v === target }, `${v}%${v === passPct ? ' (pass mark)' : ''}`)));
    box.replaceChildren(h('div', { class: 'row between' }, h('b', {}, icon('target', 18), ' Target score'), sel), s,
      h('div', { class: 'gauge-legend' }, h('span', {}, h('i', { class: 'lg-target' }), `Target ${target}%`), h('span', {}, h('i', { class: 'lg-pass' }), `Pass mark ${passPct}%`)),
      h('p', { class: 'muted', style: 'margin:4px 0 0;text-align:center;font-size:14px' }, !started ? 'Finish a round to see your readiness on the gauge.' : readiness >= target ? 'On target. Try a mock exam to confirm it.' : `${target - readiness} points to go. Harder rounds on weak domains close the gap fastest.`));
    requestAnimationFrame(() => requestAnimationFrame(() => needle.classList.add('go')));
  };
  paint();
  return box;
}

// ---------- Study time of day (24 bars, from answers logged in this browser) ----------
function studyHoursChart() {
  const a = readJson('studyHours', []), total = a.reduce((s, n) => s + (n || 0), 0);
  if (!total) return h('div', { class: 'card empty-mini' }, owl('idle', 56), h('div', {}, h('b', {}, 'No study times yet'), h('p', { class: 'muted', style: 'margin:2px 0 0;font-size:14px' }, 'Answer questions in a round and this chart shows the hours you study best.')));
  const max = Math.max(...a), peak = a.indexOf(max), W = 10;
  const s = svgEl('svg', { viewBox: '0 0 240 96', class: 'hours', role: 'img', 'aria-label': `Answers by hour of day. Most at ${peak}:00 (${max} answers).` });
  s.append(svgEl('line', { x1: 0, x2: 240, y1: 74, y2: 74, class: 'axis' }));
  a.forEach((n, i) => {
    const bh = n ? Math.max(3, 66 * (n / max)) : 0;
    if (bh) { const r = svgEl('rect', { x: i * W + 1.5, y: 74 - bh, width: W - 3, height: bh, rx: 3, class: `hbar-v ${i === peak ? 'peak' : ''}`, style: `--i:${i}` }); const t = svgEl('title'); t.textContent = `${i}:00 to ${i + 1}:00 · ${n} answer${n === 1 ? '' : 's'}`; r.append(t); s.append(r); }
    if (i % 6 === 0) { const l = svgEl('text', { x: i * W + W / 2, y: 90, 'text-anchor': 'middle', class: 'tlab' }); l.textContent = `${i}:00`; s.append(l); }
  });
  const part = peak < 5 ? 'late at night' : peak < 12 ? 'in the morning' : peak < 17 ? 'in the afternoon' : peak < 21 ? 'in the evening' : 'at night';
  return h('div', { class: 'card chart-card' }, s, h('p', { class: 'muted chart-note' }, `You study most ${part}, around ${peak}:00. ${total} answer${total === 1 ? '' : 's'} logged on this device.`));
}

// ---------- Weekly report card image (canvas, shared or downloaded) ----------
async function weekReportImage(exams, btn) {
  const mon = mondayKey(), w = readJson(`wk-${mon}`, {});
  let answers = 0;
  for (const [day, n] of Object.entries(calendar)) if (day >= mon) answers += n;
  const doms = Object.entries(w).filter(([, [, n]]) => n >= 3).sort((a, b) => b[1][0] / b[1][1] - a[1][0] / a[1][1]);
  const wc = Object.values(w).reduce((s, [c]) => s + c, 0), wt = Object.values(w).reduce((s, [, n]) => s + n, 0);
  const answered = exams.reduce((s, e) => s + e.answered, 0);
  const acc = wt ? Math.round((100 * wc) / wt) : answered ? Math.round(exams.reduce((s, e) => s + (e.accuracy || 0) * e.answered, 0) / answered) : 0;
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
  const x = c.getContext('2d'), cs = getComputedStyle(document.documentElement), v = (k, d) => cs.getPropertyValue(k).trim() || d;
  const font = v('--font', 'sans-serif');
  const g = x.createLinearGradient(0, 0, 1080, 1350); g.addColorStop(0, v('--brand', '#4f46e5')); g.addColorStop(1, v('--accent', '#ea580c'));
  x.fillStyle = g; x.fillRect(0, 0, 1080, 1350);
  x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, 0, 1080, 1350);
  x.fillStyle = '#fff'; x.textAlign = 'left';
  x.font = `700 40px ${font}`; x.fillText('MY STUDY WEEK', 90, 150);
  const end = new Date(`${mon}T12:00:00`); end.setDate(end.getDate() + 6);
  x.font = `500 34px ${font}`; x.globalAlpha = 0.85; x.fillText(`${new Date(`${mon}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} to ${end.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })} · ${me.name}`, 90, 205); x.globalAlpha = 1;
  const tiles = [[answers, 'answers this week'], [`${acc}%`, wt ? 'accuracy this week' : 'overall accuracy'], [examsStreak, `day streak`], [xpInfo ? `Lv ${xpInfo.level}` : '–', xpInfo ? `${xpInfo.xp} XP` : 'level']];
  tiles.forEach(([n, t], i) => {
    const tx = 90 + (i % 2) * 460, ty = 290 + Math.floor(i / 2) * 300;
    x.fillStyle = 'rgba(255,255,255,.16)'; x.beginPath(); x.roundRect(tx, ty, 430, 260, 36); x.fill();
    x.fillStyle = '#fff'; x.font = `800 120px ${font}`; x.fillText(String(n), tx + 40, ty + 150);
    x.font = `600 34px ${font}`; x.fillText(t, tx + 40, ty + 215);
  });
  x.font = `700 40px ${font}`; x.fillText('Top domain', 90, 990);
  x.font = `600 38px ${font}`; x.globalAlpha = 0.92;
  const top = doms[0] ? `${doms[0][0]} · ${Math.round((100 * doms[0][1][0]) / doms[0][1][1])}%` : 'Finish rounds this week to find it';
  let line = '', y = 1045;
  for (const word of top.split(' ')) { if (x.measureText(`${line} ${word}`).width > 900) { x.fillText(line.trim(), 90, y); line = ''; y += 50; } line += ` ${word}`; }
  x.fillText(line.trim(), 90, y); x.globalAlpha = 1;
  x.font = `500 28px ${font}`; x.fillStyle = 'rgba(255,255,255,.8)'; x.fillText('Eudora Exam Prep · practice stats, not official exam results', 90, 1270);
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/png'));
  const file = new File([blob], `study-week-${mon}.png`, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file], title: 'My study week' }).catch(() => {});
  const a = h('a', { href: URL.createObjectURL(blob), download: file.name }); document.body.append(a); a.click(); a.remove();
  if (btn) toast('Report card image saved', 'download');
}

// ---------- Router ----------
let lastDepth = 0;
async function router() {
  const [path, query] = location.hash.slice(1).split('?');
  const parts = (path || '/').split('/').filter(Boolean);
  // Going deeper slides in from the right, going back from the left.
  navDir = parts.length > lastDepth ? 'fwd' : parts.length < lastDepth ? 'back' : '';
  lastDepth = parts.length;
  if (!me) { try { me = (await api('/api/me')).user; } catch { me = null; } }
  renderShell();
  if (!me) return viewLogin();
  skeleton({ '': 'home', login: 'home', exam: 'exam', theory: parts[2] ? 'theory' : '', round: 'round' }[parts[0] || '']);
  refreshBell();
  try {
    if (parts[0] === 'lab') return await viewLabRoute(parts.slice(1).join('/'));
    if (parts[0] === 'mistakes') return await viewMistakes();
    if (parts[0] === 'badges') return await viewBadges();
    if (!parts.length || parts[0] === 'login') return await viewHome();
    if (parts[0] === 'exam') return await viewExam(parts[1]);
    if (parts[0] === 'round') return await viewRound(parts[1]);
    if (parts[0] === 'theory') return parts[1] ? await viewTheory(parts[1], parts[2]) : await viewPicker('theory');
    if (parts[0] === 'cards') return await viewCards(parts[1], new URLSearchParams(query).get('only') === 'missed');
    if (parts[0] === 'settings') return viewSettings();
    if (parts[0] === 'saved') return await viewSaved();
    if (parts[0] === 'learn') return parts[3] ? await viewLesson(parts[1], parts[2], parts[3]) : parts[1] ? await viewLearnPath(parts[1]) : await viewPicker('theory');
    if (parts[0] === 'inbox') return await viewInbox();
    if (parts[0] === 'groups') return await viewGroups();
    if (parts[0] === 'group') return await viewGroup(parts[1]);
    if (parts[0] === 'join') return await viewJoin(parts[1]);
    if (parts[0] === 'coach') return await viewCoach();
    if (parts[0] === 'challenge') return await viewChallenge(parts[1]);
    if (parts[0] === 'blitz') return await viewBlitz(parts[1]);
    if (parts[0] === 'search') return await viewSearch(new URLSearchParams(query).get('q') || '');
    if (parts[0] === 'leaderboard') return await viewLeaderboard(parts[1]);
    if (parts[0] === 'redeem') return await viewRedeem(new URLSearchParams(query).get('exam'));
    if (parts[0] === 'admin' && me.isAdmin) return await viewAdmin(parts[1]);
    show(emptyState('think', 'Page not found', 'Ollie looked everywhere but could not find that page.', h('a', { class: 'btn', href: '#/' }, 'Go home')));
  } catch (e) {
    const offline = !navigator.onLine || /fetch|network/i.test(e.message);
    show(emptyState('sad', offline ? 'You are offline' : 'Something went wrong', offline ? 'Check your connection and try again. Saved theory still works offline.' : e.message,
      h('div', { class: 'row', style: 'justify-content:center' }, h('button', { class: 'btn', onclick: router }, 'Try again'), h('a', { class: 'btn ghost', href: '#/' }, 'Home'))));
  }
}
addEventListener('hashchange', router);
router().then(flushReviews);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
