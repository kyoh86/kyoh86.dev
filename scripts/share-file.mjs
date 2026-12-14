import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { basename, resolve } from 'node:path';

if (process.argv.length !== 3) {
  console.error('Usage: npm run share -- <file>');
  process.exit(1);
}
const file = resolve(process.argv[2]);
const name = basename(file);
if (!statSync(file, { throwIfNoEntry: false })?.isFile() || /[\\\x00-\x1f\x7f]/.test(name)) {
  console.error('Specify a regular file with a download-safe filename.');
  process.exit(1);
}

const id = randomUUID();
const upload = spawnSync('aws', [
  '--profile', 'kyoh86-share', '--region', 'auto',
  '--endpoint-url', 'https://fbff3f4fa4a0f753951252c4f2178bf6.r2.cloudflarestorage.com',
  's3', 'cp', file, `s3://kyoh86-dev-share/shares/${id}/${name}`,
], {
  stdio: ['inherit', 2, 'inherit'],
  env: { ...process.env, AWS_REQUEST_CHECKSUM_CALCULATION: 'when_required' },
});
if (upload.error) console.error(upload.error.message);
if (upload.status !== 0) process.exit(upload.status ?? 1);
console.log(`https://kyoh86.dev/share/${id}/${encodeURIComponent(name)}`);
