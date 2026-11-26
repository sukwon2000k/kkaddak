import http from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { resolve, dirname, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../dist');
const port = 5173;
const installer = resolve(root, '../apps/desktop/release/KKADDAK-Setup.exe');
const mime = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.json':'application/json', '.wasm':'application/wasm', '.task':'application/octet-stream', '.svg':'image/svg+xml', '.png':'image/png', '.webp':'image/webp' };
// localhost에만 바인딩해 빌드 결과를 제공합니다. npm 설치 없이 Node.js만 있으면 실행됩니다.
const server = http.createServer(async (req,res) => {
  try {
    const pathname=decodeURIComponent(new URL(req.url || '/', 'http://localhost').pathname);
    // 로컬 웹에서도 같은 다운로드 주소로 동봉한 설치 파일을 제공합니다.
    if (pathname === '/api/download/status' || pathname === '/api/download/windows') {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, { Allow: 'GET, HEAD' }).end();
        return;
      }
      const info = await stat(installer).catch(() => null);
      const available = info?.isFile() ?? false;
      if (pathname === '/api/download/status') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(req.method === 'HEAD' ? undefined : JSON.stringify({ available }));
        return;
      }
      if (!available) {
        res.writeHead(404).end();
        return;
      }
      res.writeHead(200, {
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': 'attachment; filename="KKADDAK-Setup.exe"',
        'Content-Length': info.size,
        'X-Content-Type-Options': 'nosniff',
      });
      if (req.method === 'HEAD') res.end();
      else {
        const stream = createReadStream(installer);
        stream.on('error', () => res.destroy());
        res.on('close', () => stream.destroy());
        stream.pipe(res);
      }
      return;
    }
    const path=resolve(root, '.'+(pathname==='/'?'/index.html':pathname));
    if (!path.startsWith(root+sep)) { res.writeHead(403);res.end('Forbidden');return; }
    const info=await stat(path);
    if(!info.isFile())throw Error('not a file');
    res.writeHead(200,{'Content-Type':mime[extname(path)] || 'application/octet-stream','Content-Length':info.size,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});
    if(req.method==='HEAD')res.end();else createReadStream(path).pipe(res);
  } catch {res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});res.end('파일을 찾지 못했어요. dist 폴더를 함께 압축 해제했는지 확인해주세요.');}
});
server.on('error',e=>{console.error('실행하지 못했어요. 다른 까딱 서버를 종료한 후 다시 실행해주세요.',e.message);process.exitCode=1;});
server.listen(port,'127.0.0.1',()=>{
  const url=`http://127.0.0.1:${port}/`;
  console.log(`\n까딱 실행 중: ${url}\n종료: Ctrl+C\n`);
  if(process.argv.includes('--open')) {
    const args=process.platform==='win32'?['cmd',['/c','start','',url]]:process.platform==='darwin'?['open',[url]]:['xdg-open',[url]];
    const child=spawn(args[0],args[1],{stdio:'ignore'});child.on('error',()=>console.log('브라우저에서 위 주소를 열어주세요.'));child.unref();
  }
});
