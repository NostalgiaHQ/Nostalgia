import { describe, expect, it } from "vitest";
import { fixed } from "./build";
import { SNOW } from "./dayofdefeat";

const flake = "\tpParticle->m_bTouched = false;\n\tpParticle->m_flDieTime = 15.0f;\n";

describe("a fix to one of the SDK's files", () => {
  it("starts a snowflake's clock when it is made", () => {
    expect(fixed(flake, SNOW)).toBe(
      "\tpParticle->m_bTouched = false;\n\tpParticle->m_flOldTime = gEngfuncs.GetClientTime();\n\tpParticle->m_flDieTime = 15.0f;\n",
    );
  });

  it("is made once, however often the client is built", () => {
    expect(fixed(fixed(flake, SNOW), SNOW)).toBe(fixed(flake, SNOW));
  });

  it("stops the build when the file is no longer the one it was made for", () => {
    expect(() => fixed("nothing of the kind", SNOW)).toThrow("cl_dll/weather.cpp: what we fix is there 0 times");
    expect(() => fixed(flake + flake, SNOW)).toThrow("2 times");
  });
});
