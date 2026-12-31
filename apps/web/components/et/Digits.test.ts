import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Digits } from "./Digits";

const parts = (of: string | number) => {
  const [read = "", shown = ""] = renderToStaticMarkup(createElement(Digits, { of })).split(
    '<span aria-hidden="true">',
  );
  return { read: read.replace(/<[^>]*>/g, ""), shown, places: shown.match(/<span class[^>]*>/g)?.length ?? 0 };
};

describe("a number that changes", () => {
  it("is read out whole, and shown with a place for each digit alone", () => {
    const clock = parts("21:43");
    expect(clock.read).toBe("21:43");
    expect(clock.shown.replace(/<[^>]*>/g, "")).toBe("21:43");
    expect(clock.places).toBe(4);
  });

  it("may be a number, or have a word after it", () => {
    expect(parts(0)).toMatchObject({ read: "0", places: 1 });
    expect(parts("12 s")).toMatchObject({ read: "12 s", places: 2 });
  });
});
