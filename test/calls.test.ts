import { afterEach, expect, it, vi } from "vitest";
import { post } from "../lib/calls";

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
const answers = (...list: (() => Promise<unknown>)[]) => { const f = vi.fn(() => list.shift()!()); vi.stubGlobal("fetch", f); vi.useFakeTimers(); return f; };
const drop = () => Promise.reject(new TypeError("Failed to fetch"));
const reply = (status: number, body: unknown) => () => Promise.resolve(new Response(JSON.stringify(body), { status }));

it("tries once more when the connection drops", async () => {
  const f = answers(drop, reply(200, { ok: 1 }));
  const r = post("/x", {});
  await vi.runAllTimersAsync();
  expect(await r).toEqual({ ok: 1 });
  expect(f).toHaveBeenCalledTimes(2);
});
it("says so after the second drop", async () => {
  const f = answers(drop, drop);
  const r = expect(post("/x", {})).rejects.toThrow("No connection");
  await vi.runAllTimersAsync();
  await r;
  expect(f).toHaveBeenCalledTimes(2);
});
it("does not repeat a call the server refused", async () => {
  const f = answers(reply(429, { error: "Too many" }));
  await expect(post("/x", {})).rejects.toThrow("Too many");
  expect(f).toHaveBeenCalledTimes(1);
});
