// Visual Lab: interactive SAA-C03 study pages (architecture diagrams, choosers, simulators, calculators).
// All diagram SVG is built from our own static strings; anything the user types is escaped before it is shown.
import { icon, serviceIcons, SERVICES, CATEGORY_COLORS } from './icons.js';
import * as X1 from './lab-x1.js';
import * as X2 from './lab-x2.js';

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const wait = (ms) => new Promise((r) => setTimeout(r, reduced() ? 0 : ms));
const $ = (root, sel) => root.querySelector(sel);
const $$ = (root, sel) => [...root.querySelectorAll(sel)];
const ls = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
const chips = (text) => serviceIcons(text).map((s) => `<span class="lab-chip">${s.svg}<span>${esc(s.label)}</span></span>`).join('');
const svcIcon = (name, size = 24) => `<span class="lab-svc" style="color:${CATEGORY_COLORS[SERVICES[name]?.cat] || 'var(--brand)'}">${icon(name, size)}</span>`;

// ---------- Progress (localStorage "lab-progress": page id -> 0..1; 0.5 = visited, 1 = completed) ----------
const PKEY = 'lab-progress';
const progress = () => ls.get(PKEY, {});
function mark(id, v) {
  const p = progress();
  if ((p[id] || 0) >= v) return;
  p[id] = Math.min(1, v); ls.set(PKEY, p);
  const r = document.getElementById('lab-ring');
  if (r && r.dataset.page === id) r.outerHTML = ring(p[id], id, true);
}
function ring(v = 0, id = '', page = false) {
  const pct = Math.round(v * 100);
  const label = pct >= 100 ? 'Completed' : pct > 0 ? `${pct}% done` : 'Not started';
  return `<svg class="lab-ring${pct >= 100 ? ' done' : ''}" ${page ? `id="lab-ring" data-page="${id}"` : ''} viewBox="0 0 44 44" width="44" height="44" role="img" aria-label="${label}"><title>${label}</title>
    <circle class="trk" cx="22" cy="22" r="18"/>${pct ? '' : '<!--'}<circle class="val" cx="22" cy="22" r="18" pathLength="100" stroke-dasharray="${pct} 100" transform="rotate(-90 22 22)"/>${pct ? '' : '-->'}
    ${pct >= 100 ? '<path class="tick" d="M15 22.5l4.5 4.5L29 17.5"/>' : `<text x="22" y="22">${pct}</text>`}</svg>`;
}

// Hub sections in display order. Every page belongs to exactly one section.
const SECTIONS = ['Networking', 'Compute', 'Storage', 'Databases', 'Security', 'Integration', 'Resilience', 'Cost', 'Exam skills', 'Other exams'];
const PAGES = [
  { id: 'patterns', s: 'Exam skills', t: 'Architecture patterns', d: '12 classic designs, animated', i: 'map', k: 'diagram vpc alb multi-az' },
  { id: 'dr', s: 'Resilience', t: 'Disaster recovery', d: 'RTO, RPO and cost of 4 strategies', i: 'backup', k: 'backup pilot light warm standby' },
  { id: 's3', s: 'Storage', t: 'S3 storage classes', d: 'Pick the class in 3 questions', i: 's3', k: 'glacier intelligent tiering' },
  { id: 'db', s: 'Databases', t: 'Database chooser', d: 'Relational, key-value, graph and more', i: 'rds', k: 'dynamodb aurora neptune' },
  { id: 'elb', s: 'Networking', t: 'Load balancers', d: 'ALB, NLB, GWLB or CLB by layer', i: 'elb', k: 'alb nlb gwlb' },
  { id: 'msg', s: 'Integration', t: 'Messaging chooser', d: 'SQS, SNS, EventBridge, Kinesis, MQ', i: 'sqs', k: 'queue topic stream' },
  { id: 'sg', s: 'Security', t: 'SG vs NACL', d: 'Send a packet through your rules', i: 'waf', k: 'security group network acl firewall' },
  { id: 'iam', s: 'Security', t: 'IAM policy logic', d: 'Watch a request get allowed or denied', i: 'iam', k: 'policy deny boundary' },
  { id: 'ec2', s: 'Cost', t: 'EC2 cost optimizer', d: 'On-Demand, Savings Plans, Spot mix', i: 'ec2', k: 'spot reserved savings plan' },
  { id: 'cidr', s: 'Networking', t: 'VPC CIDR planner', d: 'Split a VPC into subnets per AZ', i: 'vpc', k: 'subnet ip address' },
  { id: 'icons', s: 'Exam skills', t: 'Service icon quiz', d: 'Name the service from its icon', i: 'cards', k: 'quiz' },
  { id: 'keywords', s: 'Exam skills', t: 'Exam keyword decoder', d: 'Phrases that point to services', i: 'search', k: 'clues phrases' },
  { id: 'r53', s: 'Networking', t: 'Route 53 routing policies', d: 'Send requests from a world map', i: 'route53', k: 'dns weighted latency failover geolocation geoproximity multivalue health check' },
  { id: 'cf', s: 'Networking', t: 'CloudFront caching lab', d: 'Hit, miss, TTL and Origin Shield', i: 'cloudfront', k: 'cdn cache behavior ttl signed url cookie oac' },
  { id: 'connect', s: 'Networking', t: 'Hybrid connectivity', d: 'VPN, Direct Connect, TGW, PrivateLink', i: 'directconnect', k: 'site-to-site client vpn peering lag sitelink' },
  { id: 'asg', s: 'Compute', t: 'Auto Scaling policies', d: 'Target, step, scheduled, predictive', i: 'autoscaling', k: 'scaling cooldown warm-up capacity' },
  { id: 'compute', s: 'Compute', t: 'Compute chooser', d: 'EC2, Lambda, Fargate, EKS and more', i: 'ec2', k: 'containers serverless beanstalk lightsail batch app runner' },
  { id: 'lambdac', s: 'Compute', t: 'Lambda concurrency', d: 'Cold starts, throttling, SQS buffer', i: 'lambda', k: 'reserved provisioned throttle burst' },
  { id: 'ebs', s: 'Storage', t: 'EBS volume picker', d: 'gp3, io2, st1, sc1 by IOPS and size', i: 'ebs', k: 'iops throughput ssd hdd' },
  { id: 'storage', s: 'Storage', t: 'Storage chooser', d: 'S3, EBS, EFS, FSx, Storage Gateway', i: 'efs', k: 'file block object nfs smb lustre ontap' },
  { id: 'lifecycle', s: 'Storage', t: 'S3 lifecycle builder', d: 'Drag transitions, see the cost', i: 's3', k: 'transition expiration glacier archive' },
  { id: 'cache', s: 'Databases', t: 'Caching strategies', d: 'Lazy loading, write-through, DAX', i: 'elasticache', k: 'redis valkey memcached ttl stale' },
  { id: 'kms', s: 'Security', t: 'KMS envelope encryption', d: 'Data keys and the 5 S3 encryption modes', i: 'kms', k: 'sse-s3 sse-kms dsse sse-c client-side' },
  { id: 'orgs', s: 'Security', t: 'Organizations and SCPs', d: 'Build OUs, attach SCPs, see inheritance', i: 'organizations', k: 'scp guardrail ou account' },
  { id: 'shared', s: 'Security', t: 'Shared responsibility', d: 'Who owns what for EC2, RDS, Lambda, S3', i: 'shield', k: 'patching customer aws' },
  { id: 'migrate', s: 'Integration', t: 'Migration 7 Rs and services', d: 'MGN, DMS, DataSync, Snow, Transfer', i: 'mgn', k: 'rehost replatform refactor retire retain relocate repurchase' },
  { id: 'wa', s: 'Resilience', t: 'Well-Architected pillars', d: '6 pillars and their exam phrases', i: 'target', k: 'operational excellence reliability sustainability' },
  { id: 'k8s', s: 'Other exams', t: 'Kubernetes services and rollouts', d: 'ClusterIP to Ingress, rolling update', i: 'k8s', k: 'cka clusterip nodeport loadbalancer ingress deployment maxsurge' },
  { id: 'xlate', s: 'Other exams', t: 'Cloud service translator', d: 'AWS, Azure, Google Cloud, Huawei Cloud', i: 'swap', k: 'equivalent azure gcp huawei compare' },
];
// Extra lab modules: each exports PAGES (same shape) and RENDER ({ id: (body, arg, ctx, kit) => void }).
for (const X of [X1, X2]) PAGES.push(...(X.PAGES || []));
const EXTRA = Object.assign({}, X1.RENDER, X2.RENDER);

// Links: "#/lab/<id>" inside the app, "#<id>" on the standalone lab.html page (ctx.standalone).
let STANDALONE = false;
const labHref = (id = '') => STANDALONE ? `#${id || 'hub'}` : `#/lab${id ? '/' + id : ''}`;
// Helpers handed to extra lab modules (they must not import lab.js: circular).
const KIT = { icon, serviceIcons, SERVICES, CATEGORY_COLORS, esc, $, $$, mark, progress, ring, labHref: (id) => labHref(id) };

export async function viewLab(main, sub, ctx = {}) {
  STANDALONE = !!ctx.standalone;
  const [page, arg] = String(sub || '').split('/');
  const def = PAGES.find((p) => p.id === page);
  if (!def) return hub(main);
  mark(def.id, 0.5);
  const root = document.createElement('div');
  root.className = 'lab lab-page';
  root.innerHTML = `<header class="lab-head">
      <a class="btn ghost small lab-backlink" href="${labHref()}">${icon('back', 18)}<span>Lab</span></a>
      <h1>${esc(def.t)}</h1>${ring(progress()[def.id], def.id, true)}</header><div class="lab-body"></div>`;
  main.replaceChildren(root);
  const body = $(root, '.lab-body');
  ({ patterns, dr, s3: () => tree(body, 's3', S3_TREE), db: () => tree(body, 'db', DB_TREE), elb, msg: () => tree(body, 'msg', MSG_TREE),
    sg, iam, ec2, cidr, icons: iconQuiz, keywords, r53, cf, connect, asg, compute, lambdac, ebs, storage, lifecycle, cache, kms, orgs, shared,
    migrate, wa, k8s, xlate, ...EXTRA }[def.id])(body, arg, ctx, KIT);
}

// ---------- Hub ----------
function hub(main) {
  const p = progress();
  const done = PAGES.filter((x) => (p[x.id] || 0) >= 1).length;
  const root = document.createElement('div');
  root.className = 'lab';
  let n = 0;
  const sections = SECTIONS.map((s) => {
    const items = PAGES.filter((x) => x.s === s);
    return `<section class="lab-sec" data-sec="${esc(s)}"><h2 class="lab-sec-h">${esc(s)} <span class="lab-sec-n muted">${items.length}</span></h2><div class="lab-grid">${items.map((x) => `<a class="tile lab-tile" href="${labHref(x.id)}" style="--i:${n++}" data-t="${esc((x.t + ' ' + x.d + ' ' + x.s + ' ' + (x.k || '')).toLowerCase())}">
      <span class="lab-tile-top"><span class="ico lab-tile-ico">${icon(x.i, 24)}</span>${ring(p[x.id])}</span>
      <b>${esc(x.t)}</b><small>${esc(x.d)}</small></a>`).join('')}</div></section>`;
  }).join('');
  root.innerHTML = `<section class="card hero has-photo lab-hero" style="--photo:url(./img/lab.jpg)">
      <div class="lab-hero-ico">${icon('lab', 30)}</div>
      <h1>Visual Lab</h1>
      <p>See how cloud designs fit together: animated diagrams, choosers and simulators for AWS SAA-C03, plus Kubernetes and multi-cloud cheat pages.</p>
      <div class="lab-hero-stat"><b>${done}</b> of ${PAGES.length} labs completed</div>
    </section>
    <div class="lab-search"><label class="sr-only" for="lab-q">Search labs</label>${icon('search', 18)}<input id="lab-q" type="search" placeholder="Search labs: route 53, scp, spot, ingress..." autocomplete="off" enterkeyhint="search">
      <span class="lab-search-n muted" aria-live="polite"></span></div>
    <div class="lab-secs">${sections}</div><p class="lab-none card" hidden>No lab matches that search.</p>
    <p class="muted lab-note">Facts follow the AWS, Azure and Kubernetes documentation as of 2025. Prices are illustrative. Icons are simple drawings, not vendor artwork.</p>`;
  main.replaceChildren(root);
  const q = $(root, '#lab-q');
  const filter = () => {
    const t = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    $$(root, '.lab-tile').forEach((a) => { const hit = t.every((w) => a.dataset.t.includes(w)); a.hidden = !hit; shown += hit; });
    $$(root, '.lab-sec').forEach((s) => { s.hidden = !$$(s, '.lab-tile:not([hidden])').length; });
    $(root, '.lab-none').hidden = shown > 0;
    $(root, '.lab-search-n').textContent = t.length ? `${shown} of ${PAGES.length}` : '';
  };
  q.addEventListener('input', filter);
}

// ---------- 1. Architecture patterns ----------
// nodes: [id, service, cx, cy, label]; groups: [x, y, w, h, label, kind]; edges: [from, to, label, kind]
const PATTERNS = [
  { id: '3tier', t: '3-tier web app across 2 AZs', h: 330,
    groups: [[8, 62, 344, 262, 'VPC', 'vpc'], [18, 140, 158, 176, 'AZ A', 'az'], [184, 140, 158, 176, 'AZ B', 'az']],
    nodes: [['u', 'users', 180, 28, 'Users'], ['alb', 'elb', 180, 100, 'ALB'], ['a1', 'ec2', 97, 190, 'EC2 (ASG)'], ['a2', 'ec2', 263, 190, 'EC2 (ASG)'],
      ['db1', 'rds', 97, 278, 'Primary'], ['db2', 'rds', 263, 278, 'Standby']],
    edges: [['u', 'alb'], ['alb', 'a1'], ['alb', 'a2'], ['a1', 'db1'], ['a2', 'db1'], ['db1', 'db2', 'sync', 'sync']],
    why: ['The ALB spreads requests over healthy instances in both AZs; health checks take failed ones out.',
      'An Auto Scaling group across 2+ AZs replaces failed instances and scales with demand (target tracking).',
      'RDS Multi-AZ keeps a synchronous standby in another AZ; failover is automatic (typically 60-120 s) and the endpoint name stays the same.',
      'App servers and the database sit in private subnets; only the load balancer faces the internet.'],
    traps: ['A Multi-AZ instance standby does not serve reads. Use read replicas, or a Multi-AZ DB cluster with readable standbys.',
      'An Auto Scaling group in one AZ is not highly available.',
      'Sessions kept on the instance are lost on scale-in: keep them in ElastiCache or DynamoDB.'] },
  { id: 'cdn', t: 'Static site: S3 + CloudFront with OAC', h: 210,
    groups: [[240, 10, 114, 86, 'Private bucket', 'priv']],
    nodes: [['u', 'users', 45, 58, 'Users'], ['cf', 'cloudfront', 180, 58, 'CloudFront'], ['s3', 's3', 298, 58, 'S3 bucket'],
      ['waf', 'waf', 125, 165, 'AWS WAF'], ['acm', 'acm', 235, 165, 'ACM cert']],
    edges: [['u', 'cf', 'HTTPS'], ['cf', 's3', 'OAC'], ['waf', 'cf', '', 'attach'], ['acm', 'cf', '', 'attach']],
    why: ['CloudFront caches at edge locations close to users: lower latency and fewer requests to S3.',
      'Origin Access Control (OAC) lets only your distribution read the bucket, so the bucket stays private.',
      'Attach AWS WAF to the distribution for rate limits and common exploits; Shield Standard is included at no cost.',
      'A custom domain on CloudFront needs an ACM certificate in us-east-1.'],
    traps: ['OAC replaced the legacy Origin Access Identity (OAI) in 2022 and also works with SSE-KMS encrypted objects. Prefer OAC.',
      'An S3 website endpoint cannot use OAC (it is a custom origin); use the bucket REST endpoint.',
      'Signed URLs or signed cookies decide which viewers may see content; OAC decides who may read the bucket.'] },
  { id: 'nat', t: 'VPC with public and private subnets + NAT', h: 330,
    groups: [[8, 66, 344, 258, 'VPC 10.0.0.0/16', 'vpc'], [18, 130, 324, 84, 'Public subnet: 0.0.0.0/0 -> IGW', 'pub'], [18, 226, 324, 90, 'Private subnet: 0.0.0.0/0 -> NAT', 'pri']],
    nodes: [['net', 'globe', 180, 28, 'Internet'], ['igw', 'igw', 180, 96, 'IGW'], ['nat', 'nat', 100, 172, 'NAT GW'], ['alb', 'elb', 260, 172, 'ALB'],
      ['ec2', 'ec2', 100, 272, 'App EC2'], ['db', 'rds', 260, 272, 'Database']],
    edges: [['ec2', 'nat', 'outbound only'], ['nat', 'igw'], ['igw', 'net'], ['igw', 'alb'], ['alb', 'ec2'], ['ec2', 'db']],
    why: ['A subnet is public only because its route table sends 0.0.0.0/0 to an internet gateway.',
      'Private instances reach the internet (updates, APIs) through a NAT gateway in a public subnet; nobody outside can start a connection to them.',
      'For high availability put one NAT gateway in each AZ and route each private subnet to the NAT in its own AZ.',
      'A NAT gateway is managed, scales up to 100 Gbps and needs no patching, unlike a NAT instance.'],
    traps: ['You cannot attach a security group to a NAT gateway; filter with NACLs or the instances\' security groups.',
      'For IPv6 outbound-only traffic use an egress-only internet gateway, not a NAT gateway.',
      'A single NAT gateway is a single-AZ point of failure and adds cross-AZ data charges.'] },
  { id: 'endpoints', t: 'Gateway vs Interface VPC endpoints', h: 320,
    groups: [[8, 30, 344, 190, 'VPC: private subnet, no NAT', 'vpc']],
    nodes: [['ec2', 'ec2', 180, 80, 'EC2'], ['gw', 'endpoint', 90, 180, 'Gateway EP'], ['if', 'endpoint', 270, 180, 'Interface EP'],
      ['s3', 's3', 90, 280, 'S3 / DDB'], ['sqs', 'sqs', 270, 280, 'SQS, KMS']],
    edges: [['ec2', 'gw', 'route table'], ['ec2', 'if', 'private IP (ENI)'], ['gw', 's3'], ['if', 'sqs']],
    why: ['Gateway endpoints exist only for S3 and DynamoDB: a route-table entry to a prefix list, with no hourly charge.',
      'Interface endpoints (AWS PrivateLink) place an ENI with a private IP in your subnet for many services, S3 included; billed per hour per AZ plus per GB.',
      'Both keep traffic on the AWS network with no internet gateway or NAT.',
      'Lock access down with endpoint policies and bucket policies that check aws:SourceVpce.'],
    traps: ['Gateway endpoints cannot be used from on-premises or from peered VPCs; interface endpoints can (over Direct Connect or VPN).',
      'For S3 or DynamoDB traffic from inside the VPC the free gateway endpoint is the most cost-effective answer.',
      'Interface endpoints need private DNS turned on for the normal service names to resolve to them.'] },
  { id: 'hybrid', t: 'Hybrid: Direct Connect with VPN backup', h: 290,
    groups: [[244, 70, 108, 160, 'AWS VPC', 'vpc']],
    nodes: [['dc', 'building', 50, 150, 'Data centre'], ['dx', 'directconnect', 175, 70, 'DX link'], ['vpn', 'vpn', 175, 230, 'S2S VPN'],
      ['vgw', 'vpn', 298, 150, 'VGW / TGW']],
    edges: [['dc', 'dx', 'primary'], ['dx', 'vgw'], ['dc', 'vpn', 'backup', 'backup'], ['vpn', 'vgw', '', 'backup']],
    why: ['Direct Connect is a private, dedicated link: consistent latency and bandwidth (1, 10 or 100 Gbps dedicated, 400 Gbps at some locations since 2024; hosted from 50 Mbps) and lower data-transfer-out prices.',
      'Site-to-Site VPN is IPsec over the internet: running in minutes, encrypted, about 1.25 Gbps per tunnel.',
      'A VPN is the low-cost backup for Direct Connect; BGP prefers the Direct Connect path while it is up.',
      'A Direct Connect gateway or Transit Gateway lets one connection reach many VPCs and Regions.'],
    traps: ['Direct Connect traffic is not encrypted by default: add MACsec (on supported ports) or run a VPN over it.',
      'A new Direct Connect connection takes weeks; if the question needs it "quickly", start with VPN.',
      'For maximum resiliency use two connections at two different Direct Connect locations.'] },
  { id: 'fanout', t: 'Fan-out: SNS to SQS queues', h: 320,
    nodes: [['p', 'ec2', 180, 30, 'Producer'], ['sns', 'sns', 180, 112, 'SNS topic'], ['q1', 'sqs', 60, 200, 'Orders'], ['q2', 'sqs', 180, 200, 'Billing'],
      ['q3', 'sqs', 300, 200, 'Analytics'], ['c1', 'lambda', 60, 288, 'Worker'], ['c2', 'ec2', 180, 288, 'Worker'], ['c3', 'lambda', 300, 288, 'Worker']],
    edges: [['p', 'sns', 'publish once'], ['sns', 'q1'], ['sns', 'q2'], ['sns', 'q3'], ['q1', 'c1'], ['q2', 'c2'], ['q3', 'c3']],
    why: ['One publish to the SNS topic is delivered to every subscribed SQS queue, so each consumer gets its own copy.',
      'The queues buffer work: consumers can be slow, scale on their own or be offline for a while.',
      'Subscription filter policies let each queue receive only the messages it needs.',
      'Use an SNS FIFO topic with SQS FIFO queues when order and de-duplication matter.'],
    traps: ['The SQS queue policy must allow the topic to send (and the KMS key policy too, if the queue is encrypted).',
      'SQS alone is not fan-out: each message is processed by one consumer.',
      'Add a dead-letter queue for messages that keep failing.'] },
  { id: 'events', t: 'Event-driven pipeline with Lambda', h: 210,
    nodes: [['u', 'users', 50, 50, 'Upload'], ['s3', 's3', 180, 50, 'S3 bucket'], ['eb', 'eventbridge', 310, 50, 'EventBridge'],
      ['q', 'sqs', 310, 160, 'SQS buffer'], ['fn', 'lambda', 180, 160, 'Lambda'], ['ddb', 'dynamodb', 50, 160, 'DynamoDB']],
    edges: [['u', 's3', 'PUT'], ['s3', 'eb', 'event'], ['eb', 'q', 'rule'], ['q', 'fn', 'batch'], ['fn', 'ddb', 'write']],
    why: ['S3 sends object-created events to EventBridge (or straight to SNS, SQS or Lambda): no polling code.',
      'SQS between the event and Lambda absorbs bursts and keeps failed messages for retry.',
      'Lambda scales with the number of events and you pay only while it runs.',
      'EventBridge rules filter on event content and can send one event to many targets.'],
    traps: ['A Lambda invocation runs at most 15 minutes: longer jobs go to Step Functions, ECS/Fargate or AWS Batch.',
      'Set the queue visibility timeout to at least 6 times the function timeout (AWS guidance for SQS event sources).',
      'Writing output into the same bucket prefix that triggers the function creates an endless loop.'] },
  { id: 'replicas', t: 'RDS Multi-AZ vs read replicas', h: 280,
    groups: [[30, 172, 180, 98, 'AZ B (same Region)', 'az'], [222, 62, 132, 108, 'Any AZ or Region', 'az']],
    nodes: [['app', 'ec2', 120, 30, 'App'], ['pri', 'rds', 120, 120, 'Primary'], ['sb', 'rds', 120, 228, 'Standby'], ['rr', 'rds', 290, 120, 'Replica']],
    edges: [['app', 'pri', 'reads + writes'], ['pri', 'sb', 'synchronous', 'sync'], ['pri', 'rr', 'asynchronous', 'backup'], ['app', 'rr', 'reports', 'read']],
    why: ['Multi-AZ is for availability: a synchronous standby in another AZ with automatic failover and the same endpoint.',
      'Read replicas are for read scaling: asynchronous copies with their own endpoints; they can be in another Region and promoted for DR.',
      'A Multi-AZ DB cluster (MySQL, PostgreSQL) has two readable standbys and fails over faster (typically under 35 s).',
      'Send heavy reporting queries to a replica to take load off the primary.'],
    traps: ['The standby of a Multi-AZ DB instance cannot serve reads.',
      'Replicas are asynchronous, so reads can be slightly stale (replica lag).',
      'RDS for MySQL, MariaDB and PostgreSQL allow up to 15 read replicas per source.'] },
  { id: 'aurora', t: 'Aurora Global Database', h: 290,
    groups: [[8, 60, 168, 220, 'Primary Region', 'region'], [184, 60, 168, 220, 'Secondary Region', 'region']],
    nodes: [['r53', 'route53', 180, 26, 'Route 53'], ['a1', 'ec2', 92, 110, 'App'], ['a2', 'ec2', 268, 110, 'App'],
      ['w', 'aurora', 92, 230, 'Writer'], ['r', 'aurora', 268, 230, 'Readers']],
    edges: [['r53', 'a1'], ['r53', 'a2', '', 'backup'], ['a1', 'w'], ['a2', 'r', 'local reads', 'read'], ['w', 'r', '< 1 s', 'async']],
    why: ['One primary Region takes writes; secondary Regions get storage-level replication, typically under 1 second behind.',
      'Readers in each secondary Region give local, low-latency reads.',
      'Managed failover or switchover promotes a secondary Region in about a minute: RPO of seconds, RTO around 1 minute.',
      'Write forwarding lets apps in a secondary Region send writes on to the primary.'],
    traps: ['Cross-Region RDS read replicas lag more and are slower to promote; for "RPO 1 s, RTO 1 min" the answer is Aurora Global Database.',
      'DynamoDB global tables are multi-writer (active-active); Aurora Global Database has one writer Region.',
      'A secondary cluster cannot take writes directly, only through write forwarding.'] },
  { id: 'tgw', t: 'Transit Gateway hub', h: 320,
    nodes: [['tgw', 'transitgateway', 180, 150, 'Transit GW'], ['v1', 'vpc', 55, 45, 'Prod VPC'], ['v2', 'vpc', 305, 45, 'Dev VPC'],
      ['v3', 'vpc', 55, 250, 'Shared VPC'], ['v4', 'vpc', 305, 250, 'Egress VPC'], ['dc', 'building', 180, 285, 'On-prem']],
    edges: [['v1', 'tgw'], ['v2', 'tgw'], ['v3', 'tgw'], ['v4', 'tgw'], ['dc', 'tgw', 'VPN / DX']],
    why: ['Transit Gateway is a Regional hub: each VPC, VPN and Direct Connect attaches once instead of a full mesh of peerings.',
      'Its route tables segment traffic, for example prod cannot reach dev.',
      'It routes transitively, which VPC peering does not.',
      'Share it with other accounts through AWS RAM and peer Transit Gateways across Regions.'],
    traps: ['VPC peering is not transitive: A-B plus B-C does not give A-C.',
      'Peering has no hourly charge, so for two or three VPCs it can be the cheaper answer.',
      'VPC peering never works with overlapping CIDR ranges, and a Transit Gateway cannot route directly between them either (only with separate route tables or a private NAT gateway).'] },
  { id: 'serverless', t: 'Serverless API', h: 210,
    nodes: [['u', 'users', 45, 60, 'Clients'], ['api', 'apigateway', 135, 60, 'API GW'], ['fn', 'lambda', 225, 60, 'Lambda'], ['ddb', 'dynamodb', 315, 60, 'DynamoDB'],
      ['cog', 'cognito', 135, 165, 'Cognito'], ['cw', 'cloudwatch', 225, 165, 'CloudWatch']],
    edges: [['u', 'api', 'JWT'], ['api', 'fn'], ['fn', 'ddb'], ['cog', 'api', 'authorizer', 'attach'], ['fn', 'cw', 'logs', 'attach']],
    why: ['API Gateway handles auth, throttling, caching and stages; Lambda runs the code; DynamoDB answers in single-digit ms.',
      'Everything scales up and down automatically and there are no servers to patch.',
      'Cognito user pools sign users in; API Gateway checks the JWT before calling Lambda.',
      'CloudWatch collects logs and metrics; X-Ray traces each request.'],
    traps: ['API Gateway integrations time out after 29 s by default (since 2024 Regional and private REST APIs can raise it); move long work to async processing.',
      'DynamoDB on-demand suits unknown traffic; provisioned capacity with auto scaling is cheaper for steady traffic.',
      'HTTP APIs are cheaper and simpler than REST APIs but lack features such as usage plans, API keys and request validation.'] },
  { id: 'lake', t: 'Data lake: S3 + Glue + Athena + Lake Formation', h: 285,
    nodes: [['src', 'kinesis', 45, 45, 'Firehose'], ['s3', 's3', 180, 45, 'S3 lake'], ['glue', 'glue', 315, 45, 'Glue'],
      ['ath', 'athena', 80, 155, 'Athena'], ['rs', 'redshift', 280, 155, 'Redshift'], ['lf', 'lakeformation', 180, 250, 'Lake Form.']],
    edges: [['src', 's3', 'stream'], ['glue', 's3', 'crawl + ETL'], ['ath', 's3', 'SQL via catalog', 'read'], ['rs', 's3', 'Spectrum', 'read'], ['lf', 'ath', 'permissions', 'attach'], ['lf', 'rs', '', 'attach']],
    why: ['S3 is the durable, low-cost store for raw and curated data in open formats such as Parquet.',
      'Glue crawlers record schemas in the Glue Data Catalog; Glue jobs run serverless Spark ETL.',
      'Athena runs serverless SQL on S3 through the catalog and charges per data scanned.',
      'Lake Formation adds table, column and row-level permissions used by Athena, Redshift Spectrum and EMR.'],
    traps: ['Partition and compress data (Parquet) to cut Athena cost and time.',
      'Amazon Data Firehose (renamed from Kinesis Data Firehose in 2024) is the no-code way to land streams in S3.',
      'Redshift fits repeated, complex BI on a warehouse; Athena fits ad-hoc queries without servers.'] },
];

function trim(a, b) { // shorten a->b so it starts and ends at the 64x44 node boxes
  const dx = b[2] - a[2], dy = b[3] - a[3];
  const t = Math.min(dx ? 35 / Math.abs(dx) : 9, dy ? 25 / Math.abs(dy) : 9);
  return [a[2] + dx * t, a[3] + dy * t, b[2] - dx * t, b[3] - dy * t].map((n) => Math.round(n * 10) / 10);
}

function diagram(p) {
  const N = Object.fromEntries(p.nodes.map((n) => [n[0], n]));
  const groups = (p.groups || []).map(([x, y, w, h, l, k]) =>
    `<rect class="grp grp-${k}" x="${x}" y="${y}" width="${w}" height="${h}" rx="12"/><text class="grp-l" x="${x + 8}" y="${y + 14}">${esc(l)}</text>`).join('');
  const edges = p.edges.map(([a, b, l, k = ''], i) => {
    const [x1, y1, x2, y2] = trim(N[a], N[b]);
    const d = `M${x1} ${y1}L${x2} ${y2}`;
    const lab = l ? `<text class="wl" x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 - 4}">${esc(l)}</text>` : '';
    return `<path class="wire ${k}" d="${d}" marker-end="url(#ah-${p.id})"/>${p.still ? '' : `<path class="pkt ${k}" d="${d}" pathLength="100" style="--d:${(i * 0.35).toFixed(2)}s"/>`}${lab}`;
  }).join('');
  const nodes = p.nodes.map(([id, svc, x, y, l]) => {
    const cat = SERVICES[svc]?.cat;
    return `<g class="node" data-n="${id}" style="color:${cat ? CATEGORY_COLORS[cat] : 'var(--muted)'}" transform="translate(${x - 32} ${y - 22})">
      <rect width="64" height="44" rx="11"/><g transform="translate(21 4)">${icon(svc, 22)}</g><text x="32" y="38">${esc(l)}</text></g>`;
  }).join('');
  return `<svg class="arch" viewBox="0 0 360 ${p.h}" role="img" aria-labelledby="t-${p.id}">
    <title id="t-${p.id}">${esc(p.t)}: ${esc(p.nodes.map((n) => n[4]).join(', '))}</title>
    <defs><marker id="ah-${p.id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1L9 5L0 9z"/></marker></defs>
    ${groups}${edges}${nodes}</svg>`;
}

function patterns(body, arg) {
  const seen = new Set(ls.get('lab-patterns-seen', []));
  let idx = /^\d+$/.test(arg || '') ? Math.min(PATTERNS.length - 1, Math.max(0, +arg - 1)) : Math.max(0, PATTERNS.findIndex((p) => p.id === arg));
  body.innerHTML = `<p class="lab-intro">Packets flow along the arrows. Tap a box (or a chip below) to see what that service does here.</p>
    <div class="lab-pick card">
      <label for="pat-sel"><b>Pattern</b></label>
      <div class="row lab-pick-row"><button class="btn ghost icon" data-step="-1" aria-label="Previous pattern">${icon('back', 20)}</button>
      <select id="pat-sel" class="lab-select">${PATTERNS.map((p, i) => `<option value="${i}">${i + 1}. ${esc(p.t)}</option>`).join('')}</select>
      <button class="btn ghost icon" data-step="1" aria-label="Next pattern">${icon('next', 20)}</button></div>
      <div class="lab-seen muted"></div>
    </div><div class="lab-pattern"></div>`;
  const sel = $(body, '#pat-sel'), box = $(body, '.lab-pattern');
  const render = () => {
    const p = PATTERNS[idx];
    sel.value = idx;
    seen.add(p.id); ls.set('lab-patterns-seen', [...seen]);
    mark('patterns', 0.5 + 0.5 * (seen.size / PATTERNS.length));
    $(body, '.lab-seen').textContent = `${seen.size} of ${PATTERNS.length} patterns explored`;
    box.innerHTML = `<section class="card lab-diagram-card"><h2>${esc(p.t)}</h2><div class="lab-diagram">${diagram(p)}</div>
      <div class="lab-nodes" role="group" aria-label="Services in this design">${p.nodes.map(([id, svc, , , l]) =>
        `<button class="lab-node-btn" data-n="${id}" aria-pressed="false">${SERVICES[svc] ? svcIcon(svc, 18) : icon(svc, 18)}<span>${esc(l)}</span></button>`).join('')}</div>
      <div class="lab-info" aria-live="polite"><span class="muted">Tap a service to learn its role.</span></div></section>
      <section class="card"><h3>${icon('check', 18)} Why this is the answer</h3><ul class="lab-list">${p.why.map((w) => `<li>${esc(w)}</li>`).join('')}</ul></section>
      <section class="card lab-traps"><h3>${icon('flag', 18)} Common traps</h3><ul class="lab-list">${p.traps.map((w) => `<li>${esc(w)}</li>`).join('')}</ul></section>`;
    const pick = (id) => {
      const n = p.nodes.find((x) => x[0] === id); if (!n) return;
      const s = SERVICES[n[1]];
      $$(box, '.node').forEach((g) => g.classList.toggle('on', g.dataset.n === id));
      $$(box, '.lab-node-btn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.n === id)));
      $(box, '.lab-info').innerHTML = s
        ? `<div class="lab-info-head">${svcIcon(n[1], 26)}<div><b>${esc(s.label)}</b><small class="lab-cat">${esc(s.cat)}</small></div></div><p>${esc(s.desc)}</p>`
        : `<p><b>${esc(n[4])}</b>: ${n[1] === 'building' ? 'your own data centre or office network.' : n[1] === 'globe' ? 'the public internet.' : 'the people or systems calling this design.'}</p>`;
    };
    $$(box, '.node').forEach((g) => g.addEventListener('click', () => pick(g.dataset.n)));
    $$(box, '.lab-node-btn').forEach((b) => b.addEventListener('click', () => pick(b.dataset.n)));
  };
  sel.addEventListener('change', () => { idx = +sel.value; render(); });
  $$(body, '[data-step]').forEach((b) => b.addEventListener('click', () => { idx = (idx + +b.dataset.step + PATTERNS.length) % PATTERNS.length; render(); }));
  render();
}

// ---------- 2. Disaster recovery comparator ----------
const DR = [
  { t: 'Backup and restore', rpo: 'Hours (since the last backup)', rto: 'Hours, up to a day', rpoV: 0.95, rtoV: 1, cost: 1,
    d: 'Back up data and AMIs to another Region (AWS Backup cross-Region copy, S3 replication). Rebuild everything with IaC after a disaster.', st: ['off', 'off', 'backup'] },
  { t: 'Pilot light', rpo: 'Minutes (data replicated)', rto: 'Tens of minutes', rpoV: 0.35, rtoV: 0.55, cost: 2,
    d: 'Data is replicated and live (e.g. a cross-Region read replica); app servers are switched off and start from AMIs on failover.', st: ['off', 'off', 'on'] },
  { t: 'Warm standby', rpo: 'Seconds to minutes', rto: 'Minutes', rpoV: 0.2, rtoV: 0.3, cost: 3,
    d: 'A scaled-down but fully working copy runs all the time; on failover you scale it up and switch DNS.', st: ['small', 'small', 'on'] },
  { t: 'Multi-site active/active', rpo: 'Near zero', rto: 'Near zero', rpoV: 0.04, rtoV: 0.04, cost: 4,
    d: 'Full capacity runs in two or more Regions and serves traffic all the time (Route 53 or Global Accelerator, DynamoDB global tables or Aurora Global Database).', st: ['on', 'on', 'on'] },
];
function drMini(s, i) {
  const cell = (x, y, svc, state, l) => `<g class="dr-n ${state}" transform="translate(${x} ${y})" style="color:${CATEGORY_COLORS[SERVICES[svc].cat]}"><rect width="60" height="40" rx="10"/><g transform="translate(19 3)">${icon(svc, 22)}</g><text x="30" y="36">${l}</text></g>`;
  const label = { off: 'off', small: 'small', on: 'running', backup: 'backups' };
  return `<svg class="arch dr-mini" viewBox="0 0 360 200" role="img" aria-labelledby="drt"><title id="drt">${esc(s.t)}: primary Region running; recovery Region web ${label[s.st[0]]}, app ${label[s.st[1]]}, data ${label[s.st[2]]}</title>
    <rect class="grp grp-region" x="8" y="8" width="164" height="184" rx="12"/><text class="grp-l" x="16" y="24">Primary Region</text>
    <rect class="grp grp-region" x="188" y="8" width="164" height="184" rx="12"/><text class="grp-l" x="196" y="24">Recovery Region</text>
    ${cell(60, 34, 'elb', 'on', 'Web')}${cell(60, 86, 'ec2', 'on', 'App')}${cell(60, 138, i === 0 ? 's3' : 'rds', 'on', 'Data')}
    ${cell(240, 34, 'elb', s.st[0], 'Web')}${cell(240, 86, 'ec2', s.st[1], 'App')}${cell(240, 138, i === 0 ? 's3' : 'rds', s.st[2], 'Data')}
    <path class="wire ${i === 0 ? 'backup' : 'sync'}" d="M124 158H236"/><path class="pkt" d="M124 158H236" pathLength="100" style="--d:0s"/>
    <text class="wl" x="180" y="150">${i === 0 ? 'backup copies' : 'replication'}</text>
    ${i === 3 ? '<path class="wire read" d="M124 54H236"/><text class="wl" x="180" y="46">both serve users</text>' : ''}</svg>`;
}
function dr(body) {
  const seen = new Set();
  body.innerHTML = `<p class="lab-intro">Slide from cheapest to fastest recovery. RPO = how much data you can lose; RTO = how long you can be down. Shorter bars are better.</p>
    <section class="card"><label for="dr-r" class="lab-label">Strategy</label>
      <input id="dr-r" class="lab-range" type="range" min="0" max="3" step="1" value="0">
      <div class="lab-ticks" aria-hidden="true">${DR.map((s) => `<span>${esc(s.t.split(' ')[0])}</span>`).join('')}</div>
      <div class="dr-out" aria-live="polite"></div></section>`;
  const r = $(body, '#dr-r'), out = $(body, '.dr-out');
  const bar = (label, v, txt) => `<div class="lab-bar"><span class="lab-bar-l">${label}</span><span class="lab-bar-t"><span class="lab-bar-f" style="transform:scaleX(${v})"></span></span><span class="lab-bar-v">${esc(txt)}</span></div>`;
  const render = () => {
    const i = +r.value, s = DR[i];
    r.setAttribute('aria-valuetext', s.t);
    seen.add(i); if (seen.size === DR.length) mark('dr', 1);
    out.innerHTML = `<h2>${esc(s.t)}</h2><p>${esc(s.d)}</p>
      <div class="lab-bars">${bar('RPO', s.rpoV, s.rpo)}${bar('RTO', s.rtoV, s.rto)}</div>
      <div class="lab-meter" role="img" aria-label="Cost ${s.cost} of 4"><span class="lab-bar-l">Cost</span>${[1, 2, 3, 4].map((n) => `<span class="seg${n <= s.cost ? ' on' : ''}"></span>`).join('')}<span class="lab-bar-v">${'$'.repeat(s.cost)} of $$$$</span></div>
      ${drMini(s, i)}`;
  };
  r.addEventListener('input', render);
  render();
  body.insertAdjacentHTML('beforeend', `<section class="card"><h3>${icon('flag', 18)} Exam tips</h3><ul class="lab-list">
    <li>"Lowest cost" with hours of downtime allowed: backup and restore.</li>
    <li>"Core database always running, servers off": pilot light. "Small full copy running": warm standby.</li>
    <li>"RPO and RTO of seconds" or "zero downtime": multi-site active/active.</li>
    <li>AWS Elastic Disaster Recovery (DRS) gives pilot-light style recovery with continuous block-level replication.</li></ul></section>`);
}

// ---------- Decision-tree choosers (S3, databases, messaging, load balancers) ----------
// Tree: { start, nodes: { id: { q, opts: [[label, nextId]] } | { svc, title, facts: [], note } } }
const S3_TREE = { start: 'known', nodes: {
  known: { q: 'Do you know how often the data will be read?', opts: [['No, the access pattern is unknown or changes', 'it'], ['Yes, I know the pattern', 'freq']] },
  freq: { q: 'How often is it read?', opts: [['Often (more than about once a month)', 'hot'], ['Rarely, but it must open in milliseconds', 'ia'], ['Almost never: it is an archive, and a wait of minutes to hours is fine', 'arch']] },
  hot: { q: 'Do you need single-digit millisecond latency for very hot data in one AZ (e.g. ML training)?', opts: [['Yes', 'express'], ['No, normal use', 'std']] },
  ia: { q: 'Can you re-create the data if one AZ is lost?', opts: [['Yes (it is a copy)', 'ozia'], ['No, it must survive an AZ loss', 'iafreq']] },
  iafreq: { q: 'About how often will it be read?', opts: [['About once a month', 'sia'], ['About once a quarter or less', 'gir']] },
  arch: { q: 'How fast must a restore be?', opts: [['Minutes to a few hours', 'gfr'], ['Within 12 to 48 hours, lowest price', 'gda']] },
  std: { svc: 's3', title: 'S3 Standard', facts: ['Stored across at least 3 AZs; 99.99% availability design.', 'No minimum storage duration and no retrieval fee.', 'Default class for active data.'] },
  it: { svc: 's3', title: 'S3 Intelligent-Tiering', facts: ['Moves objects between frequent, infrequent (after 30 days) and archive instant (after 90 days) tiers automatically.', 'No retrieval fees; a small monthly monitoring fee per object.', 'Objects under 128 KB are not moved and are always charged at the frequent-tier rate.', 'Optional Archive and Deep Archive Access tiers for asynchronous restores.'] },
  express: { svc: 's3', title: 'S3 Express One Zone', facts: ['Launched Nov 2023: single-digit ms access, in one AZ you choose.', 'Uses directory buckets; higher storage price, lower request price.', 'Data is lost if that AZ is destroyed: keep a copy elsewhere.'] },
  ozia: { svc: 's3', title: 'S3 One Zone-IA', facts: ['One AZ only, about 20% cheaper than Standard-IA.', 'Minimum storage duration 30 days; minimum billable object size 128 KB.', 'Per-GB retrieval fee. Good for secondary backup copies and re-creatable data.'] },
  sia: { svc: 's3', title: 'S3 Standard-IA', facts: ['Multi-AZ, millisecond access, lower storage price than Standard.', 'Minimum storage duration 30 days; minimum billable object size 128 KB.', 'Per-GB retrieval fee. Lifecycle can move objects here after 30 days.'] },
  gir: { svc: 's3', title: 'S3 Glacier Instant Retrieval', facts: ['Millisecond retrieval for data read about once a quarter.', 'Minimum storage duration 90 days; minimum billable object size 128 KB.', 'Higher retrieval fee than Standard-IA, lower storage price.'] },
  gfr: { svc: 's3', title: 'S3 Glacier Flexible Retrieval', facts: ['Retrieval: expedited 1-5 minutes, standard 3-5 hours, bulk 5-12 hours (bulk is free).', 'Minimum storage duration 90 days.', 'Provisioned capacity guarantees expedited retrievals.'] },
  gda: { svc: 's3', title: 'S3 Glacier Deep Archive', facts: ['Lowest-cost class: retrieval within 12 hours (standard) or 48 hours (bulk).', 'Minimum storage duration 180 days.', 'Replaces tape archives kept for compliance (7-10 years).'] },
} };

const DB_TREE = { start: 'model', nodes: {
  model: { q: 'What does the data look like, and how is it used?', opts: [['Tables with joins and transactions (SQL)', 'rel'], ['Key-value or simple documents at huge scale', 'ddb'],
    ['A cache or session store, sub-millisecond', 'cache'], ['Relationships between things (graph)', 'nep'], ['JSON documents, MongoDB-compatible', 'doc'],
    ['Time-stamped metrics or IoT readings', 'ts'], ['Wide-column Cassandra (CQL) data', 'ks']] },
  rel: { q: 'Is it day-to-day transactions (OLTP) or big analytics (OLAP)?', opts: [['Transactions for an application (OLTP)', 'oltp'], ['Analytics and BI over large historic data (OLAP)', 'rs']] },
  oltp: { q: 'Which matters most?', opts: [['Highest performance, Serverless v2 or a Global Database (MySQL/PostgreSQL)', 'aur'], ['A specific engine such as Oracle, SQL Server or Db2, or a simple managed database', 'rds']] },
  rds: { svc: 'rds', title: 'Amazon RDS', facts: ['Engines: MySQL, PostgreSQL, MariaDB, Oracle, SQL Server and Db2 (added Nov 2023).', 'Multi-AZ for availability; read replicas for read scaling.', 'RDS Custom (Oracle, SQL Server) when you need OS or database access.'] },
  aur: { svc: 'aurora', title: 'Amazon Aurora', facts: ['MySQL- and PostgreSQL-compatible; storage keeps 6 copies across 3 AZs and grows automatically.', 'Up to 15 Aurora Replicas with fast failover.', 'Serverless v2 for spiky load; Global Database for cross-Region DR (RPO ~1 s).'] },
  ddb: { svc: 'dynamodb', title: 'Amazon DynamoDB', facts: ['Serverless key-value and document store; single-digit ms at any scale.', 'On-demand or provisioned capacity; global tables for multi-Region active-active.', 'DAX adds a microsecond in-memory cache; Streams and TTL built in.'] },
  cache: { svc: 'elasticache', title: 'Amazon ElastiCache', facts: ['Engines: Valkey (added Oct 2024), Redis OSS and Memcached.', 'Caches database reads, sessions and leaderboards with sub-ms latency.', 'Need a durable in-memory primary database? That is Amazon MemoryDB.'] },
  rs: { svc: 'redshift', title: 'Amazon Redshift', facts: ['Columnar, massively parallel data warehouse for SQL analytics.', 'Redshift Serverless for no cluster management; Spectrum queries data in S3.', 'Not for OLTP application traffic.'] },
  nep: { svc: 'neptune', title: 'Amazon Neptune', facts: ['Graph database: property graphs (Gremlin, openCypher) and RDF (SPARQL).', 'Fraud rings, social networks, recommendations, knowledge graphs.'] },
  doc: { svc: 'documentdb', title: 'Amazon DocumentDB', facts: ['MongoDB-compatible JSON document database.', 'Pick it when the question says "MongoDB" and "managed".'] },
  ts: { svc: 'timestream', title: 'Amazon Timestream', facts: ['Purpose-built for time-series data such as IoT and operational metrics.', 'Since 2025 new customers are steered to Timestream for InfluxDB; Timestream for LiveAnalytics no longer takes new customers.'] },
  ks: { svc: 'keyspaces', title: 'Amazon Keyspaces', facts: ['Serverless, Apache Cassandra-compatible (CQL) wide-column database.', 'Migrate Cassandra workloads without running clusters.'] },
} };

const MSG_TREE = { start: 'pat', nodes: {
  pat: { q: 'What do you need to do with the messages or events?', opts: [['Queue work for one group of workers (decouple)', 'order'], ['Push one message to many subscribers (fan-out)', 'sns'],
    ['Route events from AWS services or SaaS apps by their content', 'eb'], ['Stream real-time data that several apps read and can replay', 'kds'],
    ['Load streaming data into S3, Redshift or OpenSearch with no code', 'fh'], ['Move an existing app that uses JMS, AMQP or MQTT', 'mq']] },
  order: { q: 'Must messages be processed in strict order and exactly once?', opts: [['Yes', 'fifo'], ['No, maximum throughput is more important', 'std']] },
  std: { svc: 'sqs', title: 'Amazon SQS Standard queue', facts: ['Nearly unlimited throughput; at-least-once delivery; best-effort order.', 'Retention 1 minute to 14 days (default 4 days); visibility timeout default 30 s, max 12 hours.', 'Max message size raised to 1 MiB in 2025 (was 256 KiB); larger payloads via S3 pointers.'] },
  fifo: { svc: 'sqs', title: 'Amazon SQS FIFO queue', facts: ['Strict order within a message group and exactly-once processing (de-duplication).', '300 API calls per second, 3,000 messages per second with batching; high-throughput mode goes much higher.', 'Queue name must end in .fifo.'] },
  sns: { svc: 'sns', title: 'Amazon SNS', facts: ['Pub/sub: pushes each message to SQS, Lambda, HTTP(S), email, SMS and mobile push.', 'Filter policies send subscribers only what they need.', 'SNS FIFO topics + SQS FIFO queues for ordered fan-out.'] },
  eb: { svc: 'eventbridge', title: 'Amazon EventBridge', facts: ['Event buses with rules that match on event content and route to 20+ target types.', 'SaaS partner events, schema registry, archive and replay.', 'EventBridge Scheduler for cron jobs; Pipes connect a source to a target with filtering.'] },
  kds: { svc: 'kinesis', title: 'Kinesis Data Streams', facts: ['Real-time streaming: order kept per shard (partition key); many consumers read the same data.', 'Retention 24 hours by default, up to 365 days; replay from any point.', 'On-demand or provisioned shards (1 MB/s in, 2 MB/s out per shard).'] },
  fh: { svc: 'kinesis', title: 'Amazon Data Firehose', facts: ['Renamed from Kinesis Data Firehose in Feb 2024.', 'Fully managed near-real-time delivery (it buffers) to S3, Redshift, OpenSearch, Splunk and HTTP endpoints.', 'Can convert to Parquet and transform records with Lambda; no replay.'] },
  mq: { svc: 'mq', title: 'Amazon MQ', facts: ['Managed Apache ActiveMQ and RabbitMQ brokers.', 'Standard protocols: JMS, AMQP, MQTT, STOMP, OpenWire. Pick it to migrate without code changes.', 'For new cloud-native apps, SQS and SNS scale further with less work.'] },
} };

const ELB_TREE = { start: 'kind', nodes: {
  kind: { q: 'What traffic does it handle, and what must it do?', opts: [['HTTP/HTTPS with routing by path, host or header, Lambda targets or user sign-in', 'alb'],
    ['TCP/UDP/TLS at extreme scale, static IPs, keep client IP, or PrivateLink', 'nlb'], ['Send traffic through third-party firewalls or inspection appliances', 'gwlb'], ['An old app still built for the original load balancer', 'clb']] },
  alb: { svc: 'elb', title: 'Application Load Balancer (layer 7)', layer: 7, facts: ['Routes by path, host, header, query string and method; targets: instances, IPs, Lambda, containers.', 'Authenticates users with Cognito or OIDC; works with AWS WAF.', 'No static IP: put Global Accelerator (or an NLB) in front if you need one.'] },
  nlb: { svc: 'elb', title: 'Network Load Balancer (layer 4)', layer: 4, facts: ['TCP, UDP and TLS; millions of requests per second with very low latency.', 'One static IP per AZ (you can use Elastic IPs); preserves the client IP.', 'Fronts PrivateLink endpoint services. Supports security groups since Aug 2023.'] },
  gwlb: { svc: 'elb', title: 'Gateway Load Balancer (layer 3)', layer: 3, facts: ['Transparently passes all IP traffic through a fleet of virtual appliances (firewalls, IDS/IPS).', 'Uses GENEVE on port 6081; Gateway Load Balancer endpoints in other VPCs send traffic to it.'] },
  clb: { svc: 'elb', title: 'Classic Load Balancer (legacy)', layer: 0, facts: ['Previous generation (layers 4 and 7); AWS recommends migrating to ALB or NLB.', 'EC2-Classic was retired in Aug 2023. On the exam, CLB is almost never the right answer.'] },
} };

function tree(body, id, T, extra) {
  const trail = [];
  let cur = T.start;
  body.innerHTML = `<section class="card lab-tree"><ol class="lab-trail" aria-label="Your answers"></ol><div class="lab-step" aria-live="polite"></div></section>`;
  const step = $(body, '.lab-step'), trailEl = $(body, '.lab-trail');
  const render = () => {
    const n = T.nodes[cur];
    trailEl.innerHTML = trail.map((t) => `<li>${icon('check', 14)}<span>${esc(t.a)}</span></li>`).join('');
    if (n.q) {
      step.innerHTML = `<div class="lab-step-in"><h2 tabindex="-1">${esc(n.q)}</h2><div class="lab-opts">${n.opts.map(([l, nx], i) =>
        `<button class="lab-opt" data-next="${nx}" style="--i:${i}"><span class="lab-opt-k">${String.fromCharCode(65 + i)}</span><span>${esc(l)}</span></button>`).join('')}</div>
        ${trail.length ? `<button class="btn ghost small lab-undo">${icon('back', 16)} Back</button>` : ''}</div>`;
      $$(step, '.lab-opt').forEach((b) => b.addEventListener('click', () => { trail.push({ from: cur, a: b.textContent.slice(1).trim() }); cur = b.dataset.next; render(); if (T.nodes[cur].q) $(step, 'h2').focus({ preventScroll: true }); }));
    } else {
      mark(id, 1);
      step.innerHTML = `<div class="lab-step-in lab-result" tabindex="-1"><div class="lab-result-head">${svcIcon(n.svc, 40)}<div><small class="muted">Best fit</small><h2>${esc(n.title)}</h2></div></div>
        <ul class="lab-list">${n.facts.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
        <div class="row"><button class="btn ghost small lab-undo">${icon('back', 16)} Back</button><button class="btn small lab-restart">${icon('refresh', 16)} Start again</button></div></div>`;
      $(step, '.lab-restart').addEventListener('click', () => { trail.length = 0; cur = T.start; render(); });
      $(step, '.lab-result').focus({ preventScroll: true });
    }
    $(step, '.lab-undo')?.addEventListener('click', () => { cur = trail.pop().from; render(); $(step, 'h2')?.focus({ preventScroll: true }); });
    extra?.(n);
  };
  render();
}

// ---------- 5. Load balancers: tree + layer diagram ----------
function elb(body) {
  const host = document.createElement('div');
  body.append(host);
  body.insertAdjacentHTML('beforeend', `<section class="card"><h3>${icon('layers', 18)} Which layer?</h3><div class="lab-layers"></div>
    <div class="lab-table-wrap"><table class="lab-table"><caption class="sr-only">Load balancer comparison</caption><thead><tr><th scope="col"></th><th scope="col">ALB</th><th scope="col">NLB</th><th scope="col">GWLB</th></tr></thead><tbody>
    <tr><th scope="row">Layer</th><td>7</td><td>4</td><td>3</td></tr>
    <tr><th scope="row">Protocols</th><td>HTTP, HTTPS, gRPC, WebSocket</td><td>TCP, UDP, TLS</td><td>All IP (GENEVE)</td></tr>
    <tr><th scope="row">Static IP</th><td>No</td><td>Yes, per AZ</td><td>No</td></tr>
    <tr><th scope="row">Typical clue</th><td>"path-based routing"</td><td>"millions of requests, static IP"</td><td>"third-party firewall"</td></tr></tbody></table></div></section>`);
  const layers = $(body, '.lab-layers');
  const draw = (sel) => {
    const rows = [[7, 'Layer 7: Application', 'ALB'], [4, 'Layer 4: Transport', 'NLB'], [3, 'Layer 3: Network', 'GWLB']];
    layers.innerHTML = `<svg class="arch lab-osi" viewBox="0 0 360 186" role="img" aria-labelledby="osit"><title id="osit">ALB works at layer 7, NLB at layer 4, GWLB at layer 3; the Classic Load Balancer spans layers 4 and 7.</title>
      ${rows.map(([l, t, n], i) => `<g class="osi-row${sel === l ? ' on' : ''}" transform="translate(8 ${10 + i * 52})"><rect width="250" height="44" rx="12"/><text x="14" y="27">${t}</text>
        <g transform="translate(262 0)"><rect class="osi-tag" width="82" height="44" rx="12"/><text x="41" y="27" class="mid">${n}</text></g></g>`).join('')}
      <text class="osi-clb${sel === 0 ? ' on' : ''}" x="8" y="178">Classic Load Balancer (legacy): layers 4 and 7</text></svg>`;
  };
  draw(-1);
  tree(host, 'elb', ELB_TREE, (n) => draw(n.layer ?? -1));
}

// ---------- 7. Security group vs NACL simulator ----------
const portOk = (p) => p === 'all' || /^\d{1,5}(-\d{1,5})?$/.test(p) && p.split('-').every((x) => +x >= 0 && +x <= 65535);
const portHit = (rule, port) => rule === 'all' || (rule.includes('-') ? (([a, b]) => port >= a && port <= b)(rule.split('-').map(Number)) : +rule === port);
function sg(body) {
  const st = { nIn: [{ n: 100, p: '443', a: 'allow' }], nOut: [{ n: 100, p: '1024-65535', a: 'allow' }], sgIn: ['443'], sends: 0, outcomes: new Set() };
  body.innerHTML = `<p class="lab-intro">A client on the internet connects to an EC2 instance. The <b>NACL</b> (subnet) is stateless: return traffic needs its own outbound rule. The <b>security group</b> (instance) is stateful: replies are allowed automatically.</p>
    <section class="card"><h3>${icon('packet', 18)} Send a packet</h3>
      <div class="row"><label for="sg-port" class="lab-label">Destination port</label><select id="sg-port" class="lab-select sm"><option value="443">443 (HTTPS)</option><option value="80">80 (HTTP)</option><option value="22">22 (SSH)</option><option value="3306">3306 (MySQL)</option></select>
      <button class="btn small" id="sg-send">${icon('play', 16)} Send</button></div>
      <div class="sg-sim"></div><ol class="sg-log" aria-live="polite"></ol></section>
    <section class="card"><h3>Network ACL (subnet, stateless)</h3><p class="muted small">Rules are checked in number order, lowest first; the first match wins. The final * rule denies everything else.</p>
      <div class="sg-rules" data-k="nIn"></div><div class="sg-rules" data-k="nOut"></div></section>
    <section class="card"><h3>Security group (instance, stateful)</h3><p class="muted small">Allow rules only; all rules are checked together. Outbound: all traffic allowed (default).</p><div class="sg-rules" data-k="sgIn"></div></section>
    <section class="card"><h3>${icon('flag', 18)} Exam tips</h3><ul class="lab-list"><li>Blocking one IP address: use a NACL deny rule (security groups cannot deny).</li><li>Custom NACLs deny everything until you add rules; the default NACL allows all.</li><li>Return traffic to clients uses ephemeral ports (1024-65535): open them outbound on the NACL.</li><li>Security groups can reference other security groups as the source.</li></ul></section>`;
  const sim = $(body, '.sg-sim'), log = $(body, '.sg-log');
  const drawRules = () => {
    $$(body, '.sg-rules').forEach((box) => {
      const k = box.dataset.k, nacl = k !== 'sgIn';
      const list = st[k];
      const rows = nacl ? [...list].sort((a, b) => a.n - b.n).map((r) => `<tr><td>${r.n}</td><td>${esc(r.p)}</td><td><span class="lab-pill ${r.a}">${r.a === 'allow' ? icon('check', 14) : icon('x', 14)}${r.a}</span></td><td><button class="btn ghost icon sm" data-del="${list.indexOf(r)}" aria-label="Delete rule ${r.n}">${icon('x', 16)}</button></td></tr>`).join('')
        + '<tr class="muted"><td>*</td><td>all</td><td><span class="lab-pill deny">' + icon('x', 14) + 'deny</span></td><td></td></tr>'
        : list.map((p, i) => `<tr><td>TCP</td><td>${esc(p)}</td><td><span class="lab-pill allow">${icon('check', 14)}allow</span></td><td><button class="btn ghost icon sm" data-del="${i}" aria-label="Delete rule for port ${esc(p)}">${icon('x', 16)}</button></td></tr>`).join('');
      box.innerHTML = `<h4>${nacl ? (k === 'nIn' ? 'Inbound' : 'Outbound') : 'Inbound'}</h4>
        <div class="lab-table-wrap"><table class="lab-table"><thead><tr><th scope="col">${nacl ? 'Rule #' : 'Type'}</th><th scope="col">Port</th><th scope="col">Action</th><th scope="col"><span class="sr-only">Delete</span></th></tr></thead><tbody>${rows}</tbody></table></div>
        <form class="sg-add row" novalidate>${nacl ? `<label class="lab-field">Rule #<input name="n" type="number" min="1" max="32766" value="${(list.length + 2) * 50}" required></label>` : ''}
          <label class="lab-field">Port<input name="p" value="${nacl && k === 'nOut' ? '1024-65535' : '22'}" placeholder="443, 1024-65535 or all" required></label>
          ${nacl ? '<label class="lab-field">Action<select name="a"><option>allow</option><option>deny</option></select></label>' : ''}
          <button class="btn soft small" type="submit">Add rule</button><span class="lab-err" role="alert"></span></form>`;
      $$(box, '[data-del]').forEach((b) => b.addEventListener('click', () => { list.splice(+b.dataset.del, 1); drawRules(); }));
      $(box, 'form').addEventListener('submit', (e) => {
        e.preventDefault();
        const f = new FormData(e.target), p = String(f.get('p')).trim().toLowerCase();
        const errEl = $(box, '.lab-err');
        if (!portOk(p)) { errEl.textContent = 'Port must be a number 0-65535, a range like 1024-65535, or "all".'; return; }
        if (nacl) {
          const n = +f.get('n');
          if (!Number.isInteger(n) || n < 1 || n > 32766) { errEl.textContent = 'Rule number must be 1 to 32766.'; return; }
          if (list.some((r) => r.n === n)) { errEl.textContent = `Rule ${n} already exists.`; return; }
          list.push({ n, p, a: f.get('a') });
        } else list.push(p);
        drawRules();
      });
    });
  };
  const stations = [['Client', 'globe', 36], ['NACL', 'waf', 136], ['Security group', 'shield', 236], ['EC2', 'ec2', 326]];
  const drawSim = () => {
    sim.innerHTML = `<svg class="arch sg-svg" viewBox="0 0 360 150" role="img" aria-labelledby="sgt"><title id="sgt">Path: client, NACL, security group, EC2. Request travels right on the top lane; the reply travels left on the bottom lane.</title>
      <path class="lane" d="M36 52H326"/><path class="lane" d="M326 108H36"/><text class="wl" x="180" y="40">request</text><text class="wl" x="180" y="132">reply</text>
      ${stations.map(([l, ic, x]) => `<g class="st" transform="translate(${x - 22} 58)"><rect width="44" height="44" rx="12"/><g transform="translate(10 10)">${icon(ic, 24)}</g></g><text class="st-l" x="${x}" y="18">${l === 'Security group' ? 'SG' : l}</text>`).join('')}
      <g class="pk" style="transform:translate(36px,52px)"><circle r="9"/><path class="pk-x" d="M-4-4l8 8M4-4l-8 8"/></g></svg>`;
  };
  const evalNacl = (list, port) => { const r = [...list].sort((a, b) => a.n - b.n).find((x) => portHit(x.p, port)); return r ? [r.a === 'allow', `rule ${r.n} (${r.a})`] : [false, 'rule * (deny)']; };
  const send = async () => {
    const btn = $(body, '#sg-send'); btn.disabled = true;
    drawSim(); log.innerHTML = '';
    const pk = $(sim, '.pk');
    const port = +$(body, '#sg-port').value, eph = 49152 + Math.floor(Math.random() * 16000);
    const say = (ok, t) => log.insertAdjacentHTML('beforeend', `<li class="${ok ? 'ok' : 'bad'}">${icon(ok ? 'check' : 'x', 16)}<span>${esc(t)}</span></li>`);
    const move = async (x, y) => { pk.style.transform = `translate(${x}px,${y}px)`; await wait(650); };
    const fail = (t) => { pk.classList.add('blocked'); say(false, t); st.outcomes.add('blocked'); };
    let ok, why;
    await move(136, 52);
    [ok, why] = evalNacl(st.nIn, port);
    if (!ok) fail(`NACL inbound: port ${port} matched ${why}. Dropped.`);
    else {
      say(true, `NACL inbound: port ${port} matched ${why}.`);
      await move(236, 52);
      if (!st.sgIn.some((p) => portHit(p, port))) fail(`Security group: no allow rule for port ${port}. Dropped (security groups have no deny rules; no match means denied).`);
      else {
        say(true, `Security group inbound: port ${port} allowed.`);
        await move(326, 52); say(true, `EC2 received the request and replies from port ${port} to the client's ephemeral port ${eph}.`);
        await move(326, 108); await move(236, 108);
        say(true, 'Security group outbound: reply allowed automatically because security groups are stateful (they remember the connection).');
        await move(136, 108);
        [ok, why] = evalNacl(st.nOut, eph);
        if (!ok) fail(`NACL outbound: port ${eph} matched ${why}. The reply is dropped: NACLs are stateless, so you need an outbound rule for ephemeral ports 1024-65535.`);
        else { say(true, `NACL outbound: port ${eph} matched ${why}.`); await move(36, 108); pk.classList.add('done'); say(true, 'The client got its reply.'); st.outcomes.add('ok'); }
      }
    }
    st.sends++;
    if (st.outcomes.size === 2) mark('sg', 1);
    btn.disabled = false;
  };
  $(body, '#sg-send').addEventListener('click', send);
  drawRules(); drawSim();
}

// ---------- 8. IAM policy evaluation ----------
const IAM_STEPS = [
  ['deny', 'Explicit Deny in any policy?', 'An explicit Deny anywhere always wins.'],
  ['scp', 'Organizations: SCPs allow it, and no RCP denies it?', 'SCPs and RCPs (resource control policies, added Nov 2024) set the maximum; they never grant access on their own.'],
  ['res', 'Resource-based policy allows it?', 'In the same account, an allow in the resource policy (e.g. bucket policy) is enough.'],
  ['id', 'Identity-based policy allows it?', 'The user or role needs an allow in its own policies.'],
  ['pb', 'Permissions boundary allows it?', 'A boundary caps what identity policies can grant.'],
  ['sp', 'Session policy allows it?', 'Passed when assuming a role or federating; caps that session.'],
];
function iamEval(s) {
  if (s.deny) return ['deny', 0, 'Denied: an explicit Deny overrides every Allow.'];
  if (s.scp === 'no') return ['deny', 1, 'Denied: no SCP allows the action (implicit deny), or an RCP denies it.'];
  if (s.res === 'yes') return ['allow', 2, 'Allowed: the resource-based policy grants it (same account).'];
  if (s.id !== 'yes') return ['deny', 3, 'Denied: nothing allows it, so the default implicit deny applies.'];
  if (s.pb === 'no') return ['deny', 4, 'Denied: the permissions boundary does not include the action.'];
  if (s.sp === 'no') return ['deny', 5, 'Denied: the session policy does not include the action.'];
  return ['allow', 5, 'Allowed: every policy type that applies allows the action.'];
}
function iam(body) {
  const seen = new Set();
  const sel = (k, l, opts) => `<label class="lab-field">${l}<select name="${k}">${opts.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>`;
  body.innerHTML = `<p class="lab-intro">Set up a request, then watch AWS evaluate it step by step (same-account request, following the AWS policy evaluation logic).</p>
    <section class="card"><form class="iam-form lab-form">
      <label class="lab-check"><input type="checkbox" name="deny"> An explicit Deny matches</label>
      ${sel('scp', 'SCP / RCP', [['na', 'No organization (not applied)'], ['yes', 'Allows'], ['no', 'Does not allow']])}
      ${sel('res', 'Resource-based policy', [['none', 'None or no allow'], ['yes', 'Allows this principal']])}
      ${sel('id', 'Identity-based policy', [['yes', 'Allows'], ['none', 'No allow']])}
      ${sel('pb', 'Permissions boundary', [['na', 'None attached'], ['yes', 'Allows'], ['no', 'Does not allow']])}
      ${sel('sp', 'Session policy', [['na', 'None'], ['yes', 'Allows'], ['no', 'Does not allow']])}
      <button class="btn block" type="submit">${icon('play', 18)} Evaluate request</button></form></section>
    <section class="card"><ol class="iam-flow">${IAM_STEPS.map(([k, q, n], i) => `<li class="iam-step" data-i="${i}"><span class="iam-num">${i + 1}</span><div><b>${q}</b><small>${n}</small></div><span class="iam-state" aria-hidden="true"></span></li>`).join('')}</ol>
      <div class="iam-result" aria-live="polite"></div></section>
    <section class="card"><h3>${icon('flag', 18)} Exam tips</h3><ul class="lab-list"><li>Cross-account: the identity policy in the caller's account and the resource policy in the other account must both allow.</li><li>SCPs do not affect the management account, and they limit the root user of member accounts too.</li><li>Use permissions boundaries to let developers create roles without escalating their own rights.</li></ul></section>`;
  const steps = $$(body, '.iam-step'), res = $(body, '.iam-result');
  $(body, 'form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target)); f.deny = !!f.deny;
    const [out, at, why] = iamEval(f);
    const btn = $(body, 'form button'); btn.disabled = true;
    steps.forEach((s) => s.className = 'iam-step'); res.innerHTML = '';
    for (let i = 0; i <= at; i++) {
      const skip = (i === 1 && f.scp === 'na') || (i === 4 && f.pb === 'na') || (i === 5 && f.sp === 'na');
      steps[i].classList.add('iam-active'); await wait(420);
      steps[i].classList.remove('iam-active');
      steps[i].classList.add(`iam-${i === at ? out : skip ? 'skip' : 'pass'}`);
      steps[i].querySelector('.iam-state').innerHTML = icon(i === at ? (out === 'allow' ? 'check' : 'x') : 'next', 18);
    }
    res.innerHTML = `<div class="iam-banner ${out}">${icon(out === 'allow' ? 'unlock' : 'lock', 26)}<div><b>${out === 'allow' ? 'ALLOW' : 'DENY'}</b><span>${esc(why)}</span></div></div>`;
    seen.add(out); if (seen.size === 2) mark('iam', 1);
    btn.disabled = false;
  });
}

// ---------- 9. EC2 purchasing optimizer ----------
const EC2_RATE = { sp1: 0.7, sp3: 0.48, spot: 0.3 }; // shortcut: illustrative discounts, not live prices
function ec2(body) {
  let moves = 0;
  const sl = (id, l, min, max, v, unit) => `<div class="lab-slider"><label for="${id}"><span>${l}</span><output id="${id}-o">${v}${unit}</output></label><input class="lab-range" id="${id}" type="range" min="${min}" max="${max}" value="${v}" data-unit="${unit}"></div>`;
  body.innerHTML = `<p class="lab-intro">Describe your fleet. Steady load suits a commitment, interruptible peaks suit Spot, and the rest stays On-Demand.</p>
    <section class="card lab-form">${sl('e-base', 'Always-on instances', 0, 40, 10, '')}${sl('e-peak', 'Extra instances at peak', 0, 40, 12, '')}
      ${sl('e-hrs', 'Peak hours per day', 1, 24, 6, ' h')}${sl('e-int', 'Peak work that can be interrupted', 0, 100, 50, '%')}
      <label class="lab-field">Commitment term<select id="e-term"><option value="sp1">1-year Savings Plan</option><option value="sp3">3-year Savings Plan</option></select></label></section>
    <section class="card"><h3>${icon('chart', 18)} Instance-hours by purchase option</h3><div class="ec2-mix"></div>
      <h3>${icon('chart', 18)} Monthly cost</h3><div class="ec2-cost"></div>
      <p class="muted small">Illustrative rates relative to On-Demand: 1-year Savings Plan 30% off, 3-year 52% off, Spot 70% off. Real discounts: Savings Plans and RIs up to 72%, Spot up to 90%.</p></section>
    <section class="card"><h3>${icon('flag', 18)} Exam tips</h3><ul class="lab-list">
      <li>Compute Savings Plans apply across instance family, size, Region, OS, Fargate and Lambda; EC2 Instance Savings Plans and Standard RIs lock the family and Region for a bigger discount.</li>
      <li>Spot can be stopped with a 2-minute notice: only for fault-tolerant, stateless or flexible work (batch, CI, big data).</li>
      <li>Need capacity guaranteed in an AZ without a long commitment: On-Demand Capacity Reservations.</li>
      <li>Licensing tied to physical cores or sockets: Dedicated Hosts.</li></ul></section>`;
  const v = (id) => +$(body, `#${id}`).value;
  const render = () => {
    const base = v('e-base'), peak = v('e-peak'), hrs = v('e-hrs'), int = v('e-int') / 100, term = $(body, '#e-term').value;
    const days = 30.4, spH = base * 24 * days, peakH = peak * hrs * days, spotH = peakH * int, odH = peakH - spotH, total = spH + peakH || 1;
    const allOD = spH + peakH, opt = spH * EC2_RATE[term] + spotH * EC2_RATE.spot + odH;
    const seg = [['sp', 'Savings Plan', spH], ['spot', 'Spot', spotH], ['od', 'On-Demand', odH]];
    $(body, '.ec2-mix').innerHTML = `<div class="stack" role="img" aria-label="${seg.map(([, l, x]) => `${l} ${Math.round(x / total * 100)}%`).join(', ')}">${seg.map(([k, , x]) => x > 0 ? `<span class="stack-s ${k}" style="flex-grow:${x}"></span>` : '').join('')}</div>
      <ul class="lab-legend">${seg.map(([k, l, x]) => `<li><span class="sw ${k}"></span>${l}<b>${Math.round(x / total * 100)}%</b><span class="muted">${Math.round(x).toLocaleString()} h</span></li>`).join('')}</ul>`;
    const max = Math.max(allOD, 1);
    const money = (x) => `${Math.round(x).toLocaleString()} units`;
    $(body, '.ec2-cost').innerHTML = `<div class="lab-bars"><div class="lab-bar"><span class="lab-bar-l">All On-Demand</span><span class="lab-bar-t"><span class="lab-bar-f muted-f" style="transform:scaleX(${allOD / max})"></span></span><span class="lab-bar-v">${money(allOD)}</span></div>
      <div class="lab-bar"><span class="lab-bar-l">Optimized mix</span><span class="lab-bar-t"><span class="lab-bar-f" style="transform:scaleX(${opt / max})"></span></span><span class="lab-bar-v">${money(opt)}</span></div></div>
      <p class="ec2-save"><b>${allOD ? Math.round((1 - opt / allOD) * 100) : 0}% cheaper</b> than running everything On-Demand (1 unit = 1 On-Demand instance-hour).</p>`;
  };
  $$(body, 'input, select').forEach((el) => el.addEventListener('input', () => {
    if (el.type === 'range') $(body, `#${el.id}-o`).textContent = el.value + el.dataset.unit;
    render(); if (++moves >= 3) mark('ec2', 1);
  }));
  render();
}

// ---------- 10. VPC CIDR planner ----------
const ip2n = (s) => { const p = s.split('.').map(Number); return p.length === 4 && p.every((x) => Number.isInteger(x) && x >= 0 && x <= 255) && /^\d+(\.\d+){3}$/.test(s) ? ((p[0] << 24) | (p[1] << 16) | (p[2] << 8) | p[3]) >>> 0 : null; };
const n2ip = (n) => [24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.');
export function planCidr(cidr, newPrefix, count) {
  const m = /^\s*([\d.]+)\/(\d{1,2})\s*$/.exec(cidr || '');
  if (!m) return { error: 'Use the form 10.0.0.0/16.' };
  const base = ip2n(m[1]), pre = +m[2];
  if (base == null) return { error: 'That is not a valid IPv4 address.' };
  if (pre < 16 || pre > 28) return { error: 'A VPC CIDR block must be between /16 and /28.' };
  const size = 2 ** (32 - pre), net = base - (base % size);
  if (net !== base) return { error: `Host bits are set. Did you mean ${n2ip(net)}/${pre}?` };
  if (newPrefix < pre || newPrefix > 28) return { error: `Subnet size must be between /${pre} and /28.` };
  const blocks = 2 ** (newPrefix - pre), sub = 2 ** (32 - newPrefix);
  if (count > blocks) return { error: `Only ${blocks} subnets of /${newPrefix} fit in a /${pre}; you asked for ${count}. Pick a smaller subnet (bigger number).` };
  return { pre, blocks, subnets: Array.from({ length: count }, (_, i) => { const b = net + i * sub; return { cidr: `${n2ip(b)}/${newPrefix}`, base: b, last: b + sub - 1, usable: sub - 5 }; }) };
}
function cidr(body) {
  body.innerHTML = `<p class="lab-intro">Plan subnets for a VPC. AWS keeps 5 addresses in every subnet, so a /24 has 251 usable addresses, not 254.</p>
    <section class="card"><form class="lab-form cidr-form" novalidate>
      <label class="lab-field">VPC CIDR<input id="c-cidr" value="10.0.0.0/16" inputmode="decimal" autocomplete="off" spellcheck="false" aria-describedby="c-err"></label>
      <div class="row"><label class="lab-field">AZs<select id="c-az"><option>2</option><option selected>3</option></select></label>
      <label class="lab-field">Tiers per AZ<select id="c-tier"><option value="1">1 (public)</option><option value="2" selected>2 (public, private)</option><option value="3">3 (+ data)</option></select></label>
      <label class="lab-field">Subnet size<select id="c-new">${Array.from({ length: 13 }, (_, i) => 16 + i).map((p) => `<option value="${p}"${p === 20 ? ' selected' : ''}>/${p}</option>`).join('')}</select></label></div>
      <p id="c-err" class="lab-err" role="alert"></p></form></section>
    <section class="card"><h3>${icon('vpc', 18)} Address space</h3><div class="cidr-grid"></div><ul class="lab-legend cidr-legend"></ul></section>
    <section class="card"><h3>Subnets</h3><div class="lab-table-wrap cidr-table"></div></section>
    <section class="card"><h3>${icon('info', 18)} The 5 reserved addresses (first subnet)</h3><ul class="lab-list cidr-res"></ul></section>`;
  const tiers = ['public', 'private', 'data'];
  let edits = 0;
  const render = () => {
    const az = +$(body, '#c-az').value, t = +$(body, '#c-tier').value, np = +$(body, '#c-new').value;
    const r = planCidr($(body, '#c-cidr').value, np, az * t);
    $(body, '#c-err').textContent = r.error || '';
    $(body, '#c-cidr').setAttribute('aria-invalid', String(!!r.error));
    if (r.error) return;
    const show = Math.min(r.blocks, 64);
    $(body, '.cidr-grid').innerHTML = `<div class="cg" role="img" aria-label="${r.subnets.length} of ${r.blocks} blocks used">${Array.from({ length: show }, (_, i) => {
      const s = r.subnets[i]; const a = s ? i % az : -1;
      return `<span class="cg-c${s ? ` az${a}` : ''}" style="--i:${i}">${s ? 'ABC'[a] : ''}</span>`;
    }).join('')}</div>${r.blocks > show ? `<p class="muted small">Showing the first 64 of ${r.blocks.toLocaleString()} blocks of /${np}.</p>` : ''}`;
    $(body, '.cidr-legend').innerHTML = Array.from({ length: az }, (_, a) => `<li><span class="sw az${a}"></span>AZ ${'ABC'[a]}</li>`).join('') + '<li><span class="sw free"></span>Free</li>';
    $(body, '.cidr-table').innerHTML = `<table class="lab-table"><thead><tr><th scope="col">Subnet</th><th scope="col">AZ</th><th scope="col">CIDR</th><th scope="col">Usable</th></tr></thead><tbody>${r.subnets.map((s, i) =>
      `<tr><td>${tiers[Math.floor(i / az)]}</td><td><span class="sw az${i % az}"></span>${'ABC'[i % az]}</td><td><code>${s.cidr}</code><small class="muted">${n2ip(s.base + 4)} - ${n2ip(s.last - 1)}</small></td><td>${s.usable.toLocaleString()}</td></tr>`).join('')}</tbody></table>`;
    const f = r.subnets[0];
    $(body, '.cidr-res').innerHTML = [[0, 'Network address'], [1, 'VPC router'], [2, 'Reserved for Amazon DNS (the resolver itself is at the VPC base + 2)'], [3, 'Reserved for future use'], [f.last - f.base, 'Broadcast (not supported in a VPC, so reserved)']]
      .map(([o, l]) => `<li><code>${n2ip(f.base + o)}</code> ${l}</li>`).join('');
  };
  $$(body, 'input, select').forEach((el) => el.addEventListener('input', () => { render(); if (++edits >= 2 && !$(body, '#c-err').textContent) mark('cidr', 1); }));
  $(body, 'form').addEventListener('submit', (e) => e.preventDefault());
  render();
}

// ---------- 11. Service icon quiz ----------
function iconQuiz(body) {
  const keys = Object.keys(SERVICES);
  const best = () => ls.get('lab-icons-best', 0);
  let q = 0, score = 0, cur, locked;
  body.innerHTML = `<p class="lab-intro">Name the service from its icon and description. 10 questions; your best score is kept on this device.</p><section class="card iq" aria-live="polite"></section>`;
  const box = $(body, '.iq');
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const next = () => {
    if (q === 10) {
      const b = Math.max(best(), score); ls.set('lab-icons-best', b); mark('icons', 1);
      box.innerHTML = `<div class="iq-end">${icon('trophy', 44)}<h2>${score} / 10</h2><p class="muted">Best on this device: ${b} / 10</p><button class="btn">${icon('refresh', 18)} Play again</button></div>`;
      $(box, 'button').addEventListener('click', () => { q = 0; score = 0; next(); });
      return;
    }
    cur = keys[Math.floor(Math.random() * keys.length)];
    const s = SERVICES[cur];
    // Distractors from the same category first, so the colour alone does not give it away.
    const same = shuffle(keys.filter((k) => k !== cur && SERVICES[k].cat === s.cat)), other = shuffle(keys.filter((k) => k !== cur && SERVICES[k].cat !== s.cat));
    const opts = shuffle([cur, ...[...same, ...other].slice(0, 3)]);
    locked = false;
    box.innerHTML = `<div class="row between"><span class="tag">Question ${q + 1} of 10</span><span class="tag accent">Score ${score}</span></div>
      <div class="iq-card"><span class="iq-ico" style="color:${CATEGORY_COLORS[s.cat]}">${icon(cur, 64)}</span><small class="lab-cat">${esc(s.cat)}</small><p>${esc(s.desc)}</p></div>
      <div class="lab-opts">${opts.map((k, i) => `<button class="lab-opt" data-k="${k}" style="--i:${i}"><span class="lab-opt-k">${i + 1}</span><span>${esc(SERVICES[k].label)}</span></button>`).join('')}</div>
      <div class="iq-fb"></div>`;
    $$(box, '.lab-opt').forEach((b) => b.addEventListener('click', () => {
      if (locked) return; locked = true;
      const ok = b.dataset.k === cur; if (ok) score++;
      $$(box, '.lab-opt').forEach((x) => { x.disabled = true; if (x.dataset.k === cur) x.classList.add('right'); });
      if (!ok) b.classList.add('wrong');
      q++;
      $(box, '.iq-fb').innerHTML = `<p class="iq-msg ${ok ? 'ok' : 'bad'}">${icon(ok ? 'check' : 'x', 18)} ${ok ? 'Correct!' : `It was ${esc(s.label)}.`}</p><button class="btn block">${q === 10 ? 'See score' : 'Next'} ${icon('next', 18)}</button>`;
      const nb = $(box, '.iq-fb button'); nb.addEventListener('click', next); nb.focus({ preventScroll: true });
    }));
  };
  next();
}

// ---------- 12. Exam keyword decoder ----------
const KEYWORDS = [
  ['least operational overhead', 'Lambda, Fargate, DynamoDB, S3, EventBridge, Aurora Serverless', 'Pick managed or serverless services: no servers to patch, scale or back up yourself.'],
  ['most cost-effective', 'S3 lifecycle to S3 Glacier, Spot EC2, Savings Plans, S3 Intelligent-Tiering, Auto Scaling', 'Look for right-sizing, lifecycle rules, Spot for interruptible work and commitments for steady load.'],
  ['near real-time', 'Amazon Data Firehose (Kinesis), Lambda, EventBridge', 'Firehose buffers for seconds before delivery, so it is "near" real time; Data Streams is real time.'],
  ['real-time, ordered, replay', 'Kinesis Data Streams', 'Shards keep order per partition key and let many consumers re-read data for up to 365 days.'],
  ['decouple components', 'SQS, SNS, EventBridge', 'A queue or bus between producers and consumers lets each scale and fail on its own.'],
  ['highly available', 'Multi-AZ RDS, ELB with Auto Scaling across AZs, Route 53 health checks', 'Spread across at least two AZs and remove failed parts automatically.'],
  ['survive a Region failure', 'Aurora Global Database, DynamoDB global tables, S3 Cross-Region Replication, Route 53 failover', 'Data must already be in the second Region, and DNS or Global Accelerator must move traffic.'],
  ['static IP addresses / allow-list IPs', 'Network Load Balancer, Global Accelerator', 'ALB has no fixed IPs; NLB has one per AZ and Global Accelerator gives two anycast IPs.'],
  ['global users, low latency', 'CloudFront, Global Accelerator, Route 53 latency routing', 'CloudFront caches HTTP content at the edge; Global Accelerator speeds up any TCP/UDP traffic over the AWS backbone.'],
  ['private connection, no internet', 'VPC endpoints (PrivateLink), Direct Connect, Transit Gateway', 'Keep traffic on private IPs and the AWS network.'],
  ['consistent network performance to on-premises', 'Direct Connect', 'A dedicated link, unlike a VPN over the internet.'],
  ['encryption keys, audit key use', 'KMS, CloudTrail', 'Customer managed KMS keys give key policies, rotation and a CloudTrail record of every use.'],
  ['rotate database credentials automatically', 'Secrets Manager', 'Built-in rotation for RDS, Aurora, Redshift and DocumentDB credentials. Parameter Store has no built-in rotation.'],
  ['SQL injection, XSS, rate limiting', 'WAF', 'Layer 7 rules on CloudFront, ALB, API Gateway or AppSync.'],
  ['DDoS protection', 'AWS Shield, CloudFront, WAF, Route 53', 'Shield Standard is automatic; Shield Advanced adds the response team and cost protection.'],
  ['who made this API call', 'CloudTrail', 'CloudTrail logs API activity; CloudWatch is for metrics and logs; AWS Config is for resource configuration history.'],
  ['configuration compliance over time', 'AWS Config', 'Config rules evaluate resources and keep a timeline of changes.'],
  ['shared file system for Linux instances', 'EFS', 'NFS, many instances across AZs at once. EBS volumes attach to one instance (except io1/io2 Multi-Attach in one AZ).'],
  ['Windows file share (SMB) or HPC (Lustre)', 'FSx', 'FSx for Windows File Server for SMB with Active Directory; FSx for Lustre for high-performance computing on S3 data.'],
  ['petabytes, limited bandwidth', 'Snowball', 'Ship the data on devices when the network would take weeks.'],
  ['scheduled online file transfer', 'DataSync', 'Copies NFS, SMB, HDFS or object storage to S3, EFS or FSx over the network, with verification.'],
  ['keep on-premises apps, cloud storage behind them', 'Storage Gateway', 'File, volume and tape gateways present AWS storage through local protocols with a local cache.'],
  ['microsecond reads for DynamoDB', 'DynamoDB Accelerator (DAX)', 'An in-memory cache in front of DynamoDB without app logic changes.'],
  ['ad-hoc SQL on files in S3', 'Athena, Glue', 'Serverless queries over the Glue Data Catalog; pay per data scanned.'],
  ['orchestrate steps with retries or approval', 'Step Functions', 'State machines with error handling, parallel branches and wait-for-callback.'],
  ['cache sessions, reduce database load', 'ElastiCache', 'Keep hot reads and session state in memory.'],
  ['restrict what accounts can do', 'AWS Organizations SCPs', 'Service control policies set maximum permissions for every account in an OU.'],
  ['user sign-up and sign-in for apps', 'Cognito', 'User pools for login (including social and SAML); identity pools for temporary AWS credentials.'],
];
function keywords(body) {
  const opened = new Set();
  body.innerHTML = `<p class="lab-intro">Exam questions hide the answer in a phrase. Open a phrase to see the services it usually points to.</p>
    <section class="card"><label class="lab-field">${icon('search', 18)} Filter<input id="kw-q" type="search" placeholder="e.g. cost, real-time, DDoS" autocomplete="off"></label><p class="muted small kw-count" aria-live="polite"></p></section>
    <div class="kw-list">${KEYWORDS.map(([k, s, w], i) => `<details class="card kw" style="--i:${i}" data-t="${esc((k + ' ' + s + ' ' + w).toLowerCase())}">
      <summary><span class="kw-k">"${esc(k)}"</span></summary>
      <div class="lab-chips">${chips(s)}</div><p>${esc(w)}</p></details>`).join('')}</div>`;
  const q = $(body, '#kw-q'), all = $$(body, '.kw');
  const filter = () => {
    const t = q.value.trim().toLowerCase(); let n = 0;
    all.forEach((d) => { const hit = !t || d.dataset.t.includes(t); d.hidden = !hit; n += hit; });
    $(body, '.kw-count').textContent = `${n} of ${all.length} phrases`;
  };
  q.addEventListener('input', filter);
  all.forEach((d, i) => d.addEventListener('toggle', () => { if (d.open) opened.add(i); if (opened.size >= 5) mark('keywords', 1); }));
  filter();
}

// =====================================================================================================
// Newer pages (Route 53 ... translator). Shared helpers first.
// =====================================================================================================
const NS = 'http://www.w3.org/2000/svg';
const seg = (label, items, cur, id = '') => `<div class="lab-seg" role="group" aria-label="${esc(label)}"${id ? ` id="${id}"` : ''}>${items.map(([v, l]) =>
  `<button type="button" class="lab-seg-b" data-v="${esc(v)}" aria-pressed="${v === cur}">${esc(l)}</button>`).join('')}</div>`;
function bindSeg(el, fn) {
  $$(el, '.lab-seg-b').forEach((b) => b.addEventListener('click', () => {
    $$(el, '.lab-seg-b').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    fn(b.dataset.v);
  }));
}
const range = (id, l, min, max, v, step = 1) => `<div class="lab-slider"><label for="${id}"><span>${l}</span><output id="${id}-o" for="${id}"></output></label>
  <input class="lab-range" id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${v}"></div>`;
function onRange(root, id, fmt, fn) {
  const el = $(root, `#${id}`), o = $(root, `#${id}-o`);
  const go = () => { o.textContent = fmt(+el.value); };
  go();
  el.addEventListener('input', () => { go(); fn(+el.value); });
  return el;
}
const logAdd = (ul, ok, html, max = 6) => {
  ul.insertAdjacentHTML('afterbegin', `<li class="${ok ? 'ok' : 'bad'}">${icon(ok ? 'check' : 'x', 16)}<span>${html}</span></li>`);
  while (ul.children.length > max) ul.lastElementChild.remove();
};
// Fly a dot along points [[x,y], ...] in an SVG; resolves when done (immediately under reduced motion).
function fly(svg, pts, { cls = '', ms = 420 } = {}) {
  return new Promise((res) => {
    if (reduced() || !svg.isConnected || pts.length < 2) return res();
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('r', '5'); c.setAttribute('class', `fly ${cls}`);
    svg.append(c);
    const a = c.animate(pts.map(([x, y]) => ({ transform: `translate(${x}px, ${y}px)` })), { duration: ms * (pts.length - 1), easing: 'ease-in-out', fill: 'forwards' });
    const done = () => { c.remove(); res(); };
    a.onfinish = done; a.oncancel = done;
  });
}
const hot = (svg, id, cls = 'hot', ms = 700) => {
  const g = svg.querySelector(`.node[data-n="${id}"]`); if (!g) return;
  g.classList.add(cls); setTimeout(() => g.classList.remove(cls), reduced() ? 0 : ms);
};
// Static scene (nodes and wires, no endless packet loop) built with the pattern diagram code.
const scene = (id, t, h, nodes, edges, groups = []) => diagram({ id, t, h, nodes, edges, groups, still: true });
const nodeXY = (nodes, id) => { const n = nodes.find((x) => x[0] === id); return [n[2], n[3]]; };
// Decision tree page with extra sections underneath.
function treePage(body, id, T, extraHtml = '') {
  const host = document.createElement('div');
  body.append(host);
  if (extraHtml) body.insertAdjacentHTML('beforeend', extraHtml);
  tree(host, id, T);
}
const tableHtml = (cap, head, rows) => `<div class="lab-table-wrap"><table class="lab-table"><caption class="sr-only">${esc(cap)}</caption><thead><tr>${head.map((x) => `<th scope="col">${esc(x)}</th>`).join('')}</tr></thead>
  <tbody>${rows.map((r) => `<tr>${r.map((c, i) => i ? `<td>${esc(c)}</td>` : `<th scope="row">${esc(c)}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const factsCard = (ico, title, list, cls = '') => `<section class="card ${cls}"><h3>${icon(ico, 18)} ${esc(title)}</h3><ul class="lab-list">${list.map((w) => `<li>${esc(w)}</li>`).join('')}</ul></section>`;
const km = (a, b) => { // great-circle distance between two [x, y] map points (x = lon + 180, y = 90 - lat)
  const r = (d) => d * Math.PI / 180, la1 = r(90 - a[1]), la2 = r(90 - b[1]), dl = r(b[0] - a[0]);
  return 6371 * Math.acos(Math.min(1, Math.sin(la1) * Math.sin(la2) + Math.cos(la1) * Math.cos(la2) * Math.cos(dl)));
};

// ---------- 13. Route 53 routing policies ----------
const R53_EP = { va: { n: 'us-east-1', l: 'N. Virginia', p: [103, 51] }, ie: { n: 'eu-west-1', l: 'Ireland', p: [172, 37] }, tk: { n: 'ap-northeast-1', l: 'Tokyo', p: [320, 54] } };
const R53_USERS = {
  sea: { l: 'Seattle', p: [58, 42], c: 'NA', cidr: '198.51.100.0/24', ipTo: 'tk' }, sao: { l: 'Sao Paulo', p: [133, 113], c: 'SA', cidr: '203.0.113.0/24', ipTo: 'va' },
  cai: { l: 'Cairo', p: [211, 60], c: 'AF', cidr: '192.0.2.0/24', ipTo: 'ie' }, mum: { l: 'Mumbai', p: [253, 71], c: 'AS', cidr: 'no matching range' },
  syd: { l: 'Sydney', p: [331, 124], c: 'OC', cidr: 'no matching range' },
};
const R53_GEO = { NA: 'va', EU: 'ie', AS: 'tk' };
const R53_POL = [['simple', 'Simple'], ['weighted', 'Weighted'], ['latency', 'Latency'], ['failover', 'Failover'], ['geo', 'Geolocation'], ['geoprox', 'Geoproximity'], ['multi', 'Multivalue answer'], ['ip', 'IP-based']];
const R53_INFO = {
  simple: ['One record, one or more values. With several values Route 53 returns them all in random order and the client picks one. Simple records cannot have health checks.', 'Clue: "a single resource", "no special routing".'],
  weighted: ['Splits traffic by relative weight (0 to 255) across records with the same name. Add health checks to drop unhealthy records.', 'Clue: "send 10% of traffic to the new version", "A/B test", "gradual migration".'],
  latency: ['Answers with the Region that gives the user the lowest network latency. AWS measures latency between users and Regions; distance is only a rough stand-in here.', 'Clue: "lowest latency for users around the world", "multiple Regions".'],
  failover: ['Active-passive: the primary record is returned while its health check passes, otherwise the secondary. If both are unhealthy, Route 53 returns the primary.', 'Clue: "active-passive", "standby site", "disaster recovery".'],
  geo: ['Routes by where the DNS query comes from: continent, country or US state. Without a Default record, locations you did not cover get no answer.', 'Clue: "users in Germany see the German site", "restrict content by country", "licensing".'],
  geoprox: ['Routes to the closest resource by distance. A bias from -99 to 99 expands or shrinks the area each resource serves: biased distance = distance x (1 - bias/100).', 'Clue: "shift traffic from one Region to another gradually", "resources in several places with a bias".'],
  multi: ['Returns up to 8 healthy records at random, so the client has several IPs to try. It is not a replacement for a load balancer.', 'Clue: "return multiple healthy IP addresses", "simple client-side balancing with health checks".'],
  ip: ['Routes by the client IP range (CIDR blocks you group into a collection), for example one ISP or your own networks to a chosen endpoint.', 'Clue: "route by the client\'s IP address range", "a specific ISP or corporate network".'],
};
const LAND = ['M22 30L50 18 85 16 108 26 116 42 104 60 94 72 80 70 66 58 42 52 28 42Z', 'M104 84L132 88 148 108 138 134 124 150 116 128Z',
  'M160 28L190 20 206 34 196 52 172 52Z', 'M170 62L208 58 224 84 214 118 196 120 180 96Z', 'M206 24L300 18 338 40 322 70 292 90 258 86 240 60 210 48Z', 'M300 106L340 104 346 130 316 142 298 126Z'];

function r53(body) {
  const st = { pol: 'simple', user: 'sea', health: { va: true, ie: true, tk: true }, w: { va: 70, ie: 20, tk: 10 }, bias: { va: 0, ie: 0, tk: 0 }, geoDefault: true, tried: new Set(), n: 0 };
  const dots = Object.entries(R53_USERS).map(([k, u]) => `<g class="r53-user" data-u="${k}" tabindex="0" role="button" aria-label="Send from ${u.l}"><circle cx="${u.p[0]}" cy="${u.p[1]}" r="5.5"/><text x="${u.p[0]}" y="${u.p[1] + 15}">${u.l}</text></g>`).join('');
  const eps = Object.entries(R53_EP).map(([k, e]) => `<g class="r53-ep" data-e="${k}"><rect x="${e.p[0] - 14}" y="${e.p[1] - 22}" width="28" height="18" rx="5"/>
    <g transform="translate(${e.p[0] - 8} ${e.p[1] - 21})">${icon('server', 16)}</g><text x="${e.p[0]}" y="${e.p[1] - 26}">${e.n}</text><path class="r53-x" d="M${e.p[0] - 6} ${e.p[1] - 20}l12 14M${e.p[0] + 6} ${e.p[1] - 20}l-12 14"/></g>`).join('');
  body.innerHTML = `<p class="lab-intro">Pick a routing policy, choose where the user is, then send a request. Watch which endpoint Route 53 answers with. Turn an endpoint off to see how health checks change the answer.</p>
    <section class="card"><label class="lab-label" for="r53-pol">Routing policy</label>
      <select id="r53-pol" class="lab-select">${R53_POL.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>
      <p class="r53-info"></p><p class="r53-clue muted small"></p><div class="r53-opts"></div></section>
    <section class="card"><h3>${icon('globe', 18)} Where is the user?</h3>
      ${seg('User location', Object.entries(R53_USERS).map(([k, u]) => [k, u.l]), st.user, 'r53-users')}
      <svg class="arch r53-map" viewBox="0 0 360 180" role="img" aria-labelledby="r53-t"><title id="r53-t">Simplified world map with three AWS Regions (N. Virginia, Ireland, Tokyo) and five user locations.</title>
        ${LAND.map((d) => `<path class="land" d="${d}"/>`).join('')}
        <g class="r53-dns" transform="translate(166 150)"><rect width="28" height="22" rx="6"/><g transform="translate(5 3)">${icon('route53', 18)}</g></g><text class="r53-dns-l" x="180" y="146">Route 53</text>
        ${eps}${dots}</svg>
      <fieldset class="r53-health"><legend class="lab-label">Endpoint health checks</legend>${Object.entries(R53_EP).map(([k, e]) =>
        `<label class="lab-check"><input type="checkbox" data-h="${k}" checked><span>${e.n} (${e.l}) is healthy</span></label>`).join('')}</fieldset>
      <div class="row"><button class="btn" id="r53-send">${icon('play', 18)} Send request</button><button class="btn ghost" id="r53-x20">Send 20</button></div>
      <p class="r53-ans lab-info" aria-live="polite"><span class="muted">No request sent yet.</span></p><ul class="sg-log r53-log" aria-label="Request log"></ul></section>
    ${factsCard('flag', 'Exam tips', ['Health checks need non-alias records, or an alias with Evaluate Target Health set to Yes. If every record in a group is unhealthy, Route 53 treats all of them as healthy and answers anyway.',
      'Latency routing follows measured latency, geolocation follows the user\'s location, geoproximity follows distance and your bias.',
      'Alias records to AWS resources are free of query charges and work at the zone apex; CNAME cannot be used at the apex.',
      'Records can be combined in a tree (for example latency records that each point to a weighted or failover set).'], 'lab-traps')}`;
  const svg = $(body, '.r53-map'), ans = $(body, '.r53-ans'), log = $(body, '.r53-log');
  const alive = (k) => st.health[k];
  const pool = () => { const h = Object.keys(R53_EP).filter(alive); return h.length ? h : Object.keys(R53_EP); }; // all unhealthy: all treated healthy
  const nearest = (u, keys, bias = {}) => keys.map((k) => [k, km(R53_USERS[u].p, R53_EP[k].p) * (1 - (bias[k] || 0) / 100)]).sort((a, b) => a[1] - b[1])[0][0];
  const pick = (keys, w) => { const t = keys.reduce((s, k) => s + w[k], 0); if (!t) return keys[Math.floor(Math.random() * keys.length)]; let r = Math.random() * t; for (const k of keys) { r -= w[k]; if (r < 0) return k; } return keys[0]; };
  function resolve() {
    const u = R53_USERS[st.user], P = pool();
    switch (st.pol) {
      case 'simple': return { to: 'va', why: `The only record points to ${R53_EP.va.n}. It has no health check, so it is returned even when the endpoint is down.` };
      case 'weighted': { const nz = P.filter((k) => st.w[k] > 0), use = nz.length ? nz : P; return { to: pick(use, st.w), why: `Weighted pick among ${P.map((k) => `${R53_EP[k].n} (${st.w[k]})`).join(', ')}${P.length < 3 ? '; unhealthy records are skipped' : ''}.` }; }
      case 'latency': { const t = nearest(st.user, P); return { to: t, why: `${R53_EP[t].n} has the lowest latency for ${u.l} (about ${Math.round(km(u.p, R53_EP[t].p)).toLocaleString()} km away, used here as a stand-in).` }; }
      case 'failover': { const t = alive('va') ? 'va' : alive('ie') ? 'ie' : 'va'; return { to: t, why: t === 'va' ? (alive('va') ? 'Primary (us-east-1) passes its health check.' : 'Both records are unhealthy, so Route 53 returns the primary.') : 'Primary failed its health check, so the secondary (eu-west-1) is returned.' }; }
      case 'geo': { const m = R53_GEO[u.c], dflt = st.geoDefault ? 'va' : null;
        if (m && alive(m)) return { to: m, why: `${u.l} is in a location with its own record (${u.c}), so ${R53_EP[m].n} is returned.` };
        if (m && dflt) return { to: dflt, why: `The ${u.c} record's endpoint is unhealthy, so the Default record (${R53_EP.va.n}) is used (simplified).` };
        if (m) return { to: m, why: 'Matching endpoint is unhealthy and there is no Default record.' };
        return dflt ? { to: dflt, why: `No geolocation record for ${u.l}'s location, so the Default record (${R53_EP.va.n}) answers.` } : { none: true, why: `No record for ${u.l}'s location and no Default record: Route 53 returns "no answer".` }; }
      case 'geoprox': { const t = nearest(st.user, P, st.bias); return { to: t, why: `Biased distance = distance x (1 - bias/100). ${R53_EP[t].n} is the smallest for ${u.l}.` }; }
      case 'multi': return { to: pick(P, { va: 1, ie: 1, tk: 1 }), many: P, why: `Route 53 returns all healthy records (${P.map((k) => R53_EP[k].n).join(', ')}), up to 8. The client picks one.` };
      default: { const m = u.ipTo; if (m && alive(m)) return { to: m, why: `${u.l}'s ISP range ${u.cidr} is mapped to ${R53_EP[m].n}, whatever the distance.` };
        if (m) return { to: 'va', why: `Mapped endpoint is unhealthy, so the Default location (${R53_EP.va.n}) is used (simplified).` };
        return { to: 'va', why: `${u.l} matches no CIDR block in the collection, so the Default location (${R53_EP.va.n}) answers.` }; }
    }
  }
  const draw = () => {
    $$(svg, '.r53-user').forEach((g) => g.classList.toggle('on', g.dataset.u === st.user));
    $$(svg, '.r53-ep').forEach((g) => g.classList.toggle('down', !alive(g.dataset.e)));
    $$(body, '#r53-users .lab-seg-b').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === st.user)));
  };
  const opts = () => {
    const o = $(body, '.r53-opts');
    $(body, '.r53-info').textContent = R53_INFO[st.pol][0]; $(body, '.r53-clue').textContent = R53_INFO[st.pol][1];
    if (st.pol === 'weighted') {
      o.innerHTML = Object.entries(R53_EP).map(([k, e]) => range(`w-${k}`, `Weight ${e.n}`, 0, 255, st.w[k])).join('');
      Object.keys(R53_EP).forEach((k) => onRange(o, `w-${k}`, String, (v) => { st.w[k] = v; }));
    } else if (st.pol === 'geoprox') {
      o.innerHTML = Object.entries(R53_EP).map(([k, e]) => range(`b-${k}`, `Bias ${e.n}`, -99, 99, st.bias[k])).join('');
      Object.keys(R53_EP).forEach((k) => onRange(o, `b-${k}`, (v) => (v > 0 ? '+' : '') + v, (v) => { st.bias[k] = v; }));
    } else if (st.pol === 'geo') {
      o.innerHTML = `<p class="small">Records: North America to us-east-1, Europe to eu-west-1, Asia to ap-northeast-1.</p><label class="lab-check"><input type="checkbox" id="r53-def" ${st.geoDefault ? 'checked' : ''}><span>Create a Default record (to us-east-1)</span></label>`;
      $(o, '#r53-def').addEventListener('change', (e) => { st.geoDefault = e.target.checked; });
    } else if (st.pol === 'failover') o.innerHTML = '<p class="small">Primary: us-east-1. Secondary: eu-west-1 (ap-northeast-1 is not in this record set).</p>';
    else if (st.pol === 'ip') o.innerHTML = `<p class="small">CIDR collection: ${Object.values(R53_USERS).filter((u) => u.ipTo).map((u) => `<code>${u.cidr}</code> to ${R53_EP[u.ipTo].n}`).join('; ')}. Everything else uses the Default location (us-east-1).</p>`;
    else if (st.pol === 'latency') o.innerHTML = '<p class="small">One record per Region: us-east-1, eu-west-1, ap-northeast-1.</p>';
    else if (st.pol === 'multi') o.innerHTML = '<p class="small">One record per IP, each with its own health check.</p>';
    else o.innerHTML = '<p class="small">One record with the us-east-1 address.</p>';
  };
  let busy = false;
  async function send(n = 1) {
    if (busy) return; busy = true;
    const u = R53_USERS[st.user], counts = {}; let last, none = 0;
    for (let i = 0; i < n; i++) { const r = resolve(); last = r; if (r.none) none++; else counts[r.to] = (counts[r.to] || 0) + 1; }
    const dns = [183, 161];
    await fly(svg, [u.p, dns], { cls: 'dns', ms: 350 });
    if (last.none) {
      ans.innerHTML = `<b>No answer</b> ${esc(last.why)}`; logAdd(log, false, `${u.l} to ${esc(st.pol)}: no answer`);
    } else {
      const t = last.to, up = alive(t);
      await fly(svg, [dns, u.p], { cls: 'dns', ms: 300 });
      await fly(svg, [u.p, [R53_EP[t].p[0], R53_EP[t].p[1] - 12]], { cls: up ? 'ok' : 'bad', ms: 600 });
      const sum = n > 1 ? Object.entries(counts).map(([k, c]) => `${R53_EP[k].n}: ${c}`).join(', ') : '';
      ans.innerHTML = `<b>${n > 1 ? `${n} requests: ${esc(sum)}` : `Answer: ${esc(R53_EP[t].n)} (${esc(R53_EP[t].l)})`}</b> ${up ? '' : '<span class="lab-pill deny">endpoint is down: the request fails</span>'}<br>${esc(last.why)}`;
      logAdd(log, up, `${u.l} to ${esc(st.pol)}: ${esc(n > 1 ? sum : R53_EP[t].n)}${up ? '' : ' (down)'}`);
    }
    st.tried.add(st.pol); st.n += n;
    if (st.tried.size >= 4) mark('r53', 1);
    busy = false;
  }
  $(body, '#r53-pol').addEventListener('change', (e) => { st.pol = e.target.value; opts(); });
  bindSeg($(body, '#r53-users'), (v) => { st.user = v; draw(); });
  $$(svg, '.r53-user').forEach((g) => { const go = () => { st.user = g.dataset.u; draw(); }; g.addEventListener('click', go); g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }); });
  $$(body, '[data-h]').forEach((c) => c.addEventListener('change', () => { st.health[c.dataset.h] = c.checked; draw(); }));
  $(body, '#r53-send').addEventListener('click', () => send(1));
  $(body, '#r53-x20').addEventListener('click', () => send(20));
  opts(); draw();
}

// ---------- 14. CloudFront caching lab ----------
const CF_NODES = [['uA', 'users', 40, 38, 'Viewer A'], ['uB', 'users', 40, 190, 'Viewer B'], ['eA', 'cloudfront', 135, 38, 'Edge A'], ['eB', 'cloudfront', 135, 190, 'Edge B'],
  ['sh', 'cloudfront', 235, 114, 'Shield'], ['or', 's3', 322, 114, 'Origin']];
const CF_EDGES = [['uA', 'eA'], ['uB', 'eB'], ['eA', 'sh', '', 'attach'], ['eB', 'sh', '', 'attach'], ['sh', 'or', '', 'attach']];
function cf(body) {
  const st = { now: 0, ttl: 3600, hdr: 'none', qs: 'none', shield: false, who: 'eA', edge: { eA: new Map(), eB: new Map() }, sh: new Map(), originHits: 0, hits: 0, reqs: 0, tried: new Set() };
  const PATHS = ['/static/logo.png', '/static/logo.png?v=2', '/index.html', '/api/orders'];
  const fmt = (s) => s >= 3600 ? `${+(s / 3600).toFixed(1)} h` : s >= 60 ? `${Math.round(s / 60)} min` : `${s} s`;
  body.innerHTML = `<p class="lab-intro">Send requests through two edge locations and watch the cache. Change the TTL, the cache key or Origin Shield, then move the clock forward.</p>
    <section class="card"><h3>${icon('cloudfront', 18)} Cache behaviors (first matching pattern wins)</h3>
      ${tableHtml('Cache behaviors', ['Pattern', 'Origin', 'Cache policy'], [['/api/*', 'ALB', 'CachingDisabled (TTL 0)'], ['/static/*', 'S3 via OAC', 'Your settings below'], ['Default (*)', 'S3 via OAC', 'Your settings below']])}
      <p class="small muted">If the origin sends Cache-Control max-age, CloudFront uses it (within the minimum and maximum TTL); otherwise it uses the default TTL.</p></section>
    <section class="card"><h3>${icon('settings', 18)} Settings</h3>
      <span class="lab-label">Default TTL</span>${seg('Default TTL', [['0', '0'], ['60', '1 min'], ['3600', '1 hour'], ['86400', '1 day']], '3600', 'cf-ttl')}
      <span class="lab-label">Origin sends</span>${seg('Origin Cache-Control header', [['none', 'No header'], ['max60', 'max-age=60'], ['nostore', 'no-store']], 'none', 'cf-hdr')}
      <span class="lab-label">Query strings in the cache key</span>${seg('Query strings in cache key', [['none', 'None'], ['all', 'All']], 'none', 'cf-qs')}
      <label class="lab-check"><input type="checkbox" id="cf-sh"><span>Origin Shield on (one extra cache layer before the origin)</span></label></section>
    <section class="card"><h3>${icon('play', 18)} Send a request</h3>
      <span class="lab-label">From</span>${seg('Viewer', [['eA', 'Viewer A (edge A)'], ['eB', 'Viewer B (edge B)']], 'eA', 'cf-who')}
      <label class="lab-label" for="cf-path">URL</label><select id="cf-path" class="lab-select">${PATHS.map((v) => `<option value="${v}">${v}</option>`).join('')}</select>
      <div class="lab-diagram">${scene('cf', 'CloudFront edge, optional Origin Shield and origin', 230, CF_NODES, CF_EDGES)}</div>
      <div class="row"><button class="btn" id="cf-go">${icon('play', 18)} Request</button><button class="btn ghost small" data-t="60">+1 min</button><button class="btn ghost small" data-t="3600">+1 hour</button>
        <button class="btn ghost small" data-t="86400">+1 day</button><button class="btn ghost small" id="cf-inv">Invalidate /static/*</button></div>
      <div class="lab-stats"><div class="lab-stat"><b id="cf-clock">0 s</b><small>Simulated time</small></div><div class="lab-stat ok"><b id="cf-hit">0%</b><small>Edge hit ratio</small></div><div class="lab-stat bad"><b id="cf-org">0</b><small>Origin requests</small></div></div>
      <p class="lab-info" id="cf-ans" aria-live="polite"><span class="muted">No request yet.</span></p><ul class="sg-log" id="cf-log" aria-label="Request log"></ul></section>
    <section class="card"><h3>${icon('lock', 18)} Signed URLs or signed cookies?</h3>
      ${seg('Scenario', [['one', 'One private file'], ['many', 'Many files, same rule'], ['nocookie', 'Client has no cookies']], 'one', 'cf-sign')}<p class="lab-info" id="cf-sign-a"></p></section>
    ${factsCard('flag', 'Exam tips', ['Both use a trusted key group (not the account root key pair) to restrict who may fetch content through CloudFront.', 'Signed URL or cookie decides who may see content through CloudFront. OAC decides that only CloudFront may read the S3 bucket.',
      'Origin Shield adds a central cache layer that collapses requests from many edges into one origin request, which cuts origin load.', 'Invalidations clear cached objects before the TTL ends; versioned file names avoid the need.', 'Cache only on the headers, cookies and query strings the origin really needs: every extra value lowers the hit ratio.'], 'lab-traps')}`;
  const svg = $(body, '.arch'), ans = $(body, '#cf-ans'), log = $(body, '#cf-log'), pos = (id) => nodeXY(CF_NODES, id);
  const SIGN = { one: 'Signed URL: it restricts access to one file and works for clients that cannot use cookies (for example a download link).', many: 'Signed cookies: one cookie grants access to many files, such as every segment of an HLS video or a whole /premium/* path, without changing the URLs.', nocookie: 'Signed URL: clients that do not support cookies need the signature in the URL.' };
  const sign = (v) => { $(body, '#cf-sign-a').textContent = SIGN[v]; };
  const clock = () => { $(body, '#cf-clock').textContent = fmt(st.now); $(body, '#cf-hit').textContent = st.reqs ? `${Math.round(st.hits / st.reqs * 100)}%` : '0%'; $(body, '#cf-org').textContent = st.originHits; };
  const ttlFor = (path) => (path.startsWith('/api/') || st.hdr === 'nostore') ? 0 : st.hdr === 'max60' ? 60 : st.ttl;
  let busy = false;
  async function go() {
    if (busy) return; busy = true;
    const url = $(body, '#cf-path').value, [path, q] = url.split('?'), key = path + (st.qs === 'all' && q ? `?${q}` : ''), e = st.who, ttl = ttlFor(path), cache = st.edge[e], u = e === 'eA' ? 'uA' : 'uB';
    const fresh = (m) => m.get(key) > st.now;
    let where, why;
    await fly(svg, [pos(u), pos(e)], { ms: 300 });
    if (ttl > 0 && fresh(cache)) { where = 'edge'; hot(svg, e); await fly(svg, [pos(e), pos(u)], { cls: 'ok', ms: 300 }); why = `The object is cached at ${e === 'eA' ? 'edge A' : 'edge B'} for ${fmt(Math.round(cache.get(key) - st.now))} more.`; }
    else if (st.shield && ttl > 0 && fresh(st.sh)) { where = 'shield'; await fly(svg, [pos(e), pos('sh')], { ms: 350 }); hot(svg, 'sh'); cache.set(key, st.now + ttl); await fly(svg, [pos('sh'), pos(e), pos(u)], { cls: 'ok', ms: 300 }); why = 'Missed at the edge, found at Origin Shield: the origin was not contacted.'; }
    else {
      where = 'origin'; st.originHits++;
      await fly(svg, st.shield ? [pos(e), pos('sh'), pos('or')] : [pos(e), pos('or')], { ms: 380 }); hot(svg, 'or');
      if (ttl > 0) { cache.set(key, st.now + ttl); if (st.shield) st.sh.set(key, st.now + ttl); }
      await fly(svg, st.shield ? [pos('or'), pos('sh'), pos(e), pos(u)] : [pos('or'), pos(e), pos(u)], { cls: 'bad', ms: 300 });
      why = ttl > 0 ? `Fetched from the origin and cached for ${fmt(ttl)}.` : (path.startsWith('/api/') ? 'The /api/* behavior uses CachingDisabled, so every request goes to the origin.' : 'TTL is 0 or the origin sent no-store, so nothing is cached.');
    }
    st.reqs++; if (where === 'edge') st.hits++;
    ans.innerHTML = `<b>${where === 'edge' ? 'Cache hit' : where === 'shield' ? 'Shield hit' : 'Cache miss'}.</b> ${esc(why)} <span class="muted">Cache key: <code>${esc(key)}</code></span>`;
    logAdd(log, where !== 'origin', `${e === 'eA' ? 'A' : 'B'} ${esc(url)}: ${where === 'edge' ? 'edge hit' : where === 'shield' ? 'shield hit' : 'origin'}`);
    st.tried.add(key + e + st.shield); if (st.reqs >= 6 && st.tried.size >= 4) mark('cf', 1);
    clock(); busy = false;
  }
  bindSeg($(body, '#cf-ttl'), (v) => { st.ttl = +v; });
  bindSeg($(body, '#cf-hdr'), (v) => { st.hdr = v; });
  bindSeg($(body, '#cf-qs'), (v) => { st.qs = v; });
  bindSeg($(body, '#cf-who'), (v) => { st.who = v; });
  bindSeg($(body, '#cf-sign'), sign); sign('one');
  $(svg, '.node[data-n="sh"]').classList.add('dim');
  $(body, '#cf-sh').addEventListener('change', (e) => { st.shield = e.target.checked; $(svg, '.node[data-n="sh"]').classList.toggle('dim', !st.shield); });
  $(body, '#cf-go').addEventListener('click', go);
  $$(body, '[data-t]').forEach((b) => b.addEventListener('click', () => { st.now += +b.dataset.t; clock(); }));
  $(body, '#cf-inv').addEventListener('click', () => { for (const m of [st.edge.eA, st.edge.eB, st.sh]) for (const k of [...m.keys()]) if (k.startsWith('/static/')) m.delete(k); logAdd(log, true, 'Invalidated /static/*: cached copies removed'); });
  clock();
}

// ---------- 15. Auto Scaling policy simulator ----------
const ASG_STEPS = 288, ASG_MIN = 2, ASG_MAX = 20;
const asgLoad = (shape, i) => { // demand in "instances running at 100% CPU"; one step = 5 minutes
  const h = i / 12;
  if (shape === 'steady') return 5 + 0.3 * Math.sin(i / 9);
  if (shape === 'spike') return 3 + (h >= 12 && h < 13 ? 9 * Math.min(1, (h - 12) * 12) : h >= 13 && h < 14 ? 9 * Math.max(0, 1 - (h - 13) * 1.5) : 0);
  return 2.5 + 8 * Math.exp(-(((h - 13) / 3.2) ** 2)) + 1.2 * Math.exp(-(((h - 20) / 1.5) ** 2));
};
const asgForecast = (shape, i) => (shape === 'spike' ? 3 : asgLoad(shape, i)); // predictive scaling learns repeating patterns, not one-off spikes
export function simulateAsg(policy, shape, warm, cool) {
  const launches = [{ t: -999, n: 3 }];
  let N = 3, blockUntil = -1, lowRun = 0; const dem = [], cap = [], tot = [];
  const inSvc = (i) => launches.reduce((s, l) => s + (l.t + warm <= i ? l.n : 0), 0);
  const add = (i, n) => { n = Math.min(n, ASG_MAX - N); if (n > 0) { launches.push({ t: i, n }); N += n; } };
  const remove = (n) => { n = Math.min(n, N - ASG_MIN); if (n <= 0) return; N -= n; let k = n; for (let j = launches.length - 1; j >= 0 && k > 0; j--) { const t = Math.min(k, launches[j].n); launches[j].n -= t; k -= t; } };
  for (let i = 0; i < ASG_STEPS; i++) {
    const d = asgLoad(shape, i), svc = Math.max(inSvc(i), 1), cpu = d / svc * 100, h = i / 12, warming = N > inSvc(i);
    if (policy === 'target' || policy === 'predictive') {
      let want = Math.ceil(d / 0.5);
      if (policy === 'predictive') want = Math.max(want, Math.ceil(asgForecast(shape, i + 3) / 0.5));
      want = Math.min(Math.max(want, ASG_MIN), ASG_MAX);
      if (want > N) { add(i, want - N); lowRun = 0; } else if (want < N) { if (++lowRun >= 3) remove(N - want); } else lowRun = 0;
    } else if (policy === 'step') {
      if (!warming) { if (cpu > 90) add(i, 5); else if (cpu > 75) add(i, 3); else if (cpu > 60) add(i, 1); else if (cpu < 30) { if (++lowRun >= 3) { remove(1); lowRun = 0; } } else lowRun = 0; }
    } else if (policy === 'simple') {
      if (i >= blockUntil) { if (cpu > 60) { add(i, 2); blockUntil = i + cool; } else if (cpu < 30 && N > ASG_MIN && ++lowRun >= 3) { remove(1); blockUntil = i + cool; lowRun = 0; } }
    } else if (policy === 'scheduled') {
      const want = h >= 8 && h < 19 ? 8 : 3; if (want > N) add(i, want - N); else if (want < N) remove(N - want);
    }
    dem.push(d); cap.push(inSvc(i)); tot.push(N);
  }
  return { dem, cap, tot, peak: Math.max(...tot), hours: tot.reduce((s, n) => s + n, 0) / 12, shortMin: cap.filter((c, i) => dem[i] > c + 1e-9).length * 5 };
}
function asg(body) {
  const st = { policy: 'target', shape: 'daily', warm: 3, cool: 6, seen: new Set() };
  const INFO = {
    target: 'Target tracking: pick a metric and a target (say average CPU 50%) and Auto Scaling keeps it there, like a thermostat. It scales out fast and scales in carefully, and uses instance warm-up. Usually the best answer.',
    step: 'Step scaling: a CloudWatch alarm with steps. A bigger breach adds more capacity (CPU above 60% adds 1, above 75% adds 3, above 90% adds 5 here). It uses instance warm-up between actions.',
    simple: 'Simple scaling (older): one alarm, one adjustment, then a cooldown (default 300 s) before the next action. Slow to react because of the cooldown.',
    scheduled: 'Scheduled scaling: change min, max or desired capacity at set times. Right for predictable events such as the 08:00 start of business, but it ignores actual load.',
    predictive: 'Predictive scaling: forecasts load from past history (it needs at least 24 hours of data) and launches capacity ahead of time. It suits recurring daily or weekly patterns, not one-off spikes. It is used together with target tracking.',
  };
  body.innerHTML = `<p class="lab-intro">A day of load against the instances actually serving traffic. Where load rises above capacity, users see slow or failed requests. Each step is 5 minutes.</p>
    <section class="card"><span class="lab-label">Scaling policy</span>${seg('Scaling policy', [['target', 'Target tracking'], ['step', 'Step'], ['simple', 'Simple'], ['scheduled', 'Scheduled'], ['predictive', 'Predictive']], 'target', 'as-pol')}
      <p class="lab-info" id="as-info"></p>
      <span class="lab-label">Load pattern</span>${seg('Load pattern', [['daily', 'Daily cycle'], ['spike', 'Flash sale spike'], ['steady', 'Steady']], 'daily', 'as-shape')}
      ${range('as-warm', 'Instance warm-up', 0, 12, st.warm)}${range('as-cool', 'Cooldown (simple scaling only)', 0, 24, st.cool)}</section>
    <section class="card"><h3>${icon('chart', 18)} Demand and capacity over 24 hours</h3><div class="as-chart"></div>
      <div class="lab-stats" id="as-stats" aria-live="polite"></div><button class="btn ghost small" id="as-play">${icon('play', 16)} Replay</button>
      <p class="muted small">Demand is measured in instances that would run at 100% CPU. Group size is limited to ${ASG_MIN} to ${ASG_MAX}. A new instance counts only after its warm-up.</p></section>
    ${factsCard('flag', 'Exam tips', ['Target tracking is the simplest and recommended policy: Auto Scaling creates and manages the CloudWatch alarms.', 'Predictive scaling needs history and suits cyclical traffic; scheduled scaling suits known events.', 'Cooldowns belong to simple scaling; target tracking and step scaling use instance warm-up.',
      'Turn on ELB health checks so instances that fail the load balancer are replaced (EC2 status checks are the default).', 'Lifecycle hooks pause launch or terminate so you can run scripts; scale-in protection protects chosen instances.'], 'lab-traps')}`;
  const draw = (animate = true) => {
    const r = simulateAsg(st.policy, st.shape, st.warm, st.cool), W = 360, H = 170, L = 26, R = 6, T = 8, B = 22, ymax = Math.max(12, Math.ceil(Math.max(...r.dem, ...r.tot) / 4) * 4);
    const X = (i) => L + (W - L - R) * i / (ASG_STEPS - 1), Y = (v) => H - B - (H - B - T) * v / ymax;
    const line = (a) => a.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join('');
    const short = r.dem.map((d, i) => d > r.cap[i] + 1e-9 ? `<rect class="as-short" x="${(X(i) - 0.7).toFixed(1)}" y="${T}" width="1.8" height="${H - B - T}"/>` : '').join('');
    const grid = [0, 1, 2, 3, 4].map((k) => { const v = ymax * k / 4; return `<path class="as-grid" d="M${L} ${Y(v)}H${W - R}"/><text class="as-t" x="${L - 4}" y="${Y(v) + 3}" text-anchor="end">${v}</text>`; }).join('');
    const hours = [0, 6, 12, 18, 24].map((h) => `<text class="as-t" x="${L + (W - L - R) * h / 24}" y="${H - 6}" text-anchor="middle">${h}h</text>`).join('');
    $(body, '.as-chart').innerHTML = `<svg class="arch as-svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="as-ti"><title id="as-ti">Line chart over 24 hours of demand against in-service instances. ${r.shortMin} minutes under-provisioned, peak group size ${r.peak}.</title>
      <defs><clipPath id="as-clip"><rect class="as-reveal" x="0" y="0" width="${W}" height="${H}"/></clipPath></defs>${grid}${hours}
      <g clip-path="url(#as-clip)">${short}<path class="as-dem" d="${line(r.dem)}"/><path class="as-cap" d="${line(r.cap)}"/></g></svg>
      <ul class="lab-legend"><li><span class="sw as-sw-d"></span>Demand</li><li><span class="sw as-sw-c"></span>In-service instances</li><li><span class="sw as-sw-s"></span>Under-provisioned</li></ul>`;
    $(body, '#as-stats').innerHTML = `<div class="lab-stat"><b>${r.peak}</b><small>Peak group size</small></div><div class="lab-stat"><b>${Math.round(r.hours)}</b><small>Instance-hours</small></div>
      <div class="lab-stat ${r.shortMin ? 'bad' : 'ok'}"><b>${r.shortMin} min</b><small>Under-provisioned</small></div>`;
    $(body, '#as-info').textContent = INFO[st.policy];
    if (animate && !reduced()) $(body, '.as-reveal').animate([{ width: '0px' }, { width: `${W}px` }], { duration: 1500, easing: 'linear' });
    st.seen.add(st.policy); if (st.seen.size >= 3) mark('asg', 1);
  };
  bindSeg($(body, '#as-pol'), (v) => { st.policy = v; draw(); });
  bindSeg($(body, '#as-shape'), (v) => { st.shape = v; draw(); });
  onRange(body, 'as-warm', (v) => `${v * 5} min`, (v) => { st.warm = v; draw(false); });
  onRange(body, 'as-cool', (v) => `${v * 5} min`, (v) => { st.cool = v; draw(false); });
  $(body, '#as-play').addEventListener('click', () => draw());
  draw(false);
}

// ---------- 16. EBS volume picker ----------
const EBS_SIZES = [4, 8, 16, 32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000, 32000, 64000];
const EBS_IOPS = [100, 300, 1000, 3000, 6000, 10000, 16000, 32000, 64000, 80000, 128000, 256000];
const EBS_TP = [25, 125, 250, 500, 1000, 2000, 4000];
const EBS_TYPES = [
  { id: 'gp3', n: 'gp3', k: 'General Purpose SSD', min: 1, max: 65536, iops: (s) => Math.min(80000, 500 * s), tp: () => 2000, ma: false, boot: true, note: '3,000 IOPS and 125 MiB/s included; raise IOPS (up to 500 per GiB) and throughput independently.' },
  { id: 'gp2', n: 'gp2', k: 'General Purpose SSD (older)', min: 1, max: 16384, iops: (s) => Math.min(16000, Math.max(100, 3 * s)), tp: (s) => (s <= 170 ? 128 : 250), ma: false, boot: true, note: 'IOPS tied to size: 3 per GiB. Bursts to 3,000 below 1 TiB. gp3 is usually cheaper.' },
  { id: 'io2', n: 'io2 Block Express', k: 'Provisioned IOPS SSD', min: 4, max: 65536, iops: (s) => Math.min(256000, 1000 * s), tp: () => 4000, ma: true, boot: true, note: 'Up to 256,000 IOPS, sub-millisecond latency, 99.999% durability, Multi-Attach.' },
  { id: 'io1', n: 'io1', k: 'Provisioned IOPS SSD (older)', min: 4, max: 16384, iops: (s) => Math.min(64000, 50 * s), tp: () => 1000, ma: true, boot: true, note: 'Up to 64,000 IOPS at 50 IOPS per GiB, Multi-Attach. io2 is the newer choice.' },
  { id: 'st1', n: 'st1', k: 'Throughput Optimized HDD', min: 125, max: 16384, iops: () => 500, tp: () => 500, ma: false, boot: false, note: 'Low-cost HDD for big sequential streams: logs, data warehouses, big data. Cannot be a boot volume.' },
  { id: 'sc1', n: 'sc1', k: 'Cold HDD', min: 125, max: 16384, iops: () => 250, tp: () => 250, ma: false, boot: false, note: 'Lowest-cost HDD for rarely accessed data. Cannot be a boot volume.' },
];
export function ebsCost(id, size, iops, tp) {
  const io2 = (i) => Math.min(i, 32000) * 0.065 + Math.max(0, Math.min(i, 64000) - 32000) * 0.046 + Math.max(0, i - 64000) * 0.032;
  return { gp3: () => size * 0.08 + Math.max(0, iops - 3000) * 0.005 + Math.max(0, tp - 125) * 0.04, gp2: () => size * 0.10, io2: () => size * 0.125 + io2(iops), io1: () => size * 0.125 + iops * 0.065,
    st1: () => size * 0.045, sc1: () => size * 0.015 }[id]();
}
function ebs(body) {
  const st = { s: 8, i: 3, t: 1, boot: false, ma: false };
  const PRE = [['boot', 'Boot volume', 1, 3, 1, true], ['oltp', 'Busy database', 8, 6, 3, false], ['bd', 'Big data logs', 11, 2, 3, false], ['cold', 'Cold archive', 10, 0, 2, false], ['hpc', 'Extreme IOPS', 8, 11, 6, false]];
  body.innerHTML = `<p class="lab-intro">Set what the workload needs. Each volume type shows whether it can deliver it, and an illustrative monthly cost.</p>
    <section class="card"><span class="lab-label">Start from a workload</span>${seg('Workload presets', PRE.map((p) => [p[0], p[1]]), '', 'eb-pre')}
      ${range('eb-s', 'Size (GiB)', 0, EBS_SIZES.length - 1, 4)}${range('eb-i', 'IOPS needed', 0, EBS_IOPS.length - 1, 3)}${range('eb-t', 'Throughput needed (MiB/s)', 0, EBS_TP.length - 1, 1)}
      <label class="lab-check"><input type="checkbox" id="eb-boot"><span>Must be a boot volume</span></label><label class="lab-check"><input type="checkbox" id="eb-ma"><span>Multi-Attach to several instances</span></label></section>
    <section class="card"><h3>${icon('ebs', 18)} Results</h3><div class="eb-out" aria-live="polite"></div>
      <p class="muted small">Costs use rounded us-east-1 list prices as an illustration (storage, plus provisioned IOPS and throughput). Check current prices. Snapshots, I/O size and burst are ignored.</p></section>
    ${factsCard('flag', 'Exam tips', ['An EBS volume lives in one AZ and attaches to one instance (Multi-Attach only for io1/io2, same AZ, Nitro). Copy through a snapshot to move AZ or Region.', 'gp3 replaces gp2 as the default: cheaper per GiB and IOPS are independent of size.',
      'Sub-millisecond latency, 99.999% durability, more than 80,000 IOPS or a critical database: io2 Block Express. (Older material says gp3 stops at 16,000 IOPS; AWS raised gp3 to 80,000 IOPS and 64 TiB in Sept 2025.)', 'st1 and sc1 are throughput volumes (HDD) and cannot be boot volumes. EBS-optimized instances give dedicated bandwidth to EBS.', 'Need even more IOPS or the lowest latency and data may be lost on stop: instance store (NVMe) is ephemeral.'], 'lab-traps')}`;
  const draw = () => {
    const s = EBS_SIZES[st.s], i = EBS_IOPS[st.i], t = EBS_TP[st.t];
    const rows = EBS_TYPES.map((v) => {
      const why = [];
      if (s < v.min || s > v.max) why.push(`size must be ${v.min.toLocaleString()} to ${v.max.toLocaleString()} GiB`);
      if (i > v.iops(s)) why.push(`max ${v.iops(s).toLocaleString()} IOPS at ${s.toLocaleString()} GiB`);
      if (t > v.tp(s)) why.push(`max ${v.tp(s).toLocaleString()} MiB/s`);
      if (st.boot && !v.boot) why.push('cannot be a boot volume');
      if (st.ma && !v.ma) why.push('no Multi-Attach');
      return { v, why, cost: why.length ? 0 : ebsCost(v.id, Math.max(s, v.min), Math.max(i, v.id === 'gp3' ? 3000 : 0), t) };
    });
    const fit = rows.filter((r) => !r.why.length).sort((a, b) => a.cost - b.cost), no = rows.filter((r) => r.why.length);
    $(body, '.eb-out').innerHTML = (fit.length ? `<p class="lab-info"><b>Cheapest that fits: ${esc(fit[0].v.n)}</b> at about $${fit[0].cost.toFixed(2)} a month. ${esc(fit[0].v.note)}</p>` : '<p class="lab-info"><b>No single volume does this.</b> Stripe several volumes (RAID 0) or reduce the need.</p>') +
      `<ul class="eb-list">${fit.map((r) => `<li class="eb-row fit"><span class="lab-pill allow">fits</span><b>${esc(r.v.n)}</b><small>${esc(r.v.k)}</small><span class="eb-cost">$${r.cost.toFixed(2)}/mo</span></li>`).join('')}
      ${no.map((r) => `<li class="eb-row"><span class="lab-pill deny">no</span><b>${esc(r.v.n)}</b><small>${esc(r.why.join('; '))}</small></li>`).join('')}</ul>`;
    mark('ebs', 1);
  };
  const fmts = { 'eb-s': (v) => EBS_SIZES[v].toLocaleString(), 'eb-i': (v) => EBS_IOPS[v].toLocaleString(), 'eb-t': (v) => EBS_TP[v].toLocaleString() };
  for (const [id, key] of [['eb-s', 's'], ['eb-i', 'i'], ['eb-t', 't']]) onRange(body, id, fmts[id], (v) => { st[key] = v; draw(); });
  bindSeg($(body, '#eb-pre'), (v) => { const p = PRE.find((x) => x[0] === v); [st.s, st.i, st.t] = [p[2], p[3], p[4]]; st.boot = p[5]; $(body, '#eb-boot').checked = st.boot;
    for (const [id, key] of [['eb-s', 's'], ['eb-i', 'i'], ['eb-t', 't']]) { const el = $(body, `#${id}`); el.value = st[key]; $(body, `#${id}-o`).textContent = fmts[id](st[key]); } draw(); });
  $(body, '#eb-boot').addEventListener('change', (e) => { st.boot = e.target.checked; draw(); });
  $(body, '#eb-ma').addEventListener('change', (e) => { st.ma = e.target.checked; draw(); });
  draw();
}

// ---------- 17. Storage chooser ----------
const STORAGE_TREE = { start: 'kind', nodes: {
  kind: { q: 'How will the data be accessed?', opts: [['As objects over HTTP: files, backups, static sites, data lakes', 's3'], ['As a disk attached to one EC2 instance', 'ebs'], ['As a shared file system many servers mount', 'file'],
    ['From on-premises applications that expect NFS, SMB, iSCSI or tape', 'hyb']] },
  file: { q: 'Which kind of file system?', opts: [['Linux apps, NFS, grows automatically, across AZs', 'efs'], ['Windows apps: SMB, Active Directory, NTFS', 'fsw'], ['High-performance computing, ML training, fast S3 linked processing', 'fsl'],
    ['NetApp ONTAP features, or NFS + SMB + iSCSI together, from an on-premises NetApp', 'fsn'], ['OpenZFS: move a ZFS file server, snapshots, clones, low latency NFS', 'fsz']] },
  hyb: { q: 'What does the on-premises side need?', opts: [['Files (NFS or SMB) stored as objects in S3', 'fgw'], ['Block volumes (iSCSI) backed up to AWS', 'vgw'], ['Replace a physical tape library (virtual tapes)', 'tgw']] },
  s3: { svc: 's3', title: 'Amazon S3', facts: ['Object storage with 11 nines of durability, virtually unlimited size, any access from anywhere over HTTPS.', 'Pick a storage class by access pattern (Standard, Intelligent-Tiering, IA, Glacier tiers); lifecycle rules move data automatically.', 'Not a file system: no in-place edits and no POSIX locking. Mountpoint for S3 gives file-like reads and appends in new objects.'] },
  ebs: { svc: 'ebs', title: 'Amazon EBS', facts: ['Block storage for one instance in one AZ (boot and data volumes); snapshots are stored in S3 and can be copied to other AZs and Regions.', 'Choose gp3 by default, io2 for demanding databases, st1 and sc1 for HDD workloads.', 'Instance store is faster but ephemeral; use it for caches and scratch data.'] },
  efs: { svc: 'efs', title: 'Amazon EFS', facts: ['Shared NFS file system for Linux: thousands of clients across AZs, grows and shrinks automatically, pay for what you store.', 'Storage classes: Standard, Infrequent Access, Archive, with lifecycle management. Not for Windows instances.', 'Performance modes: Elastic throughput (default for new file systems) or Provisioned throughput.'] },
  fsw: { svc: 'fsx', title: 'Amazon FSx for Windows File Server', facts: ['Fully managed Windows file servers: SMB, NTFS, Active Directory, DFS namespaces.', 'Single-AZ or Multi-AZ deployments; shadow copies and backups.'] },
  fsl: { svc: 'fsx', title: 'Amazon FSx for Lustre', facts: ['High-performance parallel file system for HPC, ML and media processing, with sub-millisecond latency and hundreds of GB/s.', 'Links to an S3 bucket: it loads data on demand and can write results back. Scratch file systems are not replicated.'] },
  fsn: { svc: 'fsx', title: 'Amazon FSx for NetApp ONTAP', facts: ['Full ONTAP features in AWS: NFS, SMB and iSCSI on the same data, snapshots, clones, SnapMirror replication and data deduplication.', 'Best answer when the question mentions NetApp or multi-protocol access.'] },
  fsz: { svc: 'fsx', title: 'Amazon FSx for OpenZFS', facts: ['Managed OpenZFS: NFS access, snapshots, clones and compression, with low latency.', 'Pick it to move ZFS-based Linux file servers with little change.'] },
  fgw: { svc: 'storagegateway', title: 'Storage Gateway: S3 File Gateway', facts: ['A local cache plus NFS or SMB shares whose files become objects in S3; data is available with native S3 features.', 'Runs as a virtual or hardware appliance on premises.', 'Amazon FSx File Gateway was for Windows file shares on FSx; it is closed to new customers, so use FSx directly or S3 File Gateway.'] },
  vgw: { svc: 'storagegateway', title: 'Storage Gateway: Volume Gateway', facts: ['iSCSI block volumes backed by S3. Cached mode keeps hot data local; stored mode keeps the whole data set local and uploads snapshots asynchronously.', 'Recovery: restore the snapshots as EBS volumes.'] },
  tgw: { svc: 'storagegateway', title: 'Storage Gateway: Tape Gateway', facts: ['A virtual tape library for backup software (iSCSI VTL): tapes live in S3 and are archived to S3 Glacier Flexible Retrieval or Deep Archive.', 'Replaces physical tapes with no change to the backup application.'] },
} };
function storage(body) {
  treePage(body, 'storage', STORAGE_TREE, `<section class="card"><h3>${icon('layers', 18)} Side by side</h3>${tableHtml('Storage services compared', ['Service', 'Type', 'Scope', 'Typical clue'], [
    ['S3', 'Object', 'Regional, any client', '"static website", "data lake", "11 nines"'], ['EBS', 'Block', 'One AZ, one instance', '"boot volume", "database disk", "IOPS"'], ['EFS', 'File (NFS)', 'Many AZs, Linux', '"shared file system for Linux"'],
    ['FSx Windows', 'File (SMB)', 'Single or Multi-AZ', '"Windows", "Active Directory"'], ['FSx Lustre', 'File (parallel)', 'Single AZ', '"HPC", "ML training", "S3 link"'], ['FSx ONTAP', 'File + block', 'Single or Multi-AZ', '"NetApp", "NFS and SMB"'],
    ['FSx OpenZFS', 'File (NFS)', 'Single or Multi-AZ', '"ZFS"'], ['Storage Gateway', 'Hybrid', 'On-prem appliance', '"on-premises", "iSCSI", "tape"']])}</section>`);
}

// ---------- 18. Hybrid connectivity chooser ----------
const CONNECT_TREE = { start: 'what', nodes: {
  what: { q: 'What are you connecting?', opts: [['An office or data centre to a VPC', 'site'], ['Remote users with laptops to AWS or the corporate network', 'cvpn'], ['Several VPCs (and maybe on-premises) together', 'many'],
    ['One VPC to one other VPC', 'peer'], ['Offer one service privately to other VPCs or accounts', 'pl'], ['Branch offices to each other over the AWS backbone', 'sl']] },
  site: { q: 'What matters most?', opts: [['Steady bandwidth, low latency or big data volumes', 'dx'], ['Fast set-up, low cost, encryption over the internet', 'vpn']] },
  dx: { q: 'Which Direct Connect option?', opts: [['Own port of 1, 10 or 100 Gbps at a Direct Connect location', 'dxd'], ['A smaller or faster-to-order link through a partner', 'dxh'], ['More bandwidth than one connection, one logical link', 'lag']] },
  many: { q: 'Is a full mesh of peerings too complex, or do you need routing between all of them?', opts: [['Yes: a hub with transitive routing', 'tgw'], ['No, only two or three, no transit needed', 'peer']] },
  vpn: { svc: 'vpn', title: 'Site-to-Site VPN', facts: ['Two IPsec tunnels (one per AZ endpoint) to a virtual private gateway or Transit Gateway, over the internet; ready in minutes.', 'Up to about 1.25 Gbps per tunnel; ECMP over Transit Gateway adds more.', 'Common as the backup for Direct Connect. Static or BGP routing.'] },
  cvpn: { svc: 'vpn', title: 'AWS Client VPN', facts: ['Managed OpenVPN-based service: users connect from laptops with the OpenVPN client.', 'Authentication through Active Directory, SAML federation or certificates; reaches VPCs and, through them, on-premises networks.'] },
  dxd: { svc: 'directconnect', title: 'Direct Connect: dedicated connection', facts: ['A physical port for you: 1, 10 or 100 Gbps (400 Gbps at select locations).', 'Private network path with consistent latency and lower data-transfer-out cost. Provisioning takes weeks.', 'Not encrypted by default: add MACsec or a VPN over it. Use a Direct Connect gateway to reach several VPCs and Regions.'] },
  dxh: { svc: 'directconnect', title: 'Direct Connect: hosted connection', facts: ['Ordered through an AWS Direct Connect Partner: speeds from 50 Mbps up to 25 Gbps.', 'One virtual interface per hosted connection, so it is a good fit when you need less than a full port.'] },
  lag: { svc: 'directconnect', title: 'Direct Connect: link aggregation group (LAG)', facts: ['Bundles up to 4 dedicated connections of the same speed at the same location into one logical connection (LACP).', 'More bandwidth and some redundancy; for resiliency across locations use separate connections at two locations.'] },
  tgw: { svc: 'transitgateway', title: 'Transit Gateway', facts: ['Regional hub: attach VPCs, VPN, Direct Connect gateways and peer other Transit Gateways. Routing is transitive.', 'Route tables segment traffic; share it with other accounts using AWS RAM. It supports VPN ECMP.', 'Costs per attachment-hour and per GB; for two VPCs peering is cheaper.'] },
  peer: { svc: 'vpc', title: 'VPC peering', facts: ['A private connection between two VPCs (same or different account or Region) using private IPs; no hourly charge.', 'Not transitive and no overlapping CIDR blocks. No edge-to-edge routing: a peer cannot use your VPN, NAT or internet gateway.', 'Update route tables on both sides and allow the traffic in security groups.'] },
  pl: { svc: 'endpoint', title: 'AWS PrivateLink', facts: ['The provider puts a service behind a Network Load Balancer (or Gateway Load Balancer); consumers create an interface endpoint in their own VPC.', 'Traffic is one-directional and stays on the AWS network, with no peering, no route changes and overlapping CIDRs allowed.', 'Also reaches many AWS services and AWS Marketplace partner services.'] },
  sl: { svc: 'directconnect', title: 'Direct Connect SiteLink', facts: ['A Direct Connect feature that sends data between your sites over the AWS global network, from one Direct Connect location to another, without going into an AWS Region.', 'Use it to link branch offices on the shortest path available.'] },
} };
function connect(body) {
  treePage(body, 'connect', CONNECT_TREE, `<section class="card"><h3>${icon('layers', 18)} Side by side</h3>${tableHtml('Connectivity options compared', ['Option', 'Path', 'Set-up', 'Clue'], [
    ['Site-to-Site VPN', 'Internet, IPsec', 'Minutes', '"quickly", "encrypted", "backup"'], ['Client VPN', 'Internet, OpenVPN', 'Minutes', '"remote employees"'], ['Direct Connect', 'Private fibre', 'Weeks', '"consistent latency", "dedicated"'],
    ['Transit Gateway', 'AWS network hub', 'Minutes', '"many VPCs", "transitive"'], ['PrivateLink', 'Endpoint to NLB', 'Minutes', '"expose a service privately", "overlapping CIDR"'], ['VPC peering', 'AWS network', 'Minutes', '"two VPCs", "no transitive routing"']])}</section>`);
}

// ---------- 19. Compute chooser ----------
const COMPUTE_TREE = { start: 'what', nodes: {
  what: { q: 'What are you running?', opts: [['Short code triggered by events or requests (under 15 minutes)', 'lambda'], ['Containers', 'cont'], ['A web app or API, and I want the least work: just source or an image', 'web'],
    ['Queued batch or HPC jobs', 'batch'], ['A small website or blog on a simple server with a fixed monthly price', 'ls'], ['Anything else, or full control of the OS', 'ec2']] },
  cont: { q: 'Do you need Kubernetes?', opts: [['Yes: Kubernetes API, tools and portability', 'eks'], ['No, AWS-native orchestration is fine', 'orch']] },
  orch: { q: 'Do you want to manage the servers?', opts: [['No, serverless containers', 'fargate'], ['Yes: GPUs, custom AMIs, or the cheapest steady capacity', 'ecs']] },
  web: { q: 'How much control do you want over the environment?', opts: [['Almost none: AWS builds, runs, scales and secures it', 'apprunner'], ['Upload code and keep access to the instances, load balancer and settings', 'beanstalk']] },
  lambda: { svc: 'lambda', title: 'AWS Lambda', facts: ['Event-driven, no servers; billed per request and per millisecond of run time. Up to 15 minutes, up to 10 GB memory, scales automatically.', 'Triggers: API Gateway, S3, SQS, EventBridge, DynamoDB streams and more.', 'Longer or steady jobs: Fargate, ECS, Batch or Step Functions.'] },
  fargate: { svc: 'fargate', title: 'AWS Fargate', facts: ['Serverless compute for ECS and EKS: you define CPU and memory per task, AWS runs it, no instances to patch.', 'Pay per vCPU and memory per second. No GPUs and no daemon sets on nodes.'] },
  ecs: { svc: 'ecs', title: 'Amazon ECS on EC2', facts: ['You run the EC2 container instances (capacity providers and Auto Scaling) and ECS places the tasks.', 'Choose it for GPUs, special instance types, Spot-heavy savings or host-level access.'] },
  eks: { svc: 'eks', title: 'Amazon EKS', facts: ['Managed Kubernetes control plane across several AZs; worker nodes on EC2 (managed node groups), Fargate or EKS Auto Mode.', 'Pick it for existing Kubernetes skills, hybrid portability (EKS Anywhere) or the Kubernetes ecosystem.'] },
  apprunner: { svc: 'apprunner', title: 'AWS App Runner', facts: ['Deploy a web app or API from a container image or source repository: build, load balancing, TLS and auto scaling are handled for you.', 'Pay for provisioned memory while idle and for active vCPU and memory.'] },
  beanstalk: { svc: 'beanstalk', title: 'AWS Elastic Beanstalk', facts: ['Upload code (Java, .NET, PHP, Node.js, Python, Ruby, Go, Docker) and Beanstalk creates EC2, Auto Scaling, load balancer and monitoring.', 'You still own and can access the resources it creates. Beanstalk itself is free: you pay for the resources.'] },
  batch: { svc: 'batch', title: 'AWS Batch', facts: ['Submit jobs to a queue; Batch picks the instance type and runs them on EC2, Spot or Fargate and scales to zero.', 'Fits large numbers of independent jobs such as rendering, simulations and genomics. No extra charge for Batch.'] },
  ls: { svc: 'lightsail', title: 'Amazon Lightsail', facts: ['Simple virtual servers, containers, databases, load balancers and storage with predictable monthly bundles.', 'Aimed at small projects and beginners; it can peer with a VPC when you outgrow it.'] },
  ec2: { svc: 'ec2', title: 'Amazon EC2', facts: ['Virtual servers with full OS control, hundreds of instance types (including GPUs), Savings Plans and Spot.', 'You patch the guest OS, scale it (Auto Scaling) and design for availability.'] },
} };
function compute(body) {
  treePage(body, 'compute', COMPUTE_TREE, `<section class="card"><h3>${icon('layers', 18)} Who manages what?</h3>${tableHtml('Compute services compared', ['Service', 'You manage', 'Scales'], [
    ['EC2', 'OS, runtime, app, scaling', 'Auto Scaling groups'], ['ECS on EC2', 'Instances, tasks', 'Capacity providers'], ['Fargate', 'Task definition, app', 'Per task, automatic'], ['EKS', 'Kubernetes objects, nodes (or none on Fargate)', 'Karpenter, node groups, HPA'],
    ['Lambda', 'Function code', 'Per request, automatic'], ['Beanstalk', 'Code and settings', 'Auto Scaling, you tune'], ['App Runner', 'Code or image', 'Automatic'], ['Batch', 'Job definitions', 'To the queue'], ['Lightsail', 'The server and app', 'Manual or bundle upgrade']])}</section>`);
}

// ---------- 20. Lambda concurrency and cold starts ----------
const LAMBDA_LIMIT = 1000;
export function simulateLambda({ peak, dur, reserved, provisioned, sqs, shape }) {
  const rows = []; let warm = Math.min(provisioned, reserved || LAMBDA_LIMIT), backlog = 0, cold = 0, thr = 0, maxBack = 0;
  const cap = reserved > 0 ? reserved : LAMBDA_LIMIT;
  for (let t = 0; t < 60; t++) {
    const rps = shape === 'steady' ? peak : shape === 'ramp' ? peak * Math.min(1, t / 30) : (t >= 20 && t < 40 ? peak : peak * 0.1);
    const demand = rps * dur / 1000;
    const burst = warm >= 0 ? Math.min(cap, provisioned + LAMBDA_LIMIT * (1 + Math.floor(t / 10))) : cap; // each function can add 1,000 concurrent executions every 10 s
    const want = demand + (sqs ? backlog : 0), served = Math.min(want, burst);
    const fromBacklog = sqs ? Math.max(0, served - demand) : 0;
    const spill = Math.max(0, demand - served);
    if (sqs) backlog = Math.max(0, backlog - fromBacklog) + spill; else thr += spill / (dur / 1000);
    const c = Math.max(0, served - warm); cold += c / 1; warm = Math.max(warm, served);
    maxBack = Math.max(maxBack, backlog);
    rows.push({ t, rps, demand, served, cap: burst, warm, backlog });
  }
  return { rows, cold: Math.round(cold), thr: Math.round(thr), maxBack: Math.round(maxBack), peakConc: Math.round(Math.max(...rows.map((r) => r.served))) };
}
function lambdac(body) {
  const st = { peak: 400, dur: 500, reserved: 0, provisioned: 0, sqs: false, shape: 'spike' };
  const DURS = [50, 100, 250, 500, 1000, 2000, 3000];
  body.innerHTML = `<p class="lab-intro">Concurrent executions = requests per second x duration in seconds. Watch one minute of traffic hit a function, and see where cold starts and throttles appear.</p>
    <section class="card"><span class="lab-label">Traffic</span>${seg('Traffic shape', [['spike', 'Spike'], ['ramp', 'Ramp up'], ['steady', 'Steady']], 'spike', 'lc-shape')}
      ${range('lc-rps', 'Peak requests per second', 10, 2000, 400, 10)}${range('lc-dur', 'Average duration', 0, DURS.length - 1, 3)}
      ${range('lc-res', 'Reserved concurrency (0 = none)', 0, 1000, 0, 10)}${range('lc-prov', 'Provisioned concurrency', 0, 1000, 0, 10)}
      <label class="lab-check"><input type="checkbox" id="lc-sqs"><span>Put an SQS queue in front (asynchronous work)</span></label><p class="lab-err" id="lc-err" role="alert"></p></section>
    <section class="card"><h3>${icon('chart', 18)} One minute of traffic</h3><div class="lc-chart"></div><div class="lab-stats" id="lc-stats" aria-live="polite"></div></section>
    ${factsCard('flag', 'Exam tips', ['The default account limit is 1,000 concurrent executions per Region (it can be raised). Throttled synchronous calls get HTTP 429; asynchronous events are retried for up to 6 hours.', 'Reserved concurrency guarantees capacity for a function and also caps it, protecting downstream systems and other functions. It costs nothing. The account must keep at least 100 unreserved.',
      'Provisioned concurrency keeps initialized environments ready: no cold starts, billed while provisioned. SnapStart cuts cold starts for Java, Python and .NET functions.', 'Each function can scale by up to 1,000 concurrent executions every 10 seconds.', 'An SQS queue in front absorbs spikes: set reserved concurrency (or the event source maximum concurrency) so Lambda does not overwhelm a database.'], 'lab-traps')}`;
  const draw = () => {
    const sim = simulateLambda(st), W = 360, H = 160, L = 34, R = 6, T = 8, B = 20, rows = sim.rows;
    const ymax = Math.max(100, Math.ceil(Math.max(...rows.map((r) => Math.max(r.demand + r.backlog, r.cap > 5000 ? 0 : r.cap))) / 100) * 100), X = (i) => L + (W - L - R) * i / 59, Y = (v) => H - B - (H - B - T) * Math.min(v, ymax) / ymax;
    const ln = (f) => rows.map((r, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(f(r)).toFixed(1)}`).join('');
    const bars = rows.map((r, i) => (r.demand + (st.sqs ? 0 : 0) > r.served + 0.01 ? `<rect class="as-short" x="${(X(i) - 1).toFixed(1)}" y="${T}" width="3" height="${H - B - T}"/>` : '')).join('');
    const grid = [0, 1, 2, 3, 4].map((k) => { const v = Math.round(ymax * k / 4); return `<path class="as-grid" d="M${L} ${Y(v)}H${W - R}"/><text class="as-t" x="${L - 4}" y="${Y(v) + 3}" text-anchor="end">${v}</text>`; }).join('');
    $(body, '.lc-chart').innerHTML = `<svg class="arch as-svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="lc-ti"><title id="lc-ti">Concurrent executions over 60 seconds: demand, allowed limit and warm environments. ${sim.cold} cold starts, ${sim.thr} throttled requests, queue backlog peak ${sim.maxBack}.</title>
      ${grid}<text class="as-t" x="${L}" y="${H - 5}">0 s</text><text class="as-t" x="${W - R}" y="${H - 5}" text-anchor="end">60 s</text>${bars}
      <path class="as-cap" d="${ln((r) => r.cap)}" stroke-dasharray="5 3"/><path class="as-dem" d="${ln((r) => r.demand)}"/><path class="lc-warm" d="${ln((r) => r.warm)}"/></svg>
      <ul class="lab-legend"><li><span class="sw as-sw-d"></span>Demand (concurrency)</li><li><span class="sw as-sw-c"></span>Allowed limit</li><li><span class="sw lc-sw-w"></span>Warm environments</li><li><span class="sw as-sw-s"></span>Throttled</li></ul>`;
    $(body, '#lc-stats').innerHTML = `<div class="lab-stat"><b>${sim.peakConc}</b><small>Peak concurrency used</small></div><div class="lab-stat ${sim.cold ? 'bad' : 'ok'}"><b>${sim.cold}</b><small>Cold starts</small></div>
      <div class="lab-stat ${sim.thr ? 'bad' : 'ok'}"><b>${sim.thr.toLocaleString()}</b><small>Requests throttled (429)</small></div>${st.sqs ? `<div class="lab-stat"><b>${sim.maxBack}</b><small>Peak queue backlog</small></div>` : ''}`;
    mark('lambdac', 1);
  };
  const clampProv = () => { const e = $(body, '#lc-err'); if (st.reserved > 0 && st.provisioned > st.reserved) { st.provisioned = st.reserved; $(body, '#lc-prov').value = st.provisioned; $(body, '#lc-prov-o').textContent = st.provisioned; e.textContent = 'Provisioned concurrency cannot exceed reserved concurrency, so it was lowered.'; } else e.textContent = ''; };
  onRange(body, 'lc-rps', String, (v) => { st.peak = v; draw(); });
  onRange(body, 'lc-dur', (v) => `${DURS[v]} ms`, (v) => { st.dur = DURS[v]; draw(); });
  onRange(body, 'lc-res', (v) => (v ? v : 'none'), (v) => { st.reserved = v; clampProv(); draw(); });
  onRange(body, 'lc-prov', (v) => (v ? v : 'none'), (v) => { st.provisioned = v; clampProv(); draw(); });
  bindSeg($(body, '#lc-shape'), (v) => { st.shape = v; draw(); });
  $(body, '#lc-sqs').addEventListener('change', (e) => { st.sqs = e.target.checked; draw(); });
  draw();
}

// ---------- 21. S3 lifecycle builder ----------
const LC_STAGES = [['ia', 'Standard-IA', 30, 'cl1', 0.0125, 30, 0.01], ['gir', 'Glacier Instant Retrieval', 90, 'cl2', 0.004, 90, 0.02], ['gfr', 'Glacier Flexible Retrieval', 180, 'cl3', 0.0036, 90, 0.03], ['da', 'Glacier Deep Archive', 365, 'cl4', 0.00099, 180, 0.05]];
const LC_STD = 0.023, LC_MAX = 730;
export function lifecycleCheck(days, on, exp) { // days/on keyed by stage id; returns { errors, warns }
  const errors = [], warns = []; let prev = 0, prevName = 'Standard';
  for (const [id, n, , , , minDays] of LC_STAGES) {
    if (!on[id]) continue;
    const d = days[id];
    if (id === 'ia' && d < 30) errors.push('Standard to Standard-IA needs at least 30 days.');
    if (d <= prev && prev) errors.push(`${n} must come after ${prevName}.`);
    if (prev && d - prev < LC_STAGES.find((s) => s[1] === prevName)?.[5]) warns.push(`${prevName} is minimum-charged for ${LC_STAGES.find((s) => s[1] === prevName)[5]} days: moving after ${d - prev} days still bills the full minimum.`);
    prev = d; prevName = n;
  }
  if (exp != null) {
    if (prev && exp <= prev) errors.push('Expiration must be later than the last transition.');
    const last = LC_STAGES.find((s) => s[1] === prevName);
    if (last && exp - prev < last[5] && exp > prev) warns.push(`Expiring after ${exp - prev} days in ${prevName} still bills its ${last[5]}-day minimum storage duration.`);
  }
  return { errors, warns };
}
function lifecycle(body) {
  const st = { days: Object.fromEntries(LC_STAGES.map((s) => [s[0], s[2]])), on: { ia: true, gir: false, gfr: true, da: true }, exp: 730, expOn: false, gb: 1000, kb: 1024, moved: 0 };
  const SIZES = [64, 128, 1024, 10240, 102400], GBS = [100, 1000, 10000, 100000];
  body.innerHTML = `<p class="lab-intro">Drag the markers along the timeline (or focus one and use the arrow keys) to decide when objects change class. The chart shows the monthly cost of one batch of objects as it ages.</p>
    <section class="card"><h3>${icon('clock', 18)} Timeline (days after upload)</h3><div class="lc-tl-wrap"></div>
      <fieldset><legend class="lab-label">Rules in use</legend>${LC_STAGES.map(([id, n]) => `<label class="lab-check"><input type="checkbox" data-on="${id}" ${st.on[id] ? 'checked' : ''}><span>Transition to ${n}</span></label>`).join('')}
        <label class="lab-check"><input type="checkbox" data-on="exp"><span>Expire (delete) objects</span></label></fieldset>
      ${range('lf-gb', 'Data in the batch (GB)', 0, GBS.length - 1, 1)}${range('lf-kb', 'Average object size', 0, SIZES.length - 1, 2)}
      <ul class="lab-list lf-msg" aria-live="polite"></ul></section>
    <section class="card"><h3>${icon('chart', 18)} Monthly cost by age</h3><div class="lf-chart"></div><div class="lab-stats lf-stats"></div>
      <p class="muted small">Illustrative us-east-1 prices per GB-month: Standard $0.023, IA $0.0125, Glacier IR $0.004, Flexible $0.0036, Deep Archive $0.00099, plus transition requests per 1,000. Retrieval, request and minimum-charge costs are not included.</p></section>
    ${factsCard('flag', 'Exam tips', ['Classes only move down the waterfall: Standard, Standard-IA, Intelligent-Tiering, One Zone-IA, Glacier Instant, Flexible, Deep Archive.', 'Standard to Standard-IA or One Zone-IA needs at least 30 days in Standard. Minimum storage: IA 30 days, Glacier IR and Flexible 90, Deep Archive 180.',
      'By default, objects smaller than 128 KB are not transitioned by lifecycle rules (many small objects cost more in IA and Glacier classes).', 'Expiration days must be greater than the transition days. Lifecycle can also expire noncurrent versions and abort incomplete multipart uploads.', 'Unknown or changing access pattern: S3 Intelligent-Tiering instead of guessing the days.'], 'lab-traps')}`;
  const wrap = $(body, '.lc-tl-wrap');
  const W = 360, L = 14, R = 14, X = (d) => L + (W - L - R) * d / LC_MAX, D = (x) => Math.round((x - L) / (W - L - R) * LC_MAX);
  const marks = () => [...LC_STAGES.filter((s) => st.on[s[0]]).map((s) => ({ id: s[0], n: s[1], c: s[3] })), ...(st.expOn ? [{ id: 'exp', n: 'Expire', c: 'cl5' }] : [])];
  const val = (id) => (id === 'exp' ? st.exp : st.days[id]);
  const timeline = () => {
    const ms = marks(), pts = [{ id: 's', d: 0, c: 'cl0' }, ...ms.map((m) => ({ id: m.id, d: val(m.id), c: m.c }))];
    const segs = pts.map((p, i) => { const end = i + 1 < pts.length ? pts[i + 1].d : LC_MAX; return `<rect class="lf-seg ${p.c}" x="${X(p.d)}" y="52" width="${Math.max(0, X(end) - X(p.d))}" height="14" rx="3"/>`; }).join('');
    const hs = ms.map((m, i) => { const x = X(val(m.id)), up = i % 2 === 0; return `<g class="lf-h" data-m="${m.id}" tabindex="0" role="slider" aria-label="${esc(m.n)} day" aria-valuemin="0" aria-valuemax="${LC_MAX}" aria-valuenow="${val(m.id)}" aria-valuetext="day ${val(m.id)}">
      <path class="lf-stem" d="M${x} ${up ? 30 : 66}V${up ? 52 : 86}"/><circle cx="${x}" cy="59" r="9"/><text x="${Math.min(Math.max(x, 50), W - 50)}" y="${up ? 24 : 100}">${esc(m.n.replace('Glacier ', 'G. ').replace('Instant Retrieval', 'IR').replace('Flexible Retrieval', 'Flex').replace('Deep Archive', 'Deep'))}: day ${val(m.id)}</text></g>`; }).join('');
    wrap.innerHTML = `<svg class="arch lf-svg" viewBox="0 0 ${W} 112" role="group" aria-label="Lifecycle timeline"><text class="as-t" x="${L}" y="110">0</text><text class="as-t" x="${X(365)}" y="110" text-anchor="middle">1 year</text><text class="as-t" x="${W - R}" y="110" text-anchor="end">2 years</text>
      <text class="lf-std" x="${L}" y="84">Standard</text>${segs}${hs}</svg>`;
    $$(wrap, '.lf-h').forEach(bindHandle);
  };
  function setDay(id, d) {
    const ms = marks(), i = ms.findIndex((m) => m.id === id), lo = i ? val(ms[i - 1].id) + 1 : (id === 'ia' ? 30 : 1), hi = i < ms.length - 1 ? val(ms[i + 1].id) - 1 : LC_MAX;
    d = Math.max(lo, Math.min(hi, d));
    if (id === 'exp') st.exp = d; else st.days[id] = d;
    st.moved++; if (st.moved >= 4) mark('lifecycle', 1);
    return d;
  }
  function bindHandle(g) {
    const id = g.dataset.m, svg = g.ownerSVGElement;
    const move = (e) => { const r = svg.getBoundingClientRect(); setDay(id, D((e.clientX - r.left) / r.width * W)); update(false); };
    g.addEventListener('pointerdown', (e) => { g.setPointerCapture(e.pointerId); g.addEventListener('pointermove', move); e.preventDefault(); });
    g.addEventListener('pointerup', () => { g.removeEventListener('pointermove', move); update(true); });
    g.addEventListener('keydown', (e) => { const k = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -30, PageUp: 30 }[e.key]; if (!k) return; e.preventDefault(); setDay(id, val(id) + k); update(true, id); });
  }
  function update(refocus, id) { timeline(); if (refocus && id) $(wrap, `[data-m="${id}"]`)?.focus(); costs(); }
  const costs = () => {
    const gb = GBS[$(body, '#lf-gb').value], kb = SIZES[$(body, '#lf-kb').value], objs = gb * 1e6 / kb, small = kb < 128, on = Object.fromEntries(LC_STAGES.map((s) => [s[0], st.on[s[0]] && !small]));
    const chk = lifecycleCheck(st.days, st.on, st.expOn ? st.exp : null);
    $(body, '.lf-msg').innerHTML = [...chk.errors.map((m) => `<li class="lab-err">${icon('x', 14)} ${esc(m)}</li>`), ...chk.warns.map((m) => `<li>${esc(m)}</li>`), small ? `<li>Objects under 128 KB stay in Standard by default, so these rules save nothing here.</li>` : ''].join('');
    const cls = (age) => { let c = { n: 'Standard', p: LC_STD, k: 'cl0' }; for (const s of LC_STAGES) if (on[s[0]] && age >= st.days[s[0]]) c = { n: s[1], p: s[4], k: s[3] }; return st.expOn && age >= st.exp ? { n: 'Expired', p: 0, k: 'cl5' } : c; };
    let total = 0, base = 0; const bars = [], months = 24;
    for (let m = 0; m < months; m++) { const c = cls((m + 0.5) * 30.4), cost = gb * c.p; total += cost; base += gb * LC_STD; bars.push({ m, c, cost }); }
    for (const s of LC_STAGES) if (on[s[0]] && st.days[s[0]] < months * 30.4) total += objs / 1000 * s[6];
    const top = gb * LC_STD, bw = 12, H = 120;
    $(body, '.lf-chart').innerHTML = `<svg class="arch lf-bars" viewBox="0 0 360 ${H + 18}" role="img" aria-labelledby="lf-t"><title id="lf-t">Monthly storage cost for 24 months of age. First month $${bars[0].cost.toFixed(2)}, last month $${bars[months - 1].cost.toFixed(2)}.</title>
      ${bars.map((b) => `<rect class="lf-seg ${b.c.k}" x="${8 + b.m * 14.5}" y="${H - Math.max(1, H * b.cost / top)}" width="${bw}" height="${Math.max(1, H * b.cost / top)}" rx="2"/>`).join('')}
      <text class="as-t" x="8" y="${H + 13}">month 1</text><text class="as-t" x="352" y="${H + 13}" text-anchor="end">month 24</text></svg>`;
    $(body, '.lf-stats').innerHTML = `<div class="lab-stat"><b>$${Math.round(base).toLocaleString()}</b><small>24 months, all Standard</small></div><div class="lab-stat ok"><b>$${Math.round(total).toLocaleString()}</b><small>24 months, with rules</small></div>
      <div class="lab-stat ok"><b>${base ? Math.max(0, Math.round((1 - total / base) * 100)) : 0}%</b><small>Saved</small></div>`;
  };
  onRange(body, 'lf-gb', (v) => GBS[v].toLocaleString(), costs);
  onRange(body, 'lf-kb', (v) => (SIZES[v] >= 1024 ? `${SIZES[v] / 1024} MB` : `${SIZES[v]} KB`), costs);
  $$(body, '[data-on]').forEach((c) => c.addEventListener('change', () => { if (c.dataset.on === 'exp') st.expOn = c.checked; else st.on[c.dataset.on] = c.checked; update(false); }));
  update(false);
}

// ---------- 22. Caching strategies ----------
function cache(body) {
  const st = { mode: 'lazy', ttl: 60, now: 0, db: 1, c: null, exp: 0, hits: 0, miss: 0, stale: 0, strong: false, tried: new Set() };
  const NODES = [['app', 'ec2', 55, 60, 'Application'], ['c', 'elasticache', 180, 60, 'Cache'], ['db', 'rds', 305, 60, 'Database']];
  const MODES = [['lazy', 'Lazy loading'], ['lazyttl', 'Lazy + TTL'], ['wt', 'Write-through'], ['wtttl', 'Write-through + TTL'], ['dax', 'DAX (DynamoDB)']];
  const INFO = {
    lazy: 'Lazy loading (cache-aside): the app reads the cache first; on a miss it reads the database and stores the result. Only requested data is cached, but data can go stale because writes do not touch the cache.',
    lazyttl: 'Lazy loading with a TTL: entries expire, so stale data lives no longer than the TTL. The next read after expiry is a miss that refreshes the value.',
    wt: 'Write-through: every write goes to the database and the cache, so reads are fresh. Costs extra writes and caches data that may never be read; a new node starts empty until data is written or lazily loaded.',
    wtttl: 'Write-through plus TTL: fresh data on writes, and the TTL removes entries nobody reads. A common combination.',
    dax: 'DAX is an in-memory cache for DynamoDB with the same API: change the endpoint, not the code. Reads hit the item cache; writes go through DAX to DynamoDB. Strongly consistent reads bypass the cache.',
  };
  body.innerHTML = `<p class="lab-intro">Read and write one item, and see where each request goes. Writes made straight to the database leave the cache stale; the TTL and write-through fix that in different ways.</p>
    <section class="card"><span class="lab-label">Strategy</span>${seg('Caching strategy', MODES, 'lazy', 'ca-mode')}<p class="lab-info" id="ca-info"></p>
      ${range('ca-ttl', 'TTL', 1, 12, 6)}<label class="lab-check" id="ca-sc" hidden><input type="checkbox" id="ca-strong"><span>Strongly consistent read</span></label>
      <div class="lab-diagram">${scene('ca', 'Application, cache and database', 130, NODES, [['app', 'c', 'read / write'], ['c', 'db', 'on miss', 'attach'], ['app', 'db', '', 'attach']])}</div>
      <div class="lab-stats"><div class="lab-stat"><b id="ca-dbv">v1</b><small>Database value</small></div><div class="lab-stat"><b id="ca-cv">empty</b><small>Cache value</small></div><div class="lab-stat"><b id="ca-clock">0 s</b><small>Clock</small></div></div>
      <div class="row"><button class="btn" id="ca-read">${icon('play', 18)} Read</button><button class="btn ghost" id="ca-write">Write new value</button><button class="btn ghost small" id="ca-wait">+30 s</button></div>
      <div class="lab-stats"><div class="lab-stat ok"><b id="ca-hit">0</b><small>Cache hits</small></div><div class="lab-stat"><b id="ca-miss">0</b><small>Misses</small></div><div class="lab-stat bad"><b id="ca-stale">0</b><small>Stale reads</small></div></div>
      <p class="lab-info" id="ca-ans" aria-live="polite"><span class="muted">Nothing yet. Press Read.</span></p></section>
    <section class="card"><h3>${icon('layers', 18)} ElastiCache engines and DAX</h3>${tableHtml('Cache engines', ['', 'Valkey / Redis OSS', 'Memcached', 'DAX'], [
      ['Data model', 'Strings, hashes, lists, sets, sorted sets, geo', 'Simple key-value', 'DynamoDB items and query results'], ['Persistence and replicas', 'Yes: snapshots, replicas, Multi-AZ failover', 'No: scale out by sharding nodes', 'Cluster across AZs'],
      ['Threads', 'Mostly single-threaded per shard', 'Multi-threaded', 'Managed'], ['Use for', 'Sessions, leaderboards, pub/sub, rich data', 'Simple, large, throwaway caches', 'Microsecond reads for DynamoDB']])}</section>
    ${factsCard('flag', 'Exam tips', ['"Sorted sets", "leaderboard", "persistence", "replication", "Multi-AZ" point to Valkey or Redis OSS; "simple", "multithreaded", "horizontal scaling" point to Memcached.', 'Need microsecond reads on DynamoDB without rewriting code: DAX. Not for strongly consistent or write-heavy workloads.',
      'A TTL balances freshness against database load; no TTL on lazy loading means data can stay stale for a long time.', 'Caching reduces database read load and latency; it does not replace read replicas for consistency-critical reads.'], 'lab-traps')}`;
  const svg = $(body, '.arch'), ans = $(body, '#ca-ans'), pos = (id) => nodeXY(NODES, id);
  const ttlOf = () => (st.mode === 'dax' ? 300 : st.mode === 'wt' || st.mode === 'lazy' ? Infinity : st.ttl);
  const live = () => st.c != null && st.exp > st.now;
  const show = () => { $(body, '#ca-dbv').textContent = `v${st.db}`; $(body, '#ca-cv').textContent = live() ? `v${st.c}` : (st.c != null ? 'expired' : 'empty'); $(body, '#ca-clock').textContent = `${st.now} s`; $(body, '#ca-hit').textContent = st.hits; $(body, '#ca-miss').textContent = st.miss; $(body, '#ca-stale').textContent = st.stale;
    $(body, '#ca-ttl').closest('.lab-slider').hidden = !['lazyttl', 'wtttl'].includes(st.mode); $(body, '#ca-sc').hidden = st.mode !== 'dax'; };
  const label = () => { const c = $(svg, '.node[data-n="c"] text'), d = $(svg, '.node[data-n="db"] text'); c.textContent = st.mode === 'dax' ? 'DAX' : 'ElastiCache'; d.textContent = st.mode === 'dax' ? 'DynamoDB' : 'RDS'; };
  let busy = false;
  async function read() {
    if (busy) return; busy = true;
    await fly(svg, [pos('app'), pos('c')], { ms: 300 });
    if (live() && !(st.mode === 'dax' && st.strong)) {
      st.hits++; const stale = st.c !== st.db; if (stale) st.stale++; hot(svg, 'c'); await fly(svg, [pos('c'), pos('app')], { cls: stale ? 'bad' : 'ok', ms: 300 });
      ans.innerHTML = `<b>Cache hit: v${st.c}.</b> ${stale ? `<span class="lab-pill deny">stale</span> The database already holds v${st.db}.` : 'Fresh value, no database call.'}`;
    } else {
      st.miss++; await fly(svg, [pos('c'), pos('db')], { ms: 300 }); hot(svg, 'db');
      if (!(st.mode === 'dax' && st.strong)) { st.c = st.db; st.exp = st.now + ttlOf(); }
      await fly(svg, [pos('db'), pos('c'), pos('app')], { cls: 'ok', ms: 300 });
      ans.innerHTML = `<b>${st.mode === 'dax' && st.strong ? 'Strongly consistent read bypasses DAX' : 'Cache miss'}: v${st.db} read from the database.</b> ${st.mode === 'dax' && st.strong ? 'Always the latest value, no cache benefit.' : 'The value is now stored in the cache.'}`;
    }
    st.tried.add(st.mode); if (st.tried.size >= 3) mark('cache', 1); show(); busy = false;
  }
  async function write() {
    if (busy) return; busy = true; st.db++;
    const through = ['wt', 'wtttl', 'dax'].includes(st.mode);
    if (through) { await fly(svg, [pos('app'), pos('c'), pos('db')], { ms: 300 }); st.c = st.db; st.exp = st.now + ttlOf(); hot(svg, 'c'); hot(svg, 'db'); ans.innerHTML = `<b>Write-through: v${st.db} saved to the database and the cache.</b> Reads stay fresh.`; }
    else { await fly(svg, [pos('app'), pos('db')], { ms: 450 }); hot(svg, 'db'); ans.innerHTML = `<b>v${st.db} written to the database only.</b> ${live() ? `The cache still holds v${st.c}${st.mode === 'lazyttl' ? ` until its TTL ends in ${st.exp - st.now} s` : ' and nothing will refresh it'}.` : 'The cache is empty, so the next read loads v' + st.db + '.'}`; }
    show(); busy = false;
  }
  bindSeg($(body, '#ca-mode'), (v) => { st.mode = v; st.c = null; $(body, '#ca-info').textContent = INFO[v]; label(); show(); });
  onRange(body, 'ca-ttl', (v) => `${v * 10} s`, (v) => { st.ttl = v * 10; });
  $(body, '#ca-strong').addEventListener('change', (e) => { st.strong = e.target.checked; });
  $(body, '#ca-read').addEventListener('click', read); $(body, '#ca-write').addEventListener('click', write);
  $(body, '#ca-wait').addEventListener('click', () => { st.now += 30; show(); });
  $(body, '#ca-info').textContent = INFO.lazy; st.ttl = 60; show();
}

// ---------- 23. KMS envelope encryption and S3 encryption modes ----------
const KMS_NODES = [['app', 'ec2', 55, 62, 'Application'], ['kms', 'kms', 305, 62, 'AWS KMS'], ['st', 's3', 180, 160, 'Storage (S3)']];
const KMS_FLOWS = {
  enc: [
    { p: ['app', 'kms'], t: 'The app calls GenerateDataKey and names a KMS key. The KMS key itself stays inside KMS hardware security modules and is never returned.', k: [1, 0, 0, 0] },
    { p: ['kms', 'app'], t: 'KMS returns two copies of one new data key: a plaintext copy and a copy encrypted under the KMS key (the encrypted data key).', k: [1, 1, 1, 0] },
    { p: null, at: 'app', t: 'The app encrypts the data locally with the plaintext data key (AES-256), then erases the plaintext key from memory.', k: [1, 0, 1, 1] },
    { p: ['app', 'st'], t: 'The app stores the ciphertext together with the encrypted data key. Neither is useful on its own.', k: [1, 0, 1, 1] },
  ],
  dec: [
    { p: ['st', 'app'], t: 'The app reads the ciphertext and the encrypted data key from storage.', k: [1, 0, 1, 1] },
    { p: ['app', 'kms'], t: 'The app sends only the encrypted data key to KMS (Decrypt). KMS checks the key policy and IAM permissions, and logs the call in CloudTrail.', k: [1, 0, 1, 1] },
    { p: ['kms', 'app'], t: 'KMS decrypts the data key inside the HSM and returns the plaintext data key over TLS.', k: [1, 1, 1, 1] },
    { p: null, at: 'app', t: 'The app decrypts the data locally and erases the plaintext key. Large data never travels to KMS (Encrypt and Decrypt calls take up to 4 KB).', k: [1, 0, 1, 1] },
  ],
};
const KMS_MODES = [
  ['sse-s3', 'SSE-S3', 'AWS manages the keys (AES-256). Free, and the default for all new objects since January 2023.', 'No key control, no per-use audit trail of the key.', ['free']],
  ['sse-kms', 'SSE-KMS', 'S3 encrypts with a KMS key you choose or own: key policies, rotation, and every use logged in CloudTrail.', 'KMS request costs and quotas; S3 Bucket Keys cut the KMS calls.', ['audit']],
  ['dsse', 'DSSE-KMS', 'Dual-layer server-side encryption: two layers of AES-256-GCM applied by S3 with KMS keys.', 'For compliance rules that demand multiple layers; higher cost.', ['audit', 'dual']],
  ['ssec', 'SSE-C', 'You send your own key with every request (HTTPS only). S3 encrypts or decrypts and then discards the key.', 'You store and rotate keys; lose the key and you lose the data.', ['own']],
  ['client', 'Client-side', 'You encrypt before upload (for example with the AWS Encryption SDK or S3 Encryption Client). S3 only stores ciphertext.', 'AWS never sees the plaintext; you handle all key handling and tooling.', ['own', 'never']],
];
function kms(body) {
  const st = { flow: 'enc', step: -1, busy: false };
  body.innerHTML = `<p class="lab-intro">Envelope encryption: a small data key encrypts the data, and KMS protects the data key. Step through encrypting and decrypting.</p>
    <section class="card">${seg('Direction', [['enc', 'Encrypt'], ['dec', 'Decrypt']], 'enc', 'km-flow')}
      <div class="lab-diagram">${scene('km', 'Application, KMS and storage', 215, KMS_NODES, [['app', 'kms'], ['app', 'st'], ['kms', 'st', '', 'attach']])}</div>
      <div class="lab-chiprow km-keys" aria-label="Where each key is now"></div>
      <p class="lab-info km-cap" aria-live="polite"></p>
      <div class="row"><button class="btn" id="km-next">${icon('next', 18)} Next step</button><button class="btn ghost" id="km-reset">${icon('refresh', 16)} Restart</button><span class="muted km-n"></span></div></section>
    <section class="card"><h3>${icon('lock', 18)} Which S3 encryption mode?</h3><span class="lab-label">My requirement</span>
      ${seg('Requirement', [['free', 'Just encrypt it'], ['audit', 'Audit key use, control the key'], ['dual', 'Two layers required'], ['own', 'I supply the key'], ['never', 'AWS must never see plaintext']], '', 'km-req')}
      <div class="km-modes">${KMS_MODES.map(([id, n, d, c]) => `<article class="km-mode" data-id="${id}"><h4>${esc(n)}</h4><p>${esc(d)}</p><p class="muted small">${esc(c)}</p></article>`).join('')}</div></section>
    ${factsCard('flag', 'Exam tips', ['KMS keys never leave KMS unencrypted. Apps ask KMS to generate or decrypt data keys, so the keys that protect your data are themselves protected.', 'Automatic rotation of a customer managed key is optional (default every year); AWS managed keys rotate every year automatically.',
      'KMS keys are Regional. For multi-Region needs, use multi-Region keys; copying encrypted snapshots to another Region re-encrypts under a key there.', 'Access needs both a key policy that allows it and (usually) IAM permissions. Cross-account use requires both accounts to allow it.', 'Many S3 requests with SSE-KMS can hit KMS quotas: turn on S3 Bucket Keys.'], 'lab-traps')}`;
  const svg = $(body, '.arch'), pos = (id) => nodeXY(KMS_NODES, id);
  const KEYS = ['KMS key (stays in KMS)', 'Plaintext data key', 'Encrypted data key', 'Encrypted data'];
  const draw = () => {
    const f = KMS_FLOWS[st.flow], s = f[Math.max(0, st.step)];
    $(body, '.km-keys').innerHTML = KEYS.map((n, i) => `<span class="lab-chip km-k${st.step >= 0 && s.k[i] ? ' on' : ''}">${icon(i === 0 ? 'key' : i === 3 ? 'lock' : 'key', 16)}<span>${n}</span></span>`).join('');
    $(body, '.km-cap').innerHTML = st.step < 0 ? '<span class="muted">Press Next step to begin.</span>' : `<b>Step ${st.step + 1} of ${f.length}.</b> ${esc(s.t)}`;
    $(body, '.km-n').textContent = st.step >= f.length - 1 ? 'Done' : '';
  };
  async function next() {
    if (st.busy) return; const f = KMS_FLOWS[st.flow];
    if (st.step >= f.length - 1) st.step = -1;
    st.busy = true; st.step++; const s = f[st.step];
    draw();
    if (s.p) await fly(svg, [pos(s.p[0]), pos(s.p[1])], { cls: s.p[0] === 'kms' ? 'ok' : '', ms: 700 }); hot(svg, s.p ? s.p[1] : s.at);
    if (st.step === f.length - 1) { st.done = (st.done || new Set()).add(st.flow); if (st.done.size >= 2) mark('kms', 1); }
    st.busy = false;
  }
  bindSeg($(body, '#km-flow'), (v) => { st.flow = v; st.step = -1; draw(); });
  $(body, '#km-next').addEventListener('click', next);
  $(body, '#km-reset').addEventListener('click', () => { st.step = -1; draw(); });
  bindSeg($(body, '#km-req'), (v) => { $$(body, '.km-mode').forEach((a) => { const m = KMS_MODES.find((x) => x[0] === a.dataset.id); a.classList.toggle('dim', !m[4].includes(v)); a.classList.toggle('pick', m[4].includes(v)); }); st.req = true; if (st.done?.size >= 1) mark('kms', 1); });
  draw();
}

// ---------- 24. AWS Organizations OU tree and SCP inheritance ----------
const SCPS = {
  full: { n: 'FullAWSAccess', d: 'Allows everything (attached by default)', allow: () => true },
  ec2s3: { n: 'AllowEC2andS3Only', d: 'Allow-list: only ec2:* and s3:*', allow: (a) => /^(ec2|s3):/.test(a.a) },
  eu: { n: 'DenyOutsideEU', d: 'Deny any Regional action outside eu-west-1', deny: (a) => !!a.r && a.r !== 'eu-west-1' },
  trail: { n: 'DenyStopCloudTrail', d: 'Deny cloudtrail:StopLogging', deny: (a) => a.a === 'cloudtrail:StopLogging' },
  leave: { n: 'DenyLeaveOrganization', d: 'Deny organizations:LeaveOrganization', deny: (a) => a.a === 'organizations:LeaveOrganization' },
  s3del: { n: 'DenyS3DeleteBucket', d: 'Deny s3:DeleteBucket', deny: (a) => a.a === 's3:DeleteBucket' },
};
const ORG_ACTIONS = [{ a: 'ec2:RunInstances', r: 'eu-west-1' }, { a: 'ec2:RunInstances', r: 'us-east-1' }, { a: 's3:DeleteBucket', r: 'eu-west-1' }, { a: 'rds:CreateDBInstance', r: 'eu-west-1' }, { a: 'iam:CreateUser' }, { a: 'cloudtrail:StopLogging', r: 'eu-west-1' }, { a: 'organizations:LeaveOrganization' }];
export function orgEval(path, action) { // path: nodes from root to the account/OU, each with .scps (array of keys) and .t
  if (path[path.length - 1].t === 'mgmt') return { ok: true, why: 'SCPs never apply to the management account.' };
  for (const n of path) for (const k of n.scps) if (SCPS[k].deny?.(action)) return { ok: false, why: `Explicit Deny in ${SCPS[k].n}, attached to ${n.name}.` };
  for (const n of path) if (!n.scps.some((k) => SCPS[k].allow?.(action))) return { ok: false, why: `No Allow at ${n.name}: every level from the root down must allow the action.` };
  return { ok: true, why: 'Allowed at every level and denied nowhere. IAM must still grant it.' };
}
function orgs(body) {
  let id = 10; const N = {};
  const mk = (name, t, parent) => { const n = { id: ++id, name, t, parent, scps: ['full'], kids: [] }; N[n.id] = n; if (parent) N[parent].kids.push(n.id); return n; };
  const root = mk('Root', 'root', null); mk('Management account', 'mgmt', root.id); const prod = mk('Prod', 'ou', root.id), dev = mk('Dev', 'ou', root.id);
  mk('web-prod', 'acct', prod.id); mk('sandbox', 'acct', dev.id);
  let sel = N[prod.kids[0]].id, changes = 0, seen = new Set();
  body.innerHTML = `<p class="lab-intro">SCPs are guardrails: they filter what member accounts may do but never grant permissions. Build the tree, attach SCPs and pick an account to see its effective permissions.</p>
    <section class="card"><h3>${icon('tree', 18)} Organization</h3><div class="og-tree" role="tree" aria-label="Organization tree"></div></section>
    <section class="card og-panel"></section>
    ${factsCard('flag', 'Exam tips', ['An action is allowed only if every level from the root to the account allows it (an Allow in each level) and no level denies it: the effective permissions are the intersection.', 'FullAWSAccess is attached to the root, every OU and every account by default. Remove it and nothing is allowed until you attach another allow.',
      'SCPs do not apply to the management account, and do not affect service-linked roles. They do apply to the root user of member accounts.', 'Every root, OU and account must keep at least one SCP. OUs nest up to 5 levels below the root.', 'SCPs limit; IAM policies grant. An allowed SCP with no IAM permission still means denied. Resource control policies (RCPs) limit what can be done to resources.'], 'lab-traps')}`;
  const depth = (n) => { let d = 0; while (n.parent) { n = N[n.parent]; if (n.t === 'ou') d++; } return d; };
  const pathOf = (n) => { const p = []; for (let x = n; x; x = x.parent ? N[x.parent] : null) p.unshift(x); return p; };
  const node = (n) => `<li role="none"><button class="og-n og-${n.t}${n.id === sel ? ' on' : ''}" role="treeitem" aria-selected="${n.id === sel}" data-id="${n.id}">${icon(n.t === 'acct' || n.t === 'mgmt' ? 'server' : 'tree', 16)}<span>${esc(n.name)}</span><small>${n.scps.length} SCP${n.scps.length > 1 ? 's' : ''}</small></button>
    ${n.kids.length ? `<ul role="group">${n.kids.map((k) => node(N[k])).join('')}</ul>` : ''}</li>`;
  const draw = () => {
    $(body, '.og-tree').innerHTML = `<ul class="og-ul" role="none">${node(root)}</ul>`;
    const n = N[sel], path = pathOf(n), canKid = n.t === 'root' || n.t === 'ou';
    const rows = ORG_ACTIONS.map((a) => ({ a, r: orgEval(path, a) }));
    $(body, '.og-panel').innerHTML = `<h3>${icon('settings', 18)} ${esc(n.name)}</h3><p class="muted small">Path: ${path.map((p) => esc(p.name)).join(' / ')}</p>
      <fieldset><legend class="lab-label">SCPs attached here</legend>${Object.entries(SCPS).map(([k, s]) => `<label class="lab-check og-chk"><input type="checkbox" data-scp="${k}" ${n.scps.includes(k) ? 'checked' : ''} ${n.t === 'mgmt' ? 'disabled' : ''}><span><b>${esc(s.n)}</b><small class="muted"> ${esc(s.d)}</small></span></label>`).join('')}</fieldset>
      <p class="lab-err og-err" role="alert"></p>
      ${canKid ? `<div class="row og-add"><label class="lab-field"><span>Name</span><input id="og-name" maxlength="24" placeholder="e.g. Security"></label><button class="btn small" id="og-ou">Add OU</button><button class="btn small ghost" id="og-ac">Add account</button></div>` : ''}
      ${n.t !== 'root' && n.t !== 'mgmt' && !n.kids.length ? '<button class="btn ghost small" id="og-rm">Remove</button>' : ''}
      <h4>${n.t === 'mgmt' ? 'Management account' : 'Effective permissions here'}</h4>
      <ul class="sg-log">${rows.map(({ a, r }) => `<li class="${r.ok ? 'ok' : 'bad'}">${icon(r.ok ? 'check' : 'x', 16)}<span><b>${esc(a.a)}</b>${a.r ? ` in ${esc(a.r)}` : ''}: ${r.ok ? 'allowed' : 'denied'}<br><small class="muted">${esc(r.why)}</small></span></li>`).join('')}</ul>`;
    if (n.t === 'acct' || n.t === 'mgmt') { seen.add(n.id); }
    if (changes >= 3 && seen.size >= 2) mark('orgs', 1);
    $$(body, '.og-n').forEach((b) => b.addEventListener('click', () => { sel = +b.dataset.id; draw(); }));
    $$(body, '[data-scp]').forEach((c) => c.addEventListener('change', () => {
      const k = c.dataset.scp, has = n.scps.includes(k);
      if (has && n.scps.length === 1) { c.checked = true; $(body, '.og-err').textContent = 'Every root, OU and account must keep at least one SCP.'; return; }
      n.scps = has ? n.scps.filter((x) => x !== k) : [...n.scps, k]; changes++; draw();
    }));
    const add = (t) => { const nm = $(body, '#og-name').value.trim().slice(0, 24) || (t === 'ou' ? 'New OU' : 'new-account');
      if (t === 'ou' && depth(n) + (n.t === 'ou' ? 1 : 0) >= 5) { $(body, '.og-err').textContent = 'OUs can be nested at most 5 levels deep.'; return; }
      sel = mk(nm, t, n.id).id; changes++; draw(); };
    $(body, '#og-ou')?.addEventListener('click', () => add('ou')); $(body, '#og-ac')?.addEventListener('click', () => add('acct'));
    $(body, '#og-rm')?.addEventListener('click', () => { N[n.parent].kids = N[n.parent].kids.filter((x) => x !== n.id); sel = n.parent; delete N[n.id]; changes++; draw(); });
  };
  draw();
}

// ---------- 25. Shared responsibility model ----------
const SR_LAYERS = [
  ['Customer data', 'Classifying, backing up and choosing what to store.'], ['Identity and access (IAM)', 'Users, roles, policies, MFA, key and bucket policies.'], ['Application code', 'The code and its dependencies that you write or deploy.'],
  ['Encryption and data protection', 'Turning on and configuring encryption, TLS, key choice.'], ['Network configuration', 'Security groups, NACLs, routing, VPC endpoints, public access.'],
  ['Guest OS and patches', 'Operating system updates, hardening, antivirus.'], ['Platform, runtime and database engine', 'Runtimes, middleware, database engine versions and patches.'],
  ['Virtualization layer', 'Hypervisor (Nitro) and isolation between customers.'], ['Physical hosts and network', 'Servers, storage hardware, network devices, power.'], ['Regions, AZs and edge locations', 'Buildings, cooling, physical security, global backbone.'],
];
// C = customer, A = AWS, S = shared, N = not applicable
const SR_SVC = {
  ec2: ['Amazon EC2 (IaaS)', 'CCCCCCCAAA', ['You patch the guest OS and everything above it.', 'AWS runs the hypervisor, hardware and facilities.']],
  rds: ['Amazon RDS (managed)', 'CCCCCASAAA', ['AWS patches the OS and, in maintenance windows, the engine. You choose the version and window.', 'You manage schema, queries, users, security groups and encryption settings.', 'With RDS Custom you take more control and more responsibility.']],
  lambda: ['AWS Lambda (serverless)', 'CCCCCASAAA', ['No servers to patch. AWS maintains the OS and managed runtimes.', 'You move to supported runtime versions when old ones are deprecated, and secure your code and execution role.']],
  s3: ['Amazon S3 (abstracted)', 'CCNSSAAAAA', ['AWS operates the storage service end to end.', 'You decide who can reach the data (bucket policies, Block Public Access), whether to use SSE-KMS or client-side encryption, and versioning or replication.']],
};
function shared(body) {
  const seen = new Set();
  body.innerHTML = `<p class="lab-intro">AWS is responsible for security <i>of</i> the cloud. You are responsible for security <i>in</i> the cloud. How the line moves depends on the service.</p>
    <section class="card">${seg('Service', Object.entries(SR_SVC).map(([k, v]) => [k, v[0]]), 'ec2', 'sr-svc')}<ul class="lab-legend"><li><span class="sw sr-c"></span>You</li><li><span class="sw sr-s"></span>Shared</li><li><span class="sw sr-a"></span>AWS</li><li><span class="sw sr-n"></span>Not applicable</li></ul>
      <ol class="sr-stack" aria-label="Responsibility by layer"></ol><div class="lab-info sr-note"></div></section>
    ${factsCard('flag', 'Exam tips', ['Shared controls apply to both sides in different contexts: patch management (AWS patches the infrastructure, you patch guest OS and applications), configuration management, and awareness and training.', 'The more managed the service, the less you operate, but you always own your data, identities and access.',
      'Inherited controls come from AWS, such as physical and environmental controls. Customer-specific controls depend on your use, such as keeping data in a chosen Region.', '"Who patches the database engine on RDS?" AWS applies patches in the maintenance window; "who patches the OS on EC2?" you do.'], 'lab-traps')}`;
  const draw = (k) => {
    const [, map, notes] = SR_SVC[k];
    $(body, '.sr-stack').innerHTML = SR_LAYERS.map(([n, d], i) => { const o = map[i], lab = { C: 'You', A: 'AWS', S: 'Shared', N: 'n/a' }[o];
      return `<li class="sr-row sr-${o.toLowerCase()}"><details><summary><span>${esc(n)}</span><b>${lab}</b></summary><p class="small">${esc(d)}</p></details></li>`; }).join('');
    $(body, '.sr-note').innerHTML = `<ul class="lab-list">${notes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
    seen.add(k); if (seen.size >= 4) mark('shared', 1);
  };
  bindSeg($(body, '#sr-svc'), draw); draw('ec2');
}

// ---------- 26. Migration: the 7 Rs and migration services ----------
const SEVEN_RS = [
  ['Retire', 'Switch it off', 'The application is no longer needed or duplicated elsewhere.', 0], ['Retain', 'Keep it where it is', 'Not ready or not allowed to move yet: compliance, a recent hardware purchase, heavy dependencies.', 0],
  ['Rehost', 'Lift and shift', 'Move servers as they are to EC2 (for example with Application Migration Service). Fastest, little change, limited cloud benefit.', 1], ['Relocate', 'Move without new hardware', 'Move VMware workloads to VMware Cloud on AWS or Amazon EVS, or move instances between VPCs, Regions or accounts with no changes.', 1],
  ['Replatform', 'Lift, tinker and shift', 'Small optimizations with no core redesign: a self-managed database to RDS, an app server to Elastic Beanstalk.', 2], ['Repurchase', 'Drop and shop', 'Replace it with a SaaS product or a new licence model, for example an on-premises CRM to a hosted CRM.', 2],
  ['Refactor', 'Re-architect', 'Rebuild the application cloud-native: microservices, serverless, managed services. Most effort, most long-term benefit.', 4],
];
const MIGRATE_TREE = { start: 'what', nodes: {
  what: { q: 'What are you moving?', opts: [['Servers or virtual machines (rehost)', 'mgn'], ['A database', 'db'], ['Files or objects over the network, on a schedule', 'datasync'], ['Terabytes to petabytes with slow or no network', 'snow'], ['Partners who send files by SFTP, FTPS, FTP or AS2', 'transfer']] },
  db: { q: 'Are the source and target database engines the same?', opts: [['Yes, for example Oracle to Oracle on RDS', 'dms'], ['No, for example Oracle to Aurora PostgreSQL', 'dmssct']] },
  mgn: { svc: 'mgn', title: 'AWS Application Migration Service (MGN)', facts: ['Lift and shift: an agent replicates source servers (physical, virtual or other cloud) at block level to a low-cost staging area in AWS.', 'Launch a test instance, then cut over to EC2 with little downtime. It replaced CloudEndure Migration and Server Migration Service.'] },
  dms: { svc: 'dms', title: 'AWS Database Migration Service (DMS)', facts: ['Full load plus change data capture keeps the source running while it replicates; cut over with minimal downtime.', 'Homogeneous moves can also use native tools. A replication instance (or DMS Serverless) does the work; Multi-AZ for resiliency.'] },
  dmssct: { svc: 'dms', title: 'DMS plus Schema Conversion', facts: ['A heterogeneous move first converts the schema and code (tables, views, stored procedures) with the AWS Schema Conversion Tool or DMS Schema Conversion.', 'Then DMS moves the data and keeps syncing until cut-over.'] },
  datasync: { svc: 'datasync', title: 'AWS DataSync', facts: ['Online transfer service: an agent reads NFS, SMB, HDFS or object storage and copies to S3, EFS or FSx, on a schedule, with integrity checks and bandwidth limits.', 'Also copies between AWS storage services. Use it for ongoing syncs and one-off bulk moves over a good link.'] },
  snow: { svc: 'snowball', title: 'AWS Snow Family (Snowball Edge)', facts: ['Rugged devices you load on site and ship to AWS to import into S3; also run EC2 and Lambda at the edge.', 'Rule of thumb: pick it when the transfer would take about a week or more over your network. Availability of devices changes, so check current options (DataSync over Direct Connect is the online alternative).'] },
  transfer: { svc: 'transferfamily', title: 'AWS Transfer Family', facts: ['Managed SFTP, FTPS, FTP and AS2 endpoints that read and write S3 or EFS, with your existing users and DNS names.', 'Use it when partners must keep using file transfer clients, with no servers for you to run.'] },
} };
function migrate(body) {
  treePage(body, 'migrate', MIGRATE_TREE, `<section class="card"><h3>${icon('layers', 18)} The 7 Rs of migration (least to most effort)</h3><div class="mg-rs">${SEVEN_RS.map(([n, a, d, e]) => `<details class="mg-r"><summary><b>${n}</b><span class="muted">${a}</span><span class="mg-eff" role="img" aria-label="Effort ${e} of 4">${[1, 2, 3, 4].map((i) => `<i class="${i <= e ? 'on' : ''}"></i>`).join('')}</span></summary><p>${esc(d)}</p></details>`).join('')}</div>
    <p class="muted small">Clues: "lift and shift", "no code changes" = Rehost. "Move to managed database with minimal changes" = Replatform. "Replace with SaaS" = Repurchase. "Decompose into microservices" = Refactor. "No longer used" = Retire.</p></section>`);
}

// ---------- 27. Well-Architected pillars ----------
const WA = [
  ['Operational Excellence', 'Ops', 'cloudformation', ['Perform operations as code', 'Make frequent, small, reversible changes', 'Refine operations procedures frequently', 'Anticipate failure', 'Learn from all operational failures'], ['"least operational overhead"', '"automate deployments", "infrastructure as code"', '"monitor and respond to events"'], 'CloudFormation, CloudWatch, Systems Manager, Config'],
  ['Security', 'Sec', 'iam', ['Implement a strong identity foundation', 'Maintain traceability', 'Apply security at all layers', 'Automate security best practices', 'Protect data in transit and at rest', 'Keep people away from data', 'Prepare for security events'], ['"least privilege"', '"encrypt data at rest and in transit"', '"audit who made the API call"'], 'IAM, KMS, CloudTrail, GuardDuty, WAF'],
  ['Reliability', 'Rel', 'route53', ['Automatically recover from failure', 'Test recovery procedures', 'Scale horizontally to increase aggregate workload availability', 'Stop guessing capacity', 'Manage change in automation'], ['"highly available", "fault tolerant"', '"recover automatically", "Multi-AZ"', '"RTO and RPO"'], 'Auto Scaling, Multi-AZ RDS, Route 53, AWS Backup'],
  ['Performance Efficiency', 'Perf', 'lambda', ['Democratize advanced technologies', 'Go global in minutes', 'Use serverless architectures', 'Experiment more often', 'Consider mechanical sympathy'], ['"lowest latency", "high throughput"', '"users around the world"', '"right instance type for the workload"'], 'CloudFront, ElastiCache, Global Accelerator, EBS io2'],
  ['Cost Optimization', 'Cost', 'ec2', ['Implement cloud financial management', 'Adopt a consumption model', 'Measure overall efficiency', 'Stop spending money on undifferentiated heavy lifting', 'Analyze and attribute expenditure'], ['"most cost-effective"', '"pay only for what you use"', '"Spot", "Savings Plans", "right-size"'], 'Cost Explorer, Savings Plans, S3 lifecycle, Spot'],
  ['Sustainability', 'Sust', 's3', ['Understand your impact', 'Establish sustainability goals', 'Maximize utilization', 'Anticipate and adopt new, more efficient hardware and software offerings', 'Use managed services', 'Reduce the downstream impact of your cloud workloads'], ['"minimize environmental impact"', '"maximize utilization"', '"reduce the energy used"'], 'Graviton, Lambda, serverless, right-sizing'],
];
function wa(body) {
  const seen = new Set(); let cur = 0;
  const slice = (i) => { const a0 = i * 60 - 90, a1 = a0 + 60, R = 112, r = 38, c = [180, 128], pt = (a, rr) => [c[0] + rr * Math.cos(a * Math.PI / 180), c[1] + rr * Math.sin(a * Math.PI / 180)].map((n) => n.toFixed(1));
    const [x1, y1] = pt(a0 + 1, R), [x2, y2] = pt(a1 - 1, R), [x3, y3] = pt(a1 - 1, r), [x4, y4] = pt(a0 + 1, r), [tx, ty] = pt(a0 + 30, 78);
    return `<g class="wa-s wa-${i}" data-i="${i}" tabindex="0" role="button" aria-label="${WA[i][0]}"><path d="M${x1} ${y1}A${R} ${R} 0 0 1 ${x2} ${y2}L${x3} ${y3}A${r} ${r} 0 0 0 ${x4} ${y4}Z"/><text x="${tx}" y="${(+ty + 3).toFixed(1)}">${WA[i][1]}</text></g>`; };
  body.innerHTML = `<p class="lab-intro">Tap a pillar on the wheel to see its design principles and the exam phrases that point to it.</p>
    <section class="card"><svg class="arch wa-svg" viewBox="0 0 360 256" role="group" aria-label="Six Well-Architected pillars">${WA.map((_, i) => slice(i)).join('')}<text class="wa-c" x="180" y="126">AWS</text><text class="wa-c" x="180" y="138">WAF</text></svg>
      <div class="lab-seen muted" aria-live="polite"></div></section><section class="card wa-d" aria-live="polite"></section>`;
  const show = (i) => {
    cur = i; seen.add(i); const [n, , ic, pr, ph, sv] = WA[i];
    $$(body, '.wa-s').forEach((g) => g.classList.toggle('on', +g.dataset.i === i));
    $(body, '.wa-d').innerHTML = `<h3>${svcIcon(ic, 22)} ${esc(n)}</h3><h4>Design principles</h4><ul class="lab-list">${pr.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      <h4>Exam phrases that point here</h4><ul class="lab-list">${ph.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><h4>Typical services</h4><p>${esc(sv)}</p>`;
    $(body, '.lab-seen').textContent = `${seen.size} of 6 pillars explored`;
    if (seen.size >= 6) mark('wa', 1);
  };
  $$(body, '.wa-s').forEach((g) => { const go = () => show(+g.dataset.i); g.addEventListener('click', go); g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }); });
  $(body, '.wa-svg').insertAdjacentHTML('beforeend', `<text class="wa-hint" x="180" y="250">Tap a slice</text>`);
  show(0);
}

// ---------- 28. Kubernetes: Services and rolling updates ----------
const K8S_NODES = [['client', 'users', 45, 28, 'Client'], ['lb', 'elb', 180, 28, 'Cloud LB'], ['ing', 'apigateway', 315, 28, 'Ingress'], ['pc', 'k8s', 55, 140, 'Client pod'], ['svc', 'k8s', 180, 140, 'Service'],
  ['nd', 'ec2', 305, 140, 'Node :30080'], ['p1', 'k8s', 60, 222, 'Pod'], ['p2', 'k8s', 180, 222, 'Pod'], ['p3', 'k8s', 300, 222, 'Pod']];
const K8S_TYPES = {
  ClusterIP: { path: ['pc', 'svc', 'p*'], t: 'ClusterIP (default): a virtual IP reachable only inside the cluster. Other pods use its DNS name. Use it for internal back ends.', from: 'pc' },
  NodePort: { path: ['client', 'nd', 'svc', 'p*'], t: 'NodePort: opens the same port (30000 to 32767 by default) on every node and forwards to the Service. Simple external access for testing; you handle the nodes and IPs yourself.', from: 'client' },
  LoadBalancer: { path: ['client', 'lb', 'nd', 'svc', 'p*'], t: 'LoadBalancer: asks the cloud provider for an external load balancer that sends traffic to the nodes (it builds on NodePort and ClusterIP). One load balancer per Service.', from: 'client' },
  Ingress: { path: ['client', 'lb', 'ing', 'svc', 'p*'], t: 'Ingress: HTTP(S) routing rules (host and path) to many Services behind one entry point, with TLS. It needs an Ingress controller running in the cluster; the Gateway API is the newer successor.', from: 'client' },
};
export function rolloutSim(replicas, surge, unavail) {
  let pods = Array.from({ length: replicas }, () => ({ v: 1, ready: true })); const rows = [{ pods: pods.map((p) => ({ ...p })), note: 'Start' }]; let minReady = replicas, maxTotal = replicas;
  for (let tick = 1; tick <= 40; tick++) {
    pods.forEach((p) => { p.ready = true; });
    const n2 = pods.filter((p) => p.v === 2).length, room = replicas + surge - pods.length, add = Math.max(0, Math.min(replicas - n2, room));
    for (let i = 0; i < add; i++) pods.push({ v: 2, ready: false });
    pods.forEach((p, i) => { if (i < pods.length - add) p.ready = true; });
    const ready = pods.filter((p) => p.ready).length, kill = Math.min(Math.max(0, ready - (replicas - unavail)), pods.filter((p) => p.v === 1).length);
    for (let k = 0; k < kill; k++) pods.splice(pods.findIndex((p) => p.v === 1), 1);
    minReady = Math.min(minReady, pods.filter((p) => p.ready).length); maxTotal = Math.max(maxTotal, pods.length);
    rows.push({ pods: pods.map((p) => ({ ...p })), note: `${add ? `+${add} new` : ''}${add && kill ? ', ' : ''}${kill ? `-${kill} old` : ''}` || 'wait' });
    if (pods.length === replicas && pods.every((p) => p.v === 2 && p.ready)) break;
    if (pods.every((p) => p.v === 2) && pods.every((p) => p.ready)) break;
  }
  return { rows, minReady, maxTotal };
}
function k8s(body) {
  const st = { type: 'ClusterIP', rep: 6, surge: 1, un: 1, strat: 'rolling', seen: new Set(), n: 0 };
  body.innerHTML = `<p class="lab-intro">Two Kubernetes basics for the CKA: how a Service exposes Pods, and how a Deployment replaces Pods during an update.</p>
    <section class="card"><h3>${icon('k8s', 18)} Service types</h3>${seg('Service type', Object.keys(K8S_TYPES).map((k) => [k, k]), 'ClusterIP', 'k8-type')}
      <p class="lab-info k8-t"></p><div class="lab-diagram k8-scene"></div><div class="row"><button class="btn" id="k8-send">${icon('play', 18)} Send request</button></div><p class="small muted k8-sel"></p></section>
    <section class="card"><h3>${icon('refresh', 18)} Deployment rolling update</h3>${seg('Strategy', [['rolling', 'RollingUpdate'], ['recreate', 'Recreate']], 'rolling', 'k8-strat')}
      ${range('k8-rep', 'replicas', 1, 10, st.rep)}<div id="k8-rs">${range('k8-sur', 'maxSurge (extra Pods allowed)', 0, 5, st.surge)}${range('k8-un', 'maxUnavailable', 0, 5, st.un)}</div><p class="lab-err k8-err" role="alert"></p>
      <div class="k8-grid" role="img" aria-label="Rolling update steps"></div><div class="lab-stats k8-stats" aria-live="polite"></div>
      <ul class="lab-legend"><li><span class="sw k8-v1"></span>Old (v1)</li><li><span class="sw k8-v2"></span>New (v2) ready</li><li><span class="sw k8-st"></span>New, starting (not ready)</li></ul></section>
    ${factsCard('flag', 'Exam tips', ['kubectl set image deployment/web web=app:v2 starts a rollout; kubectl rollout status, history, undo and pause manage it.', 'Defaults: strategy RollingUpdate, maxSurge 25% (rounded up), maxUnavailable 25% (rounded down). Both cannot be 0.', 'A new Pod counts as available only after its readiness probe passes: without one, traffic can reach Pods that are not ready.',
      'A Service selects Pods by label selector and keeps an Endpoints/EndpointSlice list of ready Pods; kube-proxy programs the routing on each node.', 'Recreate stops every old Pod first: downtime, but never two versions side by side (useful for apps that cannot run two versions).'], 'lab-traps')}`;
  const scene8 = () => { const ty = K8S_TYPES[st.type], used = new Set(ty.path.map((x) => (x === 'p*' ? 'p2' : x))); used.add('p1'); used.add('p3');
    const edges = []; ty.path.forEach((x, i) => { if (i) edges.push([ty.path[i - 1], x === 'p*' ? 'p2' : x]); }); edges.push(['svc', 'p1', '', 'attach'], ['svc', 'p3', '', 'attach']);
    const el = $(body, '.k8-scene'); el.innerHTML = scene('k8', 'Service types', 262, K8S_NODES, edges, [[8, 84, 344, 168, 'Cluster', 'vpc']]);
    $$(el, '.node').forEach((g) => g.classList.toggle('dim', !used.has(g.dataset.n)));
    $(body, '.k8-t').textContent = ty.t; $(body, '.k8-sel').textContent = st.type === 'ClusterIP' ? 'The request comes from a Pod inside the cluster. An outside client has no route to a ClusterIP.' : ''; };
  let busy = false;
  async function send() {
    if (busy) return; busy = true; const svg = $(body, '.k8-scene .arch'), ty = K8S_TYPES[st.type], tgt = ['p1', 'p2', 'p3'][Math.floor(Math.random() * 3)];
    const path = ty.path.map((x) => (x === 'p*' ? tgt : x)), pos = (id) => nodeXY(K8S_NODES, id);
    await fly(svg, path.map(pos), { ms: 380, cls: 'ok' }); hot(svg, tgt); $(body, '.k8-sel').textContent = `Served by ${tgt === 'p1' ? 'Pod 1' : tgt === 'p2' ? 'Pod 2' : 'Pod 3'} (kube-proxy spreads connections across ready Pods).`;
    st.seen.add(st.type); if (st.seen.size >= 3) mark('k8s', 1); busy = false;
  }
  const grid = () => {
    $(body, '#k8-rs').hidden = st.strat !== 'rolling'; const err = $(body, '.k8-err');
    let rows, minReady, maxTotal;
    if (st.strat === 'recreate') { const p1 = Array.from({ length: st.rep }, () => ({ v: 1, ready: true })), p2 = Array.from({ length: st.rep }, () => ({ v: 2, ready: false }));
      rows = [{ pods: p1, note: 'Start' }, { pods: [], note: 'all old stopped' }, { pods: p2, note: 'new starting' }, { pods: p2.map((p) => ({ ...p, ready: true })), note: 'ready' }]; minReady = 0; maxTotal = st.rep; err.textContent = ''; }
    else if (st.surge === 0 && st.un === 0) { err.textContent = 'maxSurge and maxUnavailable cannot both be 0: the Deployment could not make progress.'; $(body, '.k8-grid').innerHTML = ''; $(body, '.k8-stats').innerHTML = ''; return; }
    else { err.textContent = ''; ({ rows, minReady, maxTotal } = rolloutSim(st.rep, st.surge, Math.min(st.un, st.rep))); }
    $(body, '.k8-grid').innerHTML = rows.map((r, i) => `<div class="k8-row"><span class="k8-n">${i}</span><span class="k8-pods">${r.pods.length ? r.pods.map((p) => `<i class="${p.v === 1 ? 'k8-v1' : p.ready ? 'k8-v2' : 'k8-st'}"></i>`).join('') : '<em class="muted small">no Pods running</em>'}</span><small class="muted">${esc(r.note)}</small></div>`).join('');
    $(body, '.k8-stats').innerHTML = `<div class="lab-stat"><b>${rows.length - 1}</b><small>Steps</small></div><div class="lab-stat ${minReady ? 'ok' : 'bad'}"><b>${minReady}</b><small>Fewest ready Pods</small></div><div class="lab-stat"><b>${maxTotal}</b><small>Most Pods at once</small></div>`;
    st.n++; if (st.n >= 4) mark('k8s', 1);
  };
  bindSeg($(body, '#k8-type'), (v) => { st.type = v; scene8(); });
  bindSeg($(body, '#k8-strat'), (v) => { st.strat = v; grid(); });
  onRange(body, 'k8-rep', String, (v) => { st.rep = v; grid(); }); onRange(body, 'k8-sur', String, (v) => { st.surge = v; grid(); }); onRange(body, 'k8-un', String, (v) => { st.un = v; grid(); });
  $(body, '#k8-send').addEventListener('click', send); scene8(); grid();
}

// ---------- 29. Cloud service translator ----------
const XL = [
  ['Compute', 'ec2', 'EC2', 'Virtual Machines', 'Compute Engine', 'Elastic Cloud Server (ECS)'], ['Compute', 'lambda', 'Lambda', 'Azure Functions', 'Cloud Run functions', 'FunctionGraph'],
  ['Compute', 'autoscaling', 'Auto Scaling groups', 'Virtual Machine Scale Sets', 'Managed instance groups', 'Auto Scaling (AS)'], ['Compute', 'eks', 'EKS', 'Azure Kubernetes Service (AKS)', 'Google Kubernetes Engine (GKE)', 'Cloud Container Engine (CCE)'],
  ['Compute', 'fargate', 'Fargate', 'Container Apps / Container Instances', 'Cloud Run', 'Cloud Container Instance (CCI)'], ['Compute', 'beanstalk', 'Elastic Beanstalk', 'App Service', 'App Engine', 'ServiceStage'],
  ['Storage', 's3', 'S3', 'Blob Storage', 'Cloud Storage', 'Object Storage Service (OBS)'], ['Storage', 'ebs', 'EBS', 'Managed Disks', 'Persistent Disk', 'Elastic Volume Service (EVS)'],
  ['Storage', 'efs', 'EFS', 'Azure Files', 'Filestore', 'Scalable File Service (SFS)'], ['Storage', 's3', 'S3 Glacier', 'Blob Archive tier', 'Archive storage class', 'OBS Archive storage class'],
  ['Storage', 'snowball', 'Snow Family', 'Data Box', 'Transfer Appliance', 'Data Express Service (DES)'], ['Storage', 'backup', 'AWS Backup', 'Azure Backup', 'Backup and DR Service', 'Cloud Backup and Recovery (CBR)'],
  ['Databases', 'rds', 'RDS', 'Azure SQL Database / Azure Database for MySQL, PostgreSQL', 'Cloud SQL', 'Relational Database Service (RDS)'], ['Databases', 'aurora', 'Aurora', 'Azure SQL Database Hyperscale', 'AlloyDB', 'GaussDB'],
  ['Databases', 'dynamodb', 'DynamoDB', 'Cosmos DB', 'Firestore / Bigtable', 'GaussDB (for NoSQL)'], ['Databases', 'redshift', 'Redshift', 'Azure Synapse Analytics', 'BigQuery', 'Data Warehouse Service (DWS)'],
  ['Databases', 'elasticache', 'ElastiCache', 'Azure Cache for Redis', 'Memorystore', 'Distributed Cache Service (DCS)'], ['Databases', 'dms', 'Database Migration Service', 'Azure Database Migration Service', 'Database Migration Service', 'Data Replication Service (DRS)'],
  ['Networking', 'vpc', 'VPC', 'Virtual Network (VNet)', 'VPC network', 'Virtual Private Cloud (VPC)'], ['Networking', 'elb', 'Elastic Load Balancing', 'Load Balancer / Application Gateway', 'Cloud Load Balancing', 'Elastic Load Balance (ELB)'],
  ['Networking', 'route53', 'Route 53', 'Azure DNS', 'Cloud DNS', 'Domain Name Service (DNS)'], ['Networking', 'cloudfront', 'CloudFront', 'Front Door / Azure CDN', 'Cloud CDN', 'Content Delivery Network (CDN)'],
  ['Networking', 'directconnect', 'Direct Connect', 'ExpressRoute', 'Cloud Interconnect', 'Direct Connect'], ['Networking', 'vpn', 'Site-to-Site VPN', 'VPN Gateway', 'Cloud VPN', 'Virtual Private Network (VPN)'],
  ['Networking', 'waf', 'Security groups and network ACLs', 'Network Security Groups', 'VPC firewall rules', 'Security Groups and network ACLs'], ['Networking', 'apigateway', 'API Gateway', 'API Management', 'API Gateway / Apigee', 'API Gateway (APIG)'],
  ['Security', 'iam', 'IAM', 'Microsoft Entra ID and Azure RBAC', 'Cloud IAM', 'Identity and Access Management (IAM)'], ['Security', 'kms', 'KMS', 'Key Vault', 'Cloud KMS', 'Key Management Service (KMS, in DEW)'],
  ['Security', 'secretsmanager', 'Secrets Manager', 'Key Vault secrets', 'Secret Manager', 'Cloud Secret Management Service (CSMS, in DEW)'], ['Security', 'waf', 'AWS WAF', 'Web Application Firewall', 'Cloud Armor', 'Web Application Firewall (WAF)'],
  ['Security', 'shield', 'Shield', 'DDoS Protection', 'Cloud Armor', 'Anti-DDoS'], ['Management', 'cloudwatch', 'CloudWatch', 'Azure Monitor', 'Cloud Monitoring', 'Cloud Eye'],
  ['Management', 'cloudtrail', 'CloudTrail', 'Activity Log', 'Cloud Audit Logs', 'Cloud Trace Service (CTS)'], ['Management', 'cloudformation', 'CloudFormation', 'ARM templates / Bicep', 'Infrastructure Manager', 'Resource Formation Service (RFS)'],
  ['Management', 'organizations', 'Organizations', 'Management groups', 'Resource Manager organization', 'Organizations'], ['Integration', 'sqs', 'SQS', 'Storage Queues / Service Bus', 'Pub/Sub', 'Distributed Message Service (DMS)'],
  ['Integration', 'sns', 'SNS', 'Event Grid / Notification Hubs', 'Pub/Sub', 'Simple Message Notification (SMN)'], ['Integration', 'eventbridge', 'EventBridge', 'Event Grid', 'Eventarc', 'Event Grid (EG)'],
  ['Integration', 'kinesis', 'Kinesis', 'Event Hubs', 'Pub/Sub and Dataflow', 'Data Ingestion Service (DIS)'],
];
const XL_V = [['aws', 'AWS'], ['azure', 'Azure'], ['gcp', 'Google Cloud'], ['hw', 'Huawei Cloud']];
function xlate(body) {
  let hl = '', used = 0;
  body.innerHTML = `<p class="lab-intro">Find the equivalent service in another cloud. Search by any name or category. Names can differ between product lines, so check the docs before an exam answer.</p>
    <section class="card"><div class="lab-search">${icon('search', 18)}<label class="sr-only" for="xl-q">Search services</label><input id="xl-q" type="search" placeholder="Search: blob, bigquery, CCE, queue..." autocomplete="off"><span class="lab-search-n muted" aria-live="polite"></span></div>
      <span class="lab-label">Highlight my cloud</span>${seg('Highlight cloud', [['', 'None'], ...XL_V], '', 'xl-hl')}
      <div class="xl-head" aria-hidden="true">${XL_V.map(([k, n]) => `<b class="xl-${k}">${n}</b>`).join('')}</div>
      <ul class="xl-list">${XL.map((r, i) => `<li class="xl-row" data-t="${esc(r.slice(0, 1).concat(r.slice(2)).join(' ').toLowerCase())}" data-c="${r[0]}"><span class="xl-ico" style="color:${CATEGORY_COLORS[SERVICES[r[1]]?.cat] || 'var(--brand)'}">${icon(r[1], 22)}</span><span class="xl-cat">${r[0]}</span>
        ${XL_V.map(([k, n], j) => `<span class="xl-cell xl-${k}"><small>${n}</small>${esc(r[2 + j])}</span>`).join('')}</li>`).join('')}</ul><p class="xl-none muted" hidden>No matching service.</p>
      <p class="muted small">Teaching aid, not an exhaustive mapping. Services overlap and differ in features. Huawei's Distributed Message Service (DMS) is not the same as AWS DMS.</p></section>`;
  const q = $(body, '#xl-q'), rows = $$(body, '.xl-row');
  const filter = () => { const t = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean); let n = 0; rows.forEach((r) => { const hit = t.every((w) => r.dataset.t.includes(w)); r.hidden = !hit; n += hit; });
    $(body, '.xl-none').hidden = n > 0; $(body, '.lab-search-n').textContent = t.length ? `${n} of ${XL.length}` : ''; if (t.length && n && ++used >= 3) mark('xlate', 1); };
  q.addEventListener('input', filter);
  bindSeg($(body, '#xl-hl'), (v) => { hl = v; $(body, '.xl-list').dataset.hl = v; used += 1; if (used >= 3) mark('xlate', 1); });
}
