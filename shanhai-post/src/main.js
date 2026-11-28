import {
  CHARACTERS,
  EVENTS,
  NODES,
  ROUTES,
  SLICE_DAYS,
  STATIONS,
  TEAM_TYPES,
  routeBuildSpec,
} from "./data.js?v=29";
import {
  activeCharacterEvent,
  activeCharacter,
  buildAssessment,
  canAfford,
  canBuildRoute,
  canBuildStation,
  characterEventOnDuty,
  dispatch,
  effectiveBuildCost,
  foodPlan,
  isReachable,
  offerFoodDiscount,
  offerReward,
  pathForDestination,
  routeTravelDays,
  travelEstimate,
} from "./engine.js?v=29";
import { RouteMap } from "./map.js?v=29";
import { clearGame, loadGame, saveGame } from "./storage.js?v=29";
import { playSound, soundMuted, toggleSound, vibrate } from "./audio.js?v=29";

const elements = {
  app: document.querySelector("#app"),
  day: document.querySelector("#dayNumber"),
  money: document.querySelector("#moneyValue"),
  food: document.querySelector("#foodValue"),
  foodReserve: document.querySelector("#foodReserve"),
  reputation: document.querySelector("#repValue"),
  map: document.querySelector("#routeMap"),
  mapNote: document.querySelector("#mapNote"),
  mapExpand: document.querySelector("#mapExpand"),
  sheet: document.querySelector("#sheet"),
  sheetContent: document.querySelector("#sheetContent"),
  toast: document.querySelector("#toast"),
  soundToggle: document.querySelector("#soundToggle"),
};

let state;
let selected = { type: "brief" };
let view = "brief";
let toastTimer = 0;
let newGameTimer = 0;
let renderedViewKey = "";
const quietClickActions = new Set([
  "build-route",
  "build-station",
  "repair-route",
  "accept-team",
  "end-day",
  "select-character",
  "resolve-character-event",
  "toggle-sound",
  "map-zoom-in",
  "map-zoom-out",
  "map-reset-view",
  "toggle-map-focus",
]);

const loaded = loadGame();
state = loaded.state;
if (state.ended) view = "report";

const map = new RouteMap(elements.map, {
  onSelectRoute(routeId) {
    setMapFocus(false);
    selected = { type: "route", id: routeId };
    view = "route";
    render();
  },
  onSelectNode(nodeId) {
    setMapFocus(false);
    selected = { type: "node", id: nodeId };
    view = "node";
    render();
  },
});

function setMapFocus(focused) {
  const isFocused = elements.app.classList.contains("is-map-focus");
  if (isFocused === focused) return;
  elements.app.classList.toggle("is-map-focus", focused);
  elements.mapExpand.textContent = focused ? "收起" : "全屏";
  elements.mapExpand.setAttribute("aria-pressed", String(focused));
  elements.mapExpand.setAttribute(
    "aria-label",
    focused ? "收起地图，返回今日调度" : "铺开地图",
  );
  map.setExpanded(focused);
  if (focused) {
    elements.mapNote.textContent = "全屏地图 · 双指或双击缩放，任意方向拖动";
  } else {
    updateMapNote();
  }
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function moneyLabel(cost) {
  return `${cost.money} 路费 · ${cost.food} 粮`;
}

function showToast(text) {
  window.clearTimeout(toastTimer);
  elements.toast.textContent = text;
  elements.toast.classList.add("visible");
  toastTimer = window.setTimeout(() => {
    elements.toast.classList.remove("visible");
  }, 2600);
}

function renderSoundToggle() {
  const muted = soundMuted();
  elements.soundToggle.textContent = muted ? "静" : "声";
  elements.soundToggle.classList.toggle("muted", muted);
  elements.soundToggle.setAttribute("aria-label", muted ? "开启声音" : "关闭声音");
  elements.soundToggle.setAttribute("aria-pressed", String(!muted));
}

function animateResourceChanges(before, after) {
  const changes = [
    { delta: after.money - before.money, unit: "路费", element: elements.money },
    { delta: after.food - before.food, unit: "粮", element: elements.food },
    {
      delta: after.reputation - before.reputation,
      unit: "信誉",
      element: elements.reputation,
    },
  ];
  for (const change of changes) {
    if (!change.delta) continue;
    const float = document.createElement("span");
    float.className = `resource-float ${change.delta > 0 ? "gain" : "cost"}`;
    float.textContent = `${change.delta > 0 ? "+" : ""}${change.delta} ${change.unit}`;
    change.element.closest(".resource")?.append(float);
    window.setTimeout(() => float.remove(), 1000);
  }
}

function animateCommand(command) {
  if (command.type === "BUILD_ROUTE") {
    map.animateRouteEffect(command.routeId, "build");
    playSound("build");
    vibrate([12, 36, 16]);
    return;
  }
  if (command.type === "BUILD_STATION") {
    const station = STATIONS[command.stationId];
    if (station) map.animateRouteEffect(station.routeId, "build");
    playSound("build");
    vibrate([12, 36, 16]);
    return;
  }
  if (command.type === "REPAIR_ROUTE") {
    map.animateRouteEffect(command.routeId, "repair");
    playSound("repair");
    vibrate([10, 30, 10]);
    return;
  }
  if (command.type === "ACCEPT_TEAM") {
    playSound("accept");
    vibrate(10);
    return;
  }
  if (command.type === "SELECT_CHARACTER" || command.type === "RESOLVE_CHARACTER_EVENT") {
    playSound("choose");
    vibrate(8);
    return;
  }
  if (command.type === "END_DAY") {
    const report = state.lastReport;
    if (report?.event) {
      playSound("warn");
      map.animateRouteEffect(report.event.routeId, "blocked");
      vibrate([18, 40, 18]);
    } else if (report?.arrivals?.length) {
      playSound("arrive");
      vibrate(14);
    } else {
      playSound("endday");
    }
  }
}

function persist() {
  saveGame(state);
}

function setState(next) {
  state = next;
  persist();
  render();
}

function commit(command) {
  const before = {
    money: state.money,
    food: state.food,
    reputation: state.reputation,
  };
  const result = dispatch(state, command);
  if (!result.ok) {
    showToast(result.message);
    playSound("warn");
    vibrate([8, 24, 8]);
    return null;
  }
  state = result.state;
  if (command.type === "END_DAY") {
    elements.toast.classList.remove("visible");
    view = "report";
    selected = { type: "brief" };
  }
  persist();
  render();
  animateResourceChanges(before, state);
  animateCommand(command);
  if (command.type === "RESOLVE_CHARACTER_EVENT") {
    elements.sheetContent.scrollTop = 0;
  }
  if (command.type === "END_DAY") animateReport(state.lastReport);
  if (result.message && command.type !== "END_DAY") showToast(result.message);
  return result;
}

function render() {
  const viewKey = state.ended
    ? `report:${state.day}`
    : view === "route" && selected.type === "route"
      ? `route:${selected.id}:${state.routes[selected.id].status}`
      : view === "node" && selected.type === "node"
        ? `node:${selected.id}`
        : view === "characters"
          ? `characters:${state.characterId}:${state.characterLocked}`
          : view === "assessment"
            ? `assessment:${buildAssessment(state).score}`
            : view;
  if (viewKey !== renderedViewKey) {
    elements.sheetContent.scrollTop = 0;
    renderedViewKey = viewKey;
  }
  elements.app.classList.toggle("is-ended", state.ended);
  elements.app.classList.toggle(
    "is-assessing",
    !state.ended && view === "assessment",
  );
  elements.app.classList.toggle(
    "is-detail",
    !state.ended &&
      ["route", "node", "help", "characters", "assessment"].includes(view),
  );
  renderSoundToggle();
  elements.day.textContent = state.day;
  elements.money.textContent = state.money;
  elements.food.textContent = state.food;
  elements.reputation.textContent = state.reputation;
  const plan = foodPlan(state);
  const foodDetail = plan.reserved
    ? `可用 ${plan.available} · 占 ${plan.reserved}`
    : plan.waitingCount
      ? `可用 ${plan.available} · 候 ${plan.waitingCount} 队`
      : "";
  elements.foodReserve.textContent = foodDetail;
  elements.foodReserve.classList.toggle("visible", Boolean(foodDetail));
  elements.foodReserve
    .closest(".resource")
    .classList.toggle("has-detail", Boolean(foodDetail));
  map.update(state, selected);
  updateMapNote();

  if (view === "report" || state.ended) {
    renderReport();
  } else if (view === "help") {
    renderHelp();
  } else if (view === "characters") {
    renderCharacters();
  } else if (view === "assessment") {
    renderAssessment();
  } else if (view === "route" && selected.type === "route") {
    renderRoute(ROUTES[selected.id]);
  } else if (view === "node" && selected.type === "node") {
    renderNode(NODES[selected.id]);
  } else {
    renderBrief();
  }
}

function updateMapNote() {
  const anyBuiltRoute = Object.values(ROUTES).some(
    (route) => state.routes[route.id].status === "built",
  );
  let note = anyBuiltRoute
    ? "点路牌查看路况；双指或双击缩放，拖动看全图。"
    : "点「① 山道」选快修；双指或双击放大，拖动看全图。";
  if (state.ended) {
    note = "七日已收官，看看这一路留下了什么。";
  } else if (view === "help") {
    note = "玩法说明：点路段，再选快修或稳修开工。";
  } else if (view === "characters") {
    note = "选择今日当值人物；开工、接单或抢修后锁定到明日。";
  } else if (view === "assessment") {
    note = "到货、信誉与驿路建设会记入七日考成。";
  } else if (selected.type === "route") {
    const route = ROUTES[selected.id];
    const routeState = state.routes[route.id];
    if (routeState.blockedDays > 0) {
      note = `${route.name}断路 ${routeState.blockedDays} 日，没有绕行。`;
    } else if (routeState.status === "building") {
      note = `${route.name}施工中，${routeState.remaining} 日后可通行。`;
    } else if (routeState.status === "unbuilt") {
      note = `${route.name}未修。下方选快修或稳修开工。`;
    } else {
      note = `${route.name}可通行。队伍会自己选路。`;
    }
  } else if (selected.type === "node") {
    note = NODES[selected.id].role;
  } else {
    const traveling = state.teams
      .filter((team) => team.status === "traveling")
      .sort((left, right) => left.arriveDay - right.arriveDay);
    const waiting = state.teams.filter((team) => team.status === "waiting");
    const blocked = Object.values(ROUTES).find(
      (route) => state.routes[route.id].blockedDays > 0,
    );
    if (blocked) {
      note = `${blocked.name}断路 ${state.routes[blocked.id].blockedDays} 日，只能等或抢修。`;
    } else if (traveling.length) {
      note = `${traveling.length} 支队伍正在路上；${traveling[0].title}最早第 ${traveling[0].arriveDay} 日到。`;
    } else if (waiting.length) {
      note = `${waiting.length} 支队伍在山门驿候行，结束今日后放行。`;
    }
  }
  elements.mapNote.textContent = note;
}

function characterEffectSummary(character) {
  if (!character) return "暂无当值人物";
  if (character.effect.type === "buildMoney") {
    return `修路/建站路费 -${Math.round(character.effect.value * 100)}%`;
  }
  if (character.effect.type === "reward") {
    return `接单赏金 +${Math.round(character.effect.value * 100)}%`;
  }
  return `接单粮耗 -${character.effect.value}`;
}

function renderCharacterChip() {
  const character = activeCharacter(state);
  if (!character) {
    return `<button class="character-chip empty" data-action="characters">选择当值人物</button>`;
  }
  return `
    <button class="character-chip" style="--character-color:${character.color}" data-action="characters" aria-label="当值人物：${character.title}${character.name}，${characterEffectSummary(character)}，打开人物页">
      <span class="character-chip-glyph">${character.glyph}</span>
      <span class="character-chip-copy"><small>当值</small><strong>${character.name}</strong></span>
    </button>
  `;
}

function renderCharacterEventCard() {
  const event = characterEventOnDuty(state);
  if (!event) return "";
  const character = CHARACTERS[event.characterId];
  const resolved = state.characterEvents?.[event.id];
  if (resolved) {
    return `
      <section class="character-event resolved" style="--character-color:${character.color}" aria-label="人物驿事处理结果">
        <div class="character-event-head">
          <span>${character.title}${character.name} · 驿事已了</span>
          <strong>${event.title}</strong>
        </div>
        <p>${resolved.result}</p>
      </section>
    `;
  }
  return `
    <section class="character-event" style="--character-color:${character.color}" aria-label="人物驿事">
      <div class="character-event-head">
        <span>${character.title}${character.name}提出驿事</span>
        <strong>${event.title}</strong>
      </div>
      <p>${event.text}</p>
      <div class="character-event-choices">
        ${event.choices
          .map((choice) => {
            const disabled = choice.cost && !canAfford(state, choice.cost);
            return `<button class="character-event-choice" data-action="resolve-character-event" data-event="${event.id}" data-choice="${choice.id}" ${disabled ? "disabled" : ""}>
              <strong>${choice.label}</strong>
              <small>${disabled ? "资源不足" : choice.effectLabel}</small>
            </button>`;
          })
          .join("")}
      </div>
      <small class="character-event-note">处理后，今日当值锁定到明日。</small>
    </section>
  `;
}

function renderBrief() {
  const tomorrow = EVENTS[state.day + 1];
  const blockedRoutes = Object.values(ROUTES).filter(
    (route) => state.routes[route.id].blockedDays > 0,
  );
  const starterGuide = renderStarterGuide();
  const forecast = blockedRoutes.length
    ? `当前断路：${blockedRoutes.map((route) => route.name).join("、")}`
    : tomorrow
      ? state.routes[tomorrow.routeId].status === "built"
        ? `明日${tomorrow.name}：${ROUTES[tomorrow.routeId].name}`
        : `明日${tomorrow.name}：这段路未修，暂无影响`
      : state.day === SLICE_DAYS
        ? "今日收官，不再生成新委托"
        : "明日暂无大灾";

  const openOffers = state.offers.filter((offer) => offer.status === "open");
  const accepted = state.teams.filter(
    (team) => team.status === "waiting" || team.status === "traveling",
  );

  elements.sheetContent.innerHTML = `
    <div class="sheet-heading">
      <div>
        <p class="eyebrow">第 ${state.day} 日 · 晨报</p>
        <h2>${state.buildUsed ? "今天已经动土" : state.routes.r1.status === "built" || state.routes.r2.status === "built" ? "接单，还是再修一段？" : "先修路，再接单"}</h2>
      </div>
      ${renderCharacterChip()}
    </div>
    <div class="forecast">
      <span class="forecast-label">路况</span>
      <span class="forecast-copy">${forecast}</span>
      ${
        blockedRoutes.length
          ? `<button class="forecast-action" data-action="open-route" data-route="${blockedRoutes[0].id}">处理</button>`
          : ""
      }
    </div>
    ${renderCharacterEventCard()}
    ${starterGuide}
    ${renderAssessmentStrip()}
    <div class="brief-actions">
      <div class="mini-stat">
        <span>修路 / 建站</span>
        <strong>${state.buildUsed ? "已用" : "可用 1 次"}</strong>
      </div>
      <div class="mini-stat">
        <span>断路抢修</span>
        <strong>${state.repairUsed ? "已用" : "可用 1 次"}</strong>
      </div>
      <div class="mini-stat">
        <span>在途 / 候行</span>
        <strong>${accepted.filter((team) => team.status === "traveling").length} / ${accepted.filter((team) => team.status === "waiting").length}</strong>
      </div>
    </div>
    ${renderFoodPlan()}
    ${
      openOffers.length
        ? `<div class="section-line"><span>今日委托</span><small>${openOffers.length} 条</small></div>
           <div class="offer-list">${openOffers.map(renderOffer).join("")}</div>`
        : starterGuide
          ? ""
          : `<div class="calm-card">
               <strong>${state.day === 1 ? "还没有人敢下单" : "今天的委托已处理完"}</strong>
               <p>${state.day === 1 ? "先修一段路。路一响，商队才会来。" : "结束今日，明早再看新单。"}</p>
             </div>`
    }
    ${renderPendingTeams()}
    <div class="sheet-actions">
      <button class="primary-button" data-action="end-day" ${state.ended ? "disabled" : ""}>
        ${state.day >= SLICE_DAYS ? "结束第七日" : `结束第 ${state.day} 日`}
        <span aria-hidden="true">→</span>
      </button>
    </div>
  `;
}

function renderFoodPlan() {
  const plan = foodPlan(state);
  const showLesson = state.day === 2;
  if (!showLesson && !plan.reserved && !plan.waitingCount) return "";
  const status = plan.shortfall
    ? `缺 ${plan.shortfall}`
    : plan.waitingCount
      ? "够放行全部"
      : "暂无待放行";
  return `
    <section class="food-plan" aria-label="粮草安排">
      <div class="food-plan-head">
        <span>粮草怎么走</span>
        <strong>${status}</strong>
      </div>
      <div class="food-plan-stats">
        <span><small>库存</small><strong>${plan.stock}</strong></span>
        <span><small>在途预占</small><strong>${plan.reserved}</strong></span>
        <span><small>可用</small><strong>${plan.available}</strong></span>
        <span><small>候行 ${plan.waitingCount} 队</small><strong>需 ${plan.waitingNeed}</strong></span>
      </div>
      ${
        plan.shortfall
          ? `<p class="food-plan-warning">按当前可用粮，日结放行时还差 ${plan.shortfall} 粮；后队会继续在驿中候行。</p>`
          : `<p>接单只锁定路线与粮耗；日结放行时先预占，抵达目的地后才从库存扣除。粮不够的队伍会在山门驿候行。</p>`
      }
    </section>
  `;
}

function renderAssessmentStrip() {
  const assessment = buildAssessment(state);
  return `
    <button class="assessment-strip" data-action="assessment" aria-label="打开七日考成，当前 ${assessment.score} 分">
      <span class="assessment-mini-seal" aria-hidden="true">考</span>
      <span class="assessment-strip-copy">
        <strong>七日考成 <small>${assessment.score}/${assessment.maxScore}</small></strong>
        <span>到货 ${assessment.delivered}/${assessment.targets.delivered} · 信誉 ${assessment.reputation}/${assessment.targets.reputation} · 驿路 ${assessment.points.infrastructure}/${assessment.targets.infrastructure}</span>
      </span>
      <span class="assessment-strip-arrow" aria-hidden="true">→</span>
    </button>
  `;
}

function renderAssessment() {
  const assessment = buildAssessment(state);
  const nextCopy = assessment.nextGrade
    ? `离${assessment.nextGrade.label}还差 ${assessment.nextGrade.gap} 分。`
    : "已经站上最高一档，试着把三条路都留在图上。";
  elements.sheetContent.innerHTML = `
    <button class="back-button" data-action="back">← 今日调度</button>
    <div class="sheet-heading">
      <div>
        <p class="eyebrow">七日之约</p>
        <h2>驿路考成</h2>
      </div>
      <span class="sheet-stamp">考</span>
    </div>
    <p class="route-note">县里按到货、信誉和驿路建设记功。失约扣三分，到了第七日仍未走完的委托扣一分。</p>
    <div class="assessment-score-card">
      <span class="assessment-big-seal">${assessment.seal}</span>
      <div>
        <strong>${assessment.score}<small> / ${assessment.maxScore}</small></strong>
        <p>${assessment.gradeLabel} · ${assessment.gradeTitle}</p>
        <span>${nextCopy}</span>
      </div>
    </div>
    <div class="assessment-lines">
      <div>
        <span>到货 ${assessment.delivered}</span>
        <strong>${assessment.points.delivery}<small> / 10</small></strong>
        <i style="--fill:${(assessment.points.delivery / 10) * 100}%"></i>
      </div>
      <div>
        <span>信誉 ${assessment.reputation}</span>
        <strong>${assessment.points.reputation}<small> / 8</small></strong>
        <i style="--fill:${(assessment.points.reputation / 8) * 100}%"></i>
      </div>
      <div>
        <span>驿路 ${assessment.builtRoutes.length} 路 · ${assessment.builtStations.length} 站</span>
        <strong>${assessment.points.infrastructure}<small> / 8</small></strong>
        <i style="--fill:${(assessment.points.infrastructure / 8) * 100}%"></i>
      </div>
    </div>
    <div class="assessment-rule-grid">
      <div><span>到货</span><strong>每单 +2</strong><small>五单拿满</small></div>
      <div><span>信誉</span><strong>每点 +1</strong><small>八点拿满</small></div>
      <div><span>驿路</span><strong>每路 +1</strong><small>每站再 +2</small></div>
    </div>
    ${
      assessment.points.penalty
        ? `<p class="assessment-penalty">已扣 ${assessment.points.penalty} 分：失约 ${assessment.failed} 单，未走完 ${assessment.unfinished} 单。</p>`
        : `<p class="assessment-note">目前没有失约扣分。</p>`
    }
    <div class="assessment-thresholds">
      <span>甲等 21</span><span>乙等 15</span><span>丙等 9</span><span>丁等 0</span>
    </div>
    <div class="sheet-actions">
      <button class="primary-button" data-action="back">回到今日调度 <span aria-hidden="true">→</span></button>
    </div>
  `;
}

function renderStarterGuide() {
  if (state.ended) return "";
  const anyBuiltRoute = Object.values(ROUTES).some(
    (route) => state.routes[route.id].status === "built",
  );
  if (anyBuiltRoute) return "";

  const firstRoute = ROUTES.r1;
  const routeState = state.routes[firstRoute.id];
  const character = activeCharacter(state);
  if (routeState.status === "building") {
    return `
      <section class="starter-guide" aria-label="首条驿路施工进度">
        <div class="starter-head">
          <span>${character.title}${character.name}当值 · ${characterEffectSummary(character)}</span>
          <strong>第一条路正在施工</strong>
        </div>
        <p class="guide-progress">${firstRoute.name}还剩 ${routeState.remaining} 日贯通。工程会在结束今日后推进；贯通后才会出现直达委托。</p>
        <button class="primary-button" data-action="end-day">结束第 ${state.day} 日，推进工程 <span aria-hidden="true">→</span></button>
      </section>
    `;
  }

  if (state.buildUsed) {
    return `
      <section class="starter-guide" aria-label="今日工程已经安排">
        <div class="starter-head">
          <span>${character.title}${character.name}当值 · ${characterEffectSummary(character)}</span>
          <strong>今日工程已排满</strong>
        </div>
        <p class="guide-progress">每天的修路和建站共用一次行动。先结束今日，明日再修${firstRoute.name}。</p>
        <button class="primary-button" data-action="end-day">结束第 ${state.day} 日 <span aria-hidden="true">→</span></button>
      </section>
    `;
  }

  const quick = effectiveBuildCost(state, routeBuildSpec(firstRoute, "quick"));
  return `
    <section class="starter-guide" aria-label="首日修路指引">
      <div class="starter-head">
        <span>${character.title}${character.name}当值 · ${characterEffectSummary(character)}</span>
        <strong>三步修通第一条路</strong>
      </div>
      <ol class="starter-steps">
        <li>
          <span class="guide-number">1</span>
          <div><strong>点「① 山道」路牌</strong>，打开路段详情。</div>
        </li>
        <li>
          <span class="guide-number">2</span>
          <div><strong>选「快修开工」</strong>：花 ${quick.money} 路费、${quick.food} 粮，${quick.days} 日贯通。</div>
        </li>
        <li>
          <span class="guide-number">3</span>
          <div><strong>点「结束第 ${state.day} 日」</strong>：工程推进，明日路通。</div>
        </li>
      </ol>
      <button class="primary-button" data-action="open-route" data-route="${firstRoute.id}">
        打开「① 山道」查看修法 <span aria-hidden="true">→</span>
      </button>
    </section>
  `;
}

function renderHelp() {
  elements.sheetContent.innerHTML = `
    <button class="back-button" data-action="back">← 今日调度</button>
    <div class="sheet-heading">
      <div>
        <p class="eyebrow">玩法</p>
        <h2>先修路，再接单</h2>
      </div>
      <span class="sheet-stamp">引</span>
    </div>
    <div class="help-block">
      <h3>1. 点路牌，打开路段</h3>
      <p>地图上的「① 山道」到「⑤ 水路」都是路牌。路牌右侧会写「未修」「施工」「已通」或「断路」。点路牌或它下面的山道，就能看到修法与费用。</p>
    </div>
    <div class="help-block">
      <h3>地图太小，就放大看</h3>
      <p>双指捏合或手机上的「＋／－」按钮可以缩放；放大后按住地图拖动。电脑上可用滚轮缩放。点中间的百分比恢复全图，缩放不会改变路线和队伍状态。</p>
    </div>
    <div class="help-block">
      <h3>2. 选修法，正式开工</h3>
      <p>未修路段提供「快修开工」和「稳修开工」。点按钮即扣除路费与粮草，不需要再确认。快修便宜、较早贯通；稳修更慢，但通车后的风险更低。</p>
    </div>
    <div class="help-block">
      <h3>3. 结束今日，工程推进</h3>
      <p>每天只能安排一段路或一座驿站。开工后点「结束第 N 日」，工程才会推进。贯通之后，才能接受通往那边的委托。</p>
    </div>
    <div class="help-block">
      <h3>4. 断路只能抢修或等</h3>
      <p>路上出现红色感叹号，表示断路，没有绕行路线。当天可以抢修一次；不抢修就按日等待自然恢复。已经出发的队伍会停在前一个据点。</p>
    </div>
    <div class="help-block help-block-food">
      <h3>5. 粮草在放行时预占</h3>
      <p>委托上的「X 粮」是队伍走完整条路线的消耗。接单时只定下路线和粮耗；点「结束第 N 日」放行时，系统才为队伍预占粮草，到达目的地后才正式扣除。</p>
      <p>可用粮不足时，排在前面的队伍先走，后面的队伍会留在山门驿候行。上方粮草旁会显示「可用 / 占」，晨报里也会列出库存、在途预占和候行需求。</p>
    </div>
    <div class="help-block">
      <h3>6. 当值人物决定今日侧重点</h3>
      <p>点右上角人物牌可以换人：工首省修路和建站路费，驿丞提高当天下单的赏金，渡娘减少当天下单的粮耗。开工、接单或抢修后，今天的人物锁定到明日。人物还会在特定日子提出驿事，处理时要在钱、粮和信誉之间取舍。</p>
    </div>
    <div class="help-example">第一局照着走：点「① 山道」→「快修开工」→「结束第 1 日」→ 第 2 日接青石城委托。</div>
    <div class="sheet-actions">
      <button class="primary-button" data-action="back">回到今日调度 <span aria-hidden="true">→</span></button>
    </div>
  `;
}

function renderCharacters() {
  const active = activeCharacter(state);
  const roster = Object.values(CHARACTERS);
  elements.sheetContent.innerHTML = `
    <button class="back-button" data-action="back">← 今日调度</button>
    <div class="sheet-heading">
      <div>
        <p class="eyebrow">当值 · 第 ${state.day} 日</p>
        <h2>谁守今日驿路</h2>
      </div>
      <span class="sheet-stamp">${active?.glyph || "人"}</span>
    </div>
    <p class="route-note">每天选一位人物当值。${state.characterLocked ? "今日已经开工、接单或抢修，当值锁定到明日。" : "开工、接单或抢修后，当值会锁定到明日，先想好今天的重点。"}</p>
    <div class="character-roster">
      ${roster
        .map((character) => {
          const unlocked = state.day >= character.unlockDay;
          const isActive = state.characterId === character.id;
          const disabled = !unlocked || isActive || state.characterLocked;
          const buttonLabel = !unlocked
            ? `第 ${character.unlockDay} 日解锁`
            : isActive
              ? "今日当值"
              : state.characterLocked
                ? "今日已锁定"
                : "选为当值";
          return `
            <article class="character-card ${isActive ? "active" : ""} ${unlocked ? "" : "locked"}" style="--character-color:${character.color}">
              <div class="character-portrait" aria-hidden="true"><span>${character.glyph}</span><small>${character.title}</small></div>
              <div class="character-body">
                <div class="character-name-row">
                  <div><small>${character.title}</small><h3>${character.name}</h3></div>
                  ${isActive ? `<span class="character-active-mark">当值中</span>` : ""}
                </div>
                <p class="character-bio">${character.bio}</p>
                <p class="character-quote">“${character.quote}”</p>
                <div class="character-effect">${character.effectText}</div>
                <button class="character-select" data-action="select-character" data-character="${character.id}" ${disabled ? "disabled" : ""}>${buttonLabel}</button>
              </div>
            </article>
          `;
        })
        .join("")}
    </div>
    <div class="sheet-actions">
      <button class="primary-button" data-action="back">回到今日调度 <span aria-hidden="true">→</span></button>
    </div>
  `;
}

function renderOffer(offer) {
  const config = TEAM_TYPES[offer.type];
  const path = pathForDestination(state, offer.destination);
  const character = activeCharacter(state);
  const foodDiscount = offerFoodDiscount(state);
  const reward = offerReward(state, offer.reward);
  const rewardBonus = reward - offer.reward;
  const estimate = path
    ? travelEstimate(state, { ...offer, path, foodDiscount })
    : null;
  const food = foodPlan(state);
  const plannedFood = Math.max(0, food.available - food.waitingNeed);
  const foodShortfall = estimate
    ? Math.max(0, estimate.food - plannedFood)
    : 0;
  const locked = !path;
  return `
    <article class="offer-card ${locked ? "locked" : ""}">
      <div class="offer-top">
        <span class="team-chip" style="--team-color:${config.color}">${config.glyph}</span>
        <div class="offer-title">
          <strong>${offer.title}</strong>
          <span>${config.name} · 去${NODES[offer.destination].name}</span>
        </div>
        <span class="reward">${reward}<small>${rewardBonus ? `当值 +${rewardBonus}` : "路费"}</small></span>
      </div>
      <div class="offer-meta">
        <span>截止第 ${offer.deadline} 日</span>
        <span>${locked ? "路线未通" : `约 ${estimate.days} 日 · ${estimate.food} 粮${foodDiscount ? `（${character.title} -${foodDiscount}）` : ""}`}</span>
        <span>${config.description}</span>
        ${
          foodShortfall
            ? `<span class="offer-supply warning">当前放行粮不足 ${foodShortfall} 粮，接单后会候行。</span>`
            : food.waitingNeed
              ? `<span class="offer-supply">排在已有候行队伍之后，日结时按顺序放行。</span>`
              : ""
        }
      </div>
      <div class="offer-actions">
        ${
          locked
            ? `<button class="ghost-button" disabled>先修通路</button>
               <button class="text-button" data-action="reject-team" data-offer="${offer.id}">推掉</button>`
            : `<button class="small-primary" data-action="accept-team" data-offer="${offer.id}">接单</button>
               <button class="text-button" data-action="reject-team" data-offer="${offer.id}">推掉</button>`
        }
      </div>
    </article>
  `;
}

function renderPendingTeams() {
  const pending = state.teams.filter(
    (team) => team.status === "waiting" || team.status === "traveling",
  );
  if (!pending.length) return "";
  return `
    <div class="section-line"><span>路上的人</span><small>${pending.length} 队</small></div>
    <div class="pending-list">
      ${pending
        .map((team) => {
          const config = TEAM_TYPES[team.type];
          return `<div class="pending-row">
            <span class="team-chip small" style="--team-color:${config.color}">${config.glyph}</span>
            <span>${team.title}</span>
            <small>${team.status === "traveling" ? `第 ${team.arriveDay} 日到` : "等待出发"}</small>
          </div>`;
        })
        .join("")}
    </div>
  `;
}

function renderRoute(route) {
  const routeState = state.routes[route.id];
  const character = activeCharacter(state);
  const quickBase = routeBuildSpec(route, "quick");
  const steadyBase = routeBuildSpec(route, "steady");
  const quick = effectiveBuildCost(state, quickBase);
  const steady = effectiveBuildCost(state, steadyBase);
  const buildDiscount = quickBase.money - quick.money;
  const buildCheck = canBuildRoute(state, route.id);
  const quickAffordable = canAfford(state, quick);
  const steadyAffordable = canAfford(state, steady);
  const station = route.station ? STATIONS[route.station] : null;
  const stationState = station ? state.stations[station.id] : null;
  const stationPenalty =
    station && routeState.status === "built" && stationState.status !== "built";
  const blocked = routeState.blockedDays > 0;
  const totalBuildDays =
    routeState.method && routeState.status === "building"
      ? routeBuildSpec(route, routeState.method).days
      : Math.max(1, routeState.remaining);
  const buildProgress =
    routeState.status === "building"
      ? Math.round(
          ((totalBuildDays - routeState.remaining) / totalBuildDays) * 100,
        )
      : 0;
  const status =
    blocked
      ? `${routeState.lastEvent || "断路"} · 还剩 ${routeState.blockedDays} 日`
      : routeState.status === "building"
        ? `施工中 · ${routeState.remaining} 日`
        : routeState.status === "built"
          ? "可通行"
          : "未修";

  elements.sheetContent.innerHTML = `
    <button class="back-button" data-action="back">← 今日调度</button>
    <div class="sheet-heading">
      <div>
        <p class="eyebrow">${NODES[route.from].name} ↔ ${NODES[route.to].name}</p>
        <h2>${route.order} · ${route.name}</h2>
      </div>
      <span class="status-stamp ${blocked ? "danger" : routeState.status}">${status}</span>
    </div>
    <div class="route-grid">
      <div><span>通行</span><strong>${routeTravelDays(state, route, "merchant")} 日</strong></div>
      <div><span>每队粮耗</span><strong>${routeState.foodPerTeam} 粮</strong></div>
      <div><span>日容量</span><strong>${route.capacity} 队</strong></div>
      <div><span>风险</span><strong>${route.risk}</strong></div>
    </div>
    <p class="route-note">${route.note}</p>
    ${
      stationPenalty
        ? `<p class="route-flag">无站通行：本段 +1 日，夜间不能留宿。</p>`
        : ""
    }
    ${
      blocked
        ? `<div class="alert-card">
             <strong>断路没有绕行</strong>
             <p>队伍会停在上一个据点。抢修会立即恢复；等待则按日倒计时。</p>
             <button class="primary-button compact" data-action="repair-route" data-route="${route.id}" ${state.repairUsed || !canAfford(state, route.repair) ? "disabled" : ""}>
               立即抢修 ${moneyLabel(route.repair)}
             </button>
             <p class="hint-line ${state.repairUsed || !canAfford(state, route.repair) ? "warning" : ""}">
               ${
                 state.repairUsed
                   ? "今日已经抢修过一次，只能等水退。"
                   : !canAfford(state, route.repair)
                     ? `路费或粮草不足，只能等待自然恢复（还剩 ${routeState.blockedDays} 日）。`
                     : "抢修成功后会立刻恢复通行，本日仍可放行队伍。"
               }
             </p>
           </div>`
        : ""
    }
    ${
      routeState.status === "unbuilt"
        ? `<div class="build-intro">
             <strong>这段路还没有修通</strong>
             <p>选下面一种修法。点按钮即开工并扣除资源；今天结束后工程推进 1 日。</p>
             ${buildDiscount > 0 ? `<p class="character-saving">${character.title}${character.name}当值，快修已省 ${buildDiscount} 路费。</p>` : ""}
           </div>
           <div class="build-options">
             <button class="build-card" data-action="build-route" data-route="${route.id}" data-method="quick" ${buildCheck.ok && canAfford(state, quick) ? "" : "disabled"}>
               <span class="build-label">快修开工</span>
               <strong>${moneyLabel(quick)}</strong>
               <small>${quick.days} 日贯通 · 通车后每队多耗 ${quick.foodPerTeam - route.foodPerTeam} 粮</small>
             </button>
             <button class="build-card" data-action="build-route" data-route="${route.id}" data-method="steady" ${buildCheck.ok && canAfford(state, steady) ? "" : "disabled"}>
               <span class="build-label">稳修开工</span>
               <strong>${moneyLabel(steady)}</strong>
               <small>${steady.days} 日贯通 · 通车后风险更低</small>
             </button>
           </div>
           <p class="hint-line ${buildCheck.ok && !quickAffordable && !steadyAffordable ? "warning" : ""}">
             ${
               buildCheck.ok
                 ? quickAffordable || steadyAffordable
                   ? "每天只能安排一项工程。点上方修法即正式开工。"
                   : "路费或可用粮草不足，先接单或等待下一天。"
                 : buildCheck.reason
             }
           </p>`
        : routeState.status === "building"
          ? `<div class="progress-card">
               <span>工程进行中</span>
               <div class="progress-track"><i style="width:${buildProgress}%"></i></div>
               <strong>还剩 ${routeState.remaining} 日</strong>
             </div>
             <p class="progress-copy">工程不会自动推进。结束今日后，施工天数才会减少。</p>`
          : ""
    }
    ${
      station
        ? renderStation(route, station, stationState)
        : `<div class="plain-card"><strong>本段不设驿站</strong><p>队伍按路段本身的时间通过。</p></div>`
    }
    ${renderRouteTeams(route)}
    <div class="sheet-actions route-sheet-actions">
      <button class="primary-button" data-action="end-day">
        ${routeState.status === "building" ? `结束第 ${state.day} 日，推进工程` : `结束第 ${state.day} 日`}
        <span aria-hidden="true">→</span>
      </button>
    </div>
  `;
}

function renderStation(route, station, stationState) {
  const check = canBuildStation(state, station.id);
  const stationCost = effectiveBuildCost(state, station.cost);
  if (stationState.status === "locked") {
    return `<div class="plain-card"><strong>${station.name}</strong><p>先修通${route.name}，驿站位置才会出现。</p></div>`;
  }
  if (stationState.status === "available") {
    return `
      <div class="station-card">
        <div class="station-heading">
          <span class="station-seal">驿</span>
          <div><strong>${station.name}</strong><p>${station.note}</p></div>
        </div>
        <div class="facility-row">
          <span class="facility ${station.facilities.stable ? "on" : "off"}">马槽${station.facilities.stable ? "" : "缺"}</span>
          <span class="facility ${station.facilities.granary ? "on" : "off"}">粮仓${station.facilities.granary ? "" : "缺"}</span>
          <span class="facility ${station.facilities.hearth ? "on" : "off"}">火塘${station.facilities.hearth ? "" : "缺"}</span>
        </div>
        <button class="primary-button compact" data-action="build-station" data-station="${station.id}" ${check.ok && canAfford(state, stationCost) ? "" : "disabled"}>
          建站 ${moneyLabel(stationCost)}
        </button>
        ${check.ok ? "" : `<p class="hint-line">${check.reason}</p>`}
      </div>
    `;
  }
  if (stationState.status === "building") {
    return `<div class="plain-card"><strong>${station.name}施工中</strong><p>还剩 ${stationState.remaining} 日启用。</p></div>`;
  }
  return `
    <div class="station-card lit">
      <div class="station-heading">
        <span class="station-seal">驿</span>
        <div><strong>${station.name}</strong><p>${station.note}</p></div>
      </div>
      <div class="facility-row">
        <span class="facility ${station.facilities.stable ? "on" : "off"}">马槽${station.facilities.stable ? "" : "缺"}</span>
        <span class="facility ${station.facilities.granary ? "on" : "off"}">粮仓${station.facilities.granary ? "" : "缺"}</span>
        <span class="facility ${station.facilities.hearth ? "on" : "off"}">火塘${station.facilities.hearth ? "" : "缺"}</span>
      </div>
      <p class="hint-line">${station.facilities.stable ? "" : "缺马槽：信使换马会排队。"} ${station.facilities.hearth ? "" : "缺火塘：逃难者夜间要等天亮。"}</p>
    </div>
  `;
}

function renderRouteTeams(route) {
  const using = state.teams.filter(
    (team) =>
      team.path?.includes(route.id) &&
      (team.status === "waiting" || team.status === "traveling"),
  );
  if (!using.length) return "";
  return `
    <div class="section-line"><span>会用这段路</span><small>${using.length} 队</small></div>
    <div class="pending-list">
      ${using
        .map((team) => {
          const config = TEAM_TYPES[team.type];
          return `<div class="pending-row">
            <span class="team-chip small" style="--team-color:${config.color}">${config.glyph}</span>
            <span>${team.title}</span>
            <small>${team.status === "traveling" ? `第 ${team.arriveDay} 日到` : "等待放行"}</small>
          </div>`;
        })
        .join("")}
    </div>
  `;
}

function renderNode(node) {
  const reachable = node.id === "gate" || isReachable(state, node.id);
  const routes = Object.values(ROUTES).filter(
    (route) => route.from === node.id || route.to === node.id,
  );
  const teamsHere = state.teams.filter(
    (team) =>
      (team.destination === node.id && team.status === "arrived") ||
      (team.status === "waiting" && node.id === "gate"),
  );
  elements.sheetContent.innerHTML = `
    <button class="back-button" data-action="back">← 今日调度</button>
    <div class="sheet-heading">
      <div>
        <p class="eyebrow">据点</p>
        <h2>${node.name}</h2>
      </div>
      <span class="status-stamp ${reachable ? "built" : "unbuilt"}">${reachable ? "可达" : "未连通"}</span>
    </div>
    <p class="route-note">${node.role}</p>
    <div class="node-route-list">
      ${routes
        .map((route) => {
          const routeState = state.routes[route.id];
          return `<button class="node-route-row" data-action="open-route" data-route="${route.id}">
            <span>${route.order} · ${route.name}</span>
            <small>${routeState.blockedDays > 0 ? "断路" : routeState.status === "built" ? "已通" : routeState.status === "building" ? "施工" : "未修"}</small>
          </button>`;
        })
        .join("")}
    </div>
    ${
      teamsHere.length
        ? `<div class="plain-card"><strong>这里的人</strong><p>${teamsHere.length} 支队伍正在此候行或到达。</p></div>`
        : `<div class="plain-card"><strong>暂无队伍</strong><p>今日的动静都在路上。</p></div>`
    }
  `;
}

function renderReport() {
  if (state.ended) {
    renderRecap();
    return;
  }
  const report = state.lastReport;
  if (!report) {
    view = "brief";
    renderBrief();
    return;
  }
  elements.sheetContent.innerHTML = `
    <div class="sheet-heading">
      <div>
        <p class="eyebrow">日结</p>
        <h2>第 ${report.nextDay} 日晨报</h2>
      </div>
      <span class="sheet-stamp">${report.nextDay}</span>
    </div>
    <div class="report-list">
      ${
        report.entries.length
          ? report.entries
              .map(
                (entry) =>
                  `<div class="report-row ${entry.kind}">
                     <span class="report-dot"></span>
                     <p>${entry.text}</p>
                   </div>`,
              )
              .join("")
          : `<div class="calm-card"><strong>驿路无事</strong><p>今天没有队伍到达，也没有事故发生。</p></div>`
      }
    </div>
    <div class="report-ledger">
      <span>路费 <strong>${state.money}</strong></span>
      <span>粮草 <strong>${state.food}</strong></span>
      <span>信誉 <strong>${state.reputation}</strong></span>
    </div>
    <div class="sheet-actions">
      <button class="primary-button" data-action="continue-day">开始今日调度 <span aria-hidden="true">→</span></button>
    </div>
  `;
}

function renderRecap() {
  const recap = state.lastReport?.recap || {
    money: state.money,
    food: state.food,
    reputation: state.reputation,
    delivered: state.teams.filter((team) => team.status === "arrived").length,
    failed: state.teams.filter((team) => ["failed", "cancelled"].includes(team.status)).length,
    unfinished: state.teams.filter((team) => ["waiting", "traveling"].includes(team.status)).length,
    builtRoutes: Object.keys(ROUTES).filter((id) => state.routes[id].status === "built"),
    builtStations: Object.keys(STATIONS).filter((id) => state.stations[id].status === "built"),
    decisions: state.decisions.slice(-3),
  };
  const assessment = buildAssessment(state);
  const nextCopy = assessment.nextGrade
    ? `再得 ${assessment.nextGrade.gap} 分可升${assessment.nextGrade.label}`
    : "已取得本局最高考成";
  elements.sheetContent.innerHTML = `
    <div class="recap-heading">
      <p class="eyebrow">七日收官</p>
      <div class="recap-title-row">
        <span class="recap-grade-seal">${assessment.seal}</span>
        <div>
          <h2>${assessment.gradeLabel} · ${assessment.gradeTitle}</h2>
          <p>考成 ${assessment.score} / ${assessment.maxScore} · ${nextCopy}</p>
        </div>
      </div>
      <p>县里按到货、信誉与驿路建设写下这一程的考成。</p>
    </div>
    <div class="assessment-lines recap-assessment-lines">
      <div>
        <span>到货 ${assessment.delivered}</span>
        <strong>${assessment.points.delivery}<small> / 10</small></strong>
        <i style="--fill:${(assessment.points.delivery / 10) * 100}%"></i>
      </div>
      <div>
        <span>信誉 ${assessment.reputation}</span>
        <strong>${assessment.points.reputation}<small> / 8</small></strong>
        <i style="--fill:${(assessment.points.reputation / 8) * 100}%"></i>
      </div>
      <div>
        <span>驿路建设</span>
        <strong>${assessment.points.infrastructure}<small> / 8</small></strong>
        <i style="--fill:${(assessment.points.infrastructure / 8) * 100}%"></i>
      </div>
    </div>
    <div class="recap-grid">
      <div><span>到货</span><strong>${recap.delivered}</strong></div>
      <div><span>失约</span><strong>${recap.failed}</strong></div>
      <div><span>未走完</span><strong>${recap.unfinished}</strong></div>
      <div><span>信誉</span><strong>${recap.reputation}</strong></div>
    </div>
    <div class="recap-section">
      <span>修成的路</span>
      <p>${recap.builtRoutes.length ? recap.builtRoutes.map((id) => ROUTES[id].name).join(" · ") : "一条也没修成"}</p>
    </div>
    <div class="recap-section">
      <span>启用的驿站</span>
      <p>${recap.builtStations.length ? recap.builtStations.map((id) => STATIONS[id].name).join(" · ") : "没有驿站"}</p>
    </div>
    <div class="recap-section">
      <span>关键决定</span>
      <ol class="decision-list">
        ${(recap.decisions.length ? recap.decisions : [{ day: "—", text: "还在等第一锹土" }])
          .map((decision) => `<li><b>第 ${decision.day} 日</b> ${decision.text}</li>`)
          .join("")}
      </ol>
    </div>
    ${
      assessment.points.penalty
        ? `<p class="assessment-penalty">考成扣分 ${assessment.points.penalty}：失约 ${assessment.failed} 单，未走完 ${assessment.unfinished} 单。</p>`
        : `<p class="assessment-note">这一程没有失约扣分。</p>`
    }
    <div class="recap-footer">
      <div>结余 <strong>${recap.money}</strong> 路费 · <strong>${recap.food}</strong> 粮</div>
      <button class="primary-button" data-action="restart">再走七日</button>
    </div>
  `;
}

function animateReport(report) {
  if (!report) return;
  const jobs = [
    ...report.departures.slice(0, 2).map((item) => ({ ...item, reverse: true })),
    ...report.arrivals.slice(0, 2).map((item) => ({ ...item, reverse: false })),
  ];
  jobs.forEach((job, index) => {
    window.setTimeout(() => {
      map.animateJourney(job.path, job.type, { reverse: job.reverse, duration: 680 });
    }, index * 120);
  });
}

function resetToNewGame() {
  window.clearTimeout(newGameTimer);
  clearGame();
  const fresh = loadGame(undefined, "shanhai-seven-day-01");
  state = fresh.state;
  selected = { type: "brief" };
  view = "brief";
  persist();
  render();
  showToast("新的一局开始了。");
  elements.sheet.scrollTop = 0;
}

document.addEventListener("click", (event) => {
  const trigger = event.target.closest("[data-action]");
  if (!trigger) return;
  const { action } = trigger.dataset;

  if (!quietClickActions.has(action)) playSound("paper");
  if (action === "toggle-sound") {
    toggleSound();
    renderSoundToggle();
    return;
  }
  if (action === "map-zoom-in") {
    map.zoomBy(1.5);
    playSound("tap");
    return;
  }
  if (action === "map-zoom-out") {
    map.zoomBy(1 / 1.5);
    playSound("tap");
    return;
  }
  if (action === "map-reset-view") {
    map.resetView();
    playSound("tap");
    return;
  }
  if (action === "toggle-map-focus") {
    setMapFocus(!elements.app.classList.contains("is-map-focus"));
    playSound("paper");
    return;
  }
  if (action === "back") {
    selected = { type: "brief" };
    view = "brief";
    render();
    return;
  }
  if (action === "help") {
    view = "help";
    render();
    elements.sheet.scrollTop = 0;
    return;
  }
  if (action === "characters") {
    view = "characters";
    render();
    elements.sheet.scrollTop = 0;
    return;
  }
  if (action === "assessment") {
    view = "assessment";
    render();
    elements.sheet.scrollTop = 0;
    return;
  }
  if (action === "select-character") {
    commit({
      type: "SELECT_CHARACTER",
      characterId: trigger.dataset.character,
    });
    return;
  }
  if (action === "resolve-character-event") {
    commit({
      type: "RESOLVE_CHARACTER_EVENT",
      eventId: trigger.dataset.event,
      choiceId: trigger.dataset.choice,
    });
    return;
  }
  if (action === "open-route") {
    selected = { type: "route", id: trigger.dataset.route };
    view = "route";
    render();
    return;
  }
  if (action === "accept-team") {
    commit({ type: "ACCEPT_TEAM", offerId: trigger.dataset.offer });
    return;
  }
  if (action === "reject-team") {
    commit({ type: "REJECT_TEAM", offerId: trigger.dataset.offer });
    return;
  }
  if (action === "build-route") {
    commit({
      type: "BUILD_ROUTE",
      routeId: trigger.dataset.route,
      method: trigger.dataset.method,
    });
    return;
  }
  if (action === "build-station") {
    commit({ type: "BUILD_STATION", stationId: trigger.dataset.station });
    return;
  }
  if (action === "repair-route") {
    commit({ type: "REPAIR_ROUTE", routeId: trigger.dataset.route });
    return;
  }
  if (action === "end-day") {
    commit({ type: "END_DAY" });
    return;
  }
  if (action === "continue-day") {
    view = "brief";
    selected = { type: "brief" };
    render();
    elements.sheet.scrollTop = 0;
    return;
  }
  if (action === "restart") {
    if (window.confirm("重开七日会清掉这一局的驿路、队伍和账本，确定吗？")) {
      resetToNewGame();
    }
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (elements.app.classList.contains("is-map-focus")) {
    setMapFocus(false);
  }
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") persist();
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

if (loaded.restored) {
  window.setTimeout(() => showToast("已恢复上一局。"), 200);
} else if (loaded.reason === "invalid" || loaded.reason === "corrupt") {
  window.setTimeout(() => showToast("旧存档无法读取，已开新局。"), 200);
}

render();
