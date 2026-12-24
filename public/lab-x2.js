// Extra Visual Lab pages (x2). Contract: see lab.js (PAGES + RENDER; renderers get (body, arg, ctx, kit)).
// Pages: data transfer costs, Savings Plans vs RIs, backup timeline, availability, placement groups, containers,
// analytics pipeline, Azure RBAC + Policy, Kubernetes scheduling + HPA. All markup is built from static strings.
import { icon, SERVICES, CATEGORY_COLORS } from './icons.js';

export const PAGES = [
  { id: 'dtcost', s: 'Cost', t: 'Data transfer cost map', d: 'Which network paths are free and which cost', i: 'globe', k: 'egress cross-az inter-region nat gateway endpoint peering transit gateway cloudfront' },
  { id: 'savings', s: 'Cost', t: 'Savings Plans vs RIs', d: 'Discount against flexibility, plus a quiz', i: 'chart', k: 'compute savings plan reserved instance convertible zonal regional spot capacity reservation sagemaker' },
  { id: 'backup', s: 'Resilience', t: 'Backup and restore timeline', d: 'Drag the disaster, see what you can restore', i: 'backup', k: 'pitr snapshot rds aws backup vault lock dlm ebs s3 versioning replication' },
  { id: 'avail', s: 'Resilience', t: 'Availability calculator', d: 'Series, parallel and the nines', i: 'target', k: 'sla nines downtime multi-az multi-region composite' },
  { id: 'placement', s: 'Compute', t: 'EC2 placement groups', d: 'Cluster, spread, partition on racks', i: 'server', k: 'cluster spread partition ena efa instance store hpc' },
  { id: 'containers', s: 'Compute', t: 'Containers chooser', d: 'ECS, Fargate, EKS, ECR, roles', i: 'ecs', k: 'ecs eks fargate karpenter ecr app runner task role execution role service' },
  { id: 'analytics', s: 'Integration', t: 'Analytics pipeline builder', d: 'Ingest, store, catalog, query', i: 'athena', k: 'kinesis firehose msk dms glue lake formation athena redshift spectrum emr opensearch quicksight data lake' },
  { id: 'azrbac', s: 'Other exams', t: 'Azure RBAC and Policy', d: 'Scopes, inheritance and policy effects', i: 'layers', k: 'az-900 az-104 management group subscription resource group role assignment deny audit modify' },
  { id: 'k8ssched', s: 'Other exams', t: 'Kubernetes scheduling lab', d: 'Taints, affinity, requests and HPA', i: 'k8s', k: 'cka taint toleration node affinity requests limits qos hpa autoscaler' },
];

// ---------- Helpers (lab.js helpers are not exported; markup matches lab.css classes) ----------
let K = null; // kit from lab.js (mark)
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (r, s) => r.querySelector(s);
const $$ = (r, s) => [...r.querySelectorAll(s)];
const ic = (n, s = 18) => icon(n, s);
const col = (n) => CATEGORY_COLORS[SERVICES[n]?.cat] || 'var(--brand)';
const done = (id) => K.mark(id, 1);
const seg = (label, items, cur, id) => `<div class="lab-seg" role="group" aria-label="${esc(label)}" id="${id}">${items.map(([v, l]) =>
  `<button type="button" class="lab-seg-b" data-v="${esc(v)}" aria-pressed="${v === cur}">${esc(l)}</button>`).join('')}</div>`;
const bindSeg = (el, fn) => $$(el, '.lab-seg-b').forEach((b) => b.addEventListener('click', () => {
  $$(el, '.lab-seg-b').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); fn(b.dataset.v);
}));
const range = (id, l, min, max, v, step = 1) => `<div class="lab-slider"><label for="${id}"><span>${esc(l)}</span><output id="${id}-o" for="${id}"></output></label>
  <input class="lab-range" id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${v}"></div>`;
function onRange(root, id, fmt, fn) {
  const el = $(root, `#${id}`), o = $(root, `#${id}-o`);
  const go = () => { o.textContent = fmt(+el.value); };
  go(); el.addEventListener('input', () => { go(); fn(+el.value); });
  return el;
}
const tips = (list) => `<section class="card lab-traps"><h3>${ic('flag')} Exam tips</h3><ul class="lab-list">${list.map((w) => `<li>${esc(w)}</li>`).join('')}</ul></section>`;
const fig = (vb, title, inner, cls = '') => `<svg class="arch x2-svg ${cls}" viewBox="${vb}" role="img" aria-label="${esc(title)}"><title>${esc(title)}</title>${inner}</svg>`;
// A labelled service box centred on (x, y).
const node = (x, y, ico, label, w = 72, color = col(ico), cls = '') => `<g class="x2-n ${cls}" transform="translate(${x - w / 2} ${y - 15})" style="color:${color}">
  <rect width="${w}" height="30" rx="9"/><g transform="translate(6 6)">${icon(ico, 18)}</g><text x="${(w + 22) / 2}" y="19">${esc(label)}</text></g>`;
const box = (x, y, w, h, label, cls = '') => `<rect class="grp ${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="10"/><text class="grp-l" x="${x + 6}" y="${y + 13}">${esc(label)}</text>`;
const pill = (x, y, t, kind) => { const w = t.length * 6.2 + 12; return `<g class="x2-pill ${kind}" transform="translate(${x} ${y})"><rect x="${-w / 2}" y="-8" width="${w}" height="16" rx="8"/><text y="4">${esc(t)}</text></g>`; };
const money = (v) => `$${v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2)}`;
const log = (ok, html) => `<li class="${ok ? 'ok' : 'bad'}">${ic(ok ? 'check' : 'x', 16)}<span>${html}</span></li>`;

// One-question-at-a-time quiz. items: [question, [options], correctIndex, why]
function quiz(host, items, onDone) {
  let i = 0, score = 0;
  const show = () => {
    if (i >= items.length) {
      host.innerHTML = `<p class="iq-msg ${score >= items.length - 1 ? 'ok' : 'bad'}">${ic('trophy', 20)} ${score} of ${items.length} right</p><button type="button" class="btn ghost small x2-again">${ic('refresh', 16)} Try again</button>`;
      $(host, '.x2-again').addEventListener('click', () => { i = 0; score = 0; show(); });
      onDone(score); return;
    }
    const [q, opts, ok, why] = items[i];
    host.innerHTML = `<p class="muted small">Question ${i + 1} of ${items.length}</p><p class="x2-q"><b>${esc(q)}</b></p>
      <div class="lab-opts">${opts.map((o, k) => `<button type="button" class="lab-opt" style="--i:${k}" data-k="${k}"><span class="lab-opt-k">${'ABCD'[k]}</span><span>${esc(o)}</span></button>`).join('')}</div><div class="x2-fb" aria-live="polite"></div>`;
    $$(host, '.lab-opt').forEach((b) => b.addEventListener('click', () => {
      const k = +b.dataset.k;
      $$(host, '.lab-opt').forEach((x) => { x.disabled = true; if (+x.dataset.k === ok) x.classList.add('right'); });
      if (k === ok) score++; else b.classList.add('wrong');
      $(host, '.x2-fb').innerHTML = `<p class="iq-msg ${k === ok ? 'ok' : 'bad'}">${ic(k === ok ? 'check' : 'x', 18)} ${k === ok ? 'Right' : 'Not quite'}</p><p>${esc(why)}</p>
        <button type="button" class="btn small x2-next">${i + 1 < items.length ? 'Next' : 'See score'} ${ic('next', 16)}</button>`;
      $(host, '.x2-next').focus();
      $(host, '.x2-next').addEventListener('click', () => { i++; show(); });
    }));
  };
  show();
}

// =====================================================================================================
// 1. Data transfer cost map
// =====================================================================================================
// [id, button label, path d, pill text, pill x, pill y, free|paid, rule, cost(GB per month)] (illustrative us-east-1 list prices)
const DT = [
  ['in', 'Internet in', 'M172 37 L110 120', 'Free', 141, 78, 'free', 'Data coming in from the internet to AWS is free.', () => 0],
  ['out', 'Internet out', 'M131 128 L228 37', '$0.09', 184, 78, 'paid', 'Data out to the internet is charged per GB and tiered (about $0.09/GB for the first 10 TB in us-east-1). The first 100 GB a month, summed across services, is free.', (g) => Math.max(0, g - 100) * 0.09],
  ['az', 'Same AZ', 'M97 150 L97 200', 'Free', 97, 175, 'free', 'Between instances in the same AZ over private IP addresses: free. Through a public or Elastic IP it is charged like cross-AZ traffic.', () => 0],
  ['xaz', 'Cross-AZ', 'M131 135 L179 135', '$0.01', 155, 135, 'paid', 'Between AZs in one Region: $0.01/GB out of one AZ and $0.01/GB into the other, so $0.02 per GB moved. RDS Multi-AZ replication to the standby is not charged.', (g) => g * 0.02],
  ['reg', 'Inter-Region', 'M247 135 L295 135', '$0.02', 271, 135, 'paid', 'Out of one Region into another: about $0.02/GB from the sending Region (varies by Region pair); the receiving side pays nothing. S3 Cross-Region Replication and inter-Region peering pay this too.', (g) => g * 0.02],
  ['cfo', 'Origin to CloudFront', 'M62 295 C14 290 14 60 46 37', 'Free', 18, 170, 'free', 'From an AWS origin (S3, EC2, ALB) to CloudFront edge locations: free.', () => 0],
  ['cf', 'CloudFront to users', 'M102 22 L162 22', '$0.085', 132, 9, 'paid', 'CloudFront to viewers: about $0.085/GB in North America and Europe, cheaper than EC2 to the internet, and the first 1 TB a month is free. Cached content also takes load off the origin.', (g) => Math.max(0, g - 1000) * 0.085],
  ['nat', 'Via NAT gateway', 'M133 215 L177 215 M213 230 C213 282 170 295 133 295', '$0.045', 155, 215, 'paid', 'A private instance reaching S3 through a NAT gateway pays NAT data processing (about $0.045/GB) plus about $0.045 per hour for the gateway (about $33 a month). For S3 and DynamoDB use a gateway endpoint instead.', (g) => g * 0.045 + 33],
  ['gwe', 'Gateway endpoint', 'M97 230 L97 280', 'Free', 97, 255, 'free', 'A gateway VPC endpoint for S3 or DynamoDB has no hourly or per-GB charge, and S3 to EC2 in the same Region is free. Interface endpoints (PrivateLink) cost about $0.01 per hour per AZ plus $0.01/GB.', () => 0],
  ['peer', 'VPC peering', 'M240 150 C262 175 272 240 293 255', 'Peer', 262, 205, 'paid', 'VPC peering has no hourly charge. Inside one AZ the traffic is free; across AZs it is $0.01/GB each way; across Regions it is the inter-Region rate. Peering is not transitive.', (g) => g * 0.02],
  ['tgw', 'Transit Gateway', 'M245 150 C290 165 318 195 322 247', 'TGW', 312, 192, 'paid', 'Transit Gateway: about $0.05 per hour per attachment plus $0.02/GB processed. A hub for many VPCs and on-premises networks; every GB is charged, even inside one AZ where peering is free, plus the hourly attachments.', (g) => g * 0.02 + 73],
];
const GBS = [10, 100, 500, 1000, 5000, 10000, 50000];
function dtcost(body) {
  const st = { p: 'out', gb: 3, seen: new Set() };
  const nodes = node(60, 22, 'cloudfront', 'CloudFront', 84) + node(200, 22, 'globe', 'Internet', 76, 'var(--muted)')
    + node(97, 135, 'ec2', 'EC2 A1') + node(97, 215, 'ec2', 'EC2 A2') + node(213, 135, 'ec2', 'EC2 B1') + node(213, 215, 'nat', 'NAT GW')
    + node(97, 295, 's3', 'S3') + node(329, 135, 'ec2', 'EC2') + node(329, 262, 'vpc', 'VPC 2');
  const groups = box(34, 60, 240, 258, 'Region A', 'grp-region') + box(44, 96, 108, 150, 'AZ a', 'grp-az') + box(160, 96, 106, 150, 'AZ b', 'grp-az')
    + box(284, 60, 90, 120, 'Region B', 'grp-region') + box(284, 200, 90, 118, 'Other VPC', 'grp-vpc');
  const paths = DT.map(([id, , d, t, x, y, k]) => `<g class="x2-path ${k}" data-p="${id}"><path class="x2-hit" d="${d}"/><path class="wire" d="${d}"/><path class="pkt" pathLength="100" d="${d}"/>${pill(x, y, t, k)}</g>`).join('');
  body.innerHTML = `<p class="lab-intro">Tap a path on the map (or a button below) to see the rule. Green pills are free, orange pills cost per GB. Prices are illustrative us-east-1 list prices: learn the rules, not the cents.</p>
    <section class="card"><div class="lab-diagram">${fig('0 0 380 326', 'AWS data transfer map: internet, CloudFront, two AZs in Region A, Region B, a NAT gateway, S3 and another VPC', groups + paths + nodes, 'x2-dt')}</div>
      <div class="lab-nodes" role="group" aria-label="Network paths">${DT.map(([id, l, , , , , k]) => `<button type="button" class="lab-node-btn" data-p="${id}" aria-pressed="false">${ic(k === 'free' ? 'check' : 'bolt', 16)}${esc(l)}</button>`).join('')}</div>
      <div class="lab-info" id="dt-info" aria-live="polite"></div>${range('dt-gb', 'Data per month', 0, GBS.length - 1, st.gb)}
      <p class="muted small" id="dt-seen"></p></section>
    ${tips(['Inbound data is free; you pay for data out to the internet, across AZs and across Regions.', 'Same AZ over private IP is free, so chatty tiers can share an AZ when resilience allows.',
      'Private subnets pulling lots of S3 or DynamoDB data: a gateway endpoint (free) instead of a NAT gateway (per-GB processing).', 'Serve global users with CloudFront: origin fetches from AWS origins are free and the edge rate is lower than EC2 egress.',
      'Few VPCs: peering is cheapest. Many VPCs or on-premises: Transit Gateway, which adds hourly attachment and per-GB processing charges.'])}`;
  const info = $(body, '#dt-info');
  const draw = () => {
    const p = DT.find((x) => x[0] === st.p), gb = GBS[st.gb];
    $$(body, '.x2-path').forEach((g) => g.classList.toggle('on', g.dataset.p === st.p));
    $$(body, '.lab-node-btn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.p === st.p)));
    info.innerHTML = `<div class="lab-info-head">${ic(p[6] === 'free' ? 'check' : 'bolt', 22)}<div><b>${esc(p[1])}</b><span class="lab-pill ${p[6] === 'free' ? 'allow' : 'deny'}">${p[6] === 'free' ? 'Free' : 'Charged'}</span></div></div>
      <p>${esc(p[7])}</p><p class="small"><b>${gb.toLocaleString('en-US')} GB a month on this path: about ${money(p[8](gb))}</b> (illustrative)</p>`;
    $(body, '#dt-seen').textContent = `${st.seen.size} of ${DT.length} paths explored`;
  };
  const pick = (id) => { st.p = id; st.seen.add(id); if (st.seen.size >= 6) done('dtcost'); draw(); };
  $$(body, '.x2-path').forEach((g) => g.addEventListener('click', () => pick(g.dataset.p)));
  $$(body, '.lab-node-btn').forEach((b) => b.addEventListener('click', () => pick(b.dataset.p)));
  onRange(body, 'dt-gb', (v) => `${GBS[v].toLocaleString('en-US')} GB`, (v) => { st.gb = v; draw(); });
  st.seen.add(st.p); draw();
}

// =====================================================================================================
// 2. Savings Plans vs Reserved Instances vs Spot vs Capacity Reservations
// =====================================================================================================
// flex: 0 fixed type+AZ, 1 size/AZ, 2 family/OS, 3 Region/service. w: which workloads it covers. term: needs 1-3 yr.
const SV = [
  { id: 'od', n: 'On-Demand', d: 0, flex: 3, term: 0, w: 'all', note: 'Pay by the second (60-second minimum, Linux and Windows) with no commitment. Short, spiky or unknown workloads.' },
  { id: 'spot', n: 'Spot Instances', d: 90, flex: 3, term: 0, intr: true, w: 'ec2', note: 'Spare capacity at up to 90% off. AWS can reclaim it with a 2-minute warning. Stateless, fault-tolerant, flexible jobs.' },
  { id: 'csp', n: 'Compute Savings Plan', d: 66, flex: 3, term: 1, w: 'mixed', note: 'Commit to a $/hour spend for 1 or 3 years. Applies to any EC2 family, size, AZ, Region, OS and tenancy, and to Fargate and Lambda.' },
  { id: 'isp', n: 'EC2 Instance Savings Plan', d: 72, flex: 1, term: 1, w: 'ec2', note: 'Commit to one instance family in one Region (say m7i in eu-west-1). Size, AZ, OS and tenancy can change.' },
  { id: 'smsp', n: 'SageMaker AI Savings Plan', d: 64, flex: 3, term: 1, w: 'sm', note: 'Commit to $/hour of SageMaker AI usage (any instance family, size, Region, component) for 1 or 3 years.' },
  { id: 'sri', n: 'Standard RI, regional', d: 72, flex: 1, term: 1, w: 'ec2', note: 'Fixed instance attributes for 1 or 3 years. Regional scope: any AZ, size flexible (Linux, default tenancy), no capacity reservation. Can be sold on the RI Marketplace.' },
  { id: 'zri', n: 'Standard RI, zonal', d: 72, flex: 0, term: 1, w: 'ec2', cap: true, note: 'Scoped to one AZ: reserves capacity there, but no size flexibility.' },
  { id: 'cri', n: 'Convertible RI', d: 66, flex: 2, term: 1, w: 'ec2', note: 'Can be exchanged for another family, OS or tenancy of equal or greater value. Cannot be sold on the RI Marketplace.' },
  { id: 'odcr', n: 'On-Demand Capacity Reservation', d: 0, flex: 0, term: 0, w: 'ec2', cap: true, note: 'Reserves capacity in one AZ for as long as you need, no term. You pay the On-Demand rate whether you use it or not; Savings Plans or regional RIs can discount it.' },
];
const FLEX = ['One instance type in one AZ', 'Change size or AZ', 'Change family or OS', 'Change Region, or move to Fargate or Lambda'];
const SV_Q = [
  ['A database server will run 24/7 on m7i in us-east-1 for 3 years. Its size may change. Biggest discount?', ['EC2 Instance Savings Plan', 'Compute Savings Plan', 'Spot Instances', 'On-Demand'], 0, 'EC2 Instance Savings Plans give up to 72% and still let the size, AZ and OS change inside the family and Region.'],
  ['The company is moving from EC2 to Fargate and Lambda over the next year and wants a commitment discount that follows the workloads.', ['Standard RI', 'EC2 Instance Savings Plan', 'Compute Savings Plan', 'Convertible RI'], 2, 'Only Compute Savings Plans apply to EC2, Fargate and Lambda together.'],
  ['Nightly image rendering can restart from checkpoints and must be as cheap as possible.', ['Spot Instances', 'Zonal Standard RI', 'Compute Savings Plan', 'Capacity Reservation'], 0, 'Interruption-tolerant batch work is the Spot use case: up to 90% off.'],
  ['A 2-week ticket sale needs guaranteed capacity in us-east-1a, with no long-term commitment.', ['Regional Standard RI', 'Compute Savings Plan', 'On-Demand Capacity Reservation', 'Spot Instances'], 2, 'Capacity Reservations reserve capacity in an AZ for any duration without a 1 or 3-year term. Savings Plans never reserve capacity.'],
  ['3-year commitment, but the team expects to change instance family and OS later and wants to stay with RIs.', ['Standard RI', 'Convertible RI', 'Zonal RI', 'Spot block'], 1, 'Convertible RIs can be exchanged for other families, OS or tenancy.'],
  ['Which option can you sell on the RI Marketplace if plans change?', ['Convertible RI', 'Compute Savings Plan', 'Standard RI', 'EC2 Instance Savings Plan'], 2, 'Only Standard RIs can be listed on the Reserved Instance Marketplace.'],
];
function savings(body) {
  const st = { w: 'ec2', flex: 1, term: 1, intr: false, cap: false, seen: false };
  body.innerHTML = `<p class="lab-intro">Set what the workload needs. Options that fit are ranked by their maximum discount against On-Demand.</p>
    <section class="card"><span class="lab-label">Workload</span>${seg('Workload', [['ec2', 'EC2 only'], ['mixed', 'EC2 + Fargate + Lambda'], ['sm', 'SageMaker AI']], st.w, 'sv-w')}
      ${range('sv-flex', 'Flexibility you need', 0, 3, st.flex)}${range('sv-term', 'Longest commitment you accept', 0, 1, st.term)}
      <label class="lab-check"><input type="checkbox" id="sv-intr"><span>Workload can be interrupted</span></label>
      <label class="lab-check"><input type="checkbox" id="sv-cap"><span>Must have guaranteed capacity in one AZ</span></label></section>
    <section class="card"><h3>${ic('chart')} Maximum discount vs On-Demand</h3><div class="lab-bars x2-sv" aria-live="polite"></div>
      <p class="muted small">"Up to" figures AWS publishes (3-year, all upfront). Savings Plans and RIs are billing discounts; only zonal RIs and Capacity Reservations reserve capacity.</p></section>
    <section class="card"><h3>${ic('target')} Which fits this scenario?</h3><div id="sv-quiz"></div></section>
    ${tips(['Savings Plans: commit to $/hour. Compute SP (up to 66%) is the most flexible; EC2 Instance SP (up to 72%) locks family and Region.', 'Standard RI up to 72%, Convertible RI up to 66% (exchangeable). Regional RIs give AZ and size flexibility; zonal RIs reserve capacity.',
      'Need capacity guaranteed in an AZ without a term: On-Demand Capacity Reservation (pay even if unused).', 'Spot: up to 90% off, 2-minute interruption notice. Never for a single critical database.', 'Mix them: baseline on Savings Plans, peaks On-Demand, flexible batch on Spot.'])}`;
  const draw = () => {
    const rows = SV.map((o) => {
      let why = '';
      if (st.w === 'sm' ? !['smsp', 'od'].includes(o.id) : o.id === 'smsp') why = st.w === 'sm' ? 'Does not cover SageMaker' : 'SageMaker only';
      else if (st.w === 'mixed' && o.w === 'ec2') why = 'Covers EC2 only';
      else if (o.term > st.term) why = 'Needs a 1 or 3-year term';
      else if (o.intr && !st.intr) why = 'Can be interrupted';
      else if (st.cap && !o.cap) why = 'Does not reserve capacity';
      else if (o.flex < st.flex) why = 'Not flexible enough';
      return { ...o, why };
    }).sort((a, b) => (!a.why - !b.why) * -1 || b.d - a.d);
    const best = rows.find((r) => !r.why);
    $(body, '.x2-sv').innerHTML = rows.map((r) => `<div class="lab-bar x2-svrow${r.why ? ' off' : ''}"><span class="lab-bar-l">${esc(r.n)}</span>
      <span class="lab-bar-t"><span class="lab-bar-f${r.why ? ' muted-f' : ''}" style="transform:scaleX(${Math.max(0.01, r.d / 100)})"></span></span>
      <span class="lab-bar-v">${r.d ? `up to <b>${r.d}%</b>` : 'no discount'} ${r.why ? `<span class="lab-pill deny">${ic('x', 12)} ${esc(r.why)}</span>` : `<span class="lab-pill allow">${ic('check', 12)} ${r === best ? 'Best fit' : 'Fits'}</span>`}<small class="muted">${esc(r.note)}</small></span></div>`).join('');
  };
  bindSeg($(body, '#sv-w'), (v) => { st.w = v; draw(); });
  onRange(body, 'sv-flex', (v) => FLEX[v], (v) => { st.flex = v; draw(); });
  onRange(body, 'sv-term', (v) => v ? '1 or 3 years' : 'None', (v) => { st.term = v; draw(); });
  $(body, '#sv-intr').addEventListener('change', (e) => { st.intr = e.target.checked; draw(); });
  $(body, '#sv-cap').addEventListener('change', (e) => { st.cap = e.target.checked; draw(); });
  draw();
  quiz($(body, '#sv-quiz'), SV_Q, () => done('savings'));
}

// =====================================================================================================
// 3. Backup and restore timeline
// =====================================================================================================
const BK = [
  { id: 'pitr', n: 'RDS automated backups + PITR', ico: 'rds', kind: 'range' },
  { id: 'man', n: 'RDS manual snapshots (14 and 30 days ago)', ico: 'rds', pts: [14, 30] },
  { id: 'xr', n: 'Snapshot copies in a second Region (14 days)', ico: 'globe', daily: 14 },
  { id: 'ab', n: 'AWS Backup vault with Vault Lock (35 days)', ico: 'backup', daily: 35 },
  { id: 'dlm', n: 'EBS snapshots by Data Lifecycle Manager (keep 7)', ico: 'ebs', daily: 7 },
  { id: 's3', n: 'S3 versioning + Cross-Region Replication (30 days)', ico: 's3', kind: 'range', max: 30 },
];
// scenario -> per mechanism: true = usable, string = why not, null = not applicable
const BK_SC = {
  corrupt: { t: 'Bad data written', d: 'A bug overwrote data. The database, volumes and buckets still exist.', pitr: true, man: true, xr: true, ab: true, dlm: true, s3: true },
  deleted: { t: 'Database deleted', d: 'Someone deleted the RDS DB instance without a final snapshot.', pitr: 'Automated backups are deleted with the instance unless you chose to retain them', man: true, xr: true, ab: true, dlm: null, s3: null },
  region: { t: 'Region outage', d: 'The whole primary Region is unavailable for hours.', pitr: 'Lives in the failed Region (unless cross-Region automated backup replication is on)', man: 'Lives in the failed Region until copied', xr: true, ab: 'Vault is in the failed Region: add a copy rule to another Region', dlm: 'Same Region: add a DLM cross-Region copy rule', s3: true },
  ransom: { t: 'Ransomware with admin rights', d: 'An attacker with stolen admin credentials deletes the data and every backup they can.', pitr: 'Attacker deletes the instance and its backups', man: 'Attacker deletes the snapshots', xr: 'Same account: the copies are deleted too', ab: true, dlm: 'Snapshots deleted (Recycle Bin with a lock could help)', s3: 'Versions can be deleted: Object Lock or MFA Delete stops that' },
};
const fmtAge = (d) => d <= 0 ? 'just now' : d < 1 ? `${Math.round(d * 24)} h ago` : `${+d.toFixed(2)} days ago`;
function restorePoint(m, g, ret) {
  if (m.kind === 'range') { const max = m.max || ret; return g <= max ? { p: Math.max(g, 5 / 1440), exact: true } : null; }
  const pts = m.pts || Array.from({ length: m.daily }, (_, k) => k + 0.5); // nightly snapshots, now is midday
  const p = pts.filter((x) => x >= g).sort((a, b) => a - b)[0];
  return p === undefined ? null : { p };
}
function backup(body) {
  const st = { sc: 'corrupt', g: 3, ret: 7, seen: new Set(['corrupt']) };
  const W = 360, L = 10, R = 10, D = 40, X = (a) => L + (W - L - R) * (1 - a / D);
  body.innerHTML = `<p class="lab-intro">Pick a disaster, then drag the red line (or use the slider) to the last moment your data was still good. Each row shows the restore points that exist; the list says what you can get back.</p>
    <section class="card"><span class="lab-label">Disaster</span>${seg('Disaster', Object.entries(BK_SC).map(([k, v]) => [k, v.t]), st.sc, 'bk-sc')}
      <p class="lab-info" id="bk-d"></p><div class="lab-diagram x2-tl" id="bk-tl"></div>
      ${range('bk-g', 'Last good moment', 0, D, D - st.g, 0.25)}${range('bk-r', 'RDS backup retention', 1, 35, st.ret)}</section>
    <section class="card"><h3>${ic('backup')} What can you restore?</h3><ul class="sg-log" id="bk-out" aria-live="polite"></ul></section>
    ${tips(['RDS automated backups: retention 1 to 35 days (0 turns them off), point-in-time restore to any second in the window, usually up to the last 5 minutes. A restore always creates a new DB instance.',
      'Manual snapshots stay until you delete them, even after the instance is gone. Copy snapshots (or replicate automated backups) to another Region for regional DR.',
      'AWS Backup: one backup plan (schedule, retention, copy to other Regions or accounts) for RDS, Aurora, EBS, EFS, DynamoDB, S3 and more. Vault Lock in compliance mode makes backups WORM: nobody, not even root, can delete them early.',
      'EBS snapshots are incremental and Regional; Data Lifecycle Manager automates creating, keeping and copying them.', 'S3 versioning keeps old versions and delete markers; replication needs versioning on both buckets and copies only new objects (S3 Batch Replication for existing ones).'])}`;
  const tl = $(body, '#bk-tl'), gEl = $(body, '#bk-g');
  const draw = () => {
    const sc = BK_SC[st.sc], rowH = 30;
    const rows = BK.map((m, i) => {
      const y = 8 + i * rowH, use = sc[m.id], off = use !== true;
      let marks;
      if (m.kind === 'range') { const max = m.max || st.ret; marks = `<rect class="x2-bar" x="${X(max)}" y="${y + 13}" width="${X(0) - X(max)}" height="8" rx="4"/>`; }
      else marks = (m.pts || Array.from({ length: m.daily }, (_, k) => k + 0.5)).map((a) => `<circle class="x2-dot" cx="${X(a)}" cy="${y + 17}" r="3.5"/>`).join('');
      return `<g class="x2-row${off ? ' off' : ''}"><text class="x2-rl" x="${L}" y="${y + 8}">${esc(m.n)}${off ? ' (not usable)' : ''}</text>${marks}</g>`;
    }).join('');
    const H = 8 + BK.length * rowH + 22, gx = X(st.g);
    const axis = [40, 30, 20, 10, 0].map((a) => `<text class="x2-ax" x="${X(a)}" y="${H - 4}" text-anchor="${a === 40 ? 'start' : a ? 'middle' : 'end'}">${a ? `${a} d` : 'now'}</text>`).join('');
    tl.innerHTML = fig(`0 0 ${W} ${H}`, `Restore points over the last 40 days for six backup methods; the last good moment is ${fmtAge(st.g)}.`,
      `<rect class="x2-lost" x="${gx}" y="0" width="${X(0) - gx}" height="${H - 18}"/>${rows}${axis}<g class="x2-cut"><path d="M${gx} 0V${H - 18}"/><circle cx="${gx}" cy="${H - 18}" r="7"/></g>`);
    $(body, '#bk-d').textContent = sc.d;
    $(body, '#bk-out').innerHTML = BK.map((m) => {
      const use = sc[m.id];
      if (use === null) return `<li class="x2-na">${ic('info', 16)}<span><b>${esc(m.n)}</b>: not relevant to this disaster.</span></li>`;
      if (use !== true) return log(false, `<b>${esc(m.n)}</b>: ${esc(use)}.`);
      const r = restorePoint(m, st.g, st.ret);
      if (!r) return log(false, `<b>${esc(m.n)}</b>: nothing that old is kept.`);
      const lost = r.p - st.g;
      return log(true, `<b>${esc(m.n)}</b>: ${r.exact ? `restore to the last good moment, ${fmtAge(r.p)}` : `restore the snapshot from ${fmtAge(r.p)}`}${lost > 0.01 ? ` (loses ${lost >= 2 ? `${+lost.toFixed(1)} days` : `${Math.round(lost * 24)} h`} of good data)` : ' (no good data lost)'}.`);
    }).join('');
  };
  const setG = (v) => { st.g = Math.max(0, Math.min(D, Math.round(v * 4) / 4)); gEl.value = D - st.g; gEl.dispatchEvent(new Event('input')); };
  tl.addEventListener('pointerdown', (e) => {
    if (!$(tl, 'svg')) return; // the rect is re-read on each move because draw() replaces the svg
    const move = (ev) => { const b = $(tl, 'svg').getBoundingClientRect(); setG(D * (1 - ((ev.clientX - b.left) * W / b.width - L) / (W - L - R))); };
    move(e); tl.setPointerCapture(e.pointerId);
    tl.onpointermove = move; tl.onpointerup = () => { tl.onpointermove = null; };
  });
  bindSeg($(body, '#bk-sc'), (v) => { st.sc = v; st.seen.add(v); if (st.seen.size >= 4) done('backup'); draw(); });
  // Slider runs left to right like the timeline: value = D - days ago.
  onRange(body, 'bk-g', (v) => fmtAge(D - v), (v) => { st.g = D - v; draw(); });
  onRange(body, 'bk-r', (v) => `${v} days`, (v) => { st.ret = v; draw(); });
  draw();
}

// =====================================================================================================
// 4. Availability calculator
// =====================================================================================================
const AV = { r53: ['Route 53', 'route53', 100], alb: ['ALB', 'elb', 99.99], ec2: ['EC2 instance', 'ec2', 99.5], lam: ['Lambda', 'lambda', 99.95], rds1: ['RDS Single-AZ', 'rds', 99.5],
  rdsm: ['RDS Multi-AZ', 'rds', 99.95], aur: ['Aurora Multi-AZ', 'aurora', 99.99], ddb: ['DynamoDB', 'dynamodb', 99.99], s3: ['S3 Standard', 's3', 99.9] };
const AV_PRE = {
  single: { t: 'Single AZ', r: 1, tiers: [['ec2', 1], ['rds1', 1]] },
  multi: { t: 'Multi-AZ', r: 1, tiers: [['alb', 1], ['ec2', 2], ['rdsm', 1]] },
  region: { t: 'Multi-Region active-active', r: 2, tiers: [['r53', 1], ['alb', 1], ['ec2', 2], ['aur', 1]] },
};
const NINES = [99, 99.9, 99.95, 99.99, 99.999];
function fmtMin(m) { return m >= 1440 ? `${(m / 1440).toFixed(2)} days` : m >= 60 ? `${(m / 60).toFixed(1)} h` : m >= 1 ? `${m.toFixed(1)} min` : `${Math.round(m * 60)} s`; }
const down = (a) => ({ yr: (1 - a) * 525960, mo: (1 - a) * 43830 }); // minutes per year (365.25 d) and per month
export function composite(tiers, regions) {
  const par = ([k, n]) => 1 - (1 - AV[k][2] / 100) ** n;
  const glob = tiers.filter((t) => t[0] === 'r53').reduce((a, t) => a * par(t), 1);
  const reg = tiers.filter((t) => t[0] !== 'r53').reduce((a, t) => a * par(t), 1);
  return glob * (1 - (1 - reg) ** regions);
}
function avail(body) {
  const st = { tiers: AV_PRE.multi.tiers.map((t) => [...t]), r: 1, used: new Set() };
  body.innerHTML = `<p class="lab-intro">Components in a chain (series) multiply their availability; copies side by side (parallel) only fail if all fail. Build a stack: tap or drag a component into the chain, then add copies.</p>
    <section class="card"><span class="lab-label">Start from</span>${seg('Presets', Object.entries(AV_PRE).map(([k, v]) => [k, v.t]), 'multi', 'av-pre')}
      <div class="x2-chain" id="av-chain"></div>
      <ol class="x2-tiers" id="av-tiers" aria-label="Tiers in the chain"></ol>
      <span class="lab-label">Add a component (tap, or drag onto the chain)</span><div class="lab-nodes" id="av-pal">${Object.entries(AV).map(([k, [n, i, a]]) => `<button type="button" class="lab-node-btn" draggable="true" data-k="${k}">${ic(i, 16)}${esc(n)} <small class="muted">${a}%</small></button>`).join('')}</div>
      <span class="lab-label">Regions running the stack</span>${seg('Regions', [['1', 'One Region'], ['2', 'Two Regions, active-active']], '1', 'av-r')}</section>
    <section class="card"><h3>${ic('target')} Composite availability</h3><div class="lab-stats" id="av-stats" aria-live="polite"></div>
      <div class="lab-table-wrap"><table class="lab-table x2-nines"><caption class="sr-only">Downtime allowed by each availability level</caption><thead><tr><th>Availability</th><th>Down per year</th><th>Down per month</th></tr></thead><tbody></tbody></table></div>
      <p class="muted small">Figures are AWS SLA commitments used as illustrations (Route 53 100%, ALB 99.99%, EC2 single instance 99.5%, RDS Multi-AZ 99.95%). Parallel maths assumes copies fail independently and failover is instant.</p></section>
    ${tips(['Series: A = A1 x A2 x ... so every extra component in the chain lowers availability.', 'Parallel: A = 1 - (1 - A1)^n. Two 99.5% instances in different AZs behind a load balancer give about 99.9975%.',
      '99.9% allows about 8.8 hours of downtime a year; 99.99% about 53 minutes; 99.999% about 5 minutes.', 'Multi-AZ is the answer for high availability inside a Region; multi-Region (Route 53 failover or latency routing, Aurora Global Database, DynamoDB global tables) for Regional failures and the highest targets.',
      'A single EC2 instance or a Single-AZ database is a single point of failure: the exam wants an Auto Scaling group across AZs and Multi-AZ RDS.'])}`;
  const draw = () => {
    const a = composite(st.tiers, st.r), dn = down(a);
    const regT = st.tiers.filter((t) => t[0] !== 'r53'), glob = st.tiers.filter((t) => t[0] === 'r53');
    const cols = [...glob, ...regT], step = 70, W = Math.max(250, 64 + step * cols.length + 6), maxN = Math.max(1, ...cols.map((c) => c[1])), H = 46 + maxN * 30, cy = H / 2 + 6;
    const xs = cols.map((_, i) => 64 + step * i + step / 2);
    const boxes = cols.map(([k, n], i) => Array.from({ length: n }, (_, j) => {
      const y = cy - (n - 1) * 15 + j * 30;
      return `<g class="x2-pop" style="--i:${i}"><g transform="translate(${xs[i] - step / 2 + 4} ${y - 12})" style="color:${col(AV[k][1])}"><rect class="x2-ab" width="${step - 8}" height="24" rx="7"/><g transform="translate(4 4)">${icon(AV[k][1], 16)}</g>
        <text class="x2-at" x="${(step - 8) / 2 + 9}" y="16">${AV[k][2]}%</text></g></g>`;
    }).join('')).join('');
    const firstReg = glob.length, regBox = regT.length ? `<rect class="grp grp-region" x="${xs[firstReg] - step / 2}" y="6" width="${step * regT.length}" height="${H - 12}" rx="10"/>
      <text class="grp-l" x="${xs[firstReg] - step / 2 + 6}" y="19">${st.r === 2 ? 'Region x2 (active-active)' : 'Region'}</text>` : '';
    const wire = `M10 ${cy} H${(xs[xs.length - 1] || 60) + 10}`;
    $(body, '#av-chain').innerHTML = fig(`0 0 ${W} ${H}`, `Chain of ${cols.length} tiers, composite availability ${(a * 100).toFixed(4)}%`,
      `${regBox}<path class="wire" d="${wire}"/><path class="pkt" pathLength="100" d="${wire}"/>${node(28, cy, 'users', 'Users', 52, 'var(--muted)')}${boxes}`);
    $(body, '#av-tiers').innerHTML = st.tiers.map(([k, n], i) => `<li class="x2-tier"><span class="x2-tier-n">${ic(AV[k][1], 18)}<b>${esc(AV[k][0])}</b><small class="muted">${AV[k][2]}%</small></span>
      <span class="x2-step"><button type="button" class="btn ghost icon sm" data-i="${i}" data-d="-1" aria-label="Fewer ${esc(AV[k][0])} copies">-</button><output aria-live="polite">${n} ${n > 1 ? 'copies' : 'copy'}</output>
      <button type="button" class="btn ghost icon sm" data-i="${i}" data-d="1" aria-label="More ${esc(AV[k][0])} copies">+</button><button type="button" class="btn ghost icon sm" data-i="${i}" data-x="1" aria-label="Remove ${esc(AV[k][0])}">${ic('x', 16)}</button></span></li>`).join('')
      || '<li class="muted">Empty chain: add a component.</li>';
    const nn = -Math.log10(1 - Math.min(a, 0.9999999));
    $(body, '#av-stats').innerHTML = `<div class="lab-stat ${a >= 0.9999 ? 'ok' : a < 0.999 ? 'bad' : ''}"><b>${(a * 100).toFixed(4)}%</b><small>Composite (${nn.toFixed(1)} nines)</small></div>
      <div class="lab-stat"><b>${fmtMin(dn.yr)}</b><small>Down per year</small></div><div class="lab-stat"><b>${fmtMin(dn.mo)}</b><small>Down per month</small></div>`;
    $(body, '.x2-nines tbody').innerHTML = NINES.map((p) => { const d = down(p / 100), on = a * 100 >= p && (p === 99.999 || a * 100 < NINES[NINES.indexOf(p) + 1]);
      return `<tr class="${on ? 'x2-on' : ''}"><td><b>${p}%</b>${on ? ' <span class="lab-pill allow">your stack</span>' : ''}</td><td>${fmtMin(d.yr)}</td><td>${fmtMin(d.mo)}</td></tr>`; }).join('');
    if (st.used.size && a >= 0.9999) done('avail');
  };
  const add = (k) => { if (st.tiers.length >= 5) return; st.tiers.push([k, 1]); st.used.add('add'); draw(); };
  $$(body, '#av-pal .lab-node-btn').forEach((b) => {
    b.addEventListener('click', () => add(b.dataset.k));
    b.addEventListener('dragstart', (e) => e.dataTransfer.setData('text/plain', b.dataset.k));
  });
  const zone = $(body, '#av-chain');
  zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('drop'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('drop'));
  zone.addEventListener('drop', (e) => { e.preventDefault(); zone.classList.remove('drop'); const k = e.dataTransfer.getData('text/plain'); if (AV[k]) add(k); });
  $(body, '#av-tiers').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const i = +b.dataset.i;
    if (b.dataset.x) st.tiers.splice(i, 1); else st.tiers[i][1] = Math.max(1, Math.min(3, st.tiers[i][1] + +b.dataset.d));
    st.used.add('edit'); draw();
  });
  bindSeg($(body, '#av-pre'), (v) => { st.tiers = AV_PRE[v].tiers.map((t) => [...t]); st.r = AV_PRE[v].r; st.used.add(v);
    $$(body, '#av-r .lab-seg-b').forEach((x) => x.setAttribute('aria-pressed', String(+x.dataset.v === st.r))); draw(); });
  bindSeg($(body, '#av-r'), (v) => { st.r = +v; st.used.add('r'); draw(); });
  draw();
}

// =====================================================================================================
// 5. EC2 placement groups
// =====================================================================================================
const PG = {
  cluster: { t: 'Cluster', max: 12, info: 'Packs instances close together inside one AZ on a high-bisection network: lowest latency and highest per-flow throughput (up to 10 Gbps per flow vs 5 Gbps outside). One rack or AZ problem can hit many instances. For HPC and tightly coupled jobs.' },
  spread: { t: 'Spread', max: 7, info: 'Puts every instance on its own rack, with its own network and power. At most 7 running instances per AZ per group; it can span AZs in a Region. For a few critical instances that must not fail together.' },
  partition: { t: 'Partition', max: 18, info: 'Splits the group into partitions (up to 7 per AZ); partitions never share racks. Hundreds of instances, and each knows its partition from instance metadata. For HDFS, HBase, Cassandra and Kafka.' },
};
function placement(body) {
  const st = { s: 'cluster', azs: 1, n: 4, fail: -1, err: '', seen: new Set() };
  body.innerHTML = `<p class="lab-intro">Each tall box is a rack. Add instances, then fail a rack to see how many go down with it.</p>
    <section class="card"><span class="lab-label">Strategy</span>${seg('Strategy', Object.entries(PG).map(([k, v]) => [k, v.t]), st.s, 'pg-s')}
      <span class="lab-label">Availability Zones</span>${seg('Availability Zones', [['1', 'One AZ'], ['2', 'Two AZs']], '1', 'pg-az')}
      <div class="lab-diagram" id="pg-fig"></div>
      <div class="row x2-btns"><button type="button" class="btn small" id="pg-add">${ic('ec2', 16)} Add instance</button><button type="button" class="btn ghost small" id="pg-rm">Remove</button>
        <button type="button" class="btn ghost small" id="pg-fail">${ic('bolt', 16)} Fail a rack</button></div>
      <div class="lab-info" id="pg-info" aria-live="polite"></div></section>
    <section class="card"><h3>${ic('server')} Networking and storage notes</h3><div class="lab-table-wrap"><table class="lab-table"><thead><tr><th>Feature</th><th>What to remember</th></tr></thead><tbody>
      <tr><td><b>ENA</b></td><td>Enhanced networking (SR-IOV) on current instances: up to 100 Gbps and more on the newest types, normal TCP/IP. ENA Express (SRD) raises single-flow speed to 25 Gbps.</td></tr>
      <tr><td><b>EFA</b></td><td>ENA plus OS-bypass for HPC and ML (MPI, NCCL): lower, steadier latency. OS-bypass traffic does not route across AZs, so keep the nodes in one AZ. Pair it with a cluster placement group.</td></tr>
      <tr><td><b>Instance store</b></td><td>Disks physically on the host: very high IOPS, but data is lost when the instance stops, hibernates or terminates (it survives a reboot). For caches, buffers, scratch data.</td></tr>
      <tr><td><b>EBS</b></td><td>Network block storage that persists after stop, with snapshots. Lives in one AZ.</td></tr></tbody></table></div></section>
    ${tips(['Lowest latency or 10 Gbps per flow between nodes: cluster placement group (one AZ, same instance type launched together is best).', 'A handful of critical instances that must not share hardware: spread (max 7 per AZ).',
      'Large distributed and replicated stores (HDFS, Cassandra, Kafka): partition placement group.', 'Insufficient capacity in a cluster group: stop and start all instances, or launch them all in one request.', 'HPC with MPI: EFA + cluster placement group. Scratch space at the highest IOPS: instance store.'])}`;
  const layout = () => {
    const azs = st.s === 'cluster' ? 1 : st.azs, racks = [], place = [];
    const per = st.s === 'cluster' ? 4 : st.s === 'spread' ? 7 : 6;
    for (let a = 0; a < azs; a++) for (let r = 0; r < per; r++) racks.push({ a, r, part: st.s === 'partition' ? Math.floor(r / 2) + 1 : 0, n: 0 });
    for (let i = 0; i < st.n; i++) {
      let k;
      if (st.s === 'cluster') k = Math.floor(i / 6);
      else if (st.s === 'spread') k = (i % azs) * per + Math.floor(i / azs);
      else { const p = i % (3 * azs), a = Math.floor(p / 3), pp = p % 3; k = a * per + pp * 2 + (Math.floor(i / (3 * azs)) % 2); }
      racks[k].n++; place.push(k);
    }
    return { azs, per, racks, place };
  };
  const draw = (fresh = -1) => {
    const L = layout(), rw = 18, gap = 4, pad = 8, slotH = 13, top = 30;
    const azW = L.per * rw + (L.per - 1) * gap + pad * 2 + (st.s === 'partition' ? 8 : 0), W = Math.max(360, L.azs * azW + (L.azs - 1) * 10 + 4);
    let out = '';
    for (let a = 0; a < L.azs; a++) out += box(2 + a * (azW + 10), 2, azW, 150, `AZ ${'ab'[a]}`, 'grp-az');
    const rx = (k) => { const { a, r, part } = L.racks[k]; return 2 + a * (azW + 10) + pad + r * (rw + gap) + (part ? (part - 1) * 4 : 0); };
    L.racks.forEach((rk, k) => {
      const x = rx(k), f = k === st.fail;
      out += `<g class="x2-rack${f ? ' fail' : ''}"><rect x="${x}" y="${top}" width="${rw}" height="${6 * slotH + 6}" rx="3"/>${rk.part && rk.r % 2 === 0 ? `<text class="x2-ax" x="${x + rw + 2}" y="${top + 96}" text-anchor="middle">P${rk.part}</text>` : ''}
        ${f ? `<text class="x2-failt" x="${x + rw / 2}" y="${top + 6 * slotH + 34}" text-anchor="middle">down</text>` : ''}</g>`;
    });
    const fill = {};
    L.place.forEach((k, i) => {
      const j = fill[k] = (fill[k] || 0) + 1, x = rx(k) + 3, y = top + 3 + (6 - j) * slotH, dn = k === st.fail;
      out += `<g class="x2-inst${dn ? ' down' : ''}${i === fresh ? ' x2-pop' : ''}"><rect x="${x}" y="${y}" width="${rw - 6}" height="${slotH - 3}" rx="2"/>${dn ? `<path d="M${x + 2} ${y + 1}l8 8m0 -8l-8 8"/>` : ''}</g>`;
    });
    $(body, '#pg-fig').innerHTML = fig(`0 0 ${W} 156`, `${PG[st.s].t} placement group: ${st.n} instances on ${L.racks.length} racks in ${L.azs} AZ${L.azs > 1 ? 's' : ''}${st.fail >= 0 ? ', one rack failed' : ''}`, out);
    const lost = L.place.filter((k) => k === st.fail).length;
    $(body, '#pg-info').innerHTML = `<p><b>${PG[st.s].t}:</b> ${esc(PG[st.s].info)}</p>${st.err ? `<p class="lab-err">${esc(st.err)}</p>` : ''}
      ${st.fail >= 0 ? `<p><b>${lost} of ${st.n} instances</b> went down with the failed rack.</p>` : ''}`;
  };
  const max = () => PG[st.s].max * (st.s === 'cluster' ? 1 : st.azs);
  $(body, '#pg-add').addEventListener('click', () => {
    if (st.n >= max()) { st.err = st.s === 'spread' ? 'Launch fails: a spread placement group allows only 7 running instances per AZ. Add another AZ or use a partition group.' : 'This demo stops here.'; return draw(); }
    st.err = ''; st.n++; draw(st.n - 1);
  });
  $(body, '#pg-rm').addEventListener('click', () => { st.err = ''; st.n = Math.max(1, st.n - 1); draw(); });
  $(body, '#pg-fail').addEventListener('click', () => {
    const L = layout(), used = L.racks.map((r, k) => (r.n ? k : -1)).filter((k) => k >= 0);
    st.fail = used[(used.indexOf(st.fail) + 1) % used.length]; st.seen.add(st.s); if (st.seen.size >= 3) done('placement'); draw();
  });
  bindSeg($(body, '#pg-s'), (v) => { st.s = v; st.fail = -1; st.err = ''; st.n = Math.min(st.n, max()); draw(); });
  bindSeg($(body, '#pg-az'), (v) => { st.azs = +v; st.fail = -1; st.err = ''; st.n = Math.min(st.n, max()); draw(); });
  draw();
}

// =====================================================================================================
// 6. Containers chooser
// =====================================================================================================
const CT = {
  fargate: ['fargate', 'AWS Fargate (with ECS or EKS)', 'Serverless compute for containers: no instances to patch or scale. You set vCPU and memory per task or pod and pay for that per second. No GPUs, no DaemonSets on EKS Fargate, no host access.'],
  ecsec2: ['ecs', 'ECS on EC2', 'You run the container instances (an Auto Scaling group via a capacity provider): pick instance types, GPUs, custom AMIs, use Savings Plans or Spot, and pack many tasks per host. More control, more to manage.'],
  eks: ['eks', 'Amazon EKS', 'Managed Kubernetes control plane across 3 AZs. Data plane choices: managed node groups (AWS manages the EC2 lifecycle and updates), self-managed nodes (custom AMIs, you do everything), Fargate (pod per micro-VM), or Karpenter / EKS Auto Mode (nodes launched just in time to fit pending pods).'],
  karp: ['autoscaling', 'Karpenter or EKS Auto Mode', 'Karpenter watches unschedulable pods and launches right-sized EC2 nodes directly (no node groups), uses Spot and consolidates empty nodes. EKS Auto Mode runs Karpenter-style node management for you.'],
  apprunner: ['apprunner', 'AWS App Runner', 'Give it source code or a container image: it builds, deploys, load-balances with HTTPS and auto scales a web app or API. Least to manage, least control.'],
  ecr: ['ecs', 'Amazon ECR', 'Private container registry: image scanning (basic, or enhanced with Amazon Inspector), lifecycle policies to expire old images, immutable tags, cross-Region and cross-account replication, pull-through cache.'],
};
const CT_Q = [['Pull the image from ECR when the task starts', 0], ['Your app code writes objects to S3', 1], ['Send container logs to CloudWatch Logs (awslogs driver)', 0], ['Inject a database password from Secrets Manager as an environment variable', 0], ['Your app reads items from DynamoDB', 1]]
  .map(([q, a]) => [q, ['Task execution role', 'Task role'], a, a ? 'The task role gives the application inside the container its AWS permissions (like an instance profile).' : 'The execution role is used by the ECS agent or Fargate to start the task: pull images, write logs and fetch secrets.']);
function containers(body) {
  const st = { need: 'fargate', mode: 'svc', tasks: [1, 1, 1], did: new Set(), timer: 0 };
  body.innerHTML = `<p class="lab-intro">Pick what matters most to see the service that fits, then watch how ECS services and IAM roles behave.</p>
    <section class="card"><span class="lab-label">What matters most?</span>${seg('Need', [['fargate', 'No servers to manage'], ['ecsec2', 'GPUs, control, lowest cost at scale'], ['eks', 'Kubernetes API'], ['karp', 'Fast right-sized K8s nodes'], ['apprunner', 'Simplest web app deploy'], ['ecr', 'Store and scan images']], st.need, 'ct-need')}
      <div class="lab-info" id="ct-info" aria-live="polite"></div></section>
    <section class="card"><h3>${ic('refresh')} Services keep tasks running</h3>${seg('Run as', [['svc', 'Service (desired count 3)'], ['task', 'Standalone task']], 'svc', 'ct-mode')}
      <div class="lab-diagram" id="ct-svc"></div><div class="row x2-btns"><button type="button" class="btn small" id="ct-kill">${ic('x', 16)} Stop a task</button></div><p class="lab-info" id="ct-svc-i" aria-live="polite"></p></section>
    <section class="card"><h3>${ic('iam')} Task role vs task execution role</h3><div class="lab-diagram" id="ct-roles"></div>
      <div class="row x2-btns"><button type="button" class="btn small" id="ct-start">${ic('play', 16)} 1. Start the task</button><button type="button" class="btn small" id="ct-call">${ic('s3', 16)} 2. App calls S3</button></div>
      <p class="lab-info" id="ct-role-i" aria-live="polite">Press the buttons to see which role each call uses.</p><h4>Which role?</h4><div id="ct-quiz"></div></section>
    ${tips(['Task definition = the blueprint (image, CPU, memory, ports, roles). Task = one running copy. Service = keeps N tasks running, replaces failed ones, registers them with a load balancer.',
      'Task role: permissions for your code. Task execution role: permissions for ECS/Fargate to pull from ECR, write logs and read secrets. On EKS, pods get AWS permissions through EKS Pod Identity or IRSA.',
      'Least operational overhead for containers: Fargate. Kubernetes required or portability: EKS. GPU or custom host needs: EC2 launch type or EKS nodes.', 'Store images privately with scanning: ECR. Just run a web app from code: App Runner.', 'Batch or scheduled containers: standalone tasks (RunTask) triggered by EventBridge Scheduler, or AWS Batch.'])}`;
  const svcDraw = () => {
    const xs = [70, 180, 290];
    const t = st.tasks.map((s, i) => `<g class="x2-task ${s === 1 ? '' : s === 0 ? 'down' : 'done'}${s === 2 ? ' x2-pop' : ''}">${node(xs[i], 74, 'ecs', s === 1 ? 'Running' : s === 0 ? 'Stopped' : 'New task', 90, s === 0 ? 'var(--bad)' : 'var(--cat-compute)')}</g>`).join('');
    $(body, '#ct-svc').innerHTML = fig('0 0 360 120', st.mode === 'svc' ? 'ECS service with desired count 3' : 'A standalone ECS task',
      `${box(8, 8, 344, 104, st.mode === 'svc' ? 'Service "web": desired 3' : 'Cluster: RunTask (no service)', 'grp-region')}${st.mode === 'svc' ? t : `<g class="x2-task ${st.tasks[0] === 0 ? 'down' : ''}">${node(180, 74, 'ecs', st.tasks[0] === 0 ? 'Exited (0)' : 'Running job', 100, 'var(--cat-compute)')}</g>`}`);
  };
  const svcInfo = (t) => { $(body, '#ct-svc-i').textContent = t; };
  $(body, '#ct-kill').addEventListener('click', () => {
    clearTimeout(st.timer);
    if (st.mode === 'task') { st.tasks = [0]; svcDraw(); svcInfo('The standalone task finished and stops. Nothing replaces it: right for batch jobs, wrong for a web app.'); st.did.add('task'); return; }
    const i = st.tasks.indexOf(1) >= 0 ? st.tasks.indexOf(1) : 0; st.tasks[i] = 0; svcDraw();
    svcInfo('A task stopped. Running count 2, desired 3: the service scheduler starts a replacement...');
    st.timer = setTimeout(() => { st.tasks[i] = 2; svcDraw(); svcInfo('Replacement task started and registered with the target group. Running count is back to 3.'); st.did.add('svc'); check(); }, reduced() ? 0 : 1200);
  });
  bindSeg($(body, '#ct-mode'), (v) => { clearTimeout(st.timer); st.mode = v; $(body, '#ct-kill').lastChild.textContent = v === 'svc' ? ' Stop a task' : ' Let the job finish'; st.tasks = v === 'svc' ? [1, 1, 1] : [1]; svcDraw(); svcInfo(''); });
  const roles = (on) => {
    const ex = [['M150 60 C120 60 110 30 92 30', 'ECR', 30], ['M150 70 L92 80', 'Logs', 80], ['M150 80 C120 80 110 130 92 130', 'Secrets', 130]];
    const tr = [['M250 60 C270 60 280 40 292 40', 'S3', 40], ['M250 80 C270 80 280 115 292 115', 'DynamoDB', 115]];
    const e = (d, k) => `<path class="wire x2-role ${k}${on === k ? ' on' : ''}" d="${d}"/>${on === k ? `<path class="pkt" pathLength="100" d="${d}"/>` : ''}`;
    $(body, '#ct-roles').innerHTML = fig('0 0 360 160', 'Execution role arrows from the ECS agent to ECR, CloudWatch Logs and Secrets Manager; task role arrows from the app to S3 and DynamoDB',
      `${box(150, 30, 100, 80, 'Task', 'grp-region')}${node(200, 62, 'cube', 'Agent', 84, 'var(--muted)')}${node(200, 94, 'ecs', 'Your app', 84)}
      ${ex.map(([d]) => e(d, 'exec')).join('')}${tr.map(([d]) => e(d, 'task')).join('')}
      ${node(50, 30, 'ecs', 'ECR', 76)}${node(50, 80, 'cloudwatch', 'Logs', 76)}${node(50, 130, 'secretsmanager', 'Secrets', 76)}${node(320, 40, 's3', 'S3', 64)}${node(320, 115, 'dynamodb', 'DDB', 64)}
      <text class="x2-ax" x="100" y="156" text-anchor="middle">execution role</text><text class="x2-ax" x="290" y="156" text-anchor="middle">task role</text>`);
  };
  $(body, '#ct-start').addEventListener('click', () => { roles('exec'); st.did.add('exec'); check(); $(body, '#ct-role-i').textContent = 'Starting: the ECS agent (or Fargate) uses the TASK EXECUTION ROLE to pull the image from ECR, create the log stream in CloudWatch Logs and fetch secrets for environment variables.'; });
  $(body, '#ct-call').addEventListener('click', () => { roles('task'); st.did.add('taskrole'); check(); $(body, '#ct-role-i').textContent = 'Running: your code calls S3 and DynamoDB with temporary credentials from the TASK ROLE. Give each task its own least-privilege task role.'; });
  const check = () => { if (st.did.has('svc') && st.did.has('exec') && st.did.has('taskrole')) done('containers'); };
  bindSeg($(body, '#ct-need'), (v) => { st.need = v; info(); });
  const info = () => { const [i, t, d] = CT[st.need]; $(body, '#ct-info').innerHTML = `<div class="lab-info-head"><span class="lab-svc" style="color:${col(i)}">${ic(i, 28)}</span><b>${esc(t)}</b></div><p>${esc(d)}</p>`; };
  info(); svcDraw(); roles('');
  quiz($(body, '#ct-quiz'), CT_Q, () => {});
}

// =====================================================================================================
// 7. Analytics pipeline builder
// =====================================================================================================
const AN = {
  ingest: { l: 'Ingest', o: {
    kds: ['kinesis', 'Kinesis Data Streams', 'Real-time stream in shards (or on-demand mode). Keeps records 24 hours by default, up to 365 days, so several consumers can read and replay. You write the consumers (Lambda, KCL apps, Managed Service for Apache Flink, Firehose).'],
    fh: ['kinesis', 'Amazon Data Firehose', 'Fully managed delivery, no code: buffers and loads streams into S3, Redshift, OpenSearch, Splunk, Apache Iceberg tables or HTTP endpoints. Can transform with Lambda and convert to Parquet or ORC. Near real time, no replay, no consumers to write.'],
    msk: ['kinesis', 'Amazon MSK', 'Managed Apache Kafka (provisioned or serverless). Pick it when the team already uses Kafka APIs, tools or connectors (MSK Connect).'],
    dms: ['dms', 'AWS DMS', 'Database Migration Service: full load plus ongoing change data capture (CDC) from a database into S3, Kinesis or Redshift.'] } },
  catalog: { l: 'Catalog and ETL', o: {
    glue: ['glue', 'Glue crawlers + Data Catalog', 'Crawlers read the files in S3, infer schemas and partitions and write tables into the Glue Data Catalog, the Hive-compatible metastore Athena, Redshift Spectrum and EMR all use.'],
    etl: ['glue', 'Glue ETL jobs', 'Serverless Apache Spark (or Python shell) jobs to clean, join and convert raw data into Parquet, triggered by schedules or workflows.'],
    lf: ['lakeformation', 'Lake Formation', 'Builds a governed data lake on top of the Glue Data Catalog: grant database, table, column, row and cell-level permissions centrally, plus tag-based access control and cross-account sharing.'] } },
  query: { l: 'Query and serve', o: {
    athena: ['athena', 'Amazon Athena', 'Serverless SQL straight on S3, priced per TB scanned. Columnar formats (Parquet, ORC), compression and partitions cut the cost. Federated queries reach other sources.'],
    rs: ['redshift', 'Redshift + Spectrum', 'Columnar data warehouse (provisioned or Serverless) for complex joins and BI at scale. Redshift Spectrum queries data in S3 from Redshift without loading it.'],
    emr: ['batch', 'Amazon EMR', 'Managed big data frameworks (Spark, Hive, Presto, HBase) on EC2, EKS or EMR Serverless. Most control for custom big data processing.'],
    os: ['search', 'Amazon OpenSearch Service', 'Search and log analytics with dashboards (OpenSearch Dashboards). Usually fed directly by Firehose rather than queried from S3.'],
    qs: ['chart', 'Amazon QuickSight', 'Serverless BI dashboards (SPICE in-memory engine). It visualises data through Athena, Redshift and other sources.'] } },
};
const AN_PH = [['Ad-hoc SQL on files in S3, serverless, pay per query', 'Athena'], ['Load streaming data into S3 or Redshift with no code, near real time', 'Data Firehose'],
  ['Real-time stream with replay and several custom consumers', 'Kinesis Data Streams'], ['Existing Apache Kafka applications, managed', 'Amazon MSK'], ['Discover the schema of new data in S3 and create tables', 'Glue crawler'],
  ['Column- and row-level permissions on the data lake', 'Lake Formation'], ['Petabyte-scale warehouse for complex joins and BI', 'Redshift'], ['Query S3 from the warehouse without loading the data', 'Redshift Spectrum'],
  ['Managed Hadoop or Spark clusters you can tune', 'EMR'], ['Full-text search and log analytics dashboards', 'OpenSearch Service'], ['Interactive business dashboards for managers', 'QuickSight'], ['Replicate database changes (CDC) into the data lake', 'DMS']];
function analytics(body) {
  const st = { ingest: 'fh', catalog: 'glue', query: 'athena', seen: new Set() };
  const segFor = (k) => seg(AN[k].l, Object.entries(AN[k].o).map(([v, o]) => [v, o[1]]), st[k], `an-${k}`);
  body.innerHTML = `<p class="lab-intro">Choose a service for each stage of a data lake pipeline. The diagram shows data flowing through what you picked.</p>
    <section class="card"><div class="lab-diagram" id="an-fig"></div></section>
    <section class="card"><span class="lab-label">1. Ingest</span>${segFor('ingest')}<span class="lab-label">2. Store</span><p class="muted small">Amazon S3 data lake (raw, cleaned and curated zones)</p>
      <span class="lab-label">3. Catalog and ETL</span>${segFor('catalog')}<span class="lab-label">4. Query and serve</span>${segFor('query')}
      <div class="lab-info" id="an-info" aria-live="polite"></div></section>
    <section class="card"><h3>${ic('search')} Exam phrase to service</h3><div id="an-quiz"></div></section>
    ${tips(['Real time with replay or custom consumers: Kinesis Data Streams. Just deliver to S3, Redshift or OpenSearch: Firehose. Kafka: MSK.', 'S3 is the data lake; the Glue Data Catalog is the shared metastore; Lake Formation adds fine-grained permissions.',
      'Serverless SQL on S3: Athena (store Parquet, partition, compress to scan less). Heavy BI joins: Redshift; S3 from Redshift: Spectrum.', 'Custom Spark or Hadoop: EMR. Search and logs: OpenSearch. Dashboards: QuickSight.', 'Database into the lake with CDC: DMS. Glue ETL is the serverless Spark answer for "transform without managing clusters".'])}`;
  const draw = () => {
    const ch = { ingest: AN.ingest.o[st.ingest], catalog: AN.catalog.o[st.catalog], query: AN.query.o[st.query] };
    const rows = [['Sources', 'Apps, IoT, databases', 'users', 'var(--muted)'], [AN.ingest.l, ch.ingest[1], ch.ingest[0]], ['Store', 'S3 data lake', 's3'], [AN.catalog.l, ch.catalog[1], ch.catalog[0]], [AN.query.l, ch.query[1], ch.query[0]]];
    const ys = rows.map((_, i) => 26 + i * 62), d = `M50 ${ys[0]} V${ys[4]}`;
    $(body, '#an-fig').innerHTML = fig('0 0 272 296', `Pipeline: ${rows.map((r) => r[1]).join(', then ')}`,
      `<path class="wire" d="${d}"/><path class="pkt" pathLength="100" d="${d}"/><path class="pkt" pathLength="100" style="--d:-1.1s" d="${d}"/>${rows.map(([l, n, i, c], k) => `<g class="x2-pop" style="--i:${k}">${node(50, ys[k], i, '', 40, c || col(i))}
      <text class="x2-ax" x="80" y="${ys[k] - 3}">${esc(l)}</text><text class="x2-st" x="80" y="${ys[k] + 13}">${esc(n)}</text></g>`).join('')}`);
    const warn = st.ingest === 'kds' ? 'Kinesis Data Streams does not write to S3 by itself: add Firehose, Lambda or Flink as a consumer.' : st.query === 'os' ? 'OpenSearch is normally loaded by Firehose straight from the stream, not queried from S3.' : st.query === 'qs' ? 'QuickSight can import plain files from S3, but to query a data lake (Parquet, partitions, catalog tables) it reads through Athena or Redshift.' : '';
    $(body, '#an-info').innerHTML = ['ingest', 'catalog', 'query'].map((k) => `<p><b>${esc(ch[k][1])}:</b> ${esc(ch[k][2])}</p>`).join('') + (warn ? `<p class="lab-err">${ic('info', 16)} ${esc(warn)}</p>` : '');
  };
  ['ingest', 'catalog', 'query'].forEach((k) => bindSeg($(body, `#an-${k}`), (v) => { st[k] = v; st.seen.add(k + v); draw(); }));
  draw();
  const names = [...new Set(AN_PH.map((p) => p[1]))];
  const items = [...AN_PH].sort(() => Math.random() - 0.5).slice(0, 8).map(([q, a], i) => {
    const others = names.filter((n) => n !== a).sort((x, y) => ((x.length * 7 + i) % 5) - ((y.length * 7 + i) % 5)).slice(0, 3);
    const pos = i % 4, opts = [...others]; opts.splice(pos, 0, a);
    return [q, opts, pos, `${a}.`];
  });
  quiz($(body, '#an-quiz'), items, (score) => { if (score >= 5) done('analytics'); });
}

// =====================================================================================================
// 8. Azure resource hierarchy, RBAC and Policy
// =====================================================================================================
const AZT = [['root', null, 'mg', 'Tenant Root Group'], ['corp', 'root', 'mg', 'Corp'], ['prod', 'corp', 'mg', 'Production'], ['dev', 'corp', 'mg', 'Development'],
  ['psub', 'prod', 'sub', 'Prod subscription'], ['dsub', 'dev', 'sub', 'Dev subscription'], ['rgw', 'psub', 'rg', 'rg-web'], ['rgd', 'psub', 'rg', 'rg-data'], ['rgt', 'dsub', 'rg', 'rg-test'],
  ['vmw', 'rgw', 'res', 'vm-web01'], ['stw', 'rgw', 'res', 'stweb01'], ['sql', 'rgd', 'res', 'sql-orders'], ['vmt', 'rgt', 'res', 'vm-test01']];
const AZK = { mg: ['layers', 'Management group'], sub: ['key', 'Subscription'], rg: ['cube', 'Resource group'], res: ['server', 'Resource'] };
function azrbac(body) {
  const st = { sel: 'prod', role: {}, pol: {}, rg: 'rgw', out: new Set() };
  const par = Object.fromEntries(AZT.map((n) => [n[0], n[1]]));
  const chain = (id) => { const c = []; for (let x = id; x; x = par[x]) c.push(x); return c; }; // id, parent, ..., root
  const name = (id) => AZT.find((n) => n[0] === id)[3];
  const tree = (pid, depth = 0) => {
    const kids = AZT.filter((n) => n[1] === pid);
    return kids.length ? `<ul class="x2-tree${depth ? '' : ' x2-root'}">${kids.map(([id, , k, n]) => `<li><button type="button" class="x2-tn k-${k}" data-id="${id}" aria-pressed="false">
      ${ic(AZK[k][0], 16)}<span><small>${AZK[k][1]}</small><b>${esc(n)}</b></span><span class="x2-badges" id="az-b-${id}"></span></button>${tree(id, depth + 1)}</li>`).join('')}</ul>` : '';
  };
  body.innerHTML = `<p class="lab-intro">Select a scope in the tree, give Ana a role there or assign the policy "Require an env tag" with an effect. Both inherit downward. Then test what happens when Ana creates a VM.</p>
    <section class="card"><div class="x2-treewrap">${tree(null)}</div></section>
    <section class="card"><p class="lab-info" id="az-sel" aria-live="polite"></p>
      <span class="lab-label">Role for Ana at this scope</span>${seg('Role', [['', 'None'], ['Reader', 'Reader'], ['Contributor', 'Contributor'], ['Owner', 'Owner']], '', 'az-role')}
      <span class="lab-label">Policy "Require an env tag" at this scope</span>${seg('Policy effect', [['', 'None'], ['Audit', 'Audit'], ['Deny', 'Deny'], ['Modify', 'Modify (add env tag)']], '', 'az-pol')}</section>
    <section class="card"><h3>${ic('play')} Test: Ana creates a VM without an env tag</h3><span class="lab-label">In resource group</span>${seg('Resource group', [['rgw', 'rg-web'], ['rgd', 'rg-data'], ['rgt', 'rg-test']], st.rg, 'az-rg')}
      <button type="button" class="btn small" id="az-go">${ic('play', 16)} Create the VM</button><ul class="sg-log" id="az-out" aria-live="polite"></ul></section>
    ${tips(['Hierarchy: management groups (up to 6 levels below the root) > subscriptions > resource groups > resources. Each resource is in exactly one resource group; resource groups cannot be nested.',
      'Azure RBAC role assignments inherit down from the scope where they are made; permissions add up across assignments. Owner = manage everything and grant access; Contributor = manage everything but not access; Reader = view only; User Access Administrator = manage access only.',
      'RBAC controls what people can do; Azure Policy controls what state resources may be in, for everyone, Owners included.', 'Policy effects: Deny blocks the request; Audit allows it and marks it non-compliant; Modify adds or changes properties such as tags (needs a managed identity for remediation of existing resources); DeployIfNotExists deploys a related resource. Modify runs before Deny.',
      'Resource locks apply even to Owners until removed: CanNotDelete blocks deletion only; ReadOnly blocks changes and deletion. Deleting a resource group deletes everything in it.'])}`;
  const draw = () => {
    AZT.forEach(([id]) => {
      const c = chain(id), r = c.map((x) => st.role[x] && [st.role[x], x]).filter(Boolean), p = c.map((x) => st.pol[x] && [st.pol[x], x]).filter(Boolean);
      $(body, `#az-b-${id}`).innerHTML = r.map(([v, x]) => `<span class="lab-pill allow${x === id ? '' : ' x2-inh'}">${ic('users', 12)} ${v}${x === id ? '' : ' (inherited)'}</span>`).join('')
        + p.map(([v, x]) => `<span class="lab-pill deny${x === id ? '' : ' x2-inh'}">${ic('flag', 12)} ${v}${x === id ? '' : ' (inherited)'}</span>`).join('');
    });
    $$(body, '.x2-tn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === st.sel)));
    const k = AZT.find((n) => n[0] === st.sel)[2];
    $(body, '#az-sel').innerHTML = `Selected scope: <b>${esc(name(st.sel))}</b> (${AZK[k][1].toLowerCase()}). Assignments here apply to it and everything below it.`;
    $$(body, '#az-role .lab-seg-b').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.v === (st.role[st.sel] || ''))));
    $$(body, '#az-pol .lab-seg-b').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.v === (st.pol[st.sel] || ''))));
  };
  const flash = () => { // highlight the selected scope and everything that inherits from it
    $$(body, '.x2-tn').forEach((b) => b.classList.remove('x2-flash'));
    let i = 0;
    AZT.forEach(([id]) => { if (chain(id).includes(st.sel)) { const b = $(body, `.x2-tn[data-id="${id}"]`); b.style.setProperty('--i', i++); void b.offsetWidth; b.classList.add('x2-flash'); } });
  };
  $$(body, '.x2-tn').forEach((b) => b.addEventListener('click', () => { st.sel = b.dataset.id; draw(); }));
  bindSeg($(body, '#az-role'), (v) => { if (v) st.role[st.sel] = v; else delete st.role[st.sel]; draw(); flash(); });
  bindSeg($(body, '#az-pol'), (v) => { if (v) st.pol[st.sel] = v; else delete st.pol[st.sel]; draw(); flash(); });
  bindSeg($(body, '#az-rg'), (v) => { st.rg = v; });
  $(body, '#az-go').addEventListener('click', () => {
    const c = chain(st.rg), roles = c.map((x) => st.role[x]).filter(Boolean), effs = new Set(c.map((x) => st.pol[x]).filter(Boolean));
    const where = (v, m) => name(c.find((x) => m[x] === v));
    const steps = [];
    let outcome;
    if (!roles.some((r) => r === 'Contributor' || r === 'Owner')) {
      steps.push(log(false, roles.length ? `RBAC: Ana only has <b>Reader</b> (from ${esc(where('Reader', st.role))}). Reader cannot create resources: <code>AuthorizationFailed</code>.` : 'RBAC: Ana has no role at this resource group or above. Request refused: <code>AuthorizationFailed</code>.'));
      outcome = 'rbac';
    } else {
      const r = roles.includes('Owner') ? 'Owner' : 'Contributor';
      steps.push(log(true, `RBAC: Ana has <b>${r}</b> from ${esc(where(r, st.role))}, which allows <code>Microsoft.Compute/virtualMachines/write</code>.`));
      let tagged = false;
      if (effs.has('Modify')) { tagged = true; steps.push(log(true, `Policy (Modify, from ${esc(where('Modify', st.pol))}): the env tag is added to the request before Deny is evaluated.`)); }
      if (effs.has('Deny') && !tagged) { steps.push(log(false, `Policy (Deny, from ${esc(where('Deny', st.pol))}): the VM has no env tag. Request blocked: <code>RequestDisallowedByPolicy</code>.`)); outcome = 'deny'; }
      else {
        if (effs.has('Deny')) steps.push(log(true, 'Policy (Deny): the tag is now present, so Deny passes.'));
        if (effs.has('Audit') && !tagged) { steps.push(log(true, `Policy (Audit, from ${esc(where('Audit', st.pol))}): the VM is created but marked <b>non-compliant</b>.`)); outcome = 'audit'; }
        else outcome = tagged ? 'modify' : 'ok';
        steps.push(log(true, `VM created in ${esc(name(st.rg))}${tagged ? ' with env tag added' : ''}.`));
      }
    }
    st.out.add(outcome); if (st.out.size >= 3) done('azrbac');
    $(body, '#az-out').innerHTML = steps.join('');
  });
  draw();
}

// =====================================================================================================
// 9. Kubernetes scheduling + HPA
// =====================================================================================================
const KN = [
  { n: 'node-a', cpu: 4000, used: 1000, disk: 'ssd', taint: 'gpu=true:NoSchedule', tk: 'gpu' },
  { n: 'node-b', cpu: 2000, used: 1500, disk: 'hdd', taint: '', tk: '' },
  { n: 'control-plane', cpu: 2000, used: 500, disk: 'ssd', taint: 'node-role.kubernetes.io/control-plane:NoSchedule', tk: 'cp' },
];
export function schedule(p) { // p: { tol: {gpu, cp}, aff, req } -> { node, why: [[node, reason]] }
  const why = [];
  const fit = KN.filter((n) => {
    if (n.tk && !p.tol[n.tk]) return why.push([n.n, 'taint']), false;
    if (p.aff.startsWith('req-') && n.disk !== p.aff.slice(4)) return why.push([n.n, 'affinity']), false;
    if (p.req > n.cpu - n.used) return why.push([n.n, 'cpu']), false;
    return true;
  });
  const score = (n) => (p.aff === 'pref-ssd' && n.disk === 'ssd' ? 100 : 0) + (n.cpu - n.used - p.req) / n.cpu * 50;
  return { node: fit.sort((a, b) => score(b) - score(a))[0] || null, why };
}
function k8ssched(body) {
  const st = { tol: { gpu: false, cp: false }, aff: 'none', req: 500, lim: 1000, load: 200, reps: 2, up: false, downDone: false };
  body.innerHTML = `<p class="lab-intro">Shape the pod, and the scheduler filters the nodes (taints, affinity, free CPU), scores the rest and binds the pod to the best one.</p>
    <section class="card"><div class="lab-diagram" id="ks-fig"></div><p class="lab-info" id="ks-res" aria-live="polite"></p></section>
    <section class="card"><span class="lab-label">Tolerations</span>
      <label class="lab-check"><input type="checkbox" id="ks-gpu"><span>Tolerate <code>gpu=true:NoSchedule</code></span></label>
      <label class="lab-check"><input type="checkbox" id="ks-cp"><span>Tolerate the control-plane taint</span></label>
      <span class="lab-label">Node affinity</span>${seg('Node affinity', [['none', 'None'], ['req-ssd', 'Required: disktype=ssd'], ['req-hdd', 'Required: disktype=hdd'], ['pref-ssd', 'Preferred: disktype=ssd']], 'none', 'ks-aff')}
      ${range('ks-req', 'CPU request', 100, 3500, st.req, 100)}${range('ks-lim', 'CPU limit (0 = none)', 0, 4000, st.lim, 100)}
      <pre class="x2-yaml" id="ks-yaml" aria-label="Pod spec"></pre></section>
    <section class="card"><h3>${ic('autoscaling')} Horizontal Pod Autoscaler</h3>
      <p class="small">Deployment <code>web</code>: each pod requests 200m CPU. HPA target 50% average CPU utilization, min 2, max 10 replicas.</p>
      ${range('ks-load', 'Total CPU load on the app', 0, 1500, st.load, 50)}<div class="lab-diagram" id="ks-hpa"></div>
      <div class="lab-stats" id="ks-hst" aria-live="polite"></div><button type="button" class="btn ghost small" id="ks-wait">${ic('clock', 16)} Wait 5 minutes</button></section>
    ${tips(['A taint on a node repels pods; a toleration lets a pod land there but does not attract it. Use node affinity (or nodeSelector) to pull pods to nodes. Effects: NoSchedule, PreferNoSchedule, NoExecute (also evicts running pods).',
      'kubectl taint nodes node-a gpu=true:NoSchedule adds a taint; the same command ending in a minus (NoSchedule-) removes it.', 'The scheduler uses requests, not limits. Over the CPU limit a container is throttled; over the memory limit it is OOMKilled. A limit lower than the request is rejected.',
      'QoS: Guaranteed (requests = limits for CPU and memory in every container), Burstable (some requests or limits), BestEffort (none). BestEffort pods are evicted first.',
      'HPA: desired = ceil(current replicas x current utilization / target). It needs metrics-server and CPU requests on the pods. Scale-in waits for a 5-minute stabilization window by default.'])}`;
  const draw = () => {
    const bad = st.lim && st.lim < st.req, r = bad ? { node: null, why: [] } : schedule({ tol: st.tol, aff: st.aff, req: st.req });
    const xs = [62, 180, 298], W = 104;
    const nodes = KN.map((n, i) => {
      const on = r.node === n, w = r.why.find((x) => x[0] === n.n), free = n.cpu - n.used;
      const fu = n.used / n.cpu, fr = on ? st.req / n.cpu : 0, x = xs[i] - W / 2;
      return `<g class="x2-kn${on ? ' on' : ''}${w ? ' no' : ''}"><rect class="x2-knb" x="${x}" y="60" width="${W}" height="110" rx="10"/>
        <text class="x2-st" x="${xs[i]}" y="78" text-anchor="middle">${n.n}</text><text class="x2-ax" x="${xs[i]}" y="93" text-anchor="middle">disktype=${n.disk}</text>
        <text class="x2-ax x2-taint" x="${xs[i]}" y="107" text-anchor="middle">${n.tk ? `taint: ${n.tk === 'cp' ? 'control-plane' : 'gpu'}` : 'no taint'}</text>
        <rect class="x2-cpu" x="${x + 8}" y="116" width="${W - 16}" height="8" rx="4"/><rect class="x2-cpu-u" x="${x + 8}" y="116" width="${(W - 16) * fu}" height="8" rx="4"/>
        ${fr ? `<rect class="x2-cpu-p" x="${x + 8 + (W - 16) * fu}" y="116" width="${(W - 16) * fr}" height="8"/>` : ''}
        <text class="x2-ax" x="${xs[i]}" y="138" text-anchor="middle">${free}m CPU free</text>
        <text class="x2-why" x="${xs[i]}" y="158" text-anchor="middle">${w ? { taint: 'untolerated taint', affinity: 'affinity mismatch', cpu: 'insufficient cpu' }[w[1]] : on ? 'selected' : 'fits'}</text></g>`;
    }).join('');
    const px = r.node ? xs[KN.indexOf(r.node)] : 180, py = r.node ? 40 : 22, fg = $(body, '#ks-fig'), t = r.node ? `Pod scheduled on ${r.node.n}` : 'Pod is Pending: no node fits';
    // The pod element is kept between draws so its move to the chosen node can animate.
    if (!$(fg, 'svg')) fg.innerHTML = fig('0 0 360 176', t, '<g class="ks-nodes"></g><text class="x2-why ks-pend" x="180" y="50" text-anchor="middle">Pending</text><g class="x2-pod"><circle r="14"/><text y="4" text-anchor="middle">pod</text></g>');
    $(fg, 'svg').setAttribute('aria-label', t); $(fg, 'title').textContent = t; $(fg, '.ks-nodes').innerHTML = nodes;
    $(fg, '.ks-pend').style.opacity = r.node ? 0 : 1; $(fg, '.x2-pod').style.transform = `translate(${px}px, ${py}px)`;
    const counts = (k) => r.why.filter((w) => w[1] === k).length;
    const msg = [counts('cpu') && `${counts('cpu')} Insufficient cpu`, counts('affinity') && `${counts('affinity')} node(s) didn't match Pod's node affinity/selector`, counts('taint') && `${counts('taint')} node(s) had untolerated taint`].filter(Boolean).join(', ');
    const qos = st.lim === st.req ? 'Guaranteed (memory request = limit too)' : 'Burstable';
    $(body, '#ks-res').innerHTML = bad ? `<b>Rejected by the API server:</b> the CPU limit (${st.lim}m) is lower than the request (${st.req}m).`
      : r.node ? `<b>Scheduled on ${r.node.n}.</b> ${r.why.length ? `Filtered out: ${esc(r.why.map((w) => w[0]).join(', '))}. ` : ''}QoS class: ${qos}.`
      : `<b>Pending.</b> Event: <code>0/3 nodes are available: ${esc(msg)}.</code>`;
    const aff = st.aff === 'none' ? '' : `\n  affinity:\n    nodeAffinity:\n      ${st.aff.startsWith('req') ? 'requiredDuringSchedulingIgnoredDuringExecution:\n        nodeSelectorTerms:\n        - matchExpressions:' : 'preferredDuringSchedulingIgnoredDuringExecution:\n      - weight: 50\n        preference:\n          matchExpressions:'}\n          - {key: disktype, operator: In, values: [${st.aff.slice(st.aff.indexOf('-') + 1)}]}`;
    const tol = [st.tol.gpu && '  - {key: gpu, operator: Equal, value: "true", effect: NoSchedule}', st.tol.cp && '  - {key: node-role.kubernetes.io/control-plane, operator: Exists, effect: NoSchedule}'].filter(Boolean);
    $(body, '#ks-yaml').textContent = `spec:${tol.length ? `\n  tolerations:\n${tol.join('\n')}` : ''}${aff}\n  containers:\n  - name: app\n    image: nginx\n    resources:\n      requests: {cpu: ${st.req}m, memory: 256Mi}\n      limits: {${st.lim ? `cpu: ${st.lim}m, ` : ''}memory: 256Mi}`;
  };
  const hpa = () => {
    const per = st.load / st.reps, util = per / 200, ratio = util / 0.5;
    const raw = Math.ceil(st.load / 100);
    let desired = Math.min(10, Math.max(2, raw));
    if (Math.abs(ratio - 1) <= 0.1) desired = st.reps; // within the 10% tolerance: no change
    if (desired > st.reps) { st.reps = desired; st.up = true; }
    const waiting = desired < st.reps;
    const u = st.load / st.reps / 200;
    const pods = Array.from({ length: 10 }, (_, i) => {
      const x = 22 + (i % 10) * 35, on = i < st.reps;
      return `<g class="x2-hp${on ? '' : ' off'}${on && i >= st.prev ? ' x2-pop' : ''}"><rect x="${x - 14}" y="10" width="28" height="44" rx="8"/>${on ? `<rect class="x2-hpf" x="${x - 14}" y="${10 + 44 * (1 - Math.min(1, u))}" width="28" height="${44 * Math.min(1, u)}" rx="8"/>` : ''}
        <text class="x2-ax" x="${x}" y="68" text-anchor="middle">${on ? `${Math.round(u * 100)}%` : ''}</text></g>`;
    }).join('');
    st.prev = st.reps;
    $(body, '#ks-hpa').innerHTML = fig('0 0 360 76', `${st.reps} replicas at ${Math.round(u * 100)}% CPU utilization each`, `<path class="x2-tgt" d="M4 32H356"/><text class="x2-ax" x="356" y="28" text-anchor="end">50% target</text>${pods}`);
    $(body, '#ks-hst').innerHTML = `<div class="lab-stat"><b>${st.reps}</b><small>Replicas now</small></div><div class="lab-stat ${waiting ? 'bad' : 'ok'}"><b>${desired}</b><small>Desired: ceil(${st.reps} x ${Math.round(u * 100)}% / 50%)${raw < 2 || raw > 10 ? ', clamped to min 2 / max 10' : ''}</small></div>
      <div class="lab-stat"><b>${waiting ? 'waiting' : 'steady'}</b><small>${waiting ? 'Scale-in after the 5-minute stabilization window' : 'No change needed'}</small></div>`;
    $(body, '#ks-wait').disabled = !waiting;
    st.desired = desired;
  };
  st.prev = st.reps;
  $(body, '#ks-gpu').addEventListener('change', (e) => { st.tol.gpu = e.target.checked; draw(); });
  $(body, '#ks-cp').addEventListener('change', (e) => { st.tol.cp = e.target.checked; draw(); });
  bindSeg($(body, '#ks-aff'), (v) => { st.aff = v; draw(); });
  onRange(body, 'ks-req', (v) => `${v}m`, (v) => { st.req = v; draw(); });
  onRange(body, 'ks-lim', (v) => (v ? `${v}m` : 'none'), (v) => { st.lim = v; draw(); });
  onRange(body, 'ks-load', (v) => `${v}m`, (v) => { st.load = v; hpa(); });
  $(body, '#ks-wait').addEventListener('click', () => { st.reps = st.desired; st.downDone = true; hpa(); if (st.up) done('k8ssched'); });
  draw(); hpa();
}

export const RENDER = { dtcost, savings, backup, avail, placement, containers, analytics, azrbac, k8ssched };
// lab.js passes kit as the 4th argument; keep a reference for mark().
for (const [k, fn] of Object.entries(RENDER)) RENDER[k] = (body, arg, ctx, kit) => { K = kit; fn(body, arg, ctx); };
