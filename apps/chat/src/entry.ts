import worker, { MyDurableObject } from './index';

export { MyDurableObject };

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const token = url.searchParams.get('access_token');

    if (!token) return worker.fetch(request, env, ctx);

    url.searchParams.delete('access_token');
    const headers = new Headers(request.headers);
    headers.set('Authorization', `Bearer ${token}`);
    const forwarded = new Request(url.toString(), {
      method: request.method,
      headers,
      body: request.method === 'GET' || request.method === 'HEAD' ? undefined : request.body,
      redirect: request.redirect,
    });
    return worker.fetch(forwarded, env, ctx);
  },
} satisfies ExportedHandler<Env>;
