export type GameMode =
  | 'title'
  | 'playing'
  | 'paused'
  | 'gameover'
  | 'victory';

export type ActiveModal =
  | 'none'
  | 'inventory'
  | 'shop'
  | 'craft'
  | 'skills'
  | 'map'
  | 'quests'
  | 'settings';

export type RegionId =
  | 'green_forest'
  | 'dark_forest'
  | 'desert_kingdom'
  | 'frozen_mountains'
  | 'volcano_island'
  | 'ancient_castle'
  | 'underground_caves'
  | 'haunted_village'
  | 'shadow_kingdom'
  | 'final_dark_world';

export type ItemRarity = 'common' | 'rare' | 'epic' | 'legendary';
export type WeaponKind = 'sword' | 'staff' | 'bow';
export type ItemType = 'weapon' | 'armor' | 'shield' | 'consumable' | 'material';

export interface ItemDef {
  id: string;
  name: string;
  type: ItemType;
  weaponKind?: WeaponKind;
  rarity: ItemRarity;
  levelReq: number;
  price: number;
  sellPrice: number;
  description: string;
  // Combat / stat bonuses
  damage?: number;
  defense?: number;
  maxHp?: number;
  maxStamina?: number;
  critChance?: number;
  speedBonus?: number;
  blockPower?: number;
  attackSpeed?: number; // multiplier
  element?: 'physical' | 'fire' | 'frost' | 'shadow' | 'arcane' | 'holy' | 'poison';
  // Consumable effects
  healHp?: number;
  healStamina?: number;
  // Visual styling
  color: string;
  accent?: string;
}

export interface InventoryItem {
  uid: string;
  defId: string;
  qty: number;
  upgradeLevel: number; // +0 to +10 for gear
}

export interface CraftingRecipe {
  id: string;
  resultDefId: string;
  resultQty: number;
  coinCost: number;
  ingredients: { defId: string; qty: number }[];
  regionTier: number;
  description: string;
}

export type SkillBranch = 'blade' | 'arcane' | 'shadow';

export interface SkillDef {
  id: string;
  name: string;
  branch: SkillBranch;
  tier: number; // 1..5
  maxRank: number;
  costPerRank: number;
  reqSkillId?: string;
  summary: string;
  effectType:
    | 'melee_pct'
    | 'crit_chance'
    | 'whirlwind'
    | 'vampiric'
    | 'iron_will'
    | 'magic_pct'
    | 'stamina_max'
    | 'mana_surge'
    | 'meteor_nova'
    | 'triple_shot'
    | 'move_speed'
    | 'double_dash'
    | 'dodge_cooldown'
    | 'shadow_step'
    | 'phoenix';
  valuePerRank: number;
}

export type EnemyVisual =
  | 'slime'
  | 'goblin'
  | 'wolf'
  | 'spider'
  | 'wraith'
  | 'ent'
  | 'scorpion'
  | 'mummy'
  | 'sand_mage'
  | 'yeti'
  | 'ice_golem'
  | 'frost_bat'
  | 'imp'
  | 'lava_golem'
  | 'fire_drake'
  | 'knight'
  | 'archer'
  | 'gargoyle'
  | 'crystal_beetle'
  | 'cave_troll'
  | 'spore_mage'
  | 'ghost'
  | 'skeleton'
  | 'witch'
  | 'shadow_assassin'
  | 'void_walker'
  | 'dark_paladin'
  | 'abyss_eye'
  | 'chaos_hound'
  | 'eclipse_mage'
  | 'boss_treant'
  | 'boss_shadow_wolf'
  | 'boss_pharaoh'
  | 'boss_frost_giant'
  | 'boss_magma_dragon'
  | 'boss_fallen_king'
  | 'boss_crystal_wyrm'
  | 'boss_lich'
  | 'boss_shadow_lord'
  | 'boss_void_emperor';

export type EnemyBehavior =
  | 'walker'
  | 'charger'
  | 'jumper'
  | 'flyer'
  | 'ranged'
  | 'teleporter'
  | 'shielder';

export interface EnemyDef {
  id: string;
  name: string;
  regionId: RegionId;
  level: number;
  maxHp: number;
  damage: number;
  speed: number;
  width: number;
  height: number;
  xpReward: number;
  coinMin: number;
  coinMax: number;
  behavior: EnemyBehavior;
  visual: EnemyVisual;
  color: string;
  accent: string;
  isBoss?: boolean;
  bossTitle?: string;
  attackCooldown: number;
  aggroRange: number;
  projectileColor?: string;
  drops: { defId: string; chance: number; min?: number; max?: number }[];
}

export interface PlatformDef {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'ground' | 'platform' | 'bridge' | 'wall' | 'cave_ceiling';
}

export interface HazardDef {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'water' | 'lava' | 'spikes' | 'ice' | 'poison';
  damage?: number;
}

export interface BreakableWallDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  secretId: string;
}

export interface ChestDef {
  id: string;
  x: number;
  y: number;
  rarity: ItemRarity;
  coins: number;
  items: { defId: string; qty: number }[];
  secret?: boolean;
  secretId?: string;
}

export interface PropDef {
  x: number;
  y: number;
  kind:
    | 'tree'
    | 'dead_tree'
    | 'pine'
    | 'palm'
    | 'pillar'
    | 'house'
    | 'ruin'
    | 'pyramid'
    | 'crystal'
    | 'lantern'
    | 'statue'
    | 'banner'
    | 'grave'
    | 'bone'
    | 'mushroom'
    | 'obelisk'
    | 'gate_arch';
  scale?: number;
}

export interface NpcDef {
  id: string;
  name: string;
  role: 'guide' | 'merchant' | 'blacksmith' | 'mage' | 'hunter' | 'elder';
  x: number;
  y: number;
  color: string;
  accent: string;
  greeting: string[];
  shopStock?: string[];
}

export interface PortalDef {
  id: string;
  x: number;
  y: number;
  targetRegion: RegionId;
  targetX: number;
  targetY: number;
  label: string;
  requiredBoss?: RegionId;
}

export interface ShrineDef {
  id: string;
  x: number;
  y: number;
  name: string;
}

export interface RegionSpawn {
  enemyId: string;
  x: number;
  y: number;
  patrolDist?: number;
}

export interface SecretZoneDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  name: string;
}

export interface RegionPalette {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  celestial: string;
  celestialType: 'sun' | 'moon' | 'aurora' | 'eclipse' | 'crystal_glow' | 'volcano_sun';
  farMountain: string;
  midHill: string;
  groundTop: string;
  groundFill: string;
  groundAccent: string;
  platform: string;
  bridge: string;
  fog: string;
  particle: string;
  particleKind: 'leaf' | 'firefly' | 'sand' | 'snow' | 'ember' | 'dust' | 'spark' | 'wisp' | 'shadow' | 'void';
  musicMood: 'forest' | 'dark' | 'desert' | 'ice' | 'volcano' | 'castle' | 'cave' | 'haunted' | 'shadow' | 'final';
}

export interface RegionDef {
  id: RegionId;
  index: number; // 1..10
  name: string;
  subtitle: string;
  recommendedLevel: string;
  width: number;
  height: number;
  spawnX: number;
  spawnY: number;
  mapX: number; // 0..100 for World Map node
  mapY: number; // 0..100
  connections: RegionId[];
  palette: RegionPalette;
  platforms: PlatformDef[];
  hazards: HazardDef[];
  breakableWalls: BreakableWallDef[];
  chests: ChestDef[];
  props: PropDef[];
  npcs: NpcDef[];
  portals: PortalDef[];
  shrines: ShrineDef[];
  spawns: RegionSpawn[];
  bossSpawn: { enemyId: string; x: number; y: number; arenaLeft: number; arenaRight: number };
  secrets: SecretZoneDef[];
}

export type QuestCategory = 'main' | 'side' | 'secret' | 'daily';

export type QuestGoalType =
  | 'kill_enemy'
  | 'kill_any_in_region'
  | 'defeat_boss'
  | 'collect_item'
  | 'open_chest'
  | 'discover_secret'
  | 'discover_region'
  | 'reach_level'
  | 'upgrade_weapon'
  | 'craft_item'
  | 'talk_npc'
  | 'kill_total';

export interface QuestDef {
  id: string;
  index: number; // 1..100
  title: string;
  category: QuestCategory;
  regionId: RegionId;
  description: string;
  goalType: QuestGoalType;
  targetId?: string;
  targetCount: number;
  rewardXp: number;
  rewardCoins: number;
  rewardItems?: { defId: string; qty: number }[];
  giverNpcId?: string;
  prereqQuestId?: string;
}

export interface QuestProgress {
  status: 'available' | 'active' | 'ready' | 'completed';
  progress: number;
}

export interface ActiveDialogue {
  npcId: string;
  npcName: string;
  npcRole: NpcDef['role'];
  color: string;
  accent: string;
  lines: string[];
  lineIndex: number;
  shopStock?: string[];
  regionId: RegionId;
  availableQuestIds: string[];
  readyQuestIds: string[];
}

export interface GameSettings {
  masterVolume: number; // 0..1
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  screenShake: boolean;
  showDamageNumbers: boolean;
  muted: boolean;
}

export interface ToastNotice {
  id: number;
  title: string;
  subtitle?: string;
  kind: 'level' | 'quest' | 'boss' | 'secret' | 'region' | 'loot' | 'save' | 'info';
  timestamp: number;
}

export interface SaveSlotSummary {
  slot: number;
  exists: boolean;
  level: number;
  regionName: string;
  bossesDefeated: number;
  questsCompleted: number;
  playTimeSec: number;
  savedAt: string;
}

export interface SaveData {
  version: number;
  savedAt: string;
  playTimeSec: number;
  dailyDate: string;
  regionId: RegionId;
  playerX: number;
  playerY: number;
  level: number;
  xp: number;
  hp: number;
  stamina: number;
  coins: number;
  skillPoints: number;
  totalKills: number;
  totalUpgrades: number;
  totalCrafts: number;
  totalChestsOpened: number;
  killsByEnemy: Record<string, number>;
  killsByRegion: Record<string, number>;
  discoveredRegions: RegionId[];
  defeatedBosses: RegionId[];
  openedChests: string[];
  brokenWalls: string[];
  foundSecrets: string[];
  talkedNpcs: string[];
  inventory: InventoryItem[];
  equippedWeaponUid: string | null;
  equippedArmorUid: string | null;
  equippedShieldUid: string | null;
  activeWeaponType: WeaponKind;
  unlockedSkills: Record<string, number>;
  quests: Record<string, QuestProgress>;
  trackedQuestId: string | null;
  settings: GameSettings;
}

export interface HudSnapshot {
  mode: GameMode;
  regionId: RegionId;
  regionName: string;
  regionIndex: number;
  regionSubtitle: string;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  level: number;
  xp: number;
  xpToNext: number;
  coins: number;
  skillPoints: number;
  attackPower: number;
  defense: number;
  critChance: number;
  activeWeaponName: string;
  activeWeaponKind: WeaponKind;
  activeWeaponUpgrade: number;
  activeWeaponRarity: ItemRarity;
  potionCount: number;
  specialCooldown: number;
  specialMaxCooldown: number;
  dashCooldown: number;
  trackedQuest: {
    id: string;
    title: string;
    category: QuestCategory;
    progress: number;
    targetCount: number;
    status: QuestProgress['status'];
  } | null;
  nearPrompt: string | null;
  activeBoss: {
    name: string;
    title: string;
    hp: number;
    maxHp: number;
    phase: 1 | 2;
  } | null;
  dialogue: ActiveDialogue | null;
  toasts: ToastNotice[];
  minimap: {
    width: number;
    height: number;
    playerX: number;
    playerY: number;
    platforms: { x: number; y: number; w: number }[];
    enemies: { x: number; y: number; isBoss?: boolean }[];
    npcs: { x: number; y: number }[];
    portals: { x: number; y: number }[];
    chests: { x: number; y: number }[];
  };
  saveState: SaveData;
  statsSummary: {
    bossesDefeated: number;
    questsCompleted: number;
    secretsFound: number;
    regionsDiscovered: number;
    totalKills: number;
  };
  activeShopNpcName?: string;
  activeShopStock?: string[];
  settings: GameSettings;
  isMuted: boolean;
}
