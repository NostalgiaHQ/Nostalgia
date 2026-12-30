import { expect, it, vi } from "vitest";
import { checkServerPassword } from "./server-password";

const server = { host: "192.0.2.1", port: 27015 };
const says = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

it("asks the server's host, with the password in the body and no other host told", async () => {
  const post = vi.fn(async (_url: string, _init: RequestInit) => says({ ok: true }));
  expect(await checkServerPassword(server, 27023, "dust-friday", post)).toEqual({ ok: true });
  const [url, init] = post.mock.calls[0]!;
  expect(url).toBe("http://192.0.2.1:27023/servers/27015/nostalgia/join-password");
  expect(init).toMatchObject({ method: "POST", body: '{"password":"dust-friday"}', redirect: "error" });
});

it("looks for a server nobody lists on the usual port, then the game's own", async () => {
  const post = vi.fn(async (url: string) => (url.includes(":27023/") ? says({}, 404) : says({ ok: false })));
  expect(await checkServerPassword(server, "discover", "dust-friday", post)).toEqual({ ok: false });
  expect(post.mock.calls.map(([url]) => url)).toEqual([
    "http://192.0.2.1:27023/servers/27015/nostalgia/join-password",
    "http://192.0.2.1:27015/nostalgia/join-password",
  ]);
});

it("can't say for a host that doesn't answer or isn't Nostalgia Server", async () => {
  expect(await checkServerPassword(server, 27023, "x", () => Promise.reject(Error("refused")))).toBeNull();
  expect(await checkServerPassword(server, 27023, "x", async () => new Response("<html>"))).toBeNull();
});
