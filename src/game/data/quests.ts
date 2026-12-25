import { QuestDef, RegionId } from '../types';
import { REGION_ORDER, REGIONS } from './regions';

/**
 * Generates exactly 100 playable quests across 4 categories:
 * - 30 Main Story Quests (3 per region)
 * - 45 Side Quests (bounties, crafting, leveling, NPC tasks)
 * - 15 Secret Missions (hidden chests, breakable walls, secret vaults)
 * - 10 Daily Challenges (bonus repeatable goals)
 */
function buildAllQuests(): QuestDef[] {
  const quests: QuestDef[] = [];
  let idx = 1;

  // === 30 MAIN STORY QUESTS (3 per region) ===
  REGION_ORDER.forEach((rid, rIdx) => {
    const r = REGIONS[rid];
    const scale = rIdx + 1;
    const bossId = r.bossSpawn.enemyId;
    const npcId = r.npcs[0].id;

    quests.push({
      id: `main_${rid}_1`,
      index: idx++,
      title: `Speak with ${r.npcs[0].name}`,
      category: 'main',
      regionId: rid,
      description: `Reach ${r.name} and speak with ${r.npcs[0].name} for orders.`,
      goalType: rIdx === 0 ? 'talk_npc' : 'discover_region',
      targetId: rIdx === 0 ? npcId : rid,
      targetCount: 1,
      rewardXp: 70 * scale,
      rewardCoins: 35 * scale,
      giverNpcId: npcId,
    });

    quests.push({
      id: `main_${rid}_2`,
      index: idx++,
      title: `Purge ${r.name}`,
      category: 'main',
      regionId: rid,
      description: `Defeat ${4 + (rIdx % 3)} enemies roaming inside ${r.name}.`,
      goalType: 'kill_any_in_region',
      targetId: rid,
      targetCount: 4 + (rIdx % 3),
      rewardXp: 140 * scale,
      rewardCoins: 75 * scale,
      giverNpcId: npcId,
      prereqQuestId: `main_${rid}_1`,
    });

    quests.push({
      id: `main_${rid}_3`,
      index: idx++,
      title: `Vanquish the Guardian of ${r.name}`,
      category: 'main',
      regionId: rid,
      description: `Enter the eastern arena and defeat the boss of ${r.name}.`,
      goalType: 'defeat_boss',
      targetId: bossId,
      targetCount: 1,
      rewardXp: 300 * scale,
      rewardCoins: 180 * scale,
      rewardItems: [{ defId: scale >= 6 ? 'hp_potion_l' : 'hp_potion_m', qty: 2 }],
      giverNpcId: npcId,
      prereqQuestId: `main_${rid}_2`,
    });
  });

  // === 45 SIDE QUESTS ===
  const regionMaterials: Record<RegionId, { id: string; label: string }> = {
    green_forest: { id: 'wood', label: 'Ancient Wood' },
    dark_forest: { id: 'shadow_shard', label: 'Shadow Shards' },
    desert_kingdom: { id: 'sun_crystal', label: 'Sun Crystals' },
    frozen_mountains: { id: 'frost_core', label: 'Frost Cores' },
    volcano_island: { id: 'magma_heart', label: 'Magma Hearts' },
    ancient_castle: { id: 'ancient_relic', label: 'Ancient Relics' },
    underground_caves: { id: 'frost_core', label: 'Frost Cores' },
    haunted_village: { id: 'bone_dust', label: 'Soul Bones' },
    shadow_kingdom: { id: 'shadow_shard', label: 'Shadow Shards' },
    final_dark_world: { id: 'void_essence', label: 'Void Essence' },
  };

  // 20 regional monster bounty side quests (2 per region)
  REGION_ORDER.forEach((rid, rIdx) => {
    const r = REGIONS[rid];
    const scale = rIdx + 1;
    const e0 = r.spawns[0].enemyId;
    const e1 = r.spawns[1].enemyId;

    quests.push({
      id: `side_${rid}_hunt_a`,
      index: idx++,
      title: `${r.name} Bounty I`,
      category: 'side',
      regionId: rid,
      description: `Hunt down ${3 + (rIdx % 2)} foes lurking near the bridges of ${r.name}.`,
      goalType: 'kill_enemy',
      targetId: e0,
      targetCount: 3 + (rIdx % 2),
      rewardXp: 110 * scale,
      rewardCoins: 60 * scale,
      giverNpcId: r.npcs[0].id,
    });

    quests.push({
      id: `side_${rid}_hunt_b`,
      index: idx++,
      title: `${r.name} Bounty II`,
      category: 'side',
      regionId: rid,
      description: `Defeat ${3} tougher guardians patrolling ${r.name}.`,
      goalType: 'kill_enemy',
      targetId: e1,
      targetCount: 3,
      rewardXp: 135 * scale,
      rewardCoins: 80 * scale,
      giverNpcId: r.npcs[1].id,
    });
  });

  // 10 material gathering side quests (1 per region)
  REGION_ORDER.forEach((rid, rIdx) => {
    const mat = regionMaterials[rid];
    const scale = rIdx + 1;
    quests.push({
      id: `side_${rid}_mat`,
      index: idx++,
      title: `Gather ${mat.label}`,
      category: 'side',
      regionId: rid,
      description: `Collect ${3} ${mat.label} for the local artisans.`,
      goalType: 'collect_item',
      targetId: mat.id,
      targetCount: 3,
      rewardXp: 120 * scale,
      rewardCoins: 70 * scale,
      giverNpcId: REGIONS[rid].npcs[1].id,
    });
  });

  // 10 progression & leveling side quests
  const levelMilestones = [5, 10, 15, 22, 30, 40, 50, 65, 80, 100];
  levelMilestones.forEach((lvl, i) => {
    const rid = REGION_ORDER[i];
    quests.push({
      id: `side_level_${lvl}`,
      index: idx++,
      title: `Ascend to Level ${lvl}`,
      category: 'side',
      regionId: rid,
      description: `Train in battle and reach player level ${lvl}.`,
      goalType: 'reach_level',
      targetCount: lvl,
      rewardXp: lvl * 28,
      rewardCoins: lvl * 22,
      rewardItems: lvl >= 50 ? [{ defId: 'void_essence', qty: 1 }] : [{ defId: 'iron_ore', qty: 3 }],
    });
  });

  // 5 crafting & blacksmith side quests
  const craftQuests: QuestDef[] = [
    {
      id: 'side_upgrade_1',
      index: idx++,
      title: 'Temper Your Steel',
      category: 'side',
      regionId: 'green_forest',
      description: 'Upgrade any weapon, armor, or shield once at the Forge.',
      goalType: 'upgrade_weapon',
      targetCount: 1,
      rewardXp: 160,
      rewardCoins: 110,
      rewardItems: [{ defId: 'iron_ore', qty: 3 }],
    },
    {
      id: 'side_upgrade_3',
      index: idx++,
      title: 'Masterwork Edge',
      category: 'side',
      regionId: 'desert_kingdom',
      description: 'Upgrade equipment 3 times at the Forge.',
      goalType: 'upgrade_weapon',
      targetCount: 3,
      rewardXp: 420,
      rewardCoins: 260,
    },
    {
      id: 'side_upgrade_6',
      index: idx++,
      title: 'Anvil of Legends',
      category: 'side',
      regionId: 'ancient_castle',
      description: 'Perform 6 equipment upgrades.',
      goalType: 'upgrade_weapon',
      targetCount: 6,
      rewardXp: 950,
      rewardCoins: 620,
    },
    {
      id: 'side_craft_1',
      index: idx++,
      title: 'Apprentice Artisan',
      category: 'side',
      regionId: 'green_forest',
      description: 'Craft any item or weapon using gathered materials.',
      goalType: 'craft_item',
      targetCount: 1,
      rewardXp: 190,
      rewardCoins: 130,
    },
    {
      id: 'side_craft_4',
      index: idx++,
      title: 'Grand Blacksmith',
      category: 'side',
      regionId: 'volcano_island',
      description: 'Craft 4 items or weapons at the Forge.',
      goalType: 'craft_item',
      targetCount: 4,
      rewardXp: 780,
      rewardCoins: 540,
    },
  ];
  quests.push(...craftQuests);

  // === 15 SECRET MISSIONS ===
  // 10 secret vaults (1 per region)
  REGION_ORDER.forEach((rid, rIdx) => {
    const r = REGIONS[rid];
    const scale = rIdx + 1;
    quests.push({
      id: `secret_${rid}_vault`,
      index: idx++,
      title: `Hidden Vault: ${r.name}`,
      category: 'secret',
      regionId: rid,
      description: `Break the cracked hidden wall in ${r.name} and uncover ${r.secrets[0].name}.`,
      goalType: 'discover_secret',
      targetId: r.secrets[0].id,
      targetCount: 1,
      rewardXp: 210 * scale,
      rewardCoins: 140 * scale,
      rewardItems: [{ defId: scale >= 6 ? 'ancient_relic' : 'shadow_shard', qty: 2 }],
    });
  });

  // 5 treasure hunting secret missions
  [2, 5, 10, 18, 25].forEach((count, i) => {
    const rid = REGION_ORDER[i * 2];
    quests.push({
      id: `secret_chests_${count}`,
      index: idx++,
      title: `Treasure Seeker ${['I', 'II', 'III', 'IV', 'V'][i]}`,
      category: 'secret',
      regionId: rid,
      description: `Locate and open ${count} hidden treasure chests across the realm.`,
      goalType: 'open_chest',
      targetCount: count,
      rewardXp: 160 * (i + 1),
      rewardCoins: 120 * (i + 1),
    });
  });

  // === 10 DAILY CHALLENGES ===
  const dailyDefs: { title: string; desc: string; goal: QuestDef['goalType']; count: number; target?: string; coins: number; xp: number }[] = [
    { title: 'Daily Warmup', desc: 'Defeat 5 enemies anywhere in Shadow World.', goal: 'kill_total', count: 5, coins: 120, xp: 180 },
    { title: 'Daily Slayer', desc: 'Defeat 12 enemies anywhere in Shadow World.', goal: 'kill_total', count: 12, coins: 240, xp: 340 },
    { title: 'Daily Vanguard', desc: 'Defeat 25 enemies across any regions.', goal: 'kill_total', count: 25, coins: 420, xp: 620 },
    { title: 'Daily Scavenger', desc: 'Open 1 treasure chest today.', goal: 'open_chest', count: 1, coins: 110, xp: 160 },
    { title: 'Daily Smithing', desc: 'Upgrade any piece of gear today.', goal: 'upgrade_weapon', count: 1, coins: 180, xp: 240 },
    { title: 'Daily Alchemy', desc: 'Craft 1 item at the Forge today.', goal: 'craft_item', count: 1, coins: 170, xp: 230 },
    { title: 'Daily Explorer', desc: 'Visit 2 regions today.', goal: 'discover_region', count: 2, coins: 210, xp: 290 },
    { title: 'Daily Boss Check', desc: 'Defeat any region boss.', goal: 'defeat_boss', count: 1, coins: 450, xp: 650 },
    { title: 'Daily Ore Run', desc: 'Collect 3 Iron Ore.', goal: 'collect_item', target: 'iron_ore', count: 3, coins: 130, xp: 190 },
    { title: 'Daily Shadow Harvest', desc: 'Collect 2 Shadow Shards.', goal: 'collect_item', target: 'shadow_shard', count: 2, coins: 200, xp: 280 },
  ];

  dailyDefs.forEach((d, i) => {
    quests.push({
      id: `daily_${i + 1}`,
      index: idx++,
      title: d.title,
      category: 'daily',
      regionId: REGION_ORDER[i],
      description: d.desc,
      goalType: d.goal,
      targetId: d.target,
      targetCount: d.count,
      rewardXp: d.xp,
      rewardCoins: d.coins,
      rewardItems: [{ defId: 'hp_potion_m', qty: 1 }],
    });
  });

  return quests;
}

export const ALL_QUESTS: QuestDef[] = buildAllQuests();
export const QUEST_MAP: Record<string, QuestDef> = Object.fromEntries(
  ALL_QUESTS.map((q) => [q.id, q])
);
