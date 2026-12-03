#!/usr/bin/env node
// Markback: mark up the site you're building, then let Claude Code fix it.
//
//   npx github:akash-sg/markback 3000      open your dev site (port or URL) with the Markback toolbar on it
//   npx github:akash-sg/markback           just the server; add the script tag or bookmarklet yourself
//   npx github:akash-sg/markback wait      wait for the next "Send to Claude", print those notes, exit
//
// Run it from your project folder. Notes are saved to ./markback/feedback.md (+ images/).
// In Claude Code, /markback runs the server and `wait` in the background, so sent notes come back to that chat.
const http = require('http');
const https = require('https');
const net = require('net');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const PORT = +process.env.PORT || 4747;
const HOST = process.env.HOST || '0.0.0.0'; // all interfaces so your phone can reach it; HOST=127.0.0.1 keeps it on this PC

// `markback install`: add the /markback skill to Claude Code for every project (~/.claude/skills/markback),
// and put the browser extension in ~/.markback/extension for Chrome's "Load unpacked".
if (process.argv[2] === 'install') {
  const dir = path.join(os.homedir(), '.claude', 'skills', 'markback');
  fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync(path.join(__dirname, 'skills', 'markback', 'SKILL.md'), path.join(dir, 'SKILL.md'));
  const ext = path.join(os.homedir(), '.markback', 'extension');
  fs.mkdirSync(ext, { recursive: true });
  for (const f of fs.readdirSync(path.join(__dirname, 'extension'))) fs.copyFileSync(path.join(__dirname, 'extension', f), path.join(ext, f));
  fs.copyFileSync(path.join(__dirname, 'markback.js'), path.join(ext, 'markback.js')); // one toolbar script for the server and the extension
  console.log(`Installed the Markback skill: ${dir}
In any Claude Code chat, type /markback (or say "open this in markback").

Browser extension (to mark up or copy references from any website), one time:
  1. Open chrome://extensions and turn on "Developer mode" (top right)
  2. Click "Load unpacked" and choose: ${ext}
  3. Pin Markback from the puzzle-piece menu, then click it on any page
Running install again updates it; press the reload icon on the extension card afterwards.`);
  return;
}

// `markback wait`: block until the browser sends notes, print them for Claude, exit.
// http.get, not fetch: fetch gives up on a response after 5 minutes, and a review can take longer.
if (process.argv[2] === 'wait') {
  const port = +process.argv[3] || PORT;
  const ask = () => http.get({ host: '127.0.0.1', port, path: '/__markback/wait' }, res => {
    let text = '';
    res.setEncoding('utf8');
    res.on('data', c => (text += c));
    res.on('end', () => (res.statusCode === 200 ? (console.log(text), process.exit(0)) : setTimeout(ask, 2000)));
  }).on('error', () => setTimeout(ask, 2000)); // server not up yet, or restarted: keep trying
  console.log(`Waiting for notes from Markback (port ${port})...`);
  ask();
  return;
}

const arg = process.argv[2];
const TARGET = !arg ? null : new URL(/^\d+$/.test(arg) ? `http://localhost:${arg}` : /^https?:\/\//.test(arg) ? arg : `http://${arg}`);
const OUT = path.resolve('markback');
const IMG = path.join(OUT, 'images');
const MD = path.join(OUT, 'feedback.md');
const SCRIPT = path.join(__dirname, 'markback.js');
const TAG = '<script src="/__markback/markback.js"></script>';
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type',
  'access-control-allow-private-network': 'true',
};
const TYPES = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' };

const html = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const code = s => '`' + String(s || '').replace(/`/g, "'").replace(/\s+/g, ' ') + '`';

function body(req, max) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let n = 0;
    req.on('data', c => {
      n += c.length;
      if (n > max) { reject(new Error('request too large')); req.destroy(); } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString()));
    req.on('error', reject);
  });
}

// ---------- saving notes ----------
function saveImage(dataUrl) {
  const m = /^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl.trim());
  if (!m) throw new Error('expected a base64 image data URL');
  fs.mkdirSync(IMG, { recursive: true });
  const name = Date.now().toString(36) + crypto.randomBytes(3).toString('hex') + '.' + (m[1] === 'jpeg' ? 'jpg' : m[1]);
  fs.writeFileSync(path.join(IMG, name), Buffer.from(m[2], 'base64'));
  return 'images/' + name;
}

function geometry(m) {
  const n = v => Math.round(+v || 0);
  const area = `(${n(Math.min(m.x1, m.x2))}, ${n(Math.min(m.y1, m.y2))}), ${n(Math.abs(m.x2 - m.x1))}×${n(Math.abs(m.y2 - m.y1))}px`;
  if (m.kind === 'box') return `box at ${area}`;
  if (m.kind === 'element') return `selected element (the note is about this exact element), at ${area}`;
  if (m.kind === 'draw') return `freehand drawing (circled or scribbled on), covering ${area}`;
  if (m.kind === 'reference') return `reference copied from another page (use it as the model for a change on the user's site; never edit the page it came from), element at ${area}`;
  if (m.kind === 'arrow') return `arrow from (${n(m.x1)}, ${n(m.y1)}) pointing to (${n(m.x2)}, ${n(m.y2)})`;
  return `pin at (${n(m.x1)}, ${n(m.y1)})`;
}

// The look of a copied reference: computed styles of the element and its parts, then its HTML.
const fence = (lang, s) => '```' + lang + '\n' + String(s).replace(/```/g, "'''") + '\n```\n';
function reference(m) {
  const styles = (Array.isArray(m.styles) ? m.styles : []).slice(0, 12).map(String).join('\n');
  return (styles ? '**Styles** (computed in the browser):\n\n' + fence('css', styles) + '\n' : '') +
    (m.html ? '<details><summary>HTML</summary>\n\n' + fence('html', String(m.html).slice(0, 5000)) + '\n</details>\n\n' : '');
}

const HEADER = `# Markback feedback

Notes left with Markback. Coordinates are page pixels from the top-left of the document at the given viewport width.
Claude: fix each item whose Status is \`open\`, then set it to \`done\` and add a one-line **Fix:**. Images are relative to this file.

`;

function saveFeedback(marks) {
  if (!Array.isArray(marks)) throw new Error('expected an array of marks');
  fs.mkdirSync(OUT, { recursive: true });
  const existing = fs.existsSync(MD) ? fs.readFileSync(MD, 'utf8') : '';
  let id = Math.max(0, ...[...existing.matchAll(/^## #(\d+)/gm)].map(m => +m[1])) + 1;
  let md = existing ? '' : HEADER;
  const ids = [];
  for (const m of marks) {
    const images = (m.images || []).filter(f => /^images\/[\w.-]+$/.test(f));
    const note = String(m.note || '').trim();
    ids.push(id);
    const where = m.kind === 'reference' ? `reference from ${code(m.url)}` : `${m.device} ${+m.vw || 0}×${+m.vh || 0} · ${code(m.page)}`;
    md += `## #${id++} · ${where}\n\n` +
      `- **Status:** open\n` +
      `- **URL:** ${code(m.url)}\n` +
      `- **Mark:** ${geometry(m)}\n` +
      `- **Element:** ${code(m.selector)}\n` +
      `- **HTML:** ${code(m.tag)}\n` +
      (m.text ? `- **Text:** ${code(m.text)}\n` : '') +
      (Array.isArray(m.also) && m.also.length ? `- **Also under it:** ${m.also.slice(0, 3).map(code).join(', ')}\n` : '') +
      '\n' + (note ? note.split('\n').map(l => '> ' + l).join('\n') : '> (no note, see the mark)') + '\n\n' +
      images.map(f => `![](${f})\n`).join('') + '\n' +
      (m.kind === 'reference' ? reference(m) : '');
  }
  fs.appendFileSync(MD, md);
  return { ids, md };
}

// Chats waiting for notes (`markback wait`). Each send goes to all of them.
const waiters = new Set();
function deliver({ ids, md }) {
  if (!waiters.size) return false;
  const abs = md.replace(/^# Markback feedback[\s\S]*?\n\n(?=## )/, '').replace(/\]\(images\//g, '](' + IMG.replace(/\\/g, '/') + '/');
  const text = `Markback: ${ids.length} new note(s) from the browser. Fix them now.
Notes file: ${MD}
Look at each linked image (Read the file). Then follow the /markback command: fix each note, set its Status to done with a **Fix:** line,
and run \`npx -y github:akash-sg/markback wait\` in the background again to get the next round.

${abs}`;
  for (const res of waiters) {
    res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
    res.end(text);
  }
  waiters.clear();
  return true;
}

// ---------- proxy mode: your dev site with the toolbar injected ----------
function proxy(req, res) {
  const url = new URL(req.url, TARGET);
  const headers = { ...req.headers, host: url.host, 'accept-encoding': 'identity' }; // identity so we can edit the HTML
  const upstream = (url.protocol === 'https:' ? https : http).request(url, { method: req.method, headers }, r => {
    const out = { ...r.headers };
    if (out.location?.startsWith(TARGET.origin)) out.location = out.location.slice(TARGET.origin.length) || '/';
    if (!/text\/html/.test(r.headers['content-type'] || '')) {
      res.writeHead(r.statusCode, out);
      return r.pipe(res);
    }
    const chunks = [];
    r.on('data', c => chunks.push(c));
    r.on('end', () => {
      let page = Buffer.concat(chunks).toString();
      page = /<\/body>/i.test(page) ? page.replace(/<\/body>(?![\s\S]*<\/body>)/i, m => TAG + m) : page + TAG;
      delete out['content-length'];
      delete out['content-security-policy']; // a strict dev CSP would block the toolbar
      res.writeHead(r.statusCode, out);
      res.end(page);
    });
  });
  upstream.on('error', e => {
    res.writeHead(502, { 'content-type': 'text/plain' });
    res.end(`Markback can't reach your site at ${TARGET.origin} (${e.message}). Is your dev server running?`);
  });
  req.pipe(upstream);
}

// Pass websockets through so hot reload keeps working.
function proxySocket(req, socket, head) {
  const up = net.connect(+TARGET.port || (TARGET.protocol === 'https:' ? 443 : 80), TARGET.hostname, () => {
    const lines = [`${req.method} ${req.url} HTTP/1.1`];
    for (let i = 0; i < req.rawHeaders.length; i += 2) {
      lines.push(`${req.rawHeaders[i]}: ${/^host$/i.test(req.rawHeaders[i]) ? TARGET.host : req.rawHeaders[i + 1]}`);
    }
    up.write(lines.join('\r\n') + '\r\n\r\n');
    up.write(head);
    socket.pipe(up).pipe(socket);
  });
  up.on('error', () => socket.destroy());
  socket.on('error', () => up.destroy());
}

function helpPage(host) {
  const src = `http://${host}/__markback/markback.js`;
  const bookmarklet = `javascript:(()=>{const s=document.createElement('script');s.src='${src}';document.body.appendChild(s)})()`;
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Markback</title>
<body style="font:15px/1.6 system-ui;max-width:640px;margin:40px auto;padding:0 16px">
<h1>Markback is running</h1>
<p>Easiest: stop this and run <code>npx github:akash-sg/markback 3000</code> with your dev server's port. Your site opens with the toolbar on it.</p>
<p>Or add the toolbar yourself:</p>
<pre style="background:#8882;padding:12px;overflow:auto">${html(`<script src="${src}"></script>`)}</pre>
<p>Or drag this to your bookmarks bar and click it on any page: <a href="${html(bookmarklet)}" style="background:#ff3b6b;color:#fff;padding:6px 12px;border-radius:8px;text-decoration:none">Markback</a></p>
<p>Notes are saved to <code>${html(MD)}</code>. Run <code>/markback</code> in Claude Code to fix them.</p>`;
}

// ---------- server ----------
const server = http.createServer(async (req, res) => {
  const send = (status, data, type = 'application/json') => {
    res.writeHead(status, { ...CORS, 'content-type': type });
    res.end(typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data));
  };
  try {
    const url = new URL(req.url, 'http://x');
    if (!url.pathname.startsWith('/__markback/')) {
      if (TARGET) return proxy(req, res);
      return url.pathname === '/' ? send(200, helpPage(req.headers.host || `localhost:${PORT}`), 'text/html; charset=utf-8') : send(404, { error: 'not found' });
    }
    const route = url.pathname.slice('/__markback'.length);
    const img = /^\/images\/([\w-]+\.(png|jpg|webp|gif))$/.exec(route);
    if (req.method === 'OPTIONS') return send(204, '');
    if (req.method === 'GET' && route === '/markback.js') return send(200, fs.readFileSync(SCRIPT), 'text/javascript; charset=utf-8');
    if (req.method === 'GET' && img) {
      const file = path.join(IMG, img[1]);
      return fs.existsSync(file) ? send(200, fs.readFileSync(file), TYPES[img[2]]) : send(404, { error: 'no such image' });
    }
    if (req.method === 'POST' && route === '/image') return send(200, { file: saveImage(await body(req, 25e6)) });
    if (req.method === 'POST' && route === '/feedback') {
      const saved = saveFeedback(JSON.parse(await body(req, 2e6)));
      return send(200, { ids: saved.ids, delivered: deliver(saved) });
    }
    if (req.method === 'GET' && route === '/wait') {
      waiters.add(res);
      res.on('close', () => waiters.delete(res));
      return;
    }
    send(404, { error: 'not found' });
  } catch (e) {
    send(400, { error: e.message });
  }
});
if (TARGET) server.on('upgrade', proxySocket);

server.on('error', e => {
  if (e.code !== 'EADDRINUSE') throw e;
  console.log(`Port ${PORT} is busy. Markback may already be running: open http://localhost:${PORT}, or use PORT=<other> to start another.`);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  const lan = Object.values(os.networkInterfaces()).flat().filter(i => i && i.family === 'IPv4' && !i.internal).map(i => i.address);
  const what = TARGET ? `your site (${TARGET.origin}) with Markback` : 'Markback';
  console.log(`
  Markback is running. Open ${what}:
    This PC:  http://localhost:${PORT}
${lan.map(ip => `    Phone:    http://${ip}:${PORT}   (same Wi-Fi)`).join('\n')}

  Mark things up and press "Send to Claude". Easiest from a chat: type /markback in Claude Code.
  Notes are saved to ${MD}
`);
});
