import {
  CHARACTER_EVENTS,
  CHARACTERS,
  DEFAULT_SEED,
  EVENTS,
  NODES,
  OFFER_PLAN,
  ROUTES,
  SAVE_VERSION,
  SLICE_DAYS,
  START,
  STATIONS,
  TEAM_TYPES,
  routeBuildSpec,
} from "./data.js";

const ROUTE_IDS = Object.keys(ROUTES);
const STATION_IDS = Object.keys(STATIONS);
const TEAM_STATUSES = new Set(["waiting", "traveling", "arrived", "failed", "cancelled"]);
const ROUTE_MARKS = { 1: "①", 2: "②", 3: "③", 4: "④", 5: "⑤" };

function clone(value) {
  return structuredClone(value);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function hashSeed(seed) {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function makeRng(seed) {
  let state = hashSeed(seed);
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(items, seed) {
  const result = [...items];
  const rng = makeRng(seed);
  for (let index = result.length - 1; index > 0; index -= 1) {
    const target = Math.floor(rng() * (index + 1));
    [result[index], result[target]] = [result[target], result[index]];
  }
  return result;
}

function createOffers(day, seed) {
  const plan = OFFER_PLAN[day] || [];
  return shuffle(plan, `${seed}:offers:${day}`).map((offer) => ({
    ...offer,
    status: "open",
  }));
}

function initialRoute(id) {
  const route = ROUTES[id];
  return {
    status: "unbuilt",
    method: null,
    remaining: 0,
    foodPerTeam: route.foodPerTeam,
    riskLevel: route.riskLevel,
    blockedDays: 0,
    lastEvent: null,
    builtDay: null,
  };
}

function initialStation(id) {
  return {
    status: "locked",
    remaining: 0,
    builtDay: null,
  };
}

export function createGame(seed = DEFAULT_SEED) {
  return {
    version: SAVE_VERSION,
    seed,
    day: 1,
    ended: false,
    money: START.money,
    food: START.food,
    reputation: START.reputation,
    characterId: "builder",
    characterLocked: false,
    characterEvents: {},
    buildUsed: false,
    repairUsed: false,
    routes: Object.fromEntries(ROUTE_IDS.map((id) => [id, initialRoute(id)])),
    stations: Object.fromEntries(STATION_IDS.map((id) => [id, initialStation(id)])),
    offers: [],
    teams: [],
    decisions: [],
    lastReport: null,
  };
}

export function reservedFood(state) {
  return state.teams
    .filter((team) => team.status === "traveling")
    .reduce((total, team) => total + (team.reservedFood || 0), 0);
}

export function availableFood(state) {
  return Math.max(0, state.food - reservedFood(state));
}

export function foodPlan(state) {
  const reserved = reservedFood(state);
  const available = availableFood(state);
  const waiting = state.teams.filter((team) => team.status === "waiting");
  const waitingNeed = waiting.reduce(
    (total, team) => total + travelEstimate(state, team).food,
    0,
  );
  return {
    stock: state.food,
    reserved,
    available,
    waitingCount: waiting.length,
    waitingNeed,
    shortfall: Math.max(0, waitingNeed - available),
  };
}

export function findPath(state, from, to) {
  if (from === to) return [];
  const adjacency = new Map();
  for (const route of Object.values(ROUTES)) {
    if (state.routes[route.id].status !== "built") continue;
    if (!adjacency.has(route.from)) adjacency.set(route.from, []);
    if (!adjacency.has(route.to)) adjacency.set(route.to, []);
    adjacency.get(route.from).push({ node: route.to, routeId: route.id });
    adjacency.get(route.to).push({ node: route.from, routeId: route.id });
  }

  const queue = [{ node: from, path: [] }];
  const seen = new Set([from]);
  while (queue.length) {
    const current = queue.shift();
    for (const edge of adjacency.get(current.node) || []) {
      if (seen.has(edge.node)) continue;
      const path = [...current.path, edge.routeId];
      if (edge.node === to) return path;
      seen.add(edge.node);
      queue.push({ node: edge.node, path });
    }
  }
  return null;
}

export function pathForDestination(state, destination) {
  return findPath(state, "gate", destination);
}

export function isReachable(state, destination) {
  return pathForDestination(state, destination) !== null;
}

export function routeTravelDays(state, route, teamType) {
  let days = route.travelDays;
  if (!route.station) return days;
  const station = state.stations[route.station];
  if (station.status !== "built") return days + 1;
  if (teamType === "courier" && !STATIONS[route.station].facilities.stable) days += 1;
  if (teamType === "refugee" && !STATIONS[route.station].facilities.hearth) days += 1;
  return days;
}

export function travelEstimate(state, team) {
  const path = team.path || pathForDestination(state, team.destination) || [];
  const days = path.reduce(
    (total, routeId) => total + routeTravelDays(state, ROUTES[routeId], team.type),
    0,
  );
  const baseFood = path.reduce(
    (total, routeId) => total + state.routes[routeId].foodPerTeam,
    0,
  );
  const food = Math.max(1, baseFood - (team.foodDiscount || 0));
  return { days, food };
}

function routeSlotCost(routeId, teamType) {
  if (routeId === "r2" && teamType === "refugee") return 2;
  if (routeId === "r5" && teamType === "merchant") return 2;
  return 1;
}

function stationBlocked(state, routeId) {
  const route = ROUTES[routeId];
  if (!route.station) return false;
  const station = state.stations[route.station];
  return station.status === "built" && !STATIONS[route.station].facilities.granary;
}

export function canBuildRoute(state, routeId) {
  if (state.ended) return { ok: false, reason: "本局已经结束。" };
  if (state.buildUsed) {
    return { ok: false, reason: "今日工程已排满，先结束当日再安排下一项。" };
  }
  const route = ROUTES[routeId];
  if (!route) return { ok: false, reason: "没有这段驿道。" };
  if (state.routes[routeId].status !== "unbuilt") {
    return { ok: false, reason: "这段路已经修过或正在施工。" };
  }
  const fromConnected = isReachable(state, route.from);
  const toConnected = isReachable(state, route.to);
  if (!fromConnected && !toConnected) {
    return { ok: false, reason: "两端都还没有从山门驿连通。" };
  }
  return { ok: true };
}

export function canBuildStation(state, stationId) {
  if (state.ended) return { ok: false, reason: "本局已经结束。" };
  if (state.buildUsed) return { ok: false, reason: "今天已经安排了一项工程。" };
  const station = STATIONS[stationId];
  if (!station) return { ok: false, reason: "没有这座驿站。" };
  const route = ROUTES[station.routeId];
  if (state.routes[route.id].status !== "built") {
    return { ok: false, reason: `先修通${route.name}。` };
  }
  if (state.stations[stationId].status !== "available") {
    return { ok: false, reason: "这座驿站已经建好或正在施工。" };
  }
  return { ok: true };
}

export function canAfford(state, cost) {
  return (
    state.money >= (cost.money || 0) &&
    availableFood(state) >= (cost.food || 0)
  );
}

export function activeCharacter(state) {
  return CHARACTERS[state.characterId] || null;
}

export function effectiveBuildCost(state, cost) {
  const character = activeCharacter(state);
  if (character?.effect.type !== "buildMoney") return { ...cost };
  return {
    ...cost,
    money: Math.max(0, Math.round(cost.money * (1 - character.effect.value))),
  };
}

export function offerReward(state, baseReward) {
  const character = activeCharacter(state);
  if (character?.effect.type !== "reward") return baseReward;
  return Math.round(baseReward * (1 + character.effect.value));
}

export function offerFoodDiscount(state) {
  const character = activeCharacter(state);
  return character?.effect.type === "food" ? character.effect.value : 0;
}

export function characterEventOnDuty(state) {
  if (state.ended) return null;
  return (
    Object.values(CHARACTER_EVENTS).find(
      (event) =>
        event.characterId === state.characterId && event.day === state.day,
    ) || null
  );
}

export function activeCharacterEvent(state) {
  const event = characterEventOnDuty(state);
  if (!event || state.characterEvents?.[event.id]) return null;
  return event;
}

function spend(state, cost) {
  state.money -= cost.money || 0;
  state.food -= cost.food || 0;
}

function recordDecision(state, text) {
  state.decisions.push({ day: state.day, text });
}

function buildRoute(state, routeId, method) {
  const check = canBuildRoute(state, routeId);
  if (!check.ok) return { state, ok: false, message: check.reason };
  const route = ROUTES[routeId];
  const spec = routeBuildSpec(route, method);
  const cost = effectiveBuildCost(state, spec);
  if (!canAfford(state, cost)) {
    return { state, ok: false, message: "路费或可用粮草不足。" };
  }
  const next = clone(state);
  spend(next, cost);
  next.buildUsed = true;
  next.characterLocked = true;
  next.routes[routeId] = {
    ...next.routes[routeId],
    status: "building",
    method,
    remaining: spec.days,
    foodPerTeam: spec.foodPerTeam,
    riskLevel: spec.riskLevel,
  };
  recordDecision(next, `${spec.label}${route.name}（${ROUTE_MARKS[route.order]}）`);
  next.lastReport = null;
  return {
    state: next,
    ok: true,
    message: `${route.name}已开工：扣 ${cost.money} 路费、${cost.food} 粮，${spec.days} 日后通行。`,
  };
}

function buildStation(state, stationId) {
  const check = canBuildStation(state, stationId);
  if (!check.ok) return { state, ok: false, message: check.reason };
  const station = STATIONS[stationId];
  const cost = effectiveBuildCost(state, station.cost);
  if (!canAfford(state, cost)) {
    return { state, ok: false, message: "路费或可用粮草不足。" };
  }
  const next = clone(state);
  spend(next, cost);
  next.buildUsed = true;
  next.characterLocked = true;
  next.stations[stationId].status = "building";
  next.stations[stationId].remaining = station.buildDays;
  recordDecision(next, `建${station.name}`);
  next.lastReport = null;
  return {
    state: next,
    ok: true,
    message: `${station.name}开工：${station.buildDays} 日后启用。`,
  };
}

function acceptTeam(state, offerId) {
  const index = state.offers.findIndex((offer) => offer.id === offerId && offer.status === "open");
  if (index < 0) return { state, ok: false, message: "这条委托已经不在今日晨报里。" };
  const offer = state.offers[index];
  const path = pathForDestination(state, offer.destination);
  if (!path) {
    return { state, ok: false, message: "目的地还没有从山门驿连通。" };
  }
  if (offer.type === "merchant" && offer.destination === "snow") {
    return { state, ok: false, message: "商队不愿走雪岭。" };
  }
  if (offer.type === "courier" && path.includes("r2")) {
    return { state, ok: false, message: "信使拒绝先走黑水沼泽。" };
  }
  if (offer.type === "refugee" && offer.destination === "snow") {
    return { state, ok: false, message: "逃难者不去雪岭。" };
  }

  const next = clone(state);
  const nextOffer = next.offers[index];
  nextOffer.status = "accepted";
  next.characterLocked = true;
  next.teams.push({
    id: nextOffer.id,
    type: nextOffer.type,
    title: nextOffer.title,
    destination: nextOffer.destination,
    reward: offerReward(state, nextOffer.reward),
    deadline: nextOffer.deadline,
    acceptedDay: next.day,
    status: "waiting",
    path,
    departDay: null,
    arriveDay: null,
    foodDiscount: offerFoodDiscount(state),
    reservedFood: 0,
    result: null,
  });
  next.lastReport = null;
  return {
    state: next,
    ok: true,
    message: `${nextOffer.title}已接单，等待今日放行。`,
  };
}

function rejectTeam(state, offerId) {
  const index = state.offers.findIndex((offer) => offer.id === offerId && offer.status === "open");
  if (index < 0) return { state, ok: false, message: "这条委托已经处理过了。" };
  const next = clone(state);
  next.offers[index].status = "rejected";
  next.lastReport = null;
  return { state: next, ok: true, message: "已拒绝这条委托。" };
}

function repairRoute(state, routeId) {
  const next = clone(state);
  const route = ROUTES[routeId];
  if (!route) return { state, ok: false, message: "没有这段驿道。" };
  if (next.repairUsed) return { state, ok: false, message: "今天已经抢修过一次。" };
  if (next.routes[routeId].blockedDays <= 0) {
    return { state, ok: false, message: "这段路没有断路。" };
  }
  if (!canAfford(next, route.repair)) {
    return { state, ok: false, message: "路费或可用粮草不足，只能等水退。" };
  }
  spend(next, route.repair);
  next.repairUsed = true;
  next.characterLocked = true;
  next.routes[routeId].blockedDays = 0;
  recordDecision(next, `抢修${route.name}`);
  next.lastReport = null;
  return {
    state: next,
    ok: true,
    message: `${route.name}已抢通，本日可以放行。`,
  };
}

function selectCharacter(state, characterId) {
  const character = CHARACTERS[characterId];
  if (!character) return { state, ok: false, message: "没有这位当值人物。" };
  if (state.ended) return { state, ok: false, message: "本局已经结束。" };
  if (state.day < character.unlockDay) {
    return {
      state,
      ok: false,
      message: `${character.name}要到第 ${character.unlockDay} 日才可当值。`,
    };
  }
  if (state.characterLocked) {
    return {
      state,
      ok: false,
      message: "今日已经开工、接单或抢修，当值人物锁定到明日。",
    };
  }
  if (state.characterId === characterId) {
    return { state, ok: false, message: `${character.title}${character.name}已经在当值。` };
  }
  const next = clone(state);
  next.characterId = characterId;
  return {
    state: next,
    ok: true,
    message: `${character.title}${character.name}开始当值。`,
  };
}

function resolveCharacterEvent(state, eventId, choiceId) {
  const event = CHARACTER_EVENTS[eventId];
  if (!event) return { state, ok: false, message: "没有这桩人物驿事。" };
  if (state.characterId !== event.characterId || state.day !== event.day) {
    return { state, ok: false, message: "这桩驿事不属于今日当值人物。" };
  }
  if (state.characterEvents?.[eventId]) {
    return { state, ok: false, message: "这桩驿事今天已经处理过了。" };
  }
  const choice = event.choices.find((item) => item.id === choiceId);
  if (!choice) return { state, ok: false, message: "没有这个处理方式。" };
  if (choice.cost && !canAfford(state, choice.cost)) {
    return { state, ok: false, message: "路费或可用粮草不足，换一种处理方式。" };
  }

  const next = clone(state);
  if (choice.cost) spend(next, choice.cost);
  next.money = Math.max(0, next.money + (choice.effects.money || 0));
  next.food = Math.max(0, next.food + (choice.effects.food || 0));
  next.reputation = clamp(
    next.reputation + (choice.effects.reputation || 0),
    -5,
    20,
  );
  next.characterEvents[eventId] = {
    choiceId,
    day: state.day,
    result: choice.result,
  };
  next.characterLocked = true;
  recordDecision(next, `${event.title}：${choice.label}`);
  next.lastReport = null;
  return {
    state: next,
    ok: true,
    message: choice.result,
  };
}

function updateConstruction(state, report) {
  for (const routeId of ROUTE_IDS) {
    const routeState = state.routes[routeId];
    if (routeState.status !== "building") continue;
    routeState.remaining -= 1;
    if (routeState.remaining <= 0) {
      routeState.remaining = 0;
      routeState.status = "built";
      routeState.builtDay = state.day;
      const stationId = ROUTES[routeId].station;
      if (stationId && state.stations[stationId].status === "locked") {
        state.stations[stationId].status = "available";
      }
      report.entries.push({
        kind: "build",
        text: `${ROUTES[routeId].name}修通。`,
      });
    }
  }

  for (const stationId of STATION_IDS) {
    const stationState = state.stations[stationId];
    if (stationState.status !== "building") continue;
    stationState.remaining -= 1;
    if (stationState.remaining <= 0) {
      stationState.remaining = 0;
      stationState.status = "built";
      stationState.builtDay = state.day;
      report.entries.push({
        kind: "station",
        text: `${STATIONS[stationId].name}启用。`,
      });
    }
  }
}

function attemptDepartures(state, report) {
  const usedByRoute = new Map(ROUTE_IDS.map((id) => [id, 0]));
  for (const team of state.teams) {
    if (team.status !== "waiting") continue;
    const path = team.path || pathForDestination(state, team.destination);
    if (!path) {
      report.entries.push({ kind: "wait", text: `${team.title}找不到通路，仍在等待。` });
      continue;
    }
    team.path = path;

    const blockedRoute = path.find((routeId) => state.routes[routeId].blockedDays > 0);
    if (blockedRoute) {
      report.entries.push({
        kind: "wait",
        text: `${team.title}被${ROUTES[blockedRoute].name}断路挡住。`,
      });
      continue;
    }

    const dryStation = path.find((routeId) => stationBlocked(state, routeId));
    if (dryStation) {
      report.entries.push({
        kind: "wait",
        text: `${team.title}缺少驿站粮仓，暂不出发。`,
      });
      continue;
    }

    const capacityProblem = path.find(
      (routeId) =>
        usedByRoute.get(routeId) + routeSlotCost(routeId, team.type) >
        ROUTES[routeId].capacity,
    );
    if (capacityProblem) {
      report.entries.push({
        kind: "queue",
        text: `${ROUTES[capacityProblem].name}已满，${team.title}排队。`,
      });
      continue;
    }

    const estimate = travelEstimate(state, team);
    if (availableFood(state) < estimate.food) {
      report.entries.push({
        kind: "wait",
        text: `${team.title}缺 ${estimate.food - availableFood(state)} 粮，暂不出发。`,
      });
      continue;
    }

    for (const routeId of path) {
      usedByRoute.set(routeId, usedByRoute.get(routeId) + routeSlotCost(routeId, team.type));
    }
    team.status = "traveling";
    team.departDay = state.day;
    team.arriveDay = state.day + estimate.days;
    team.reservedFood = estimate.food;
    report.departures.push({
      teamId: team.id,
      type: team.type,
      title: team.title,
      path,
      arriveDay: team.arriveDay,
    });
    report.entries.push({
      kind: "depart",
      text: `${team.title}走${path.map((id) => ROUTES[id].short).join("—")}，预计第 ${team.arriveDay} 日到。`,
    });
  }
}

function cancelExpired(state, report) {
  for (const team of state.teams) {
    if (team.status !== "waiting" || state.day < team.deadline) continue;
    team.status = "cancelled";
    team.result = "deadline";
    state.reputation = clamp(
      state.reputation - TEAM_TYPES[team.type].repLoss,
      -5,
      20,
    );
    report.entries.push({
      kind: "fail",
      text: `${team.title}等到截止日仍未出发，取消。`,
    });
  }
}

function resolveArrivals(state, report) {
  for (const team of state.teams) {
    if (team.status !== "traveling" || team.arriveDay > state.day) continue;
    state.food = Math.max(0, state.food - team.reservedFood);
    team.reservedFood = 0;
    if (state.day > team.deadline) {
      team.status = "failed";
      team.result = "late";
      state.reputation = clamp(
        state.reputation - TEAM_TYPES[team.type].repLoss,
        -5,
        20,
      );
      report.entries.push({
        kind: "fail",
        text: `${team.title}迟到，信誉下降。`,
      });
    } else {
      team.status = "arrived";
      team.result = "delivered";
      state.money += team.reward;
      state.reputation = clamp(
        state.reputation + TEAM_TYPES[team.type].repGain,
        -5,
        20,
      );
      report.entries.push({
        kind: "arrival",
        text: `${team.title}到达${NODES[team.destination].name}，收 ${team.reward} 路费。`,
      });
      report.arrivals.push({
        teamId: team.id,
        type: team.type,
        title: team.title,
        path: team.path,
      });
    }
  }
}

function tickBlockedRoutes(state) {
  for (const routeId of ROUTE_IDS) {
    const routeState = state.routes[routeId];
    if (routeState.blockedDays > 0) routeState.blockedDays -= 1;
    if (routeState.blockedDays === 0) routeState.lastEvent = null;
  }
}

function applyDayEvent(state, report) {
  const event = EVENTS[state.day];
  if (!event) return;
  const routeState = state.routes[event.routeId];
  if (routeState.status !== "built") return;
  routeState.blockedDays = Math.max(routeState.blockedDays, event.blockedDays);
  routeState.lastEvent = event.name;
  report.entries.unshift({
    kind: "event",
    text: `${ROUTES[event.routeId].name}${event.name}！${event.text}`,
  });
  report.event = { routeId: event.routeId, name: event.name };
}

function buildRecap(state) {
  const delivered = state.teams.filter((team) => team.status === "arrived").length;
  const failed = state.teams.filter((team) =>
    ["failed", "cancelled"].includes(team.status),
  ).length;
  const unfinished = state.teams.filter((team) =>
    ["waiting", "traveling"].includes(team.status),
  ).length;
  const builtRoutes = ROUTE_IDS.filter((id) => state.routes[id].status === "built");
  const builtStations = STATION_IDS.filter((id) => state.stations[id].status === "built");
  return {
    money: state.money,
    food: state.food,
    reputation: state.reputation,
    delivered,
    failed,
    unfinished,
    builtRoutes,
    builtStations,
    assessment: buildAssessment(state),
    decisions: state.decisions.slice(-3),
  };
}

export const ASSESSMENT_RULES = Object.freeze({
  maxScore: 26,
  targets: Object.freeze({
    delivered: 5,
    reputation: 8,
    infrastructure: 8,
  }),
  grades: Object.freeze([
    {
      key: "jia",
      label: "甲等",
      title: "山海通驿",
      seal: "甲",
      minScore: 21,
    },
    {
      key: "yi",
      label: "乙等",
      title: "一方信驿",
      seal: "乙",
      minScore: 15,
    },
    {
      key: "bing",
      label: "丙等",
      title: "守路有成",
      seal: "丙",
      minScore: 9,
    },
    {
      key: "ding",
      label: "丁等",
      title: "新驿初立",
      seal: "丁",
      minScore: 0,
    },
  ]),
});

export function buildAssessment(state) {
  const delivered = state.teams.filter((team) => team.status === "arrived").length;
  const failed = state.teams.filter((team) =>
    ["failed", "cancelled"].includes(team.status),
  ).length;
  const unfinished = state.teams.filter((team) =>
    ["waiting", "traveling"].includes(team.status),
  ).length;
  const builtRoutes = ROUTE_IDS.filter((id) => state.routes[id].status === "built");
  const builtStations = STATION_IDS.filter((id) => state.stations[id].status === "built");
  const targets = ASSESSMENT_RULES.targets;

  const deliveryPoints = Math.min(targets.delivered * 2, delivered * 2);
  const reputationPoints = Math.max(
    0,
    Math.min(targets.reputation, Math.floor(state.reputation)),
  );
  const infrastructurePoints = Math.min(
    targets.infrastructure,
    builtRoutes.length + builtStations.length * 2,
  );
  // "未走完"只在七日结束时结算；行进的队伍仍有可能按期到达。
  const penalty = failed * 3 + (state.ended ? unfinished : 0);
  const score = Math.max(
    0,
    deliveryPoints + reputationPoints + infrastructurePoints - penalty,
  );
  const grade =
    ASSESSMENT_RULES.grades.find((item) => score >= item.minScore) ||
    ASSESSMENT_RULES.grades.at(-1);
  const nextGrade =
    [...ASSESSMENT_RULES.grades]
      .reverse()
      .find((item) => item.minScore > score) || null;

  return {
    score,
    maxScore: ASSESSMENT_RULES.maxScore,
    grade: grade.key,
    gradeLabel: grade.label,
    gradeTitle: grade.title,
    seal: grade.seal,
    nextGrade: nextGrade
      ? {
          label: nextGrade.label,
          minScore: nextGrade.minScore,
          gap: nextGrade.minScore - score,
        }
      : null,
    delivered,
    failed,
    unfinished,
    reputation: state.reputation,
    builtRoutes,
    builtStations,
    points: {
      delivery: deliveryPoints,
      reputation: reputationPoints,
      infrastructure: infrastructurePoints,
      penalty,
    },
    targets,
  };
}

export function advanceDay(state) {
  if (state.ended) return state;
  const next = clone(state);
  const report = {
    day: next.day,
    nextDay: next.day,
    title: "",
    entries: [],
    departures: [],
    arrivals: [],
    event: null,
    ended: false,
    recap: null,
  };

  updateConstruction(next, report);
  attemptDepartures(next, report);
  cancelExpired(next, report);
  tickBlockedRoutes(next);

  if (next.day >= SLICE_DAYS) {
    next.ended = true;
    next.offers = [];
    next.lastReport = {
      ...report,
      nextDay: SLICE_DAYS,
      title: "七日收官",
      ended: true,
      recap: buildRecap(next),
    };
    return next;
  }

  next.day += 1;
  resolveArrivals(next, report);
  applyDayEvent(next, report);
  next.buildUsed = false;
  next.repairUsed = false;
  next.characterLocked = false;
  for (const character of Object.values(CHARACTERS)) {
    if (character.unlockDay !== next.day) continue;
    report.entries.push({
      kind: "character",
      text: `${character.title}${character.name}可以当值了，点右上角人物牌安排。`,
    });
  }
  next.offers = createOffers(next.day, next.seed);
  next.lastReport = {
    ...report,
    nextDay: next.day,
    title: `第 ${next.day} 日晨报`,
    ended: false,
  };
  return next;
}

export function dispatch(state, command) {
  switch (command.type) {
    case "BUILD_ROUTE":
      return buildRoute(state, command.routeId, command.method || "quick");
    case "BUILD_STATION":
      return buildStation(state, command.stationId);
    case "ACCEPT_TEAM":
      return acceptTeam(state, command.offerId);
    case "REJECT_TEAM":
      return rejectTeam(state, command.offerId);
    case "REPAIR_ROUTE":
      return repairRoute(state, command.routeId);
    case "SELECT_CHARACTER":
      return selectCharacter(state, command.characterId);
    case "RESOLVE_CHARACTER_EVENT":
      return resolveCharacterEvent(
        state,
        command.eventId,
        command.choiceId,
      );
    case "END_DAY":
      return {
        state: advanceDay(state),
        ok: true,
        message: "一日结束。",
      };
    default:
      return { state, ok: false, message: "未知操作。" };
  }
}

function isObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function finiteNonNegative(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

export function sanitizeSavedGame(raw) {
  if (!isObject(raw) || raw.version !== SAVE_VERSION) return null;
  if (typeof raw.seed !== "string" || raw.seed.length > 160) return null;
  if (!Number.isInteger(raw.day) || raw.day < 1 || raw.day > SLICE_DAYS) return null;
  if (!finiteNonNegative(raw.money) || !finiteNonNegative(raw.food)) return null;
  if (typeof raw.reputation !== "number" || !Number.isFinite(raw.reputation)) return null;
  if (!isObject(raw.routes) || !isObject(raw.stations)) return null;

  const base = createGame(raw.seed);
  base.day = raw.day;
  base.ended = Boolean(raw.ended);
  base.money = raw.money;
  base.food = raw.food;
  base.reputation = clamp(raw.reputation, -5, 20);
  base.characterId = CHARACTERS[raw.characterId] ? raw.characterId : "builder";
  base.characterLocked = Boolean(raw.characterLocked);
  base.characterEvents = isObject(raw.characterEvents)
    ? Object.fromEntries(
        Object.entries(raw.characterEvents).flatMap(([eventId, saved]) => {
          const event = CHARACTER_EVENTS[eventId];
          if (!event || !isObject(saved)) return [];
          const choice = event.choices.find((item) => item.id === saved.choiceId);
          if (!choice) return [];
          return [
            [
              eventId,
              {
                choiceId: choice.id,
                day: Number.isInteger(saved.day) ? saved.day : event.day,
                result:
                  typeof saved.result === "string"
                    ? saved.result.slice(0, 300)
                    : choice.result,
              },
            ],
          ];
        }),
      )
    : {};
  base.buildUsed = Boolean(raw.buildUsed);
  base.repairUsed = Boolean(raw.repairUsed);

  for (const routeId of ROUTE_IDS) {
    const saved = raw.routes[routeId];
    if (!isObject(saved) || !["unbuilt", "building", "built"].includes(saved.status)) {
      return null;
    }
    const target = base.routes[routeId];
    target.status = saved.status;
    target.method = ["quick", "steady"].includes(saved.method) ? saved.method : null;
    target.remaining = finiteNonNegative(saved.remaining) ? saved.remaining : 0;
    target.foodPerTeam = finiteNonNegative(saved.foodPerTeam)
      ? saved.foodPerTeam
      : ROUTES[routeId].foodPerTeam;
    target.riskLevel = finiteNonNegative(saved.riskLevel)
      ? saved.riskLevel
      : ROUTES[routeId].riskLevel;
    target.blockedDays = finiteNonNegative(saved.blockedDays) ? saved.blockedDays : 0;
    target.lastEvent = typeof saved.lastEvent === "string" ? saved.lastEvent : null;
    target.builtDay = Number.isInteger(saved.builtDay) ? saved.builtDay : null;
  }

  for (const stationId of STATION_IDS) {
    const saved = raw.stations[stationId];
    if (!isObject(saved) || !["locked", "available", "building", "built"].includes(saved.status)) {
      return null;
    }
    base.stations[stationId] = {
      status: saved.status,
      remaining: finiteNonNegative(saved.remaining) ? saved.remaining : 0,
      builtDay: Number.isInteger(saved.builtDay) ? saved.builtDay : null,
    };
  }

  base.offers = Array.isArray(raw.offers)
    ? raw.offers
        .filter(
          (offer) =>
            isObject(offer) &&
            typeof offer.id === "string" &&
            TEAM_TYPES[offer.type] &&
            NODES[offer.destination] &&
            ["open", "accepted", "rejected"].includes(offer.status),
        )
        .map((offer) => ({ ...offer }))
    : [];

  base.teams = Array.isArray(raw.teams)
    ? raw.teams
        .filter(
          (team) =>
            isObject(team) &&
            typeof team.id === "string" &&
            TEAM_TYPES[team.type] &&
            NODES[team.destination] &&
            TEAM_STATUSES.has(team.status),
        )
        .map((team) => ({
          ...team,
          path: Array.isArray(team.path)
            ? team.path.filter((routeId) => Boolean(ROUTES[routeId]))
            : [],
          foodDiscount: finiteNonNegative(team.foodDiscount) ? team.foodDiscount : 0,
          reservedFood: finiteNonNegative(team.reservedFood) ? team.reservedFood : 0,
        }))
    : [];

  base.decisions = Array.isArray(raw.decisions)
    ? raw.decisions
        .filter(
          (decision) =>
            isObject(decision) &&
            Number.isInteger(decision.day) &&
            typeof decision.text === "string",
        )
        .map((decision) => ({ day: decision.day, text: decision.text.slice(0, 160) }))
    : [];

  base.lastReport = isObject(raw.lastReport) ? raw.lastReport : null;
  return base;
}

export function serializeGame(state) {
  return {
    version: state.version,
    seed: state.seed,
    day: state.day,
    ended: state.ended,
    money: state.money,
    food: state.food,
    reputation: state.reputation,
    characterId: state.characterId,
    characterLocked: state.characterLocked,
    characterEvents: state.characterEvents,
    buildUsed: state.buildUsed,
    repairUsed: state.repairUsed,
    routes: state.routes,
    stations: state.stations,
    offers: state.offers,
    teams: state.teams,
    decisions: state.decisions,
    lastReport: state.lastReport,
  };
}
