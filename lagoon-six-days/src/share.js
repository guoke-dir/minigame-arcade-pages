export const SHARE_CARD = { width: 1080, height: 1350 };

const COLORS = {
  paper: "#f3ead6",
  paperLight: "#fbf6ea",
  ink: "#233d40",
  inkSoft: "#557073",
  inkFaint: "#8b9a94",
  water: "#3e9694",
  waterDeep: "#1f6d78",
  coral: "#d87863",
  gold: "#c99345",
  line: "rgba(151,122,76,0.28)",
};

function roundRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function drawPaper(ctx) {
  ctx.fillStyle = COLORS.paper;
  ctx.fillRect(0, 0, SHARE_CARD.width, SHARE_CARD.height);
  ctx.strokeStyle = "rgba(118,91,50,0.055)";
  ctx.lineWidth = 2;
  for (let x = 0; x <= SHARE_CARD.width; x += 54) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, SHARE_CARD.height);
    ctx.stroke();
  }
  for (let y = 0; y <= SHARE_CARD.height; y += 54) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(SHARE_CARD.width, y);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  ctx.beginPath();
  ctx.arc(930, 150, 250, 0, Math.PI * 2);
  ctx.fill();
}

function drawTideChart(ctx, plan) {
  const x = 104;
  const y = 510;
  const width = 872;
  const height = 360;
  roundRect(ctx, x, y, width, height, 34);
  ctx.fillStyle = "rgba(251,246,234,0.94)";
  ctx.fill();
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 2;
  ctx.stroke();

  const left = x + 60;
  const right = x + width - 44;
  const top = y + 42;
  const bottom = y + height - 62;
  const step = (bottom - top) / 5;
  for (let tide = 0; tide <= 5; tide += 1) {
    const lineY = bottom - tide * step;
    ctx.strokeStyle = "rgba(71,94,87,0.13)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(left, lineY);
    ctx.lineTo(right, lineY);
    ctx.stroke();
    ctx.fillStyle = COLORS.inkFaint;
    ctx.font = '400 24px Georgia, serif';
    ctx.textAlign = "right";
    ctx.fillText(String(tide), left - 18, lineY + 8);
  }

  const points = plan.map((tide, index) => ({
    x: left + ((index + 0.5) * (right - left)) / 6,
    y: bottom - tide * step,
    tide,
  }));
  ctx.beginPath();
  ctx.moveTo(points[0].x, bottom);
  for (const point of points) ctx.lineTo(point.x, point.y);
  ctx.lineTo(points[points.length - 1].x, bottom);
  ctx.closePath();
  const area = ctx.createLinearGradient(0, top, 0, bottom);
  area.addColorStop(0, "rgba(62,150,148,0.32)");
  area.addColorStop(1, "rgba(62,150,148,0.03)");
  ctx.fillStyle = area;
  ctx.fill();

  ctx.beginPath();
  points.forEach((point, index) => {
    if (index === 0) ctx.moveTo(point.x, point.y);
    else {
      const previous = points[index - 1];
      const mid = (previous.x + point.x) / 2;
      ctx.bezierCurveTo(mid, previous.y, mid, point.y, point.x, point.y);
    }
  });
  ctx.strokeStyle = COLORS.paperLight;
  ctx.lineWidth = 14;
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.strokeStyle = COLORS.waterDeep;
  ctx.lineWidth = 7;
  ctx.stroke();

  const dayLabels = ["一", "二", "三", "四", "五", "六"];
  points.forEach((point, index) => {
    ctx.beginPath();
    ctx.arc(point.x, point.y, 13, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.paperLight;
    ctx.fill();
    ctx.strokeStyle = COLORS.waterDeep;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(point.x, point.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.waterDeep;
    ctx.fill();

    ctx.fillStyle = index === plan.length - 1 ? COLORS.coral : COLORS.inkSoft;
    ctx.font = '600 28px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText(dayLabels[index], point.x, bottom + 48);
    ctx.fillStyle = COLORS.inkFaint;
    ctx.font = '400 22px Georgia, serif';
    ctx.fillText(String(point.tide), point.x, point.y - 28);
  });
}

function drawChips(ctx, names, y) {
  const unique = [...new Set(names)];
  const gap = 16;
  const padding = 30;
  const heights = 62;
  ctx.font = '600 30px "PingFang SC", "Microsoft YaHei", sans-serif';
  const widths = unique.map((name) => ctx.measureText(name).width + padding * 2);
  const total = widths.reduce((sum, value) => sum + value, 0) + gap * Math.max(0, widths.length - 1);
  let x = (SHARE_CARD.width - total) / 2;
  unique.forEach((name, index) => {
    roundRect(ctx, x, y, widths[index], heights, 31);
    ctx.fillStyle = "rgba(62,150,148,0.10)";
    ctx.fill();
    ctx.fillStyle = COLORS.inkSoft;
    ctx.textAlign = "center";
    ctx.fillText(name, x + widths[index] / 2, y + 42);
    x += widths[index] + gap;
  });
}

export function renderShareCard(canvas, data) {
  canvas.width = SHARE_CARD.width;
  canvas.height = SHARE_CARD.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D is unavailable");
  drawPaper(ctx);

  ctx.fillStyle = COLORS.ink;
  ctx.font = '700 96px "Songti SC", "STSong", "Noto Serif CJK SC", serif';
  ctx.textAlign = "left";
  ctx.fillText("礁湖六日", 100, 184);
  ctx.fillStyle = COLORS.coral;
  ctx.font = '700 26px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText("TIDE LOG · 我的岩池观察手账", 104, 238);

  ctx.fillStyle = COLORS.ink;
  ctx.font = '700 58px "Songti SC", "STSong", "Noto Serif CJK SC", serif';
  ctx.fillText(data.levelTitle, 104, 340);
  ctx.fillStyle = COLORS.inkSoft;
  ctx.font = '400 30px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(data.kicker, 106, 392);

  ctx.fillStyle = COLORS.gold;
  ctx.font = '700 82px Georgia, serif';
  ctx.textAlign = "right";
  ctx.fillText("★".repeat(data.stars) + "☆".repeat(3 - data.stars), 976, 340);
  ctx.fillStyle = COLORS.inkFaint;
  ctx.font = '400 24px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(`${data.stars} / 3 星 · ${data.dateLabel}`, 976, 388);

  drawTideChart(ctx, data.plan);

  ctx.fillStyle = COLORS.inkSoft;
  ctx.font = '700 28px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = "left";
  ctx.fillText("这一池的住户", 104, 942);
  drawChips(ctx, data.speciesNames, 978);

  roundRect(ctx, 104, 1080, 872, 142, 30);
  ctx.fillStyle = "rgba(35,61,64,0.94)";
  ctx.fill();
  ctx.fillStyle = "#f8edcf";
  ctx.font = '700 42px "Songti SC", "STSong", "Noto Serif CJK SC", serif';
  ctx.textAlign = "left";
  ctx.fillText("六天，一条线，六户人家", 146, 1142);
  ctx.fillStyle = "rgba(248,237,207,0.68)";
  ctx.font = '400 25px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText("画一条潮线，让潮间带的住户各自呼吸。", 148, 1184);

  ctx.fillStyle = COLORS.inkFaint;
  ctx.font = '400 24px Georgia, serif';
  ctx.textAlign = "center";
  ctx.fillText("LAGOON IN SIX TIDES", SHARE_CARD.width / 2, 1288);
}

export function shareFileName(title) {
  return `lagoon-six-tides-${String(title).replace(/[\\/:*?"<>|\s]+/g, "-")}.png`;
}
