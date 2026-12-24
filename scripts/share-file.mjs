import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { statSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { isShareFilename } from '../src/lib/shared-files.js';

const bucket = 'kyoh86-dev-share';
const origin = 'https://kyoh86.dev';

function aws(args, stdout = 'pipe') {
  const result = spawnSync('aws', [
    '--profile', 'kyoh86-share', '--region', 'auto', '--no-cli-pager',
    '--endpoint-url', 'https://fbff3f4fa4a0f753951252c4f2178bf6.r2.cloudflarestorage.com',
    ...args,
  ], {
    stdio: ['inherit', stdout, 'inherit'],
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
    env: { ...process.env, AWS_REQUEST_CHECKSUM_CALCULATION: 'when_required' },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
  return result.stdout;
}

function shareURL(id, name) {
  return `${origin}/share/${id}/${encodeURIComponent(name).replaceAll("'", '%27')}`;
}

function upload(path) {
  const file = resolve(path);
  const name = basename(file);
  if (!statSync(file, { throwIfNoEntry: false })?.isFile() || !isShareFilename(name)) {
    throw new Error('Specify a regular file with a download-safe filename.');
  }
  const id = randomUUID();
  aws(['s3', 'cp', file, `s3://${bucket}/shares/${id}/${name}`], 2);
  console.log(shareURL(id, name));
}

const args = process.argv.slice(2);
try {
  if (args[0] === '--' && args.length === 2) {
    upload(args[1]);
  } else if (args.length === 1 && args[0] !== '--') {
    upload(args[0]);
  } else {
    throw new Error('Usage: npm run share -- <file>');
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
