import { RegionDef, RegionId } from '../types';

const WORLD_H = 820;
const GROUND_Y = 660;

/**
 * Helper to create a richly crafted, interconnected side-scrolling region
 * with verified reachable platforms, rivers/hazards, bridges, secret chambers,
 * NPCs, chests, healing shrines, portals, props, enemies, and a dedicated Boss Arena.
 */
function buildRegionLayout(config: {
  id: RegionId;
  index: number;
  name: string;
  subtitle: string;
  recommendedLevel: string;
  mapX: number;
  mapY: number;
  connections: RegionId[];
  palette: RegionDef['palette'];
  prevRegion?: RegionId;
  prevLabel?: string;
  nextRegion?: RegionId;
  nextLabel?: string;
  hazardKind: 'water' | 'lava' | 'ice' | 'poison';
  hazardDamage: number;
  enemies: string[];
  bossId: string;
  npcName: string;
  npcRole: RegionDef['npcs'][number]['role'];
  npcColor: string;
  npcAccent: string;
  npcGreeting: string[];
  merchantName?: string;
  shopStock: string[];
  propSet: RegionDef['props'][number]['kind'][];
  chestLoots: { defId: string; qty: number }[];
  secretLoot: { defId: string; qty: number }[];
  secretName: string;
  secretWallName: string;
  shrineName: string;
}): RegionDef {
  const W = 3200;
  const g = GROUND_Y;
  const coinScale = config.index * config.index * 16 + 45;

  // Ground segments with scenic gaps (rivers / lava / ice lakes / poison bogs)
  const platforms: RegionDef['platforms'] = [
    // Left wall boundary
    { x: -40, y: 0, w: 40, h: WORLD_H, kind: 'wall' },
    // Right wall boundary
    { x: W, y: 0, w: 40, h: WORLD_H, kind: 'wall' },
    // Starting village/camp flat
    { x: 0, y: g, w: 720, h: WORLD_H - g, kind: 'ground' },
    // Mid-west ground after gap 1 (720..920)
    { x: 920, y: g, w: 580, h: WORLD_H - g, kind: 'ground' },
    // Mid-east ground after gap 2 (1500..1720)
    { x: 1720, y: g, w: 560, h: WORLD_H - g, kind: 'ground' },
    // Boss Arena (flat dramatic arena)
    { x: 2280, y: g, w: 920, h: WORLD_H - g, kind: 'ground' },

    // Scenic bridges over hazards
    { x: 710, y: g - 6, w: 220, h: 18, kind: 'bridge' },
    { x: 1490, y: g - 6, w: 240, h: 18, kind: 'bridge' },

    // Multi-tier exploration platforms (verified reachable with jump / double jump)
    { x: 420, y: g - 105, w: 150, h: 22, kind: 'platform' },
    { x: 590, y: g - 195, w: 160, h: 22, kind: 'platform' },
    { x: 790, y: g - 125, w: 120, h: 20, kind: 'platform' },

    { x: 980, y: g - 100, w: 180, h: 22, kind: 'platform' },
    { x: 1180, y: g - 195, w: 190, h: 22, kind: 'platform' },
    { x: 1020, y: g - 290, w: 160, h: 22, kind: 'platform' },

    // Elevated skyway toward secret chamber
    { x: 1410, y: g - 240, w: 150, h: 22, kind: 'platform' },
    { x: 1590, y: g - 150, w: 120, h: 20, kind: 'platform' },

    // East ruins / cavern ledges
    { x: 1790, y: g - 105, w: 170, h: 22, kind: 'platform' },
    { x: 1980, y: g - 195, w: 180, h: 22, kind: 'platform' },
    { x: 1820, y: g - 295, w: 220, h: 24, kind: 'platform' }, // Upper secret ledge

    // Boss arena side perches (tactical jump platforms)
    { x: 2440, y: g - 115, w: 130, h: 20, kind: 'platform' },
    { x: 2820, y: g - 115, w: 130, h: 20, kind: 'platform' },
    { x: 2630, y: g - 210, w: 130, h: 20, kind: 'platform' },
  ];

  // Cave ceiling for underground/shadow feel
  if (config.id === 'underground_caves') {
    platforms.push({ x: 0, y: 0, w: W, h: 52, kind: 'cave_ceiling' });
  }

  // Hazards: water / lava / ice / poison beneath bridges + spike traps
  const hazards: RegionDef['hazards'] = [
    {
      x: 720,
      y: g + 34,
      w: 200,
      h: WORLD_H - (g + 34),
      kind: config.hazardKind,
      damage: config.hazardDamage,
    },
    {
      x: 1500,
      y: g + 34,
      w: 220,
      h: WORLD_H - (g + 34),
      kind: config.hazardKind,
      damage: config.hazardDamage,
    },
    // Spike traps along ground paths (clearable with jump)
    { x: 1090, y: g - 18, w: 48, h: 18, kind: 'spikes', damage: Math.max(8, config.index * 8) },
    { x: 1930, y: g - 18, w: 48, h: 18, kind: 'spikes', damage: Math.max(8, config.index * 8) },
  ];

  // Hidden breakable wall guarding a secret treasure nook on the upper east ledge
  const breakableWalls: RegionDef['breakableWalls'] = [
    {
      id: `${config.id}_wall_1`,
      x: 2010,
      y: g - 395,
      w: 32,
      h: 100,
      hp: Math.max(35, config.index * 30),
      secretId: `${config.id}_secret_vault`,
    },
  ];

  const chests: RegionDef['chests'] = [
    {
      id: `${config.id}_chest_1`,
      x: 640,
      y: g - 223,
      rarity: config.index >= 7 ? 'epic' : 'rare',
      coins: coinScale,
      items: [config.chestLoots[0]],
    },
    {
      id: `${config.id}_chest_2`,
      x: 1085,
      y: g - 318,
      rarity: config.index >= 5 ? 'epic' : 'rare',
      coins: Math.round(coinScale * 1.4),
      items: [config.chestLoots[1] || config.chestLoots[0]],
    },
    {
      id: `${config.id}_chest_secret`,
      x: 2080,
      y: g - 323,
      rarity: config.index >= 4 ? 'legendary' : 'epic',
      coins: Math.round(coinScale * 2.2),
      items: config.secretLoot,
      secret: true,
      secretId: `${config.id}_secret_vault`,
    },
  ];

  // Props scattered organically across biome
  const props: RegionDef['props'] = [
    { x: 165, y: g, kind: 'house', scale: 1.05 },
    { x: 310, y: g, kind: config.propSet[0], scale: 1.0 },
    { x: 520, y: g, kind: 'lantern', scale: 1.0 },
    { x: 660, y: g, kind: config.propSet[1] || config.propSet[0], scale: 1.1 },
    { x: 960, y: g, kind: config.propSet[2] || config.propSet[0], scale: 1.0 },
    { x: 1180, y: g, kind: 'ruin', scale: 1.0 },
    { x: 1360, y: g, kind: config.propSet[0], scale: 1.15 },
    { x: 1760, y: g, kind: config.propSet[1] || config.propSet[0], scale: 1.05 },
    { x: 1900, y: g, kind: 'lantern', scale: 1.0 },
    { x: 2140, y: g, kind: config.propSet[2] || config.propSet[0], scale: 1.1 },
    { x: 2290, y: g, kind: 'gate_arch', scale: 1.15 },
    { x: 2560, y: g, kind: 'banner', scale: 1.0 },
    { x: 2890, y: g, kind: 'banner', scale: 1.0 },
    { x: 3060, y: g, kind: config.propSet[0], scale: 1.2 },
  ];

  const npcs: RegionDef['npcs'] = [
    {
      id: `npc_${config.id}_guide`,
      name: config.npcName,
      role: config.npcRole,
      x: 245,
      y: g,
      color: config.npcColor,
      accent: config.npcAccent,
      greeting: config.npcGreeting,
    },
    {
      id: `npc_${config.id}_merchant`,
      name: config.merchantName || 'Wandering Trader',
      role: config.index % 2 === 0 ? 'blacksmith' : 'merchant',
      x: 375,
      y: g,
      color: '#4b5563',
      accent: '#eab308',
      greeting: [
        `Welcome, traveler. My pack is stocked for ${config.name}.`,
        'Steel, elixirs, and relics — spend wisely before facing the boss ahead.',
      ],
      shopStock: config.shopStock,
    },
  ];

  const portals: RegionDef['portals'] = [];
  if (config.prevRegion) {
    portals.push({
      id: `${config.id}_portal_back`,
      x: 80,
      y: g,
      targetRegion: config.prevRegion,
      targetX: 2980,
      targetY: g - 60,
      label: config.prevLabel || 'Previous Region',
    });
  }
  if (config.nextRegion) {
    portals.push({
      id: `${config.id}_portal_next`,
      x: 3090,
      y: g,
      targetRegion: config.nextRegion,
      targetX: 160,
      targetY: g - 60,
      label: config.nextLabel || 'Next Region',
      requiredBoss: config.id,
    });
  }

  const shrines: RegionDef['shrines'] = [
    { id: `${config.id}_shrine_1`, x: 525, y: g, name: config.shrineName },
    { id: `${config.id}_shrine_2`, x: 2220, y: g, name: 'Arena Waystone' },
  ];

  // Rich enemy population spread across the map
  const e0 = config.enemies[0];
  const e1 = config.enemies[1] || e0;
  const e2 = config.enemies[2] || e0;
  const e3 = config.enemies[3] || e1;

  const spawns: RegionDef['spawns'] = [
    { enemyId: e0, x: 960, y: g - 40, patrolDist: 110 },
    { enemyId: e1, x: 1160, y: g - 40, patrolDist: 130 },
    { enemyId: e0, x: 1050, y: g - 140, patrolDist: 75 },
    { enemyId: e2, x: 1270, y: g - 235, patrolDist: 80 },
    { enemyId: e3, x: 1360, y: g - 40, patrolDist: 120 },
    { enemyId: e1, x: 1470, y: g - 280, patrolDist: 70 },
    { enemyId: e0, x: 1810, y: g - 40, patrolDist: 120 },
    { enemyId: e2, x: 1880, y: g - 145, patrolDist: 80 },
    { enemyId: e3, x: 2050, y: g - 235, patrolDist: 80 },
    { enemyId: e1, x: 2110, y: g - 40, patrolDist: 110 },
    { enemyId: e2, x: 1620, y: g - 190, patrolDist: 70 },
    { enemyId: e0, x: 640, y: g - 40, patrolDist: 85 },
  ];

  const secrets: RegionDef['secrets'] = [
    {
      id: `${config.id}_secret_vault`,
      x: 2030,
      y: g - 400,
      w: 170,
      h: 120,
      name: config.secretName,
    },
  ];

  return {
    id: config.id,
    index: config.index,
    name: config.name,
    subtitle: config.subtitle,
    recommendedLevel: config.recommendedLevel,
    width: W,
    height: WORLD_H,
    spawnX: 155,
    spawnY: g - 56,
    mapX: config.mapX,
    mapY: config.mapY,
    connections: config.connections,
    palette: config.palette,
    platforms,
    hazards,
    breakableWalls,
    chests,
    props,
    npcs,
    portals,
    shrines,
    spawns,
    bossSpawn: {
      enemyId: config.bossId,
      x: 2780,
      y: g - 120,
      arenaLeft: 2300,
      arenaRight: 3160,
    },
    secrets,
  };
}

export const REGIONS: Record<RegionId, RegionDef> = {
  green_forest: buildRegionLayout({
    id: 'green_forest',
    index: 1,
    name: 'Green Forest',
    subtitle: 'Sunlit canopy of the frontier',
    recommendedLevel: 'Lv 1–8',
    mapX: 12,
    mapY: 56,
    connections: ['dark_forest'],
    nextRegion: 'dark_forest',
    nextLabel: 'Dark Forest',
    hazardKind: 'water',
    hazardDamage: 0,
    enemies: ['moss_slime', 'forest_goblin', 'briar_wolf', 'forest_boar'],
    bossId: 'boss_elder_treant',
    npcName: 'Elder Rowan',
    npcRole: 'elder',
    npcColor: '#3d7a4a',
    npcAccent: '#d9c48c',
    npcGreeting: [
      'A shadow eclipse has awakened across the ten realms.',
      'Seek the ten bosses, forge legendary steel, and cast down the Void Emperor!',
      'Begin by clearing the goblins and facing Oakwarden Sylvan past the eastern arch.',
    ],
    merchantName: 'Mira the Outfitter',
    shopStock: ['hp_potion_s', 'stamina_brew', 'rusty_sword', 'hunter_bow', 'apprentice_staff', 'leather_armor', 'wooden_shield', 'iron_ore', 'wood'],
    propSet: ['tree', 'pine', 'ruin'],
    chestLoots: [{ defId: 'iron_ore', qty: 4 }, { defId: 'hunter_bow', qty: 1 }],
    secretLoot: [{ defId: 'forest_blade', qty: 1 }, { defId: 'shadow_shard', qty: 2 }],
    secretName: 'Whispering Grove Hollow',
    secretWallName: 'Overgrown Wall',
    shrineName: 'Meadow Bonfire',
    palette: {
      skyTop: '#1d4d58',
      skyMid: '#3a7c6e',
      skyBottom: '#88c999',
      celestial: '#fef08a',
      celestialType: 'sun',
      farMountain: '#24524a',
      midHill: '#2f6d45',
      groundTop: '#4c9a3d',
      groundFill: '#4d3a2c',
      groundAccent: '#36271d',
      platform: '#6b4e35',
      bridge: '#8c6239',
      fog: 'rgba(136, 201, 153, 0.14)',
      particle: '#a3e635',
      particleKind: 'leaf',
      musicMood: 'forest',
    },
  }),

  dark_forest: buildRegionLayout({
    id: 'dark_forest',
    index: 2,
    name: 'Dark Forest',
    subtitle: 'Whispering pines soaked in twilight',
    recommendedLevel: 'Lv 8–16',
    mapX: 22,
    mapY: 42,
    connections: ['green_forest', 'desert_kingdom'],
    prevRegion: 'green_forest',
    prevLabel: 'Green Forest',
    nextRegion: 'desert_kingdom',
    nextLabel: 'Desert Kingdom',
    hazardKind: 'poison',
    hazardDamage: 8,
    enemies: ['shadow_spider', 'gloam_wraith', 'bark_fiend'],
    bossId: 'boss_shadow_alpha',
    npcName: 'Ranger Lyra',
    npcRole: 'hunter',
    npcColor: '#4c1d95',
    npcAccent: '#94a3b8',
    npcGreeting: [
      'Stay close to the lanterns. Wraiths descend from the canopy here.',
      'Defeat Fenrir of the Veil to break the curse sealing the Desert Kingdom.',
    ],
    merchantName: 'Garrick the Smith',
    shopStock: ['hp_potion_s', 'hp_potion_m', 'forest_blade', 'night_blade', 'gloom_bow', 'iron_mail', 'knight_shield', 'shadow_shard'],
    propSet: ['dead_tree', 'mushroom', 'lantern'],
    chestLoots: [{ defId: 'shadow_shard', qty: 3 }, { defId: 'hp_potion_m', qty: 2 }],
    secretLoot: [{ defId: 'gloom_bow', qty: 1 }, { defId: 'shadow_shard', qty: 3 }],
    secretName: 'Moonless Stalker Cache',
    secretWallName: 'Thorny Barricade',
    shrineName: 'Lantern Shrine',
    palette: {
      skyTop: '#0d1124',
      skyMid: '#1f2344',
      skyBottom: '#353a60',
      celestial: '#dbeafe',
      celestialType: 'moon',
      farMountain: '#161b33',
      midHill: '#222042',
      groundTop: '#3e4c59',
      groundFill: '#1e1c2b',
      groundAccent: '#13111c',
      platform: '#3b3552',
      bridge: '#52463f',
      fog: 'rgba(99, 102, 241, 0.14)',
      particle: '#a78bfa',
      particleKind: 'firefly',
      musicMood: 'dark',
    },
  }),

  desert_kingdom: buildRegionLayout({
    id: 'desert_kingdom',
    index: 3,
    name: 'Desert Kingdom',
    subtitle: 'Golden dunes and buried obelisks',
    recommendedLevel: 'Lv 16–25',
    mapX: 35,
    mapY: 60,
    connections: ['dark_forest', 'frozen_mountains'],
    prevRegion: 'dark_forest',
    prevLabel: 'Dark Forest',
    nextRegion: 'frozen_mountains',
    nextLabel: 'Frozen Mountains',
    hazardKind: 'water',
    hazardDamage: 0,
    enemies: ['dune_scorpion', 'tomb_mummy', 'sand_warlock', 'desert_vulture'],
    bossId: 'boss_sun_pharaoh',
    npcName: 'Scribe Tariq',
    npcRole: 'guide',
    npcColor: '#b45309',
    npcAccent: '#fef08a',
    npcGreeting: [
      'The ancient pyramids shimmer beneath the wrath of Pharaoh Ramses VII.',
      'Seek Sun Crystals to forge blades capable of piercing his royal shroud.',
    ],
    merchantName: 'Zara of the Oasis',
    shopStock: ['hp_potion_m', 'stamina_brew', 'sun_scimitar', 'sun_staff', 'desert_plate', 'sun_crystal', 'ancient_relic'],
    propSet: ['pyramid', 'palm', 'obelisk'],
    chestLoots: [{ defId: 'sun_crystal', qty: 4 }, { defId: 'desert_plate', qty: 1 }],
    secretLoot: [{ defId: 'sun_staff', qty: 1 }, { defId: 'ancient_relic', qty: 2 }],
    secretName: 'Sunken Pharaoh Vault',
    secretWallName: 'Cracked Sandstone',
    shrineName: 'Oasis Well',
    palette: {
      skyTop: '#2b4c7e',
      skyMid: '#c2783a',
      skyBottom: '#f2c179',
      celestial: '#fff3b0',
      celestialType: 'sun',
      farMountain: '#9c6239',
      midHill: '#b87a41',
      groundTop: '#eab86c',
      groundFill: '#8c5a2b',
      groundAccent: '#633c1b',
      platform: '#c28b48',
      bridge: '#9c6632',
      fog: 'rgba(242, 193, 121, 0.14)',
      particle: '#fde68a',
      particleKind: 'sand',
      musicMood: 'desert',
    },
  }),

  frozen_mountains: buildRegionLayout({
    id: 'frozen_mountains',
    index: 4,
    name: 'Frozen Mountains',
    subtitle: 'Glacial ridges under northern lights',
    recommendedLevel: 'Lv 25–34',
    mapX: 46,
    mapY: 28,
    connections: ['desert_kingdom', 'volcano_island'],
    prevRegion: 'desert_kingdom',
    prevLabel: 'Desert Kingdom',
    nextRegion: 'volcano_island',
    nextLabel: 'Volcano Island',
    hazardKind: 'ice',
    hazardDamage: 0,
    enemies: ['frost_bat', 'mountain_yeti', 'ice_golem'],
    bossId: 'boss_frost_giant',
    npcName: 'Skadi Icebound',
    npcRole: 'hunter',
    npcColor: '#0284c7',
    npcAccent: '#e0f2fe',
    npcGreeting: [
      'Mind your footing on the frozen lakes — they are slick as glass.',
      'Ymir the Frost Titan guards the pass to Volcano Island.',
    ],
    merchantName: 'Bram Frostbeard',
    shopStock: ['hp_potion_m', 'frost_claymore', 'frost_bow', 'frost_armor', 'frost_shield', 'frost_core'],
    propSet: ['pine', 'crystal', 'statue'],
    chestLoots: [{ defId: 'frost_core', qty: 4 }, { defId: 'frost_shield', qty: 1 }],
    secretLoot: [{ defId: 'frost_bow', qty: 1 }, { defId: 'frost_core', qty: 4 }],
    secretName: 'Glacier Heart Chamber',
    secretWallName: 'Fractured Ice Wall',
    shrineName: 'Hearth Brazier',
    palette: {
      skyTop: '#0f1f3d',
      skyMid: '#1e4266',
      skyBottom: '#6ea8c9',
      celestial: '#7dd3fc',
      celestialType: 'aurora',
      farMountain: '#2c5378',
      midHill: '#4a7a9e',
      groundTop: '#e0f2fe',
      groundFill: '#476582',
      groundAccent: '#2b4157',
      platform: '#6488a8',
      bridge: '#6d5a4f',
      fog: 'rgba(186, 230, 253, 0.14)',
      particle: '#f0f9ff',
      particleKind: 'snow',
      musicMood: 'ice',
    },
  }),

  volcano_island: buildRegionLayout({
    id: 'volcano_island',
    index: 5,
    name: 'Volcano Island',
    subtitle: 'Obsidian cliffs above molten rivers',
    recommendedLevel: 'Lv 34–43',
    mapX: 60,
    mapY: 54,
    connections: ['frozen_mountains', 'ancient_castle'],
    prevRegion: 'frozen_mountains',
    prevLabel: 'Frozen Mountains',
    nextRegion: 'ancient_castle',
    nextLabel: 'Ancient Castle',
    hazardKind: 'lava',
    hazardDamage: 28,
    enemies: ['cinder_imp', 'lava_golem', 'fire_drake'],
    bossId: 'boss_magma_dragon',
    npcName: 'Forge-Master Kael',
    npcRole: 'blacksmith',
    npcColor: '#991b1b',
    npcAccent: '#fbbf24',
    npcGreeting: [
      'Avoid the magma rivers below — the heat will sear even dragonplate.',
      'Slay Ignis the Caldera Wyrm and harvest the finest volcanic steel!',
    ],
    merchantName: 'Ember Merchant',
    shopStock: ['hp_potion_m', 'hp_potion_l', 'magma_blade', 'dragon_bow', 'magma_heart', 'iron_ore'],
    propSet: ['obelisk', 'ruin', 'lantern'],
    chestLoots: [{ defId: 'magma_heart', qty: 4 }, { defId: 'hp_potion_l', qty: 2 }],
    secretLoot: [{ defId: 'magma_blade', qty: 1 }, { defId: 'magma_heart', qty: 3 }],
    secretName: 'Obsidian Forge Cache',
    secretWallName: 'Cracked Basalt',
    shrineName: 'Cinder Altar',
    palette: {
      skyTop: '#1c0d12',
      skyMid: '#4f1b18',
      skyBottom: '#a63a1e',
      celestial: '#fb923c',
      celestialType: 'volcano_sun',
      farMountain: '#2e1616',
      midHill: '#3d1d1a',
      groundTop: '#573632',
      groundFill: '#291c1b',
      groundAccent: '#1a1110',
      platform: '#4a312d',
      bridge: '#57433f',
      fog: 'rgba(249, 115, 22, 0.14)',
      particle: '#fb923c',
      particleKind: 'ember',
      musicMood: 'volcano',
    },
  }),

  ancient_castle: buildRegionLayout({
    id: 'ancient_castle',
    index: 6,
    name: 'Ancient Castle',
    subtitle: 'Shattered battlements of forgotten kings',
    recommendedLevel: 'Lv 43–52',
    mapX: 64,
    mapY: 32,
    connections: ['volcano_island', 'underground_caves'],
    prevRegion: 'volcano_island',
    prevLabel: 'Volcano Island',
    nextRegion: 'underground_caves',
    nextLabel: 'Underground Caves',
    hazardKind: 'water',
    hazardDamage: 0,
    enemies: ['castle_knight', 'rampart_archer', 'stone_gargoyle'],
    bossId: 'boss_fallen_king',
    npcName: 'Sir Cedric',
    npcRole: 'guide',
    npcColor: '#475569',
    npcAccent: '#facc15',
    npcGreeting: [
      'King Aldric once defended this realm before the eclipse stole his mind.',
      'Reclaim Crownbreaker Blade from his grasp and descend beneath the citadel.',
    ],
    merchantName: 'Royal Quartermaster',
    shopStock: ['hp_potion_l', 'royal_excalibur', 'royal_armor', 'dragon_bow', 'ancient_relic'],
    propSet: ['pillar', 'banner', 'statue'],
    chestLoots: [{ defId: 'ancient_relic', qty: 4 }, { defId: 'royal_armor', qty: 1 }],
    secretLoot: [{ defId: 'royal_excalibur', qty: 1 }, { defId: 'ancient_relic', qty: 3 }],
    secretName: 'Royal Armory Vault',
    secretWallName: 'Loose Masonry',
    shrineName: 'Knight’s Chapel',
    palette: {
      skyTop: '#161b29',
      skyMid: '#2a344c',
      skyBottom: '#4f5d78',
      celestial: '#fef08a',
      celestialType: 'moon',
      farMountain: '#1f2638',
      midHill: '#2d374f',
      groundTop: '#6b7280',
      groundFill: '#374151',
      groundAccent: '#1f2937',
      platform: '#525f73',
      bridge: '#6d5840',
      fog: 'rgba(148, 163, 184, 0.12)',
      particle: '#e2e8f0',
      particleKind: 'dust',
      musicMood: 'castle',
    },
  }),

  underground_caves: buildRegionLayout({
    id: 'underground_caves',
    index: 7,
    name: 'Underground Caves',
    subtitle: 'Luminous caverns beneath the world',
    recommendedLevel: 'Lv 52–61',
    mapX: 74,
    mapY: 66,
    connections: ['ancient_castle', 'haunted_village'],
    prevRegion: 'ancient_castle',
    prevLabel: 'Ancient Castle',
    nextRegion: 'haunted_village',
    nextLabel: 'Haunted Village',
    hazardKind: 'poison',
    hazardDamage: 32,
    enemies: ['crystal_beetle', 'cave_troll', 'spore_mage'],
    bossId: 'boss_crystal_wyrm',
    npcName: 'Delver Orin',
    npcRole: 'mage',
    npcColor: '#0891b2',
    npcAccent: '#e879f9',
    npcGreeting: [
      'These prism crystals hum with energy older than the kingdom above.',
      'Aurelia the Prism Wyrm coils within the eastern grotto.',
    ],
    merchantName: 'Cavern Peddler',
    shopStock: ['hp_potion_l', 'crystal_staff', 'frost_core', 'ancient_relic', 'shadow_shard'],
    propSet: ['crystal', 'mushroom', 'pillar'],
    chestLoots: [{ defId: 'crystal_staff', qty: 1 }, { defId: 'ancient_relic', qty: 4 }],
    secretLoot: [{ defId: 'frost_shield', qty: 1 }, { defId: 'void_essence', qty: 2 }],
    secretName: 'Prismatic Geode',
    secretWallName: 'Crystal Seam',
    shrineName: 'Crystal Wellspring',
    palette: {
      skyTop: '#080c17',
      skyMid: '#0f1c2e',
      skyBottom: '#163547',
      celestial: '#22d3ee',
      celestialType: 'crystal_glow',
      farMountain: '#0b1421',
      midHill: '#122236',
      groundTop: '#2c5364',
      groundFill: '#141e29',
      groundAccent: '#0c121a',
      platform: '#2a4152',
      bridge: '#475569',
      fog: 'rgba(34, 211, 238, 0.1)',
      particle: '#22d3ee',
      particleKind: 'spark',
      musicMood: 'cave',
    },
  }),

  haunted_village: buildRegionLayout({
    id: 'haunted_village',
    index: 8,
    name: 'Haunted Village',
    subtitle: 'Mist-choked streets of lost souls',
    recommendedLevel: 'Lv 61–70',
    mapX: 80,
    mapY: 42,
    connections: ['underground_caves', 'shadow_kingdom'],
    prevRegion: 'underground_caves',
    prevLabel: 'Underground Caves',
    nextRegion: 'shadow_kingdom',
    nextLabel: 'Shadow Kingdom',
    hazardKind: 'poison',
    hazardDamage: 38,
    enemies: ['lantern_ghost', 'crypt_skeleton', 'covens_witch'],
    bossId: 'boss_lich_king',
    npcName: 'Sister Evelyn',
    npcRole: 'elder',
    npcColor: '#1f2937',
    npcAccent: '#86efac',
    npcGreeting: [
      'Malakor the Lich bound every soul in this village to his staff.',
      'Banish him and the gates to the Shadow Kingdom will finally open.',
    ],
    merchantName: 'Relic Collector',
    shopStock: ['hp_potion_l', 'lich_staff', 'shadow_shield', 'bone_dust', 'shadow_shard'],
    propSet: ['grave', 'dead_tree', 'lantern'],
    chestLoots: [{ defId: 'bone_dust', qty: 5 }, { defId: 'shadow_shield', qty: 1 }],
    secretLoot: [{ defId: 'lich_staff', qty: 1 }, { defId: 'void_essence', qty: 3 }],
    secretName: 'Bell-Tower Crypt',
    secretWallName: 'Sealed Tombstone',
    shrineName: 'Pale Lantern',
    palette: {
      skyTop: '#0b1214',
      skyMid: '#18292b',
      skyBottom: '#2d4a46',
      celestial: '#bbf7d0',
      celestialType: 'moon',
      farMountain: '#101d1e',
      midHill: '#192d2c',
      groundTop: '#4b5e54',
      groundFill: '#202624',
      groundAccent: '#141918',
      platform: '#3d4742',
      bridge: '#4f463d',
      fog: 'rgba(134, 239, 172, 0.12)',
      particle: '#86efac',
      particleKind: 'wisp',
      musicMood: 'haunted',
    },
  }),

  shadow_kingdom: buildRegionLayout({
    id: 'shadow_kingdom',
    index: 9,
    name: 'Shadow Kingdom',
    subtitle: 'Obsidian spires of the eclipsed throne',
    recommendedLevel: 'Lv 70–82',
    mapX: 88,
    mapY: 26,
    connections: ['haunted_village', 'final_dark_world'],
    prevRegion: 'haunted_village',
    prevLabel: 'Haunted Village',
    nextRegion: 'final_dark_world',
    nextLabel: 'Final Dark World',
    hazardKind: 'lava',
    hazardDamage: 48,
    enemies: ['shadow_assassin', 'void_walker', 'dark_paladin'],
    bossId: 'boss_shadow_lord',
    npcName: 'Exiled Oracle',
    npcRole: 'mage',
    npcColor: '#312e81',
    npcAccent: '#e879f9',
    npcGreeting: [
      'You stand inside Lord Vaelor’s domain. Even light bends beneath his will.',
      'Strike him down to unveil the rift into the Final Dark World.',
    ],
    merchantName: 'Night Market Broker',
    shopStock: ['hp_potion_l', 'shadow_reaver', 'shadow_armor', 'void_bow', 'void_essence'],
    propSet: ['obelisk', 'banner', 'statue'],
    chestLoots: [{ defId: 'void_essence', qty: 4 }, { defId: 'shadow_armor', qty: 1 }],
    secretLoot: [{ defId: 'shadow_reaver', qty: 1 }, { defId: 'void_essence', qty: 4 }],
    secretName: 'Vault of Night',
    secretWallName: 'Umbral Monolith',
    shrineName: 'Eclipse Beacon',
    palette: {
      skyTop: '#0d061a',
      skyMid: '#24113d',
      skyBottom: '#4b1f63',
      celestial: '#e879f9',
      celestialType: 'eclipse',
      farMountain: '#160926',
      midHill: '#241138',
      groundTop: '#4c3466',
      groundFill: '#1a1124',
      groundAccent: '#0f0817',
      platform: '#36234d',
      bridge: '#47335c',
      fog: 'rgba(192, 132, 252, 0.14)',
      particle: '#c084fc',
      particleKind: 'shadow',
      musicMood: 'shadow',
    },
  }),

  final_dark_world: buildRegionLayout({
    id: 'final_dark_world',
    index: 10,
    name: 'Final Dark World',
    subtitle: 'Heart of the eternal eclipse',
    recommendedLevel: 'Lv 82–100',
    mapX: 93,
    mapY: 56,
    connections: ['shadow_kingdom'],
    prevRegion: 'shadow_kingdom',
    prevLabel: 'Shadow Kingdom',
    hazardKind: 'lava',
    hazardDamage: 65,
    enemies: ['abyss_eye', 'chaos_hound', 'eclipse_mage', 'void_sentinel'],
    bossId: 'boss_void_emperor',
    npcName: 'Spirit of Dawn',
    npcRole: 'elder',
    npcColor: '#fdf4ff',
    npcAccent: '#f472b6',
    npcGreeting: [
      'This is the final battleground, Champion of the Realm.',
      'Cast down Nocturne, Void Emperor, and restore light to Shadow World forever!',
    ],
    merchantName: 'Astral Blacksmith',
    shopStock: ['hp_potion_l', 'eclipse_eternal', 'void_staff', 'void_bow', 'void_armor', 'void_essence'],
    propSet: ['obelisk', 'pillar', 'crystal'],
    chestLoots: [{ defId: 'void_essence', qty: 6 }, { defId: 'void_armor', qty: 1 }],
    secretLoot: [{ defId: 'eclipse_eternal', qty: 1 }, { defId: 'void_essence', qty: 6 }],
    secretName: 'Starlight Sanctuary',
    secretWallName: 'Void Seal',
    shrineName: 'Dawn Remnant',
    palette: {
      skyTop: '#050208',
      skyMid: '#180726',
      skyBottom: '#420e36',
      celestial: '#f472b6',
      celestialType: 'eclipse',
      farMountain: '#0e0417',
      midHill: '#1d092b',
      groundTop: '#612554',
      groundFill: '#14081c',
      groundAccent: '#09030d',
      platform: '#3b1542',
      bridge: '#521f4e',
      fog: 'rgba(244, 114, 182, 0.14)',
      particle: '#f472b6',
      particleKind: 'void',
      musicMood: 'final',
    },
  }),
};

export const REGION_ORDER: RegionId[] = [
  'green_forest',
  'dark_forest',
  'desert_kingdom',
  'frozen_mountains',
  'volcano_island',
  'ancient_castle',
  'underground_caves',
  'haunted_village',
  'shadow_kingdom',
  'final_dark_world',
];
