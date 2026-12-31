import { JOINS } from "@nostalgia/protocol/joins";
import { expect, it } from "vitest";
import { QUAKE3_PAGE } from "./quake3";

it("puts the page in the folder the site's links to Quake III Arena servers name", () => {
  expect(JOINS.quake3.page).toBe(`${QUAKE3_PAGE}/`);
});
