export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname === '/robots.txt') {
      return new Response('User-agent: *\nDisallow: /\n', {
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Robots-Tag': 'noindex, nofollow' }
      });
    }
    const asset = await env.ASSETS.fetch(request);
    const headers = new Headers(asset.headers);
    headers.set('X-Robots-Tag', 'noindex, nofollow');
    return new Response(asset.body, { status: asset.status, statusText: asset.statusText, headers });
  }
};
