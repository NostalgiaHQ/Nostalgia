import { expect, it } from "vitest";
import { forgetQuake3, keepQuake3, readQuake3 } from "./settings";

function memory() {
  const items = new Map<string, string>();
  const store = {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
  return { items, store };
}

it("each profile keeps its own settings, and plays under its own name", () => {
  const { items, store } = memory();
  const ace = readQuake3(store, "ace", "Ace");
  expect(ace).toMatchObject({ name: "Ace", fieldOfView: 90 });
  keepQuake3(store, "ace", { ...ace, fieldOfView: 110 });
  expect(readQuake3(store, "ace", "Ace the Second")).toMatchObject({ name: "Ace the Second", fieldOfView: 110 });
  expect(readQuake3(store, "viper", "Viper").fieldOfView).toBe(90);
  forgetQuake3(store, "ace");
  expect(items.size).toBe(0);
});

it("writes the name as the game can, and gives a guest's to one it can't", () => {
  const { store } = memory();
  expect(readQuake3(store, "a", "Šarūnas; quit").name).toBe("Sarunas quit");
  expect(readQuake3(store, "a", "玩家", () => 0).name).toBe(readQuake3(null, "b", "", () => 0).name);
  expect(readQuake3(null, "b", "", () => 0).name).not.toBe("");
});
