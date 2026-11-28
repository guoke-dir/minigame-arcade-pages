import { MACHINE_DEFS, UPGRADE_DEFS } from "./engine.js";
import { ACHIEVEMENT_DEFS } from "./achievements.js";

function machineEntries() {
  return MACHINE_DEFS.flatMap((machine) => {
    const recommended = new Set(machine.tools ?? []);
    return UPGRADE_DEFS.map((upgrade) => {
      const matches = recommended.has(upgrade.id);
      return {
        id: `machine:${machine.id}:${upgrade.id}`,
        group: "machine",
        machineId: machine.id,
        upgradeId: upgrade.id,
        title: `${machine.name} · ${upgrade.name}`,
        text: matches
          ? `${upgrade.name}适合这台机器：${upgrade.desc}`
          : `${upgrade.name}在这台机器上属于备选：${upgrade.desc}`,
        result: matches ? "recommended" : "conditional",
      };
    });
  });
}

function achievementEntries() {
  return ACHIEVEMENT_DEFS.map((achievement) => ({
    id: `achievement:${achievement.id}`,
    group: "achievement",
    achievementId: achievement.id,
    title: achievement.name,
    text: achievement.hint ?? achievement.desc,
    result: "hint",
  }));
}

export const GUIDE_ENTRIES = [...machineEntries(), ...achievementEntries()];

export function guideEntriesForMachine(machineId) {
  return GUIDE_ENTRIES.filter(
    (entry) => entry.group === "machine" && entry.machineId === machineId,
  );
}

export function guideEntryForAchievement(achievementId) {
  return (
    GUIDE_ENTRIES.find(
      (entry) =>
        entry.group === "achievement" &&
        entry.achievementId === achievementId,
    ) ?? null
  );
}

export function guideSummary() {
  return {
    total: GUIDE_ENTRIES.length,
    machine: GUIDE_ENTRIES.filter((entry) => entry.group === "machine").length,
    recommended: GUIDE_ENTRIES.filter(
      (entry) => entry.result === "recommended",
    ).length,
    conditional: GUIDE_ENTRIES.filter(
      (entry) => entry.result === "conditional",
    ).length,
    achievement: GUIDE_ENTRIES.filter(
      (entry) => entry.group === "achievement",
    ).length,
  };
}
