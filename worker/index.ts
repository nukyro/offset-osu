import { respond } from '../lib/api';

interface Bindings {
  DB: D1Database;
  ASSETS: Fetcher;
}

export default {
  async fetch(request: Request, env: Bindings) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/data') return env.ASSETS.fetch(request);
    if (request.method !== 'GET') {
      return new Response(null, { status: 405, headers: { Allow: 'GET' } });
    }
    return respond(request, env.DB);
  },
} satisfies ExportedHandler<Bindings>;
