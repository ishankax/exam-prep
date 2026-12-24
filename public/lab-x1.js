// Extra Visual Lab pages (x1): Aurora/RDS HA, DynamoDB, SQS, Kinesis, Step Functions, API Gateway, Cognito,
// VPC packet tracer, security services. Contract: see lab.js (PAGES + RENDER; renderers get (body, arg, ctx, kit)).
// All markup comes from static strings in this file; nothing the user types is inserted.
import { ICON_NAMES } from './icons.js';

export const PAGES = [
  { id: 'aurora', s: 'Databases', t: 'RDS Multi-AZ vs Aurora', d: 'Fail the writer, watch failover', i: 'aurora', k: 'multi-az db cluster standby replica failover reader writer endpoint replica lag' },
  { id: 'dynamo', s: 'Databases', t: 'DynamoDB capacity and keys', d: 'RCU/WCU, hot partitions, GSI vs LSI', i: 'dynamodb', k: 'rcu wcu on-demand provisioned partition key gsi lsi dax' },
  { id: 'sqs', s: 'Integration', t: 'SQS queue simulator', d: 'Visibility timeout, DLQ, FIFO groups', i: 'sqs', k: 'queue visibility timeout dead-letter dlq fifo long polling deduplication' },
  { id: 'kinesis', s: 'Integration', t: 'Kinesis shard calculator', d: 'Data Streams vs Firehose vs MSK', i: 'kinesis', k: 'shard stream firehose msk kafka enhanced fan-out on-demand' },
  { id: 'sfn', s: 'Integration', t: 'Step Functions builder', d: 'Build a workflow, run it, retry and catch', i: 'stepfunctions', k: 'state machine task choice parallel map wait retry catch standard express' },
  { id: 'apigw', s: 'Integration', t: 'API Gateway lab', d: 'REST vs HTTP vs WebSocket, throttling, cache', i: 'apigateway', k: 'rest http websocket authorizer api key usage plan throttling cache edge regional private' },
  { id: 'cognito', s: 'Security', t: 'Cognito token flow', d: 'User pools vs identity pools', i: 'cognito', k: 'user pool identity pool jwt sts federation saml oidc social' },
  { id: 'packet', s: 'Networking', t: 'VPC packet tracer', d: 'Follow a packet hop by hop', i: 'packet', k: 'route table igw nat gateway endpoint transit gateway peering security group nacl' },
  { id: 'secsvc', s: 'Security', t: 'Security services chooser', d: 'GuardDuty, Inspector, Macie and 9 more', i: 'guardduty', k: 'guardduty inspector macie security hub detective config cloudtrail waf shield firewall manager network firewall access analyzer' },
];

// ---------- Shared helpers ----------
const NS = 'http://www.w3.org/2000/svg';
let K; // kit from lab.js, set before each render
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const sleep = (ms) => new Promise((r) => setTimeout(r, reduced() ? 0 : ms));
const e = (s) => K.esc(s);
const ico = (n, s = 18) => K.icon(n, s);
const col = (n) => K.CATEGORY_COLORS[K.SERVICES[n]?.cat] || 'var(--brand)';
const seg = (label, items, cur, id) => `<div class="lab-seg" role="group" aria-label="${e(label)}" id="${id}">${items.map(([v, l]) =>
  `<button type="button" class="lab-seg-b" data-v="${e(v)}" aria-pressed="${v === cur}">${e(l)}</button>`).join('')}</div>`;
function bindSeg(el, fn) {
  K.$$(el, '.lab-seg-b').forEach((b) => b.addEventListener('click', () => {
    K.$$(el, '.lab-seg-b').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    fn(b.dataset.v);
  }));
}
const range = (id, l, min, max, v, step = 1) => `<div class="lab-slider"><label for="${id}"><span>${l}</span><output id="${id}-o" for="${id}"></output></label>
  <input class="lab-range" id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${v}"></div>`;
function onRange(root, id, fmt, fn) {
  const el = K.$(root, `#${id}`), o = K.$(root, `#${id}-o`);
  const go = () => { o.textContent = fmt(+el.value); };
  go(); el.addEventListener('input', () => { go(); fn(+el.value); });
}
const check = (id, l, on = false) => `<label class="lab-check"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span>${l}</span></label>`;
const btn = (id, l, i, cls = '') => `<button type="button" class="btn ${cls}" id="${id}">${i ? ico(i) : ''}<span>${l}</span></button>`;
const tips = (list) => `<section class="card lab-traps"><h3>${ico('flag')} Exam tips</h3><ul class="lab-list">${list.map((w) => `<li>${e(w)}</li>`).join('')}</ul></section>`;
const table = (cap, head, rows) => `<div class="lab-table-wrap"><table class="lab-table"><caption class="sr-only">${e(cap)}</caption><thead><tr>${head.map((x) => `<th scope="col">${e(x)}</th>`).join('')}</tr></thead>
  <tbody>${rows.map((r) => `<tr>${r.map((c, i) => i ? `<td>${e(c)}</td>` : `<th scope="row">${e(c)}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const svgOpen = (id, W, H, title) => `<svg class="arch x1-svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="${id}-t"><title id="${id}-t">${e(title)}</title>`;
// A node: outer <g> holds the position, inner <g> is free for CSS transforms.
const node = (id, i, x, y, label, w = 62) => `<g class="x1-n" data-n="${id}" transform="translate(${x} ${y})" style="color:${col(i)}"><g class="x1-in"><rect x="${-w / 2}" y="-21" width="${w}" height="42" rx="9"/>${ico(ICON_NAMES.includes(i) ? i : 'cloud', 20).replace('<svg ', '<svg x="-10" y="-18" ')}<text y="15">${e(label)}</text></g></g>`;
const wire = (pts, cls = '') => `<path class="x1-w ${cls}" d="M${pts.map((p) => p.join(' ')).join('L')}"/>`;
const pill = (ok, t) => `<span class="lab-pill ${ok ? 'allow' : 'deny'}">${ico(ok ? 'check' : 'x', 14)}${e(t)}</span>`;
// Fly a dot along [[x, y], ...]; resolves when done (at once under reduced motion).
function fly(svg, pts, cls = '', ms = 420) {
  return new Promise((res) => {
    if (reduced() || !svg?.isConnected || pts.length < 2) return res();
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('r', '6'); c.setAttribute('class', `fly ${cls}`); svg.append(c);
    const a = c.animate(pts.map(([x, y]) => ({ transform: `translate(${x}px, ${y}px)` })), { duration: ms * (pts.length - 1), easing: 'ease-in-out', fill: 'forwards' });
    let t = 0; const end = () => { clearTimeout(t); c.remove(); res(); };
    a.onfinish = a.oncancel = end; t = setTimeout(end, ms * (pts.length - 1) + 300); // background tabs pause animations
  });
}
const nodeEl = (svg, id) => svg.querySelector(`.x1-n[data-n="${id}"]`);
const setCls = (svg, id, cls, on = true) => nodeEl(svg, id)?.classList.toggle(cls, on);
const logLine = (ul, ok, t, max = 8) => {
  ul.insertAdjacentHTML('afterbegin', `<li class="${ok === false ? 'bad' : ok ? 'ok' : ''}">${ico(ok === false ? 'x' : ok ? 'check' : 'info', 16)}<span>${e(t)}</span></li>`);
  while (ul.children.length > max) ul.lastElementChild.remove();
};
const page = (fn) => (body, arg, ctx, kit) => { K = kit; body.classList.add('x1'); fn(body); };

// ---------- 1. RDS Multi-AZ vs Multi-AZ DB cluster vs Aurora ----------
const AZX = [62, 180, 298];
const AUR = {
  maz: { t: 'RDS Multi-AZ DB instance', i: 'rds', nodes: ['Primary', 'Standby'], read: 'None (standby not readable)', lag: 'Synchronous, no lag', fo: '60 to 120 s', copies: '2 (EBS in each AZ)', st: 'ebs', next: 1,
    rep: 'sync', phases: [['Detect the failure', 25], ['Promote the standby', 35], ['DNS name points to the standby', 40]], note: 'One endpoint: the instance DNS name. The standby exists only for failover; add read replicas for reads.' },
  mazc: { t: 'RDS Multi-AZ DB cluster', i: 'rds', nodes: ['Writer', 'Reader standby', 'Reader standby'], read: '2 readable standbys', lag: 'Semi-synchronous, low lag', fo: 'Under 35 s', copies: '3 (an EBS volume per instance)', st: 'ebs', next: 1,
    rep: 'semi-sync', phases: [['Detect the failure', 30], ['Promote a reader standby', 40], ['Writer endpoint moves', 30]], note: 'Writer endpoint, reader endpoint and instance endpoints. MySQL and PostgreSQL only.' },
  aur: { t: 'Aurora with replicas', i: 'aurora', nodes: ['Writer', 'Replica tier 0', 'Replica tier 1'], read: 'Up to 15 Aurora Replicas', lag: 'Usually under 100 ms', fo: 'Under 30 s', copies: '6 across 3 AZs (shared volume)', st: 'aurora', next: 1,
    rep: '', phases: [['Detect the failure', 30], ['Promote the replica with the best priority tier', 40], ['Cluster endpoint flips', 30]], note: 'Cluster (writer) endpoint, reader endpoint that spreads connections over the replicas, custom and instance endpoints.' },
  aur0: { t: 'Aurora, writer only', i: 'aurora', nodes: ['Writer'], read: 'None until you add replicas', lag: 'No replicas', fo: 'Under 10 min', copies: '6 across 3 AZs (shared volume)', st: 'aurora', next: -1,
    rep: '', phases: [['Detect the failure', 10], ['Create a new writer instance', 75], ['Endpoint ready', 15]], note: 'The data is safe in the 6-copy volume, but compute must be recreated. One replica in another AZ makes failover fast.' },
};
function aurora(body) {
  let mode = 'aur', run = 0;
  body.innerHTML = `<p class="lab-intro">Three ways to make a relational database survive an AZ failure. Pick one, then fail the writer and watch what happens. Durations are typical values from the AWS documentation, not guarantees.</p>
    <section class="card"><span class="lab-label">Deployment</span>${seg('Deployment', Object.entries(AUR).map(([k, v]) => [k, v.t]), mode, 'au-mode')}
      <div class="x1-au-svg"></div><div class="x1-row">${btn('au-fail', 'Fail the writer', 'bolt')}${btn('au-reset', 'Reset', 'refresh', 'ghost')}</div>
      <div class="lab-stats" id="au-stats"></div></section>
    <section class="card"><h3>${ico('clock')} Failover timeline <span class="muted small" id="au-typ"></span></h3><ol class="x1-tl" id="au-tl"></ol><p class="lab-info" id="au-msg" aria-live="polite">Press "Fail the writer".</p></section>
    <section class="card"><h3>${ico('layers')} Side by side</h3>${table('RDS and Aurora high availability compared', ['', 'Multi-AZ instance', 'Multi-AZ cluster', 'Aurora'], [
      ['Standbys / replicas', '1 standby, no reads', '2 readable standbys', 'Up to 15 replicas'], ['Replication', 'Synchronous', 'Semi-synchronous', 'Shared storage volume'],
      ['Typical failover', '60 to 120 s', 'Under 35 s', 'Under 30 s with a replica'], ['Storage copies', '2', '3', '6 across 3 AZs'], ['Endpoints', 'One', 'Writer, reader, instance', 'Cluster, reader, custom, instance']])}</section>
    ${tips(['Multi-AZ is for availability; read replicas are for read scaling (asynchronous, can be in another Region, promoted by hand).', 'An RDS Multi-AZ instance standby cannot serve reads. A Multi-AZ DB cluster has two readable standbys (MySQL and PostgreSQL).',
      'Aurora keeps 6 copies of the data in 3 AZs: writes need 4 of 6, reads 3 of 6. It survives losing an AZ without losing data.', 'Aurora failover goes to the replica with the best (lowest) priority tier; the cluster endpoint follows the writer, the reader endpoint spreads reads.',
      'Cross-Region disaster recovery with lag usually under 1 second: Aurora Global Database. RDS Proxy pools connections and shortens failover for apps.'])}`;
  const svgHost = K.$(body, '.x1-au-svg'), tl = K.$(body, '#au-tl'), msg = K.$(body, '#au-msg');
  const draw = () => {
    const m = AUR[mode], n = m.nodes.length;
    const disks = m.st === 'aurora' ? AZX.map((x) => `<rect class="x1-disk" x="${x - 34}" y="196" width="28" height="20" rx="4"/><rect class="x1-disk" x="${x + 6}" y="196" width="28" height="20" rx="4"/>`).join('') +
      `<rect class="x1-vol" x="8" y="178" width="344" height="46" rx="10"/><text class="x1-lbl" x="180" y="191">Cluster volume: 6 copies, 3 AZs (write 4/6, read 3/6)</text>`
      : m.nodes.map((_, i) => `<rect class="x1-disk" x="${AZX[i] - 26}" y="186" width="52" height="24" rx="5"/><text class="x1-lbl" x="${AZX[i]}" y="202">${m.st === 'ebs' && mode === 'maz' ? 'EBS' : 'Storage'}</text>`).join('');
    svgHost.innerHTML = `${svgOpen('au', 360, 232, `${m.t}: ${n} instance(s) across availability zones, ${m.copies} storage copies.`)}
      ${AZX.map((x, i) => `<rect class="grp grp-az" x="${x - 56}" y="58" width="112" height="168" rx="12"/><text class="grp-l" x="${x - 50}" y="72">AZ ${'abc'[i]}</text>`).join('')}
      ${n > 1 && m.rep ? wire([[AZX[0] + 32, 116], [AZX[1] - 32, 116]], 'async') + `<text class="x1-lbl" x="${(AZX[0] + AZX[1]) / 2}" y="110">${m.rep}</text>` : ''}
      ${n > 2 && m.rep ? wire([[AZX[0] + 24, 132], [AZX[0] + 24, 148], [AZX[2], 148], [AZX[2], 138]], 'async') : ''}
      ${m.st === 'aurora' ? m.nodes.map((_, i) => wire([[AZX[i], 138], [AZX[i], 178]], 'attach')).join('') : m.nodes.map((_, i) => wire([[AZX[i], 138], [AZX[i], 186]], 'attach')).join('')}
      <path class="x1-w sync" id="au-ep" d="M180 40L${AZX[0]} 96"/>${n > 1 && m.read.match(/\d/) ? m.nodes.slice(1).map((_, i) => wire([[180, 40], [AZX[i + 1], 96]], 'read')).join('') : ''}
      ${disks}${node('app', 'users', 180, 24, 'App')}${m.nodes.map((l, i) => node('d' + i, m.i, AZX[i], 117, l, 96)).join('')}</svg>
      <ul class="lab-legend"><li><span class="sw x1-sw-w"></span>Writer endpoint</li>${n > 1 && m.read.match(/\d/) ? '<li><span class="sw x1-sw-r"></span>Reader endpoint</li>' : ''}<li><span class="sw x1-sw-a"></span>Replication / storage</li></ul>`;
    K.$(body, '#au-stats').innerHTML = [['Readable copies', m.read], ['Replica lag', m.lag], ['Typical failover', m.fo], ['Storage copies', m.copies]].map(([a, b]) => `<div class="lab-stat"><b>${e(b)}</b><small>${e(a)}</small></div>`).join('');
    K.$(body, '#au-typ').textContent = `(typical: ${m.fo})`;
    tl.innerHTML = m.phases.map(([l, w], i) => `<li><span>${i + 1}. ${e(l)}</span><i style="--w:${w}%"><b></b></i></li>`).join('');
    msg.textContent = m.note;
  };
  const fail = async () => {
    const my = ++run, m = AUR[mode];
    draw(); const s2 = K.$(svgHost, 'svg');
    K.mark('aurora', 1);
    setCls(s2, 'd0', 'bad'); nodeEl(s2, 'd0').querySelector('text').textContent = 'Failed';
    msg.textContent = `The writer in AZ a fails. Typical failover: ${m.fo}.`;
    const bars = K.$$(tl, 'b');
    for (const b of bars) {
      if (my !== run || !body.isConnected) return;
      b.parentElement.parentElement.classList.add('on');
      if (!reduced()) await b.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 260 + 14 * parseFloat(b.parentElement.style.getPropertyValue('--w')), easing: 'ease-out', fill: 'forwards' }).finished.catch(() => {});
      b.classList.add('done');
    }
    if (my !== run) return;
    const to = m.next < 0 ? 0 : m.next;
    if (m.next < 0) setCls(s2, 'd0', 'bad', false);
    setCls(s2, 'd' + to, 'on'); nodeEl(s2, 'd' + to).querySelector('text').textContent = m.next < 0 ? 'New writer' : mode === 'maz' ? 'New primary' : 'New writer';
    const ep = K.$(s2, '#au-ep'); ep.setAttribute('d', `M180 40L${AZX[to]} 96`);
    if (!reduced()) ep.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500 });
    await fly(s2, [[180, 40], [AZX[to], 96]], 'ok');
    msg.textContent = m.next < 0 ? 'Aurora created a new writer instance on the same storage volume: no data lost, but minutes of downtime.'
      : `${m.nodes[to]} in AZ ${'abc'[to]} is the new writer and the endpoint now points to it. Apps reconnect with the same DNS name.`;
  };
  bindSeg(K.$(body, '#au-mode'), (v) => { mode = v; run++; draw(); });
  K.$(body, '#au-fail').addEventListener('click', fail);
  K.$(body, '#au-reset').addEventListener('click', () => { run++; draw(); });
  draw();
}

// ---------- 2. DynamoDB capacity, partitions, indexes ----------
const DSIZE = [0.5, 1, 2, 3.5, 4, 6, 8, 12, 25, 100, 400];
const DKEYS = { status: ['order_status (3 values)', [62, 30, 8, 0, 0, 0, 0, 0]], date: ['order_date (all writes go to today)', [100, 0, 0, 0, 0, 0, 0, 0]],
  sale: ['product_id in a flash sale', [58, 6, 6, 6, 6, 6, 6, 6]], cust: ['customer_id (millions of values)', [13, 12, 13, 12, 13, 12, 13, 12]], shard: ['order_date + random suffix 1-8', [12.5, 12.5, 12.5, 12.5, 12.5, 12.5, 12.5, 12.5]] };
export function dynamoUnits(sizeKb, reads, writes, rc, wc) { // rc: ev|strong|tx, wc: std|tx
  const ru = Math.ceil(sizeKb / 4), wu = Math.ceil(sizeKb);
  const perR = rc === 'strong' ? ru : rc === 'tx' ? 2 * ru : ru / 2, perW = wc === 'tx' ? 2 * wu : wu;
  return { ru, wu, perR, perW, rcu: Math.ceil(reads * perR), wcu: Math.ceil(writes * perW) };
}
function dynamo(body) {
  const st = { s: 5, r: 500, w: 100, rc: 'ev', wc: 'std', key: 'status', tps: 3000 };
  body.innerHTML = `<p class="lab-intro">Work out provisioned capacity from item size and traffic, then see how the partition key spreads (or concentrates) the load.</p>
    <section class="card"><h3>${ico('dynamodb')} Capacity calculator</h3>
      ${range('dy-s', 'Item size', 0, DSIZE.length - 1, st.s)}${range('dy-r', 'Reads per second', 0, 5000, st.r, 50)}${range('dy-w', 'Writes per second', 0, 2000, st.w, 10)}
      <span class="lab-label">Read type</span>${seg('Read type', [['ev', 'Eventually consistent'], ['strong', 'Strongly consistent'], ['tx', 'Transactional']], st.rc, 'dy-rc')}
      <span class="lab-label">Write type</span>${seg('Write type', [['std', 'Standard'], ['tx', 'Transactional']], st.wc, 'dy-wc')}
      <div id="dy-units"></div><div class="lab-stats" id="dy-stats" aria-live="polite"></div>
      <p class="muted small">On-demand mode bills the same units per request (read and write request units) with no capacity to set.</p></section>
    <section class="card"><h3>${ico('chart')} Partition heat map</h3><p class="muted small">Each partition serves up to 3,000 RCU and 1,000 WCU per second. A low-cardinality key sends most writes to one partition.</p>
      <span class="lab-label">Partition key</span>${seg('Partition key', Object.entries(DKEYS).map(([k, v]) => [k, v[0]]), st.key, 'dy-key')}
      ${range('dy-t', 'Table writes per second (1 KB items)', 500, 8000, st.tps, 100)}<div id="dy-heat"></div><p class="lab-info" id="dy-hmsg" aria-live="polite"></p></section>
    <section class="card"><h3>${ico('layers')} GSI vs LSI</h3>${table('Global and local secondary indexes compared', ['', 'Global secondary index', 'Local secondary index'], [
      ['Key', 'Any partition key and sort key', 'Same partition key, other sort key'], ['When', 'Add or delete any time', 'Only when the table is created'], ['Consistency', 'Eventually consistent only', 'Strong or eventual'],
      ['Capacity', 'Its own; a throttled GSI slows table writes', 'Shares the table capacity'], ['Limits', '20 per table (default quota)', '5 per table; 10 GB per partition key value']])}</section>
    ${tips(['1 RCU = one strongly consistent read per second of up to 4 KB, or two eventually consistent reads. Transactional reads cost 2 RCU per 4 KB.', '1 WCU = one write per second of up to 1 KB; transactional writes cost 2 WCU per KB. Sizes round up.',
      'On-demand: pay per request, no planning, good for new or spiky traffic. Provisioned with auto scaling (and reserved capacity) is cheaper for steady, predictable traffic.', 'Maximum item size is 400 KB: store large objects in S3 and keep a pointer.',
      'DAX is an in-memory cache built for DynamoDB (microsecond reads, same API, little code change). ElastiCache is a general cache your code manages, for any database.', 'Hot partition fix: a high-cardinality key, or add a random or calculated suffix (write sharding).'])}`;
  const units = () => {
    const sz = DSIZE[st.s], u = dynamoUnits(sz, st.r, st.w, st.rc, st.wc);
    const blocks = (n, w, cls, lbl) => { const shown = Math.min(n, 20); return `<g>${Array.from({ length: shown }, (_, i) => `<rect class="x1-blk ${cls}" style="--d:${i * 40}ms" x="${92 + i * (w + 3)}" y="0" width="${w}" height="20" rx="3"/>`).join('')}<text class="x1-lbl" x="0" y="14" text-anchor="start">${lbl}</text>${n > shown ? `<text class="x1-lbl" x="${96 + shown * (w + 3)}" y="14" text-anchor="start">+${n - shown}</text>` : ''}</g>`; };
    K.$(body, '#dy-units').innerHTML = `${svgOpen('dy-u', 360, 60, `A ${sz} KB item uses ${u.ru} read unit block(s) of 4 KB and ${u.wu} write unit block(s) of 1 KB.`)}
      <g transform="translate(0 4)">${blocks(u.ru, 10, 'r', `Read: ${u.ru} x 4 KB`)}</g><g transform="translate(0 32)">${blocks(u.wu, 10, 'w', `Write: ${u.wu} x 1 KB`)}</g></svg>`;
    K.$(body, '#dy-stats').innerHTML = `<div class="lab-stat"><b>${u.rcu.toLocaleString()} RCU</b><small>${st.r} reads/s x ${u.perR} per read</small></div><div class="lab-stat"><b>${u.wcu.toLocaleString()} WCU</b><small>${st.w} writes/s x ${u.perW} per write</small></div>`;
  };
  const heat = () => {
    const d = DKEYS[st.key][1], loads = d.map((p) => Math.round(st.tps * p / 100)), hot = loads.filter((l) => l > 1000).length;
    K.$(body, '#dy-heat').innerHTML = `${svgOpen('dy-h', 360, 92, `Writes per second on 8 partitions: ${loads.join(', ')}. ${hot} partition(s) over the 1,000 WCU limit.`)}
      ${loads.map((l, i) => { const x = 6 + i * 44, over = l > 1000; return `<g class="x1-cell${over ? ' hot' : ''}"><rect class="x1-cell-b" x="${x}" y="4" width="40" height="62" rx="6"/><rect class="x1-cell-f" x="${x}" y="4" width="40" height="62" rx="6" style="opacity:${(0.08 + 0.92 * Math.min(1, l / 1000)).toFixed(2)}"/>
        <text class="x1-lbl x1-cell-t" x="${x + 20}" y="34">${l >= 1000 ? (l / 1000).toFixed(1) + 'k' : l}</text>${over ? `<text class="x1-lbl x1-hot-t" x="${x + 20}" y="52">HOT</text>` : ''}<text class="x1-lbl" x="${x + 20}" y="84">P${i + 1}</text></g>`; }).join('')}</svg>`;
    K.$(body, '#dy-hmsg').textContent = hot ? `${hot} partition(s) get more than 1,000 writes per second: those requests are throttled even though the table has capacity left. Adaptive capacity helps, but one key value can never exceed the partition limit.` : 'The load is spread out: no partition is over its limit.';
  };
  onRange(body, 'dy-s', (v) => `${DSIZE[v]} KB`, (v) => { st.s = v; units(); K.mark('dynamo', 1); });
  onRange(body, 'dy-r', String, (v) => { st.r = v; units(); });
  onRange(body, 'dy-w', String, (v) => { st.w = v; units(); });
  onRange(body, 'dy-t', (v) => v.toLocaleString(), (v) => { st.tps = v; heat(); });
  bindSeg(K.$(body, '#dy-rc'), (v) => { st.rc = v; units(); K.mark('dynamo', 1); });
  bindSeg(K.$(body, '#dy-wc'), (v) => { st.wc = v; units(); });
  bindSeg(K.$(body, '#dy-key'), (v) => { st.key = v; heat(); K.mark('dynamo', 1); });
  units(); heat();
}

// ---------- 3. SQS simulator ----------
const VTS = [10, 20, 30, 60, 120];
function sqs(body) {
  let st;
  const reset = (fifo = false) => { st = { fifo, vt: st?.vt ?? 30, mrc: st?.mrc ?? 3, long: st?.long ?? false, now: 0, q: [], dlq: [], seq: 0, held: null }; };
  reset();
  body.innerHTML = `<p class="lab-intro">Send messages, receive them, and let a consumer crash. Watch the visibility timeout hide a message, bring it back, and the dead-letter queue catch it after too many receives.</p>
    <section class="card"><span class="lab-label">Queue type</span>${seg('Queue type', [['std', 'Standard'], ['fifo', 'FIFO']], 'std', 'sq-type')}
      <div id="sq-svg"></div><div class="lab-stats" id="sq-stats"></div>
      <div class="x1-row">${btn('sq-send', 'Send', 'next')}${btn('sq-dup', 'Send duplicate', 'swap', 'ghost')}${btn('sq-recv', 'Receive', 'download')}</div>
      <div class="x1-row">${btn('sq-ok', 'Process and delete', 'check')}${btn('sq-crash', 'Consumer crashes', 'x', 'ghost')}${btn('sq-wait', 'Wait 10 s', 'clock', 'ghost')}</div>
      <ul class="x1-log" id="sq-log" aria-live="polite"></ul></section>
    <section class="card"><h3>${ico('settings')} Queue settings</h3>${range('sq-vt', 'Visibility timeout', 0, VTS.length - 1, 2)}${range('sq-mrc', 'maxReceiveCount (then DLQ)', 1, 5, 3)}
      ${check('sq-long', 'Long polling (wait up to 20 s for a message)')}<p class="muted small">Retention is 4 days by default (1 minute to 14 days); it is not simulated here.</p></section>
    ${tips(['Standard: nearly unlimited throughput, at-least-once delivery, best-effort order. FIFO: exactly-once processing and strict order per message group; 300 messages/s per API action, 3,000 with batches of 10, more in high-throughput mode.',
      'Visibility timeout: default 30 s, up to 12 hours. Set it longer than the processing time, or the message reappears and is processed twice. Consumers can extend it with ChangeMessageVisibility.',
      'Long polling (WaitTimeSeconds 1 to 20) cuts empty responses and cost. Short polling returns at once and may miss messages.', 'After maxReceiveCount failed receives the message moves to the dead-letter queue; inspect it, then redrive it back. A FIFO queue needs a FIFO DLQ.',
      'FIFO deduplication: the same deduplication ID (or content hash) within 5 minutes is accepted but not delivered again.', 'Message size up to 1 MiB (raised from 256 KiB in 2025); bigger payloads go to S3 with the Extended Client Library. Delay queues postpone delivery up to 15 minutes.'])}`;
  const svgHost = K.$(body, '#sq-svg'), log = K.$(body, '#sq-log');
  const vis = (m) => m.until <= st.now;
  const slotX = (i) => 100 + i * 30;
  const msgSvg = (m, x, y) => `<g class="x1-m${vis(m) ? '' : ' fl'}${m.dup ? ' dup' : ''}" transform="translate(${x} ${y})"><rect x="-13" y="-17" width="26" height="34" rx="5"/><text class="x1-lbl" y="-3">${st.fifo ? m.g : '#'}${m.id}</text><text class="x1-lbl x1-sm" y="10">${vis(m) ? `r${m.rc}` : `${m.until - st.now}s`}</text></g>`;
  const draw = () => {
    const shown = st.q.slice(0, 6);
    svgHost.innerHTML = `${svgOpen('sq', 360, 220, `${st.fifo ? 'FIFO' : 'Standard'} queue with ${st.q.length} message(s), ${st.q.filter((m) => !vis(m)).length} in flight; dead-letter queue holds ${st.dlq.length}.`)}
      <rect class="x1-q" x="80" y="40" width="200" height="66" rx="10"/><text class="grp-l" x="88" y="34">${st.fifo ? 'orders.fifo' : 'orders (standard)'}</text>
      <rect class="x1-q dlq" x="80" y="150" width="200" height="56" rx="10"/><text class="grp-l" x="88" y="144">Dead-letter queue</text>
      ${wire([[62, 73], [80, 73]], 'sync')}${wire([[280, 73], [298, 73]], 'sync')}${wire([[180, 106], [180, 150]], 'async')}
      ${node('prod', 'server', 34, 73, 'Producer', 54)}${node('cons', 'ec2', 326, 73, 'Consumer', 56)}
      ${shown.map((m, i) => msgSvg(m, slotX(i), 73)).join('')}${st.q.length > 6 ? `<text class="x1-lbl" x="270" y="118">+${st.q.length - 6}</text>` : ''}
      ${st.dlq.slice(-6).map((m, i) => msgSvg(m, slotX(i), 178)).join('')}${st.held ? `<text class="x1-lbl" x="326" y="112">holds ${st.fifo ? st.held.g : '#'}${st.held.id}</text>` : ''}</svg>
      <ul class="lab-legend"><li><span class="sw x1-sw-m"></span>Visible (r = receive count)</li><li><span class="sw x1-sw-f"></span>In flight (seconds until visible)</li></ul>`;
    K.$(body, '#sq-stats').innerHTML = `<div class="lab-stat"><b>${st.now} s</b><small>Clock</small></div><div class="lab-stat"><b>${st.q.filter(vis).length}</b><small>Visible</small></div><div class="lab-stat"><b>${st.q.filter((m) => !vis(m)).length}</b><small>In flight</small></div><div class="lab-stat ${st.dlq.length ? 'bad' : ''}"><b>${st.dlq.length}</b><small>In DLQ</small></div>`;
    K.$(body, '#sq-recv').disabled = !!st.held; K.$(body, '#sq-ok').disabled = K.$(body, '#sq-crash').disabled = !st.held;
  };
  const svg = () => K.$(svgHost, 'svg');
  const send = async (dup) => {
    const last = st.q.concat(st.dlq).sort((a, b) => b.id - a.id)[0];
    if (dup && !last) return logLine(log, null, 'Send a message first.');
    if (dup && st.fifo && st.now - last.sent < 300) { await fly(svg(), [[34, 73], [80, 73]], 'bad'); return logLine(log, false, `Duplicate of ${last.g}${last.id} within the 5-minute deduplication interval: accepted by SQS but not delivered again.`); }
    const id = ++st.seq, m = { id, g: st.fifo ? (dup ? last.g : 'AB'[(id - 1) % 2]) : '', rc: 0, until: 0, sent: st.now, dup };
    st.q.push(m); await fly(svg(), [[34, 73], [slotX(Math.min(st.q.length - 1, 5)), 73]]);
    draw(); logLine(log, true, dup ? `Duplicate sent as #${id}: a standard queue delivers it too, so consumers must be idempotent.` : `Sent ${st.fifo ? m.g : '#'}${id}${st.fifo ? ` (message group ${m.g})` : ''}.`);
  };
  const receive = async () => {
    if (st.held) return;
    for (let tries = 0; tries < 2; tries++) {
      const busy = new Set(st.fifo ? st.q.filter((m) => !vis(m)).map((m) => m.g) : []);
      const m = st.q.find((x) => vis(x) && !busy.has(x.g));
      if (m) {
        const i = st.q.indexOf(m);
        if (m.rc >= st.mrc) {
          st.q.splice(i, 1); st.dlq.push(m); await fly(svg(), [[slotX(Math.min(i, 5)), 73], [180, 178]], 'bad'); draw();
          logLine(log, false, `${st.fifo ? m.g : '#'}${m.id} was already received ${m.rc} times (maxReceiveCount ${st.mrc}): moved to the dead-letter queue.`); K.mark('sqs', 1); continue;
        }
        m.rc++; m.until = st.now + st.vt; st.held = m;
        await fly(svg(), [[slotX(Math.min(i, 5)), 73], [326, 73]]); draw();
        return logLine(log, true, `Received ${st.fifo ? m.g : '#'}${m.id} (receive ${m.rc}). It stays in the queue but is hidden for ${st.vt} s.${st.fifo && st.q.some((x) => x !== m && x.g === m.g) ? ` Other group ${m.g} messages wait until it is deleted.` : ''}`);
      }
      const next = Math.min(...st.q.filter((x) => !vis(x)).map((x) => x.until));
      if (!st.long) return logLine(log, null, st.q.length ? 'Short poll: empty response at once (nothing visible). You still pay for the request.' : 'Short poll: empty response at once. You still pay for the request.');
      const w = Math.min(20, Number.isFinite(next) ? next - st.now : 20); st.now += w; draw();
      if (w === 20) return logLine(log, null, 'Long poll waited 20 s and returned empty: one request instead of many.');
      logLine(log, null, `Long poll waited ${w} s until a message became visible.`);
    }
  };
  const done = async (ok) => {
    const m = st.held; if (!m) return;
    st.held = null;
    if (ok) {
      const late = m.until <= st.now; st.q = st.q.filter((x) => x !== m); await fly(svg(), [[326, 73], [326, 20]], 'ok'); draw();
      logLine(log, !late, late ? `Deleted ${st.fifo ? m.g : '#'}${m.id}, but its timeout had already expired: another consumer could have processed it too.` : `Processed and deleted ${st.fifo ? m.g : '#'}${m.id}.`); K.mark('sqs', 1);
    } else { draw(); logLine(log, false, `Consumer crashed without deleting ${st.fifo ? m.g : '#'}${m.id}. It reappears when the visibility timeout ends (${m.until - st.now} s).`); }
  };
  const tick = () => { st.now += 10; const back = st.q.filter((m) => m.until > st.now - 10 && m.until <= st.now); draw(); logLine(log, null, back.length ? `10 s later: ${back.map((m) => (st.fifo ? m.g : '#') + m.id).join(', ')} visible again.` : '10 s pass.'); };
  bindSeg(K.$(body, '#sq-type'), (v) => { reset(v === 'fifo'); log.innerHTML = ''; draw(); });
  K.$(body, '#sq-send').addEventListener('click', () => send(false));
  K.$(body, '#sq-dup').addEventListener('click', () => send(true));
  K.$(body, '#sq-recv').addEventListener('click', receive);
  K.$(body, '#sq-ok').addEventListener('click', () => done(true));
  K.$(body, '#sq-crash').addEventListener('click', () => done(false));
  K.$(body, '#sq-wait').addEventListener('click', tick);
  onRange(body, 'sq-vt', (v) => `${VTS[v]} s`, (v) => { st.vt = VTS[v]; });
  onRange(body, 'sq-mrc', String, (v) => { st.mrc = v; });
  K.$(body, '#sq-long').addEventListener('change', (ev) => { st.long = ev.target.checked; });
  draw();
}

// ---------- 4. Kinesis ----------
const KMB = [0.5, 1, 2, 4, 8, 16, 32, 64], KREC = [100, 500, 1000, 3000, 5000, 10000, 50000, 100000];
export function kinesisShards(mb, rec, consumers, efo) {
  const need = { 'write MB/s (1 per shard)': Math.ceil(mb), 'records/s (1,000 per shard)': Math.ceil(rec / 1000), 'shared read (2 MB/s per shard for all consumers)': efo ? 0 : Math.ceil(mb * consumers / 2) };
  const shards = Math.max(1, ...Object.values(need));
  return { shards, why: Object.keys(need).find((k) => need[k] === shards) || 'minimum of 1', need };
}
function kinesis(body) {
  const st = { mb: 3, rec: 3, cons: 2, efo: false, mode: 'prov', view: 'kds' };
  body.innerHTML = `<p class="lab-intro">Size a Kinesis data stream, then compare it with Firehose and Amazon MSK.</p>
    <section class="card"><span class="lab-label">Service</span>${seg('Service', [['kds', 'Data Streams'], ['fh', 'Firehose'], ['msk', 'MSK (Kafka)']], 'kds', 'ki-view')}<div id="ki-svg"></div><p class="lab-info" id="ki-msg" aria-live="polite"></p></section>
    <section class="card" id="ki-calc"><h3>${ico('kinesis')} Shard calculator</h3>${seg('Capacity mode', [['prov', 'Provisioned'], ['od', 'On-demand']], 'prov', 'ki-mode')}
      ${range('ki-mb', 'Incoming data', 0, KMB.length - 1, st.mb)}${range('ki-rec', 'Incoming records per second', 0, KREC.length - 1, st.rec)}${range('ki-c', 'Consumer applications', 1, 10, st.cons)}
      ${check('ki-efo', 'Enhanced fan-out (each consumer gets its own 2 MB/s per shard)')}<div class="lab-stats" id="ki-stats" aria-live="polite"></div></section>
    <section class="card"><h3>${ico('layers')} Side by side</h3>${table('Kinesis Data Streams, Firehose and MSK compared', ['', 'Data Streams', 'Firehose', 'MSK'], [
      ['What', 'Real-time stream you read with your own code', 'Delivery into storage and analytics, no code', 'Managed Apache Kafka'], ['Latency', 'About 70 ms (EFO) to 200 ms', 'Near real time (buffered)', 'Real time'],
      ['Scaling', 'Shards, or on-demand', 'Automatic', 'Brokers, or MSK Serverless'], ['Replay', 'Yes: 24 h default, up to 365 days', 'No', 'Yes (topic retention)'], ['Clue', '"real-time", "multiple consumers", "replay", "order per key"', '"load into S3 / Redshift / OpenSearch", "least effort"', '"Kafka", "migrate Kafka"']])}</section>
    ${tips(['Per shard: 1 MB/s or 1,000 records/s in; 2 MB/s out shared by all consumers (5 GetRecords calls per second). Enhanced fan-out gives each consumer 2 MB/s per shard over a push (HTTP/2) connection.',
      'Order is kept per partition key (within a shard). A hot partition key overloads one shard: use a well-spread key.', 'On-demand mode needs no shard planning: it adapts to traffic, up to double the previous peak write throughput of the last 30 days.',
      'Firehose buffers by size (1 to 128 MiB) and time (0 to 900 s), can transform with Lambda and convert to Parquet or ORC, and delivers to S3, Redshift (through S3), OpenSearch, Splunk, Snowflake, Apache Iceberg tables and HTTP endpoints.',
      'Firehose cannot replay or feed custom consumers; put Data Streams in front when you need both.', 'Existing Kafka applications or Kafka APIs: Amazon MSK. Simple decoupling of workers: SQS.'])}`;
  const host = K.$(body, '#ki-svg'), msg = K.$(body, '#ki-msg');
  const draw = () => {
    const r = kinesisShards(KMB[st.mb], KREC[st.rec], st.cons, st.efo), od = st.mode === 'od';
    K.$(body, '#ki-calc').hidden = st.view !== 'kds';
    if (st.view === 'kds') {
      const lanes = Math.min(r.shards, 6), cs = Math.min(st.cons, 4), H = Math.max(150, lanes * 24 + 50, cs * 48 + 24), y0 = (H - lanes * 24) / 2 + 12;
      const ys = (i, n, top, gap) => top + i * gap;
      host.innerHTML = `${svgOpen('ki', 360, H, `Data stream with ${od ? 'on-demand capacity' : r.shards + ' shards'} feeding ${st.cons} consumer(s)${st.efo ? ' with enhanced fan-out' : ' sharing read throughput'}.`)}
        ${node('p', 'server', 34, H / 2, 'Producers', 58)}
        ${Array.from({ length: lanes }, (_, i) => `${wire([[64, H / 2], [96, ys(i, lanes, y0, 24)]], 'attach')}<rect class="x1-lane" x="96" y="${ys(i, lanes, y0, 24) - 9}" width="150" height="18" rx="9"/><path class="x1-flow" d="M100 ${ys(i, lanes, y0, 24)}H242"/><text class="x1-lbl x1-sm" x="171" y="${ys(i, lanes, y0, 24) + 3}">${od ? 'shard (managed)' : `shard ${i + 1}`}</text>`).join('')}
        ${r.shards > lanes ? `<text class="x1-lbl" x="171" y="${H - 6}">+${r.shards - lanes} more shards</text>` : ''}
        ${Array.from({ length: cs }, (_, j) => { const cy = (H - cs * 48) / 2 + 24 + j * 48; return (st.efo ? `<path class="x1-flow efo" d="M246 ${cy}H290"/>` : wire([[246, H / 2], [290, cy]], 'read')) + node('c' + j, 'lambda', 322, cy, `Consumer ${j + 1}`, 60); }).join('')}
        ${st.cons > cs ? `<text class="x1-lbl" x="322" y="${H - 4}">+${st.cons - cs}</text>` : ''}</svg>`;
      msg.textContent = od ? 'On-demand: Kinesis manages the shards. Pay per GB in and out plus a stream-hour charge; good for unknown or spiky traffic.'
        : `${r.shards} shard(s), set by ${r.why}. ${!st.efo && st.cons > 2 ? 'Many consumers share 2 MB/s per shard: enhanced fan-out removes that limit.' : ''}`;
      K.$(body, '#ki-stats').innerHTML = od ? '<div class="lab-stat"><b>Automatic</b><small>Shards (on-demand)</small></div>' : `<div class="lab-stat"><b>${r.shards}</b><small>Shards needed</small></div>` +
        Object.entries(r.need).map(([k, v]) => `<div class="lab-stat"><b>${v}</b><small>${e(k)}</small></div>`).join('');
    } else if (st.view === 'fh') {
      const dest = [['s3', 'S3'], ['redshift', 'Redshift'], ['search', 'OpenSearch'], ['globe', 'HTTP / Splunk']];
      host.innerHTML = `${svgOpen('ki', 360, 200, 'Firehose buffers incoming records by size or time, optionally transforms them with Lambda, then delivers to S3, Redshift, OpenSearch or HTTP endpoints.')}
        ${node('p', 'server', 34, 100, 'Producers', 58)}<path class="x1-flow" d="M64 100H140"/>
        <rect class="x1-tank" x="140" y="56" width="70" height="88" rx="10"/><rect class="x1-fill" x="144" y="60" width="62" height="80" rx="7"/><text class="x1-lbl" x="175" y="50">Firehose buffer</text><text class="x1-lbl x1-sm" x="175" y="158">size or time, first wins</text>
        ${node('l', 'lambda', 175, 184, 'Transform', 62)}
        ${dest.map(([i, l], j) => `<path class="x1-flow" d="M210 100L${292} ${34 + j * 44}"/>${node('d' + j, i, 318, 34 + j * 44, l, 70)}`).join('')}</svg>`;
      msg.textContent = 'Firehose has no shards and no consumer code: it fills a buffer and flushes it when the size or the time limit is reached, then retries delivery and can back up failed records to S3.';
    } else {
      host.innerHTML = `${svgOpen('ki', 360, 200, 'Amazon MSK: producers write to Kafka topics on brokers spread over three AZs; consumer groups read them.')}
        ${node('p', 'server', 34, 100, 'Producers', 58)}
        ${[0, 1, 2].map((i) => `<path class="x1-flow" d="M64 100L118 ${50 + i * 50}"/>`).join('')}
        ${[0, 1, 2].map((i) => `<rect class="grp grp-az" x="118" y="${28 + i * 50}" width="124" height="44" rx="10"/>${node('b' + i, 'server', 180, 50 + i * 50, `Broker AZ ${'abc'[i]}`, 92)}<path class="x1-flow" d="M226 ${50 + i * 50}L286 100"/>`).join('')}
        ${node('c', 'ecs', 316, 100, 'Consumers', 62)}</svg>`;
      msg.textContent = 'MSK runs Apache Kafka for you (provisioned brokers or MSK Serverless). Choose it when the app already uses Kafka APIs, tools or connectors.';
    }
  };
  bindSeg(K.$(body, '#ki-view'), (v) => { st.view = v; draw(); K.mark('kinesis', 1); });
  bindSeg(K.$(body, '#ki-mode'), (v) => { st.mode = v; draw(); });
  onRange(body, 'ki-mb', (v) => `${KMB[v]} MB/s`, (v) => { st.mb = v; draw(); K.mark('kinesis', 1); });
  onRange(body, 'ki-rec', (v) => KREC[v].toLocaleString(), (v) => { st.rec = v; draw(); });
  onRange(body, 'ki-c', String, (v) => { st.cons = v; draw(); });
  K.$(body, '#ki-efo').addEventListener('change', (ev) => { st.efo = ev.target.checked; draw(); });
  draw();
}

// ---------- 5. Step Functions ----------
const SF_NEW = { Task: 'Call a service', Choice: 'Amount over $100?', Parallel: 'Two branches at once', Map: 'For each item', Wait: 'Wait 30 s' };
function sfn(body) {
  let steps = [{ type: 'Task', name: 'Validate order' }, { type: 'Choice', name: 'Amount over $100?' }, { type: 'Parallel', name: 'Reserve stock + email' }, { type: 'Map', name: 'Pack each item' }, { type: 'Wait', name: 'Wait 30 s' }, { type: 'Task', name: 'Charge card', retry: true, catch: true }];
  let outcome = 'ok', runs = 0, run = 0;
  body.innerHTML = `<p class="lab-intro">Build a state machine from the five main state types, then run it. Make the last Task fail to see Retry and Catch at work.</p>
    <section class="card"><h3>${ico('stepfunctions')} Workflow</h3><div id="sf-svg"></div>
      <span class="lab-label">Last Task's result</span>${seg('Last Task result', [['ok', 'Succeeds'], ['once', 'Fails once'], ['always', 'Always fails']], outcome, 'sf-out')}
      <div class="x1-row">${btn('sf-run', 'Run execution', 'play')}</div><div class="lab-stats" id="sf-stats" aria-live="polite"></div><ul class="x1-log" id="sf-log" aria-live="polite"></ul></section>
    <section class="card"><h3>${ico('settings')} Build it</h3><div class="x1-row" role="group" aria-label="Add a state">${Object.keys(SF_NEW).map((t) => `<button type="button" class="btn ghost" data-add="${t}">${ico('next')}<span>${t}</span></button>`).join('')}</div>
      <ol class="x1-sf-list" id="sf-list"></ol></section>
    <section class="card"><h3>${ico('layers')} Standard vs Express</h3>${table('Standard and Express workflows compared', ['', 'Standard', 'Express'], [
      ['Longest run', '1 year', '5 minutes'], ['Semantics', 'Exactly-once', 'At-least-once (async) or at-most-once (sync)'], ['Price', 'Per state transition', 'Per execution, duration and memory'],
      ['History', '90 days, visual in the console', 'CloudWatch Logs (if turned on)'], ['.sync jobs and callbacks (task token)', 'Yes', 'No'], ['Fits', 'Long-running, human approval, auditable', 'High-volume events, IoT, streaming, more than 100,000 starts/s']])}</section>
    ${tips(['Step Functions coordinates services without glue code: SDK integrations call over 200 AWS services directly, so many steps need no Lambda.', 'Retry (ErrorEquals, IntervalSeconds, MaxAttempts, BackoffRate) and Catch (go to a fallback state) handle errors in the workflow instead of in your code.',
      'Wait for a person or an outside system: .waitForTaskToken callback (Standard only). Run a job and wait for it: .sync (for example Glue, ECS, Batch).', 'Map runs the same steps for every item; Distributed Map processes millions of S3 objects with up to 10,000 parallel child executions.',
      'Long workflows with an audit trail: Standard. High-volume, short event handling: Express. Prefer Step Functions over SWF for new designs.'])}`;
  const host = K.$(body, '#sf-svg'), list = K.$(body, '#sf-list'), log = K.$(body, '#sf-log');
  const lastTask = () => steps.map((s) => s.type).lastIndexOf('Task');
  let rows = [];
  const draw = () => {
    let y = 34; rows = [];
    const X = 150, parts = [];
    parts.push(`<circle class="x1-se" cx="${X}" cy="16" r="8"/><text class="x1-lbl" x="${X + 16}" y="20" text-anchor="start">Start</text>`);
    steps.forEach((s, i) => {
      const top = y, cls = `x1-st t-${s.type.toLowerCase()}`;
      parts.push(wire([[X, top - 12], [X, top]]));
      if (s.type === 'Choice') {
        parts.push(`<g class="${cls}" data-s="${i}"><polygon class="x1-shape" points="${X},${top} ${X + 70},${top + 18} ${X},${top + 36} ${X - 70},${top + 18}"/><text class="x1-lbl" x="${X}" y="${top + 22}">${e(s.name)}</text></g>`,
          wire([[X - 40, top + 28], [X - 70, top + 54]]), wire([[X + 40, top + 28], [X + 70, top + 54]]),
          `<g class="x1-st" data-s="${i}a"><rect class="x1-shape" x="${X - 124}" y="${top + 50}" width="108" height="26" rx="13"/><text class="x1-lbl" x="${X - 70}" y="${top + 67}">Yes: manual review</text></g>`,
          `<g class="x1-st" data-s="${i}b"><rect class="x1-shape" x="${X + 16}" y="${top + 50}" width="108" height="26" rx="13"/><text class="x1-lbl" x="${X + 70}" y="${top + 67}">Default: approve</text></g>`);
        y += 88;
      } else if (s.type === 'Parallel') {
        parts.push(`<g class="${cls}" data-s="${i}"><rect class="x1-shape x1-par" x="${X - 110}" y="${top}" width="220" height="62" rx="10"/><text class="x1-lbl" x="${X}" y="${top + 13}">Parallel: ${e(s.name)}</text></g>`,
          ...[0, 1].map((k) => `<g class="x1-st" data-s="${i}${'ab'[k]}"><rect class="x1-shape" x="${X - 100 + k * 104}" y="${top + 22}" width="96" height="30" rx="8"/><text class="x1-lbl" x="${X - 52 + k * 104}" y="${top + 41}">Branch ${'AB'[k]}</text></g>`));
        y += 74;
      } else if (s.type === 'Map') {
        parts.push(`<g class="${cls}" data-s="${i}"><rect class="x1-shape" x="${X - 110}" y="${top}" width="220" height="48" rx="10"/><text class="x1-lbl" x="${X - 50}" y="${top + 28}">Map: ${e(s.name)}</text></g>`,
          ...[0, 1, 2].map((k) => `<g class="x1-st" data-s="${i}m${k}"><rect class="x1-shape" x="${X + 30 + k * 24}" y="${top + 12}" width="20" height="24" rx="4"/><text class="x1-lbl x1-sm" x="${X + 40 + k * 24}" y="${top + 28}">${k + 1}</text></g>`));
        y += 60;
      } else {
        const tag = s.type === 'Task' && (s.retry || s.catch) ? ` (${[s.retry && 'Retry', s.catch && 'Catch'].filter(Boolean).join(' + ')})` : '';
        parts.push(`<g class="${cls}" data-s="${i}"><rect class="x1-shape" x="${X - 110}" y="${top}" width="220" height="34" rx="${s.type === 'Wait' ? 17 : 8}"/><text class="x1-lbl" x="${X}" y="${top + 21}">${s.type === 'Wait' ? 'Wait: ' : 'Task: '}${e(s.name + tag)}</text></g>`);
        if (s.catch) parts.push(wire([[X + 110, top + 17], [292, top + 17]], 'async'), `<g class="x1-st" data-s="${i}c"><rect class="x1-shape x1-catch" x="${286}" y="${top + 2}" width="68" height="30" rx="8"/><text class="x1-lbl" x="320" y="${top + 21}">Fallback</text></g>`);
        y += 46;
      }
      rows.push(i);
    });
    parts.push(wire([[X, y - 12], [X, y]]), `<g class="x1-st" data-s="end"><circle class="x1-se end" cx="${X}" cy="${y + 8}" r="9"/><text class="x1-lbl" x="${X + 16}" y="${y + 12}" text-anchor="start" id="sf-end">End</text></g>`);
    host.innerHTML = `${svgOpen('sf', 360, y + 24, `State machine with ${steps.length} states: ${steps.map((s) => s.type + ' ' + s.name).join(', ')}.`)}${parts.join('')}</svg>`;
    list.innerHTML = steps.map((s, i) => `<li><span class="x1-sf-n"><b>${e(s.type)}</b> ${e(s.name)}</span>
      ${s.type === 'Task' ? `<label class="lab-check"><input type="checkbox" data-opt="retry" data-i="${i}" ${s.retry ? 'checked' : ''}><span>Retry</span></label><label class="lab-check"><input type="checkbox" data-opt="catch" data-i="${i}" ${s.catch ? 'checked' : ''}><span>Catch</span></label>` : ''}
      <span class="x1-sf-b"><button type="button" class="btn ghost icon" data-mv="-1" data-i="${i}" aria-label="Move ${e(s.name)} up" ${i ? '' : 'disabled'}>${ico('back', 16).replace('<svg ', '<svg style="transform:rotate(90deg)" ')}</button>
      <button type="button" class="btn ghost icon" data-mv="1" data-i="${i}" aria-label="Move ${e(s.name)} down" ${i < steps.length - 1 ? '' : 'disabled'}>${ico('next', 16).replace('<svg ', '<svg style="transform:rotate(90deg)" ')}</button>
      <button type="button" class="btn ghost icon" data-rm="${i}" aria-label="Remove ${e(s.name)}" ${steps.length > 1 ? '' : 'disabled'}>${ico('x', 16)}</button></span></li>`).join('');
    K.$$(body, '[data-add]').forEach((b) => { b.disabled = steps.length >= 8; });
  };
  const on = (svg, id, cls = 'on') => svg.querySelector(`[data-s="${id}"]`)?.classList.add(cls);
  const exec = async () => {
    const my = ++run, svg0 = () => K.$(host, 'svg'); draw(); log.innerHTML = ''; runs++;
    let trans = 0, status = 'Succeeded'; const lt = lastTask();
    const step = async (ms = 550) => { await sleep(ms); return my === run && body.isConnected; };
    for (const i of rows) {
      const s = steps[i], svg = svg0(); on(svg, i); trans++;
      if (s.type === 'Choice') { const yes = runs % 2 === 1; on(svg, i + (yes ? 'a' : 'b')); logLine(log, true, `Choice: ${yes ? 'amount is over $100, take the manual review branch' : 'no rule matched, take the Default branch'}.`); }
      else if (s.type === 'Parallel') { on(svg, i + 'a'); on(svg, i + 'b'); logLine(log, true, 'Parallel: both branches run at the same time; the state ends when both finish.'); }
      else if (s.type === 'Map') { for (let k = 0; k < 3; k++) { on(svg, `${i}m${k}`); if (!(await step(250))) return; } logLine(log, true, 'Map: ran the same steps for each of 3 items (concurrency can be limited).'); }
      else if (s.type === 'Wait') logLine(log, true, 'Wait: paused 30 s. In a Standard workflow waiting costs nothing.');
      else if (i === lt && outcome !== 'ok') {
        on(svg, i, 'bad'); logLine(log, false, `${s.name} failed (States.TaskFailed).`);
        let ok = false;
        if (s.retry) for (let a = 1; a <= 3; a++) {
          if (!(await step())) return;
          trans++; logLine(log, outcome === 'once', `Retry ${a} after ${2 * 2 ** (a - 1)} s (IntervalSeconds 2, BackoffRate 2): ${outcome === 'once' ? 'succeeded' : 'failed again'}.`);
          if (outcome === 'once') { ok = true; svg.querySelector(`[data-s="${i}"]`).classList.remove('bad'); break; }
        }
        if (!ok) {
          if (s.catch) { if (!(await step())) return; on(svg, i + 'c'); trans++; status = 'Succeeded (caught)'; logLine(log, true, 'Catch: the error goes to the Fallback state (refund, notify), so the execution still ends cleanly.'); }
          else { status = 'Failed'; logLine(log, false, s.retry ? 'Retries used up and no Catch: the execution fails.' : 'No Retry or Catch: the execution fails at once.'); }
          break;
        }
      } else logLine(log, true, `Task: ${s.name} done.`);
      if (!(await step())) return;
    }
    const svg = svg0(); on(svg, 'end', status === 'Failed' ? 'bad' : 'on'); K.$(svg, '#sf-end').textContent = status;
    K.$(body, '#sf-stats').innerHTML = `<div class="lab-stat ${status === 'Failed' ? 'bad' : 'ok'}"><b>${e(status)}</b><small>Execution status</small></div><div class="lab-stat"><b>${trans}</b><small>State transitions (Standard bills each one)</small></div>`;
    K.mark('sfn', 1);
  };
  list.addEventListener('click', (ev) => {
    const b = ev.target.closest('button'); if (!b) return; run++;
    const i = +b.dataset.i;
    if (b.dataset.rm != null) steps.splice(+b.dataset.rm, 1);
    else if (b.dataset.mv) { const j = i + +b.dataset.mv; [steps[i], steps[j]] = [steps[j], steps[i]]; }
    draw();
    const f = K.$(list, `[data-i="${Math.min(i + (+b.dataset.mv || 0), steps.length - 1)}"][data-mv]`) || K.$(list, 'button:not([disabled])'); f?.focus();
  });
  list.addEventListener('change', (ev) => { const c = ev.target; if (c.dataset.opt) { steps[+c.dataset.i][c.dataset.opt] = c.checked; run++; draw(); K.$(list, `[data-opt="${c.dataset.opt}"][data-i="${c.dataset.i}"]`)?.focus(); } });
  K.$$(body, '[data-add]').forEach((b) => b.addEventListener('click', () => { if (steps.length < 8) { steps.push({ type: b.dataset.add, name: SF_NEW[b.dataset.add] }); run++; draw(); } }));
  bindSeg(K.$(body, '#sf-out'), (v) => { outcome = v; });
  K.$(body, '#sf-run').addEventListener('click', exec);
  draw();
}

// ---------- 6. API Gateway ----------
const AG_FEAT = [['IAM (SigV4) authorization', 1, 1, 1], ['Cognito user pool / JWT authorizer', 1, 1, 0], ['Lambda authorizer', 1, 1, 1], ['API keys and usage plans', 1, 0, 0], ['Response caching', 1, 0, 0],
  ['AWS WAF', 1, 0, 0], ['Request validation (models)', 1, 0, 1], ['Private endpoint (VPC only)', 1, 0, 0], ['Edge-optimized endpoint', 1, 0, 0], ['Two-way messages (server push)', 0, 0, 1], ['Lowest price and latency for proxy APIs', 0, 1, 0]];
const AG_AUTH = {
  iam: ['IAM authorization', 'iam', 'Callers sign requests with SigV4 using IAM credentials; API Gateway checks IAM policies. Best for AWS services, other accounts and apps that already have AWS credentials (for example from a Cognito identity pool).'],
  cog: ['Cognito user pool authorizer', 'cognito', 'The client signs in to a user pool and sends the JWT in a header; API Gateway validates it with no code. HTTP APIs use a JWT authorizer that works with any OIDC provider, Cognito included.'],
  lam: ['Lambda authorizer', 'lambda', 'Your function checks a bearer token (OAuth, SAML assertion, custom) or request parameters and returns an IAM policy. The result can be cached (TTL) to save invocations.'],
  key: ['API key', 'key', 'NOT authorization. An API key identifies a client for a usage plan (rate, burst, daily or monthly quota) on REST APIs. Keys are easy to share or leak: combine them with a real authorizer.'],
};
const AG_EP = { edge: ['Edge-optimized (REST only)', 'Requests enter through the nearest CloudFront point of presence: best for clients all over the world. The API itself still lives in one Region.'],
  reg: ['Regional', 'For clients in the same Region, or when you put your own CloudFront distribution (with your cache and WAF settings) in front. HTTP and WebSocket APIs are Regional.'],
  priv: ['Private (REST only)', 'Reachable only from VPCs through an interface VPC endpoint for execute-api, controlled by a resource policy. Never exposed to the internet.'] };
function apigw(body) {
  const st = { type: 0, rps: 3000, rate: 1000, cache: false };
  body.innerHTML = `<p class="lab-intro">Pick the API type, the way callers prove who they are, and see what throttling and caching do to a second of traffic.</p>
    <section class="card"><h3>${ico('apigateway')} Which API type?</h3>${seg('API type', [['0', 'REST API'], ['1', 'HTTP API'], ['2', 'WebSocket API']], '0', 'ag-type')}<ul class="x1-feat" id="ag-feat"></ul></section>
    <section class="card"><h3>${ico('lock')} Who is calling?</h3>${seg('Authorization', Object.entries(AG_AUTH).map(([k, v]) => [k, v[0]]), 'iam', 'ag-auth')}<div class="lab-info" id="ag-auth-o" aria-live="polite"></div></section>
    <section class="card"><h3>${ico('bolt')} Throttling and caching</h3>${range('ag-rps', 'Incoming requests per second', 100, 10000, st.rps, 100)}${range('ag-rate', 'Stage rate limit (requests/s)', 100, 10000, st.rate, 100)}
      ${check('ag-cache', 'Turn on the stage cache (REST only; assume 60% of requests hit)')}<div id="ag-svg"></div><div class="x1-row">${btn('ag-go', 'Send one second of traffic', 'play')}</div><div class="lab-stats" id="ag-stats" aria-live="polite"></div></section>
    <section class="card"><h3>${ico('globe')} Endpoint type</h3>${seg('Endpoint type', Object.entries(AG_EP).map(([k, v]) => [k, v[0]]), 'edge', 'ag-ep')}<p class="lab-info" id="ag-ep-o" aria-live="polite"></p></section>
    ${tips(['Default throttling: 10,000 requests per second per account per Region, burst 5,000 (soft limits). Over the limit, callers get HTTP 429 Too Many Requests.', 'Usage plans with API keys set per-client rate, burst and quota (REST APIs) to meter or monetise an API. API keys are not a security control.',
      'Caching is for REST API stages: TTL 300 s by default, 0 to 3,600 s, cache size 0.5 to 237 GB. Clients can bypass it with Cache-Control: max-age=0 if allowed.', 'HTTP APIs are cheaper and faster for Lambda or HTTP proxy APIs with JWT auth; choose REST for API keys, caching, WAF, request validation or private endpoints.',
      'REST API integration timeout is 29 s by default (Regional and private APIs can request more); HTTP APIs allow up to 30 s. REST payloads up to 10 MB, WebSocket messages up to 128 KB. Long work: return at once and hand off to SQS or Step Functions.', 'Real-time two-way chat, games or dashboards: WebSocket API ($connect, $disconnect, $default routes).'])}`;
  const feat = () => { K.$(body, '#ag-feat').innerHTML = AG_FEAT.map((f) => `<li>${pill(!!f[st.type + 1], f[st.type + 1] ? 'yes' : 'no')}<span>${e(f[0])}</span></li>`).join(''); };
  const auth = (k) => { const a = AG_AUTH[k]; K.$(body, '#ag-auth-o').innerHTML = `<div class="lab-info-head"><span style="color:${col(a[1])}">${ico(a[1], 28)}</span><b>${e(a[0])}</b></div><p>${e(a[2])}</p>`; };
  const ep = (k) => { K.$(body, '#ag-ep-o').textContent = AG_EP[k][1]; };
  const calc = () => { const ok = Math.min(st.rps, st.rate), thr = st.rps - ok, hit = st.cache ? Math.round(ok * 0.6) : 0; return { ok, thr, hit, be: ok - hit }; };
  const stats = () => { const c = calc(); K.$(body, '#ag-stats').innerHTML = `<div class="lab-stat ${c.thr ? 'bad' : 'ok'}"><b>${c.thr.toLocaleString()}</b><small>Throttled (429)</small></div><div class="lab-stat"><b>${c.hit.toLocaleString()}</b><small>Served from cache</small></div><div class="lab-stat"><b>${c.be.toLocaleString()}</b><small>Reach the Lambda backend</small></div>`; };
  const draw = () => {
    K.$(body, '#ag-svg').innerHTML = `${svgOpen('ag', 360, 120, 'Clients send requests to API Gateway; throttled requests get 429, cached responses return from the gateway, the rest go to Lambda.')}
      ${wire([[64, 60], [150, 60]], 'sync')}${wire([[210, 60], [290, 60]], 'sync')}${node('cl', 'users', 34, 60, 'Clients', 58)}${node('gw', 'apigateway', 180, 60, st.cache ? 'Gateway + cache' : 'API Gateway', 84)}${node('fn', 'lambda', 322, 60, 'Lambda', 58)}
      <text class="x1-lbl" x="108" y="100">429 when over the limit</text></svg>
      <ul class="lab-legend"><li><span class="sw x1-sw-ok"></span>Answered</li><li><span class="sw x1-sw-bad"></span>Throttled (429)</li><li><span class="sw x1-sw-w"></span>From cache</li></ul>`;
    stats();
  };
  const go = async () => {
    draw(); const svg = K.$(body, '#ag-svg svg'), c = calc(), n = 12;
    const kinds = Array.from({ length: n }, (_, i) => { const f = (i + 0.5) / n; return f < c.thr / st.rps ? 'thr' : f < (c.thr + c.hit) / st.rps ? 'hit' : 'be'; });
    await Promise.all(kinds.map(async (k, i) => { await sleep(i * 110); return fly(svg, k === 'thr' ? [[34, 60], [150, 60], [34, 74]] : k === 'hit' ? [[34, 60], [180, 60], [34, 46]] : [[34, 60], [180, 60], [322, 60], [34, 46]], k === 'thr' ? 'bad' : k === 'hit' ? 'dns' : 'ok', 380); }));
    K.mark('apigw', 1);
  };
  bindSeg(K.$(body, '#ag-type'), (v) => { st.type = +v; feat(); K.mark('apigw', 1); });
  bindSeg(K.$(body, '#ag-auth'), auth);
  bindSeg(K.$(body, '#ag-ep'), ep);
  onRange(body, 'ag-rps', (v) => v.toLocaleString(), (v) => { st.rps = v; stats(); });
  onRange(body, 'ag-rate', (v) => v.toLocaleString(), (v) => { st.rate = v; stats(); });
  K.$(body, '#ag-cache').addEventListener('change', (ev) => { st.cache = ev.target.checked; draw(); });
  K.$(body, '#ag-go').addEventListener('click', go);
  feat(); auth('iam'); ep('edge'); draw();
}

// ---------- 7. Cognito ----------
const CG_POS = { user: [48, 40], idp: [180, 40], pool: [312, 40], jwt: [312, 130], idpool: [180, 130], sts: [48, 130], creds: [180, 220], s3: [312, 220] };
const CG_SRC = {
  pool: ['User pool sign-in', ['user', 'pool', 'jwt', 'idpool', 'sts', 'creds', 's3']], social: ['Social (Google, Apple, Facebook, Amazon)', ['user', 'idp', 'pool', 'jwt', 'idpool', 'sts', 'creds', 's3']],
  saml: ['SAML 2.0 (corporate IdP)', ['user', 'idp', 'pool', 'jwt', 'idpool', 'sts', 'creds', 's3']], oidc: ['OIDC provider', ['user', 'idp', 'pool', 'jwt', 'idpool', 'sts', 'creds', 's3']], guest: ['Guest (unauthenticated)', ['user', 'idpool', 'sts', 'creds', 's3']] };
const CG_TXT = (src) => ({
  user: 'The app user opens the mobile or web app.',
  idp: { social: 'The user signs in with the social provider; the user pool federates and maps the attributes.', saml: 'The user signs in at the company IdP (for example AD FS or Entra ID); it sends a SAML assertion to the user pool.', oidc: 'The user signs in at the OIDC provider; the user pool exchanges the code for its tokens.' }[src] || '',
  pool: src === 'pool' ? 'User pool: checks the username and password, MFA and Lambda triggers. Authentication: who are you?' : 'User pool: creates or links a federated user, so every login ends up with the same tokens.',
  jwt: 'The user pool returns JWTs: ID token (who), access token (scopes for your APIs), refresh token. API Gateway or an ALB can check these directly.',
  idpool: src === 'guest' ? 'Identity pool: guest access is turned on, so it hands out the unauthenticated role, with no sign-in.' : 'Identity pool: trusts the user pool, swaps the ID token for an AWS identity and picks the authenticated IAM role (or a rule-based role).',
  sts: 'STS (AssumeRoleWithWebIdentity): issues temporary credentials for that role, valid for a short time.',
  creds: 'The app gets an access key, secret key and session token: no long-term keys are stored in the app.',
  s3: 'The app calls S3 directly. A policy variable like ${cognito-identity.amazonaws.com:sub} limits each user to their own prefix.',
});
function cognito(body) {
  let src = 'pool', i = 0, run = 0;
  body.innerHTML = `<p class="lab-intro">User pools sign people in (authentication). Identity pools turn that sign-in into temporary AWS credentials (authorization to AWS). Follow one sign-in to an S3 upload.</p>
    <section class="card"><span class="lab-label">How does the user sign in?</span>${seg('Sign-in source', Object.entries(CG_SRC).map(([k, v]) => [k, v[0]]), src, 'cg-src')}
      <div id="cg-svg"></div><div class="x1-row">${btn('cg-play', 'Play the flow', 'play')}${btn('cg-next', 'Next step', 'next', 'ghost')}${btn('cg-reset', 'Reset', 'refresh', 'ghost')}</div>
      <ol class="x1-steps" id="cg-steps"></ol></section>
    <section class="card"><h3>${ico('layers')} User pool vs identity pool</h3>${table('Cognito user pools and identity pools compared', ['', 'User pool', 'Identity pool'], [
      ['Answers', 'Who are you? (authentication)', 'What AWS resources can you use? (authorization)'], ['Gives you', 'JWTs: ID, access, refresh tokens', 'Temporary AWS credentials from STS'],
      ['Features', 'Sign-up, sign-in, MFA, managed login pages, Lambda triggers, federation (SAML, OIDC, social)', 'Authenticated and guest IAM roles, role mapping rules, attributes for access control'], ['Used with', 'API Gateway, ALB, your own backend', 'Direct calls to S3, DynamoDB and other AWS APIs']])}</section>
    ${tips(['"Millions of mobile users", "sign-up and sign-in", "social login": Cognito user pool. "Give app users temporary AWS credentials to S3 or DynamoDB": identity pool.', 'Never put long-term IAM access keys in a mobile app; use an identity pool and STS.',
      'An ALB can authenticate users with a Cognito user pool or any OIDC provider before requests reach the targets.', 'Employees signing in to AWS accounts and business apps: IAM Identity Center, not Cognito.',
      'Per-user data: IAM policy variables such as ${cognito-identity.amazonaws.com:sub} in the role policy give each user their own S3 prefix or DynamoDB partition key.'])}`;
  const host = K.$(body, '#cg-svg'), list = K.$(body, '#cg-steps');
  const labels = { user: ['users', 'App user'], idp: ['globe', 'External IdP'], pool: ['cognito', 'User pool'], jwt: ['key', 'JWT tokens'], idpool: ['cognito', 'Identity pool'], sts: ['iam', 'STS'], creds: ['lock', 'Temp creds'], s3: ['s3', 'Amazon S3'] };
  const draw = () => {
    const path = CG_SRC[src][1], txt = CG_TXT(src);
    host.innerHTML = `${svgOpen('cg', 360, 252, `Token flow for ${CG_SRC[src][0]}: ${path.join(' to ')}.`)}
      ${path.slice(1).map((n, k) => wire([CG_POS[path[k]], CG_POS[n]], 'x1-path')).join('')}
      ${Object.entries(labels).map(([k, [ic, l]]) => node(k, ic, ...CG_POS[k], l, 72).replace('class="x1-n"', `class="x1-n${path.includes(k) ? '' : ' dim'}"`)).join('')}</svg>`;
    list.innerHTML = path.map((n, k) => `<li data-k="${k}"><b>${e(labels[n][1])}</b> ${e(txt[n])}</li>`).join('');
    i = 0;
  };
  const step = async () => {
    const path = CG_SRC[src][1], svg = K.$(host, 'svg');
    if (i >= path.length) return false;
    if (i > 0) await fly(svg, [CG_POS[path[i - 1]], CG_POS[path[i]]], 'ok', 500);
    setCls(svg, path[i], 'on'); K.$$(list, 'li').forEach((li) => li.classList.toggle('on', +li.dataset.k === i));
    i++; if (i === path.length) K.mark('cognito', 1);
    return true;
  };
  const play = async () => { const my = ++run; draw(); while (my === run && body.isConnected && (await step())) await sleep(350); };
  bindSeg(K.$(body, '#cg-src'), (v) => { src = v; run++; draw(); });
  K.$(body, '#cg-play').addEventListener('click', play);
  K.$(body, '#cg-next').addEventListener('click', () => { run++; step(); });
  K.$(body, '#cg-reset').addEventListener('click', () => { run++; draw(); });
  draw();
}

// ---------- 8. VPC packet tracer ----------
const PK_POS = { inet: [48, 28], s3: [312, 28], igw: [130, 70], nat: [140, 138], pub: [228, 138], priv: [112, 222], lam: [180, 222], rds: [248, 222], gwe: [318, 104], vpc: [322, 206], tgw: [318, 300], onp: [44, 300], vgw: [132, 300] };
const PK_SRC = [['inet', 'Internet user'], ['pub', 'EC2 in public subnet'], ['priv', 'EC2 in private subnet'], ['onp', 'On-premises server'], ['lam', 'Lambda in VPC']];
const PK_DST = [['s3', 'Amazon S3'], ['net', 'The internet'], ['rds', 'RDS in private subnet'], ['vpc', 'Another VPC']];
export function tracePacket(s, d, gwe, link) { // hops: [node, kind, text]; ok: true | false | null
  const H = [], add = (n, k, t) => H.push([n, k, t]), ok = () => ({ hops: H, ok: true }), no = () => ({ hops: H, ok: false });
  const toVpc = () => { add('tgw', 'gw', link === 'tgw' ? 'Transit Gateway: its route table forwards the packet to the other VPC attachment. A transitive hub for many VPCs, VPNs and Direct Connect.' : 'VPC peering connection: private and one-to-one, not transitive; the CIDR blocks must not overlap.');
    add('vpc', 'ok', 'The other VPC needs a route back to your CIDR, and its security group must allow the traffic.'); };
  if (s === 'inet') {
    add('inet', 'start', 'An internet user sends a request.');
    if (d === 's3') { add('s3', 'ok', 'Goes to the S3 public endpoint over HTTPS and never enters your VPC. S3 checks the bucket policy, IAM and Block Public Access. Public content is better served through CloudFront with origin access control.'); return ok(); }
    if (d === 'net') return { hops: H, ok: null, msg: 'The user is already on the internet. Pick a destination inside AWS.' };
    if (d === 'rds') { add('igw', 'gw', 'The internet gateway only reaches resources with a public IP in a subnet whose route table sends 0.0.0.0/0 to it.');
      add('rds', 'bad', 'The database is in a private subnet with no public IP and no route to the internet gateway: unreachable from the internet, by design. Users reach an ALB in public subnets; the app tier talks to the database.'); return no(); }
    add('tgw', 'bad', 'Transit Gateway and peering carry private traffic between your networks only; there is no way in from the internet. Publish the service with a public ALB or CloudFront.'); return no();
  }
  if (s === 'onp') {
    add('onp', 'start', 'A server in the data centre sends the packet.');
    if (d === 'vpc') {
      if (link === 'pcx') { add('vgw', 'gw', 'The VPN or Direct Connect ends at this VPC\'s virtual private gateway.'); add('tgw', 'bad', 'Peering is not transitive: on-premises traffic cannot pass through this VPC into the peered VPC. Use a Transit Gateway.'); return no(); }
      add('tgw', 'gw', 'The VPN (or Direct Connect gateway) is attached to the Transit Gateway, which routes to every attached VPC.'); add('vpc', 'ok', 'The other VPC\'s route table points the on-premises CIDR at the Transit Gateway, and its security group allows it.'); return ok();
    }
    add('vgw', 'gw', 'Site-to-Site VPN (IPsec over the internet) or Direct Connect (private line) ends at the virtual private gateway. Route propagation adds the on-premises routes.');
    if (d === 'net') { add('igw', 'bad', 'No edge-to-edge routing: traffic from a VPN or Direct Connect cannot leave through the VPC\'s internet gateway or NAT gateway. On-premises uses its own internet link (or a central egress VPC behind a Transit Gateway).'); return no(); }
    if (d === 'rds') { add('rds', 'chk', 'The private subnet route table sends replies for the on-premises CIDR back to the virtual private gateway; the network ACL allows both directions.'); add('rds', 'ok', 'The RDS security group allows the on-premises CIDR on the database port.'); return ok(); }
    add('gwe', 'gw', gwe ? 'A gateway endpoint cannot be used from on-premises: it only serves traffic that starts in the VPC. Use an S3 interface endpoint (PrivateLink); on-premises reaches its private IPs over the VPN or Direct Connect.' : 'S3 interface endpoint (PrivateLink): private IPs in your subnets that on-premises reaches over the VPN or Direct Connect.');
    add('s3', 'ok', 'S3 receives the request privately. (Another option: a Direct Connect public virtual interface to the S3 public endpoints.)'); return ok();
  }
  add(s, 'start', { pub: 'EC2 instance in the public subnet (it has a public IP).', priv: 'EC2 instance in the private subnet (private IP only).', lam: 'A Lambda function attached to the VPC sends traffic through an ENI in the private subnet, using the function\'s security group. It never gets a public IP, even in a public subnet.' }[s]);
  add(s, 'chk', 'Security group: the outbound rule allows it (the default allows all outbound). Security groups are stateful, so the reply is allowed back in automatically.');
  const nacl = () => add(s, 'chk', `Network ACL of the ${s === 'pub' ? 'public' : 'private'} subnet: stateless, so outbound must allow the traffic and inbound must allow the reply on ephemeral ports 1024-65535.`);
  if (d === 'rds') { nacl(); add(s, 'chk', 'Route table: the local route (10.0.0.0/16 to local) covers every subnet in the VPC and cannot be removed.');
    add('rds', 'ok', `The RDS security group allows the database port from the source security group (reference the group, not IP addresses).${s === 'lam' ? ' Many concurrent functions? Put RDS Proxy in between to pool connections.' : ''}`); return ok(); }
  if (d === 'vpc') { nacl(); add(s, 'chk', `Route table: the other VPC's CIDR points to ${link === 'tgw' ? 'the Transit Gateway (tgw-...)' : 'the peering connection (pcx-...)'}.`); toVpc(); return ok(); }
  if (d === 's3' && gwe) { add(s, 'chk', 'Route table: the S3 prefix list (pl-...) points to the gateway endpoint. The most specific route wins over 0.0.0.0/0.');
    add('gwe', 'gw', 'Gateway endpoint: free, traffic stays on the AWS network, and an endpoint policy can limit which buckets are reachable.'); add('s3', 'ok', 'S3 accepts it. A bucket policy can require aws:SourceVpce so only this endpoint gets in.'); return ok(); }
  nacl();
  if (s === 'pub') { add('pub', 'chk', 'Route table of the public subnet: 0.0.0.0/0 points to the internet gateway.'); add('igw', 'gw', 'Internet gateway: swaps the private IP for the instance\'s public IP (or Elastic IP).'); }
  else { add(s, 'chk', 'Route table of the private subnet: 0.0.0.0/0 points to the NAT gateway.'); add('nat', 'gw', 'NAT gateway: replaces the source with its public IP. A zonal NAT gateway sits in a public subnet (one per AZ for resilience); the regional mode (Nov 2025) spans AZs by itself. Billed per hour and per GB processed.'); add('igw', 'gw', 'The public subnet route table sends it on to the internet gateway.'); }
  if (d === 's3') add('s3', 'ok', s === 'pub' ? 'Reaches the S3 public endpoint. It works, but a gateway endpoint is private and free.' : 'Reaches S3, but every GB pays NAT processing. A free S3 gateway endpoint (tick the box) skips the NAT gateway.');
  else add('inet', 'ok', s === 'pub' ? 'Reaches the internet. Because the instance has a public IP, the internet can also start connections to it if the security group allows them.'
    : `Reaches the internet, outbound only: nobody on the internet can start a connection to it. For IPv6, use an egress-only internet gateway.${s === 'lam' ? ' A Lambda function that is not attached to a VPC has internet access without any of this.' : ''}`);
  return ok();
}
function packet(body) {
  const st = { s: 'priv', d: 's3', gwe: false, link: 'tgw' }; let run = 0;
  body.innerHTML = `<p class="lab-intro">Choose where a packet starts and where it goes. Then send it and follow every hop: route tables, gateways, endpoints, security groups and network ACLs.</p>
    <section class="card"><span class="lab-label">From</span>${seg('Source', PK_SRC, st.s, 'pk-s')}<span class="lab-label">To</span>${seg('Destination', PK_DST, st.d, 'pk-d')}
      ${check('pk-gwe', 'The VPC has an S3 gateway endpoint in its route tables')}<span class="lab-label">Link to the other VPC</span>${seg('Link', [['tgw', 'Transit Gateway'], ['pcx', 'VPC peering']], st.link, 'pk-link')}
      <div id="pk-svg"></div><div class="x1-row">${btn('pk-go', 'Send the packet', 'play')}</div><p class="lab-info" id="pk-res" aria-live="polite"></p><ol class="x1-steps" id="pk-hops"></ol></section>
    ${tips(['Public subnet = its route table has 0.0.0.0/0 to an internet gateway. Instances there still need a public IP or Elastic IP to be reached.', 'Private instances reach the internet through a NAT gateway: classic zonal ones sit in a public subnet, one per AZ for high availability (since Nov 2025 a regional NAT gateway can span AZs on its own). IPv6 uses an egress-only internet gateway.',
      'S3 and DynamoDB gateway endpoints are free route-table targets; interface endpoints (PrivateLink) cost per hour and per GB but work from on-premises and peered networks.', 'Security groups: stateful, allow rules only, on the ENI. Network ACLs: stateless, allow and deny, numbered rules, on the subnet; remember ephemeral ports for replies.',
      'Peering is not transitive and has no edge-to-edge routing; Transit Gateway is the hub for many VPCs and on-premises networks.'])}`;
  const host = K.$(body, '#pk-svg'), hopsEl = K.$(body, '#pk-hops'), res = K.$(body, '#pk-res');
  const lbl = { inet: ['globe', 'Internet'], s3: ['s3', 'Amazon S3'], igw: ['igw', 'IGW'], nat: ['nat', 'NAT GW'], pub: ['ec2', 'EC2 public'], priv: ['ec2', 'EC2 private'], lam: ['lambda', 'Lambda ENI'], rds: ['rds', 'RDS'],
    gwe: ['endpoint', 'S3 endpoint'], vpc: ['vpc', 'Other VPC'], tgw: ['transitgateway', 'TGW / peering'], onp: ['building', 'On-premises'], vgw: ['vpn', 'VPN / DX'] };
  const cur = () => tracePacket(st.s, st.d, st.gwe, st.link);
  const KIND = { start: ['info', 'Start'], chk: ['filter', 'Check'], gw: ['next', 'Hop'], ok: ['check', 'Arrives'], bad: ['x', 'Blocked'] };
  const draw = () => {
    const r = cur(), used = new Set(r.hops.map((h) => h[0])), seq = r.hops.map((h) => h[0]).filter((n, i, a) => n !== a[i - 1]);
    host.innerHTML = `${svgOpen('pk', 360, 330, `Network map: VPC with public and private subnets, internet gateway, NAT gateway, S3 endpoint, Transit Gateway or peering, and on-premises link. Path: ${[...used].map((n) => lbl[n][1]).join(', ')}.`)}
      <rect class="grp grp-vpc" x="66" y="64" width="228" height="206" rx="12"/><text class="grp-l" x="172" y="60">VPC 10.0.0.0/16</text>
      <rect class="grp grp-pub" x="76" y="100" width="208" height="62" rx="10"/><text class="grp-l" x="82" y="112">Public subnet</text>
      <rect class="grp grp-pri" x="76" y="178" width="208" height="84" rx="10"/><text class="grp-l" x="82" y="190">Private subnet</text>
      ${seq.length > 1 ? wire(seq.map((n) => PK_POS[n]), 'x1-path') : ''}${Object.entries(lbl).map(([k, [ic, l]]) => node(k, ic, ...PK_POS[k], l, k === 'tgw' ? 76 : 62).replace('class="x1-n"', `class="x1-n${used.has(k) ? '' : ' dim'}"`)).join('')}</svg>`;
    hopsEl.innerHTML = r.hops.map(([n, k, t], i) => `<li data-k="${i}" class="k-${k}">${ico(KIND[k][0], 16)}<span><b>${e(KIND[k][1])}: ${e(lbl[n][1])}.</b> ${e(t)}</span></li>`).join('');
    res.textContent = r.msg || 'Press "Send the packet" to animate the path.';
    K.$(body, '#pk-go').disabled = r.ok === null;
  };
  const go = async () => {
    const my = ++run, r = cur(); draw(); const svg = K.$(host, 'svg'); let prev = null;
    for (const [i, [n, k]] of r.hops.entries()) {
      if (my !== run || !body.isConnected) return;
      if (prev && prev !== n) await fly(svg, [PK_POS[prev], PK_POS[n]], k === 'bad' ? 'bad' : 'ok', 480); else await sleep(320);
      if (my !== run) return;
      setCls(svg, n, k === 'bad' ? 'bad' : 'on');
      K.$$(hopsEl, 'li').forEach((li) => li.classList.toggle('on', +li.dataset.k === i)); prev = n;
    }
    res.textContent = r.ok ? 'Delivered. Read the steps to see which rules made it possible.' : 'Blocked. The red step explains why and what to use instead.';
    K.mark('packet', 1);
  };
  bindSeg(K.$(body, '#pk-s'), (v) => { st.s = v; run++; draw(); });
  bindSeg(K.$(body, '#pk-d'), (v) => { st.d = v; run++; draw(); });
  bindSeg(K.$(body, '#pk-link'), (v) => { st.link = v; run++; draw(); });
  K.$(body, '#pk-gwe').addEventListener('change', (ev) => { st.gwe = ev.target.checked; run++; draw(); });
  K.$(body, '#pk-go').addEventListener('click', go);
  draw();
}

// ---------- 9. Security services chooser ----------
const SEC = [
  ['shield', 'Shield', 'shield', 0, 'DDoS protection. Standard is free and automatic at layers 3 and 4. Advanced (paid) adds enhanced detection for CloudFront, Route 53, Global Accelerator, ELB and Elastic IPs, the Shield Response Team, cost protection for scaling during an attack, and AWS WAF at no extra cost on protected resources.'],
  ['waf', 'WAF', 'waf', 0, 'Layer 7 web ACLs on CloudFront, ALB, API Gateway, AppSync, Cognito user pools, App Runner and Verified Access: SQL injection, cross-site scripting, rate-based rules, IP sets, geo match, managed rule groups, Bot Control.'],
  ['fms', 'Firewall Manager', 'organizations', 0, 'Central policies across all accounts in AWS Organizations: WAF rules, Shield Advanced, security groups, Network Firewall and Route 53 Resolver DNS Firewall, applied automatically to new accounts and resources.'],
  ['nfw', 'Network Firewall', 'filter', 1, 'Managed stateful firewall and intrusion prevention for VPC traffic: deep packet inspection, domain allow and deny lists, Suricata-compatible rules. Traffic is routed through firewall endpoints in dedicated subnets.'],
  ['guardduty', 'GuardDuty', 'guardduty', 2, 'Threat detection with machine learning and threat intelligence over CloudTrail, VPC Flow Logs and DNS logs, plus optional S3, EKS, RDS login, Lambda, runtime and malware protection. It produces findings; it does not block.'],
  ['inspector', 'Inspector', 'target', 2, 'Automated vulnerability management: scans EC2 instances, container images in ECR and Lambda functions for software vulnerabilities (CVEs) and unintended network exposure.'],
  ['macie', 'Macie', 'lock', 3, 'Discovers sensitive data such as PII and credentials in S3 using machine learning and pattern matching, and reports bucket security and access issues.'],
  ['cloudtrail', 'CloudTrail', 'cloudtrail', 4, 'Records API activity: who did what, when and from where. Event history keeps 90 days of management events; trails deliver to S3 for longer, data events are optional, CloudTrail Lake can query them.'],
  ['config', 'Config', 'config', 4, 'Records resource configurations and their history, evaluates them with Config rules and conformance packs, and can auto-remediate with Systems Manager Automation.'],
  ['aa', 'IAM Access Analyzer', 'iam', 4, 'Finds resources shared outside your account or organization (S3 buckets, IAM roles, KMS keys, Lambda, SQS, Secrets Manager and more), unused access, validates policies, and generates least-privilege policies from CloudTrail activity.'],
  ['hub', 'Security Hub', 'layers', 5, 'One place for findings from GuardDuty, Inspector, Macie, Access Analyzer, Firewall Manager and partners, across accounts and Regions, with automated checks against standards such as AWS Foundational Security Best Practices and CIS. (Its posture checks are now named Security Hub CSPM.)'],
  ['detective', 'Detective', 'search', 5, 'Investigates the root cause of findings: builds a behavior graph from CloudTrail, VPC Flow Logs, GuardDuty findings and EKS audit logs so you can follow what an entity did over time.'],
];
const SEC_BANDS = ['Edge', 'Network', 'Workloads', 'Data', 'Audit', 'Findings'];
const SEC_Q = [['Detect cryptocurrency mining on EC2 instances', 'guardduty'], ['Unusual API calls from a known malicious IP address', 'guardduty'], ['Scan EC2 instances and container images for software vulnerabilities (CVEs)', 'inspector'],
  ['Find credit card numbers and other PII stored in S3 buckets', 'macie'], ['One dashboard of findings from many security services across all accounts', 'hub'], ['Investigate the root cause of a GuardDuty finding with a graph of related activity', 'detective'],
  ['See how a security group\'s rules changed over the last month', 'config'], ['Flag and auto-remediate unencrypted EBS volumes', 'config'], ['Find out which IAM user deleted an S3 bucket', 'cloudtrail'],
  ['Block SQL injection and cross-site scripting in front of an ALB', 'waf'], ['Rate-limit requests from a single IP address to an API', 'waf'], ['Large DDoS attacks: 24/7 response team and protection from scaling charges', 'shield'],
  ['Apply the same WAF rules to every account in the organization automatically', 'fms'], ['Filter outbound VPC traffic by domain name with stateful inspection (IPS)', 'nfw'],
  ['Find S3 buckets and IAM roles shared with an external account', 'aa'], ['Generate a least-privilege policy from a role\'s past activity', 'aa']];
function secsvc(body) {
  let q = 0, score = 0, answered = 0, order = [...SEC_Q.keys()].sort(() => Math.random() - 0.5);
  body.innerHTML = `<p class="lab-intro">Twelve security services that exam answers mix up. See where each one works, then match exam phrases to services.</p>
    <section class="card"><h3>${ico('shield')} Where each service works</h3><div id="ss-svg"></div><span class="lab-label">What do you need?</span>
      <div class="lab-seg" role="group" aria-label="Security services" id="ss-pick">${SEC.map((s) => `<button type="button" class="lab-seg-b" data-v="${s[0]}" aria-pressed="false">${e(s[1])}</button>`).join('')}</div><div class="lab-info" id="ss-info" aria-live="polite">Pick a service to see what it does.</div></section>
    <section class="card"><h3>${ico('target')} What does the exam phrase point to?</h3><p class="x1-q-p" id="ss-q" aria-live="polite"></p><div class="lab-opts x1-opts" id="ss-opts"></div><p class="lab-info" id="ss-fb" aria-live="polite"></p>
      <div class="x1-row">${btn('ss-next', 'Next phrase', 'next', 'ghost')}</div><div class="lab-stats" id="ss-score"></div></section>
    ${tips(['Detects threats (findings only): GuardDuty. Finds vulnerabilities (CVEs): Inspector. Finds sensitive data in S3: Macie.', 'Who did it (API calls): CloudTrail. What changed and is it compliant: Config. Investigate a finding: Detective. Collect all findings and score posture: Security Hub.',
      'Layer 7 rules (SQL injection, rate limits, geo blocks): WAF. DDoS with response team and cost protection: Shield Advanced. Same rules in every account: Firewall Manager.', 'Inspect and filter traffic inside or leaving a VPC (IPS, domain lists): Network Firewall. Security groups and NACLs do not filter by domain.',
      'Anything shared with outside accounts, or least-privilege policy generation: IAM Access Analyzer.'])}`;
  const host = K.$(body, '#ss-svg');
  const draw = (hi) => {
    host.innerHTML = `${svgOpen('ss', 360, 6 * 46 + 6, `Security services by layer: ${SEC_BANDS.map((b, i) => `${b}: ${SEC.filter((s) => s[3] === i).map((s) => s[1]).join(', ')}`).join('; ')}.`)}
      ${SEC_BANDS.map((b, i) => `<rect class="x1-band" x="2" y="${4 + i * 46}" width="356" height="40" rx="10"/><text class="x1-lbl x1-band-t" x="10" y="${28 + i * 46}" text-anchor="start">${e(b)}</text>`).join('')}
      ${SEC.map((s) => { const k = SEC.filter((x) => x[3] === s[3]).indexOf(s); return node(s[0], s[2], 128 + k * 90, 24 + s[3] * 46, s[1].replace('IAM ', ''), 86).replace('class="x1-n"', `class="x1-n x1-chip${hi === s[0] ? ' on' : ''}"`); }).join('')}</svg>`;
  };
  const pick = (id) => {
    const s = SEC.find((x) => x[0] === id); draw(id);
    K.$$(body, '#ss-pick .lab-seg-b').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === id)));
    K.$(body, '#ss-info').innerHTML = `<div class="lab-info-head"><span style="color:${col(s[2])}">${ico(s[2], 28)}</span><b>${e(s[1])}</b></div><p>${e(s[4])}</p>`;
  };
  const ask = () => {
    const [phrase, ans] = SEC_Q[order[q % order.length]];
    const others = SEC.filter((s) => s[0] !== ans).sort(() => Math.random() - 0.5).slice(0, 3).map((s) => s[0]);
    const opts = [ans, ...others].sort(() => Math.random() - 0.5);
    K.$(body, '#ss-q').textContent = `"${phrase}"`;
    K.$(body, '#ss-opts').innerHTML = opts.map((id) => { const s = SEC.find((x) => x[0] === id); return `<button type="button" class="lab-opt" data-v="${id}"><span style="color:${col(s[2])}">${ico(s[2], 20)}</span><span>${e(s[1])}</span></button>`; }).join('');
    K.$(body, '#ss-fb').textContent = ''; K.$(body, '#ss-next').hidden = true;
  };
  K.$(body, '#ss-opts').addEventListener('click', (ev) => {
    const b = ev.target.closest('.lab-opt'); if (!b || b.disabled) return;
    const ans = SEC_Q[order[q % order.length]][1], right = b.dataset.v === ans, s = SEC.find((x) => x[0] === ans);
    answered++; score += right;
    K.$$(body, '#ss-opts .lab-opt').forEach((o) => { o.disabled = true; if (o.dataset.v === ans) o.classList.add('x1-right'); else if (o === b) o.classList.add('x1-wrong'); });
    K.$(body, '#ss-fb').innerHTML = `${pill(right, right ? 'Right' : 'Not quite')} <b>${e(s[1])}</b>: ${e(s[4])}`;
    pick(ans); K.$(body, '#ss-next').hidden = false; K.$(body, '#ss-next').focus();
    K.$(body, '#ss-score').innerHTML = `<div class="lab-stat ${score === answered ? 'ok' : ''}"><b>${score} / ${answered}</b><small>Correct</small></div>`;
    if (answered >= 5) K.mark('secsvc', 1);
  });
  K.$(body, '#ss-next').addEventListener('click', () => { q++; ask(); K.$(body, '#ss-opts .lab-opt')?.focus(); });
  K.$(body, '#ss-pick').addEventListener('click', (ev) => { const b = ev.target.closest('.lab-seg-b'); if (b) pick(b.dataset.v); });
  draw(); ask();
}

export const RENDER = Object.fromEntries(Object.entries({ aurora, dynamo, sqs, kinesis, sfn, apigw, cognito, packet, secsvc }).map(([k, f]) => [k, page(f)]));
