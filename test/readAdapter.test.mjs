// node --experimental-strip-types --test test/readAdapter.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import axios from "axios";
import { createReadAdapter } from "../src/lib/api/readAdapter.ts";

const event = "/events/429c0eb7-7e2a-4eaa-ac8e-b227607a95e5";
function setup() {
  const calls = [];
  const adapter = createReadAdapter((config) => new Promise((resolve, reject) => {
    calls.push({
      config,
      reject,
      finish: (id) => resolve({
        config, data: JSON.stringify({ id }), status: 200, statusText: "OK", headers: {},
      }),
    });
  }));
  return { calls, client: axios.create({ adapter }) };
}

test("a cancelled subscriber leaves the other GET running", async () => {
  const { calls, client } = setup();
  const controller = new AbortController();
  const first = client.get(event, { signal: controller.signal });
  const other = client.get(event);
  controller.abort();
  await assert.rejects(first, axios.isCancel);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].config.signal.aborted, false);
  calls[0].finish(1);
  assert.deepEqual((await other).data, { id: 1 });
  assert.deepEqual((await client.get(event)).data, { id: 1 });
  assert.equal(calls.length, 1);
});

test("last unsubscribe aborts the transport and a retry starts a new GET", async () => {
  const { calls, client } = setup();
  const controller = new AbortController();
  const first = client.get(event, { signal: controller.signal });
  controller.abort();
  await assert.rejects(first, axios.isCancel);
  assert.equal(calls[0].config.signal.aborted, true);
  const retry = client.get(event);
  assert.equal(calls.length, 2);
  calls[1].finish(2);
  assert.equal((await retry).data.id, 2);
});

test("GETs are isolated by session and filters, with no completed private cache", async () => {
  const { calls, client } = setup();
  const request = (token, skip) =>
    client.get(event, { headers: { Authorization: token }, params: { skip } });
  const reads = [request("one", 0), request("two", 0), request("one", 10), request("one", 0)];
  assert.equal(calls.length, 3);
  calls.forEach((call, i) => call.finish(i));
  assert.deepEqual((await Promise.all(reads)).map((res) => res.data.id), [0, 1, 2, 0]);
  const retry = request("one", 0);
  assert.equal(calls.length, 4);
  calls[3].finish(3);
  await retry;
});

test("a write invalidates cached pages and an older in-flight response cannot repopulate them", async () => {
  const { calls, client } = setup();
  const old = client.get(event);
  const catalog = client.get("/events/catalogs/units");
  calls[1].finish(1);
  await catalog;
  const write = client.patch(event, { title: "Updated" });
  calls[2].finish(2);
  await write;
  const next = client.get(event);
  const newCatalog = client.get("/events/catalogs/units");
  assert.equal(calls.length, 5);
  calls[3].finish(3);
  calls[4].finish(4);
  await Promise.all([next, newCatalog]);
  calls[0].finish(0);
  await old;
  assert.equal((await client.get(event)).data.id, 3);
});

test("rejected GETs never poison the next request", async () => {
  const { calls, client } = setup();
  const failure = client.get(event);
  calls[0].reject(new Error("offline"));
  await assert.rejects(failure, /offline/);
  const retry = client.get(event);
  assert.equal(calls.length, 2);
  calls[1].finish(2);
  await retry;
});
