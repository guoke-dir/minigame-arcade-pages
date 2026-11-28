export const BIOMES = Object.freeze({
  ashfield: Object.freeze({
    id: "ashfield",
    label: "灰烬原",
    tint: "rgba(67, 57, 50, .34)",
    glow: "#c9774e",
    resourceBias: "bolt",
  }),
  glassmarsh: Object.freeze({
    id: "glassmarsh",
    label: "玻璃泽",
    tint: "rgba(72, 121, 111, .3)",
    glow: "#8ed4c1",
    resourceBias: "fiber",
  }),
  saltrift: Object.freeze({
    id: "saltrift",
    label: "盐裂谷",
    tint: "rgba(224, 207, 159, .3)",
    glow: "#e5cf9e",
    resourceBias: "cell",
  }),
});

export const BIOME_ORDER = Object.freeze(["ashfield", "glassmarsh", "saltrift"]);

export const WEATHERS = Object.freeze({
  clear: Object.freeze({ id: "clear", label: "静风", min: 18, max: 28 }),
  ashfall: Object.freeze({ id: "ashfall", label: "灰烬雨", min: 18, max: 24 }),
  static: Object.freeze({ id: "static", label: "磁暴", min: 14, max: 20 }),
  glassstorm: Object.freeze({ id: "glassstorm", label: "碎晶风", min: 15, max: 22 }),
});

export const WEATHER_ORDER = Object.freeze(["ashfall", "static", "glassstorm"]);

export const WORLD_EVENTS = Object.freeze({
  supply_drop: Object.freeze({ id: "supply_drop", icon: "storage" }),
  rich_vein: Object.freeze({ id: "rich_vein", icon: "bolt" }),
  survey_flare: Object.freeze({ id: "survey_flare", icon: "probe" }),
  repair_swarm: Object.freeze({ id: "repair_swarm", icon: "repair" }),
  storm_shift: Object.freeze({ id: "storm_shift", icon: "static" }),
  migration: Object.freeze({ id: "migration", icon: "swarm" }),
});

export const WORLD_EVENT_ORDER = Object.freeze([
  "supply_drop",
  "rich_vein",
  "survey_flare",
  "repair_swarm",
  "storm_shift",
  "migration",
]);

export const LANDMARKS = Object.freeze({
  relay: Object.freeze({ id: "relay", icon: "probe" }),
  cistern: Object.freeze({ id: "cistern", icon: "fiber" }),
  vault: Object.freeze({ id: "vault", icon: "bolt" }),
});

export const CONTRACTS = Object.freeze({
  harvest: Object.freeze({
    id: "harvest",
    label: "采集契约",
    icon: "ant",
    metric: "deliveries",
    goal: 18,
    reward: 2,
  }),
  defense: Object.freeze({
    id: "defense",
    label: "防御契约",
    icon: "sentry",
    metric: "kills",
    goal: 12,
    reward: 2,
  }),
  engineering: Object.freeze({
    id: "engineering",
    label: "工程契约",
    icon: "workshop",
    metric: "structuresBuilt",
    goal: 6,
    reward: 2,
  }),
});

export const CONTRACT_ORDER = Object.freeze(["harvest", "defense", "engineering"]);

export const UNLOCKS = Object.freeze([
  Object.freeze({ id: "scout", icon: "probe", threshold: 2 }),
  Object.freeze({ id: "engineer", icon: "workshop", threshold: 4 }),
  Object.freeze({ id: "warden", icon: "core", threshold: 7 }),
]);
