import {
  Game,
  FINAL_NIGHT,
  STORY_NIGHTS,
  ITEMS,
  ITEM_ORDER,
  RULES,
  NIGHT_RULES,
  NIGHT_STORY,
  UPGRADES,
  ENDINGS,
  mergeProfile,
} from "./engine.js";
import { figure, icon, itemArt } from "./art.js";
import { Soundscape } from "./audio.js";
import { shareGame, vibrate } from "./platform.js";
import { clearSave, loadSave, saveGame } from "./save.js";
import {
  diagnosticsSummary,
  exportDiagnostics,
  recordEvent,
  telemetryEnabled,
} from "./telemetry.js";

const APP_VERSION = "0.4.0";
const app = document.querySelector("#app");
const view = document.querySelector("#view");
const overlayRoot = document.querySelector("#overlay");
const toastRoot = document.querySelector("#toast");

const loadedSave = loadSave(localStorage);
const game = new Game(loadedSave.profile);
if (loadedSave.version < 2 && game.profile.introSeen) {
  // 旧档玩家已经看过招聘弹窗，不再强制插入新教程。
  game.profile.tutorialVersion = 1;
}
const sound = new Soundscape(game.profile.sound);
const ui = {
  overlay: null,
  orderError: null,
  sceneUid: null,
  toastTimer: null,
  tutorial: null,
  saveNotice: loadedSave.recovered
    ? "存档已从备份恢复。"
    : loadedSave.corrupt
      ? "存档读取失败，已使用默认档案。"
      : "",
};

function save() {
  saveGame(localStorage, game.profile, { appVersion: APP_VERSION });
}

function applySettings() {
  const settings = game.profile.settings;
  document.body.classList.toggle("reduce-motion", settings.reducedMotion);
  document.body.classList.toggle("large-text", settings.largeText);
}

function escapeHTML(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function money(value) {
  const rounded = Math.round(Number(value) || 0);
  return rounded < 0 ? `-¥${Math.abs(rounded)}` : `¥${rounded}`;
}

function pluralItems(items) {
  return items
    .map((id) => {
      const count = items.filter((entry) => entry === id).length;
      return `${ITEMS[id].name}${count > 1 ? ` ×${count}` : ""}`;
    })
    .filter((label, index, list) => list.indexOf(label) === index)
    .join("、");
}

function starsMarkup(count) {
  return `<div class="stars" aria-label="${count} 星">${[0, 1, 2]
    .map(
      (index) =>
        `<span class="star ${index < count ? "is-lit" : ""}">${icon("star")}</span>`,
    )
    .join("")}</div>`;
}

function ruleChip(rule) {
  return `<span class="rule-chip"><b>${rule.no}</b>${rule.short}</span>`;
}

const TUTORIAL_STEPS = {
  plate: {
    index: 1,
    text: "先看车牌。点一下右上角的车牌板，确认这辆车登记过。",
  },
  goods: {
    index: 2,
    text: "记住“槐A·37Q2”。按购物单拿「牛奶」和「公路地图」，多拿一件都不算对。",
  },
  checkout: {
    index: 3,
    text: "东西齐了。点「结账」，把这单递给陈伯。",
  },
  change: {
    index: 4,
    text: "找零要放在柜台上，不要递到客人手里。守则第二条。",
  },
  refuse: {
    index: 5,
    text: "这辆车的车牌看不清。按守则一，点「请他离开」。",
  },
};

function tutorialStep() {
  return ui.tutorial?.active ? ui.tutorial.step : null;
}

function tutorialTarget(name) {
  return tutorialStep() === name ? "is-tutorial-target" : "";
}

function setTutorialStep(step) {
  if (ui.tutorial?.active) {
    ui.tutorial.step = step;
    recordEvent(game.profile, "tutorial_step", { step });
  }
}

function finishTutorial({ skipped = false } = {}) {
  if (!ui.tutorial?.active && !ui.tutorial?.pending) return;
  ui.tutorial = null;
  game.profile.tutorialVersion = 1;
  game.profile.introSeen = true;
  recordEvent(game.profile, "tutorial_finish", { skipped });
  save();
  showToast(skipped ? "已跳过引导，随时可以回值班卡查看守则。" : "引导完成。接下来的夜班，按值班卡来。");
}

function tutorialMarkup() {
  const step = tutorialStep();
  const meta = TUTORIAL_STEPS[step];
  if (!meta) return "";
  return `
    <section class="tutorial-coach" aria-live="polite">
      <div class="tutorial-coach__head">
        <span>新手引导 ${meta.index} / 5</span>
        <button type="button" data-action="tutorial-skip">跳过引导</button>
      </div>
      <p>${meta.text}</p>
    </section>
  `;
}

function hudMarkup() {
  const lamps = Array.from({ length: game.maxComposure }, (_, index) => {
    return `<span class="lamp ${index < game.composure ? "" : "lamp--off"}"></span>`;
  }).join("");
  return `
    <header class="hud">
      <div class="hud__left">
        <span class="hud__night">${game.mode === "endless" ? "加班模式" : `第 ${game.night} 班`}</span>
        <div class="hud__time">${game.timeLabel}</div>
      </div>
      <div class="hud__center">
        <span class="hud__label">冷静</span>
        <div class="composure" aria-label="剩余冷静 ${game.composure}">${lamps}</div>
      </div>
      <div class="hud__right">
        <div class="hud__money">
          <strong>${money(game.earnings)} / ${money(game.target)}</strong>
          <span>${game.mode === "endless" ? "本班流水" : "流水 / 目标"}</span>
        </div>
        <button class="icon-btn" data-action="toggle-sound" aria-label="${game.profile.sound ? "关掉声音" : "打开声音"}">
          ${icon(game.profile.sound ? "sound" : "mute")}
        </button>
        <button class="icon-btn" data-action="open-rules" aria-label="打开值班卡">
          ${icon("book")}
        </button>
      </div>
    </header>
    <div class="rule-strip" aria-label="今晚生效的值班规则">
      ${game.fullRules.map(ruleChip).join("")}
    </div>
  `;
}

function titleArt() {
  return `
    <div class="title-art" aria-hidden="true">
      <div class="title-art__glow"></div>
      <div class="title-art__building">
        <div class="title-art__neon"><strong>末班加油站</strong><small>24H</small></div>
        <div class="title-art__awning"></div>
        <div class="title-art__window">
          <span class="title-art__open">夜间补给</span>
        </div>
        <div class="title-art__door"></div>
        <div class="title-art__pumps" aria-hidden="true">
          <i><b>92</b><span></span></i>
          <i><b>95</b><span></span></i>
        </div>
      </div>
      <div class="title-art__street"></div>
      <div class="title-art__puddle"></div>
      <div class="title-art__rain"></div>
    </div>
  `;
}

function renderTitle() {
  const profile = game.profile;
  const completed = profile.completedNights.length;
  const best = Math.max(0, ...Object.values(profile.bestScores || {}));
  const allDone = completed >= STORY_NIGHTS;
  const actionLabel = allDone ? "再值一夜" : "推门值班";
  const actionSub = allDone ? "八班已结束。顶棚的灯还亮着。" : `从第 ${profile.unlockedNight} 班开始`;

  return `
    <section class="screen title-screen">
      ${titleArt()}
      <div class="title-content">
        <div class="title-lockup">
          <span class="kicker">白鹭坡 · 公路怪谈</span>
          <h1><span>末班</span><strong>加油站</strong></h1>
          <p>看车牌。认油枪。结完最后一单，等天亮。</p>
        </div>

        <div class="title-stats">
          <div class="title-stat">
            <span class="title-stat__label">值过夜班</span>
            <span class="title-stat__value">${completed}<em>/${STORY_NIGHTS}</em></span>
          </div>
          <div class="title-stat">
            <span class="title-stat__label">店铺基金</span>
            <span class="title-stat__value">${money(profile.money)}</span>
          </div>
          <div class="title-stat">
            <span class="title-stat__label">最高评分</span>
            <span class="title-stat__value">${best || "—"}</span>
          </div>
        </div>

        <p class="title-progress">
          结局 ${profile.endingsSeen?.length || 0} / 3
          <span>·</span>
          完美班次 ${profile.perfectNights || 0} / ${STORY_NIGHTS}
        </p>

        <div class="title-actions">
          <button class="btn btn--primary btn--wide" data-action="start-story">
            ${icon("door")}
            <span>${actionLabel}</span>
            <small style="font-weight:500;opacity:.72">${actionSub}</small>
          </button>
          <button class="btn btn--secondary btn--wide" data-action="start-endless">
            ${icon("clock")} 加班模式 · 十位客人
          </button>
        </div>

        <div class="title-foot">
          <button class="text-button" data-action="open-rules">${icon("book")} 值班卡</button>
          <button class="text-button" data-action="open-settings">${icon("gear")} 设置</button>
          <button class="text-button" data-action="open-privacy">${icon("book")} 隐私</button>
          <button class="text-button" data-action="reset-profile">重置档案</button>
        </div>
      </div>
    </section>
  `;
}

function rulesSheetMarkup(ruleIds, options = {}) {
  const rules = ruleIds.map((id) => RULES[id]);
  return `
    <article class="rules-sheet">
      <h3>${options.title || "夜间值班卡"}</h3>
      <p class="rules-sheet__sub">${options.subtitle || "白鹭坡站 · 仅限当班人员翻阅"}</p>
      ${rules
        .map(
          (rule) => `
        <div class="rule-card">
          <div class="rule-card__no">${rule.no}</div>
          <div>
            <h4>${rule.title}</h4>
            <p>${rule.text}</p>
          </div>
        </div>
      `,
        )
        .join("")}
    </article>
  `;
}

function stockPreviewMarkup(stock) {
  return `
    <div class="stock-preview" aria-label="今晚货架">
      ${ITEM_ORDER.map(
        (id) => `
        <div class="stock-cell">
          <span class="stock-cell__art">${itemArt(id)}</span>
          <span class="stock-cell__name">${ITEMS[id].name}</span>
          <span class="stock-cell__count">×${stock[id] ?? 0}</span>
        </div>
      `,
      ).join("")}
    </div>
  `;
}

function upgradeMarkup() {
  if (game.mode !== "story") return "";
  return `
    <div class="section-head">
      <h3>店铺升级</h3>
      <span>花基金 · 永久生效</span>
    </div>
    <div class="upgrade-grid" aria-label="店铺升级">
      ${Object.values(UPGRADES)
        .map((upgrade) => {
          const owned = game.hasUpgrade(upgrade.id);
          const affordable = game.profile.money >= upgrade.cost;
          return `
            <button
              class="upgrade-card ${owned ? "is-owned" : ""}"
              data-action="buy-upgrade"
              data-id="${upgrade.id}"
              ${owned || !affordable ? "disabled" : ""}
              aria-label="${upgrade.name}，${upgrade.desc}，${owned ? "已安装" : `价格 ${money(upgrade.cost)}`}"
            >
              <span class="upgrade-card__top">
                <b>${upgrade.name}</b>
                <span>${owned ? "已安装" : money(upgrade.cost)}</span>
              </span>
              <span class="upgrade-card__desc">${upgrade.desc}</span>
              <span class="upgrade-card__state">${owned ? "本店已拥有" : affordable ? "点击安装" : "基金不足"}</span>
            </button>
          `;
        })
        .join("")}
    </div>
  `;
}

function renderBriefing() {
  const isEndless = game.mode === "endless";
  const nightRules = isEndless
    ? NIGHT_RULES[FINAL_NIGHT]
    : NIGHT_RULES[game.night];
  const story = isEndless
    ? "没完没了的夜班。值班卡还是那五条，只是客人不再按顺序来。"
    : NIGHT_STORY[game.night];
  const wholesale = game.wholesaleCost;
  const allowance = game.allowance;
  const title = isEndless ? "加班" : `第 ${game.night} 班`;
  const time = isEndless ? "03:00" : game.timeLabel;
  const startLabel = isEndless ? "开始加班" : "开门值班";

  return `
    <section class="screen scroll-screen">
      <div class="briefing">
        <div class="briefing__head">
          <span class="kicker">${isEndless ? "ENDLESS SHIFT" : "NIGHT BRIEFING"}</span>
          <h2>${isEndless ? "加班" : `第 <em>${game.night}</em> 班`}</h2>
          <div class="briefing__meta">
            <span>${icon("clock")} ${time} 开门</span>
            <span>${icon("rule")} ${nightRules.length} 条值班规则</span>
            <span>${icon("box")} ${Object.values(game.stock).reduce((a, b) => a + b, 0)} 件货</span>
          </div>
        </div>

        <p class="briefing__story">${story}</p>

        <div class="section-head">
          <h3>今晚生效</h3>
          <span>${isEndless ? "全五条" : "逐页解锁"}</span>
        </div>
        ${rulesSheetMarkup(nightRules, {
          title: isEndless ? "旧值班卡 · 加班版" : "夜间值班卡",
          subtitle: isEndless ? "规则没有增加，客人会自己找上门" : "白鹭坡站 · 仅限当班人员翻阅",
        })}

        <div class="section-head">
          <h3>今晚货架</h3>
          <span>卖一件，少一件</span>
        </div>
        ${stockPreviewMarkup(game.stock)}

        <div class="ledger">
          <div class="ledger__cell">
            <span>进货成本</span>
            <strong>${money(wholesale)}</strong>
          </div>
          <div class="ledger__cell">
            <span>夜间补贴</span>
            <strong>${money(allowance)}</strong>
          </div>
          <div class="ledger__cell">
            <span>流水目标</span>
            <strong>${money(game.target)}</strong>
          </div>
          <div class="ledger__cell">
            <span>店铺基金</span>
            <strong>${money(game.profile.money)}</strong>
          </div>
        </div>

        ${upgradeMarkup()}

        ${
          !isEndless && game.night === 1
            ? `
          <div class="observe-list">
            <span class="observe-item">车牌是否清楚</span>
            <span class="observe-item">车辆停在几号枪</span>
            <span class="observe-item">商品是否玻璃瓶</span>
            <span class="observe-item">柜台上的时间</span>
          </div>
        `
            : ""
        }

        <div class="briefing__actions" style="margin-top:14px">
          <button class="btn btn--primary btn--wide" data-action="begin-shift">
            ${icon("door")} ${startLabel}
          </button>
          <div class="summary__minor">
            <button class="btn btn--quiet" data-action="open-rules">${icon("book")} 查看值班卡</button>
            <button class="btn btn--quiet" data-action="quit-title">${icon("home")} 回到门口</button>
          </div>
        </div>
      </div>
    </section>
  `;
}

function plateMarkup(customer) {
  const readable = customer?.traits?.plateReadable !== false;
  const plate = readable ? customer?.plate || "未登记" : "看不清";
  const highlight = tutorialTarget("plate");
  return `
    <div
      class="plate-board ${readable ? "" : "plate-board--blocked"} ${highlight}"
      ${highlight ? 'data-action="tutorial-plate" role="button" tabindex="0"' : ""}
      aria-label="车牌 ${plate}${highlight ? "，点一下查看" : ""}"
    >
      <span>车牌 / PLATE</span>
      <strong>${escapeHTML(plate)}</strong>
      <i>${readable ? "可辨认" : "被泥遮住"}</i>
    </div>
  `;
}

function clueStripMarkup(customer) {
  const t = customer?.traits || {};
  return `
    <div class="clue-strip" aria-label="车辆线索">
      <span class="${t.headlights ? "clue--bad" : ""}">大灯 ${t.headlights ? "亮着" : "已灭"}</span>
      <span class="${t.ticket === "handwritten" ? "clue--bad" : ""}">小票 ${t.ticket === "handwritten" ? "手写" : "打印"}</span>
      <span class="${t.trunkOpen ? "clue--bad" : ""}">后备箱 ${t.trunkOpen ? "开着" : "关好"}</span>
      <span class="${t.radio ? "clue--bad" : ""}">广播 ${t.radio ? "念名字" : "静音"}</span>
    </div>
  `;
}

function sceneMarkup(customer, animate) {
  const hasShadow = customer?.traits?.shadow !== false;
  return `
    <section class="scene" aria-label="加油站夜间收银台">
      <div class="scene__wall"></div>
      <div class="scene__lamp"></div>
      <div class="scene__window">
        <div class="scene__pumps-outside" aria-hidden="true"><i>92</i><i>95</i></div>
      </div>
      <div class="scene__floor"></div>
      <div class="scene__shelves" aria-hidden="true">
        <div class="shelf-row"><span></span><span></span><span></span><span></span><span></span><span></span></div>
        <div class="shelf-row"><span></span><span></span><span></span><span></span><span></span><span></span><span></span></div>
        <div class="shelf-row"><span></span><span></span><span></span><span></span><span></span></div>
      </div>
      ${plateMarkup(customer)}
      ${clueStripMarkup(customer)}
      <div class="scene__customer ${animate ? "scene__customer--enter" : ""}">
        ${figure(customer)}
      </div>
      ${hasShadow ? '<div class="scene__cast-shadow" aria-hidden="true"></div>' : ""}
      <div class="scene__counter"></div>
      <div class="register" aria-hidden="true"></div>
      <div class="scene__tag">${game.timeLabel} · 顶棚灯还亮着</div>
      <div class="scene__rain"></div>
      <div class="scene__vignette"></div>
    </section>
  `;
}

function orderMarkup(customer) {
  const error =
    ui.orderError && ui.orderError.uid === customer.uid ? ui.orderError.text : "";
  return `
    <section class="order">
      <div class="order__top">
        <span class="order__who">夜班客人 · 请先观察</span>
        <span class="order__time">商品合计 ${money(game.currentTotal)}</span>
      </div>
      <p class="order__line">“${escapeHTML(customer.line)}”</p>
      <div class="order__items">
        <span class="order__item">要：${pluralItems(customer.order)}</span>
        ${error ? `<span class="order__error">${escapeHTML(error)}</span>` : ""}
      </div>
    </section>
  `;
}

function itemCardMarkup(id) {
  const item = ITEMS[id];
  const stock = game.stock[id] ?? 0;
  const selected = game.bag.includes(id);
  const out = stock <= 0;
  const highlight =
    tutorialTarget("goods") && (id === "milk" || id === "paper")
      ? "is-tutorial-target"
      : "";
  return `
    <button
      class="item ${selected ? "is-selected" : ""} ${out ? "is-out" : ""} ${highlight}"
      data-action="toggle-item"
      data-id="${id}"
      aria-pressed="${selected}"
      ${out ? "disabled" : ""}
      aria-label="${item.name}，库存 ${stock}，售价 ${money(item.price)}"
    >
      <span class="item__stock">×${stock}</span>
      <span class="item__price">${money(item.price)}</span>
      <span class="item__art">${itemArt(id)}</span>
      <span class="item__name"><b>${item.name}</b></span>
    </button>
  `;
}

function bagMarkup() {
  if (!game.bag.length) {
    return `<span class="bag-empty">还没拿东西。按客人的购物单拿货。</span>`;
  }
  const counts = {};
  for (const id of game.bag) counts[id] = (counts[id] || 0) + 1;
  return Object.entries(counts)
    .map(
      ([id, count]) =>
        `<span class="bag-pill">${ITEMS[id].name}${count > 1 ? ` ×${count}` : ""}</span>`,
    )
    .join("");
}

function renderShift() {
  const customer = game.current;
  if (!customer) {
    game.startNight(game.night || 1);
  }
  const active = game.current;
  const animate = ui.sceneUid !== active.uid;
  if (animate) ui.sceneUid = active.uid;

  return `
    <section class="screen">
      ${hudMarkup()}
      ${tutorialMarkup()}
      ${sceneMarkup(active, animate)}
      ${orderMarkup(active)}
      <section class="shelf-panel">
        <div class="panel-head">
          <span class="panel-title">货架</span>
          <span class="panel-sub">${game.stockValue} 件剩余 · 最多拿 4 件</span>
        </div>
        <div class="items-grid">
          ${ITEM_ORDER.map(itemCardMarkup).join("")}
        </div>
      </section>
      <section class="checkout">
        <div class="bag-row">
          <span class="bag-label">袋中</span>
          ${bagMarkup()}
          ${
            game.bag.length
              ? `<button class="bag-clear" data-action="clear-bag">清空</button>`
              : ""
          }
        </div>
        <div class="checkout__actions">
          <button class="btn btn--primary ${tutorialTarget("checkout")}" data-action="serve" ${game.bag.length ? "" : "disabled"}>
            ${icon("coin")} 结账
          </button>
          <button class="btn btn--danger ${tutorialTarget("refuse")}" data-action="refuse">
            ${icon("cross")} 请他离开
          </button>
        </div>
      </section>
    </section>
  `;
}

function receiptMarkup(summary) {
  return `
    <div class="receipt">
      <div class="receipt__row"><span>商品销售</span><strong>${money(summary.sales)}</strong></div>
      <div class="receipt__row"><span>小费</span><strong>${money(summary.tips)}</strong></div>
      <div class="receipt__row"><span>进货成本</span><strong>${money(-summary.wholesaleCost)}</strong></div>
      <div class="receipt__row"><span>夜班补贴</span><strong>${money(summary.allowance)}</strong></div>
      <div class="receipt__row"><span>流水目标</span><strong>${money(summary.target)} · 已达标</strong></div>
      <div class="receipt__row receipt__row--total"><span>本夜净利</span><strong>${money(summary.netProfit)}</strong></div>
      <p class="receipt__note">${summary.note || "值班卡还在。天快亮了。"}</p>
    </div>
  `;
}

function renderNightEnd() {
  const summary = game.getSummary();
  const nextLabel = game.night < FINAL_NIGHT ? "下一班" : "看完结局";
  return `
    <section class="screen scroll-screen">
      <div class="summary">
        <span class="summary__eyebrow">SHIFT COMPLETE · ${game.night === FINAL_NIGHT ? "LAST SHIFT" : "SHIFT " + game.night}</span>
        <h2>${game.night === FINAL_NIGHT ? "最后一班，天快亮了" : "本班交班"}</h2>
        <p class="summary__sub">${summary.mistakes === 0 ? "一条守则都没破，流水也过了线。" : `犯了 ${summary.mistakes} 次错，流水还是过了线。`}</p>
        ${starsMarkup(summary.stars)}
        <div class="summary__score">
          <strong>${summary.score}</strong>
          <span>本夜评分</span>
        </div>
        ${receiptMarkup(summary)}
        <div class="summary__actions">
          <button class="btn btn--primary btn--wide" data-action="advance">${icon("arrow")} ${nextLabel}</button>
          <button class="btn btn--secondary btn--wide" data-action="share">${icon("share")} 分享这张小票</button>
          <div class="summary__minor">
            <button class="btn btn--quiet" data-action="retry">${icon("refresh")} 再值一次</button>
            <button class="btn btn--quiet" data-action="quit-title">${icon("home")} 回到门口</button>
          </div>
        </div>
      </div>
    </section>
  `;
}

function renderFailed() {
  const summary = game.getSummary();
  const targetFail = game.failReason === "target";
  return `
    <section class="screen scroll-screen">
      <div class="summary">
        <span class="summary__eyebrow">SHIFT INTERRUPTED</span>
        <h2>${game.mode === "endless" ? "加班结束" : targetFail ? "流水没凑够" : "灯灭了"}</h2>
        <p class="summary__sub">${
          game.mode === "endless"
            ? `这班加到 ${summary.correct} 单。`
            : targetFail
              ? `还差 ${money(summary.shortfall)}。店长把卷帘门拉下了一半。`
              : "冷静用完了。门外还有声音。"
        }</p>
        <div class="summary__score">
          <strong>${summary.score}</strong>
          <span>${game.mode === "endless" ? "本班评分" : "中断评分"}</span>
        </div>
        <div class="receipt">
          <div class="receipt__row"><span>正确接待</span><strong>${summary.correct}</strong></div>
          <div class="receipt__row"><span>失误</span><strong>${summary.mistakes}</strong></div>
          <div class="receipt__row"><span>本夜流水</span><strong>${money(summary.earnings)}</strong></div>
          ${
            game.mode === "endless"
              ? ""
              : `<div class="receipt__row"><span>流水目标</span><strong>${money(summary.target)}</strong></div>
                 ${targetFail ? `<div class="receipt__row receipt__row--total"><span>缺口</span><strong>${money(summary.shortfall)}</strong></div>` : ""}`
          }
          <p class="receipt__note">${
            targetFail
              ? "“守则保你活到天亮，房租保你明天还能开门。”"
              : "“守则不是用来害怕客人的。”"
          }</p>
        </div>
        <div class="summary__actions">
          <button class="btn btn--primary btn--wide" data-action="retry">${icon("refresh")} 重新开门</button>
          <button class="btn btn--secondary btn--wide" data-action="open-rules">${icon("book")} 再翻一遍手册</button>
          <button class="btn btn--quiet btn--wide" data-action="quit-title">${icon("home")} 回到门口</button>
        </div>
      </div>
    </section>
  `;
}

function renderEnding() {
  const notes = game.profile.notes;
  const ending =
    ENDINGS[game.endingId || game.profile.lastEnding] || ENDINGS.rain;
  const seen = game.profile.endingsSeen?.length || 1;
  return `
    <section class="screen scroll-screen">
      <div class="summary">
        <span class="summary__eyebrow">EIGHT SHIFTS · END · ${seen} / 3</span>
        <h2>${ending.title}</h2>
        <p class="summary__sub">${ending.sub}</p>
        <div class="receipt">
          <div class="receipt__row"><span>值完的班次</span><strong>${game.profile.completedNights.length} / ${STORY_NIGHTS}</strong></div>
          <div class="receipt__row"><span>完美班次</span><strong>${game.profile.perfectNights} / ${STORY_NIGHTS}</strong></div>
          <div class="receipt__row"><span>店铺基金</span><strong>${money(game.profile.money)}</strong></div>
          <div class="receipt__row"><span>累计净利</span><strong>${money(game.profile.totalProfit)}</strong></div>
          <p class="receipt__note">${ending.note}</p>
        </div>
        <div class="rules-sheet" style="margin-top:0">
          <h3>值班卡背面</h3>
          <p class="rules-sheet__sub">你留下的三张便签</p>
          ${notes
            .map(
              (note, index) =>
                `<div class="rule-card"><div class="rule-card__no">${["一", "二", "三"][index] || "·"}</div><div><p>${note}</p></div></div>`,
            )
            .join("")}
        </div>
        <div class="summary__actions">
          <button class="btn btn--primary btn--wide" data-action="share">${icon("share")} 把这一夜分享出去</button>
          <button class="btn btn--secondary btn--wide" data-action="replay">${icon("refresh")} 再值一夜</button>
          <button class="btn btn--quiet btn--wide" data-action="quit-title">${icon("home")} 回到门口</button>
        </div>
      </div>
    </section>
  `;
}

function renderEndlessEnd() {
  const summary = game.getSummary();
  return `
    <section class="screen scroll-screen">
      <div class="summary">
        <span class="summary__eyebrow">OVERTIME COMPLETE</span>
        <h2>天亮了，班还没下</h2>
        <p class="summary__sub">你接待了 ${summary.correct} 位客人，失误 ${summary.mistakes} 次。</p>
        <div class="summary__score">
          <strong>${summary.score}</strong>
          <span>本次加班评分</span>
        </div>
        <div class="receipt">
          <div class="receipt__row"><span>本班流水</span><strong>${money(summary.earnings)}</strong></div>
          <div class="receipt__row"><span>历史最佳</span><strong>${summary.best}</strong></div>
          <p class="receipt__note">“加班没有守则。只有你还记得的那几条。”</p>
        </div>
        <div class="summary__actions">
          <button class="btn btn--primary btn--wide" data-action="retry">${icon("refresh")} 再加班一次</button>
          <button class="btn btn--secondary btn--wide" data-action="share">${icon("share")} 分享加班成绩</button>
          <button class="btn btn--quiet btn--wide" data-action="quit-title">${icon("home")} 回到门口</button>
        </div>
      </div>
    </section>
  `;
}

function renderResultModal() {
  const result = game.lastResult;
  if (!result) return "";
  const bad = result.kind === "violation";
  const rule = result.ruleId ? RULES[result.ruleId] : null;
  const nextLabel =
    game.composure <= 0
      ? "查看结果"
      : game.isLastCustomer
        ? "打烊结算"
        : "下一位";
  return `
    <div class="overlay" role="dialog" aria-modal="true" aria-labelledby="result-title">
      <div class="modal">
        <div class="result-hero ${bad ? "result-hero--bad" : ""}">
          <span class="result-hero__seal">${icon(bad ? "cross" : "check")}</span>
          <h2 id="result-title">${escapeHTML(result.title)}</h2>
          <p>${escapeHTML(result.message)}</p>
          <div class="result-facts">
            ${result.coins ? `<span class="fact">入账 <strong>${money(result.coins)}</strong></span>` : ""}
            ${bad ? `<span class="fact fact--bad">冷静 <strong>-1</strong></span>` : ""}
            <span class="fact">客人 <strong>${escapeHTML(game.current?.name || "—")}</strong></span>
          </div>
          ${
            rule
              ? `<p class="rule-ticket">第${rule.no}条 · ${rule.title}：${rule.text}</p>`
              : ""
          }
        </div>
        <div class="modal__actions">
          <button class="btn btn--primary btn--wide" data-action="next-customer">${icon("arrow")} ${nextLabel}</button>
        </div>
      </div>
    </div>
  `;
}

function renderChangeModal() {
  const change = game.pendingChange;
  if (!change) return "";
  return `
    <div class="overlay" role="dialog" aria-modal="true" aria-labelledby="change-title">
      <div class="modal">
        <div class="modal__head">
          <div>
            <span class="kicker">CHANGE</span>
            <h2 id="change-title">找零</h2>
          </div>
          <span class="modal__close" aria-hidden="true">${icon("coin")}</span>
        </div>
        <p class="modal__lead">客人把钱递过来。商品合计与找零如下。</p>
        <div class="change-illustration" aria-hidden="true"></div>
        <div class="change-box">
          <div class="change-figure">
            <span>商品</span>
            <strong>${money(change.total)}</strong>
          </div>
          <div class="change-figure">
            <span>客人递来</span>
            <strong>${money(change.tender)}</strong>
          </div>
        </div>
        <div class="receipt" style="margin-bottom:0">
          <div class="receipt__row receipt__row--total">
            <span>应找</span>
            <strong>${money(change.change)}</strong>
          </div>
        </div>
        ${
          tutorialStep() === "change"
            ? `<p class="tutorial-inline">新手提示：找零放柜台，守则第二条。</p>`
            : ""
        }
        <div class="modal__actions">
          <button class="btn btn--primary btn--wide ${tutorialTarget("change")}" data-action="resolve-change" data-placement="counter">
            ${icon("coin")} 放在柜台上
          </button>
          <button class="btn btn--danger btn--wide" data-action="resolve-change" data-placement="hand">
            递到客人手里
          </button>
          <button class="btn btn--quiet btn--wide" data-action="cancel-change">再看看袋里的商品</button>
        </div>
      </div>
    </div>
  `;
}

function renderRulebookModal() {
  const activeIds = game.rules.length
    ? game.rules
    : NIGHT_RULES[game.profile.unlockedNight] || NIGHT_RULES[1];
  const active = activeIds.map((id) => RULES[id]);
  const locked = Object.values(RULES).filter((rule) => !activeIds.includes(rule.id));
  return `
    <div class="overlay" role="dialog" aria-modal="true" aria-labelledby="rulebook-title">
      <div class="modal modal--paper">
        <div class="modal__head">
          <div>
            <span class="kicker" style="color:#9b4f34">EMPLOYEE MANUAL</span>
            <h2 id="rulebook-title">夜间值班卡</h2>
          </div>
          <button class="modal__close" data-action="close-overlay" aria-label="合上手册">${icon("cross")}</button>
        </div>
        <p class="modal__lead">${game.mode === "endless" ? "加班时，五条守则全部生效。" : "守则逐夜增加。别把昨天的经验当成今天的规矩。"}</p>
        <div class="rulebook-list">
          ${active
            .map(
              (rule) => `
            <article class="rulebook-item">
              <div class="rulebook-item__no">${rule.no}</div>
              <div>
                <h3>${rule.title}</h3>
                <p>${rule.text}</p>
              </div>
            </article>
          `,
            )
            .join("")}
          ${locked
            .map(
              (rule) => `
            <article class="rulebook-item is-locked">
              <div class="rulebook-item__no">?</div>
              <div>
                <h3>第 ${rule.no} 页</h3>
                <p>纸页被水浸湿了，还看不清。</p>
              </div>
            </article>
          `,
            )
            .join("")}
        </div>
        <div class="observe-list">
          <span class="observe-item">车牌</span>
          <span class="observe-item">油枪编号</span>
          <span class="observe-item">进站次数</span>
          <span class="observe-item">时间与玻璃瓶</span>
        </div>
        <div class="modal__actions">
          <button class="btn btn--primary btn--wide" data-action="close-overlay">${icon("check")} 记住了</button>
        </div>
      </div>
    </div>
  `;
}

function renderIntroModal() {
  return `
    <div class="overlay" role="dialog" aria-modal="true" aria-labelledby="intro-title">
      <div class="modal">
        <div class="modal__head">
          <div>
            <span class="kicker">NEW EMPLOYEE</span>
            <h2 id="intro-title">夜间招聘</h2>
          </div>
          <span class="modal__close" aria-hidden="true">${icon("book")}</span>
        </div>
        <div class="intro-sheet">
          <p>“白鹭坡加油站，夜间值守，包一份冷掉的宵夜。”</p>
          <p>你推门进去时，上一班站员只留下一张卷边的值班卡，和一句话：</p>
          <p><strong>“司机可以不是人。车牌必须是。”</strong></p>
          <p>收银机下面压着一张便签：<br />“看车牌。认油枪。找零放柜台。”</p>
        </div>
        <div class="modal__actions">
          <button class="btn btn--primary btn--wide" data-action="intro-go">${icon("door")} 接过值班卡，开始值守</button>
          <button class="btn btn--quiet btn--wide" data-action="close-overlay">先不进去</button>
        </div>
      </div>
    </div>
  `;
}

function renderPrivacyModal() {
  const firstRun = ui.overlay?.firstRun === true;
  return `
    <div class="overlay" role="dialog" aria-modal="true" aria-labelledby="privacy-title">
      <div class="modal">
        <div class="modal__head">
          <div>
            <span class="kicker">PRIVACY</span>
            <h2 id="privacy-title">隐私与数据</h2>
          </div>
          ${
            firstRun
              ? ""
              : `<button class="modal__close" data-action="close-overlay" aria-label="关闭">${icon("cross")}</button>`
          }
        </div>
        <p class="modal__lead">这一版只在本机保存游戏进度和设置，不联网上报。</p>
        <ul class="privacy-points">
          <li>保存：班次进度、评分、基金、设置、引导状态。</li>
          <li>可选：本机诊断事件，最多 80 条，用于定位卡关和报错。</li>
          <li>不收集：姓名、手机号、位置、通讯录、广告标识。</li>
          <li>不接入：广告、第三方统计或崩溃上报 SDK。</li>
        </ul>
        <p class="settings-note">
          完整说明见
          <a href="./privacy.html" target="_blank" rel="noopener">《隐私政策》</a>。
        </p>
        <div class="modal__actions">
          <button class="btn btn--primary btn--wide" data-action="privacy-accept">
            ${icon("check")} 同意并启用本机诊断
          </button>
          <button class="btn btn--quiet btn--wide" data-action="privacy-local">
            不同意，仅本地游玩
          </button>
        </div>
      </div>
    </div>
  `;
}

function settingRow({ action, key, name, desc, on, disabled = false }) {
  return `
    <button
      class="setting-row"
      data-action="${action}"
      ${key ? `data-key="${key}"` : ""}
      ${disabled ? "disabled" : ""}
      aria-pressed="${on ? "true" : "false"}"
    >
      <span class="setting-row__text"><b>${name}</b><small>${desc}</small></span>
      <span class="switch ${on ? "is-on" : ""}" aria-hidden="true"></span>
    </button>
  `;
}

function renderSettingsModal() {
  const profile = game.profile;
  const summary = diagnosticsSummary(profile);
  return `
    <div class="overlay" role="dialog" aria-modal="true" aria-labelledby="settings-title">
      <div class="modal">
        <div class="modal__head">
          <div>
            <span class="kicker">SETTINGS</span>
            <h2 id="settings-title">设置</h2>
          </div>
          <button class="modal__close" data-action="close-overlay" aria-label="关闭设置">${icon("cross")}</button>
        </div>
        <div class="settings-list">
          ${settingRow({
            action: "toggle-setting",
            key: "sound",
            name: "声音",
            desc: "合成音效与环境声",
            on: profile.sound,
          })}
          ${settingRow({
            action: "toggle-setting",
            key: "vibration",
            name: "震动",
            desc: "结账成功和失误时的短震动",
            on: profile.settings.vibration,
          })}
          ${settingRow({
            action: "toggle-setting",
            key: "reducedMotion",
            name: "减少动态效果",
            desc: "关闭入场和脉冲动画",
            on: profile.settings.reducedMotion,
          })}
          ${settingRow({
            action: "toggle-setting",
            key: "largeText",
            name: "大字号",
            desc: "放大对白、规则和按钮文字",
            on: profile.settings.largeText,
          })}
          ${settingRow({
            action: "toggle-setting",
            key: "diagnostics",
            name: "本机诊断",
            desc: telemetryEnabled(profile)
              ? `已记录 ${summary.total} 条，仅保存在本机`
              : "需先在隐私提示中同意",
            on: telemetryEnabled(profile),
            disabled: !profile.privacyAcceptedAt,
          })}
        </div>
        <div class="ending-gallery" aria-label="结局图鉴">
          ${Object.values(ENDINGS)
            .map((ending) => {
              const seen = profile.endingsSeen?.includes(ending.id);
              return `
                <article class="ending-card ${seen ? "is-seen" : "is-locked"}">
                  <b>${seen ? ending.title : "？？？"}</b>
                  <small>${seen ? ending.sub : "尚未抵达"}</small>
                </article>
              `;
            })
            .join("")}
        </div>
        <p class="settings-note">
          <a href="./privacy.html" target="_blank" rel="noopener">查看隐私政策</a>
          · 版本 ${APP_VERSION}
        </p>
        <div class="modal__actions">
          <button class="btn btn--secondary btn--wide" data-action="export-diagnostics">
            ${icon("share")} 复制诊断信息
          </button>
          <button class="btn btn--danger btn--wide" data-action="reset-profile">
            ${icon("refresh")} 清除全部数据
          </button>
          <button class="btn btn--quiet btn--wide" data-action="close-overlay">关闭</button>
        </div>
      </div>
    </div>
  `;
}

function renderConfirmReset() {
  return `
    <div class="overlay" role="dialog" aria-modal="true" aria-labelledby="reset-title">
      <div class="modal">
        <div class="modal__head">
          <div>
            <span class="kicker">RESET</span>
            <h2 id="reset-title">重置档案</h2>
          </div>
          <button class="modal__close" data-action="close-overlay" aria-label="取消重置">${icon("cross")}</button>
        </div>
        <p class="confirm-warning">这会清除八班进度、值班便签、店铺基金、设置和本机诊断。上一班站员不会记得你。</p>
        <div class="modal__actions">
          <button class="btn btn--danger btn--wide" data-action="confirm-reset">确认重置</button>
          <button class="btn btn--quiet btn--wide" data-action="close-overlay">算了</button>
        </div>
      </div>
    </div>
  `;
}

function renderOverlay() {
  if (ui.overlay?.type === "rulebook") return renderRulebookModal();
  if (ui.overlay?.type === "intro") return renderIntroModal();
  if (ui.overlay?.type === "privacy") return renderPrivacyModal();
  if (ui.overlay?.type === "settings") return renderSettingsModal();
  if (ui.overlay?.type === "reset") return renderConfirmReset();
  if (game.phase === "feedback") return renderResultModal();
  if (game.phase === "change") return renderChangeModal();
  return "";
}

function screenMarkup() {
  if (game.phase === "title") return renderTitle();
  if (game.phase === "briefing") return renderBriefing();
  if (game.phase === "shift" || game.phase === "feedback" || game.phase === "change") {
    return renderShift();
  }
  if (game.phase === "nightEnd") return renderNightEnd();
  if (game.phase === "failed") return renderFailed();
  if (game.phase === "ending") return renderEnding();
  if (game.phase === "endlessEnd") return renderEndlessEnd();
  return renderTitle();
}

function render() {
  const previousScroll =
    view.querySelector(".scroll-screen")?.scrollTop || 0;
  app.dataset.phase = game.phase;
  view.innerHTML = screenMarkup();
  if (previousScroll) {
    requestAnimationFrame(() => {
      const nextScroll = view.querySelector(".scroll-screen");
      if (nextScroll) nextScroll.scrollTop = previousScroll;
    });
  }
  const overlay = renderOverlay();
  overlayRoot.innerHTML = overlay;
  overlayRoot.classList.toggle("is-hidden", !overlay);
  if (overlay) {
    requestAnimationFrame(() => {
      const focusTarget = overlayRoot.querySelector("button");
      focusTarget?.focus({ preventScroll: true });
    });
  }
}

function showToast(message) {
  toastRoot.textContent = message;
  toastRoot.classList.add("is-show");
  window.clearTimeout(ui.toastTimer);
  ui.toastTimer = window.setTimeout(() => {
    toastRoot.classList.remove("is-show");
  }, 2300);
}

function downloadDiagnostics(text) {
  const blob = new Blob([text], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "last-stop-fuel-diagnostics.json";
  link.click();
  URL.revokeObjectURL(url);
  showToast("诊断文件已下载。");
}

function copyDiagnostics(text) {
  if (!navigator.clipboard?.writeText) {
    downloadDiagnostics(text);
    return;
  }
  navigator.clipboard.writeText(text).then(
    () => showToast("诊断信息已复制，可粘贴到反馈里。"),
    () => downloadDiagnostics(text),
  );
}

function startStory() {
  const night =
    game.profile.completedNights.length >= STORY_NIGHTS
      ? 1
      : game.profile.unlockedNight > FINAL_NIGHT
        ? 1
        : game.profile.unlockedNight;
  if (!game.profile.introSeen) {
    ui.overlay = { type: "intro" };
    sound.page();
    render();
    return;
  }
  game.startNight(night);
  recordEvent(game.profile, "story_start", { night });
  ui.overlay = null;
  ui.orderError = null;
  ui.sceneUid = null;
  ui.tutorial = null;
  sound.door();
  render();
}

function startEndless() {
  game.startEndless(Date.now());
  ui.overlay = null;
  ui.orderError = null;
  ui.sceneUid = null;
  ui.tutorial = null;
  sound.door();
  render();
}

function afterResult(result) {
  recordEvent(game.profile, "customer_result", {
    kind: result?.kind || "unknown",
    ruleId: result?.ruleId || null,
    night: game.night,
  });
  if (result?.kind === "success") {
    sound.success();
    if (result.coins) window.setTimeout(() => sound.coin(), 220);
    if (game.profile.settings.vibration) vibrate(12);
  } else {
    sound.error();
    if (game.profile.settings.vibration) vibrate([18, 28, 18]);
  }
  render();
}

async function shareCurrent() {
  recordEvent(game.profile, "share", {
    phase: game.phase,
    night: game.night,
  });
  const summary = game.getSummary();
  const note = summary.note || "顶棚灯下，车牌比脸更清楚。";
  const title = "末班加油站";
  const text =
    game.phase === "title"
      ? "看车牌，认油枪。来末班加油站值一夜班。"
      : `我在《末班加油站》${game.mode === "endless" ? "加班模式" : `第 ${summary.night} 班`}拿到 ${summary.score} 分，${summary.mistakes === 0 ? "一张值班卡都没破" : `犯了 ${summary.mistakes} 次错`}。${
          summary.target > 0
            ? `流水 ${money(summary.earnings)} / 目标 ${money(summary.target)}。`
            : ""
        }${note}`;
  const result = await shareGame({
    title,
    text,
    url: window.location.href,
    query: "from=share",
  });
  if (result.mode === "clipboard") {
    showToast("分享文案已复制。");
  } else if (result.ok) {
    showToast("分享面板已打开。");
  } else if (result.mode === "cancelled") {
    showToast("分享已取消。");
  } else {
    showToast("当前浏览器不支持自动分享，地址栏里就是入口。");
  }
}

function handleAction(target) {
  const action = target.dataset.action;
  if (!action) return;
  sound.init();

  if (action === "start-story") {
    startStory();
    return;
  }
  if (action === "start-endless") {
    startEndless();
    return;
  }
  if (action === "buy-upgrade") {
    const result = game.buyUpgrade(target.dataset.id);
    if (result.ok) {
      save();
      sound.coin();
      showToast(`已安装：${result.upgrade.name}`);
    } else if (result.reason === "money") {
      showToast("店铺基金不够。先值完这一夜。");
      sound.error();
    } else if (result.reason === "owned") {
      showToast("这个升级已经装好了。");
    } else {
      showToast("现在不能安装升级。");
      sound.error();
    }
    render();
    return;
  }
  if (action === "begin-shift") {
    game.beginShift();
    recordEvent(game.profile, "shift_begin", {
      night: game.night,
      mode: game.mode,
    });
    ui.orderError = null;
    if (
      game.mode === "story" &&
      game.night === 1 &&
      game.profile.tutorialVersion < 1
    ) {
      ui.tutorial = { active: true, step: "plate" };
      recordEvent(game.profile, "tutorial_start");
    }
    sound.door();
    render();
    return;
  }
  if (action === "toggle-item") {
    const id = target.dataset.id;
    if (tutorialStep() === "plate") {
      showToast("先看一眼车牌，再拿货。");
      sound.click();
      return;
    }
    ui.orderError = null;
    const changed = game.toggleItem(id);
    if (!changed) {
      if (game.bag.length >= 4) showToast("手里拿不下了。先结账，或者清空袋子。");
      else if ((game.stock[id] ?? 0) <= 0) showToast("这件商品已经缺货。");
      else showToast("现在拿不了这件商品。");
      return;
    }
    if (game.bag.includes(id)) sound.add();
    else sound.remove();
    if (tutorialStep() === "goods" || tutorialStep() === "checkout") {
      const bag = [...game.bag].sort().join(",");
      if (bag === "milk,paper") {
        setTutorialStep("checkout");
      } else {
        setTutorialStep("goods");
        if (game.bag.some((item) => item !== "milk" && item !== "paper")) {
          showToast("购物单上只要牛奶和公路地图。点多拿的商品可以放回去。");
        }
      }
    }
    render();
    return;
  }
  if (action === "clear-bag") {
    game.clearBag();
    ui.orderError = null;
    sound.remove();
    render();
    return;
  }
  if (action === "serve") {
    if (tutorialStep() === "refuse") {
      showToast("先看车牌：这辆车看不清，不能结账。");
      sound.error();
      return;
    }
    const result = game.prepareServe();
    if (!result) return;
    if (result.kind === "wrong-order") {
      ui.orderError = { uid: game.current?.uid, text: result.message };
      sound.error();
      if (game.profile.settings.vibration) vibrate(16);
      render();
      return;
    }
    if (result.kind === "out-of-stock") {
      showToast(result.message);
      sound.error();
      return;
    }
    if (result.kind === "change") {
      if (tutorialStep() === "checkout") setTutorialStep("change");
      sound.coin();
      render();
      return;
    }
    afterResult(result);
    return;
  }
  if (action === "refuse") {
    const tutorialRefusal = tutorialStep() === "refuse";
    const result = game.refuse();
    if (tutorialRefusal && result?.kind === "success") finishTutorial();
    afterResult(result);
    return;
  }
  if (action === "resolve-change") {
    const placement = target.dataset.placement;
    if (tutorialStep() === "change" && placement === "hand") {
      showToast("找零要放在柜台上。再试一次。");
      sound.error();
      return;
    }
    const result = game.resolveChange(placement);
    ui.orderError = null;
    if (result && tutorialStep() === "change") setTutorialStep("refuse");
    afterResult(result);
    return;
  }
  if (action === "tutorial-plate") {
    if (tutorialStep() !== "plate") return;
    setTutorialStep("goods");
    sound.click();
    showToast("车牌看清了：槐A·37Q2。");
    render();
    return;
  }
  if (action === "tutorial-skip") {
    finishTutorial({ skipped: true });
    render();
    return;
  }
  if (action === "cancel-change") {
    game.cancelChange();
    sound.click();
    render();
    return;
  }
  if (action === "next-customer") {
    const outcome = game.next();
    ui.orderError = null;
    if (game.phase === "nightEnd") {
      recordEvent(game.profile, "night_complete", {
        night: game.night,
        score: game.getScore(),
        stars: game.getStars(),
      });
    } else if (game.phase === "failed") {
      recordEvent(game.profile, "night_fail", {
        night: game.night,
        reason: game.failReason,
      });
    }
    if (game.phase === "nightEnd" || game.phase === "endlessEnd") save();
    if (outcome?.phase === "shift") sound.door();
    render();
    return;
  }
  if (action === "advance") {
    game.advanceStory();
    ui.orderError = null;
    ui.sceneUid = null;
    if (game.phase === "ending") save();
    sound.page();
    render();
    return;
  }
  if (action === "retry") {
    game.retry();
    ui.orderError = null;
    ui.sceneUid = null;
    sound.door();
    render();
    return;
  }
  if (action === "open-rules") {
    ui.overlay = { type: "rulebook" };
    sound.page();
    render();
    return;
  }
  if (action === "open-settings") {
    ui.overlay = { type: "settings" };
    sound.page();
    render();
    return;
  }
  if (action === "open-privacy") {
    ui.overlay = { type: "privacy", firstRun: false };
    sound.page();
    render();
    return;
  }
  if (action === "privacy-accept") {
    game.profile.privacyVersion = 1;
    game.profile.privacyAcceptedAt = Date.now();
    game.profile.settings.diagnostics = true;
    recordEvent(game.profile, "privacy_accept");
    save();
    ui.overlay = null;
    showToast("已同意。诊断只保存在本机，可在设置里关闭或导出。");
    render();
    return;
  }
  if (action === "privacy-local") {
    game.profile.privacyVersion = 1;
    game.profile.privacyAcceptedAt = 0;
    game.profile.settings.diagnostics = false;
    save();
    ui.overlay = null;
    showToast("已选择仅本地游玩，不记录诊断事件。");
    render();
    return;
  }
  if (action === "toggle-setting") {
    const key = target.dataset.key;
    if (key === "sound") {
      game.profile.sound = !game.profile.sound;
      sound.setEnabled(game.profile.sound);
      if (game.profile.sound) sound.click();
    } else if (
      key === "vibration" ||
      key === "reducedMotion" ||
      key === "largeText" ||
      key === "diagnostics"
    ) {
      if (key === "diagnostics" && !game.profile.privacyAcceptedAt) {
        showToast("先在隐私提示中同意，才能启用本机诊断。");
        return;
      }
      game.profile.settings[key] = !game.profile.settings[key];
      if (key === "diagnostics" && game.profile.settings.diagnostics) {
        recordEvent(game.profile, "diagnostics_on");
      }
      applySettings();
    }
    recordEvent(game.profile, "setting_change", { key });
    save();
    sound.click();
    render();
    return;
  }
  if (action === "export-diagnostics") {
    const text = exportDiagnostics(game.profile, APP_VERSION);
    copyDiagnostics(text);
    return;
  }
  if (action === "close-overlay") {
    if (ui.overlay?.type === "intro") {
      ui.overlay = null;
      sound.click();
      render();
      return;
    }
    ui.overlay = null;
    sound.click();
    render();
    return;
  }
  if (action === "intro-go") {
    game.profile.introSeen = true;
    save();
    ui.overlay = null;
    startStory();
    return;
  }
  if (action === "toggle-sound") {
    game.profile.sound = !game.profile.sound;
    sound.setEnabled(game.profile.sound);
    save();
    if (game.profile.sound) sound.click();
    render();
    return;
  }
  if (action === "share") {
    shareCurrent();
    return;
  }
  if (action === "quit-title") {
    game.quitToTitle();
    ui.overlay = null;
    ui.orderError = null;
    ui.sceneUid = null;
    ui.tutorial = null;
    save();
    sound.click();
    render();
    return;
  }
  if (action === "replay") {
    game.startNight(1);
    save();
    ui.overlay = null;
    ui.orderError = null;
    ui.sceneUid = null;
    sound.door();
    render();
    return;
  }
  if (action === "reset-profile") {
    ui.overlay = { type: "reset" };
    sound.page();
    render();
    return;
  }
  if (action === "confirm-reset") {
    clearSave(localStorage);
    game.profile = mergeProfile(null);
    game.profile.privacyVersion = 1;
    game.profile.privacyAcceptedAt = 0;
    game.profile.settings.diagnostics = false;
    game.quitToTitle();
    ui.overlay = null;
    ui.orderError = null;
    ui.sceneUid = null;
    ui.tutorial = null;
    sound.setEnabled(game.profile.sound);
    applySettings();
    sound.click();
    render();
  }
}

document.addEventListener("click", (event) => {
  const target = event.target.closest("[data-action]");
  if (!target) return;
  handleAction(target);
});

document.addEventListener("keydown", (event) => {
  if (
    (event.key === "Enter" || event.key === " ") &&
    event.target?.closest?.('[data-action="tutorial-plate"]')
  ) {
    event.preventDefault();
    handleAction(event.target.closest('[data-action="tutorial-plate"]'));
    return;
  }
  if (event.key !== "Escape") return;
  if (ui.overlay?.type === "privacy" && ui.overlay.firstRun) return;
  if (ui.overlay && ui.overlay.type !== "intro") {
    ui.overlay = null;
    render();
  }
});

window.addEventListener("beforeunload", save);

applySettings();
if (game.profile.privacyVersion < 1) {
  ui.overlay = { type: "privacy", firstRun: true };
}
recordEvent(game.profile, "app_open", { version: APP_VERSION });
render();

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("./sw.js").catch(() => {
    // 离线缓存失败不影响游戏本体。
  });
}

if (ui.saveNotice) {
  const notice = ui.saveNotice;
  ui.saveNotice = "";
  window.setTimeout(() => showToast(notice), 500);
}
