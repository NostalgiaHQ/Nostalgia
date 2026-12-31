import { expect, it } from "vitest";
import { forgetEt, keepEt, readEt } from "./settings";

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
  const ace = readEt(store, "ace", "Ace");
  expect(ace).toMatchObject({ name: "Ace", fieldOfView: 90 });
  keepEt(store, "ace", { ...ace, fieldOfView: 110 });
  expect(readEt(store, "ace", "Ace the Second")).toMatchObject({ name: "Ace the Second", fieldOfView: 110 });
  expect(readEt(store, "viper", "Viper").fieldOfView).toBe(90);
  forgetEt(store, "ace");
  expect(items.size).toBe(0);
});

it("writes the name as the game can, and gives a guest's to one it can't", () => {
  const { store } = memory();
  expect(readEt(store, "a", "Šarūnas; quit").name).toBe("Sarunas quit");
  expect(readEt(store, "a", "Жук", () => 0).name).toBe(readEt(null, "b", "", () => 0).name);
  expect(readEt(null, "b", "", () => 0).name).not.toBe("");
});
