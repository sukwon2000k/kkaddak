import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

/** 개발 서버에서도 동봉한 실제 설치 파일만 제공합니다. 운영 API에는 영향을 주지 않습니다. */
export function localInstaller(): Plugin {
  return {
    name: 'kkaddak-local-installer',
    configureServer(server) {
      const installer = resolve(server.config.root, 'apps/desktop/release/KKADDAK-Setup.exe');
      server.middlewares.use(async (request, response, next) => {
        const pathname = request.url?.split('?')[0];
        if (pathname !== '/api/download/status' && pathname !== '/api/download/windows') {
          next();
          return;
        }
        if (request.method !== 'GET' && request.method !== 'HEAD') {
          response.writeHead(405, { Allow: 'GET, HEAD' }).end();
          return;
        }
        const info = await stat(installer).catch(() => null);
        const available = info?.isFile() ?? false;
        if (pathname.endsWith('/status')) {
          response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
          response.end(request.method === 'HEAD' ? undefined : JSON.stringify({ available }));
          return;
        }
        if (!available || !info) {
          response.writeHead(404).end();
          return;
        }
        response.writeHead(200, {
          'Content-Type': 'application/octet-stream',
          'Content-Disposition': 'attachment; filename="KKADDAK-Setup.exe"',
          'Content-Length': info.size,
          'X-Content-Type-Options': 'nosniff',
        });
        if (request.method === 'HEAD') response.end();
        else {
          const stream = createReadStream(installer);
          stream.on('error', () => response.destroy());
          response.on('close', () => stream.destroy());
          stream.pipe(response);
        }
      });
    },
  };
}
