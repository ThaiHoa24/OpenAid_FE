import axios, { CanceledError, type AxiosAdapter, type AxiosResponse } from "axios";

// Each subscriber can cancel independently. Strict Mode re-subscribes in the
// same turn, so wait a microtask before aborting a request with no subscribers.
export interface PendingRead<T> {
  controller: AbortController;
  promise: Promise<T>;
  subscribers: number;
}

export function shareRead<T>(
  requests: Map<string, PendingRead<T>>,
  key: string,
  signal: AbortSignal | undefined,
  fetchData: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  if (signal?.aborted) return Promise.reject(new CanceledError());

  let request = requests.get(key);
  if (!request) {
    const controller = new AbortController();
    const entry = {
      controller,
      subscribers: 0,
      promise: fetchData(controller.signal).finally(() => {
        if (requests.get(key) === entry) requests.delete(key);
      }),
    };
    requests.set(key, entry);
    request = entry;
  }

  const shared = request;
  shared.subscribers += 1;
  return new Promise<T>((resolve, reject) => {
    function unsubscribe() {
      signal?.removeEventListener("abort", cancel);
      shared.subscribers -= 1;
    }
    function cancel() {
      unsubscribe();
      reject(new CanceledError());
      queueMicrotask(() => {
        if (shared.subscribers === 0 && requests.get(key) === shared) {
          requests.delete(key);
          shared.controller.abort();
        }
      });
    }
    signal?.addEventListener("abort", cancel, { once: true });
    shared.promise.then(
      (data) => {
        if (signal?.aborted) return;
        unsubscribe();
        resolve(data);
      },
      (error: unknown) => {
        if (signal?.aborted) return;
        unsubscribe();
        reject(error);
      },
    );
  });
}

// Only anonymous public reads may survive completion. Never cache tracking,
// authenticated, or operational responses. The in-memory cache belongs to one tab.
function publicLifetime(path: string) {
  if (/^\/events\/catalogs\/(item-types|units|areas)$/.test(path)) return 60_000;
  if (path === "/events/discovery") return 15_000;
  if (/^\/events\/[\da-f-]{36}$/i.test(path)) return 10_000;
  return 0;
}

export function createReadAdapter(send: AxiosAdapter): AxiosAdapter {
  const pending = new Map<string, PendingRead<AxiosResponse>>();
  const cache = new Map<string, { response: AxiosResponse; until: number }>();

  return async (config) => {
    if (config.method !== "get") {
      const response = await send(config);
      // A read started before a successful write cannot serve a subsequent refresh.
      if (config.method !== "head" && config.method !== "options") {
        pending.clear();
        cache.clear();
      }
      return response;
    }

    if (config.cancelToken || config.data != null || config.onDownloadProgress ||
        (config.responseType && config.responseType !== "json") ||
        (config.signal && !(config.signal instanceof AbortSignal))) {
      return send(config);
    }

    const key = JSON.stringify([axios.getUri(config), config.headers.toJSON(), config.timeout,
      config.responseType, config.withCredentials]);
    const ttl = config.headers.get("Authorization") || config.withCredentials
      ? 0 : publicLifetime(config.url ?? "");
    const cached = cache.get(key);
    if (cached && cached.until > Date.now()) return { ...cached.response, config };
    if (cached) cache.delete(key);

    const response = await shareRead(pending, key, config.signal, async (signal) => {
      const result = await send({ ...config, signal });
      if (ttl && result.status === 200 && pending.get(key)?.controller.signal === signal) {
        if (cache.size >= 32) cache.delete(cache.keys().next().value!);
        cache.set(key, { response: result, until: Date.now() + ttl });
      }
      return result;
    });
    // Axios transforms the response body in place for each caller.
    return { ...response, config };
  };
}
