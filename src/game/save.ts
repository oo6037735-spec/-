import { ALL_QUESTS } from './data/quests';
import { REGIONS } from './data/regions';
import { GameSettings, QuestProgress, SaveData, SaveSlotSummary } from './types';

const SAVE_KEY_PREFIX = 'shadow_world_save_v1_slot_';
export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.65,
  musicVolume: 0.38,
  sfxVolume: 0.72,
  screenShake: true,
  showDamageNumbers: true,
  muted: false,
};

export function getXpForNextLevel(level: number): number {
  if (level >= 100) return 9999999;
  return Math.round(90 + level * 55 + Math.pow(level, 1.55) * 18);
}

export function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function createInitialQuests(): Record<string, QuestProgress> {
  const quests: Record<string, QuestProgress> = {};
  for (const q of ALL_QUESTS) {
    // Auto-activate first main quest, daily challenges, and leveling/chest trackers
    const autoActive =
      q.id === 'main_green_forest_1' ||
      q.category === 'daily' ||
      q.category === 'secret' ||
      q.goalType === 'reach_level' ||
      q.goalType === 'upgrade_weapon' ||
      q.goalType === 'craft_item';
    quests[q.id] = {
      status: autoActive ? 'active' : 'available',
      progress: 0,
    };
  }
  return quests;
}

export function createNewSave(): SaveData {
  const startRegion = REGIONS.green_forest;
  const uidSword = 'item_start_sword';
  const uidBow = 'item_start_bow';
  const uidStaff = 'item_start_staff';
  const uidArmor = 'item_start_armor';
  const uidShield = 'item_start_shield';
  const uidPot = 'item_start_pot';

  return {
    version: 1,
    savedAt: new Date().toISOString(),
    playTimeSec: 0,
    dailyDate: getTodayKey(),
    regionId: 'green_forest',
    playerX: startRegion.spawnX,
    playerY: startRegion.spawnY,
    level: 1,
    xp: 0,
    hp: 150,
    stamina: 100,
    coins: 120,
    skillPoints: 1,
    totalKills: 0,
    totalUpgrades: 0,
    totalCrafts: 0,
    totalChestsOpened: 0,
    killsByEnemy: {},
    killsByRegion: {},
    discoveredRegions: ['green_forest'],
    defeatedBosses: [],
    openedChests: [],
    brokenWalls: [],
    foundSecrets: [],
    talkedNpcs: [],
    inventory: [
      { uid: uidSword, defId: 'rusty_sword', qty: 1, upgradeLevel: 0 },
      { uid: uidBow, defId: 'hunter_bow', qty: 1, upgradeLevel: 0 },
      { uid: uidStaff, defId: 'apprentice_staff', qty: 1, upgradeLevel: 0 },
      { uid: uidArmor, defId: 'leather_armor', qty: 1, upgradeLevel: 0 },
      { uid: uidShield, defId: 'wooden_shield', qty: 1, upgradeLevel: 0 },
      { uid: uidPot, defId: 'hp_potion_s', qty: 5, upgradeLevel: 0 },
    ],
    equippedWeaponUid: uidSword,
    equippedArmorUid: uidArmor,
    equippedShieldUid: uidShield,
    activeWeaponType: 'sword',
    unlockedSkills: {},
    quests: createInitialQuests(),
    trackedQuestId: 'main_green_forest_1',
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function saveGameToSlot(slot: number, data: SaveData): void {
  try {
    const payload: SaveData = { ...data, savedAt: new Date().toISOString() };
    localStorage.setItem(`${SAVE_KEY_PREFIX}${slot}`, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadGameFromSlot(slot: number): SaveData | null {
  try {
    const raw = localStorage.getItem(`${SAVE_KEY_PREFIX}${slot}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SaveData;
    if (!parsed || !parsed.regionId || !REGIONS[parsed.regionId]) return null;
    // Reset daily quests if new day
    const today = getTodayKey();
    if (parsed.dailyDate !== today) {
      parsed.dailyDate = today;
      for (const q of ALL_QUESTS) {
        if (q.category === 'daily') {
          parsed.quests[q.id] = { status: 'active', progress: 0 };
        }
      }
    }
    // Ensure any new quests exist in older saves
    for (const q of ALL_QUESTS) {
      if (!parsed.quests[q.id]) {
        parsed.quests[q.id] = {
          status: q.category === 'daily' || q.category === 'secret' ? 'active' : 'available',
          progress: 0,
        };
      }
    }
    parsed.settings = { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) };
    return parsed;
  } catch {
    return null;
  }
}

export function listSaveSlots(): SaveSlotSummary[] {
  return [1, 2, 3].map((slot) => {
    const data = loadGameFromSlot(slot);
    if (!data) {
      return {
        slot,
        exists: false,
        level: 0,
        regionName: 'Empty Slot',
        bossesDefeated: 0,
        questsCompleted: 0,
        playTimeSec: 0,
        savedAt: '',
      };
    }
    const questsCompleted = Object.values(data.quests).filter(
      (q) => q.status === 'completed'
    ).length;
    return {
      slot,
      exists: true,
      level: data.level,
      regionName: REGIONS[data.regionId]?.name || 'Green Forest',
      bossesDefeated: data.defeatedBosses.length,
      questsCompleted,
      playTimeSec: Math.floor(data.playTimeSec || 0),
      savedAt: data.savedAt,
    };
  });
}

export function deleteSaveSlot(slot: number): void {
  try {
    localStorage.removeItem(`${SAVE_KEY_PREFIX}${slot}`);
  } catch {
    // ignore
  }
}

export function getMostRecentSlot(): number | null {
  let bestSlot: number | null = null;
  let bestTime = 0;
  for (let s = 1; s <= 3; s++) {
    const d = loadGameFromSlot(s);
    if (d) {
      const t = Date.parse(d.savedAt) || 0;
      if (t >= bestTime) {
        bestTime = t;
        bestSlot = s;
      }
    }
  }
  return bestSlot;
}
