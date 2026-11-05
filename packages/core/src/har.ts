import type { NetworkEntry } from "./protocol";

/** Minimal-but-valid HAR 1.2 built from captured network entries. */
export function buildHar(entries: NetworkEntry[], pages: { url: string; title: string }[] = [], creator = "PandaForge") {
  const toHeaders = (h?: Record<string, string>) =>
    Object.entries(h ?? {}).map(([name, value]) => ({ name, value: String(value) }));
  const queryString = (url: string) => {
    try {
      return [...new URL(url).searchParams.entries()].map(([name, value]) => ({ name, value }));
    } catch {
      return [];
    }
  };
  const started = entries.length ? Math.min(...entries.map((e) => e.ts)) : Date.now();
  return {
    log: {
      version: "1.2",
      creator: { name: creator, version: "0.1.0" },
      pages: pages.map((p, i) => ({
        startedDateTime: new Date(started).toISOString(),
        id: `page_${i + 1}`,
        title: p.title || p.url,
        pageTimings: {},
      })),
      entries: entries.map((e) => {
        const time = Math.max(0, e.durationMs ?? 0);
        return {
          pageref: pages.length ? "page_1" : undefined,
          startedDateTime: new Date(e.ts).toISOString(),
          time,
          request: {
            method: e.method,
            url: e.url,
            httpVersion: "HTTP/1.1",
            headers: toHeaders(e.requestHeaders),
            queryString: queryString(e.url),
            cookies: [],
            headersSize: -1,
            bodySize: e.requestBody ? e.requestBody.length : 0,
            ...(e.requestBody
              ? { postData: { mimeType: e.requestHeaders?.["content-type"] ?? "application/octet-stream", text: e.requestBody } }
              : {}),
          },
          response: {
            status: e.status ?? 0,
            statusText: e.statusText ?? (e.failed ? `FAILED: ${e.failed}` : ""),
            httpVersion: "HTTP/1.1",
            headers: toHeaders(e.responseHeaders),
            cookies: [],
            content: { size: e.encodedDataLength ?? -1, mimeType: e.mimeType ?? "" },
            redirectURL: e.responseHeaders?.location ?? "",
            headersSize: -1,
            bodySize: e.encodedDataLength ?? -1,
          },
          cache: {},
          timings: { send: 0, wait: time, receive: 0 },
          _resourceType: e.type,
          _source: e.source,
        };
      }),
    },
  };
}
