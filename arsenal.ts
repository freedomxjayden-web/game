import { COMBAT_TUNING as C } from "./combat";
export const specs = C.royale.classes;
export type WeaponSpec = (typeof specs)[number];
export type WeaponId = WeaponSpec["id"];
export type WeaponSlot = WeaponSpec["slot"] | "melee";
export type WeaponState = { id: WeaponId; load: number; cd: number };
export type Loadout = {
  primary: WeaponState;
  sidearm: WeaponState;
  melee: "sword" | "fists";
};
export const list = (slot: WeaponSlot) => specs.filter((w) => w.slot === slot);
export const catalog = Object.fromEntries(
  specs.map((w) => [w.id, { ...C.gun, ...w }]),
) as Record<
  WeaponId,
  typeof C.gun & Pick<WeaponSpec, "name" | "slot" | "mode" | "id" | "color">
>;
export const legacy = { ...catalog.auto, ...C.gun };
export function fresh(id: WeaponId): WeaponState {
  return { id, load: catalog[id].magazine, cd: 0 };
}
export function kit(
  primary: WeaponId,
  side: WeaponId,
  melee: Loadout["melee"],
): Loadout {
  return { primary: fresh(primary), sidearm: fresh(side), melee };
}
export function restored(battle: boolean) {
  const prefix = battle ? "port" : "tide";
  const old = battle ? specs[Number(localStorage.portClass)]?.id : undefined;
  const primary =
    list("primary").find((w) => w.id === (localStorage[prefix + "Main"] || old))
      ?.id ?? "auto";
  const side =
    list("sidearm").find((w) => w.id === localStorage[prefix + "Side"])?.id ??
    "shade";
  return kit(
    primary,
    side,
    localStorage[prefix + "Close"] === "sword" ? "sword" : "fists",
  );
}
const silhouettes: Record<WeaponId, string> = {
  smg: "M8 22h22v-6h34v5h14v7H55v15H45V28H33l-4 12H20l4-12H8Z",
  auto: "M2 19h22l6-5h29v5h14v3h15v4H52l4 14h-9l-5-13H30l-5 12h-8l4-13H14L2 32Z",
  scatter: "M1 26l21-8h59v6H64v6H38v-5H26L4 37Z",
  falcon:
    "M1 20h20l7-5h7v-4H27V6h24v5h-8v4h16v4h30v4H44v9h-8v-9h-7l-4 12h-8l3-10-19 6Z",
  tide: "M1 16h18l7-5h34v6h18v4h10v5H57v15H34V26h-5l-4 13h-8l3-14H1Z",
  trident: "M3 14h30V9h16v5h24v5h15v5H51v12h-9v-9h-8l-4 12H19l1-12H3Z",
  shade: "M21 13h47v10H46l-8 18H24l6-18h-9Z",
  onyx: "M15 12h56v14H45l-5 16H21l6-19H15Z",
};
export function icon(id: WeaponId) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 90 48"><path fill="currentColor" stroke="none" d="' +
    silhouettes[id] +
    '"/></svg>'
  );
}
