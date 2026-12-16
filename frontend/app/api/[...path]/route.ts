type RouteContext = {
  params: Promise<{ path: string[] }>;
};

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function proxy(request: Request, context: RouteContext): Promise<Response> {
  const { path } = await context.params;
  const incomingUrl = new URL(request.url);
  const backendOrigin = process.env.SMARTSIFT_BACKEND_ORIGIN ?? "http://127.0.0.1:8000";
  const destination = new URL(`/${path.map(encodeURIComponent).join("/")}`, backendOrigin);
  destination.search = incomingUrl.search;

  const headers = new Headers(request.headers);
  for (const name of [
    "connection",
    "content-length",
    "cookie",
    "host",
    "keep-alive",
    "proxy-authenticate",
    "proxy-authorization",
    "te",
    "trailer",
    "transfer-encoding",
    "upgrade",
  ]) {
    headers.delete(name);
  }

  const apiToken = process.env.SMARTSIFT_API_TOKEN?.trim();
  if (apiToken) headers.set("authorization", `Bearer ${apiToken}`);

  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  const upstream = await fetch(destination, {
    method: request.method,
    headers,
    body: hasBody ? await request.arrayBuffer() : undefined,
    cache: "no-store",
    redirect: "manual",
    signal: request.signal,
  });

  const responseHeaders = new Headers(upstream.headers);
  for (const name of ["connection", "content-encoding", "content-length", "keep-alive", "transfer-encoding", "upgrade"]) {
    responseHeaders.delete(name);
  }

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}

export const GET = proxy;
export const POST = proxy;
export const DELETE = proxy;
