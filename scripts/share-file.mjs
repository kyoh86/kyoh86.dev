import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { statSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { isShareFilename, shareID, shareLifetime } from '../src/lib/shared-files.js';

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

function listShares() {
  let token;
  do {
    const args = ['s3api', 'list-objects-v2', '--bucket', bucket, '--prefix', 'shares/',
      '--no-paginate', '--output', 'json'];
    if (token) args.push('--continuation-token', token);
    const page = JSON.parse(aws(args));
    for (const { Key, LastModified } of page.Contents ?? []) {
      const [, id, name, ...extra] = Key.split('/');
      if (extra.length || !shareID.test(id) || !isShareFilename(name)) continue;
      if (Date.parse(LastModified) + shareLifetime > Date.now()) console.log(shareURL(id, name));
    }
    token = page.NextContinuationToken;
    if (page.IsTruncated && !token) throw new Error('R2 did not return the next page token.');
  } while (token);
}

function deleteShare(input) {
  const url = new URL(input);
  const [, route, id, segment, ...extra] = url.pathname.replace(/\/$/, '').split('/');
  const name = decodeURIComponent(segment ?? '');
  if (url.origin !== origin || url.username || url.password || route !== 'share' ||
      extra.length || !shareID.test(id) || !isShareFilename(name)) {
    throw new Error('Specify one https://kyoh86.dev/share/ download URL.');
  }
  aws(['s3api', 'delete-object', '--bucket', bucket, '--key', `shares/${id}/${name}`]);
}

const args = process.argv.slice(2);
try {
  if (args[0] === '--list' && args.length === 1) {
    listShares();
  } else if (args[0] === '--delete' && args.length === 2) {
    deleteShare(args[1]);
  } else if (args[0] === '--' && args.length === 2) {
    upload(args[1]);
  } else if (args.length === 1 && !['--delete', '--'].includes(args[0])) {
    upload(args[0]);
  } else {
    throw new Error('Usage: npm run share -- <file> | npm run share:list | npm run share:delete -- <URL>');
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
