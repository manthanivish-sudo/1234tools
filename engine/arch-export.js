/**
 * Architecture Tools — everything that leaves the page (adds to window.ArchKit):
 *
 *   exportPanel()  GIF, MP4, animated SVG, PNG, SVG, PowerPoint, a ZIP of
 *                  the steps, and the editable files (.json, .drawio, Mermaid)
 *   player()       a preview with play/pause, a scrubber and step buttons
 *   present()      full screen, a step per key press
 *   shareLink()    the diagram itself, deflated into the address after #
 *   toDrawio(), fromDrawio(), toMermaid()
 *   putInside(), takeInside()  the diagram file, carried inside a PNG or SVG
 *
 * Every picture is K.drawFrame() at some moment, so a file shows what the
 * page showed. GIFs are made by engine/arch-gif-worker.js, MP4s by the
 * browser's own encoder through AIImg.encodeVideo. PowerPoint and ZIP files
 * are written here, byte by byte. Nothing is sent anywhere: a share link is
 * made in the page, and the part of an address after # never reaches a
 * server.
 */
(function () {
  'use strict';
  const K = window.ArchKit, A = window.AIImg;
  if (!K || !A) return;
  const { el, clamp, fmtBytes, sleep } = A;
  const esc = K.esc;
  const abort = () => { const e = new Error('Cancelled'); e.name = 'AbortError'; return e; };
  const fileName = (s) => String(s || 'diagram').toLowerCase().replace(/[^a-z0-9\u00c0-\uffff]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'diagram';
  const secs = (s) => (Math.round(s * 10) / 10) + ' s';

  /* ------------------------------------------------------------------ */
  /* storage and links                                                  */
  /* ------------------------------------------------------------------ */
  K.saveLocal = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  K.loadLocal = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  async function pump(bytes, S, cap) {
    const rd = new Blob([bytes]).stream().pipeThrough(S).getReader(), out = []; let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.length; if (cap && n > cap) { rd.cancel(); throw new Error('That is too large to open.'); } out.push(value); }
    const all = new Uint8Array(n); let at = 0; for (const c of out) { all.set(c, at); at += c.length; } return all;
  }
  const inflate = (b) => pump(b, new DecompressionStream('deflate-raw'), 2e7);
  const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); };
  const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  K.shareLink = async function (kind, payload) {
    const raw = new TextEncoder().encode(JSON.stringify(payload));
    const packed = typeof CompressionStream === 'undefined' ? null : await pump(raw, new CompressionStream('deflate-raw'));
    return location.origin + location.pathname + '#' + kind + '=' + (packed ? 'z' : 'u') + b64(packed || raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  K.readLink = async function (kind) {
    const m = new RegExp('^#' + kind + '=([zu])([A-Za-z0-9_-]+)$').exec(location.hash); if (!m) return null;
    /* out of the address bar at once, so nothing on the page can record it */
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* stays */ }
    try { const b = unb64(m[2]); return JSON.parse(new TextDecoder().decode(m[1] === 'z' ? await inflate(b) : b)); } catch (e) { return null; }
  };

  /* ------------------------------------------------------------------ */
  /* pictures                                                           */
  /* ------------------------------------------------------------------ */
  /** The same drawing with another title, animation or set of steps. */
  function variant(sc, o) {
    const s = K.scene({ items: sc.items.map((i) => Object.assign({}, i)), steps: o.steps || sc.steps, bounds: sc.bounds, tune: sc.tune, theme: sc.theme, title: o.title === undefined ? sc.title : o.title, subtitle: o.subtitle === undefined ? sc.subtitle : o.subtitle, meta: o.meta === undefined ? sc.meta : o.meta, key: sc.key, anim: Object.assign({}, sc.anim, { mode: sc.mode }, o.anim) });
    return s;
  }
  K.variant = variant;
  function stage(sc, size, o) {
    const c = document.createElement('canvas'); c.width = size.W; c.height = size.H;
    const x = c.getContext('2d', { willReadFrequently: !!(o && o.read) }), p = K.canvasPainter(x);
    return { canvas: c, ctx: x, draw(t) { x.setTransform(1, 0, 0, 1, 0, 0); if (o && o.transparent) x.clearRect(0, 0, size.W, size.H); x.setTransform(size.W / size.LW, 0, 0, size.H / size.LH, 0, 0); K.drawFrame(p, sc, t, size.LW, size.LH, o); return c; } };
  }
  const blobOf = (c, type, q) => new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('The picture was too large for this browser. Try a smaller size.'))), type || 'image/png', q));
  const pngOf = (sc, size, t, o) => blobOf(stage(sc, size, o).draw(t));

  /* ------------------------------------------------------------------ */
  /* GIF                                                                */
  /* ------------------------------------------------------------------ */
  function gifEncoder() {
    let w = null, local = null, seq = 0; const wait = new Map(), URL_ = '/engine/arch-gif-worker.js';
    try { if (!window.__archNoWorker) { w = new Worker(URL_, { type: 'module' }); w.onmessage = (e) => { const j = wait.get(e.data.id); if (!j) return; wait.delete(e.data.id); if (e.data.ok) j[0](e.data); else j[1](new Error(e.data.error)); }; w.onerror = () => { for (const j of wait.values()) j[1](Object.assign(new Error('worker'), { worker: true })); wait.clear(); }; } } catch (e) { w = null; }
    return {
      async call(m, tr) { if (w) { const id = ++seq; return new Promise((a, b) => { wait.set(id, [a, b]); w.postMessage(Object.assign({ id }, m), tr || []); }); } if (!local) local = await import(URL_); await sleep(0); return local.handle(m); },
      stop() { if (w) w.terminate(); }
    };
  }
  /** sc over its whole length as a looping GIF. o: { size, fps, signal, onProgress } */
  async function makeGif(sc, o) {
    const run = async () => {
      const enc = gifEncoder(), { W, H } = o.size, st = stage(sc, o.size, { read: true });
      try {
        const n = Math.max(2, Math.round(sc.dur * o.fps)), grab = (t) => { st.draw(t); return st.ctx.getImageData(0, 0, W, H).data; };
        /* one palette for the film, from moments spread over it; every row and column of a thin sample */
        const picks = Math.min(10, n), step = Math.max(1, Math.floor(Math.sqrt(W * H * picks / 700000))), rows = [];
        for (let k = 0; k < picks; k++) { const d = grab(sc.dur * (k + 0.5) / picks); for (let y = (k % step); y < H; y += step) for (let x = ((k + y) % step); x < W; x += step) { const i = (y * W + x) * 4; rows.push(d[i], d[i + 1], d[i + 2], 255); } }
        const samples = Uint8ClampedArray.from(rows); await enc.call({ type: 'palette', samples: samples.buffer }, [samples.buffer]);
        await enc.call({ type: 'start', width: W, height: H });
        let sent = 0;
        for (let i = 0; i < n; i++) {
          if (o.signal && o.signal.aborted) throw abort();
          const d = grab(sc.dur * i / n), end = Math.round(sc.dur * 100 * (i + 1) / n), delay = (end - sent) * 10; sent = end;
          await enc.call({ type: 'frame', data: d.buffer, delay }, [d.buffer]);
          if (o.onProgress) o.onProgress((i + 1) / n);
        }
        const r = await enc.call({ type: 'finish' });
        return { blob: new Blob([r.bytes], { type: 'image/gif' }), frames: r.frames };
      } finally { enc.stop(); }
    };
    try { return await run(); } catch (e) { if (!e.worker) throw e; window.__archNoWorker = true; return run(); }
  }

  /* ------------------------------------------------------------------ */
  /* ZIP and PowerPoint                                                 */
  /* ------------------------------------------------------------------ */
  let table = null;
  function crc(u) { if (!table) { table = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; table[i] = c >>> 0; } } let c = 0xffffffff; for (let i = 0; i < u.length; i++) c = table[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  /** files: [[name, string | Uint8Array | Blob]]; stored, not squeezed: pictures already are. */
  async function zip(files, type) {
    const parts = [], dir = []; let at = 0; const te = new TextEncoder(), now = new Date(), tm = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1), dt = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    for (const [name, body] of files) {
      const b = typeof body === 'string' ? te.encode(body) : body instanceof Blob ? new Uint8Array(await body.arrayBuffer()) : body, nm = te.encode(name), c = crc(b);
      const head = (sig, central) => { const h = new DataView(new ArrayBuffer(central ? 46 : 30)); let o = 0; const u4 = (v) => { h.setUint32(o, v, true); o += 4; }, u2 = (v) => { h.setUint16(o, v, true); o += 2; }; u4(sig); if (central) u2(20); u2(20); u2(0x0800); u2(0); u2(tm); u2(dt); u4(c); u4(b.length); u4(b.length); u2(nm.length); u2(0); if (central) { u2(0); u2(0); u2(0); u4(0); u4(at); } return new Uint8Array(h.buffer); };
      dir.push(head(0x02014b50, true), nm); const l = head(0x04034b50, false); parts.push(l, nm, b); at += l.length + nm.length + b.length;
    }
    const size = dir.reduce((n, d) => n + d.length, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true);
    return new Blob(parts.concat(dir, [new Uint8Array(e.buffer)]), { type: type || 'application/zip' });
  }
  K.zip = zip;

  const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
  const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/', rels = (l) => X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + l.map((r, i) => '<Relationship Id="rId' + (i + 1) + '" Type="' + REL + r[0] + '" Target="' + r[1] + '"/>').join('') + '</Relationships>';
  const EMU = 12700;   /* a point */
  /**
   * A 16:9 deck: the moving picture first (a GIF, which PowerPoint plays in
   * a slide show), then a slide a step. Titles and captions are real text
   * boxes, so they can be edited; the drawing is a picture.
   */
  async function makePptx(sc, o) {
    const th = sc.theme, C = (h) => h.slice(1).toUpperCase(), W = 960, H = 540, steps = sc.mode === 'flow' ? [] : sc.steps;
    const slides = [], total = steps.length + 1;
    const moving = variant(sc, { title: '', subtitle: '', meta: '', anim: { mode: 'flow', loop: 4, camera: false } });
    const pic = (s, px) => K.frameSize(s, 'auto', px);
    const g = pic(moving, 1200), gif = await makeGif(moving, { size: g, fps: 10, signal: o.signal, onProgress: (x) => o.onProgress(x * 0.5) });
    slides.push({ title: sc.title || 'Diagram', text: sc.subtitle, media: gif.blob, ext: 'gif', ar: g.W / g.H, foot: sc.meta });
    const still = variant(sc, { title: '', subtitle: '', meta: '', anim: { caption: false } });
    for (let i = 0; i < steps.length; i++) {
      if (o.signal && o.signal.aborted) throw abort();
      const sz = pic(still, 1920); slides.push({ title: (i + 1) + '. ' + (steps[i].title || 'Step ' + (i + 1)), text: steps[i].text, media: await pngOf(still, sz, K.stepMoment(still, i), { still: true }), ext: 'png', ar: sz.W / sz.H, foot: sc.meta });
      o.onProgress(0.5 + 0.5 * (i + 2) / total); await sleep(0);
    }
    const box = (id, name, x, y, w, h, text, size, bold, col, align, title) => '<p:sp><p:nvSpPr><p:cNvPr id="' + id + '" name="' + name + '"/><p:cNvSpPr txBox="1"/><p:nvPr' + (title ? '><p:ph type="title"/></p:nvPr>' : '/>') + '</p:nvSpPr><p:spPr><a:xfrm><a:off x="' + x * EMU + '" y="' + y * EMU + '"/><a:ext cx="' + w * EMU + '" cy="' + h * EMU + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr wrap="square" lIns="0" rIns="0" tIns="0" bIns="0" anchor="t"><a:normAutofit/></a:bodyPr><a:lstStyle/><a:p><a:pPr algn="' + (align || 'l') + '"/><a:r><a:rPr lang="en-GB" sz="' + size * 100 + '" b="' + (bold ? 1 : 0) + '"><a:solidFill><a:srgbClr val="' + C(col) + '"/></a:solidFill></a:rPr><a:t>' + esc(text) + '</a:t></a:r></a:p></p:txBody></p:sp>';
    const tree = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
    const files = [], ct = [];
    slides.forEach((s, i) => {
      const n = i + 1, top = s.text ? 88 : 66, ah = H - top - 34, aw = W - 60; let w = aw, h = w / s.ar; if (h > ah) { h = ah; w = h * s.ar; }
      const x = Math.round((W - w) / 2), y = Math.round(top + (ah - h) / 2);
      files.push(['ppt/slides/slide' + n + '.xml', X + '<p:sld ' + NS + '><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="' + C(th.bg) + '"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>' + tree +
        '<p:pic><p:nvPicPr><p:cNvPr id="2" name="Diagram" descr="' + esc((s.title + '. ' + (s.text || '')).trim()) + '"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="' + x * EMU + '" y="' + y * EMU + '"/><a:ext cx="' + Math.round(w * EMU) + '" cy="' + Math.round(h * EMU) + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>' +
        box(3, 'Title', 36, 24, W - 72, 34, s.title, 26, true, th.ink, 'l', true) + (s.text ? box(4, 'Caption', 36, 60, W - 72, 24, s.text, 15, false, th.muted) : '') + (s.foot ? box(5, 'Footer', 36, H - 24, W - 72, 16, s.foot, 10, false, th.muted, 'r') : '') +
        '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>']);
      files.push(['ppt/slides/_rels/slide' + n + '.xml.rels', rels([['slideLayout', '../slideLayouts/slideLayout1.xml'], ['image', '../media/image' + n + '.' + s.ext]])]);
      files.push(['ppt/media/image' + n + '.' + s.ext, s.media]);
      ct.push('<Override PartName="/ppt/slides/slide' + n + '.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>');
    });
    const fill = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>', ln = '<a:ln w="9525">' + fill + '</a:ln>', ph = '<p:sp><p:nvSpPr><p:cNvPr id="2" name="Title"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="' + 36 * EMU + '" y="' + 24 * EMU + '"/><a:ext cx="' + (W - 72) * EMU + '" cy="' + 34 * EMU + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-GB"/><a:t>Title</a:t></a:r></a:p></p:txBody></p:sp>';
    const clr = (n, v) => '<a:' + n + '><a:srgbClr val="' + C(v) + '"/></a:' + n + '>', pal = th.pal;
    const core = [
      ['[Content_Types].xml', X + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="gif" ContentType="image/gif"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>' + ct.join('') + '</Types>'],
      ['_rels/.rels', rels([['officeDocument', 'ppt/presentation.xml']])],
      ['ppt/presentation.xml', X + '<p:presentation ' + NS + '><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>' + slides.map((s, i) => '<p:sldId id="' + (256 + i) + '" r:id="rId' + (i + 3) + '"/>').join('') + '</p:sldIdLst><p:sldSz cx="' + W * EMU + '" cy="' + H * EMU + '"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>'],
      ['ppt/_rels/presentation.xml.rels', rels([['slideMaster', 'slideMasters/slideMaster1.xml'], ['theme', 'theme/theme1.xml']].concat(slides.map((s, i) => ['slide', 'slides/slide' + (i + 1) + '.xml'])))],
      ['ppt/slideMasters/slideMaster1.xml', X + '<p:sldMaster ' + NS + '><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="' + C(th.bg) + '"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>' + tree + ph + '</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle><a:lvl1pPr algn="l"><a:defRPr sz="2600" b="1"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="+mj-lt"/></a:defRPr></a:lvl1pPr></p:titleStyle><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>'],
      ['ppt/slideMasters/_rels/slideMaster1.xml.rels', rels([['slideLayout', '../slideLayouts/slideLayout1.xml'], ['theme', '../theme/theme1.xml']])],
      ['ppt/slideLayouts/slideLayout1.xml', X + '<p:sldLayout ' + NS + ' type="titleOnly"><p:cSld name="Title and picture"><p:spTree>' + tree + ph + '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>'],
      ['ppt/slideLayouts/_rels/slideLayout1.xml.rels', rels([['slideMaster', '../slideMasters/slideMaster1.xml']])],
      ['ppt/theme/theme1.xml', X + '<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Diagram"><a:themeElements><a:clrScheme name="Diagram">' + clr('dk1', th.ink) + clr('lt1', th.bg) + clr('dk2', th.muted) + clr('lt2', K.mix(th.bg, th.accent, 0.1)) + [0, 1, 2, 3, 4, 5].map((i) => clr('accent' + (i + 1), pal[i])).join('') + clr('hlink', pal[0]) + clr('folHlink', pal[6]) + '</a:clrScheme><a:fontScheme name="Diagram"><a:majorFont><a:latin typeface="Segoe UI Semibold"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Segoe UI"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme><a:fmtScheme name="Diagram"><a:fillStyleLst>' + fill + fill + fill + '</a:fillStyleLst><a:lnStyleLst>' + ln + ln + ln + '</a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst>' + fill + fill + fill + '</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>']
    ];
    return { blob: await zip(core.concat(files), 'application/vnd.openxmlformats-officedocument.presentationml.presentation'), slides: slides.length };
  }

  /* ------------------------------------------------------------------ */
  /* draw.io and Mermaid                                                */
  /* ------------------------------------------------------------------ */
  const DIO = { round: 'rounded=1;arcSize=16;', rect: 'rounded=0;', pill: 'rounded=1;arcSize=50;', circle: 'ellipse;', diamond: 'rhombus;', hexagon: 'shape=hexagon;perimeter=hexagonPerimeter2;', data: 'shape=parallelogram;perimeter=parallelogramPerimeter;', sub: 'shape=process;', document: 'shape=document;', cylinder: 'shape=cylinder3;size=12;boundedLbl=1;', queue: 'shape=cylinder3;direction=south;size=12;', component: 'shape=component;align=center;', cube: 'shape=cube;size=12;', cloud: 'ellipse;shape=cloud;', actor: 'shape=umlActor;verticalLabelPosition=bottom;verticalAlign=top;', icon: 'rounded=1;verticalLabelPosition=bottom;verticalAlign=top;', start: 'ellipse;verticalLabelPosition=bottom;verticalAlign=top;', event: 'ellipse;shape=doubleEllipse;verticalLabelPosition=bottom;verticalAlign=top;', end: 'ellipse;strokeWidth=4;verticalLabelPosition=bottom;verticalAlign=top;', gateway: 'rhombus;verticalLabelPosition=bottom;verticalAlign=top;', gatewayp: 'rhombus;verticalLabelPosition=bottom;verticalAlign=top;', chevron: 'shape=step;perimeter=stepPerimeter;', note: 'shape=note;size=14;', triangle: 'triangle;direction=north;' };
  const DARROW = { arrow: 'classic', open: 'open', none: 'none', dot: 'oval', diamond: 'diamond', many: 'ERmany', cross: 'cross' };
  K.toDrawio = function (doc) {
    const th = K.theme(doc.theme, doc.brand), key = K.keyFor(doc.key, doc.nodes, doc.edges); doc = K.dressed(doc, th);
    /* the key goes along as ordinary boxes under the drawing */
    if (key) { const b = K.union(doc.nodes), y = b.y + b.h + 50; doc = Object.assign({}, doc, { nodes: doc.nodes.concat([{ id: 'key-title', type: 'text', x: b.x, y, w: 300, h: 24, text: key.title, size: 14, sign: 'impactLegend=1;impactKey=' + b64(new TextEncoder().encode(JSON.stringify(doc.key))) + ';' }], key.items.map((i, k) => ({ id: 'key-' + k, sign: 'impactLegend=1;', type: 'node', shape: 'rect', x: b.x + k * 150, y: y + 32, w: 136, h: 32, text: i.name, size: 12, color: i.fill, fill: 'solid', worn: true }))) }); }
    const by = new Map(doc.nodes.map((n) => [n.id, n])), id = (s) => esc('n-' + s);
    const text = (n) => esc((n.tag ? '<font style="font-size:' + Math.round((n.size || 15) * 0.8) + 'px">' + esc(n.tag) + '</font><br>' : '') + (n.text ? '<b>' + esc(n.text).replace(/\n/g, '<br>') + '</b>' : '') + (n.sub ? (n.text ? '<br>' : '') + '<font style="font-size:' + Math.round((n.size || 15) * 0.8) + 'px">' + esc(n.sub).replace(/\n/g, '<br>') + '</font>' : ''));
    const sign = (o) => (o.sign || '') + (o.impact ? 'impact=' + encodeURIComponent(o.impact) + ';' : '');
    const depth = (n) => { let k = 0, p = by.get(n.parent); while (p && k < 20) { k++; p = by.get(p.parent); } return k; };
    let cells = '';
    for (const n of doc.nodes.slice().sort((a, b) => (a.type === 'group' ? 0 : 1) - (b.type === 'group' ? 0 : 1) || depth(a) - depth(b))) {
      const c = K.colour(n.color, th), g = by.get(n.parent), solid = n.fill === 'solid';
      const st = n.type === 'text' ? 'text;html=1;align=left;verticalAlign=top;whiteSpace=wrap;fontStyle=1;fontSize=' + (n.size || 18) + ';fontColor=' + (n.color ? c : th.ink) + ';'
        : n.type === 'group' ? (/^lane/.test(n.shape) ? 'swimlane;html=1;whiteSpace=wrap;startSize=' + (n.shape === 'lane' ? '128;horizontal=0;' : '40;') : 'rounded=1;arcSize=4;html=1;whiteSpace=wrap;container=1;collapsible=0;verticalAlign=top;align=left;spacingLeft=10;spacingTop=4;' + (n.shape === 'zone' ? 'dashed=1;' : '')) + 'fillColor=' + K.mix(th.bg, c, th.soft * 0.45) + ';strokeColor=' + c + ';fontColor=' + K.mix(c, th.ink, 0.25) + ';'
          : (DIO[n.shape] || DIO.round) + 'html=1;whiteSpace=wrap;fillColor=' + (solid ? c : n.fill === 'outline' ? th.bg : K.mix(th.bg, c, th.soft)) + ';strokeColor=' + (n.worn ? K.mix(c, K.inkOn(c), 0.7) : c) + ';fontColor=' + (solid && !/verticalLabelPosition/.test(DIO[n.shape] || '') ? K.inkOn(c) : th.ink) + ';fontSize=' + (n.size || 15) + ';';
      cells += '<mxCell id="' + id(n.id) + '" value="' + (n.type === 'node' ? text(n) : esc(esc(n.text).replace(/\n/g, '<br>'))) + '" style="' + st + sign(n) + '" vertex="1" parent="' + (g ? id(g.id) : '1') + '"><mxGeometry x="' + (n.x - (g ? g.x : 0)) + '" y="' + (n.y - (g ? g.y : 0)) + '" width="' + n.w + '" height="' + n.h + '" as="geometry"/></mxCell>';
    }
    const side = { l: [0, 0.5], r: [1, 0.5], t: [0.5, 0], b: [0.5, 1] };
    for (const e of doc.edges) {
      const c = e.color ? K.colour(e.color, th) : th.line;
      cells += '<mxCell id="' + id(e.id) + '" value="' + esc(esc(e.text || '').replace(/\n/g, '<br>')) + '" style="' + (e.route === 'straight' ? 'edgeStyle=none;' : e.route === 'curve' ? 'edgeStyle=orthogonalEdgeStyle;curved=1;' : 'edgeStyle=orthogonalEdgeStyle;rounded=1;') + 'html=1;strokeWidth=' + (e.width || 2) + ';strokeColor=' + c + ';fontColor=' + th.ink + ';labelBackgroundColor=' + th.bg + ';' + (e.line === 'dashed' ? 'dashed=1;' : e.line === 'dotted' ? 'dashed=1;dashPattern=1 3;' : '') + ((e.flow || 'dots') !== 'none' ? 'flowAnimation=1;' : '') + 'startArrow=' + DARROW[e.a0 || 'none'] + ';endArrow=' + DARROW[e.a1 || 'arrow'] + ';' + (e.fs ? 'exitX=' + side[e.fs][0] + ';exitY=' + side[e.fs][1] + ';' : '') + (e.ts ? 'entryX=' + side[e.ts][0] + ';entryY=' + side[e.ts][1] + ';' : '') + sign(e) + '" edge="1" parent="1" source="' + id(e.from) + '" target="' + id(e.to) + '"><mxGeometry relative="1" as="geometry"/></mxCell>';
    }
    return '<mxfile host="1234tools.com"><diagram name="' + esc(doc.title || 'Page-1') + '"><mxGraphModel grid="1" gridSize="10" page="0" background="' + th.bg + '"><root><mxCell id="0"/><mxCell id="1" parent="0"/>' + cells + '</root></mxGraphModel></diagram></mxfile>\n';
  };
  /** The first page of a .drawio / .xml file → a raw document (pass it to K.normalise). `skipped` counts loose lines. */
  K.fromDrawio = async function (text) {
    const parse = (s) => { const x = new DOMParser().parseFromString(s, 'text/xml'); if (x.querySelector('parsererror')) throw new Error('That file is not readable as a draw.io diagram.'); return x; };
    let x = parse(text), page = x.querySelector('diagram'), pages = x.querySelectorAll('diagram').length;
    if (page && !page.querySelector('mxGraphModel')) { try { x = parse(decodeURIComponent(new TextDecoder().decode(await inflate(unb64(page.textContent.trim()))))); } catch (e) { throw new Error('That draw.io file is packed in a way this page cannot read. In draw.io, save it with "Compressed" off.'); } } else if (page) x = page;
    const cells = new Map(), kids = new Map();
    for (const c of x.querySelectorAll('mxCell')) {
      const wrapEl = /^(object|UserObject)$/.test(c.parentNode.nodeName) ? c.parentNode : null, geo = c.querySelector('mxGeometry');
      const o = { id: (wrapEl || c).getAttribute('id'), value: wrapEl ? wrapEl.getAttribute('label') || '' : c.getAttribute('value') || '', style: c.getAttribute('style') || '', vertex: c.getAttribute('vertex') === '1', edge: c.getAttribute('edge') === '1', parent: c.getAttribute('parent'), source: c.getAttribute('source'), target: c.getAttribute('target') };
      if (geo) for (const k of ['x', 'y', 'width', 'height']) o[k] = Number(geo.getAttribute(k)) || 0;
      if (!o.id) continue; cells.set(o.id, o); if (o.vertex) kids.set(o.parent, (kids.get(o.parent) || 0) + 1);
    }
    if (!cells.size) throw new Error('No draw.io diagram was found in that file.');
    const plain = (h) => { const d = new DOMParser().parseFromString(String(h).replace(/<br\s*\/?>|<\/(div|p|h\d|li)>/gi, '$&\n'), 'text/html'); return (d.body.textContent || '').replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim(); };
    const sty = (o, k) => { const m = new RegExp('(?:^|;)' + k + '=([^;]*)').exec(o.style); return m ? m[1] : ''; };
    const hx = (v) => (/^#[0-9a-f]{6}$/i.test(v) ? v : /^#[0-9a-f]{3}$/i.test(v) ? '#' + v.slice(1).replace(/./g, '$&$&') : '');
    const where = (o) => { let px = 0, py = 0, p = cells.get(o.parent), k = 0; while (p && p.vertex && k++ < 30) { px += p.x || 0; py += p.y || 0; p = cells.get(p.parent); } return [px + (o.x || 0), py + (o.y || 0)]; };
    const isBox = (o) => o.vertex && kids.get(o.id) && !/^group/.test(o.style) && (/swimlane|container=1/.test(o.style) || kids.get(o.id));
    const nodes = [], edges = [];
    let skipped = 0;
    const vivid = (o) => { const s = hx(sty(o, 'strokeColor')), f = hx(sty(o, 'fillColor')), dull = (h) => { if (!h) return true; const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); return Math.max(...c) - Math.min(...c) < 24; }; return !dull(s) ? s : !dull(f) ? K.mix(f, '#000000', 0.25) : 8; };
    const wears = (o, x) => { const v = sty(o, 'impact'); if (v) { try { x.impact = decodeURIComponent(v); } catch (e) { return; } delete x.color; } }; let key;
    for (const o of cells.values()) {
      if (!o.vertex || /^group/.test(o.style)) continue;
      if (/(^|;)impactLegend=1/.test(o.style)) { const v = sty(o, 'impactKey'); if (v) { try { key = JSON.parse(new TextDecoder().decode(unb64(v))); } catch (e) { /* the standard key serves */ } } continue; }
      const pe = cells.get(o.parent); if (pe && pe.edge) { pe.value = [pe.value, o.value].filter(Boolean).join(' '); continue; }
      const [px, py] = where(o), t = plain(o.value), s = o.style; let sh = 'round', type = 'node';
      if (isBox(o)) { type = 'group'; sh = /swimlane/.test(s) && kids.get(o.id) ? (sty(o, 'horizontal') === '0' ? 'lane' : 'area') : /dashed=1/.test(s) ? 'zone' : 'area'; }
      else if (/^text|;text;/.test(s) && !hx(sty(o, 'fillColor'))) type = 'text';
      else if (/umlActor|shape=actor/.test(s)) sh = 'actor'; else if (/shape=cloud/.test(s)) sh = 'cloud'; else if (/cylinder|datastore/.test(s)) sh = 'cylinder'; else if (/rhombus/.test(s)) sh = 'diamond'; else if (/hexagon/.test(s)) sh = 'hexagon'; else if (/parallelogram/.test(s)) sh = 'data'; else if (/shape=process/.test(s)) sh = 'sub'; else if (/shape=document/.test(s)) sh = 'document'; else if (/shape=(step|singleArrow)/.test(s)) sh = 'chevron'; else if (/shape=(note|card)/.test(s)) sh = 'note'; else if (/shape=cube/.test(s)) sh = 'cube'; else if (/component|module/.test(s)) sh = 'component'; else if (/ellipse/.test(s)) sh = o.width < 70 ? 'start' : 'circle'; else if (/^triangle/.test(s)) sh = 'triangle'; else if (sty(o, 'arcSize') === '50') sh = 'pill'; else if (/shape=(mxgraph|image)|^image/.test(s)) sh = 'icon'; else if (!/rounded=1/.test(s)) sh = 'rect';
      let par = cells.get(o.parent), k = 0; while (par && k++ < 30 && !(par.vertex && isBox(par))) par = cells.get(par.parent);
      const lines = t.split('\n'), n = { id: o.id, type, shape: sh, x: px, y: py, w: o.width || 120, h: o.height || 60, text: type === 'node' ? lines[0] : t, color: vivid(o) };
      if (type === 'node' && lines.length > 1) n.sub = lines.slice(1).join('\n'); if (sh === 'icon') { n.icon = K.guessIcon(t + ' ' + sty(o, 'shape').replace(/[._]/g, ' ')) || 'server'; n.w = Math.max(n.w, 90); n.h = Math.max(n.h, 60) + 42; }
      if (par) n.parent = par.id; const f = Number(sty(o, 'fontSize')); if (f) n.size = f;
      wears(o, n); if (n.impact && type === 'node' && /^«[^\n]*»$/.test(lines[0])) { n.text = lines[1] || ''; delete n.sub; if (lines.length > 2) n.sub = lines.slice(2).join('\n'); }
      nodes.push(n);
    }
    const has = new Set(nodes.map((n) => n.id));
    for (const o of cells.values()) {
      if (!o.edge) continue; if (!has.has(o.source) || !has.has(o.target)) { skipped++; continue; }
      const e = { id: o.id, from: o.source, to: o.target, text: plain(o.value), a1: { none: 'none', oval: 'dot', diamond: 'diamond', open: 'open', ERmany: 'many', cross: 'cross' }[sty(o, 'endArrow')] || 'arrow', a0: { classic: 'arrow', block: 'arrow', oval: 'dot', diamond: 'diamond', open: 'open', ERmany: 'many' }[sty(o, 'startArrow')] || 'none' };
      if (/dashed=1/.test(o.style)) e.line = 'dashed'; if (/curved=1/.test(o.style)) e.route = 'curve'; else if (!/edgeStyle=(orth|elbow|entity|segment)/i.test(o.style)) e.route = 'straight';
      const c = hx(sty(o, 'strokeColor')); if (c && !/^#(000000|333333|666666)$/i.test(c)) e.color = c; wears(o, e); edges.push(e);
    }
    if (!nodes.length) throw new Error('That draw.io page has no shapes on it.');
    return { title: page && pages === 1 && !/^page-1$/i.test(page.getAttribute('name') || '') ? page.getAttribute('name') || '' : '', dir: '', nodes, edges, skipped, pages, key };
  };
  K.toMermaid = function (doc) {
    const ids = new Map(); doc.nodes.forEach((n, i) => ids.set(n.id, 'n' + (i + 1)));
    const q = (s) => '"' + String(s || ' ').replace(/"/g, '#quot;').replace(/\n/g, '<br/>') + '"', W = { pill: ['([', '])'], circle: ['((', '))'], start: ['((', '))'], end: ['(((', ')))'], event: ['((', '))'], diamond: ['{', '}'], gateway: ['{', '}'], gatewayp: ['{', '}'], hexagon: ['{{', '}}'], data: ['[/', '/]'], sub: ['[[', ']]'], cylinder: ['[(', ')]'], rect: ['[', ']'] };
    const out = ['flowchart ' + (doc.dir === 'TB' ? 'TD' : 'LR')];
    const put = (parent, pad) => { for (const n of doc.nodes) { if ((n.parent || '') !== parent || n.type === 'text') continue; if (n.type === 'group') { out.push(pad + 'subgraph ' + ids.get(n.id) + '[' + q(n.text) + ']'); put(n.id, pad + '  '); out.push(pad + 'end'); } else { const w = W[n.shape] || ['(', ')']; out.push(pad + ids.get(n.id) + w[0] + q(n.text + (n.sub ? '\n' + n.sub : '')) + w[1]); } } };
    put('', '  ');
    for (const e of doc.edges) out.push('  ' + ids.get(e.from) + ' ' + ((e.a0 || 'none') !== 'none' ? '<' : '') + (e.line === 'dashed' || e.line === 'dotted' ? '-.-' : '--') + (e.a1 === 'none' ? (e.line === 'dashed' || e.line === 'dotted' ? '' : '-') : '>') + (e.text ? '|' + q(e.text) + '|' : '') + ' ' + ids.get(e.to));
    if (doc.key) {
      const li = [];
      for (const i of doc.key.items) {
        const N = doc.nodes.filter((n) => n.impact === i.id && ids.has(n.id)), cls = 'impact-' + i.id.replace(/[^\w-]/g, ''); if (N.length) { out.push('  classDef ' + cls + ' fill:' + i.fill + ',stroke:' + K.mix(i.fill, K.inkOn(i.fill), 0.7) + ',color:' + K.inkOn(i.fill)); out.push('  class ' + N.map((n) => ids.get(n.id)).join(',') + ' ' + cls); }
        const E = doc.edges.map((e, k) => (e.impact === i.id ? k : -1)).filter((k) => k >= 0); if (E.length) li.push('  linkStyle ' + E.join(',') + ' stroke:' + i.line);
      }
      out.push(...li);
    }
    return out.join('\n') + '\n';
  };

  /* ------------------------------------------------------------------ */
  /* the diagram inside its own picture                                 */
  /* ------------------------------------------------------------------ */
  const INSIDE = '1234tools-diagram';
  /** A PNG or SVG blob → the same picture, with the diagram file in it (a tEXt chunk, or <metadata>). */
  K.putInside = async function (blob, doc) {
    const data = b64(new TextEncoder().encode(JSON.stringify(doc)));
    if (/svg/.test(blob.type)) { const s = await blob.text(), i = s.indexOf('>', s.indexOf('<svg')) + 1; return new Blob([s.slice(0, i) + '<metadata id="' + INSIDE + '">' + data + '</metadata>' + s.slice(i)], { type: blob.type }); }
    const u = new Uint8Array(await blob.arrayBuffer()), body = new TextEncoder().encode('tEXt' + INSIDE + '\0' + data), c = new Uint8Array(body.length + 8), v = new DataView(c.buffer); v.setUint32(0, body.length - 4); c.set(body, 4); v.setUint32(body.length + 4, crc(body));
    /* before IEND, the last twelve bytes */
    return new Blob([u.subarray(0, u.length - 12), c, u.subarray(u.length - 12)], { type: 'image/png' });
  };
  /** The diagram carried by a picture made here, or null. */
  K.takeInside = async function (blob) {
    const back = (s) => { try { const d = JSON.parse(new TextDecoder().decode(unb64(s))); return d && Array.isArray(d.nodes) ? d : null; } catch (e) { return null; } };
    const u = new Uint8Array(await blob.arrayBuffer());
    if (u[0] === 0x89 && u[1] === 0x50) {
      const v = new DataView(u.buffer); let i = 8;
      while (i + 12 <= u.length) { const n = v.getUint32(i), k = String.fromCharCode.apply(null, u.subarray(i + 4, i + 8)); if (n > u.length - i - 12) break; if (k === 'tEXt') { const t = new TextDecoder('latin1').decode(u.subarray(i + 8, i + 8 + n)); if (t.indexOf(INSIDE + '\0') === 0) return back(t.slice(INSIDE.length + 1)); } i += n + 12; }
      return null;
    }
    const m = /<metadata id="1234tools-diagram">([\w+/=]+)<\/metadata>/.exec(new TextDecoder().decode(u)); return m ? back(m[1]) : null;
  };

  /* ------------------------------------------------------------------ */
  /* the export panel                                                   */
  /* ------------------------------------------------------------------ */
  const FORMATS = [
    ['gif', 'GIF', 'Moves everywhere: slides, chat, wikis, email'], ['mp4', 'MP4 video', 'Sharp and small: presentations, LinkedIn'],
    ['asvg', 'Animated SVG', 'Moves on web pages and READMEs, sharp at any size'], ['pptx', 'PowerPoint', 'A slide for each step, text you can edit'],
    ['png', 'PNG picture', 'For documents, with 1× to 4× detail'], ['svg', 'SVG drawing', 'Still, for print and design tools'],
    ['zip', 'Storyboard', 'A PNG for each step, in a ZIP'],
    ['json', 'Diagram file (JSON)', 'Everything, to open here again'], ['drawio', 'draw.io file (XML)', 'Carry on in draw.io / diagrams.net'], ['mermaid', 'Mermaid text', 'For docs kept with code'], ['text', 'Text', 'The words this was drawn from']
  ];
  let panels = 0;
  K.exportPanel = function (o) {
    const root = el('section', 'ax-export'), pid = 'ax' + (++panels), KEY = '1234tools-arch-export-v1';
    root.setAttribute('aria-label', 'Export');
    const S = Object.assign({ format: 'gif', preset: 'auto', gifW: 1000, gifFps: 15, mp4: 1920, fps: 30, times: 1, scale: 2, clear: false, inside: false }, K.loadLocal(KEY) || {});
    const list = FORMATS.filter((f) => (f[0] === 'json' || f[0] === 'drawio' || f[0] === 'mermaid' ? !!o.getDoc : f[0] === 'text' ? !!o.getText : true));
    if (!list.some((f) => f[0] === S.format)) S.format = 'gif';
    const fs = el('fieldset', 'ax-formats'); fs.appendChild(el('legend', null, 'Save as'));
    for (const f of list) {
      const l = el('label', 'ax-format'), r = el('input'); r.type = 'radio'; r.name = pid + '-f'; r.value = f[0]; r.checked = S.format === f[0];
      r.addEventListener('change', () => { S.format = f[0]; sync(); }); const t = el('span', 'ax-format-t'); t.appendChild(el('strong', null, f[1])); t.appendChild(el('small', null, f[2])); l.appendChild(r); l.appendChild(t); fs.appendChild(l);
    }
    const opts = el('div', 'ax-opts'), info = el('p', 'field-hint ax-info'), row = el('div', 'ax-run'), go = A.button('Make the GIF', 'btn-primary', () => run()), stop = A.button('Cancel', 'btn-ghost', () => ctl && ctl.abort());
    const bar = el('progress', 'ax-bar'); bar.max = 1; bar.value = 0; bar.hidden = true; bar.setAttribute('aria-label', 'Export progress'); stop.hidden = true;
    const status = el('p', 'ax-status'); status.setAttribute('role', 'status'); const out = el('div', 'ax-out');
    row.append(go, stop, bar); root.append(fs, opts, info, row, status, out);
    let ctl = null;
    const pick = (key, label, choices) => { const s = A.select(pid + '-' + key, choices, S[key]); if (s.selectedIndex < 0) s.selectedIndex = 0; s.addEventListener('change', () => { const c = choices.find((x) => String(x[0]) === s.value); S[key] = c[0]; sync(true); }); return A.field(label, s); };
    const sizeOf = (sc, f) => (f === 'gif' ? K.frameSize(sc, S.preset, S.gifW) : f === 'mp4' ? K.frameSize(sc, S.preset, S.mp4) : (() => { const z = K.frameSize(sc, S.preset), k = S.preset === 'auto' ? S.scale : 1; return { W: Math.round(z.W * k), H: Math.round(z.H * k), LW: z.LW, LH: z.LH }; })());
    const fpsFor = (sc) => Math.max(5, Math.min(S.gifFps, Math.floor(900 / sc.dur)));
    function sync(keep) {
      K.saveLocal(KEY, S); const f = S.format, name = list.find((x) => x[0] === f)[1];
      if (!keep) {
        opts.textContent = '';
        if (/^(gif|mp4|png|svg|asvg|zip)$/.test(f)) opts.append(pick('preset', 'Shape', Object.keys(K.PRESETS).map((k) => [k, K.PRESETS[k][0]])));
        if (f === 'gif') opts.append(pick('gifW', 'Longest side', [[640, '640 px (small file)'], [800, '800 px'], [1000, '1000 px'], [1280, '1280 px'], [1600, '1600 px (large file)']]), pick('gifFps', 'Smoothness', [[10, '10 frames a second'], [15, '15 frames a second'], [20, '20 frames a second'], [25, '25 frames a second']]));
        if (f === 'mp4') opts.append(pick('mp4', 'Longest side', [[1280, '1280 px'], [1920, '1920 px (full HD)'], [2560, '2560 px'], [3840, '3840 px (4K)']]), pick('fps', 'Smoothness', [[30, '30 frames a second'], [60, '60 frames a second']]), pick('times', 'Play it', [[1, 'Once'], [2, 'Twice'], [3, '3 times'], [5, '5 times']]));
        if (f === 'png' || f === 'zip') { opts.append(pick('scale', 'Detail', [[1, '1×'], [2, '2× (sharp)'], [3, '3×'], [4, '4× (print)']])); if (f === 'png') { const c = A.check(pid + '-clear', 'See-through background', S.clear), i = c.input || c.querySelector('input'); i.addEventListener('change', () => { S.clear = i.checked; sync(true); }); opts.append(c); } }
        if (o.getDoc && /^(png|svg|asvg)$/.test(f)) { const c = A.check(pid + '-inside', 'Keep the diagram inside the picture, so that Diagram Studio can open it again. Anyone who has the picture can then read the whole diagram, steps included', S.inside), i = c.input || c.querySelector('input'); i.addEventListener('change', () => { S.inside = i.checked; sync(true); }); opts.append(c); }
      }
      const verb = { json: 'Save the diagram file', drawio: 'Save the draw.io file', mermaid: 'Save the Mermaid text', text: 'Save the text', zip: 'Make the storyboard', pptx: 'Make the PowerPoint' }[f] || 'Make the ' + name; go.textContent = verb;
      let msg = '';
      try {
        const sc = o.getScene(); if (sc) {
          const z = sizeOf(sc, f), moving = sc.mode !== 'flow';
          if (f === 'gif') { const fps = fpsFor(sc); msg = z.W + ' × ' + z.H + ', ' + secs(sc.dur) + ', loops for ever' + (fps < S.gifFps ? '. It is a long film, so it is made at ' + fps + ' frames a second' : '') + '.'; }
          else if (f === 'mp4') msg = z.W + ' × ' + z.H + ', ' + secs(sc.dur * S.times) + ', no sound.';
          else if (f === 'png') msg = z.W + ' × ' + z.H + (moving ? ', with everything on show.' : '.');
          else if (f === 'zip') msg = sc.steps.length && moving ? sc.steps.length + ' pictures, ' + z.W + ' × ' + z.H + '.' : 'There are no steps to show yet: choose Build up or Walkthrough and add steps. The ZIP will hold one picture.';
          else if (f === 'pptx') msg = 'A 16:9 deck: the moving picture first' + (sc.steps.length && moving ? ', then ' + sc.steps.length + ' slide' + (sc.steps.length === 1 ? '' : 's') + ', one a step.' : '. Choose Build up or Walkthrough to get a slide for each step.');
          else if (f === 'asvg') msg = 'One small file that loops in any browser. Camera moves are left out; PowerPoint and most print programs show it still.';
          else if (f === 'drawio') msg = 'Boxes, containers, lines and their movement carry over. Icons, badges and the steps do not.';
          else if (f === 'mermaid') msg = 'Boxes, containers and arrows; positions and colours are left to Mermaid.';
        }
      } catch (e) { /* no scene yet */ }
      info.textContent = msg;
    }
    async function make(sc, signal, progress) {
      const f = S.format, z = sizeOf(sc, f);
      if (f === 'gif') { const r = await makeGif(sc, { size: z, fps: fpsFor(sc), signal, onProgress: progress }); return { blob: r.blob, ext: 'gif', note: z.W + ' × ' + z.H + ' · ' + secs(sc.dur) + ' · ' + r.frames + ' frames', show: 'img' }; }
      if (f === 'mp4') { const p = new Map(); const r = await A.encodeVideo((ctx, W, H, t) => { let q = p.get(ctx); if (!q) { q = K.canvasPainter(ctx); p.set(ctx, q); } ctx.save(); ctx.scale(W / z.LW, H / z.LH); K.drawFrame(q, sc, t % sc.dur, z.LW, z.LH); ctx.restore(); }, { width: z.W, height: z.H, fps: S.fps, duration: sc.dur * S.times, bitrate: clamp(z.W * z.H * S.fps * 0.07, 2e6, 3e7), signal, onProgress: progress }); return { blob: r.blob, ext: r.ext, note: z.W + ' × ' + z.H + ' · ' + secs(sc.dur * S.times) + ' · ' + r.note, show: 'video' }; }
      if (f === 'png') return { blob: await pngOf(sc.mode === 'flow' ? sc : variant(sc, { anim: { mode: 'flow' } }), z, 0.6, { transparent: S.clear, still: true }), ext: 'png', note: z.W + ' × ' + z.H, show: 'img' };
      if (f === 'svg' || f === 'asvg') {
        const an = f === 'asvg', s = an ? variant(sc, { anim: { camera: false } }) : variant(sc, { anim: { mode: 'flow' } }), q = K.frameSize(s, S.preset), p = K.svgPainter(an ? { anim: { dur: s.dur } } : {});
        if (!an) p.flow = () => {};
        K.drawFrame(p, s, 0, q.LW, q.LH, { still: !an }); return { blob: new Blob([p.done(q.LW, q.LH, q.W, q.H, sc.title)], { type: 'image/svg+xml' }), ext: 'svg', suffix: an ? '-animated' : '', note: q.W + ' × ' + q.H + (an ? ' · loops every ' + secs(s.dur) : ''), show: 'img' };
      }
      if (f === 'zip') { const files = [], nm = fileName(o.getName()); if (sc.mode === 'flow' || !sc.steps.length) files.push([nm + '.png', await pngOf(sc, z, 0.6)]); else for (let i = 0; i < sc.steps.length; i++) { if (signal.aborted) throw abort(); files.push([String(i + 1).padStart(2, '0') + '-' + fileName(sc.steps[i].title || 'step') + '.png', await pngOf(sc, z, K.stepMoment(sc, i))]); progress((i + 1) / sc.steps.length); } return { blob: await zip(files), ext: 'zip', suffix: '-steps', note: files.length + ' picture' + (files.length === 1 ? '' : 's') }; }
      if (f === 'pptx') { const r = await makePptx(sc, { signal, onProgress: progress }); return { blob: r.blob, ext: 'pptx', note: r.slides + ' slide' + (r.slides === 1 ? '' : 's') }; }
      const txt = f === 'json' ? JSON.stringify(Object.assign({ app: '1234Tools Diagram Studio' }, o.getDoc()), null, 1) : f === 'drawio' ? K.toDrawio(o.getDoc()) : f === 'mermaid' ? K.toMermaid(o.getDoc()) : o.getText();
      return { blob: new Blob([txt], { type: f === 'json' ? 'application/json' : f === 'drawio' ? 'application/xml' : 'text/plain' }), ext: f === 'mermaid' ? 'mmd' : f === 'text' ? o.textExt || 'txt' : f, copy: f === 'json' ? null : txt, now: true };
    }
    let lastUrl = null;
    async function run() {
      if (ctl) return; ctl = new AbortController(); go.disabled = true; stop.hidden = false; bar.hidden = false; bar.value = 0; status.textContent = 'Working…'; out.textContent = ''; root.classList.add('is-busy');
      const t0 = performance.now();
      try {
        await K.ready(); const sc = o.getScene(); if (!sc || !sc.items.length) throw new Error('There is nothing drawn yet.');
        if (o.getDoc) await K.picturesReady(o.getDoc());
        let last = 0; const r = await make(sc, ctl.signal, (x) => { bar.value = x; const p = Math.round(x * 100); if (p >= last + 10) { last = p; status.textContent = 'Working… ' + p + '%'; } });
        if (S.inside && o.getDoc && /^(png|svg)$/.test(r.ext)) { r.blob = await K.putInside(r.blob, o.getDoc()); r.note += ' · holds the diagram'; }
        const name = fileName(o.getName()) + (r.suffix || '') + '.' + r.ext; if (lastUrl) URL.revokeObjectURL(lastUrl); const url = lastUrl = URL.createObjectURL(r.blob);
        if (r.show) { const m = el(r.show === 'video' ? 'video' : 'img', 'ax-preview'); if (r.show === 'video') { m.controls = m.loop = m.muted = true; m.playsInline = true; m.autoplay = !matchMedia('(prefers-reduced-motion: reduce)').matches; } else m.alt = 'The exported ' + r.ext.toUpperCase(); m.src = url; out.append(m); }
        const act = el('div', 'ax-actions'), a = el('a', 'btn-primary', 'Download ' + name); a.href = url; a.download = name; act.append(a);
        if (r.ext === 'png' && navigator.clipboard && window.ClipboardItem) act.append(A.button('Copy picture', 'btn-ghost', async () => { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': r.blob })]); status.textContent = 'Picture copied.'; } catch (e) { status.textContent = 'This browser did not allow copying. Download it instead.'; } }));
        if (r.copy) act.append(A.button('Copy text', 'btn-ghost', async () => { try { await navigator.clipboard.writeText(r.copy); status.textContent = 'Text copied.'; } catch (e) { status.textContent = 'This browser did not allow copying. Download it instead.'; } }));
        const f = typeof File !== 'undefined' ? new File([r.blob], name, { type: r.blob.type }) : null;
        if (f && navigator.canShare && navigator.canShare({ files: [f] })) act.append(A.button('Share…', 'btn-ghost', () => navigator.share({ files: [f], title: sc.title || 'Diagram' }).catch(() => 0)));
        out.append(act, el('p', 'field-hint', [r.note, fmtBytes(r.blob.size)].filter(Boolean).join(' · ')));
        status.textContent = 'Ready: ' + name + ', ' + fmtBytes(r.blob.size) + '.'; K.lastExport = { name, bytes: r.blob.size, ms: Math.round(performance.now() - t0), blob: r.blob, note: r.note };
        if (r.now) a.click(); out.scrollIntoView({ block: 'nearest' });
      } catch (e) { status.textContent = e && e.name === 'AbortError' ? 'Cancelled.' : 'That did not work: ' + (e && e.message || e); if (!e || e.name !== 'AbortError') console.warn('export', e); }
      finally { ctl = null; go.disabled = false; stop.hidden = true; bar.hidden = true; root.classList.remove('is-busy'); }
    }
    root.refresh = () => sync(true); root.run = run; root.addEventListener('focusin', () => sync(true)); sync();
    return root;
  };

  /* ------------------------------------------------------------------ */
  /* player and presenter                                               */
  /* ------------------------------------------------------------------ */
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PLAY = 'M7 4.5v15l12-7.5z', PAUSE = 'M8 5v14M16 5v14';
  const iconBtn = (d, label, fn, solid) => { const b = el('button', 'ax-ib'); b.type = 'button'; b.setAttribute('aria-label', label); b.title = label; b.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="' + d + '" fill="' + (solid ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'; b.addEventListener('click', fn); return b; };
  function sized(canvas, w, h) { const d = Math.min(3, window.devicePixelRatio || 1), W = Math.max(1, Math.round(w * d)), H = Math.max(1, Math.round(h * d)); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; } return d; }
  /**
   * A preview that plays the scene. getScene() is read again at refresh().
   * The canvas fills its box: give .ax-stage a height, or it takes the
   * diagram's own proportions. locate(clientX, clientY) → scene point.
   */
  K.player = function (o) {
    const root = el('div', 'ax-player'), box = el('div', 'ax-stage'), canvas = el('canvas', 'ax-canvas'), ctx = canvas.getContext('2d'), p = K.canvasPainter(ctx);
    canvas.setAttribute('role', 'img'); const bar = el('div', 'ax-controls'), seek = el('input', 'range ax-seek'); seek.type = 'range'; seek.min = 0; seek.step = 0.01; seek.setAttribute('aria-label', 'Position in the animation');
    const clock = el('span', 'ax-clock'); let sc = null, t = 0, ft = 0, on = !still(), prev = 0, raf = 0, dirty = true, view = null, gone = false;
    const btn = iconBtn(PLAY, 'Play', () => api.toggle(), false), back = iconBtn('M15 5l-7 7 7 7', 'Previous step', () => hop(-1)), next = iconBtn('M9 5l7 7-7 7', 'Next step', () => hop(1));
    bar.append(btn, back, next, seek, clock); box.append(canvas); root.append(box, bar);
    seek.addEventListener('input', () => { api.pause(); api.seek(Number(seek.value)); });
    function face() { btn.querySelector('path').setAttribute('d', on ? PAUSE : PLAY); btn.setAttribute('aria-label', on ? 'Pause' : 'Play'); btn.title = on ? 'Pause' : 'Play'; }
    function hop(d) { if (!sc || sc.mode === 'flow') return; api.pause(); const i = sc.stepAt(t), k = clamp(i + d, 0, sc.steps.length - 1); api.seek(K.stepMoment(sc, k)); }
    function paint() {
      if (!sc) return; const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return; const d = sized(canvas, w, h), f = K.frameSize(sc, 'auto');
      const k = Math.min(w / f.LW, h / f.LH), LW = w / k, LH = h / k; view = { k, LW, LH };
      ctx.setTransform(d * k, 0, 0, d * k, 0, 0); K.drawFrame(p, sc, t, LW, LH, { ft: sc.mode === 'flow' ? t : ft });
      seek.value = t; clock.textContent = t.toFixed(1) + ' / ' + sc.dur.toFixed(1) + ' s';
    }
    function tick(now) {
      if (gone) return; raf = requestAnimationFrame(tick); const dt = Math.min(0.1, (now - prev) / 1000 || 0); prev = now; if (!sc) return;
      if (!box.isConnected || box.offsetParent === null && getComputedStyle(box).position !== 'fixed') { if (root.isConnected || prev < 1e4) return; }
      if (on) { t = (t + dt) % sc.dur; dirty = true; } if (on || (sc.mode !== 'flow' && !still() && api.idle)) { ft = (ft + dt) % sc.dur; dirty = true; }
      if (dirty) { dirty = false; paint(); if (o.onTime) o.onTime(t, sc); }
    }
    const ro = new ResizeObserver(() => { dirty = true; }); ro.observe(box);
    const api = {
      el: root, canvas, idle: true, get time() { return t; }, get playing() { return on; }, get scene() { return sc; },
      play() { on = true; face(); }, pause() { on = false; face(); }, toggle() { on = !on; face(); }, seek(v) { t = clamp(v, 0, sc ? sc.dur - 0.001 : 0); dirty = true; },
      refresh() { const s = o.getScene(); if (!s) return; sc = s; t = Math.min(t, sc.dur - 0.001); seek.max = sc.dur; const f = K.frameSize(sc, 'auto'); box.style.setProperty('--ax-ar', (f.LW / f.LH).toFixed(3)); back.hidden = next.hidden = sc.mode === 'flow'; canvas.setAttribute('aria-label', (sc.title || 'Diagram') + (sc.steps.length ? ', ' + sc.steps.length + ' steps: ' + sc.steps.map((x) => x.title).filter(Boolean).slice(0, 30).join('; ') : '')); dirty = true; },
      locate(cx, cy) { if (!sc || !view) return null; const r = canvas.getBoundingClientRect(), v = K.frameView(sc, t, view.LW, view.LH); return { x: ((cx - r.left) / view.k - v.x) / v.s, y: ((cy - r.top) / view.k - v.y) / v.s }; },
      destroy() { gone = true; cancelAnimationFrame(raf); ro.disconnect(); }
    };
    face(); K.ready().then(() => { api.refresh(); }); raf = requestAnimationFrame(tick); return api;
  };
  K.present = function (sc, o) {
    o = o || {}; const was = document.activeElement, box = el('div', 'ax-present'), canvas = el('canvas'), ctx = canvas.getContext('2d'), p = K.canvasPainter(ctx), say = el('p', 'ax-say'); say.setAttribute('aria-live', 'polite');
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Presenting: ' + (sc.title || 'diagram')); box.tabIndex = -1;
    const n = sc.mode === 'flow' ? 0 : sc.steps.length; let i = -1, t = 0, goal = 0, ft = 0, all = false, prev = 0, raf = 0, hide = 0;
    const aim = (k) => { const d = clamp(k, -1, n); all = false; if (d === i + 1 && d < n) { t = Math.max(t, d >= 0 ? sc.steps[d].start : 0); goal = K.stepMoment(sc, d); } else if (d === n) { t = Math.max(t, sc.steps[n - 1].end - 0.1); goal = sc.dur - 0.01; } else { t = goal = d < 0 ? 0 : K.stepMoment(sc, d); } i = d; say.textContent = d >= 0 && d < n ? 'Step ' + (d + 1) + ' of ' + n + ': ' + (sc.steps[d].title || '') + '. ' + (sc.steps[d].text || '') : d === n ? 'The whole picture' : 'Start'; };
    const bar = el('div', 'ax-pbar'), playAll = iconBtn(PLAY, 'Play it all', () => { all = !all; if (all && t >= sc.dur - 0.05) t = 0; });
    if (n) bar.append(iconBtn('M15 5l-7 7 7 7', 'Back', () => aim(i - 1)), playAll, iconBtn('M9 5l7 7-7 7', 'Next', () => aim(i + 1))); bar.append(iconBtn('M6 6l12 12M18 6L6 18', 'Close', () => close()));
    box.append(canvas, bar, say); document.body.append(box);
    const scroll = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
    if (n && sc.mode === 'walk') { t = goal = 0; } else if (n) aim(0);
    function tick(now) { raf = requestAnimationFrame(tick); const dt = Math.min(0.1, (now - prev) / 1000 || 0); prev = now; if (!still() || all) ft = (ft + dt) % sc.dur; if (!n) t = ft; else if (all) { t = Math.min(sc.dur - 0.01, t + dt); i = sc.stepAt(t); if (t >= sc.dur - 0.02) { all = false; i = n; goal = t; } } else if (t < goal) t = still() ? goal : Math.min(goal, t + dt);
      const W = box.clientWidth, H = box.clientHeight; if (!W || !H) return; const d = sized(canvas, W, H), s = Math.min(W, H) / (Math.min(W, H) < 620 ? 620 : 900); ctx.setTransform(d * s, 0, 0, d * s, 0, 0); K.drawFrame(p, sc, t, W / s, H / s, { ft }); }
    const key = (e) => { const k = e.key; if (k === 'Escape') close(); else if (k === 'Tab') { const f = Array.from(bar.querySelectorAll('button')), at = f.indexOf(document.activeElement); e.preventDefault(); f[(at + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus(); wake(); return; } else if (n && (k === 'ArrowRight' || k === 'PageDown' || k === 'ArrowDown' || (k === ' ' && !(e.target.closest && e.target.closest('button'))))) aim(i + 1); else if (n && (k === 'ArrowLeft' || k === 'PageUp' || k === 'ArrowUp')) aim(i - 1); else if (n && k === 'Home') aim(-1); else if (n && k === 'End') aim(n); else if (n && /^p$/i.test(k)) playAll.click(); else return; e.preventDefault(); e.stopPropagation(); };
    const wake = () => { box.classList.remove('is-idle'); clearTimeout(hide); hide = setTimeout(() => { if (!bar.contains(document.activeElement)) box.classList.add('is-idle'); }, 2500); };
    let closed = false; const fsc = () => { if (!document.fullscreenElement && entered) close(); }; let entered = false;
    function close() { if (closed) return; closed = true; cancelAnimationFrame(raf); clearTimeout(hide); document.removeEventListener('keydown', key, true); document.removeEventListener('fullscreenchange', fsc); if (document.fullscreenElement) document.exitFullscreen().catch(() => 0); document.documentElement.style.overflow = scroll; box.remove(); if (was && was.focus) was.focus(); if (o.onClose) o.onClose(); }
    canvas.addEventListener('click', (e) => { if (n) aim(e.clientX < box.clientWidth * 0.3 ? i - 1 : i + 1); }); box.addEventListener('pointermove', wake); document.addEventListener('keydown', key, true); document.addEventListener('fullscreenchange', fsc);
    if (box.requestFullscreen) box.requestFullscreen().then(() => { entered = true; }).catch(() => 0); box.focus(); wake(); K.ready().then(() => { raf = requestAnimationFrame(tick); }); return { close };
  };
  Object.assign(K, { makeGif, makePptx, pngOf, fileName });
})();
