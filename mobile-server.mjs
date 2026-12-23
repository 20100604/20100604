/* 芽斗士 v3.0 · 手机局域网试玩服务器（Node.js，无第三方依赖）
   用法：在 budbound 目录运行 node mobile-server.mjs，手机访问 http://电脑局域网IP:8766/
   只托管本目录静态文件；若手机打不开，请确认 Windows 防火墙允许 TCP 8766（仅本地子网）。 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.BUDBOUND_PORT || 8766);
const host = process.env.BUDBOUND_HOST || '0.0.0.0';
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.md': 'text/markdown; charset=utf-8'
};

const server = http.createServer((req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://lan').pathname);
    if (rel === '/') rel = '/index.html';
    const file = path.resolve(root, '.' + rel);
    if (!file.startsWith(root + path.sep) && file !== root) { res.writeHead(403); res.end('Forbidden'); return; }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Not found'); return; }
      res.writeHead(200, { 'Content-Type': mime[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      res.end(data);
    });
  } catch (err) { res.writeHead(500); res.end('Server error'); }
});
server.listen(port, host, () => console.log(`Budbound mobile server: http://<this-PC-LAN-IP>:${port}/ (bound ${host})`));
