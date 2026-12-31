import { expect, it } from "vitest";
import { forgetOpenArena, keepOpenArena, readOpenArena } from "./settings";

function memory() {
  const items = new Map<string, string>();
  const store = {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
  return { items, store };
}

it("each profile keeps its own settings and character, and plays under its own name", () => {
  const { items, store } = memory();
  const ace = readOpenArena(store, "ace", "Ace");
  expect(ace).toMatchObject({ name: "Ace", fieldOfView: 90 });
  keepOpenArena(store, "ace", { ...ace, fieldOfView: 110, character: "penguin" });
  expect(readOpenArena(store, "ace", "Ace the Second")).toMatchObject({
    name: "Ace the Second",
    fieldOfView: 110,
    character: "penguin",
  });
  expect(readOpenArena(store, "viper", "Viper").fieldOfView).toBe(90);
  forgetOpenArena(store, "ace");
  forgetOpenArena(store, "viper");
  expect(items.size).toBe(0);
});

it("a new profile's character comes by chance, once", () => {
  const { store } = memory();
  const first = readOpenArena(store, "ace", "Ace", () => 0).character;
  expect(readOpenArena(store, "viper", "Viper", () => 0.99).character).not.toBe(first);
  expect(readOpenArena(store, "ace", "Ace", () => 0.99).character).toBe(first);
});

it("gives a guest's name to one the game can't write", () => {
  expect(readOpenArena(null, "a", "Жук", () => 0).name).toBe(readOpenArena(null, "b", "", () => 0).name);
  expect(readOpenArena(null, "b", "", () => 0).name).not.toBe("");
});
