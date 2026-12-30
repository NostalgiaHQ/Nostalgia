import { describe, expect, it, vi } from "vitest";
import { askHost, askPage, isSayable, passwordDoor } from "./serverPassword";
import { memoryStorage } from "./setup/profileBook";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe("a server's password in this tab", () => {
  const ask = async () => "right" as const;

  it("is kept for that server until it's forgotten", () => {
    const storage = memoryStorage();
    const door = passwordDoor({ storage, server: "192.0.2.1:27015", ask });
    expect(door.kept()).toBeUndefined();
    door.keep("dust-friday");
    // Another page of the same tab.
    expect(passwordDoor({ storage, server: "192.0.2.1:27015", ask }).kept()).toBe("dust-friday");
    expect(passwordDoor({ storage, server: "192.0.2.1:27016", ask }).kept()).toBeUndefined();
    door.forget();
    expect(door.kept()).toBeUndefined();
    expect(passwordDoor({ storage, server: "192.0.2.1:27015", ask }).kept()).toBeUndefined();
  });

  it("lasts as long as the page where the browser keeps nothing", () => {
    const refuse = () => {
      throw Error("SecurityError");
    };
    for (const storage of [null, { getItem: refuse, setItem: refuse, removeItem: refuse }]) {
      const door = passwordDoor({ storage, server: "a", ask });
      door.keep("dust-friday");
      expect(door.kept()).toBe("dust-friday");
      door.forget();
      expect(door.kept()).toBeUndefined();
    }
  });
});

describe("asking whether a password is right", () => {
  it("asks the host over the direct connection", async () => {
    const get = vi.fn(async () => json({ ok: true }));
    expect(await askHost(get, "https://192.0.2.1:27023/servers/27015/")("a&b#c")).toBe("right");
    expect(get).toHaveBeenCalledWith("https://192.0.2.1:27023/servers/27015/join-password?try=a%26b%23c");
  });

  it("keeps it out of the address where the page is the host's own", async () => {
    const send = vi.fn(async (_url: string, _init: RequestInit) => json({ ok: false }));
    expect(await askPage(send)("dust-friday")).toBe("wrong");
    const [url, init] = send.mock.calls[0]!;
    expect(url).toBe("join-password");
    expect(init).toMatchObject({ method: "POST", body: '{"password":"dust-friday"}' });
  });

  it("tells a server that can't say from one that didn't answer", async () => {
    const answer = (response: Response | Error) =>
      askPage(async () => {
        if (response instanceof Error) throw response;
        return response;
      })("dust-friday");
    expect(await answer(json({ ok: false, wait: true }))).toBe("wait");
    expect(await answer(json({}, 404))).toBe("unknown");
    expect(await answer(new Response("<html>"))).toBe("unknown");
    expect(await answer(json({}, 503))).toBe("silent");
    expect(await answer(Error("Failed to fetch"))).toBe("silent");
  });
});

it("takes only passwords the game's console can hold", () => {
  for (const good of ["dust-friday", "Žalgiris16", "x".repeat(64)]) expect(isSayable(good)).toBe(true);
  for (const bad of ["", "two words", 'a"b', "a;b", "a\\b", "a%b", "$a", "a\nb", "x".repeat(65)])
    expect(isSayable(bad)).toBe(false);
});
