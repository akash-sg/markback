#!/usr/bin/env node
// Redline: mark up the site you're building, then let Claude Code fix it.
//
//   npx github:akash-sg/redline 3000      open your dev site (port or URL) with the Redline toolbar on it
//   npx github:akash-sg/redline           just the server; add the script tag or bookmarklet yourself
//
// Run it from your project folder. Notes are saved to ./redline/feedback.md (+ images/).
const http = require('http');
const https = require('https');
const net = require('net');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const PORT = +process.env.PORT || 4747;
const HOST = process.env.HOST || '0.0.0.0'; // all interfaces so your phone can reach it; HOST=127.0.0.1 keeps it on this PC
const arg = process.argv[2];
const TARGET = !arg ? null : new URL(/^\d+$/.test(arg) ? `http://localhost:${arg}` : /^https?:\/\//.test(arg) ? arg : `http://${arg}`);
const OUT = path.resolve('redline');
const IMG = path.join(OUT, 'images');
const MD = path.join(OUT, 'feedback.md');
const SCRIPT = path.join(__dirname, 'redline.js');
const TAG = '<script src="/__redline/redline.js"></script>';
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
  if (m.kind === 'box') return `box at (${n(Math.min(m.x1, m.x2))}, ${n(Math.min(m.y1, m.y2))}), ${n(Math.abs(m.x2 - m.x1))}×${n(Math.abs(m.y2 - m.y1))}px`;
  if (m.kind === 'arrow') return `arrow from (${n(m.x1)}, ${n(m.y1)}) pointing to (${n(m.x2)}, ${n(m.y2)})`;
  return `pin at (${n(m.x1)}, ${n(m.y1)})`;
}

const HEADER = `# Redline feedback

Notes left with Redline. Coordinates are page pixels from the top-left of the document at the given viewport width.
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
    md += `## #${id++} · ${m.device} ${+m.vw || 0}×${+m.vh || 0} · ${code(m.page)}\n\n` +
      `- **Status:** open\n` +
      `- **URL:** ${code(m.url)}\n` +
      `- **Mark:** ${geometry(m)}\n` +
      `- **Element:** ${code(m.selector)}\n` +
      `- **HTML:** ${code(m.tag)}\n` +
      (m.text ? `- **Text:** ${code(m.text)}\n` : '') +
      '\n' + (note ? note.split('\n').map(l => '> ' + l).join('\n') : '> (no note, see the mark)') + '\n\n' +
      images.map(f => `![](${f})\n`).join('') + '\n';
  }
  fs.appendFileSync(MD, md);
  return ids;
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
    res.end(`Redline can't reach your site at ${TARGET.origin} (${e.message}). Is your dev server running?`);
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
  const src = `http://${host}/__redline/redline.js`;
  const bookmarklet = `javascript:(()=>{const s=document.createElement('script');s.src='${src}';document.body.appendChild(s)})()`;
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Redline</title>
<body style="font:15px/1.6 system-ui;max-width:640px;margin:40px auto;padding:0 16px">
<h1>Redline is running</h1>
<p>Easiest: stop this and run <code>npx github:akash-sg/redline 3000</code> with your dev server's port. Your site opens with the toolbar on it.</p>
<p>Or add the toolbar yourself:</p>
<pre style="background:#8882;padding:12px;overflow:auto">${html(`<script src="${src}"></script>`)}</pre>
<p>Or drag this to your bookmarks bar and click it on any page: <a href="${html(bookmarklet)}" style="background:#ff3b6b;color:#fff;padding:6px 12px;border-radius:8px;text-decoration:none">Redline</a></p>
<p>Notes are saved to <code>${html(MD)}</code>. Run <code>/redline</code> in Claude Code to fix them.</p>`;
}

// ---------- server ----------
const server = http.createServer(async (req, res) => {
  const send = (status, data, type = 'application/json') => {
    res.writeHead(status, { ...CORS, 'content-type': type });
    res.end(typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data));
  };
  try {
    const url = new URL(req.url, 'http://x');
    if (!url.pathname.startsWith('/__redline/')) {
      if (TARGET) return proxy(req, res);
      return url.pathname === '/' ? send(200, helpPage(req.headers.host || `localhost:${PORT}`), 'text/html; charset=utf-8') : send(404, { error: 'not found' });
    }
    const route = url.pathname.slice('/__redline'.length);
    const img = /^\/images\/([\w-]+\.(png|jpg|webp|gif))$/.exec(route);
    if (req.method === 'OPTIONS') return send(204, '');
    if (req.method === 'GET' && route === '/redline.js') return send(200, fs.readFileSync(SCRIPT), 'text/javascript; charset=utf-8');
    if (req.method === 'GET' && img) {
      const file = path.join(IMG, img[1]);
      return fs.existsSync(file) ? send(200, fs.readFileSync(file), TYPES[img[2]]) : send(404, { error: 'no such image' });
    }
    if (req.method === 'POST' && route === '/image') return send(200, { file: saveImage(await body(req, 25e6)) });
    if (req.method === 'POST' && route === '/feedback') return send(200, { ids: saveFeedback(JSON.parse(await body(req, 2e6))) });
    send(404, { error: 'not found' });
  } catch (e) {
    send(400, { error: e.message });
  }
});
if (TARGET) server.on('upgrade', proxySocket);

// Give Claude Code the /redline command in this project, once.
const cmd = path.resolve('.claude', 'commands', 'redline.md');
if (!fs.existsSync(cmd)) {
  fs.mkdirSync(path.dirname(cmd), { recursive: true });
  fs.copyFileSync(path.join(__dirname, 'redline-command.md'), cmd);
  console.log(`Added the /redline command for Claude Code: ${cmd}`);
}

server.listen(PORT, HOST, () => {
  const lan = Object.values(os.networkInterfaces()).flat().filter(i => i && i.family === 'IPv4' && !i.internal).map(i => i.address);
  const what = TARGET ? `your site (${TARGET.origin}) with Redline` : 'Redline';
  console.log(`
  Redline is running. Open ${what}:
    This PC:  http://localhost:${PORT}
${lan.map(ip => `    Phone:    http://${ip}:${PORT}   (same Wi-Fi)`).join('\n')}

  Mark things up, press "Send to Claude", then type /redline in Claude Code.
  Notes are saved to ${MD}
`);
});
