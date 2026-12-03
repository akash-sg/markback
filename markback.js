// Markback: mark up the site you're building, then send the notes to Claude Code.
// Loaded by the Markback server (`npx github:akash-sg/markback 3000`) or the Markback browser extension. See README.
(() => {
  // Already on this page (from the server, the extension, or a second click): show/hide it instead.
  const existing = document.querySelector('[data-markback]');
  if (existing) return existing.shadowRoot.getElementById('min').click();

  const EXT = !!globalThis.chrome?.runtime?.id; // running inside the Markback extension
  const me = document.currentScript || [...document.scripts].find(s => /markback\.js/.test(s.src));
  const SERVER = me && !EXT ? new URL(me.src).origin : 'http://localhost:4747';

  // Talk to the Markback server. The extension relays it, so site security policies can't block it.
  async function api(path, body) {
    if (EXT) {
      const r = await chrome.runtime.sendMessage({ type: 'api', path, body });
      if (!r || !r.ok) throw new Error(r?.data?.error || 'Markback is not running. Type /markback in Claude Code first.');
      return r.data;
    }
    const r = await fetch(SERVER + path, body == null ? {} : { method: 'POST', body });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error);
    return j;
  }
  const KEY = 'markback';
  const C = '#ff3b6b';

  let marks = [];
  try { marks = JSON.parse(localStorage.getItem(KEY)) || []; } catch {}
  const store = () => localStorage.setItem(KEY, JSON.stringify(marks));
  const device = () => (innerWidth < 768 ? 'mobile' : innerWidth < 1024 ? 'tablet' : 'desktop');
  const page = () => location.pathname + location.search + location.hash;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  const STYLE = `
    :host { all: initial; --bg: #fff; --fg: #18181b; --muted: #71717a; --btn: #f1f1f3; --hover: #e6e6ea; --line: #e2e2e6; }
    @media (prefers-color-scheme: dark) {
      :host { --bg: #1c1c1f; --fg: #f4f4f5; --muted: #a1a1aa; --btn: #2a2a2e; --hover: #36363b; --line: #3a3a40; }
    }
    * { box-sizing: border-box; font: 13px/1.4 system-ui, -apple-system, sans-serif; }
    [hidden] { display: none !important; }
    #layer { position: absolute; top: 0; left: 0; width: 1px; height: 1px; overflow: visible; pointer-events: none; }
    #layer circle { pointer-events: auto; cursor: pointer; }
    #layer text { fill: #fff; font: 700 12px system-ui, sans-serif; pointer-events: none; }
    #cap { position: fixed; inset: 0; cursor: crosshair; touch-action: none; background: rgba(255, 59, 107, .05); }
    #hl { position: fixed; pointer-events: none; border: 2px dashed ${C}; background: rgba(255, 59, 107, .08); border-radius: 3px; }
    #hl span { position: absolute; left: -2px; bottom: 100%; margin-bottom: 2px; background: ${C}; color: #fff; font-size: 11px;
      padding: 1px 6px; border-radius: 4px; white-space: nowrap; max-width: 320px; overflow: hidden; text-overflow: ellipsis; }
    #bar, #panel { background: var(--bg); color: var(--fg); border: 1px solid var(--line); box-shadow: 0 8px 30px rgba(0,0,0,.18); }
    #bar { position: fixed; right: 16px; bottom: 16px; display: flex; gap: 2px; align-items: center; padding: 5px; border-radius: 12px; }
    button { all: unset; cursor: pointer; color: var(--fg); padding: 7px 10px; border-radius: 8px; font: 13px system-ui, sans-serif; white-space: nowrap; }
    button:hover { background: var(--hover); }
    button.on, .pri, .pri:hover { background: ${C}; color: #fff; font-weight: 600; }
    #count { color: var(--muted); padding: 0 6px; min-width: 14px; text-align: center; }
    #bar.min > :not(#min) { display: none; }
    #panel { position: fixed; right: 16px; bottom: 72px; width: min(420px, calc(100vw - 32px)); border-radius: 12px; padding: 12px; }
    #panel b { font-weight: 700; }
    #pmeta { color: var(--muted); font-size: 12px; display: block; margin: 2px 0 8px; word-break: break-all; }
    textarea { width: 100%; min-height: 96px; resize: vertical; border: 1px solid var(--line); border-radius: 8px; padding: 8px; color: var(--fg); background: var(--bg); }
    textarea:focus { outline: 2px solid ${C}; outline-offset: -1px; }
    #thumbs { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0; }
    #thumbs span { position: relative; }
    #thumbs img { height: 56px; border-radius: 6px; border: 1px solid var(--line); display: block; }
    #thumbs b { position: absolute; top: -6px; right: -6px; background: var(--fg); color: var(--bg); border-radius: 50%; width: 18px; height: 18px;
      text-align: center; line-height: 18px; cursor: pointer; font-size: 12px; }
    .row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
    .row .sp { flex: 1; }
    #panel button { background: var(--btn); padding: 6px 10px; }
    #panel button:hover { background: var(--hover); }
    #panel button.pri { color: #fff; background: ${C}; }
    #crop { position: fixed; inset: 0; background: rgba(0,0,0,.85); cursor: crosshair; touch-action: none; }
    #crop img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; pointer-events: none; }
    #crop .sel { position: absolute; border: 2px solid ${C}; background: rgba(255,59,107,.15); }
    #crop .hint { position: absolute; top: 12px; left: 50%; transform: translateX(-50%); color: #fff; background: #111; padding: 6px 12px; border-radius: 8px; }
    #toast { position: fixed; left: 50%; bottom: 76px; transform: translateX(-50%); background: var(--fg); color: var(--bg); padding: 8px 14px;
      border-radius: 8px; width: max-content; max-width: calc(100vw - 32px); }
    @media (max-width: 600px) {
      #bar { right: auto; left: 50%; transform: translateX(-50%); }
      #panel { right: 16px; left: 16px; width: auto; }
    }`;

  const host = document.createElement('div');
  host.style.cssText = 'position:absolute;top:0;left:0;width:0;height:0;z-index:2147483647';
  host.dataset.markback = '';
  document.documentElement.appendChild(host);
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>${STYLE}</style>
    <svg id="layer"></svg>
    <div id="hl" hidden><span></span></div>
    <div id="cap" hidden></div>
    <div id="panel" hidden>
      <b id="ptitle"></b><span id="pmeta"></span>
      <textarea id="note" placeholder="What should change? Paste images here too."></textarea>
      <div id="thumbs"></div>
      <div class="row">
        <button id="attach" title="Attach image">📎 Image</button>
        <button id="snip" title="Screenshot a region">✂ Snip</button>
        <button id="parent" title="Select the element around this one">⬆ Parent</button>
        <input type="file" id="file" accept="image/*" multiple hidden>
        <span class="sp"></span>
        <button id="del">Delete</button>
        <button id="ok" class="pri">Done</button>
      </div>
    </div>
    <div id="crop" hidden></div>
    <div id="toast" hidden></div>
    <div id="bar">
      <button data-t="select" title="Select an element"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" style="display:block"><path d="M4 3l7 17 2.5-7.5L21 10z"/></svg></button>
      <button data-t="pin" title="Pin">📍</button>
      <button data-t="box" title="Box">▭</button>
      <button data-t="arrow" title="Arrow">↗</button>
      <button data-t="draw" title="Draw freehand">✎</button>
      <button data-t="ref" title="Copy reference: grab an element's look (screenshot, HTML, styles) to use on your site"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" style="display:block"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></svg></button>
      <span id="count">0</span>
      <button id="send" class="pri">Send to Claude</button>
      <button id="clear" title="Clear all">🗑</button>
      <button id="min" title="Hide / show">–</button>
    </div>`;
  const $ = id => root.getElementById(id);

  // ---------- drawing ----------
  let tool = null, draft = null, cur = null;
  const setTool = t => {
    tool = t;
    $('cap').hidden = !t;
    $('hl').hidden = true;
    root.querySelectorAll('[data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === t));
  };
  root.querySelectorAll('[data-t]').forEach(b => (b.onclick = () => setTool(tool === b.dataset.t ? null : b.dataset.t)));
  addEventListener('keydown', e => e.key === 'Escape' && setTool(null));

  const pt = e => ({ x: Math.round(e.clientX + scrollX), y: Math.round(e.clientY + scrollY) });
  $('cap').onpointerdown = e => {
    if (tool === 'select' || tool === 'ref') return pick(e.clientX, e.clientY);
    $('cap').setPointerCapture(e.pointerId);
    const p = pt(e);
    draft = { kind: tool, x1: p.x, y1: p.y, x2: p.x, y2: p.y };
    if (tool === 'draw') draft.pts = [[p.x, p.y]];
    render();
  };
  $('cap').onpointermove = e => {
    if (tool === 'select' || tool === 'ref') return hover(e.clientX, e.clientY);
    if (!draft) return;
    const p = pt(e);
    draft.x2 = p.x; draft.y2 = p.y;
    if (draft.pts) {
      const [lx, ly] = draft.pts[draft.pts.length - 1];
      if (Math.hypot(p.x - lx, p.y - ly) >= 3 && draft.pts.length < 1000) draft.pts.push([p.x, p.y]);
    }
    render();
  };
  $('cap').onpointerup = () => draft && finish();

  function finish() {
    const m = draft;
    draft = null;
    setTool(null);
    if (m.pts) { // a drawing is described by its bounding box
      const xs = m.pts.map(p => p[0]), ys = m.pts.map(p => p[1]);
      Object.assign(m, { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) });
    }
    if (m.kind !== 'pin' && Math.hypot(m.x2 - m.x1, m.y2 - m.y1) < 8) { m.kind = 'pin'; delete m.pts; }
    // The element the mark is about: pin point, box or drawing centre, arrow tip.
    const [ax, ay] = m.kind === 'box' || m.kind === 'draw' ? [(m.x1 + m.x2) / 2, (m.y1 + m.y2) / 2] : m.kind === 'arrow' ? [m.x2, m.y2] : [m.x1, m.y1];
    addMark(m, elementAt(ax - scrollX, ay - scrollY));
  }

  function addMark(m, stack) {
    Object.assign(m, {
      id: Date.now().toString(36), page: page(), url: location.href, device: device(),
      vw: innerWidth, vh: innerHeight, note: '', images: [], ...describe(stack),
    });
    marks.push(m);
    store();
    render();
    openPanel(m.id);
  }

  // ---------- element select ----------
  const rectOf = el => {
    const r = el.getBoundingClientRect();
    return { x1: Math.round(r.left + scrollX), y1: Math.round(r.top + scrollY), x2: Math.round(r.right + scrollX), y2: Math.round(r.bottom + scrollY) };
  };
  const short = el => el.localName + (el.id ? '#' + el.id : '') + [...el.classList].slice(0, 2).map(c => '.' + c).join('');
  // Browsers already deliver pointermove at most once per frame, so no extra throttling.
  function hover(x, y) {
    const el = elementAt(x, y)[0], hl = $('hl');
    if (!el) return (hl.hidden = true);
    const r = el.getBoundingClientRect();
    hl.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
    hl.querySelector('span').textContent = short(el);
    hl.hidden = false;
  }
  function pick(x, y) {
    const stack = elementAt(x, y);
    if (!stack.length) return;
    const ref = tool === 'ref';
    setTool(null);
    addMark({ kind: ref ? 'reference' : 'element', ...rectOf(stack[0]), ...(ref ? refData(stack[0]) : {}) }, stack);
    if (ref) shoot(cur, stack[0]);
  }
  const lineage = el => [el, el.parentElement, el.parentElement?.parentElement, el.parentElement?.parentElement?.parentElement].filter(Boolean);
  $('parent').onclick = () => {
    const el = cur.selector && document.querySelector(cur.selector)?.parentElement;
    if (!el || el === document.body || el === document.documentElement) return toast('That is already the outermost element.');
    Object.assign(cur, rectOf(el), describe(lineage(el)));
    if (cur.kind === 'reference') { Object.assign(cur, refData(el)); shoot(cur, el); }
    store();
    render();
    openPanel(cur.id);
  };

  // ---------- copy reference ----------
  // What Claude needs to recreate an element's look: its HTML and the computed styles of it and its text/image parts.
  const KEYS = ['font-family', 'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing', 'text-transform', 'text-align', 'color',
    'background-color', 'background-image', 'border', 'border-radius', 'box-shadow', 'padding', 'gap', 'display', 'flex-direction',
    'justify-content', 'align-items', 'grid-template-columns', 'width', 'height', 'opacity', 'filter'];
  const DULL = /^(none|normal|auto|0px|0s|rgba\(0, 0, 0, 0\)|0px none rgb.*|start|visible|static|1)$/;
  const LAYOUT = /^(gap|flex-direction|justify-content|align-items|grid-template-columns)$/; // only mean something on flex/grid boxes
  function stylesOf(el) {
    const cs = getComputedStyle(el), boxy = /flex|grid/.test(cs.display);
    return KEYS.map(k => [k, cs.getPropertyValue(k)]).filter(([k, v]) => v && !DULL.test(v) && (boxy || !LAYOUT.test(k)))
      .map(([k, v]) => `${k}: ${v.length > 200 ? v.slice(0, 200) + '…' : v}`).join('; ');
  }
  function refData(el) {
    const parts = [...el.querySelectorAll('*')]
      .filter(d => (d.children.length === 0 && d.textContent.trim()) || /^(img|svg|button|input|picture|video)$/.test(d.localName))
      .slice(0, 10);
    return {
      html: el.outerHTML.replace(/\s+/g, ' ').slice(0, 5000),
      styles: [el, ...parts].map(p => `${p === el ? short(el) + ' (picked)' : short(p)} { ${stylesOf(p)} }`),
    };
  }
  // Screenshot of the picked element, automatic in the extension. Replaces the previous automatic shot.
  async function shoot(m, el) {
    if (!EXT) return;
    try {
      el.scrollIntoView({ block: 'nearest' });
      const frame = await grabTab();
      const r = el.getBoundingClientRect(), k = frame.width / innerWidth;
      const x = Math.max(0, r.left * k), y = Math.max(0, r.top * k);
      const w = Math.min(frame.width - x, r.width * k), h = Math.min(frame.height - y, r.height * k);
      if (w < 2 || h < 2) return;
      const out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      out.getContext('2d').drawImage(frame, x, y, w, h, 0, 0, w, h);
      const file = await upload(out.toDataURL('image/png'));
      m.images = m.images.filter(f => f !== m.shot);
      m.images.unshift(file);
      m.shot = file;
      store();
      if (cur === m) thumbs();
    } catch (e) {
      toast(`Couldn't take the screenshot: ${e.message}`);
    }
  }

  // Every element under the point, smallest first. The topmost one is often a see-through overlay
  // (a full-screen video, glow or texture), so the smallest element is usually the thing you meant.
  // ponytail: area heuristic; if it picks a tiny decoration, the "Also under it" list still names the bigger ones.
  function elementAt(x, y) {
    // Decorations often have pointer-events: none, which hides them from hit testing. Lift that for one
    // synchronous lookup (never painted), and hide our own UI.
    const lift = document.createElement('style');
    lift.textContent = '* { pointer-events: auto !important; }';
    document.head.appendChild(lift);
    host.style.display = 'none';
    const all = document.elementsFromPoint(x, y);
    host.style.display = '';
    lift.remove();
    const area = el => { const r = el.getBoundingClientRect(); return r.width * r.height; };
    return all.filter(el => el !== document.documentElement && el !== document.body && area(el) >= 64).sort((a, b) => area(a) - area(b));
  }

  function selectorOf(el) {
    const parts = [];
    for (let n = el; n && n.nodeType === 1 && n !== document.documentElement && parts.length < 5; n = n.parentElement) {
      if (n.id) { parts.unshift('#' + CSS.escape(n.id)); break; }
      let s = n.localName;
      const cls = [...n.classList].filter(c => !/[:[\]/]/.test(c)).slice(0, 2); // skip Tailwind variants like md:flex
      if (cls.length) s += '.' + cls.map(c => CSS.escape(c)).join('.');
      const same = n.parentElement ? [...n.parentElement.children].filter(c => c.localName === n.localName) : [];
      if (same.length > 1) s += `:nth-of-type(${same.indexOf(n) + 1})`;
      parts.unshift(s);
    }
    return parts.join(' > ');
  }

  function describe([el, ...rest]) {
    if (!el) return {};
    const text = (el.innerText || el.getAttribute('alt') || el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 100);
    return { selector: selectorOf(el), tag: el.outerHTML.split('>')[0].slice(0, 200) + '>', text, also: rest.map(selectorOf).filter(Boolean).slice(0, 3) };
  }

  function shape(m, n) {
    const { x1, y1, x2, y2 } = m;
    let s = '', lx = x1, ly = y1;
    if (m.kind === 'box' || m.kind === 'element' || m.kind === 'reference') {
      lx = Math.min(x1, x2); ly = Math.min(y1, y2);
      s = `<rect x="${lx}" y="${ly}" width="${Math.abs(x2 - x1)}" height="${Math.abs(y2 - y1)}" rx="4" fill="rgba(255,59,107,.12)" stroke="${C}" stroke-width="2"${m.kind === 'box' ? '' : ' stroke-dasharray="6 4"'}/>`;
    } else if (m.kind === 'draw' && m.pts) {
      lx = Math.min(x1, x2); ly = Math.min(y1, y2);
      s = `<polyline points="${m.pts.join(' ')}" fill="none" stroke="${C}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
    } else if (m.kind === 'arrow') {
      const a = Math.atan2(y2 - y1, x2 - x1), h = 16;
      const head = [[x2, y2], [x2 - h * Math.cos(a - 0.45), y2 - h * Math.sin(a - 0.45)], [x2 - h * Math.cos(a + 0.45), y2 - h * Math.sin(a + 0.45)]];
      s = `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${C}" stroke-width="3" stroke-linecap="round"/><polygon points="${head.join(' ')}" fill="${C}"/>`;
    }
    const label = n ? `<circle data-id="${m.id}" cx="${lx}" cy="${ly}" r="12" fill="${C}" stroke="#fff" stroke-width="2"/><text x="${lx}" y="${ly + 4}" text-anchor="middle">${n}</text>` : '';
    return s + label;
  }

  function render() {
    const here = marks.filter(m => m.page === page() && m.device === device());
    $('layer').innerHTML = here.map(m => shape(m, marks.indexOf(m) + 1)).join('') + (draft ? shape(draft, 0) : '');
    $('count').textContent = marks.length;
  }
  $('layer').onclick = e => e.target.dataset.id && openPanel(e.target.dataset.id);

  // ponytail: polling catches SPA route changes and breakpoint changes without patching history or adding listeners
  let view = '';
  setInterval(() => {
    const v = page() + device();
    if (v !== view) { view = v; render(); }
  }, 500);

  // ---------- note panel ----------
  function openPanel(id) {
    cur = marks.find(m => m.id === id);
    if (!cur) return;
    $('ptitle').textContent = `#${marks.indexOf(cur) + 1} · ${cur.kind} · ${cur.device} ${cur.vw}px`;
    $('pmeta').textContent = cur.selector || '';
    $('parent').hidden = cur.kind !== 'element' && cur.kind !== 'reference';
    $('note').value = cur.note;
    $('note').placeholder = cur.kind === 'reference' ? 'What should Claude use this for? e.g. "Make our name cards look like this"' : 'What should change? Paste images here too.';
    thumbs();
    $('panel').hidden = false;
    $('note').focus();
  }
  const closePanel = () => { $('panel').hidden = true; cur = null; };
  const thumbs = () => {
    $('thumbs').innerHTML = cur.images.map((f, i) => `<span><img src="${esc(previews[f] || SERVER + '/__markback/' + f)}"><b data-i="${i}">×</b></span>`).join('');
  };
  $('thumbs').onclick = e => {
    const i = e.target.dataset.i;
    if (i != null) { cur.images.splice(+i, 1); store(); thumbs(); }
  };
  $('note').oninput = e => { cur.note = e.target.value; store(); };
  $('note').onpaste = e => {
    const files = [...e.clipboardData.files];
    if (files.length) { e.preventDefault(); addImages(files); }
  };
  $('attach').onclick = () => $('file').click();
  $('file').onchange = e => { addImages([...e.target.files]); e.target.value = ''; };
  $('ok').onclick = closePanel;
  $('del').onclick = () => { marks = marks.filter(m => m !== cur); store(); closePanel(); render(); };
  $('snip').hidden = !EXT && !navigator.mediaDevices?.getDisplayMedia; // phones and plain-http LAN pages can't capture

  const toData = blob => new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
  const previews = {}; // file -> data URL, so thumbnails never depend on the page being allowed to load from localhost
  async function upload(dataUrl) {
    const { file } = await api('/__markback/image', dataUrl);
    previews[file] = dataUrl;
    return file;
  }
  async function addImages(sources) {
    const m = cur; // the panel may close while uploading
    try {
      for (const s of sources) {
        if (typeof s !== 'string' && !s.type.startsWith('image/')) continue;
        m.images.push(await upload(typeof s === 'string' ? s : await toData(s)));
        store();
        if (cur === m) thumbs();
      }
    } catch (e) {
      toast(`Couldn't save the image. ${e.message}`);
    }
  }

  // ---------- screen snip ----------
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const toCanvas = src => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      c.getContext('2d').drawImage(img, 0, 0);
      resolve(c);
    };
    img.onerror = reject;
    img.src = src;
  });
  // The visible tab as a canvas, without our own UI in it. The extension can capture without asking.
  async function grabTab() {
    host.style.display = 'none';
    try {
      if (EXT) {
        await sleep(120); // let the page repaint without the toolbar
        const r = await chrome.runtime.sendMessage({ type: 'capture' });
        if (!r?.url) throw new Error(r?.error || 'capture failed');
        return await toCanvas(r.url);
      }
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, preferCurrentTab: true });
      const v = document.createElement('video');
      v.srcObject = stream;
      v.muted = true;
      await v.play();
      await sleep(300); // let the first real frame arrive
      const c = document.createElement('canvas');
      c.width = v.videoWidth;
      c.height = v.videoHeight;
      c.getContext('2d').drawImage(v, 0, 0);
      stream.getTracks().forEach(t => t.stop());
      return c;
    } finally {
      host.style.display = '';
    }
  }

  $('snip').onclick = async () => {
    let frame;
    try { frame = await grabTab(); } catch { return; } // the user cancelled the share prompt
    const r = await cropUI(frame.toDataURL('image/png'));
    if (!r) return;
    const out = document.createElement('canvas');
    out.width = r.w;
    out.height = r.h;
    out.getContext('2d').drawImage(frame, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
    addImages([out.toDataURL('image/png')]);
  };

  function cropUI(src) {
    return new Promise(resolve => {
      const crop = $('crop');
      crop.innerHTML = `<img src="${src}"><div class="sel" hidden></div><div class="hint">Drag to select · tap for full screen · Esc to cancel</div>`;
      crop.hidden = false;
      const img = crop.querySelector('img'), sel = crop.querySelector('.sel');
      let a = null;
      const done = r => { crop.hidden = true; crop.innerHTML = ''; removeEventListener('keydown', key); resolve(r); };
      const key = e => e.key === 'Escape' && done(null);
      addEventListener('keydown', key);
      crop.onpointerdown = e => { a = [e.clientX, e.clientY]; crop.setPointerCapture(e.pointerId); };
      crop.onpointermove = e => {
        if (!a) return;
        sel.hidden = false;
        sel.style.cssText = `left:${Math.min(a[0], e.clientX)}px;top:${Math.min(a[1], e.clientY)}px;width:${Math.abs(e.clientX - a[0])}px;height:${Math.abs(e.clientY - a[1])}px`;
      };
      crop.onpointerup = e => {
        const W = img.naturalWidth, H = img.naturalHeight;
        // object-fit: contain, so work out where the picture actually sits
        const b = img.getBoundingClientRect(), k = Math.min(b.width / W, b.height / H);
        const ox = b.left + (b.width - W * k) / 2, oy = b.top + (b.height - H * k) / 2;
        const w = Math.abs(e.clientX - a[0]), h = Math.abs(e.clientY - a[1]);
        if (w < 10 || h < 10) return done({ x: 0, y: 0, w: W, h: H });
        const x = Math.max(0, (Math.min(a[0], e.clientX) - ox) / k), y = Math.max(0, (Math.min(a[1], e.clientY) - oy) / k);
        done({ x, y, w: Math.min(W - x, w / k), h: Math.min(H - y, h / k) });
      };
    });
  }

  // ---------- toolbar ----------
  $('send').onclick = async () => {
    if (!marks.length) return toast('Nothing to send yet. Mark something on the page first.');
    try {
      const j = await api('/__markback/feedback', JSON.stringify(marks));
      marks = [];
      store();
      closePanel();
      render();
      toast(j.delivered
        ? `Sent ${j.ids.length} note(s) to Claude. Check your chat.`
        : `Saved ${j.ids.length} note(s), but no chat is listening. Type /markback in Claude Code to pick them up.`);
    } catch (e) {
      toast(`Send failed. ${e.message}`);
    }
  };
  $('clear').onclick = () => {
    if (marks.length && confirm(`Delete all ${marks.length} unsent marks?`)) { marks = []; store(); closePanel(); render(); }
  };
  $('min').onclick = () => {
    const min = $('bar').classList.toggle('min');
    $('min').textContent = min ? '◉' : '–';
    $('layer').style.display = min ? 'none' : '';
    if (min) { setTool(null); closePanel(); }
  };

  let tt;
  function toast(msg) {
    $('toast').textContent = msg;
    $('toast').hidden = false;
    clearTimeout(tt);
    tt = setTimeout(() => ($('toast').hidden = true), 5000);
  }

  render();
})();
