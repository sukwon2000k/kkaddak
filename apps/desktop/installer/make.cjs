const { spawnSync } = require('node:child_process');
const { join } = require('node:path');
const { readFileSync, writeFileSync } = require('node:fs');
const cwd = join(__dirname,'..');

function run(command, args, workdir = cwd) {
  const result = spawnSync(command, args, {cwd: workdir, stdio:'inherit'});
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error(`빌드가 실패했어요. 종료 코드: ${result.status}`);
}

const path = join(cwd, 'config.json');
const original = readFileSync(path, 'utf8');
const target = process.env.KKADDAK_API_ORIGIN;
if (target) {
  const url = new URL(target);
  if (url.origin !== target || (url.protocol !== 'https:' &&
      !(url.protocol === 'http:' && ['127.0.0.1','localhost'].includes(url.hostname)))) {
    throw Error('KKADDAK_API_ORIGIN은 HTTPS 출처 주소 또는 로컬 HTTP 주소로 설정해주세요.');
  }
  writeFileSync(path, JSON.stringify({apiOrigin: target}, null, 2) + '\n');
}
try {
  run(process.execPath, [join(cwd,'node_modules/electron-builder/cli.js'),'--win','--x64','--dir','--config','installer/builder.yml']);
  run(process.env.KKADDAK_MAKENSIS || 'makensis', ['setup.nsi'], __dirname);
} finally {
  if (target) writeFileSync(path, original);
}
