import { describe, expect, it } from "vitest";
import { markup } from "./html";

describe("markup", () => {
  it("escapes what a host could type, in text and in attributes", () => {
    const name = `"><img src=x onerror='alert(1)'>&`;
    expect(String(markup`<a title="${name}">${name}</a>`)).toBe(
      '<a title="&quot;&gt;&lt;img src=x onerror=&#39;alert(1)&#39;&gt;&amp;">' +
        "&quot;&gt;&lt;img src=x onerror=&#39;alert(1)&#39;&gt;&amp;</a>",
    );
  });

  it("keeps its own HTML, joins lists and leaves out nothing-values", () => {
    const items = ["<a>", "b"].map((text) => markup`<li>${text}</li>`);
    expect(String(markup`<ul>${items}${false}${null}${undefined}${0}</ul>`)).toBe(
      "<ul><li>&lt;a&gt;</li><li>b</li>0</ul>",
    );
  });

  it("doesn't take an object that only looks like its HTML", () => {
    const fake = JSON.parse('{"made":true}') as string;
    expect(String(markup`${[String(fake)]}`)).toBe("[object Object]");
  });
});
