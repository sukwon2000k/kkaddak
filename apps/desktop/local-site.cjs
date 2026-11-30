const http = require('node:http');
const https = require('node:https');
const { stat, readFile } = require('node:fs/promises');
const { createReadStream } = require('node:fs');
const { resolve, extname, sep } = require('node:path');

// IndexedDB와 로컬 설정을 다시 열려면 주소와 포트가 매번 같아야 합니다.
const LOOPBACK_HOST = '127.0.0.1';
const LOCAL_PORT = 47851;
const origin = `http://${LOOPBACK_HOST}:${LOCAL_PORT}`;

const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png',
  '.webm': 'video/webm', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml',
};

/** 설치에 포함된 화면을 루프백 주소로 제공하고 계정 요청을 지정한 API로 전달합니다. */
async function serveLocal(directory, apiOrigin) {
  const upstream = new URL(apiOrigin);
  const isLoopback = ['127.0.0.1', 'localhost'].includes(upstream.hostname);
  if (upstream.protocol !== 'https:' && !(isLoopback && upstream.protocol === 'http:')) {
    throw new Error('운영 API 주소는 HTTPS가 필요합니다.');
  }
  directory = resolve(directory);
  const client = upstream.protocol === 'https:' ? https : http;
  const html = await readFile(resolve(directory, 'index.html'), 'utf8');
  const server = http.createServer(async (req, res) => {
    try {
      if (req.headers.host !== new URL(origin).host ||
          (req.headers.origin && req.headers.origin !== origin) ||
          req.headers['sec-fetch-site'] === 'cross-site') {
        res.writeHead(403).end();
        return;
      }
      const url = new URL(req.url, origin);
      if (url.origin !== origin) {
        res.writeHead(400).end();
        return;
      }
      if (url.pathname.startsWith('/api/')) {
        const headers = { ...req.headers, host: upstream.host };
        if (headers.origin) headers.origin = upstream.origin;
        delete headers.connection;
        const outbound = client.request(new URL(url.pathname + url.search, upstream), { method:req.method, headers }, reply => {
          res.writeHead(reply.statusCode, reply.headers);
          reply.pipe(res);
        });
        outbound.setTimeout(30_000, () => outbound.destroy());
        outbound.on('error', () => {
          if (!res.headersSent) res.writeHead(503, {'Content-Type':'application/json'});
          res.end(JSON.stringify({detail:'까딱 API 서버에 연결할 수 없어요.'}));
        });
        req.pipe(outbound);
        return;
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
      const path = resolve(directory, '.' + decodeURIComponent(url.pathname));
      if (path === directory) {
        res.writeHead(200, {'Content-Type': types['.html']});
        res.end(req.method === 'HEAD' ? undefined : html);
        return;
      }
      if (!path.startsWith(directory + sep) || !(await stat(path)).isFile()) {
        res.writeHead(404).end();
        return;
      }
      res.writeHead(200, {'Content-Type': types[extname(path)] ?? 'application/octet-stream', 'X-Content-Type-Options':'nosniff'});
      if (req.method === 'HEAD') res.end();
      else createReadStream(path).pipe(res);
    } catch {
      res.writeHead(404).end();
    }
  });
  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject).listen(LOCAL_PORT, LOOPBACK_HOST, resolve);
    });
  } catch (error) {
    if (error.code === 'EADDRINUSE') {
      throw new Error(`까딱 저장 공간에 연결하려면 ${LOCAL_PORT} 포트를 사용 중인 프로그램을 먼저 종료해주세요.`);
    }
    throw error;
  }
  return { origin, close: () => server.close() };
}

module.exports = { serveLocal };
