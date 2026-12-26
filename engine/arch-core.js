/**
 * Architecture Tools — the shared drawing engine (window.ArchKit) for
 * /architecture/: themes, shapes, icons, connector routing, the step
 * timeline and one frame renderer.
 *
 * One idea runs through it: a diagram is a *scene*, and a scene can be
 * painted at any moment t by drawFrame(). The editor, the presenter and
 * every export (PNG, SVG, animated SVG, GIF, MP4, PowerPoint) call that one
 * function, so what is saved is what was on the screen. Nothing depends on
 * the clock: the same t gives the same picture, which is what lets a GIF
 * loop without a jump and a video be encoded faster than real time.
 *
 * Painters: canvasPainter(ctx) and svgPainter({ anim }) share one small
 * interface (path, text, image, group, flow, clip). With anim, the SVG
 * painter writes SMIL animations instead of a single moment.
 *
 * All shapes, icons and themes here were drawn for this site. No vendor
 * logos are included; a user can add their own picture to a box.
 */
(function () {
  'use strict';
  const K = window.ArchKit = window.ArchKit || {};
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  const r1 = (n) => Math.round(n * 10) / 10;
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const FONT = 'Inter, "Segoe UI", system-ui, sans-serif';
  const HEAD = 'Sora, Inter, "Segoe UI", system-ui, sans-serif';

  /* ------------------------------------------------------------------ */
  /* colour and themes                                                  */
  /* ------------------------------------------------------------------ */
  const HEX = /^#[0-9a-f]{6}$/i;
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const hex = (a) => '#' + a.map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => lerp(v, y[i], t))); };
  const lum = (h) => { const c = rgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const inkOn = (bg) => (contrast(bg, '#ffffff') >= contrast(bg, '#0c1220') ? '#ffffff' : '#0c1220');

  const COLOUR_NAMES = ['Blue', 'Teal', 'Green', 'Gold', 'Orange', 'Red', 'Violet', 'Slate'];
  const THEMES = {
    boardroom: { name: 'Boardroom', bg: '#ffffff', ink: '#14213d', muted: '#56627f', line: '#56627f', soft: 0.1, pal: ['#2457d6', '#0b7f86', '#26804a', '#a86a0c', '#c9541d', '#c22f49', '#6f45c8', '#56627f'] },
    midnight: { name: 'Midnight', bg: '#0b1020', ink: '#eef2ff', muted: '#a3aecb', line: '#8b99bd', soft: 0.17, pal: ['#6b9bff', '#2dd4cf', '#4ade80', '#f7c948', '#ff9d4d', '#ff7a8f', '#b49cff', '#94a3b8'] },
    gold: { name: 'Black & gold', bg: '#0a0a0d', ink: '#fbf6e9', muted: '#b9b09a', line: '#a89a72', soft: 0.14, pal: ['#f7c948', '#e8a020', '#ffe29a', '#d9b45b', '#ff9d2e', '#e2725b', '#c9a7ff', '#a8a296'] },
    blueprint: { name: 'Blueprint', bg: '#0f3d6b', ink: '#f4f9ff', muted: '#bcd6ee', line: '#cfe4f7', soft: 0.14, grid: '#1c4e80', pal: ['#8ecbff', '#7ff0e4', '#a6f0b4', '#ffe08a', '#ffc08a', '#ffabb8', '#d3c2ff', '#dbe7f3'] },
    paper: { name: 'Paper', bg: '#faf5ea', ink: '#2b2822', muted: '#6d6555', line: '#6d6555', soft: 0.13, pal: ['#2f5d8a', '#2a7770', '#54752c', '#96690f', '#b3532a', '#a83a43', '#74508f', '#6d6555'] },
    mono: { name: 'Mono', bg: '#ffffff', ink: '#111111', muted: '#555555', line: '#333333', soft: 0.07, pal: ['#111111', '#333333', '#444444', '#555555', '#222222', '#000000', '#3a3a3a', '#666666'] }
  };
  function theme(id, brand) {
    const t = Object.assign({}, THEMES[id] || THEMES.boardroom);
    if (HEX.test(brand || '')) { t.pal = t.pal.slice(); t.pal[0] = brand.toLowerCase(); }
    t.accent = t.pal[0];
    t.dark = lum(t.bg) < 0.3;
    return t;
  }
  const colour = (c, th) => (HEX.test(c || '') ? c : th.pal[(Number(c) || 1) - 1] || th.pal[0]);

  /* ------------------------------------------------------------------ */
  /* the key: what is changing, said in colour                          */
  /* ------------------------------------------------------------------ */
  /* A box or a line may carry `impact`, the id of a status in the key. The
     key gives every status a colour for boxes and one for lines; it travels
     with the diagram (doc.key) and is kept in the browser for the next one
     (engine/arch-impact.js). */
  const KEY0 = [['removing', 'removing', '#a6a6a6', '#8a8a8a'], ['modifying', 'modifying', '#ffd966', '#c99700'], ['introducing', 'introducing', '#f28b82', '#d9483b'], ['config', 'config change', '#9fc5f0', '#2f6fc4'], ['same', 'no change', '#ffffff', '#111111']];
  const plainId = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  /** Any stored or shared key → a clean one; nothing usable → the standard one. */
  function impactKey(raw) {
    raw = raw && typeof raw === 'object' ? raw : {}; const seen = new Set(), items = [], t = (v, n) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');
    for (const i of Array.isArray(raw.items) ? raw.items.slice(0, 12) : []) {
      if (!i || typeof i !== 'object') continue; const id = t(i.id, 40), name = t(i.name, 40); if (!id || !name || seen.has(id)) continue; seen.add(id);
      const fill = HEX.test(i.fill || '') ? i.fill.toLowerCase() : '#ffffff'; items.push({ id, name, fill, line: HEX.test(i.line || '') ? i.line.toLowerCase() : '#111111' });
    }
    return { title: t(raw.title, 60) || 'Key to impacts', items: items.length ? items : KEY0.map((k) => ({ id: k[0], name: k[1], fill: k[2], line: k[3] })), legend: raw.legend !== false, tags: raw.tags !== false, used: !!raw.used };
  }
  const statusOf = (key, id) => (id && key ? key.items.find((i) => i.id === id) : undefined);
  /** The status a word names: its id, or its name with or without spaces and hyphens. */
  const SAID = { removed: 'removing', retired: 'removing', modified: 'modifying', changed: 'modifying', introduced: 'introducing', added: 'introducing', new: 'introducing', configchanged: 'config', unchanged: 'same' };
  const statusNamed = (key, word) => { const w = plainId(word), by = (v) => key.items.find((i) => plainId(i.name) === v || plainId(i.id) === v); return w ? by(w) || (SAID[w] && by(SAID[w])) || undefined : undefined; };
  /** A line has to be seen: one too close to the background moves towards the ink. */
  const seen = (c, th) => (contrast(c, th.bg) < 1.6 ? mix(c, th.ink, 0.75) : c);
  /** A box, container or line dressed in the colours of its status (a copy), or itself. */
  function wear(o, key, th) {
    const s = statusOf(key, o.impact); if (!s || o.type === 'text') return o;
    if (o.from !== undefined) return Object.assign({}, o, { color: seen(s.line, th) });
    const tag = key.tags ? '«' + s.name + '»' : '';
    return o.type === 'group' ? Object.assign({}, o, { color: seen(s.line, th), wash: s.fill, tag }) : Object.assign({}, o, { color: s.fill, fill: 'solid', worn: true, tag });
  }

  /* ------------------------------------------------------------------ */
  /* icons: 24 × 24, stroked                                            */
  /* ------------------------------------------------------------------ */
  const C = (x, y, r) => 'M' + (x - r) + ' ' + y + 'a' + r + ' ' + r + ' 0 1 0 ' + (2 * r) + ' 0a' + r + ' ' + r + ' 0 1 0 ' + (-2 * r) + ' 0';
  const R = (x, y, w, h, r) => { r = r || 0; return 'M' + (x + r) + ' ' + y + 'h' + (w - 2 * r) + (r ? 'a' + r + ' ' + r + ' 0 0 1 ' + r + ' ' + r : '') + 'v' + (h - 2 * r) + (r ? 'a' + r + ' ' + r + ' 0 0 1 ' + (-r) + ' ' + r : '') + 'h' + (2 * r - w) + (r ? 'a' + r + ' ' + r + ' 0 0 1 ' + (-r) + ' ' + (-r) : '') + 'v' + (2 * r - h) + (r ? 'a' + r + ' ' + r + ' 0 0 1 ' + r + ' ' + (-r) : '') + 'z'; };
  /* name: [group, path, words the search and the auto-icon rule match] */
  const ICONS = {
    user: ['People', C(12, 8, 3.6) + 'M4.8 20c.6-4 3.4-6 7.2-6s6.6 2 7.2 6', 'user person customer actor client buyer visitor patient student'],
    users: ['People', C(9, 8.5, 3.1) + 'M2.8 19.5c.5-3.6 2.9-5.4 6.2-5.4s5.7 1.8 6.2 5.4M15.6 5.7a3.1 3.1 0 0 1 0 5.7M17.6 14.6c2 .7 3.2 2.3 3.6 4.9', 'users team people customers staff group employees'],
    support: ['People', 'M4.5 14v-2a7.5 7.5 0 0 1 15 0v2M4.5 13.2h2.6v5H5.6a1.1 1.1 0 0 1-1.1-1.1zM19.5 13.2h-2.6v5h1.5a1.1 1.1 0 0 0 1.1-1.1zM18.4 18.2c0 1.8-2 2.6-4.6 2.6', 'support agent call centre helpdesk service desk'],
    browser: ['Clients', R(3, 4.5, 18, 15, 2) + 'M3 9h18M6 6.8h.01M8.5 6.8h.01', 'browser web app website frontend spa portal ui'],
    mobile: ['Clients', R(7, 2.8, 10, 18.4, 2.2) + 'M10.8 18.4h2.4', 'mobile phone app ios android'],
    desktop: ['Clients', R(3, 4, 18, 12, 1.8) + 'M9 20h6M12 16v4', 'desktop computer workstation pc laptop'],
    pos: ['Clients', R(5, 3, 14, 8, 1.6) + 'M5 14h14l1.4 6.2H3.6zM9 17h.01M12 17h.01M15 17h.01', 'pos till terminal kiosk checkout'],
    server: ['Compute', R(3.5, 4, 17, 7, 1.6) + R(3.5, 13, 17, 7, 1.6) + 'M7 7.5h.01M7 16.5h.01M11 7.5h6M11 16.5h6', 'server service host vm backend machine instance'],
    container: ['Compute', 'M12 2.8l8.2 4.6v9.2L12 21.2l-8.2-4.6V7.4zM3.9 7.5l8.1 4.6 8.1-4.6M12 12.1v9', 'container docker pod image package microservice'],
    cluster: ['Compute', C(12, 12, 2.6) + C(12, 4.4, 1.7) + C(12, 19.6, 1.7) + C(5.2, 8.2, 1.7) + C(18.8, 8.2, 1.7) + C(5.2, 15.8, 1.7) + C(18.8, 15.8, 1.7) + 'M12 6.1v3.3M12 14.6v3.3M6.7 9l3 1.7M17.3 9l-3 1.7M6.7 15l3-1.7M17.3 15l-3-1.7', 'cluster kubernetes orchestration nodes k8s'],
    function: ['Compute', 'M8 4.2c3 0 3.4 1.6 4.2 4.2l3.1 9c.5 1.5 1.2 2.2 2.7 2.2M12.3 10.8L6.6 19.8', 'function lambda serverless faas'],
    cloud: ['Compute', 'M7.2 18.8a4.4 4.4 0 0 1-.5-8.8 5.8 5.8 0 0 1 11.1 1.2 3.9 3.9 0 0 1-.6 7.6z', 'cloud saas hosted provider'],
    api: ['Integration', 'M8 5.2c-2.4 0-2.9 1-2.9 2.9 0 2.2 0 3.3-1.9 3.9 1.9.6 1.9 1.700 1.9 3.900 0 1.900.5 2.900 2.900 2.900M16 5.200c2.400 0 2.900 1 2.900 2.900 0 2.200 0 3.300 1.900 3.900-1.900.6-1.900 1.700-1.900 3.900 0 1.900-.5 2.900-2.900 2.900M9 12h.01M12 12h.01M15 12h.01', 'api rest graphql endpoint interface'],
    gateway: ['Integration', 'M4 20V9l8-5.500 8 5.500v11M4 20h16M9 20v-6.500a3 3 0 0 1 6 0V20', 'gateway ingress entry apigateway bff'],
    balancer: ['Integration', C(12, 5, 2.2) + C(5, 18.500, 2.200) + C(12, 18.500, 2.200) + C(19, 18.500, 2.200) + 'M12 7.200v9.100M12 11.500H5v4.800M12 11.500h7v4.800', 'load balancer traffic manager reverse proxy'],
    queue: ['Integration', R(3, 7, 18, 10, 2) + 'M7.500 7v10M12 7v10M16.500 7v10', 'queue message broker sqs mq rabbitmq jobs'],
    stream: ['Integration', 'M3 7.500c3 0 3 2.500 6 2.500s3-2.500 6-2.500 3 2.500 6 2.500M3 14c3 0 3 2.500 6 2.500s3-2.500 6-2.500 3 2.500 6 2.500', 'stream event kafka bus pubsub topic events'],
    webhook: ['Integration', C(12, 6.800, 2.600) + C(6, 17, 2.600) + C(18, 17, 2.600) + 'M10.800 9.100L7.300 14.800M8.600 17h6.800M13.200 9.100l3.500 5.700', 'webhook callback hook'],
    pipeline: ['Integration', C(5, 12, 2.200) + C(12, 12, 2.200) + C(19, 12, 2.200) + 'M7.200 12h2.600M14.200 12h2.600', 'pipeline etl workflow integration cicd build deploy'],
    sync: ['Integration', 'M4.500 10.500a7.700 7.700 0 0 1 13.800-3.200M19 4v4h-4M19.500 13.500a7.700 7.700 0 0 1-13.800 3.200M5 20v-4h4', 'sync replicate retry refresh batch'],
    database: ['Data', 'M4.500 6c0-1.700 3.300-3 7.500-3s7.500 1.300 7.500 3-3.300 3-7.500 3-7.500-1.300-7.500-3zM4.500 6v12c0 1.700 3.300 3 7.500 3s7.500-1.300 7.500-3V6M4.500 12c0 1.700 3.300 3 7.500 3s7.500-1.300 7.500-3', 'database db sql postgres mysql oracle store dynamo mongo ledger'],
    warehouse: ['Data', 'M3 20V9.500L12 4l9 5.500V20zM7 20v-7h10v7M7 16.500h10', 'warehouse data lake lakehouse snowflake inventory stock'],
    cache: ['Data', R(3.500, 5, 17, 14, 2) + 'M13 7.500L9 12.600h5.600L11 16.800', 'cache redis memory memcached'],
    bucket: ['Data', 'M4 6.500h16l-1.800 12.700a1.600 1.600 0 0 1-1.600 1.300H7.400a1.600 1.600 0 0 1-1.600-1.300zM4 6.500c0-1.500 3.600-2.700 8-2.700s8 1.200 8 2.700M9 12h6', 'storage bucket object blob s3 files archive backup'],
    file: ['Data', 'M6 3h8l4.500 4.500V21H6zM14 3v4.500h4.500M9 12.500h6.500M9 16h6.500', 'file document report form record invoice'],
    chart: ['Data', 'M4 4v16h16M8 16v-4M12 16V8M16 16v-6', 'chart analytics bi dashboard metrics reporting kpi insight'],
    search: ['Data', C(10.500, 10.500, 6) + 'M15 15l5.500 5.500', 'search index elastic lookup find'],
    shield: ['Security', 'M12 3l7.500 2.700v5.600c0 4.600-3 7.900-7.500 9.700-4.500-1.800-7.500-5.100-7.500-9.700V5.700zM8.700 12l2.400 2.400 4.300-4.600', 'shield security waf protect compliance fraud risk'],
    lock: ['Security', R(5, 10.500, 14, 10, 2) + 'M8 10.500V7.600a4 4 0 0 1 8 0v2.900M12 14.500v2.200', 'lock auth login encryption secret vault'],
    key: ['Security', C(8, 15.500, 4) + 'M11 12.700L19.500 4.200M16 7.700l2.700 2.700M13.700 10l1.800 1.800', 'key identity token sso oauth iam credential idp'],
    firewall: ['Security', R(3.500, 5, 17, 14, 1) + 'M3.500 9.700h17M3.500 14.300h17M9 5v4.700M15 5v4.700M12 9.700v4.600M9 14.300V19M15 14.300V19', 'firewall perimeter dmz nsg'],
    globe: ['Network', C(12, 12, 8.800) + 'M3.200 12h17.600M12 3.200c5 5 5 12.600 0 17.600M12 3.200c-5 5-5 12.600 0 17.600', 'internet globe web dns public world domain'],
    cdn: ['Network', C(12, 12, 4) + 'M12 3v5M12 16v5M3 12h5M16 12h5M5.600 5.600l3.500 3.500M14.900 14.900l3.500 3.500M18.400 5.600l-3.500 3.500M9.100 14.900l-3.500 3.500', 'cdn edge cloudfront front door'],
    router: ['Network', R(3, 13, 18, 6.500, 1.800) + 'M7 16.200h.01M10.500 16.200h.01M8 13V9.500M16 13V9.500M12.500 6.700a5 5 0 0 1 7 0M4.500 6.700a5 5 0 0 1 7 0', 'router switch network vpn vpc subnet wifi'],
    sensor: ['Network', C(12, 12, 2.200) + 'M8 16a5.700 5.700 0 0 1 0-8M16 8a5.700 5.700 0 0 1 0 8M5.300 18.700a9.500 9.500 0 0 1 0-13.400M18.700 5.300a9.500 9.500 0 0 1 0 13.400', 'sensor iot device signal beacon telemetry'],
    monitor: ['Operations', 'M3 12.500h4l2.500-7 4.500 13 2.500-6H21', 'monitor observability health log logs apm trace alerting'],
    bell: ['Operations', 'M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15zM10 21h4', 'bell notification alert push reminder notify'],
    mail: ['Operations', R(3, 5.500, 18, 13, 2) + 'M3.500 7l8.500 6.500L20.500 7', 'mail email smtp letter message inbox'],
    chat: ['Operations', 'M4 5h16v11h-8.500L7 20v-4H4zM8 9.200h8M8 12.200h5', 'chat bot conversation sms whatsapp slack comment'],
    clock: ['Operations', C(12, 12, 8.500) + 'M12 7v5.200l3.500 2', 'clock schedule cron timer wait delay sla'],
    gear: ['Operations', C(12, 12, 3) + 'M12 3.200v3M12 17.800v3M3.200 12h3M17.800 12h3M5.800 5.800l2.100 2.100M16.100 16.100l2.100 2.100M18.200 5.800l-2.100 2.100M7.900 16.100l-2.100 2.100' + C(12, 12, 6), 'settings engine rules config process processing automation worker'],
    code: ['Operations', 'M8.500 7L3.500 12l5 5M15.500 7l5 5-5 5M13.700 4.500l-3.400 15', 'code developer repo source script sdk'],
    branch: ['Operations', C(6.500, 5.500, 2.200) + C(6.500, 18.500, 2.200) + C(17.500, 8, 2.200) + 'M6.500 7.700v8.600M17.500 10.200c0 4-5 4.300-11 4.300', 'branch git version release'],
    ai: ['AI', 'M12 3.500l1.900 5.600 5.600 1.900-5.600 1.900L12 18.500l-1.900-5.600L4.500 11l5.600-1.900zM18.500 16l.8 2.200 2.200.8-2.200.8-.8 2.200-.8-2.200-2.200-.8 2.200-.8z', 'ai llm genai gpt claude agent assistant copilot prompt'],
    chip: ['AI', R(6.500, 6.500, 11, 11, 1.600) + R(10, 10, 4, 4) + 'M9.500 6.500V3.200M14.500 6.500V3.200M9.500 20.800v-3.300M14.500 20.800v-3.300M6.500 9.500H3.200M6.500 14.500H3.200M20.800 9.500h-3.300M20.800 14.500h-3.300', 'chip model ml machine learning gpu inference training'],
    vector: ['AI', C(6, 18, 1.700) + C(6.500, 6.500, 1.700) + C(17.500, 5.500, 1.700) + C(18, 17, 1.700) + C(12, 12, 2) + 'M7.800 7.700l2.700 2.700M16.200 6.900l-2.800 3.500M16.600 15.900l-3-2.600M7.300 16.700l3-3.200', 'vector embedding knowledge graph rag retrieval'],
    building: ['Business', R(5, 3, 14, 18, 1) + 'M9 7h.01M12 7h.01M15 7h.01M9 11h.01M12 11h.01M15 11h.01M10 21v-5h4v5', 'building company office enterprise partner supplier vendor organisation'],
    bank: ['Business', 'M3.500 9.500L12 4l8.500 5.500zM5.500 9.500V17M10 9.500V17M14 9.500V17M18.500 9.500V17M3.500 20h17M4.500 17h15', 'bank finance acquirer treasury government'],
    card: ['Business', R(2.800, 5.500, 18.400, 13, 2) + 'M2.800 9.800h18.400M6.500 14.800h4', 'card payment pay stripe billing psp'],
    money: ['Business', C(12, 12, 8.500) + 'M15 8.500c-.6-1-1.600-1.500-3-1.500-1.700 0-3 .9-3 2.400 0 3.400 6.200 1.600 6.200 5 0 1.600-1.400 2.600-3.200 2.600-1.600 0-2.700-.6-3.300-1.700M12 5.500V7M12 17v1.500', 'money cost revenue price budget refund'],
    cart: ['Business', 'M3 4h2.500l2.300 11h10l2-8H6.300' + C(9.500, 19, 1.300) + C(16.500, 19, 1.300), 'cart order shop ecommerce basket sales store'],
    truck: ['Business', 'M2.500 6h11v10h-11zM13.500 9.500h4l3.500 3.500v3h-7.500' + C(7, 17.500, 1.900) + C(17, 17.500, 1.900), 'truck delivery shipping logistics courier dispatch fulfilment'],
    factory: ['Business', 'M3 20.500V10l5.500 3.500V10l5.500 3.500V4h4l1 16.500zM7 17h.01M11 17h.01M15 17h.01', 'factory manufacturing plant production legacy mainframe'],
    target: ['Business', C(12, 12, 8.500) + C(12, 12, 4.500) + 'M12 12h.01', 'target goal objective strategy outcome okr'],
    idea: ['Business', 'M9 17.500c-.2-2-3-3.400-3-7a6 6 0 0 1 12 0c0 3.600-2.800 5-3 7zM9.500 20.500h5', 'idea insight innovation discovery design'],
    flag: ['Business', 'M5.500 21V4h12l-2.500 4.200 2.500 4.300h-12', 'flag milestone launch go live phase'],
    approve: ['Business', 'M6 3h12v18H6zM9 12.200l2.200 2.300 4-4.500M9.500 6.500h5', 'approve approval review sign contract check checklist validate'],
    handshake: ['Business', 'M2.500 8l4-2.500 5 1.500 5.500-1.500 4.500 2.500v7l-2.500 1-6 4-7.500-4-3-1zM11.500 7L8.500 10.500c1 1.500 2.600 1.300 4-.3l5.500 5', 'handshake partner agreement deal crm']
  };
  const iconPath = (id) => (ICONS[id] ? ICONS[id][1] : null);
  /** The icon a label suggests ("Orders DB" → database), or null. */
  function guessIcon(text) {
    const words = String(text || '').toLowerCase().replace(/([a-z])([A-Z])/g, '$1 $2').split(/[^a-z0-9]+/).filter(Boolean);
    let best = null, score = 0;
    for (const [id, v] of Object.entries(ICONS)) {
      const list = v[2].split(' ');
      words.forEach((w, i) => {
        const at = list.indexOf(w) >= 0 ? list.indexOf(w) : list.indexOf(w.replace(/s$/, ''));
        if (at < 0 || w.length < 2) return;
        /* the last word of a name says what it is ("payment service"), but generic words lose to specific ones */
        const generic = /^(service|provider|store|app|system|web|process|data|message|check|client|web|order|orders)$/.test(w) ? 1.2 : 2;
        const s = generic + i * 0.12 - at * 0.02;
        if (s > score) { score = s; best = id; }
      });
    }
    return best;
  }

  /* ------------------------------------------------------------------ */
  /* text                                                               */
  /* ------------------------------------------------------------------ */
  let mctx = null;
  const widths = new Map();
  function measure(text, size, weight, head) {
    const key = (head ? 'h' : 'b') + weight + '|' + text;
    let w = widths.get(key);
    if (w === undefined) {
      if (!mctx) mctx = document.createElement('canvas').getContext('2d');
      mctx.font = weight + ' 100px ' + (head ? HEAD : FONT);
      w = mctx.measureText(text).width / 100;
      if (widths.size > 6000) widths.clear();
      widths.set(key, w);
    }
    return w * size;
  }
  function wrap(text, max, size, weight, head) {
    const out = [];
    for (const para of String(text || '').split('\n')) {
      let line = '';
      for (let word of para.split(/\s+/)) {
        if (!word) continue;
        const next = line ? line + ' ' + word : word;
        if (measure(next, size, weight, head) <= max || !line) {
          if (!line && measure(word, size, weight, head) > max) {
            /* one word wider than the box: break it */
            let part = '';
            for (const ch of word) { if (part && measure(part + ch, size, weight, head) > max) { out.push(part); part = ch; } else part += ch; }
            line = part;
          } else line = next;
        } else { out.push(line); line = word; if (measure(word, size, weight, head) > max) { let part = ''; for (const ch of word) { if (part && measure(part + ch, size, weight, head) > max) { out.push(part); part = ch; } else part += ch; } line = part; } }
      }
      out.push(line);
    }
    return out.length === 1 && !out[0] ? [] : out;
  }
  /** Ask for the site's fonts before the first real measurement, then forget the fallbacks' widths. */
  let fonts = null;
  function ready() {
    if (!fonts) {
      const f = document.fonts;
      fonts = f && f.load ? Promise.all(['400 16px Inter', '600 16px Inter', '700 16px Sora', '800 16px Sora'].map((s) => f.load(s).catch(() => 0))).then(() => { widths.clear(); }) : Promise.resolve();
    }
    return fonts;
  }

  /* ------------------------------------------------------------------ */
  /* painters                                                           */
  /* ------------------------------------------------------------------ */
  const p2d = new Map();
  function pathOf(d) { let p = p2d.get(d); if (!p) { if (p2d.size > 3000) p2d.clear(); p = new Path2D(d); p2d.set(d, p); } return p; }

  function canvasPainter(ctx) {
    return {
      kind: 'canvas', ctx,
      group(a, tf, fn) {
        ctx.save();
        if (a < 1) ctx.globalAlpha *= clamp(a, 0, 1);
        if (tf) { if (tf.s !== undefined && tf.s !== 1) { ctx.translate(tf.cx, tf.cy); ctx.scale(tf.s, tf.s); ctx.translate(-tf.cx, -tf.cy); } if (tf.x || tf.y) ctx.translate(tf.x || 0, tf.y || 0); }
        fn(); ctx.restore();
      },
      view(x, y, s, clip, fn) {
        ctx.save();
        if (clip) { ctx.beginPath(); ctx.rect(clip.x, clip.y, clip.w, clip.h); ctx.clip(); }
        ctx.translate(x, y); ctx.scale(s, s); fn(); ctx.restore();
      },
      path(d, o) {
        const p = pathOf(d);
        if (o.fill) {
          if (o.shadow) { ctx.save(); ctx.shadowColor = o.shadow; ctx.shadowBlur = 14 * (ctx.getTransform().a || 1); ctx.shadowOffsetY = 4 * (ctx.getTransform().a || 1); }
          const ga = ctx.globalAlpha; if (o.plate && ga > 0.1) ctx.globalAlpha = 1;   /* a label's plate hides the line even when dimmed */
          ctx.fillStyle = o.fill; ctx.fill(p); ctx.globalAlpha = ga;
          if (o.shadow) ctx.restore();
        }
        if (o.stroke) {
          ctx.strokeStyle = o.stroke; ctx.lineWidth = o.width || 1.5; ctx.lineCap = o.cap || 'round'; ctx.lineJoin = 'round';
          ctx.setLineDash(o.dash || []); ctx.lineDashOffset = o.offset || 0; ctx.stroke(p); ctx.setLineDash([]);
        }
      },
      icon(d, x, y, size, stroke, width) {
        ctx.save(); ctx.translate(x, y); ctx.scale(size / 24, size / 24);
        ctx.strokeStyle = stroke; ctx.lineWidth = width || 1.7; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.setLineDash([]); ctx.stroke(pathOf(d)); ctx.restore();
      },
      text(s, x, y, o) {
        ctx.font = (o.italic ? 'italic ' : '') + (o.weight || 400) + ' ' + o.size + 'px ' + (o.head ? HEAD : FONT);
        ctx.textAlign = o.align || 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = o.fill;
        ctx.fillText(s, x, y + o.size * 0.35);
      },
      image(im, x, y, w, h) { if (im && im.el && im.el.complete && im.el.naturalWidth) { const s = Math.min(w / im.el.naturalWidth, h / im.el.naturalHeight), iw = im.el.naturalWidth * s, ih = im.el.naturalHeight * s; ctx.drawImage(im.el, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih); } },
      flow(f, time) { paintFlow(this, f, time); }
    };
  }

  /* Writes an SVG document. With anim, groups that change over the timeline
     carry <animate> on opacity and flows carry <animateMotion>. */
  function svgPainter(o) {
    o = o || {};
    const out = [];
    const n = (v) => String(Math.round(v * 100) / 100);
    let clips = 0;
    return {
      kind: 'svg', anim: o.anim || null, out,
      group(a, tf, fn, sampler) {
        let extra = '', attr = '';
        if (o.anim && sampler) {
          const k = keyframes(sampler, o.anim.dur);
          if (k.flat) { if (k.v <= 0.001) return; if (k.v < 1) attr = ' opacity="' + n(k.v) + '"'; }
          else { attr = ' opacity="' + n(k.values[0]) + '"'; extra = '<animate attributeName="opacity" dur="' + n(o.anim.dur) + 's" repeatCount="indefinite" values="' + k.values.map(n).join(';') + '" keyTimes="' + k.times.map((t) => String(Math.round(t * 1e4) / 1e4)).join(';') + '"/>'; }
        } else if (a < 1) attr = ' opacity="' + n(a) + '"';
        if (tf && !o.anim && (tf.x || tf.y || (tf.s !== undefined && tf.s !== 1))) {
          const s = tf.s === undefined ? 1 : tf.s;
          attr += ' transform="translate(' + n((tf.x || 0) + (tf.cx || 0) * (1 - s)) + ' ' + n((tf.y || 0) + (tf.cy || 0) * (1 - s)) + ') scale(' + n(s) + ')"';
        }
        out.push('<g' + attr + '>' + extra); fn(); out.push('</g>');
      },
      view(x, y, s, clip, fn) {
        if (clip) { const id = 'c' + (++clips); out.push('<clipPath id="' + id + '"><rect x="' + n(clip.x) + '" y="' + n(clip.y) + '" width="' + n(clip.w) + '" height="' + n(clip.h) + '"/></clipPath><g clip-path="url(#' + id + ')">'); }
        out.push('<g transform="translate(' + n(x) + ' ' + n(y) + ') scale(' + String(Math.round(s * 1e4) / 1e4) + ')">'); fn(); out.push('</g>' + (clip ? '</g>' : ''));
      },
      path(d, p) {
        out.push('<path d="' + d + '" fill="' + (p.fill || 'none') + '"' + (p.stroke ? ' stroke="' + p.stroke + '" stroke-width="' + n(p.width || 1.5) + '" stroke-linecap="' + (p.cap || 'round') + '" stroke-linejoin="round"' + (p.dash && p.dash.length ? ' stroke-dasharray="' + p.dash.map(n).join(' ') + '"' : '') + (p.offset ? ' stroke-dashoffset="' + n(p.offset) + '"' : '') : '') + (p.shadow ? ' filter="url(#sh)"' : '') + '/>');
      },
      icon(d, x, y, size, stroke, width) {
        out.push('<path d="' + d + '" transform="translate(' + n(x) + ' ' + n(y) + ') scale(' + String(Math.round(size / 24 * 1e4) / 1e4) + ')" fill="none" stroke="' + stroke + '" stroke-width="' + n(width || 1.7) + '" stroke-linecap="round" stroke-linejoin="round"/>');
      },
      text(s, x, y, p) {
        out.push('<text x="' + n(x) + '" y="' + n(y + p.size * 0.35) + '" font-family="' + esc(p.head ? HEAD : FONT).replace(/&quot;/g, "'") + '" font-size="' + n(p.size) + '" font-weight="' + (p.weight || 400) + '"' + (p.italic ? ' font-style="italic"' : '') + ' text-anchor="' + ({ left: 'start', right: 'end' }[p.align] || 'middle') + '" fill="' + p.fill + '">' + esc(s) + '</text>');
      },
      image(im, x, y, w, h) { if (im && im.src) out.push('<image href="' + esc(im.src) + '" x="' + n(x) + '" y="' + n(y) + '" width="' + n(w) + '" height="' + n(h) + '" preserveAspectRatio="xMidYMid meet"/>'); },
      flow(f, time) {
        if (!o.anim) return paintFlow(this, f, time);
        const g = f.geo, dur = (f.T / f.cycles), W = f.width;
        const both = f.rev === 2 ? [1, -1] : [f.rev ? -1 : 1];
        for (const dir of both) {
          if (f.type === 'dash') {
            out.push('<path d="' + g.d + '" fill="none" stroke="' + f.color + '" stroke-width="' + n(W + 1) + '" stroke-linecap="round" stroke-dasharray="8 12"><animate attributeName="stroke-dashoffset" from="' + (dir > 0 ? 20 * f.k : 0) + '" to="' + (dir > 0 ? 0 : 20 * f.k) + '" dur="' + n(dur) + 's" repeatCount="indefinite"/></path>');
            continue;
          }
          for (let i = 0; i < f.k; i++) {
            const begin = '-' + n(dur * i / f.k) + 's';
            const move = '<animateMotion dur="' + n(dur) + 's" begin="' + begin + '" repeatCount="indefinite" path="' + g.d + '"' + (dir < 0 ? ' keyPoints="1;0" keyTimes="0;1" calcMode="linear"' : '') + (f.type === 'packet' ? ' rotate="auto"' : '') + '/>';
            if (f.type === 'packet') out.push('<path d="' + R(-7, -5, 14, 10, 2.500) + '" fill="' + f.color + '" stroke="' + f.halo + '" stroke-width="1.500">' + move + '</path>');
            else out.push('<circle r="' + n(f.type === 'pulse' ? W + 3 : W + 1.600) + '" fill="' + f.color + '">' + move + '</circle>');
          }
        }
      },
      done(w, h, W, H, title) {
        return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + n(w) + ' ' + n(h) + '" width="' + Math.round(W || w) + '" height="' + Math.round(H || h) + '" role="img" aria-label="' + esc(title || 'Diagram') + '"><title>' + esc(title || 'Diagram') + '</title>' +
          '<defs><filter id="sh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="#0c1220" flood-opacity="0.16"/></filter></defs>' + out.join('') + '</svg>\n';
      }
    };
  }
  /** Sample f over [0, dur] and keep the moments where its slope changes. */
  function keyframes(f, dur) {
    const N = Math.max(20, Math.min(1200, Math.round(dur * 20)));
    const v = []; for (let i = 0; i <= N; i++) v.push(clamp(f(Math.min(dur * i / N, dur - 1e-4)), 0, 1));
    if (v.every((x) => Math.abs(x - v[0]) < 0.004)) return { flat: true, v: v[0] };
    const times = [0], values = [v[0]];
    for (let i = 1; i < N; i++) if (Math.abs((v[i + 1] - v[i]) - (v[i] - v[i - 1])) > 0.02) { times.push(i / N); values.push(v[i]); }
    times.push(1); values.push(v[N]);
    return { times, values };
  }

  /* ------------------------------------------------------------------ */
  /* things moving along a connector                                    */
  /* ------------------------------------------------------------------ */
  const FLOWS = [['dots', 'Moving dots'], ['dash', 'Marching dashes'], ['packet', 'Data packet'], ['pulse', 'Glowing pulse'], ['none', 'Still']];
  /** Whole cycles per loop, so the last frame runs into the first. */
  function flowOf(geo, o, T) {
    const type = o.type, speed = 90 * (o.speed || 1);
    const k = type === 'dots' ? Math.max(1, Math.round(geo.len / 64)) : type === 'dash' ? Math.max(1, Math.round(geo.len / 20)) : Math.max(1, Math.round(geo.len / 420));
    let cycles = Math.max(1, Math.round(speed * T / Math.max(40, geo.len)));
    /* dots repeat every 1/k of the line, but a whole trip keeps the SVG simple */
    return { geo, type, k, cycles, T, rev: o.rev || 0, color: o.color, halo: o.halo, width: o.width || 2 };
  }
  function paintFlow(p, f, time) {
    const g = f.geo, base = ((time / f.T) * f.cycles) % 1, W = f.width;
    const dirs = f.rev === 2 ? [1, -1] : [f.rev ? -1 : 1];
    for (const dir of dirs) {
      if (f.type === 'dash') { p.path(g.d, { stroke: f.color, width: W + 1, dash: [8, 12], offset: -dir * base * f.k * 20 }); continue; }
      for (let i = 0; i < f.k; i++) {
        let u = (base + i / f.k) % 1; if (dir < 0) u = 1 - u;
        const q = at(g, u);
        if (f.type === 'packet') {
          const cs = Math.cos(q.a) * 7, sn = Math.sin(q.a) * 7, px = -Math.sin(q.a) * 5, py = Math.cos(q.a) * 5;
          p.path('M' + r1(q.x - cs - px) + ' ' + r1(q.y - sn - py) + 'L' + r1(q.x + cs - px) + ' ' + r1(q.y + sn - py) + 'L' + r1(q.x + cs + px) + ' ' + r1(q.y + sn + py) + 'L' + r1(q.x - cs + px) + ' ' + r1(q.y - sn + py) + 'z', { fill: f.color, stroke: f.halo, width: 1.5 });
        } else if (f.type === 'pulse') {
          for (let j = 8; j >= 0; j--) {
            const v = u - dir * j * 9 / g.len; if (v < 0 || v > 1) continue;
            const c = at(g, v), rad = (W + 3) * (1 - j / 11);
            p.group(j ? 0.5 * (1 - j / 9) : 1, null, () => p.path(circle(c.x, c.y, rad), { fill: f.color }));
          }
        } else p.path(circle(q.x, q.y, W + 1.6), { fill: f.color });
      }
    }
  }
  const circle = (x, y, r) => 'M' + r1(x - r) + ' ' + r1(y) + 'a' + r1(r) + ' ' + r1(r) + ' 0 1 0 ' + r1(2 * r) + ' 0a' + r1(r) + ' ' + r1(r) + ' 0 1 0 ' + r1(-2 * r) + ' 0z';

  /* ------------------------------------------------------------------ */
  /* geometry of a line                                                 */
  /* ------------------------------------------------------------------ */
  /** From corner points (rounded by r) to { d, pts, acc, len }. */
  function polyline(points, r) {
    const P = points.filter((p, i) => !i || Math.abs(p[0] - points[i - 1][0]) + Math.abs(p[1] - points[i - 1][1]) > 0.5);
    let d = 'M' + r1(P[0][0]) + ' ' + r1(P[0][1]);
    const pts = [P[0]];
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i], c = P[i + 1];
      if (c && r) {
        const ab = Math.hypot(b[0] - a[0], b[1] - a[1]), bc = Math.hypot(c[0] - b[0], c[1] - b[1]), q = Math.min(r, ab / 2, bc / 2);
        const s = [b[0] - (b[0] - a[0]) * q / ab, b[1] - (b[1] - a[1]) * q / ab], e = [b[0] + (c[0] - b[0]) * q / bc, b[1] + (c[1] - b[1]) * q / bc];
        d += 'L' + r1(s[0]) + ' ' + r1(s[1]) + 'Q' + r1(b[0]) + ' ' + r1(b[1]) + ' ' + r1(e[0]) + ' ' + r1(e[1]);
        for (let j = 0; j <= 5; j++) { const t = j / 5, m = 1 - t; pts.push([m * m * s[0] + 2 * m * t * b[0] + t * t * e[0], m * m * s[1] + 2 * m * t * b[1] + t * t * e[1]]); }
      } else { d += 'L' + r1(b[0]) + ' ' + r1(b[1]); pts.push(b); }
    }
    return finish({ d, pts, corners: P });
  }
  function bezier(a, b, c, e) {
    const pts = [];
    for (let i = 0; i <= 40; i++) { const t = i / 40, m = 1 - t; pts.push([0, 1].map((k) => m * m * m * a[k] + 3 * m * m * t * b[k] + 3 * m * t * t * c[k] + t * t * t * e[k])); }
    return finish({ d: 'M' + r1(a[0]) + ' ' + r1(a[1]) + 'C' + [b, c, e].map((p) => r1(p[0]) + ' ' + r1(p[1])).join(' '), pts });
  }
  function finish(g) {
    g.acc = [0];
    for (let i = 1; i < g.pts.length; i++) g.acc.push(g.acc[i - 1] + Math.hypot(g.pts[i][0] - g.pts[i - 1][0], g.pts[i][1] - g.pts[i - 1][1]));
    g.len = Math.max(1, g.acc[g.acc.length - 1]);
    return g;
  }
  function at(g, u) {
    const L = clamp(u, 0, 1) * g.len;
    let i = 1; while (i < g.acc.length - 1 && g.acc[i] < L) i++;
    const a = g.pts[i - 1], b = g.pts[i] || a, seg = (g.acc[i] - g.acc[i - 1]) || 1, t = (L - g.acc[i - 1]) / seg;
    return { x: lerp(a[0], b[0], t), y: lerp(a[1], b[1], t), a: Math.atan2(b[1] - a[1], b[0] - a[0]) };
  }
  /** The first u of a line, as a path. */
  function part(g, u) {
    if (u >= 1) return g.d;
    const L = u * g.len; let d = 'M' + r1(g.pts[0][0]) + ' ' + r1(g.pts[0][1]);
    for (let i = 1; i < g.pts.length && g.acc[i] < L; i++) d += 'L' + r1(g.pts[i][0]) + ' ' + r1(g.pts[i][1]);
    const e = at(g, u); return d + 'L' + r1(e.x) + ' ' + r1(e.y);
  }
  function distTo(g, x, y) {
    let best = 1e9;
    for (let i = 1; i < g.pts.length; i++) {
      const [ax, ay] = g.pts[i - 1], [bx, by] = g.pts[i], dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
      const t = l ? clamp(((x - ax) * dx + (y - ay) * dy) / l, 0, 1) : 0;
      best = Math.min(best, Math.hypot(ax + dx * t - x, ay + dy * t - y));
    }
    return best;
  }

  /* ------------------------------------------------------------------ */
  /* routing                                                            */
  /* ------------------------------------------------------------------ */
  const NORMAL = { l: [-1, 0], r: [1, 0], t: [0, -1], b: [0, 1] };
  const OPP = { l: 'r', r: 'l', t: 'b', b: 't' };
  const STUB = 20;
  const boxy = (n) => !/^(circle|diamond|start|end|gateway|gatewayp|event|cloud|actor|icon|hexagon|triangle)$/.test(n.shape || '');
  function portOn(b, side, f) {
    if (side === 'l') return [b.x, b.y + b.h * f];
    if (side === 'r') return [b.x + b.w, b.y + b.h * f];
    if (side === 't') return [b.x + b.w * f, b.y];
    return [b.x + b.w * f, b.y + b.h];
  }
  function sidesFor(a, b, dir) {
    const gx = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w)), gy = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h));
    const right = b.x + b.w / 2 >= a.x + a.w / 2, down = b.y + b.h / 2 >= a.y + a.h / 2;
    let hz = gx >= gy;
    if (dir === 'LR' && gx > 30) hz = true;
    if (dir === 'TB' && gy > 30) hz = false;
    /* a decision sends its branches out of different corners, so their labels never pile up */
    if (/^(diamond|gateway|gatewayp)$/.test(a.shape || '')) {
      const dx = b.x + b.w / 2 - a.x - a.w / 2, dy = b.y + b.h / 2 - a.y - a.h / 2;
      if (hz && gx > 24 && Math.abs(dy) > a.h * 0.75) return [down ? 'b' : 't', right ? 'l' : 'r'];
      if (!hz && gy > 24 && Math.abs(dx) > a.w * 0.75) return [right ? 'r' : 'l', down ? 't' : 'b'];
    }
    return hz ? (right ? ['r', 'l'] : ['l', 'r']) : (down ? ['b', 't'] : ['t', 'b']);
  }
  const crosses = (ax, ay, bx, by, o, pad) => Math.max(ax, bx) > o.x - pad && Math.min(ax, bx) < o.x + o.w + pad && Math.max(ay, by) > o.y - pad && Math.min(ay, by) < o.y + o.h + pad;
  const span = (P) => { let l = 0; for (let i = 1; i < P.length; i++) l += Math.abs(P[i][0] - P[i - 1][0]) + Math.abs(P[i][1] - P[i - 1][1]); return l; };
  function hits(P, obs, pad) { let n = 0; for (let i = 1; i < P.length; i++) for (const o of obs) if (crosses(P[i - 1][0], P[i - 1][1], P[i][0], P[i][1], o, pad)) n++; return n; }
  function tidy(P) {
    const out = [];
    for (const p of P) {
      const a = out[out.length - 2], b = out[out.length - 1];
      if (b && Math.abs(b[0] - p[0]) < 0.5 && Math.abs(b[1] - p[1]) < 0.5) continue;
      if (a && ((Math.abs(a[0] - b[0]) < 0.5 && Math.abs(b[0] - p[0]) < 0.5) || (Math.abs(a[1] - b[1]) < 0.5 && Math.abs(b[1] - p[1]) < 0.5))) out[out.length - 1] = p;
      else out.push(p);
    }
    return out;
  }
  /* a line that turns straight back on itself is not a route */
  function doubles(P) { for (let i = 2; i < P.length; i++) { const a = P[i - 2], b = P[i - 1], c = P[i]; if ((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) < -1) return true; } return false; }
  function ortho(p, sp, q, sq, obs, own, nudge) {
    const a = [p[0] + NORMAL[sp][0] * STUB, p[1] + NORMAL[sp][1] * STUB], b = [q[0] + NORMAL[sq][0] * STUB, q[1] + NORMAL[sq][1] * STUB];
    /* two ports a hair apart: one straight line reads better than a tiny step */
    const mx = (a[0] + b[0]) / 2 + nudge, my = (a[1] + b[1]) / 2 + nudge;
    /* equal costs go to the first: turn half-way rather than against a box */
    const tries = [[a, [mx, a[1]], [mx, b[1]], b], [a, [a[0], my], [b[0], my], b], [a, [b[0], a[1]], b], [a, [a[0], b[1]], b]];
    if (sp === sq) {
      const v = NORMAL[sp], out = v[0] ? (v[0] > 0 ? Math.max(a[0], b[0]) : Math.min(a[0], b[0])) + v[0] * (16 + nudge) : (v[1] > 0 ? Math.max(a[1], b[1]) : Math.min(a[1], b[1])) + v[1] * (16 + nudge);
      tries.push(v[0] ? [a, [out, a[1]], [out, b[1]], b] : [a, [a[0], out], [b[0], out], b]);
    }
    let best = null, cost = 1e12;
    for (const t of tries) {
      const raw = [p].concat(t, [q]);
      if (doubles(raw.filter((x, i) => !i || Math.abs(x[0] - raw[i - 1][0]) + Math.abs(x[1] - raw[i - 1][1]) > 0.5))) continue;
      const P = tidy(raw), inner = P.length > 2 ? [a].concat(t.slice(1)) : P;
      const h = hits(P, obs, 5) + hits(inner, own, -2);
      let len = 0; for (let i = 1; i < P.length; i++) len += Math.abs(P[i][0] - P[i - 1][0]) + Math.abs(P[i][1] - P[i - 1][1]);
      const c = len + P.length * 30 + h * 1e5;
      if (c < cost) { cost = c; best = P; }
    }
    if (!best || cost >= 1e5) { const s = search(a, sp, b, sq, obs.concat(own)); if (s) best = tidy([p].concat(s, [q])); }
    return best || [p, a, b, q];
  }
  /* Shortest route with few turns on the grid of lines that skirt the boxes. */
  function search(a, sa, b, sb, obs) {
    const M = 14, box = [Math.min(a[0], b[0]) - 260, Math.min(a[1], b[1]) - 260, Math.max(a[0], b[0]) + 260, Math.max(a[1], b[1]) + 260];
    const near = obs.filter((o) => o.x < box[2] && o.x + o.w > box[0] && o.y < box[3] && o.y + o.h > box[1]);
    if (near.length > 90) return null;
    const uniq = (l) => Array.from(new Set(l.map(Math.round))).sort((x, y) => x - y);
    const xs = uniq([a[0], b[0], (a[0] + b[0]) / 2].concat(...near.map((o) => [o.x - M, o.x + o.w + M]))), ys = uniq([a[1], b[1], (a[1] + b[1]) / 2].concat(...near.map((o) => [o.y - M, o.y + o.h + M])));
    const X = xs.length, Y = ys.length, ix = xs.indexOf(Math.round(a[0])), iy = ys.indexOf(Math.round(a[1])), tx = xs.indexOf(Math.round(b[0])), ty = ys.indexOf(Math.round(b[1]));
    const D = [[1, 0], [-1, 0], [0, 1], [0, -1]], dirOf = { r: 0, l: 1, b: 2, t: 3 };
    /* which grid steps would cut through a box: H to the right of a point, V below it */
    const H = new Uint8Array(X * Y), V = new Uint8Array(X * Y);
    for (const o of near) {
      const l = o.x - 5, r = o.x + o.w + 5, t = o.y - 5, b2 = o.y + o.h + 5;
      for (let y = 0; y < Y; y++) if (ys[y] > t && ys[y] < b2) for (let x = 0; x < X - 1 && xs[x] < r; x++) if (xs[x + 1] > l) H[y * X + x] = 1;
      for (let x = 0; x < X; x++) if (xs[x] > l && xs[x] < r) for (let y = 0; y < Y - 1 && ys[y] < b2; y++) if (ys[y + 1] > t) V[y * X + x] = 1;
    }
    const cost = new Float64Array(X * Y * 4).fill(1e15), from = new Int32Array(X * Y * 4).fill(-1), heap = [];
    const push = (c, s) => { heap.push([c, s]); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return t; };
    const id = (x, y, d) => (y * X + x) * 4 + d, est = (x, y) => Math.abs(xs[x] - b[0]) + Math.abs(ys[y] - b[1]);
    const s0 = id(ix, iy, dirOf[sa]); cost[s0] = 0; push(est(ix, iy), s0);
    const back = dirOf[OPP[sb]]; let guard = 0;
    while (heap.length && guard++ < 60000) {
      const [, s] = pop(), d = s & 3, xy = s >> 2, x = xy % X, y = (xy - x) / X, c0 = cost[s];
      if (x === tx && y === ty) {
        const P = []; let k = s; while (k >= 0) { const v = k >> 2; P.push([xs[v % X], ys[Math.floor(v / X)]]); k = from[k]; }
        P.reverse(); P[0] = a.slice(); P[P.length - 1] = b.slice();
        /* rounding the grid must not leave a slanted first or last leg */
        if (P.length > 1) { const i = Math.abs(P[1][0] - P[0][0]) < Math.abs(P[1][1] - P[0][1]) ? 0 : 1; P[1] = P[1].slice(); if (P.length > 2) P[1][i] = P[0][i]; const e = P.length - 1, j = Math.abs(P[e - 1][0] - P[e][0]) < Math.abs(P[e - 1][1] - P[e][1]) ? 0 : 1; P[e - 1] = P[e - 1].slice(); if (e > 1) P[e - 1][j] = P[e][j]; }
        return P;
      }
      for (let n = 0; n < 4; n++) {
        if (n === (d ^ 1)) continue;
        const nx = x + D[n][0], ny = y + D[n][1]; if (nx < 0 || ny < 0 || nx >= X || ny >= Y) continue;
        if (n < 2 ? H[y * X + (n ? nx : x)] : V[(n === 3 ? ny : y) * X + x]) continue;
        const end = nx === tx && ny === ty && n !== back ? 60 : 0;
        const c = c0 + Math.abs(xs[nx] - xs[x]) + Math.abs(ys[ny] - ys[y]) + (n === d ? 0 : 60) + end, k = id(nx, ny, n);
        if (c < cost[k]) { cost[k] = c; from[k] = s; push(c + est(nx, ny), k); }
      }
    }
    return null;
  }
  /* where the line from a box's middle towards (x, y) leaves its outline */
  function rim(b, x, y) {
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2, dx = x - cx, dy = y - cy; if (!dx && !dy) return [cx, cy];
    const hw = b.w / 2, hh = b.h / 2; let t;
    if (/^(circle|start|end|event|cloud)$/.test(b.shape || '')) t = 1 / Math.hypot(dx / hw, dy / hh);
    else if (/^(diamond|gateway|gatewayp)$/.test(b.shape || '')) t = 1 / (Math.abs(dx) / hw + Math.abs(dy) / hh);
    else t = Math.min(dx ? hw / Math.abs(dx) : 1e9, dy ? hh / Math.abs(dy) : 1e9);
    return [cx + dx * t, cy + dy * t];
  }
  /**
   * Geometry for every connector: id → { d, pts, len, mid, side… }. Ends on
   * the same side of a box are spread out, in the order of where they go, so
   * two lines never sit on top of each other at the box.
   */
  /* Two choices that make a flowchart read at a glance: the branches of a
     decision leave from different corners, and going down the page a line that
     comes straight back walks beside the one it answers. */
  function spread(plans, doc) {
    const used = new Map(), add = (n, s, k) => { const i = n.id + '|' + s; used.set(i, (used.get(i) || 0) + k); }, count = (n, s) => used.get(n.id + '|' + s) || 0;
    const list = plans.filter((q) => !q.self && q.e.route !== 'straight'); list.forEach((q) => { add(q.a, q.sa, 1); add(q.b, q.sb, 1); });
    const go = new Set(list.map((q) => q.a.id + '\n' + q.b.id)), put = (q, sa, sb) => { add(q.a, q.sa, -1); add(q.b, q.sb, -1); q.sa = sa; q.sb = sb; add(q.a, sa, 1); add(q.b, sb, 1); };
    if (doc.dir === 'TB') for (const q of list) if (q.sa === 't' && q.sb === 'b' && !q.e.fs && !q.e.ts && go.has(q.b.id + '\n' + q.a.id)) { const s = count(q.a, 'l') + count(q.b, 'l') < count(q.a, 'r') + count(q.b, 'r') ? 'l' : 'r'; put(q, s, s); }
    const decide = new Map(); for (const q of list) if (/^(diamond|gateway|gatewayp)$/.test(q.a.shape || '')) { const k = q.a.id + '|' + q.sa; if (!decide.has(k)) decide.set(k, []); decide.get(k).push(q); }
    for (const [k, l] of decide) {
      if (l.length < 2) continue;
      const down = /[tb]$/.test(k), off = (q) => (down ? q.b.x + q.b.w / 2 - q.a.x - q.a.w / 2 : q.b.y + q.b.h / 2 - q.a.y - q.a.h / 2), far = (q) => (down ? Math.abs(q.b.y - q.a.y) : Math.abs(q.b.x - q.a.x));
      l.sort((x, y) => Math.abs(off(x)) - Math.abs(off(y)) || far(x) - far(y));
      for (const q of l.slice(1)) {
        if (q.e.fs) continue;
        const near = off(q) < -8 ? 0 : 1, S2 = down ? ['l', 'r'] : ['t', 'b'], s = !count(q.a, S2[near]) ? S2[near] : Math.abs(off(q)) < q.a.w / 2 && !count(q.a, S2[1 - near]) ? S2[1 - near] : null;
        if (s) put(q, s, q.sb);
      }
    }
  }
  /* Two connectors that share a corridor are moved a little apart, so that each can be followed. */
  function apart(list, frames) {
    const past = [];   /* segments already settled: [axis, place, from, to, plan] */
    const seg = (a, b, pl) => (Math.abs(a[1] - b[1]) < 0.5 ? [1, a[1], Math.min(a[0], b[0]), Math.max(a[0], b[0]), pl] : [0, a[0], Math.min(a[1], b[1]), Math.max(a[1], b[1]), pl]);
    const over = (s) => past.filter((q) => q[0] === s[0] && Math.abs(q[1] - s[1]) < 7 && Math.min(q[3], s[3]) - Math.max(q[2], s[2]) > 10);
    const cuts = (P, Q) => { let n = 0; for (let i = 1; i < P.length; i++) for (let j = 1; j < Q.length; j++) { const a = seg(P[i - 1], P[i]), b = seg(Q[j - 1], Q[j]); if (a[0] !== b[0] && a[1] > b[2] && a[1] < b[3] && b[1] > a[2] && b[1] < a[3]) n++; } return n; };
    for (const pl of list) {
      for (let i = 1; i + 2 < pl.P.length; i++) {
        const P = pl.P, s = seg(P[i], P[i + 1], pl), same = over(s); if (!same.length) continue;
        const ax = s[0]; let top = 1e9, pick = null;
        for (const by of [10, -10, 20, -20]) {
          const Q = P.map((p) => p.slice()); Q[i][ax] += by; Q[i + 1][ax] += by;
          const keeps = (a, b, c, d) => { const u = b[ax] - a[ax], v = d[ax] - c[ax]; return Math.abs(v) >= 14 && u * v > 0; };
          if (!keeps(P[i - 1], P[i], Q[i - 1], Q[i]) || !keeps(P[i + 1], P[i + 2], Q[i + 1], Q[i + 2])) continue;
          if (hits(Q.slice(i - 1, i + 3), pl.others, 3) > hits(P.slice(i - 1, i + 3), pl.others, 3)) continue;
          const c = over(seg(Q[i], Q[i + 1], pl)).length * 100 + same.reduce((n, q) => n + cuts(Q, q[4].P), 0) * 10 + Math.abs(by) / 10 + (frames.some((g) => { const v = Q[i][ax]; return ax ? Math.min(Math.abs(v - g.y), Math.abs(v - g.y - g.h)) < 5 : Math.min(Math.abs(v - g.x), Math.abs(v - g.x - g.w)) < 5; }) ? 50 : 0);
          if (c < top) { top = c; pick = Q; }
        }
        if (pick && top < same.length * 100) pl.P = pick;
      }
      for (let i = 1; i < pl.P.length; i++) past.push(seg(pl.P[i - 1], pl.P[i], pl));
    }
  }
  function route(doc) {
    const nodes = new Map(doc.nodes.map((n) => [n.id, n])), out = new Map(), ends = new Map();
    const isGroup = (n) => n.type === 'group';
    const obs = doc.nodes.filter((n) => !isGroup(n) && n.type !== 'text');
    /* a container's title is walked round like a box; a container that holds neither end is walked round when that is not a long way */
    const plain = doc.nodes.filter((n) => isGroup(n) && n.shape !== 'lane' && n.shape !== 'lanev');
    const titles = plain.filter((n) => n.text).map((n) => ({ x: n.x + 14, y: n.y + 11, w: Math.min(n.w - 20, measure(n.text, n.size || 14, 700) + (n.icon || n.img ? 28 : 0) + (n.sub ? 10 + measure(n.sub, (n.size || 14) * 0.82, 400) : 0)), h: 20 }));
    const inside = (n, g) => { let p = n.parent, k = 0; while (p && k++ < 20) { if (p === g.id) return true; p = (nodes.get(p) || {}).parent; } return false; };
    const plans = [];
    for (const e of doc.edges) {
      const a = nodes.get(e.from), b = nodes.get(e.to); if (!a || !b) continue;
      const pl = { e, a, b };
      if (a === b) { pl.self = true; pl.sa = 'r'; pl.sb = 'b'; }
      else {
        let s = sidesFor(a, b, doc.dir);
        if (!e.fs && !e.ts && doc.dir && e.route !== 'straight') {
          /* going back against the flow past something: walk round it */
          const back = doc.dir === 'LR' ? s[0] === 'l' : s[0] === 't';
          if (back && obs.some((o) => o !== a && o !== b && crosses(...rim(a, b.x + b.w / 2, b.y + b.h / 2), ...rim(b, a.x + a.w / 2, a.y + a.h / 2), o, 0))) s = doc.dir === 'LR' ? ['b', 'b'] : ['r', 'r'];
        }
        pl.sa = e.fs || s[0]; pl.sb = e.ts || s[1];
      }
      plans.push(pl);
    }
    spread(plans, doc);
    for (const pl of plans) {
      const { e, a, b } = pl;
      if (e.route !== 'straight' && !pl.self) for (const [n, sd, other, key] of [[a, pl.sa, b, 'fa'], [b, pl.sb, a, 'fb']]) {
        const k = n.id + '|' + sd; if (!ends.has(k)) ends.set(k, []);
        ends.get(k).push({ pl, key, n, pos: sd === 'l' || sd === 'r' ? other.y + other.h / 2 : other.x + other.w / 2, id: e.id });
      }
    }
    for (const [k, list] of ends) {
      list.sort((x, y) => x.pos - y.pos || (x.id < y.id ? -1 : 1));
      const side = k.slice(-1), n = list[0].n, L = side === 'l' || side === 'r' ? n.h : n.w;
      const gap = boxy(n) ? Math.min(22, (L * 0.8) / list.length) : 0;
      list.forEach((x, i) => { x.pl[x.key] = clamp(0.5 + (i - (list.length - 1) / 2) * gap / L, 0.06, 0.94); x.pl[x.key + 'i'] = i - (list.length - 1) / 2; });
    }
    for (const pl of plans) {
      const { e, a, b } = pl; let g;
      if (pl.self) {
        const p = [a.x + a.w, a.y + a.h * 0.5], q = [a.x + a.w * 0.7, a.y + a.h];
        g = polyline([p, [p[0] + 34, p[1]], [p[0] + 34, q[1] + 30], [q[0], q[1] + 30], q], 10);
      } else if (e.route === 'straight') {
        const twin = doc.edges.some((x) => x !== e && x.from === e.to && x.to === e.from) ? 9 : 0;
        const c1 = [a.x + a.w / 2, a.y + a.h / 2], c2 = [b.x + b.w / 2, b.y + b.h / 2], L = Math.hypot(c2[0] - c1[0], c2[1] - c1[1]) || 1, ox = -(c2[1] - c1[1]) / L * twin, oy = (c2[0] - c1[0]) / L * twin;
        const p = rim(a, c2[0], c2[1]), q = rim(b, c1[0], c1[1]);
        g = polyline([[p[0] + ox, p[1] + oy], [q[0] + ox, q[1] + oy]], 0);
      } else {
        const p = portOn(a, pl.sa, pl.fa), q = portOn(b, pl.sb, pl.fb);
        /* nearly level ports are made level, when the box has room */
        if (/^[lr]$/.test(pl.sa) && /^[lr]$/.test(pl.sb) && pl.sa !== pl.sb && Math.abs(p[1] - q[1]) < 14) { if (boxy(b) && q[1] !== p[1] && p[1] > b.y + 6 && p[1] < b.y + b.h - 6 && (ends.get(b.id + '|' + pl.sb) || []).length === 1) q[1] = p[1]; else if (boxy(a) && q[1] > a.y + 6 && q[1] < a.y + a.h - 6 && (ends.get(a.id + '|' + pl.sa) || []).length === 1) p[1] = q[1]; }
        if (/^[tb]$/.test(pl.sa) && /^[tb]$/.test(pl.sb) && pl.sa !== pl.sb && Math.abs(p[0] - q[0]) < 14) { if (boxy(b) && p[0] > b.x + 6 && p[0] < b.x + b.w - 6 && (ends.get(b.id + '|' + pl.sb) || []).length === 1) q[0] = p[0]; else if (boxy(a) && q[0] > a.x + 6 && q[0] < a.x + a.w - 6 && (ends.get(a.id + '|' + pl.sa) || []).length === 1) p[0] = q[0]; }
        if (e.route === 'curve') {
          const L = Math.hypot(q[0] - p[0], q[1] - p[1]), h = clamp(L * 0.42, 30, 220), v = NORMAL[pl.sa], w = NORMAL[pl.sb];
          g = bezier(p, [p[0] + v[0] * h, p[1] + v[1] * h], [q[0] + w[0] * h, q[1] + w[1] * h], q);
        } else {
          const others = obs.filter((o) => o !== a && o !== b), own = [a, b].filter((n) => !isGroup(n) || (!inside(a, n) && !inside(b, n)));
          const hard = others.concat(titles), soft = plain.filter((n) => n !== a && n !== b && !inside(a, n) && !inside(b, n)), nudge = (pl.fai || 0) * 9;
          let P = ortho(p, pl.sa, q, pl.sb, hard, own, nudge);
          if (soft.length && hits(P, soft, 0)) { const Q = ortho(p, pl.sa, q, pl.sb, hard.concat(soft), own, nudge); if (!hits(Q, soft, 0) && hits(Q, others, 0) <= hits(P, others, 0) && span(Q) < span(P) * 1.5 + 160) P = Q; }
          pl.P = P; pl.others = others;
        }
      }
      pl.g = g;
    }
    apart(plans.filter((q) => q.P), plain);
    const said = [];
    for (const pl of plans) {
      const e = pl.e, g = pl.g || polyline(pl.P, 10);
      g.sa = pl.sa; g.sb = pl.sb;
      /* the label sits on the longest straight run that has room for it, clear of the labels before it; on a curve, half-way */
      const cs = g.corners;
      if (cs && e.lp === undefined) {
        const lw = e.text ? Math.min(202, measure(e.text, 12.5, 600) + 12) : 0, lh = e.text ? wrap(e.text, 190, 12.5, 600).length * 16 + 6 : 0;
        let bi = 1, bl = -1; for (let i = 1; i < cs.length; i++) { const dx = Math.abs(cs[i][0] - cs[i - 1][0]), dy = Math.abs(cs[i][1] - cs[i - 1][1]), l = dx * 1.25 + dy + (lw && (dx > lw + 26 || dy > 44) ? 1e4 : 0); if (l > bl) { bl = l; bi = i; } }
        const spot = (t) => ({ x: lerp(cs[bi - 1][0], cs[bi][0], t), y: lerp(cs[bi - 1][1], cs[bi][1], t) });
        g.mid = spot(0.5);
        if (lw) {
          const clash = (m, l, pad) => l.some((o) => m.x - lw / 2 < o.x + o.w + pad && m.x + lw / 2 > o.x - pad && m.y - lh / 2 < o.y + o.h && m.y + lh / 2 > o.y);
          let least = 1e9; for (const t of [0.5, 0.36, 0.64, 0.24, 0.76]) { const m = spot(t), bad = (clash(m, said, 2) ? 2 : 0) + (clash(m, obs, 0) ? 1 : 0); if (bad < least) { least = bad; g.mid = m; } if (!bad) break; }
          said.push({ x: g.mid.x - lw / 2, y: g.mid.y - lh / 2, w: lw, h: lh });
        }
      } else g.mid = at(g, e.lp === undefined ? 0.5 : e.lp);
      out.set(e.id, g);
    }
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* shapes                                                             */
  /* ------------------------------------------------------------------ */
  const rr = (x, y, w, h, r) => { r = Math.min(r, w / 2, h / 2); return 'M' + r1(x + r) + ' ' + r1(y) + 'H' + r1(x + w - r) + 'A' + r1(r) + ' ' + r1(r) + ' 0 0 1 ' + r1(x + w) + ' ' + r1(y + r) + 'V' + r1(y + h - r) + 'A' + r1(r) + ' ' + r1(r) + ' 0 0 1 ' + r1(x + w - r) + ' ' + r1(y + h) + 'H' + r1(x + r) + 'A' + r1(r) + ' ' + r1(r) + ' 0 0 1 ' + r1(x) + ' ' + r1(y + h - r) + 'V' + r1(y + r) + 'A' + r1(r) + ' ' + r1(r) + ' 0 0 1 ' + r1(x + r) + ' ' + r1(y) + 'Z'; };
  const poly = (P) => 'M' + P.map((p) => r1(p[0]) + ' ' + r1(p[1])).join('L') + 'Z';
  const oval = (x, y, w, h) => 'M' + r1(x) + ' ' + r1(y + h / 2) + 'A' + r1(w / 2) + ' ' + r1(h / 2) + ' 0 1 1 ' + r1(x + w) + ' ' + r1(y + h / 2) + 'A' + r1(w / 2) + ' ' + r1(h / 2) + ' 0 1 1 ' + r1(x) + ' ' + r1(y + h / 2) + 'Z';
  /* shape: { name, w, h, path(x,y,w,h), extra (inner strokes), pad: [l,t,r,b] as parts of w/h, group } */
  const S = {
    round: { name: 'Box', group: 'Basic', w: 160, h: 72, path: (x, y, w, h) => rr(x, y, w, h, 12) },
    rect: { name: 'Square box', group: 'Basic', w: 160, h: 72, path: (x, y, w, h) => rr(x, y, w, h, 2) },
    pill: { name: 'Pill', group: 'Basic', w: 150, h: 54, path: (x, y, w, h) => rr(x, y, w, h, h / 2) },
    circle: { name: 'Circle', group: 'Basic', w: 100, h: 100, pad: [0.12, 0.12, 0.12, 0.12], path: oval },
    diamond: { name: 'Decision', group: 'Flowchart', w: 160, h: 110, pad: [0.2, 0.2, 0.2, 0.2], path: (x, y, w, h) => poly([[x + w / 2, y], [x + w, y + h / 2], [x + w / 2, y + h], [x, y + h / 2]]) },
    hexagon: { name: 'Hexagon', group: 'Basic', w: 160, h: 80, pad: [0.12, 0, 0.12, 0], path: (x, y, w, h) => { const k = Math.min(24, w / 4); return poly([[x + k, y], [x + w - k, y], [x + w, y + h / 2], [x + w - k, y + h], [x + k, y + h], [x, y + h / 2]]); } },
    data: { name: 'Input / output', group: 'Flowchart', w: 160, h: 72, pad: [0.12, 0, 0.12, 0], path: (x, y, w, h) => { const k = Math.min(20, w / 5); return poly([[x + k, y], [x + w, y], [x + w - k, y + h], [x, y + h]]); } },
    sub: { name: 'Sub-process', group: 'Flowchart', w: 160, h: 72, pad: [0.07, 0, 0.07, 0], path: (x, y, w, h) => rr(x, y, w, h, 3), extra: (x, y, w, h) => 'M' + r1(x + 10) + ' ' + r1(y) + 'V' + r1(y + h) + 'M' + r1(x + w - 10) + ' ' + r1(y) + 'V' + r1(y + h) },
    document: { name: 'Document', group: 'Flowchart', w: 150, h: 84, pad: [0, 0, 0, 0.16], path: (x, y, w, h) => 'M' + r1(x) + ' ' + r1(y) + 'H' + r1(x + w) + 'V' + r1(y + h * 0.88) + 'C' + r1(x + w * 0.75) + ' ' + r1(y + h * 0.72) + ' ' + r1(x + w * 0.5) + ' ' + r1(y + h * 0.8) + ' ' + r1(x + w * 0.45) + ' ' + r1(y + h * 0.9) + 'S' + r1(x + w * 0.15) + ' ' + r1(y + h * 1.04) + ' ' + r1(x) + ' ' + r1(y + h * 0.9) + 'Z' },
    cylinder: { name: 'Database', group: 'Architecture', w: 130, h: 96, pad: [0, 0.22, 0, 0.06], path: (x, y, w, h) => { const k = Math.min(14, h / 5); return 'M' + r1(x) + ' ' + r1(y + k) + 'A' + r1(w / 2) + ' ' + k + ' 0 0 1 ' + r1(x + w) + ' ' + r1(y + k) + 'V' + r1(y + h - k) + 'A' + r1(w / 2) + ' ' + k + ' 0 0 1 ' + r1(x) + ' ' + r1(y + h - k) + 'Z'; }, extra: (x, y, w, h) => { const k = Math.min(14, h / 5); return 'M' + r1(x) + ' ' + r1(y + k) + 'A' + r1(w / 2) + ' ' + k + ' 0 0 0 ' + r1(x + w) + ' ' + r1(y + k); } },
    queue: { name: 'Queue', group: 'Architecture', w: 170, h: 64, pad: [0.06, 0, 0.12, 0], path: (x, y, w, h) => { const k = Math.min(14, w / 6); return 'M' + r1(x + k) + ' ' + r1(y) + 'H' + r1(x + w - k) + 'A' + k + ' ' + r1(h / 2) + ' 0 0 1 ' + r1(x + w - k) + ' ' + r1(y + h) + 'H' + r1(x + k) + 'A' + k + ' ' + r1(h / 2) + ' 0 0 1 ' + r1(x + k) + ' ' + r1(y) + 'Z'; }, extra: (x, y, w, h) => { const k = Math.min(14, w / 6); return 'M' + r1(x + w - k) + ' ' + r1(y) + 'A' + k + ' ' + r1(h / 2) + ' 0 0 0 ' + r1(x + w - k) + ' ' + r1(y + h); } },
    component: { name: 'Component', group: 'Architecture', w: 170, h: 76, pad: [0.1, 0, 0.02, 0], path: (x, y, w, h) => rr(x, y, w, h, 4), extra: (x, y, w, h) => poly([[x - 8, y + h * 0.22], [x + 10, y + h * 0.22], [x + 10, y + h * 0.4], [x - 8, y + h * 0.4]]) + poly([[x - 8, y + h * 0.6], [x + 10, y + h * 0.6], [x + 10, y + h * 0.78], [x - 8, y + h * 0.78]]) },
    cube: { name: 'Deployment node', group: 'Architecture', w: 170, h: 92, pad: [0, 0.14, 0.08, 0], path: (x, y, w, h) => { const k = 13; return poly([[x, y + k], [x + k, y], [x + w, y], [x + w, y + h - k], [x + w - k, y + h], [x, y + h]]); }, extra: (x, y, w, h) => { const k = 13; return 'M' + r1(x) + ' ' + r1(y + k) + 'H' + r1(x + w - k) + 'V' + r1(y + h) + 'M' + r1(x + w - k) + ' ' + r1(y + k) + 'L' + r1(x + w) + ' ' + r1(y); } },
    cloud: { name: 'Cloud', group: 'Architecture', w: 180, h: 110, pad: [0.14, 0.24, 0.14, 0.12], path: (x, y, w, h) => { const q = (a, b) => r1(x + a * w) + ' ' + r1(y + b * h); return 'M' + q(0.24, 0.96) + 'C' + q(-0.04, 0.98) + ' ' + q(-0.06, 0.5) + ' ' + q(0.16, 0.46) + 'C' + q(0.14, 0.1) + ' ' + q(0.42, -0.06) + ' ' + q(0.55, 0.18) + 'C' + q(0.72, 0.02) + ' ' + q(0.9, 0.18) + ' ' + q(0.85, 0.42) + 'C' + q(1.07, 0.5) + ' ' + q(1.03, 0.98) + ' ' + q(0.78, 0.96) + 'Z'; } },
    actor: { name: 'Person', group: 'Architecture', w: 90, h: 118, label: 'below', path: (x, y, w, h) => { const c = x + w / 2, R0 = Math.min(w * 0.19, 17), top = y + 2; return circle(c, top + R0, R0) + 'M' + r1(c - R0 * 2) + ' ' + r1(top + R0 * 4.3) + 'C' + r1(c - R0 * 2) + ' ' + r1(top + R0 * 1.75) + ' ' + r1(c + R0 * 2) + ' ' + r1(top + R0 * 1.75) + ' ' + r1(c + R0 * 2) + ' ' + r1(top + R0 * 4.3) + 'Z'; } },
    icon: { name: 'Icon with label', group: 'Architecture', w: 110, h: 104, label: 'below', path: null },
    start: { name: 'Start event', group: 'BPMN', w: 54, h: 54, label: 'under', path: oval },
    event: { name: 'Timer event', group: 'BPMN', w: 54, h: 54, label: 'under', path: oval, extra: (x, y, w, h) => oval(x + 4, y + 4, w - 8, h - 8) + 'M' + r1(x + w / 2) + ' ' + r1(y + h * 0.28) + 'V' + r1(y + h / 2) + 'L' + r1(x + w * 0.65) + ' ' + r1(y + h * 0.6) },
    end: { name: 'End event', group: 'BPMN', w: 54, h: 54, label: 'under', path: oval, heavy: 4.5 },
    gateway: { name: 'Exclusive gateway', group: 'BPMN', w: 62, h: 62, label: 'under', path: (x, y, w, h) => S.diamond.path(x, y, w, h), extra: (x, y, w, h) => 'M' + r1(x + w * 0.39) + ' ' + r1(y + h * 0.36) + 'L' + r1(x + w * 0.61) + ' ' + r1(y + h * 0.64) + 'M' + r1(x + w * 0.61) + ' ' + r1(y + h * 0.36) + 'L' + r1(x + w * 0.39) + ' ' + r1(y + h * 0.64) },
    gatewayp: { name: 'Parallel gateway', group: 'BPMN', w: 62, h: 62, label: 'under', path: (x, y, w, h) => S.diamond.path(x, y, w, h), extra: (x, y, w, h) => 'M' + r1(x + w / 2) + ' ' + r1(y + h * 0.3) + 'V' + r1(y + h * 0.7) + 'M' + r1(x + w * 0.3) + ' ' + r1(y + h / 2) + 'H' + r1(x + w * 0.7) },
    chevron: { name: 'Chevron', group: 'Business', w: 170, h: 70, pad: [0.14, 0, 0.12, 0], path: (x, y, w, h) => { const k = Math.min(22, w / 5); return poly([[x, y], [x + w - k, y], [x + w, y + h / 2], [x + w - k, y + h], [x, y + h], [x + k, y + h / 2]]); } },
    note: { name: 'Note', group: 'Business', w: 170, h: 84, path: (x, y, w, h) => poly([[x, y], [x + w - 16, y], [x + w, y + 16], [x + w, y + h], [x, y + h]]), extra: (x, y, w, h) => 'M' + r1(x + w - 16) + ' ' + r1(y) + 'V' + r1(y + 16) + 'H' + r1(x + w) },
    triangle: { name: 'Triangle', group: 'Basic', w: 130, h: 110, pad: [0.2, 0.42, 0.2, 0.04], path: (x, y, w, h) => poly([[x + w / 2, y], [x + w, y + h], [x, y + h]]) }
  };
  const GROUPS = {
    area: { name: 'Area', w: 420, h: 280 },
    zone: { name: 'Boundary (dashed)', w: 420, h: 280 },
    lane: { name: 'Swimlane, across', w: 820, h: 150 },
    lanev: { name: 'Swimlane, down', w: 240, h: 560 }
  };

  /* Where a box's words go, and how high it must be to hold them. */
  const PAD = 12;
  function nodeText(n) {
    const s = S[n.shape] || S.round, size = n.size || 15, sub = Math.max(10, size * 0.8), lh = size * 1.28, slh = sub * 1.3;
    const p = s.pad || [0, 0, 0, 0], hasIcon = !!(n.icon || n.img) && !s.label, left = hasIcon && n.iconPos !== 'top';
    const ic = hasIcon ? (left ? Math.min(34, n.h - 16) : clamp(Math.min(n.w, n.h) * 0.36, 24, 44)) : 0;
    let x = n.x + n.w * p[0] + PAD, w = n.w * (1 - p[0] - p[2]) - 2 * PAD, y = n.y + n.h * p[1], h = n.h * (1 - p[1] - p[3]);
    if (s.label) { x = n.x - (s.label === 'under' ? 40 : 6); w = n.w + (s.label === 'under' ? 80 : 12); }
    if (left) { x += ic + 10; w -= ic + 10; }
    w = Math.max(20, w);
    /* a box with a status keeps room for its «tag», shown or not yet known */
    const tag = n.tag === undefined ? (n.impact ? '«»' : '') : n.tag, tags = tag ? [tag] : [], tagSize = tag ? Math.max(7, Math.min(sub, (sub * w) / Math.max(1, measure(tag, sub, 400)))) : sub;
    const lines = wrap(n.text, w, size, 600), subs = wrap(n.sub, w, sub, 400);
    const th = tags.length * slh + lines.length * lh + (subs.length ? subs.length * slh + 2 : 0);
    const need = s.label ? 0 : (th + (hasIcon && !left ? ic + 8 : 0) + 18) / (1 - p[1] - p[3]);
    return { tags, tagSize, lines, subs, x, w, y, h, size, sub, lh, slh, th, ic, left, need, s, align: left ? 'left' : 'center' };
  }
  /** Grow a box to hold its words; never shrink one somebody sized. */
  function fit(n) { if (n.type === 'group' || n.type === 'text') return n; const need = nodeText(n).need; if (need > n.h) n.h = Math.ceil(need / 2) * 2; return n; }

  const images = new Map();
  function picture(src, onload) {
    if (!src) return null;
    let im = images.get(src);
    if (!im) { im = { src, el: new Image() }; im.el.onload = () => { if (K.onImage) K.onImage(); }; im.el.src = src; images.set(src, im); }
    return im;
  }
  const picturesReady = (doc) => Promise.all(doc.nodes.filter((n) => n.img).map((n) => { const im = picture(n.img); return im.el.decode ? im.el.decode().catch(() => 0) : 0; }));

  function drawNode(p, n, th, lineBelow) {
    const col = colour(n.color, th), fillMode = n.fill || 'soft';
    if (n.type === 'group') return drawGroup(p, n, th, col);
    if (n.type === 'text') {
      const size = n.size || 18; wrap(n.text, n.w, size, n.bold === false ? 400 : 700).forEach((l, i) => p.text(l, n.align === 'center' ? n.x + n.w / 2 : n.x, n.y + size * 0.7 + i * size * 1.3, { size, weight: n.bold === false ? 400 : 700, align: n.align === 'center' ? 'center' : 'left', fill: n.color ? col : th.ink })); return;
    }
    const T = nodeText(n), s = T.s;
    const bg = fillMode === 'solid' ? col : fillMode === 'outline' ? th.bg : mix(th.bg, col, th.soft);
    const ink = fillMode === 'solid' ? inkOn(col) : th.ink, line = fillMode === 'solid' ? mix(col, ink, n.worn ? 0.7 : 0.25) : col;
    if (s.path) {
      p.path(s.path(n.x, n.y, n.w, n.h), { fill: bg, stroke: line, width: s.heavy || 1.6, shadow: th.dark || fillMode === 'outline' ? null : 'rgba(12,18,32,0.13)', dash: n.dash ? [6, 5] : null });
      if (s.extra) p.path(s.extra(n.x, n.y, n.w, n.h), { stroke: line, width: 1.5, fill: n.shape === 'component' ? bg : null });
    }
    if (s.label) {
      let y;
      if (n.shape === 'icon') {
        const k = Math.min(n.w, n.h - 42, 64), x = n.x + (n.w - k) / 2;
        p.path(rr(x, n.y, k, k, 14), { fill: bg, stroke: fillMode === 'outline' ? null : line, width: 1.4 });
        drawIcon(p, n, x + k * 0.18, n.y + k * 0.18, k * 0.64, fillMode === 'solid' ? ink : col);
        y = n.y + k + 8;
      } else if (n.shape === 'actor') y = n.y + 2 + Math.min(n.w * 0.19, 17) * 4.3 + 8;
      else {
        y = n.y + n.h + 7;
        /* a line leaving downwards passes behind the name, not through it */
        if (lineBelow && T.th) { const w = Math.max.apply(null, T.lines.map((l) => measure(l, T.size, 600)).concat(T.subs.map((l) => measure(l, T.sub, 400)))) + 8; p.path(rr(n.x + (n.w - w) / 2, y - 1, w, T.th + 3, 4), { fill: th.bg, plate: true }); }
      }
      paintLines(p, T, n.x + n.w / 2, y, 'center', th.ink, th.muted);
    } else {
      const iconCol = fillMode === 'solid' ? ink : col;
      if (T.left) {
        if (T.ic) drawIcon(p, n, T.x - T.ic - 10 + 1, T.y + (T.h - T.ic) / 2, T.ic - 2, iconCol);
        paintLines(p, T, T.x, T.y + (T.h - T.th) / 2, 'left', ink, fillMode === 'solid' ? mix(ink, col, 0.22) : th.muted);
      } else {
        const all = T.th + (T.ic ? T.ic + 6 : 0); let y = T.y + (T.h - all) / 2;
        if (T.ic) { drawIcon(p, n, n.x + (n.w - T.ic) / 2, y, T.ic, iconCol); y += T.ic + 6; }
        paintLines(p, T, T.x + T.w / 2, y, 'center', ink, fillMode === 'solid' ? mix(ink, col, 0.22) : th.muted);
      }
    }
    if (n.badge) {
      const bw = measure(n.badge, 10.5, 700) + 14, bx = n.x + n.w - bw + 6, by = n.y - 9, bc = colour(n.badgeColor || 5, th);
      p.path(rr(bx, by, bw, 18, 9), { fill: bc, stroke: th.bg, width: 1.5 });
      p.text(n.badge, bx + bw / 2, by + 9, { size: 10.5, weight: 700, fill: inkOn(bc) });
    }
  }
  function drawIcon(p, n, x, y, size, col) {
    if (n.img) return p.image(picture(n.img), x, y, size, size);
    const d = iconPath(n.icon); if (d) p.icon(d, x, y, size, col);
  }
  function paintLines(p, T, x, y, align, ink, muted) {
    for (const l of T.tags) { p.text(l, x, y + T.slh / 2, { size: T.tagSize, weight: 400, align, fill: muted }); y += T.slh; }
    for (const l of T.lines) { p.text(l, x, y + T.lh / 2, { size: T.size, weight: 600, align, fill: ink }); y += T.lh; }
    y += 2;
    for (const l of T.subs) { p.text(l, x, y + T.slh / 2, { size: T.sub, weight: 400, align, fill: muted }); y += T.slh; }
  }
  function drawGroup(p, n, th, col) {
    const size = n.size || 14, k = n.shape || 'area', lane = k === 'lane', lanev = k === 'lanev';
    p.path(rr(n.x, n.y, n.w, n.h, lane || lanev ? 4 : 14), { fill: n.wash ? mix(th.bg, n.wash, 0.35) : mix(th.bg, col, th.soft * (k === 'zone' ? 0.25 : 0.45)), stroke: mix(col, th.bg, k === 'zone' ? 0 : 0.35), width: k === 'zone' ? 1.8 : 1.4, dash: k === 'zone' ? [9, 6] : null });
    if (lane || lanev) {
      p.path(lane ? rr(n.x, n.y, 128, n.h, 4) : rr(n.x, n.y, n.w, 40, 4), { fill: n.wash ? mix(th.bg, n.wash, 0.8) : mix(th.bg, col, Math.min(0.9, th.soft * 2)), stroke: mix(col, th.bg, 0.35), width: 1.4 });
      const on = n.wash ? inkOn(mix(th.bg, n.wash, 0.8)) : th.ink, lines = wrap((n.tag ? n.tag + '\n' : '') + n.text, lane ? 104 : n.w - 24, size, 700); const cx = lane ? n.x + 64 : n.x + n.w / 2, cy = lane ? n.y + n.h / 2 : n.y + 20;
      lines.forEach((l, i) => p.text(l, cx, cy + (i - (lines.length - 1) / 2) * size * 1.25, { size, weight: n.tag && !i ? 500 : 700, fill: on }));
      return;
    }
    let x = n.x + 16;
    if (n.icon || n.img) { drawIcon(p, n, x, n.y + 10, 20, col); x += 28; }
    if (n.tag) { p.text(n.tag, x, n.y + 21, { size: size * 0.82, align: 'left', fill: th.muted }); x += measure(n.tag, size * 0.82, 400) + 8; }
    if (n.text) p.text(n.text, x, n.y + 21, { size, weight: 700, align: 'left', fill: n.fill === 'ink' || n.wash ? th.ink : mix(col, th.ink, 0.25) });
    if (n.sub) p.text(n.sub, x + measure(n.text || '', size, 700) + (n.text ? 10 : 0), n.y + 21, { size: size * 0.82, align: 'left', fill: th.muted });
  }

  const HEADS = [['arrow', 'Arrow'], ['open', 'Open arrow'], ['none', 'None'], ['dot', 'Dot'], ['diamond', 'Diamond'], ['many', 'Many (crow’s foot)'], ['cross', 'Cross']];
  function head(p, type, x, y, a, col, w, bg) {
    if (!type || type === 'none') return;
    const L = 9 + w * 1.4, H = 4 + w * 1.1, c = Math.cos(a), s = Math.sin(a);
    const q = (dx, dy) => r1(x + dx * c - dy * s) + ' ' + r1(y + dx * s + dy * c);
    if (type === 'arrow') p.path('M' + q(0, 0) + 'L' + q(-L, H) + 'L' + q(-L * 0.78, 0) + 'L' + q(-L, -H) + 'Z', { fill: col, stroke: col, width: 1 });
    else if (type === 'open') p.path('M' + q(-L, H) + 'L' + q(0, 0) + 'L' + q(-L, -H), { stroke: col, width: w });
    else if (type === 'dot') p.path(circle(x - c * 4, y - s * 4, 4 + w * 0.4), { fill: col });
    else if (type === 'diamond') p.path('M' + q(0, 0) + 'L' + q(-L * 0.8, H) + 'L' + q(-L * 1.6, 0) + 'L' + q(-L * 0.8, -H) + 'Z', { fill: bg, stroke: col, width: 1.5 });
    else if (type === 'many') p.path('M' + q(0, H * 1.2) + 'L' + q(-L, 0) + 'L' + q(0, -H * 1.2) + 'M' + q(-L, 0) + 'L' + q(0, 0), { stroke: col, width: w });
    else if (type === 'cross') p.path('M' + q(-L, H) + 'L' + q(-2, -H) + 'M' + q(-L, -H) + 'L' + q(-2, H), { stroke: col, width: w });
  }
  /** A connector up to u of its length: line and heads. Its label is edgeLabel(), painted over whatever moves along it. */
  function drawEdge(p, e, g, th, u) {
    const col = e.color ? colour(e.color, th) : th.line, w = e.width || 2;
    const dash = e.line === 'dashed' ? [8, 6] : e.line === 'dotted' ? [1.5, 5.5] : null;
    p.path(part(g, u), { stroke: col, width: w, dash });
    const a1 = e.a1 === undefined ? 'arrow' : e.a1;
    if (u >= 1 || u > 0.02) { const t = at(g, u); if (u >= 1 || a1 === 'arrow' || a1 === 'open') head(p, a1, t.x, t.y, u >= 1 ? endAngle(g) : t.a, col, w, th.bg); }
    if (e.a0 && e.a0 !== 'none') { const s = g.pts[0], b = g.pts[1] || s; head(p, e.a0, s[0], s[1], Math.atan2(s[1] - b[1], s[0] - b[0]), col, w, th.bg); }
  }
  function edgeLabel(p, e, g, th, u, o) {
    const col = e.color ? colour(e.color, th) : th.line, num = o && o.num;
    if ((e.text || num) && u > 0.5) {
      p.group(clamp((u - 0.5) * 4, 0, 1), null, () => {
        const size = e.size || 12.5, lines = wrap(e.text, 190, size, 600), wd = lines.length ? Math.max.apply(null, lines.map((l) => measure(l, size, 600))) : 0, ht = lines.length * size * 1.25;
        const nw = num ? 20 : 0, W = wd + nw + (wd ? 12 : 0) + (num && wd ? 2 : 0), x = g.mid.x - W / 2, y = g.mid.y;
        if (wd) p.path(rr(x, y - ht / 2 - 3, W, ht + 6, 6), { fill: th.bg, plate: true });
        if (num) { const cx = wd ? x + 12 : g.mid.x; p.path(circle(cx, y, 10.5), { fill: th.bg, plate: true }); p.path(circle(cx, y, 9.5), { fill: th.accent, stroke: th.bg, width: 1.5 }); p.text(String(num), cx, y, { size: 11, weight: 700, fill: inkOn(th.accent) }); }
        lines.forEach((l, i) => p.text(l, x + nw + (wd + 12 + (num ? 2 : 0)) / 2, y + (i - (lines.length - 1) / 2) * size * 1.25, { size, weight: 600, fill: e.color ? mix(col, th.ink, 0.35) : th.ink }));
      });
    }
  }
  function endAngle(g) { const n = g.pts.length, a = g.pts[Math.max(0, n - 2)], b = g.pts[n - 1]; return Math.atan2(b[1] - a[1], b[0] - a[0]); }

  /* ------------------------------------------------------------------ */
  /* a scene: items, a timeline and one frame                           */
  /* ------------------------------------------------------------------ */
  const MODES = [['flow', 'Live flow', 'Everything is on screen and the connectors keep moving. Loops without a jump.'], ['build', 'Build up', 'Boxes and lines arrive step by step, with a caption for each step.'], ['walk', 'Walkthrough', 'The whole picture stays; each step lights up its part and dims the rest.']];
  const union = (list) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const o of list) { a = Math.min(a, o.x); b = Math.min(b, o.y); c = Math.max(c, o.x + o.w); d = Math.max(d, o.y + o.h); } return a > c ? { x: 0, y: 0, w: 400, h: 240 } : { x: a, y: b, w: c - a, h: d - b }; };
  /**
   * scene({ items, steps, anim, theme, title, subtitle, meta }): items are
   * [{ id, box, draw(p, progress), flow?(T) → flow, over?(p, progress), edge }]
   * in paint order (over is painted on top of the flow: a label); steps are [{ title, text, secs, items: [ids] }].
   */
  function scene(o) {
    const anim = Object.assign({ mode: 'flow', enter: 'fade', loop: 6, hold: 1.6, caption: true, camera: false }, o.anim);
    const steps = (o.steps || []).map((s) => Object.assign({}, s)).filter((s) => s.items.length || s.text || s.title);
    const mode = steps.length ? anim.mode : 'flow';
    const first = new Map(), member = new Map(), near = new Map();
    let t = mode === 'walk' ? 1.2 : 0.3, dur;
    if (mode === 'flow') dur = clamp(anim.loop, 2, 30);
    else {
      steps.forEach((s, i) => { s.start = t; s.secs = clamp(Number(s.secs) || 2.5, 0.8, 30); t += s.secs; s.end = t; s.items.forEach((id, j) => { if (!first.has(id)) first.set(id, [i, j]); if (!member.has(id)) member.set(id, []); member.get(id).push(i); });
        /* the boxes a lit connector joins stay readable */
        for (const id of s.near || []) { if (!near.has(id)) near.set(id, []); near.get(id).push(i); } });
      dur = t + anim.hold;
    }
    const byId = new Map(o.items.map((x) => [x.id, x]));
    const bounds = o.bounds || union(o.items.map((x) => x.box));
    for (const x of o.items) if (x.flow) x.fl = x.flow(dur);
    const DIM = 0.22, IN = 0.45;
    const envelope = (s, q) => Math.min(ease((q - s.start) / 0.4), 1 - ease((q - s.end + 0.15) / 0.4));
    function overview(q) { if (!steps.length) return 1; return Math.max(1 - ease((q - steps[0].start) / 0.4), ease((q - steps[steps.length - 1].end + 0.15) / 0.4)); }
    /** { a: opacity, p: progress of its entrance, hot: how much this is the current step } */
    function state(id, q) {
      if (mode === 'flow') return { a: 1, p: 1, hot: 0, fl: 1 };
      if (mode === 'walk') {
        let f = 0; for (const i of member.get(id) || []) f = Math.max(f, envelope(steps[i], q));
        let c = 0; for (const i of near.get(id) || []) c = Math.max(c, envelope(steps[i], q));
        const ov = overview(q), a = Math.max(DIM, f, ov, c * 0.7); return { a, p: 1, hot: f * (1 - ov), fl: Math.max(f, ov) };
      }
      const at0 = first.get(id); if (!at0) return { a: 1, p: 1, hot: 0, fl: 1 };
      const s = steps[at0[0]], stag = Math.min(0.35, (s.secs * 0.45) / Math.max(1, s.items.length)), t0 = s.start + at0[1] * stag, u = clamp((q - t0) / (byId.get(id) && byId.get(id).edge ? 0.7 : IN), 0, 1);
      let hot = 0; for (const i of member.get(id)) hot = Math.max(hot, envelope(steps[i], q));
      return { a: byId.get(id) && byId.get(id).edge ? (u > 0 ? 1 : 0) : ease(u), p: u, hot: u >= 1 ? hot : 0, fl: u >= 1 ? 1 : 0 };
    }
    function stepAt(q) { if (mode === 'flow') return -1; for (let i = steps.length - 1; i >= 0; i--) if (q >= steps[i].start) return i; return -1; }
    function boxOf(s) {
      const l = s.items.map((id) => byId.get(id)).filter(Boolean).map((x) => x.box); if (!l.length) return bounds;
      const u = union(l), pad = 60, w = Math.max(u.w + 2 * pad, bounds.w * 0.42), h = Math.max(u.h + 2 * pad, bounds.h * 0.42); return { x: u.x + u.w / 2 - w / 2, y: u.y + u.h / 2 - h / 2, w, h };
    }
    /** The part of the drawing the camera frames at q. */
    function view(q) {
      if (!anim.camera || mode === 'flow') return bounds;
      const i = stepAt(q); let from = bounds, to = bounds, u = 1;
      if (i >= 0) { to = boxOf(steps[i]); from = i ? boxOf(steps[i - 1]) : bounds; u = ease((q - steps[i].start) / 0.9); if (i === steps.length - 1 && q > steps[i].end) { from = to; to = bounds; u = ease((q - steps[i].end) / 0.9); } }
      const m = (k) => lerp(from[k], to[k], u); return { x: m('x'), y: m('y'), w: m('w'), h: m('h') };
    }
    const made = { items: o.items, byId, steps, mode, anim, dur, bounds, state, stepAt, view, theme: o.theme, title: o.title || '', subtitle: o.subtitle || '', meta: o.meta || '', overview, stepLabel: o.stepLabel, tune: o.tune, key: o.key || null };
    /* tune(scene) may change how a scene plays; it travels with every variant made for an export */
    if (o.tune) o.tune(made);
    return made;
  }

  /* Paint the drawing itself (no title, no caption). ft is the clock for
     moving things: equal to t in an export, free-running in the editor. */
  function paintScene(p, sc, t, ft) {
    const th = sc.theme;
    for (const it of sc.items) {
      const s = p.anim ? { a: 1, p: 1, hot: 0, fl: 1 } : sc.state(it.id, t);
      if (s.a <= 0.002) continue;
      let tf = null;
      if (!it.edge && s.p < 1 && sc.anim.enter !== 'fade') { const u = ease(s.p); tf = sc.anim.enter === 'rise' ? { y: (1 - u) * 18 } : { s: 0.8 + 0.2 * u, cx: it.box.x + it.box.w / 2, cy: it.box.y + it.box.h / 2 }; }
      p.group(s.a, tf, () => {
        if (!it.edge && s.hot > 0.02 && !it.quiet) p.group(s.hot * 0.55, null, () => p.path(rr(it.box.x - 7, it.box.y - 7, it.box.w + 14, it.box.h + 14, 17), { stroke: th.accent, width: 3 }));
        it.draw(p, it.edge ? ease(s.p) : 1);
      }, (q) => sc.state(it.id, q).a);
      if (it.fl && s.fl > 0.02) p.group(s.fl, null, () => p.flow(it.fl, ft === undefined ? t : ft), (q) => sc.state(it.id, q).fl);
      if (it.over) p.group(s.a, null, () => it.over(p, it.edge ? ease(s.p) : 1), (q) => sc.state(it.id, q).a);
    }
  }

  const PRESETS = { auto: ['The diagram’s own shape'], wide: ['Widescreen 16:9 (slides, video)', 1920, 1080], hd: ['Widescreen 1280 × 720', 1280, 720], square: ['Square 1:1 (LinkedIn)', 1080, 1080], portrait: ['Portrait 4:5 (feeds)', 1080, 1350], tall: ['Vertical 9:16 (stories)', 1080, 1920] };
  function bands(sc, LW, capt) {
    const m = 36, title = sc.title ? 26 + wrap(sc.title, LW - 2 * m, 28, 700, true).length * 36 + (sc.subtitle ? wrap(sc.subtitle, LW - 2 * m, 16, 400).length * 22 : 0) : 0;
    const cap = capt && sc.steps.length && sc.mode !== 'flow' && sc.anim.caption ? 116 : 0, base = cap ? cap : sc.meta ? 40 : m, key = legend(sc, LW - 2 * m);
    return { m, top: title ? title + 16 : m, bottom: base + (key ? key.h + 24 : 0), base, cap, key };
  }
  /**
   * The key as a panel no wider than W: { w, h, draw(p, x, y) }, or null when
   * the scene has none. sc.key is { title, items, boxes, lines }: boxes and
   * lines say which rows it needs.
   */
  function legend(sc, W) {
    const k = sc.key; if (!k || !k.items.length || !(k.boxes || k.lines)) return null;
    const th = sc.theme, fs = 12.5, lead = 52, pad = 14, RH = 23, cells = k.items.map((i) => ({ i, w: 42 + Math.ceil(measure(i.name, fs, 500)) + 18 })), room = Math.max(120, W - 2 * pad - lead), bands0 = [[]]; let used = 0;
    for (const c of cells) { const b = bands0[bands0.length - 1]; if (b.length && used + c.w - 18 > room) { bands0.push([c]); used = c.w; } else { b.push(c); used += c.w; } }
    const rows = [k.boxes && 'Boxes', k.lines && 'Lines'].filter(Boolean), widest = Math.max.apply(null, bands0.map((b) => b.reduce((a, c) => a + c.w, 0)));
    const w = Math.min(Math.max(widest + lead + 2 * pad - 14, measure(k.title, 13.5, 700) + 2 * pad), W), h = 34 + bands0.length * rows.length * RH + (bands0.length - 1) * 7 + 6;
    return { w, h, draw(p, x, y) {
      p.path(rr(x, y, w, h, 6), { fill: th.bg, stroke: mix(th.bg, th.ink, 0.45), width: 1.2 }); p.text(k.title, x + pad, y + 18, { size: 13.5, weight: 700, align: 'left', fill: th.ink });
      let y0 = y + 34;
      for (const b of bands0) {
        rows.forEach((r) => {
          const cy = y0 + RH / 2 - 1; let cx = x + pad + lead; p.text(r, x + pad, cy, { size: fs, align: 'left', fill: th.muted });
          for (const c of b) {
            if (r === 'Boxes') p.path(rr(cx, cy - 7.5, 32, 15, 2), { fill: c.i.fill, stroke: mix(c.i.fill, inkOn(c.i.fill), 0.7), width: 1.2 }); else { const q = seen(c.i.line, th); p.path('M' + r1(cx) + ' ' + r1(cy) + 'H' + r1(cx + 24), { stroke: q, width: 2.4 }); head(p, 'arrow', cx + 32, cy, 0, q, 2, th.bg); }
            p.text(c.i.name, cx + 40, cy, { size: fs, weight: 500, align: 'left', fill: th.ink }); cx += c.w;
          }
          y0 += RH;
        }); y0 += 7;
      }
    } };
  }
  /** Pixel size and the logical size a preset lays the frame out in. */
  function frameSize(sc, preset, longest) {
    const P = PRESETS[preset] || PRESETS.auto; let LW, LH, W, H;
    if (P[1]) { W = P[1]; H = P[2]; const s = Math.min(W, H) / 900; LW = W / s; LH = H / s; }
    else { LW = Math.max(sc.bounds.w + 72, sc.key ? 780 : sc.steps.length && sc.mode !== 'flow' ? 640 : 360); const b = bands(sc, LW, true); LH = sc.bounds.h + b.top + b.bottom + 8;
      /* a very wide or tall drawing is laid out smaller, so that its title and captions stay in proportion; the pixels stay the same */
      const q = Math.min(1, 1800 / LW, Math.max(1500 / LH, 700 / LW)); W = LW; if (q < 1) { LW *= q; const c = bands(sc, LW, true); LH = sc.bounds.h * q + c.top + c.bottom + 8; } H = LH * W / LW; }
    if (longest) { const k = longest / Math.max(W, H); W *= k; H *= k; }
    const even = (v) => Math.max(2, Math.round(v / 2) * 2);
    return { W: even(W), H: even(H), LW, LH };
  }
  /** Where the drawing sits in the frame: frame = scene × s + (x, y). */
  function frameView(sc, t, LW, LH, still, whole) {
    const b = bands(sc, LW, !still), w = LW - 24, h = Math.max(40, LH - b.top - b.bottom), v = whole ? sc.bounds : sc.view(t);
    const s = Math.min((w - 24) / Math.max(1, v.w), h / Math.max(1, v.h), 2.2);
    return { x: LW / 2 - (v.x + v.w / 2) * s, y: b.top + h / 2 - (v.y + v.h / 2) * s, s };
  }
  /**
   * One frame at t, into any painter, in logical units LW × LH.
   * o: { transparent, ft, still: true hides captions }.
   */
  function drawFrame(p, sc, t, LW, LH, o) {
    o = o || {};
    const th = sc.theme, b = bands(sc, LW, !o.still);
    if (!o.transparent) {
      p.path('M0 0H' + r1(LW) + 'V' + r1(LH) + 'H0Z', { fill: th.bg });
      if (th.grid) { let d = ''; for (let x = 24; x < LW; x += 24) d += 'M' + x + ' 0V' + r1(LH); for (let y = 24; y < LH; y += 24) d += 'M0 ' + y + 'H' + r1(LW); p.path(d, { stroke: th.grid, width: 1 }); }
    }
    let y = 26;
    if (sc.title) {
      for (const l of wrap(sc.title, LW - 2 * b.m, 28, 700, true)) { p.text(l, b.m, y + 18, { size: 28, weight: 700, head: true, align: 'left', fill: th.ink }); y += 36; }
      if (sc.subtitle) for (const l of wrap(sc.subtitle, LW - 2 * b.m, 16, 400)) { p.text(l, b.m, y + 11, { size: 16, align: 'left', fill: th.muted }); y += 22; }
    }
    const f = frameView(sc, t, LW, LH, o.still, p.anim);
    p.view(f.x, f.y, f.s, sc.anim.camera && sc.mode !== 'flow' && !p.anim ? { x: 0, y: b.top - 6, w: LW, h: LH - b.top - b.bottom + 12 } : null, () => paintScene(p, sc, t, o.ft));
    if (b.key) b.key.draw(p, b.m, LH - b.base - b.key.h - (b.cap ? 2 : 0));
    if (b.cap) {
      const y0 = LH - b.cap + 26, n = sc.steps.length;
      if (!p.anim) p.path(rr(b.m, y0 - 8, (LW - 2 * b.m) * clamp(t / sc.dur, 0, 1), 3, 1.5), { fill: th.accent });
      p.path(rr(b.m, y0 - 8, LW - 2 * b.m, 3, 1.5), { fill: mix(th.bg, th.ink, 0.12) });
      if (!p.anim) p.path(rr(b.m, y0 - 8, Math.max(3, (LW - 2 * b.m) * clamp(t / sc.dur, 0, 1)), 3, 1.5), { fill: th.accent });
      const one = (i) => {
        const st = sc.steps[i], x = b.m + 50, w = LW - b.m - x, ttl = st.title || 'Step ' + (i + 1);
        p.path(circle(b.m + 18, y0 + 30, 17), { fill: th.accent }); p.text(String(i + 1), b.m + 18, y0 + 30, { size: 16, weight: 700, fill: inkOn(th.accent) });
        let tl = wrap(ttl, w, 20, 700, true).slice(0, st.text ? 1 : 2), yy = st.text ? y0 + 19 : y0 + 30 - (tl.length - 1) * 13;
        for (const l of tl) { p.text(l, x, yy, { size: 20, weight: 700, head: true, align: 'left', fill: th.ink }); yy += 26; }
        for (const l of wrap(st.text, w, 15.5, 400).slice(0, 2)) { p.text(l, x, yy, { size: 15.5, align: 'left', fill: th.muted }); yy += 20; }
      };
      const show = (i) => (q) => { const st = sc.steps[i], end = i === n - 1 ? 1e9 : st.end; return Math.min(ease((q - st.start) / 0.3), q >= end ? 0 : 1); };
      if (p.anim) for (let i = 0; i < n; i++) p.group(1, null, () => one(i), show(i));
      else { const i = sc.stepAt(t); if (i >= 0) p.group(show(i)(t), null, () => one(i)); }
    } else if (sc.meta) p.text(sc.meta, LW - b.m, LH - 20, { size: 12, align: 'right', fill: th.muted });
    if (b.cap && sc.meta) p.text(sc.meta, LW - b.m, Math.max(20, b.top - 22), { size: 12, align: 'right', fill: th.muted });
  }
  /** The moment that best shows step i: its items in, the next not begun. */
  const stepMoment = (sc, i) => { const s = sc.steps[i]; return Math.max(s.start, s.end - 0.2); };
  /** The moment with everything on the screen. */
  const fullMoment = (sc) => (sc.mode === 'flow' ? 0 : sc.dur - 0.01);

  /* ------------------------------------------------------------------ */
  /* the diagram document                                               */
  /* ------------------------------------------------------------------ */
  let seq = 0;
  const uid = (p) => (p || 'n') + Date.now().toString(36).slice(-4) + (++seq).toString(36);
  function blank() { return { v: 1, title: '', subtitle: '', theme: 'boardroom', brand: '', meta: '', dir: 'LR', nodes: [], edges: [], steps: [], anim: { mode: 'flow', enter: 'rise', loop: 6, hold: 1.6, caption: true, camera: false, numbers: false } }; }
  const num = (v, d, a, b) => { v = Number(v); return isFinite(v) ? clamp(v, a, b) : d; };
  const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
  const oneOf = (v, list, d) => (list.indexOf(v) >= 0 ? v : d);
  const col = (v) => (HEX.test(v || '') ? v.toLowerCase() : Number(v) >= 1 && Number(v) <= 8 ? Math.round(Number(v)) : undefined);
  /** Take a file or a link from anywhere and keep only what the engine knows. */
  function normalise(raw) {
    const d = blank(); if (!raw || typeof raw !== 'object') return d;
    d.title = str(raw.title, 200); d.subtitle = str(raw.subtitle, 300); d.meta = str(raw.meta, 160);
    d.theme = THEMES[raw.theme] ? raw.theme : 'boardroom'; d.brand = HEX.test(raw.brand || '') ? raw.brand : ''; d.dir = oneOf(raw.dir, ['LR', 'TB', ''], 'LR');
    if (raw.key && typeof raw.key === 'object') d.key = impactKey(raw.key);
    const key = d.key || impactKey(), wears = (o, x) => { if (statusOf(key, x.impact)) { o.impact = x.impact; d.key = key; } };
    const seen = new Set();
    for (const n of Array.isArray(raw.nodes) ? raw.nodes.slice(0, 1000) : []) {
      if (!n || typeof n !== 'object') continue; const id = str(String(n.id || ''), 60) || uid('n'); if (seen.has(id)) continue; seen.add(id);
      const type = oneOf(n.type, ['node', 'group', 'text'], 'node'), sh = type === 'group' ? oneOf(n.shape, Object.keys(GROUPS), 'area') : type === 'text' ? undefined : (S[n.shape] ? n.shape : 'round');
      const base = type === 'group' ? GROUPS[sh] : type === 'text' ? { w: 240, h: 30 } : S[sh];
      const o = { id, type, shape: sh, x: num(n.x, 0, -1e5, 1e5), y: num(n.y, 0, -1e5, 1e5), w: num(n.w, base.w, 16, 6000), h: num(n.h, base.h, 16, 6000), text: str(n.text, 600) };
      if (n.sub) o.sub = str(n.sub, 400); if (ICONS[n.icon]) o.icon = n.icon; if (n.iconPos === 'top') o.iconPos = 'top';
      if (/^data:image\/(png|jpeg|webp|svg\+xml|gif);/.test(n.img || '')) o.img = n.img;
      const c = col(n.color); if (c) o.color = c; if (n.fill && n.fill !== 'soft') o.fill = oneOf(n.fill, ['solid', 'outline'], undefined);
      if (n.size) o.size = num(n.size, 15, 8, 72); if (n.badge) o.badge = str(n.badge, 20); if (col(n.badgeColor)) o.badgeColor = col(n.badgeColor);
      if (n.dash) o.dash = true; if (n.bold === false) o.bold = false; if (n.align === 'center') o.align = 'center'; if (n.parent) o.parent = String(n.parent);
      if (type !== 'text') wears(o, n); d.nodes.push(o);
    }
    const byId = new Map(d.nodes.map((n) => [n.id, n]));
    for (const n of d.nodes) { let p = n.parent, k = 0; while (p) { const g = byId.get(p); if (!g || g.type !== 'group' || g === n || k++ > 20) { delete n.parent; break; } p = g.parent; } }
    for (const e of Array.isArray(raw.edges) ? raw.edges.slice(0, 2000) : []) {
      if (!e || !byId.has(String(e.from)) || !byId.has(String(e.to))) continue; const id = str(String(e.id || ''), 60) || uid('e'); if (seen.has(id)) continue; seen.add(id);
      const o = { id, from: String(e.from), to: String(e.to), text: str(e.text, 300) };
      if (e.fs) o.fs = oneOf(e.fs, ['l', 'r', 't', 'b'], undefined); if (e.ts) o.ts = oneOf(e.ts, ['l', 'r', 't', 'b'], undefined);
      if (e.line) o.line = oneOf(e.line, ['solid', 'dashed', 'dotted'], 'solid'); if (e.route) o.route = oneOf(e.route, ['ortho', 'curve', 'straight'], 'ortho');
      if (e.a0) o.a0 = oneOf(e.a0, HEADS.map((h) => h[0]), 'none'); if (e.a1) o.a1 = oneOf(e.a1, HEADS.map((h) => h[0]), 'arrow');
      if (e.flow) o.flow = oneOf(e.flow, FLOWS.map((h) => h[0]), 'dots'); if (e.speed) o.speed = num(e.speed, 1, 0.25, 4); if (e.rev) o.rev = oneOf(e.rev, [1, 2], 0);
      const c = col(e.color); if (c) o.color = c; if (e.width) o.width = num(e.width, 2, 1, 8); if (e.lp !== undefined) o.lp = num(e.lp, 0.5, 0, 1);
      wears(o, e); d.edges.push(o);
    }
    for (const s of Array.isArray(raw.steps) ? raw.steps.slice(0, 200) : []) if (s && typeof s === 'object') d.steps.push({ id: uid('s'), title: str(s.title, 160), text: str(s.text, 400), secs: num(s.secs, 2.5, 0.8, 30), items: (Array.isArray(s.items) ? s.items : []).map(String).filter((i) => seen.has(i)) });
    const a = raw.anim || {};
    d.anim = { mode: oneOf(a.mode, MODES.map((m) => m[0]), 'flow'), enter: oneOf(a.enter, ['fade', 'rise', 'pop'], 'rise'), loop: num(a.loop, 6, 2, 30), hold: num(a.hold, 1.6, 0, 10), caption: a.caption !== false, camera: !!a.camera, numbers: !!a.numbers };
    return d;
  }
  /** Groups first (outermost at the back), then lines, then boxes. */
  function paintOrder(doc) {
    const by = new Map(doc.nodes.map((n) => [n.id, n])), depth = (n) => { let k = 0, p = n.parent; while (p && by.get(p) && k < 20) { k++; p = by.get(p).parent; } return k; };
    return doc.nodes.filter((n) => n.type === 'group').sort((a, b) => depth(a) - depth(b));
  }
  function nodeBox(n) {
    if (n.type !== 'node') return { x: n.x, y: n.y, w: n.w, h: n.type === 'text' ? Math.max(n.h, wrap(n.text, n.w, n.size || 18, n.bold === false ? 400 : 700).length * (n.size || 18) * 1.3) : n.h };
    const s = S[n.shape] || S.round, T = s.label ? nodeText(n) : null;
    if (s.label === 'under') { const w = T.lines.concat(T.subs).length ? T.w : n.w; return { x: n.x + n.w / 2 - Math.max(n.w, w) / 2, y: n.y, w: Math.max(n.w, w), h: n.h + 7 + T.th }; }
    if (s.label === 'below') return { x: n.x, y: n.y, w: n.w, h: Math.max(n.h, (n.shape === 'icon' ? Math.min(n.w, n.h - 42, 64) + 8 : 2 + Math.min(n.w * 0.19, 17) * 4.3 + 8) + T.th) };
    return { x: n.x, y: n.y - (n.badge ? 10 : 0), w: n.w + (n.badge ? 6 : 0), h: n.h + (n.badge ? 10 : 0) };
  }
  /** The document in the colours of its key: every box and line with a status, dressed. */
  function dressed(doc, th) { const key = doc.key; if (!key) return doc; const f = (o) => (o.impact ? wear(o, key, th) : o); return Object.assign({}, doc, { nodes: doc.nodes.map(f), edges: doc.edges.map(f) }); }
  /** What the legend shows for these boxes and lines, or null. */
  function keyFor(key, nodes, edges) {
    if (!key || !key.legend) return null; const N = nodes.filter((n) => statusOf(key, n.impact)), E = edges.filter((e) => statusOf(key, e.impact)), on = new Set(N.concat(E).map((o) => o.impact));
    return on.size ? { title: key.title, items: key.used ? key.items.filter((i) => on.has(i.id)) : key.items, boxes: N.length > 0, lines: E.length > 0 } : null;
  }
  function diagramScene(doc, geos) {
    const th = theme(doc.theme, doc.brand), geo = geos || route(doc), key = keyFor(doc.key, doc.nodes, doc.edges); doc = dressed(doc, th);
    const items = [], below = new Set();
    for (const e of doc.edges) { const q = geo.get(e.id); if (q) { if (q.sa === 'b') below.add(e.from); if (q.sb === 'b') below.add(e.to); } }
    const nums = new Map(); if (doc.anim.numbers) doc.steps.forEach((s, i) => s.items.forEach((id) => { if (geo.has(id) && !nums.has(id)) nums.set(id, i + 1); }));
    for (const g of paintOrder(doc)) items.push({ id: g.id, box: { x: g.x, y: g.y, w: g.w, h: g.h }, quiet: true, draw: (p) => drawNode(p, g, th) });
    for (const e of doc.edges) {
      const g = geo.get(e.id); if (!g) continue;
      const xs = g.pts.map((q) => q[0]), ys = g.pts.map((q) => q[1]), x = Math.min.apply(null, xs), y = Math.min.apply(null, ys);
      const lw = e.text ? Math.min(202, measure(e.text, 12.5, 600) + 12) / 2 : 0, x0 = Math.min(x, g.mid.x - lw), x1 = Math.max(Math.max.apply(null, xs), g.mid.x + lw);
      items.push({ id: e.id, edge: true, box: { x: x0, y, w: x1 - x0, h: Math.max.apply(null, ys) - y }, draw: (p, u) => drawEdge(p, e, g, th, u), over: e.text || nums.has(e.id) ? (p, u) => edgeLabel(p, e, g, th, u, { num: nums.get(e.id) }) : null, flow: (e.flow || 'dots') === 'none' ? null : (T) => flowOf(g, { type: e.flow || 'dots', speed: e.speed, rev: e.rev, color: e.color ? colour(e.color, th) : th.accent, halo: th.bg, width: e.width || 2 }, T) });
    }
    for (const n of doc.nodes) if (n.type !== 'group') items.push({ id: n.id, box: nodeBox(n), draw: (p) => drawNode(p, n, th, below.has(n.id)), quiet: n.type === 'text' });
    /* a container is lit with whatever inside it is lit, and never hides its own contents */
    const steps = doc.steps.map((s) => {
      const add = new Set(s.items), by = new Map(doc.nodes.map((n) => [n.id, n]));
      const pre = []; for (const id of s.items) { let p = by.get(id) && by.get(id).parent, k = 0; while (p && by.get(p) && k++ < 20) { if (!add.has(p)) { add.add(p); pre.unshift(p); } p = by.get(p).parent; } }
      const near = []; for (const e of doc.edges) if (add.has(e.id)) near.push(e.from, e.to);
      return Object.assign({}, s, { items: pre.concat(s.items), near });
    });
    const sc = scene({ items, steps, anim: doc.anim, theme: th, title: doc.title, subtitle: doc.subtitle, meta: doc.meta, key });
    sc.geo = geo; return sc;
  }

  /**
   * Steps written from the arrows: start where nothing points in, then follow
   * the connectors outwards, one step per connector (or per wave of them when
   * there are more than twelve).
   */
  function autoSteps(doc) {
    const N = doc.nodes.filter((n) => n.type === 'node'), by = new Map(doc.nodes.map((n) => [n.id, n])), indeg = new Map(N.map((n) => [n.id, 0]));
    const E = doc.edges.filter((e) => by.has(e.from) && by.has(e.to)); E.forEach((e) => { if (e.from !== e.to) indeg.set(e.to, (indeg.get(e.to) || 0) + 1); });
    const name = (id) => ((by.get(id) || {}).text || 'this').split('\n')[0];
    const pos = (n) => (doc.dir === 'TB' ? n.y * 3 + n.x : n.x * 3 + n.y);
    const seen = new Set(), steps = [], linked = new Set([].concat(...E.map((e) => [e.from, e.to])));
    const byPos = N.slice().sort((a, b) => pos(a) - pos(b));
    let starts = byPos.filter((n) => linked.has(n.id) && !indeg.get(n.id)); if (!starts.length && byPos.length) starts = byPos.filter((n) => linked.has(n.id)).slice(0, 1);
    if (!starts.length) return byPos.map((n) => ({ id: uid('s'), title: name(n.id), text: n.sub || '', secs: 2, items: [n.id] }));
    const wave = E.length > 12, done = new Set(), queue = starts.map((n) => n.id); queue.forEach((i) => seen.add(i));
    steps.push({ id: uid('s'), title: starts.length === 1 ? name(starts[0].id) : 'Where it starts', text: starts.length === 1 ? (starts[0].sub || '') : starts.map((n) => name(n.id)).join(', '), secs: 2, items: queue.slice() });
    let front = queue.slice(), guard = 0;
    while (guard++ < 500) {
      const out = E.filter((e) => !done.has(e.id) && front.indexOf(e.from) >= 0).sort((a, b) => front.indexOf(a.from) - front.indexOf(b.from) || pos(by.get(a.to)) - pos(by.get(b.to)));
      if (!out.length) { const rest = E.filter((e) => !done.has(e.id)); if (!rest.length) break; const id = rest[0].from; front = [id]; if (!seen.has(id)) { seen.add(id); steps.push({ id: uid('s'), title: name(id), text: '', secs: 2, items: [id] }); } continue; }
      const next = [];
      const visit = (e) => { done.add(e.id); const l = [e.id]; if (!seen.has(e.to)) { seen.add(e.to); next.push(e.to); l.push(e.to); } return l; };
      if (wave) steps.push({ id: uid('s'), title: out.length === 1 ? (out[0].text || name(out[0].from) + ' → ' + name(out[0].to)) : 'To ' + Array.from(new Set(out.map((e) => name(e.to)))).slice(0, 3).join(', '), text: out.filter((e) => e.text).slice(0, 3).map((e) => e.text).join('; '), secs: 3, items: [].concat(...out.map(visit)) });
      else for (const e of out) steps.push({ id: uid('s'), title: e.text || name(e.from) + ' → ' + name(e.to), text: e.text ? name(e.from) + ' → ' + name(e.to) : (by.get(e.to).sub || ''), secs: 2.5, items: visit(e) });
      front = next.length ? next : [];
    }
    const loose = byPos.filter((n) => !linked.has(n.id)); if (loose.length) steps.push({ id: uid('s'), title: 'Also in the picture', text: loose.map((n) => name(n.id)).slice(0, 5).join(', '), secs: 2, items: loose.map((n) => n.id) });
    return steps;
  }

  /** One step for each status in use, in the order of the key: a release, told change by change. */
  function impactSteps(doc) {
    const key = doc.key; if (!key) return []; const by = new Map(doc.nodes.map((n) => [n.id, n])), first = (id) => ((by.get(id) || {}).text || '').split('\n')[0], out = [], some = (n, a, b) => n + ' ' + (n === 1 ? a : b);
    for (const i of key.items) {
      const N = doc.nodes.filter((n) => n.impact === i.id), E = doc.edges.filter((e) => e.impact === i.id); if (!N.length && !E.length) continue;
      const names = N.map((n) => first(n.id)).concat(E.map((e) => e.text || first(e.from) + ' → ' + first(e.to))).filter(Boolean);
      out.push({ id: uid('s'), title: i.name.charAt(0).toUpperCase() + i.name.slice(1) + ': ' + [N.length && some(N.length, 'box', 'boxes'), E.length && some(E.length, 'line', 'lines')].filter(Boolean).join(', '), text: names.slice(0, 6).join(', ') + (names.length > 6 ? ' and ' + (names.length - 6) + ' more' : ''), secs: 3.5, items: N.concat(E).map((o) => o.id) });
    }
    return out;
  }

  Object.assign(K, { seen, impactKey, statusOf, statusNamed, wear, dressed, keyFor, legend, impactSteps, clamp, lerp, ease, esc, mix, inkOn, contrast, THEMES, COLOUR_NAMES, theme, colour, ICONS, iconPath, guessIcon, measure, wrap, ready, canvasPainter, svgPainter, FLOWS, HEADS, MODES, PRESETS, SHAPES: S, GROUPS, polyline, bezier, at, part, distTo, circle, rr, route, portOn, nodeText, nodeBox, fit, picturesReady, drawNode, drawEdge, edgeLabel, head, flowOf, scene, paintScene, drawFrame, frameView, frameSize, stepMoment, fullMoment, uid, blank, normalise, diagramScene, autoSteps, union });
})();
