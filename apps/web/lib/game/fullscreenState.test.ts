import { describe, expect, it } from "vitest";
import { fullscreenShortcutLabel, isFullscreenShortcut } from "./fullscreenState";

const keys = { code: "Enter", altKey: true, ctrlKey: false, metaKey: false, shiftKey: false };

describe("full screen", () => {
  it("toggles on Alt+Enter alone, from either Enter key", () => {
    expect(isFullscreenShortcut(keys)).toBe(true);
    expect(isFullscreenShortcut({ ...keys, code: "NumpadEnter" })).toBe(true);
    // Plain Enter sends chat; other modifiers belong to the browser or the system.
    expect(isFullscreenShortcut({ ...keys, altKey: false })).toBe(false);
    expect(isFullscreenShortcut({ ...keys, ctrlKey: true })).toBe(false);
    expect(isFullscreenShortcut({ ...keys, metaKey: true })).toBe(false);
    expect(isFullscreenShortcut({ ...keys, shiftKey: true })).toBe(false);
    expect(isFullscreenShortcut({ ...keys, code: "KeyF" })).toBe(false);
  });

  it("names the shortcut as the keyboard labels it", () => {
    expect(fullscreenShortcutLabel(false)).toBe("Alt+Enter");
    expect(fullscreenShortcutLabel(true)).toBe("⌥ Return");
  });
});
