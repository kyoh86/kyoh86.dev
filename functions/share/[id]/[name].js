const lifetime = 7 * 24 * 60 * 60 * 1000;
const shareID = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/;

// Ignore unsupported range units and multi-range requests. Browsers resume
// downloads with a single byte range.
function byteRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(header);
  if (!match || (!match[1] && !match[2])) return undefined;

  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  return start <= end ? { offset: start, length: end - start + 1 } : null;
}

export async function onRequest({ request, params, env }) {
  const headers = new Headers({
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex, nofollow',
  });
  const empty = (status) => new Response(null, { status, headers });
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    headers.set('Allow', 'GET, HEAD');
    return empty(405);
  }
  if (!shareID.test(params.id) || !env.SHARED_FILES) return empty(404);

  // Decode the original URL segment exactly once, including literal percent signs.
  const segment = new URL(request.url).pathname.replace(/\/$/, '').split('/').pop();
  let name;
  try {
    name = decodeURIComponent(segment);
  } catch {
    return empty(404);
  }
  if (!name || /[/\\\x00-\x1f\x7f]/.test(name)) return empty(404);

  const key = `shares/${params.id}/${name}`;
  const file = await env.SHARED_FILES.head(key);
  if (!file || Date.now() >= file.uploaded.getTime() + lifetime) return empty(404);

  const modified = file.uploaded.toUTCString();
  headers.set('ETag', file.httpEtag);
  headers.set('Last-Modified', modified);
  headers.set('Accept-Ranges', 'bytes');
  const ifRange = request.headers.get('If-Range');
  let range;
  if (request.method === 'GET' && (!ifRange || ifRange === file.httpEtag || ifRange === modified)) {
    range = byteRange(request.headers.get('Range'), file.size);
    if (range === null) {
      headers.set('Content-Range', `bytes */${file.size}`);
      return empty(416);
    }
  }

  let body = null;
  if (request.method === 'GET') {
    const object = await env.SHARED_FILES.get(key, { range, onlyIf: { etagMatches: file.etag } });
    if (!object) return empty(404);
    if (!object.body) return empty(412);
    body = object.body;
  }
  const encodedName = encodeURIComponent(name).replace(/['()*]/g, c => '%' + c.charCodeAt(0).toString(16));
  headers.set('Content-Disposition', `attachment; filename*=UTF-8''${encodedName}`);
  headers.set('Content-Type', 'application/octet-stream');
  headers.set('Content-Length', String(range?.length ?? file.size));
  if (range) {
    headers.set('Content-Range', `bytes ${range.offset}-${range.offset + range.length - 1}/${file.size}`);
  }
  return new Response(body, { status: range ? 206 : 200, headers });
}
