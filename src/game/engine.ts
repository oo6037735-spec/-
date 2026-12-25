import { soundEngine } from './audio';
import { ENEMY_DEFS } from './data/enemies';
import {
  CRAFTING_RECIPES,
  getUpgradeCost,
  getUpgradeMultiplier,
  ITEM_DEFS,
} from './data/items';
import { ALL_QUESTS, QUEST_MAP } from './data/quests';
import { REGIONS } from './data/regions';
import { SKILL_DEFS } from './data/skills';
import {
  RenderAmbientParticle,
  RenderDrop,
  RenderEnemy,
  RenderFloatText,
  RenderParticle,
  RenderProjectile,
  renderGameFrame,
} from './renderer';
import {
  createNewSave,
  getXpForNextLevel,
  loadGameFromSlot,
  saveGameToSlot,
} from './save';
import {
  ActiveDialogue,
  GameMode,
  GameSettings,
  HudSnapshot,
  ItemDef,
  NpcDef,
  RegionId,
  SaveData,
  ToastNotice,
  WeaponKind,
} from './types';

interface ActiveEnemy extends RenderEnemy {
  originX: number;
  originY: number;
  patrolDist: number;
  attackTimer: number;
  jumpTimer: number;
  teleportTimer: number;
  aiPhaseTimer: number;
  pendingAttack: 'none' | 'melee' | 'ranged' | 'charge' | 'slam' | 'spread' | 'meteor';
  onGround: boolean;
}

interface ActiveProjectile extends RenderProjectile {
  damage: number;
  life: number;
  gravity: number;
  pierce?: boolean;
  hitIds?: Set<string>;
}

const GRAVITY = 1520;
const BASE_JUMP = -595;
const DOUBLE_JUMP = -545;

export class ShadowWorldEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHudUpdate: (snap: HudSnapshot) => void;

  private rafId: number | null = null;
  private lastTs = 0;
  private elapsed = 0;
  private hudTimer = 0;
  private autosaveTimer = 0;
  private hitstop = 0;

  private mode: GameMode = 'title';
  private save: SaveData = createNewSave();
  private activeSlot = 1;
  private pausedByModal = false;

  // Player dynamic runtime state
  private px = 155;
  private py = 600;
  private pw = 28;
  private ph = 48;
  private pvx = 0;
  private pvy = 0;
  private facing: 1 | -1 = 1;
  private onGround = false;
  private jumpsUsed = 0;
  private coyoteTimer = 0;
  private jumpBuffer = 0;
  private attackCooldown = 0;
  private attackTimer = 0;
  private attackCombo = 0;
  private comboResetTimer = 0;
  private specialCooldown = 0;
  private specialTimer = 0;
  private dashCooldown = 0;
  private dashTimer = 0;
  private hurtTimer = 0;
  private invulnTimer = 0;
  private animTime = 0;
  private phoenixUsedInRegion = false;
  private hazardTick = 0;
  private afterimages: { x: number; y: number; alpha: number; facing: 1 | -1 }[] = [];

  // Region dynamic runtime
  private enemies: ActiveEnemy[] = [];
  private projectiles: ActiveProjectile[] = [];
  private particles: RenderParticle[] = [];
  private ambient: RenderAmbientParticle[] = [];
  private floatTexts: RenderFloatText[] = [];
  private drops: RenderDrop[] = [];
  private brokenWallHp: Record<string, number> = {};
  private openedChests = new Set<string>();
  private brokenWalls = new Set<string>();
  private defeatedBosses = new Set<string>();
  private bossArenaSealed = false;
  private bossIntroShown = false;

  // Camera & Juice
  private camX = 0;
  private camY = 0;
  private shakeTimer = 0;
  private shakePower = 0;

  // Input state
  private keys = new Set<string>();
  private mouseDown = false;

  // UI state driven inside engine
  private dialogue: ActiveDialogue | null = null;
  private activeShopNpcName?: string;
  private activeShopStock?: string[];
  private toasts: ToastNotice[] = [];
  private toastSeq = 1;

  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundResize: () => void;
  private boundMouseDown: (e: MouseEvent) => void;
  private boundMouseUp: () => void;
  private boundContext: (e: MouseEvent) => void;

  private viewW = 1280;
  private viewH = 720;

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (snap: HudSnapshot) => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize 2D context');
    this.ctx = ctx;
    this.onHudUpdate = onHudUpdate;

    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    this.boundResize = this.handleResize.bind(this);
    this.boundMouseDown = this.handleMouseDown.bind(this);
    this.boundMouseUp = () => {
      this.mouseDown = false;
    };
    this.boundContext = (e: MouseEvent) => {
      if (this.mode === 'playing') {
        e.preventDefault();
        this.performSpecialAttack();
      }
    };

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('resize', this.boundResize);
    canvas.addEventListener('mousedown', this.boundMouseDown);
    window.addEventListener('mouseup', this.boundMouseUp);
    canvas.addEventListener('contextmenu', this.boundContext);

    this.handleResize();
    this.loadRegion(this.save.regionId, this.save.playerX, this.save.playerY, false);
    this.emitHud();
    this.startLoop();
  }

  public destroy() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('resize', this.boundResize);
    this.canvas.removeEventListener('mousedown', this.boundMouseDown);
    window.removeEventListener('mouseup', this.boundMouseUp);
    this.canvas.removeEventListener('contextmenu', this.boundContext);
  }

  private handleResize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.parentElement?.getBoundingClientRect();
    this.viewW = Math.max(640, Math.round(rect?.width || window.innerWidth));
    this.viewH = Math.max(400, Math.round(rect?.height || window.innerHeight));
    this.canvas.width = Math.round(this.viewW * dpr);
    this.canvas.height = Math.round(this.viewH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // === PUBLIC API FOR REACT UI ===
  public startNewGame(slot = 1) {
    soundEngine.unlock();
    soundEngine.sfxClick();
    this.activeSlot = slot;
    this.save = createNewSave();
    soundEngine.setSettings(this.save.settings);
    this.syncSetsFromSave();
    this.dialogue = null;
    this.toasts = [];
    this.loadRegion('green_forest', this.save.playerX, this.save.playerY, false);
    this.mode = 'playing';
    this.pausedByModal = false;
    this.saveNow(false);
    this.pushToast('Welcome to Shadow World', 'Speak with Elder Rowan ahead', 'region');
    this.emitHud();
  }

  public loadGame(slot: number): boolean {
    soundEngine.unlock();
    const loaded = loadGameFromSlot(slot);
    if (!loaded) return false;
    soundEngine.sfxClick();
    this.activeSlot = slot;
    this.save = loaded;
    soundEngine.setSettings(this.save.settings);
    this.syncSetsFromSave();
    this.dialogue = null;
    this.loadRegion(loaded.regionId, loaded.playerX, loaded.playerY, false);
    this.mode = 'playing';
    this.pausedByModal = false;
    this.pushToast('Progress Loaded', `Slot ${slot} · ${REGIONS[loaded.regionId].name}`, 'save');
    this.emitHud();
    return true;
  }

  public saveNow(showToast = true, slotOverride?: number) {
    const slot = slotOverride || this.activeSlot;
    this.activeSlot = slot;
    this.save.playerX = Math.round(this.px);
    this.save.playerY = Math.round(this.py);
    saveGameToSlot(slot, this.save);
    if (showToast) {
      soundEngine.sfxClick();
      this.pushToast('Game Saved', `Saved to Slot ${slot}`, 'save');
      this.emitHud();
    }
  }

  public setModalPaused(paused: boolean) {
    this.pausedByModal = paused;
    if (paused) {
      this.keys.clear();
      this.mouseDown = false;
    }
    this.emitHud();
  }

  public setMode(m: GameMode) {
    this.mode = m;
    if (m === 'title') {
      soundEngine.setMood('title');
      this.dialogue = null;
    }
    this.emitHud();
  }

  public respawnAtShrine() {
    const reg = REGIONS[this.save.regionId];
    const stats = this.computeStats();
    this.save.hp = stats.maxHp;
    this.save.stamina = stats.maxStamina;
    this.phoenixUsedInRegion = false;
    this.loadRegion(this.save.regionId, reg.spawnX, reg.spawnY, false);
    this.mode = 'playing';
    this.pushToast('Returned to Sanctuary', reg.name, 'info');
    this.emitHud();
  }

  public fastTravel(regionId: RegionId) {
    if (!this.save.discoveredRegions.includes(regionId)) return;
    soundEngine.sfxPortal();
    const target = REGIONS[regionId];
    this.loadRegion(regionId, target.spawnX, target.spawnY, true);
    this.emitHud();
  }

  public updateSettings(patch: Partial<GameSettings>) {
    this.save.settings = { ...this.save.settings, ...patch };
    soundEngine.setSettings(this.save.settings);
    this.saveNow(false);
    this.emitHud();
  }

  public toggleMute() {
    soundEngine.unlock();
    this.updateSettings({ muted: !this.save.settings.muted });
  }

  public equipItem(uid: string) {
    const item = this.save.inventory.find((i) => i.uid === uid);
    if (!item) return;
    const def = ITEM_DEFS[item.defId];
    if (!def) return;
    if (def.type === 'weapon') {
      this.save.equippedWeaponUid = uid;
      if (def.weaponKind) this.save.activeWeaponType = def.weaponKind;
    } else if (def.type === 'armor') {
      this.save.equippedArmorUid = uid;
    } else if (def.type === 'shield') {
      this.save.equippedShieldUid = uid;
    }
    soundEngine.sfxClick();
    this.emitHud();
  }

  public switchWeaponType(kind: WeaponKind) {
    // Find best owned weapon of that kind
    const candidates = this.save.inventory
      .map((i) => ({ item: i, def: ITEM_DEFS[i.defId] }))
      .filter((x) => x.def && x.def.type === 'weapon' && x.def.weaponKind === kind)
      .sort((a, b) => {
        const da = (a.def.damage || 0) * getUpgradeMultiplier(a.item.upgradeLevel);
        const db = (b.def.damage || 0) * getUpgradeMultiplier(b.item.upgradeLevel);
        return db - da;
      });
    if (candidates.length > 0) {
      this.save.equippedWeaponUid = candidates[0].item.uid;
      this.save.activeWeaponType = kind;
      soundEngine.sfxClick();
      this.pushToast('Weapon Switched', candidates[0].def.name, 'info');
      this.emitHud();
    } else {
      this.pushToast('None Owned', `Acquire a ${kind} at the shop or forge`, 'info');
    }
  }

  public useConsumable(uidOrDefId?: string) {
    const stats = this.computeStats();
    let item = uidOrDefId
      ? this.save.inventory.find((i) => i.uid === uidOrDefId || i.defId === uidOrDefId)
      : this.save.inventory
          .filter((i) => ITEM_DEFS[i.defId]?.type === 'consumable' && ITEM_DEFS[i.defId]?.healHp)
          .sort((a, b) => (ITEM_DEFS[b.defId].healHp || 0) - (ITEM_DEFS[a.defId].healHp || 0))[0];

    if (!item || item.qty <= 0) {
      this.pushToast('No Potions', 'Visit a merchant to restock', 'info');
      return;
    }
    const def = ITEM_DEFS[item.defId];
    if (!def || def.type !== 'consumable') return;

    if (def.healHp) {
      this.save.hp = Math.min(stats.maxHp, this.save.hp + def.healHp);
      this.addFloatText(this.px + this.pw / 2, this.py - 10, `+${def.healHp} HP`, '#4ade80', 1.15);
    }
    if (def.healStamina) {
      this.save.stamina = Math.min(stats.maxStamina, this.save.stamina + def.healStamina);
    }
    item.qty -= 1;
    if (item.qty <= 0) {
      this.save.inventory = this.save.inventory.filter((x) => x.uid !== item!.uid);
    }
    soundEngine.sfxPotion();
    this.spawnBurst(this.px + this.pw / 2, this.py + this.ph / 2, '#4ade80', 10);
    this.emitHud();
  }

  public buyItem(defId: string) {
    const def = ITEM_DEFS[defId];
    if (!def) return;
    if (this.save.coins < def.price) {
      this.pushToast('Not Enough Coins', `Requires ${def.price} coins`, 'info');
      return;
    }
    this.save.coins -= def.price;
    this.addItemToBag(defId, 1);
    soundEngine.sfxCoin();
    this.pushToast('Purchased', def.name, 'loot');
    this.evaluateQuests();
    this.emitHud();
  }

  public sellItem(uid: string) {
    const item = this.save.inventory.find((i) => i.uid === uid);
    if (!item) return;
    if (
      uid === this.save.equippedWeaponUid ||
      uid === this.save.equippedArmorUid ||
      uid === this.save.equippedShieldUid
    ) {
      this.pushToast('Equipped Item', 'Unequip before selling', 'info');
      return;
    }
    const def = ITEM_DEFS[item.defId];
    if (!def) return;
    const price = Math.round(def.sellPrice * getUpgradeMultiplier(item.upgradeLevel));
    this.save.coins += price;
    item.qty -= 1;
    if (item.qty <= 0) {
      this.save.inventory = this.save.inventory.filter((x) => x.uid !== uid);
    }
    soundEngine.sfxCoin();
    this.emitHud();
  }

  public craftRecipe(recipeId: string) {
    const recipe = CRAFTING_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return;
    if (this.save.coins < recipe.coinCost) {
      this.pushToast('Insufficient Coins', `Needs ${recipe.coinCost} coins`, 'info');
      return;
    }
    for (const ing of recipe.ingredients) {
      if (this.countItem(ing.defId) < ing.qty) {
        this.pushToast('Missing Material', ITEM_DEFS[ing.defId]?.name || ing.defId, 'info');
        return;
      }
    }
    this.save.coins -= recipe.coinCost;
    for (const ing of recipe.ingredients) {
      this.consumeMaterial(ing.defId, ing.qty);
    }
    this.addItemToBag(recipe.resultDefId, recipe.resultQty);
    this.save.totalCrafts += 1;
    soundEngine.sfxChest();
    this.pushToast('Crafted!', ITEM_DEFS[recipe.resultDefId]?.name || 'Item', 'loot');
    this.evaluateQuests();
    this.saveNow(false);
    this.emitHud();
  }

  public upgradeGear(uid: string) {
    const item = this.save.inventory.find((i) => i.uid === uid);
    if (!item || item.upgradeLevel >= 10) return;
    const def = ITEM_DEFS[item.defId];
    if (!def || (def.type !== 'weapon' && def.type !== 'armor' && def.type !== 'shield')) return;
    const cost = getUpgradeCost(def, item.upgradeLevel);
    if (this.save.coins < cost.coins) {
      this.pushToast('Insufficient Coins', `Needs ${cost.coins} coins`, 'info');
      return;
    }
    if (this.countItem(cost.materialId) < cost.materialQty) {
      this.pushToast('Missing Material', ITEM_DEFS[cost.materialId]?.name || '', 'info');
      return;
    }
    this.save.coins -= cost.coins;
    this.consumeMaterial(cost.materialId, cost.materialQty);
    item.upgradeLevel += 1;
    this.save.totalUpgrades += 1;
    soundEngine.sfxLevelUp();
    this.pushToast('Upgraded!', `${def.name} +${item.upgradeLevel}`, 'loot');
    this.evaluateQuests();
    this.saveNow(false);
    this.emitHud();
  }

  public unlockSkill(skillId: string) {
    const sk = SKILL_DEFS.find((s) => s.id === skillId);
    if (!sk) return;
    const curRank = this.save.unlockedSkills[skillId] || 0;
    if (curRank >= sk.maxRank) return;
    if (sk.reqSkillId && !(this.save.unlockedSkills[sk.reqSkillId] > 0)) return;
    if (this.save.skillPoints < sk.costPerRank) {
      this.pushToast('Need Skill Points', 'Level up to earn more points', 'info');
      return;
    }
    this.save.skillPoints -= sk.costPerRank;
    this.save.unlockedSkills[skillId] = curRank + 1;
    soundEngine.sfxLevelUp();
    this.pushToast('Skill Unlocked', `${sk.name} (Rank ${curRank + 1})`, 'level');
    this.emitHud();
  }

  public acceptQuest(questId: string) {
    const qp = this.save.quests[questId];
    if (!qp || qp.status !== 'available') return;
    qp.status = 'active';
    this.save.trackedQuestId = questId;
    soundEngine.sfxClick();
    this.evaluateQuests();
    this.emitHud();
  }

  public trackQuest(questId: string) {
    this.save.trackedQuestId = questId;
    soundEngine.sfxClick();
    this.emitHud();
  }

  public turnInQuest(questId: string) {
    const q = QUEST_MAP[questId];
    const qp = this.save.quests[questId];
    if (!q || !qp || qp.status !== 'ready') return;
    qp.status = 'completed';
    this.save.coins += q.rewardCoins;
    this.grantXp(q.rewardXp);
    if (q.rewardItems) {
      for (const r of q.rewardItems) {
        this.addItemToBag(r.defId, r.qty);
      }
    }
    soundEngine.sfxChest();
    this.pushToast('Quest Completed!', `${q.title} · +${q.rewardCoins}g`, 'quest');

    // Auto-unlock next main quest in sequence
    const nextMain = ALL_QUESTS.find(
      (cand) => cand.prereqQuestId === questId && this.save.quests[cand.id]?.status === 'available'
    );
    if (nextMain) {
      this.save.quests[nextMain.id].status = 'active';
      this.save.trackedQuestId = nextMain.id;
    } else if (this.save.trackedQuestId === questId) {
      const nextActive = ALL_QUESTS.find(
        (cand) =>
          this.save.quests[cand.id]?.status === 'active' ||
          this.save.quests[cand.id]?.status === 'ready'
      );
      this.save.trackedQuestId = nextActive?.id || null;
    }
    this.saveNow(false);
    this.emitHud();
  }

  public advanceDialogue() {
    if (!this.dialogue) return;
    if (this.dialogue.lineIndex < this.dialogue.lines.length - 1) {
      this.dialogue.lineIndex += 1;
    } else {
      this.dialogue = null;
    }
    soundEngine.sfxClick();
    this.emitHud();
  }

  public closeDialogue() {
    this.dialogue = null;
    this.emitHud();
  }

  public openNpcShop(npcId: string) {
    const reg = REGIONS[this.save.regionId];
    const npc = reg.npcs.find((n) => n.id === npcId);
    if (!npc || !npc.shopStock) return;
    this.activeShopNpcName = npc.name;
    this.activeShopStock = npc.shopStock;
    this.dialogue = null;
    this.emitHud();
  }

  // === INTERNAL HELPERS ===
  private syncSetsFromSave() {
    this.openedChests = new Set(this.save.openedChests);
    this.brokenWalls = new Set(this.save.brokenWalls);
    this.defeatedBosses = new Set(this.save.defeatedBosses);
  }

  private getEquippedDef(uid: string | null): { def: ItemDef; upgrade: number } | null {
    if (!uid) return null;
    const item = this.save.inventory.find((i) => i.uid === uid);
    if (!item) return null;
    const def = ITEM_DEFS[item.defId];
    if (!def) return null;
    return { def, upgrade: item.upgradeLevel };
  }

  private computeStats() {
    const sk = this.save.unlockedSkills;
    const wep = this.getEquippedDef(this.save.equippedWeaponUid);
    const arm = this.getEquippedDef(this.save.equippedArmorUid);
    const shd = this.getEquippedDef(this.save.equippedShieldUid);

    const lvl = this.save.level;
    const baseHp = 130 + (lvl - 1) * 26;
    const baseStam = 95 + (lvl - 1) * 3;
    const baseAtk = 10 + (lvl - 1) * 4.2;
    const baseDef = 2 + (lvl - 1) * 1.4;

    const wepDmg = wep ? (wep.def.damage || 0) * getUpgradeMultiplier(wep.upgrade) : 6;
    const armHp = arm ? (arm.def.maxHp || 0) * getUpgradeMultiplier(arm.upgrade) : 0;
    const armDef = arm ? (arm.def.defense || 0) * getUpgradeMultiplier(arm.upgrade) : 0;
    const armStam = arm ? arm.def.maxStamina || 0 : 0;
    const shdDef = shd ? (shd.def.defense || 0) * getUpgradeMultiplier(shd.upgrade) : 0;
    const shdHp = shd ? (shd.def.maxHp || 0) * getUpgradeMultiplier(shd.upgrade) : 0;

    const meleeMult = 1 + (sk.blade_power || 0) * 0.1;
    const magicMult = 1 + (sk.arc_power || 0) * 0.12;
    const isMagic = wep?.def.weaponKind === 'staff';
    const attackPower = Math.round((baseAtk + wepDmg) * (isMagic ? magicMult : meleeMult));

    const maxHp = Math.round(baseHp + armHp + shdHp + (sk.blade_iron || 0) * 80);
    const maxStamina = Math.round(baseStam + armStam + (sk.arc_stamina || 0) * 25);
    const defense = Math.round((baseDef + armDef + shdDef) * (1 + (sk.blade_iron || 0) * 0.12));
    const critChance = Math.min(85, (wep?.def.critChance || 5) + (sk.blade_crit || 0) * 5);
    const critMult = 1.65 + (sk.shd_step || 0) * 0.2;
    const moveSpeed = (210 + (arm?.def.speedBonus || 0)) * (1 + (sk.shd_speed || 0) * 0.06);
    const blockPower = shd?.def.blockPower || 0;
    const vampiric = (sk.blade_vamp || 0) * 0.03;
    const stamRegen = 28 * (1 + (sk.arc_regen || 0) * 0.25);
    const dashCd = 1.0 * Math.max(0.4, 1 - (sk.shd_dash || 0) * 0.15);

    return {
      maxHp,
      maxStamina,
      attackPower,
      defense,
      critChance,
      critMult,
      moveSpeed,
      blockPower,
      vampiric,
      stamRegen,
      dashCd,
      weaponDef: wep?.def || ITEM_DEFS.rusty_sword,
      weaponUpgrade: wep?.upgrade || 0,
      armorDef: arm?.def || ITEM_DEFS.leather_armor,
      shieldDef: shd?.def || ITEM_DEFS.wooden_shield,
      attackSpeed: wep?.def.attackSpeed || 1,
    };
  }

  private countItem(defId: string): number {
    return this.save.inventory
      .filter((i) => i.defId === defId)
      .reduce((acc, i) => acc + i.qty, 0);
  }

  private consumeMaterial(defId: string, qty: number) {
    let rem = qty;
    for (const item of [...this.save.inventory]) {
      if (item.defId !== defId || rem <= 0) continue;
      const take = Math.min(rem, item.qty);
      item.qty -= take;
      rem -= take;
      if (item.qty <= 0) {
        this.save.inventory = this.save.inventory.filter((x) => x.uid !== item.uid);
      }
    }
  }

  private addItemToBag(defId: string, qty = 1) {
    const def = ITEM_DEFS[defId];
    if (!def) return;
    if (def.type === 'material' || def.type === 'consumable') {
      const existing = this.save.inventory.find((i) => i.defId === defId);
      if (existing) {
        existing.qty += qty;
        return;
      }
    }
    this.save.inventory.push({
      uid: `it_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      defId,
      qty,
      upgradeLevel: 0,
    });
  }

  private grantXp(amount: number) {
    if (this.save.level >= 100) return;
    this.save.xp += amount;
    let leveled = false;
    while (this.save.level < 100 && this.save.xp >= getXpForNextLevel(this.save.level)) {
      this.save.xp -= getXpForNextLevel(this.save.level);
      this.save.level += 1;
      this.save.skillPoints += this.save.level % 5 === 0 ? 2 : 1;
      leveled = true;
    }
    if (leveled) {
      const stats = this.computeStats();
      this.save.hp = stats.maxHp;
      this.save.stamina = stats.maxStamina;
      soundEngine.sfxLevelUp();
      this.pushToast(
        `Level Up! Lv ${this.save.level}`,
        '+1 Skill Point · Vitals Restored',
        'level'
      );
      this.spawnBurst(this.px + this.pw / 2, this.py + this.ph / 2, '#fbbf24', 24);
      this.evaluateQuests();
    }
  }

  private pushToast(title: string, subtitle: string | undefined, kind: ToastNotice['kind']) {
    const t: ToastNotice = {
      id: this.toastSeq++,
      title,
      subtitle,
      kind,
      timestamp: performance.now(),
    };
    this.toasts = [t, ...this.toasts].slice(0, 4);
  }

  private addFloatText(x: number, y: number, text: string, color: string, scale = 1) {
    this.floatTexts.push({
      x: x + (Math.random() - 0.5) * 16,
      y,
      text,
      color,
      life: 0.9,
      maxLife: 0.9,
      scale,
    });
  }

  private spawnBurst(x: number, y: number, color: string, count = 10) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 190;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        size: 3 + Math.random() * 4,
        color,
        life: 0.3 + Math.random() * 0.35,
        maxLife: 0.65,
        gravity: 340,
      });
    }
  }

  private loadRegion(regionId: RegionId, spawnX: number, spawnY: number, isTravel: boolean) {
    const reg = REGIONS[regionId];
    this.save.regionId = regionId;
    this.px = spawnX;
    this.py = spawnY;
    this.pvx = 0;
    this.pvy = 0;
    this.phoenixUsedInRegion = false;
    this.bossArenaSealed = false;
    this.bossIntroShown = false;
    this.projectiles = [];
    this.particles = [];
    this.drops = [];
    this.floatTexts = [];
    this.afterimages = [];
    this.brokenWallHp = {};
    for (const bw of reg.breakableWalls) {
      this.brokenWallHp[bw.id] = bw.hp;
    }

    if (!this.save.discoveredRegions.includes(regionId)) {
      this.save.discoveredRegions.push(regionId);
      this.pushToast(`Discovered: ${reg.name}`, reg.recommendedLevel, 'region');
    } else if (isTravel) {
      this.pushToast(reg.name, reg.subtitle, 'region');
    }

    // Spawn regular enemies
    this.enemies = reg.spawns.map((sp, i) => {
      const def = ENEMY_DEFS[sp.enemyId];
      return {
        id: `${regionId}_e_${i}`,
        def,
        x: sp.x,
        y: sp.y - def.height + 40,
        w: def.width,
        h: def.height,
        vx: 0,
        vy: 0,
        hp: def.maxHp,
        maxHp: def.maxHp,
        facing: -1,
        hurtTimer: 0,
        telegraphTimer: 0,
        phase: 1,
        animTime: Math.random() * 10,
        alive: true,
        originX: sp.x,
        originY: sp.y - def.height + 40,
        patrolDist: sp.patrolDist || 100,
        attackTimer: 0.8 + Math.random(),
        jumpTimer: 1.5,
        teleportTimer: 3,
        aiPhaseTimer: 0,
        pendingAttack: 'none',
        onGround: false,
      };
    });

    // Spawn Boss if not defeated yet (players can still fight boss on repeat visits if not in defeated list)
    const bs = reg.bossSpawn;
    if (!this.defeatedBosses.has(regionId)) {
      const bdef = ENEMY_DEFS[bs.enemyId];
      this.enemies.push({
        id: `boss_${regionId}`,
        def: bdef,
        x: bs.x,
        y: 660 - bdef.height,
        w: bdef.width,
        h: bdef.height,
        vx: 0,
        vy: 0,
        hp: bdef.maxHp,
        maxHp: bdef.maxHp,
        facing: -1,
        hurtTimer: 0,
        telegraphTimer: 0,
        phase: 1,
        animTime: 0,
        alive: true,
        originX: bs.x,
        originY: 660 - bdef.height,
        patrolDist: 160,
        attackTimer: 1.5,
        jumpTimer: 2,
        teleportTimer: 4,
        aiPhaseTimer: 0,
        pendingAttack: 'none',
        onGround: false,
      });
    }

    // Populate ambient biome particles
    this.ambient = Array.from({ length: 34 }, () => ({
      x: Math.random() * this.viewW,
      y: Math.random() * this.viewH,
      vx:
        reg.palette.particleKind === 'sand'
          ? -65 - Math.random() * 45
          : reg.palette.particleKind === 'ember' || reg.palette.particleKind === 'wisp'
          ? (Math.random() - 0.5) * 18
          : -18 - Math.random() * 14,
      vy:
        reg.palette.particleKind === 'ember' || reg.palette.particleKind === 'void'
          ? -25 - Math.random() * 35
          : reg.palette.particleKind === 'firefly'
          ? (Math.random() - 0.5) * 14
          : 18 + Math.random() * 28,
      size: 2 + Math.random() * 3,
      phase: Math.random() * Math.PI * 2,
    }));

    // Update music mood
    soundEngine.setMood(reg.palette.musicMood);
    this.evaluateQuests();
    this.camX = Math.max(0, Math.min(reg.width - this.viewW, this.px - this.viewW * 0.35));
    this.camY = Math.max(0, Math.min(reg.height - this.viewH, this.py - this.viewH * 0.6));
  }

  // === INPUT ===
  private handleKeyDown(e: KeyboardEvent) {
    soundEngine.unlock();
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
      e.preventDefault();
    }
    this.keys.add(k);

    if (this.mode !== 'playing' || this.pausedByModal) return;

    if (this.dialogue) {
      if (k === ' ' || k === 'enter' || k === 'f' || k === 'e') {
        this.advanceDialogue();
      } else if (k === 'escape') {
        this.closeDialogue();
      }
      return;
    }

    if (k === 'w' || k === 'arrowup' || k === ' ') {
      this.jumpBuffer = 0.14;
    } else if (k === 'j' || k === 'z') {
      this.performPrimaryAttack();
    } else if (k === 'k' || k === 'x') {
      this.performSpecialAttack();
    } else if (k === 'l') {
      this.performDash();
    } else if (k === 'f' || k === 'e') {
      this.tryInteract();
    } else if (k === 'q' || k === 'h') {
      this.useConsumable();
    } else if (k === '1') {
      this.switchWeaponType('sword');
    } else if (k === '2') {
      this.switchWeaponType('bow');
    } else if (k === '3') {
      this.switchWeaponType('staff');
    }
  }

  private handleKeyUp(e: KeyboardEvent) {
    this.keys.delete(e.key.toLowerCase());
  }

  private handleMouseDown(e: MouseEvent) {
    if (this.mode !== 'playing' || this.pausedByModal || this.dialogue) return;
    soundEngine.unlock();
    if (e.button === 0) {
      this.mouseDown = true;
      this.performPrimaryAttack();
    }
  }

  // === COMBAT ===
  private performPrimaryAttack() {
    if (this.attackCooldown > 0 || this.dashTimer > 0) return;
    const stats = this.computeStats();
    const kind = stats.weaponDef.weaponKind || 'sword';
    this.attackCooldown = 0.3 / stats.attackSpeed;
    this.attackTimer = 0.22;

    if (kind === 'sword') {
      soundEngine.sfxSlash(this.attackCombo);
      const reach = this.attackCombo === 2 ? 78 : 66;
      const dmgScale = this.attackCombo === 2 ? 1.32 : 1.0;
      const hitX = this.facing === 1 ? this.px + this.pw - 6 : this.px - reach + 6;
      const hitY = this.py - 8;
      this.hitEnemiesInRect(hitX, hitY, reach, this.ph + 16, stats.attackPower * dmgScale, true);
      this.hitBreakableWalls(hitX, hitY, reach, this.ph + 16, stats.attackPower * dmgScale);
      this.attackCombo = (this.attackCombo + 1) % 3;
      this.comboResetTimer = 0.8;
    } else if (kind === 'bow') {
      soundEngine.sfxBow();
      const extraShots = this.save.unlockedSkills.arc_triple || 0;
      const count = 1 + extraShots * 2;
      for (let i = 0; i < count; i++) {
        const spread = count === 1 ? 0 : (i - Math.floor(count / 2)) * 0.14;
        const speed = 640;
        const vx = Math.cos(spread) * speed * this.facing;
        const vy = Math.sin(spread) * speed - 45;
        this.projectiles.push({
          x: this.px + this.pw / 2 + this.facing * 12,
          y: this.py + 18,
          vx,
          vy,
          fromPlayer: true,
          kind: 'arrow',
          color: stats.weaponDef.color,
          radius: 7,
          angle: Math.atan2(vy, vx),
          damage: stats.attackPower * 0.96,
          life: 1.5,
          gravity: 220,
        });
      }
    } else {
      // Magic Staff
      soundEngine.sfxCast();
      const extraShots = this.save.unlockedSkills.arc_triple || 0;
      const count = 1 + extraShots * 2;
      for (let i = 0; i < count; i++) {
        const spread = count === 1 ? 0 : (i - Math.floor(count / 2)) * 0.16;
        const speed = 500;
        this.projectiles.push({
          x: this.px + this.pw / 2 + this.facing * 14,
          y: this.py + 18,
          vx: Math.cos(spread) * speed * this.facing,
          vy: Math.sin(spread) * speed,
          fromPlayer: true,
          kind: 'magic',
          color: stats.weaponDef.color,
          radius: 9,
          angle: spread,
          damage: stats.attackPower * 1.12,
          life: 1.5,
          gravity: 0,
        });
      }
    }
  }

  private performSpecialAttack() {
    if (this.specialCooldown > 0 || this.save.stamina < 28) return;
    const stats = this.computeStats();
    this.save.stamina -= 28;
    this.specialCooldown = 2.6;
    this.specialTimer = 0.36;
    const kind = stats.weaponDef.weaponKind || 'sword';
    const whirlRank = this.save.unlockedSkills.blade_whirl || 0;
    const novaRank = this.save.unlockedSkills.arc_nova || 0;

    soundEngine.sfxCast();
    this.triggerShake(0.2, 6);

    const radius = 120 + whirlRank * 18;
    const mult = 1.9 + whirlRank * 0.25 + novaRank * 0.35;

    // AoE hit around player
    this.hitEnemiesInRect(
      this.px + this.pw / 2 - radius,
      this.py + this.ph / 2 - radius,
      radius * 2,
      radius * 2,
      stats.attackPower * mult,
      kind === 'sword'
    );
    this.hitBreakableWalls(
      this.px + this.pw / 2 - radius,
      this.py + this.ph / 2 - radius,
      radius * 2,
      radius * 2,
      stats.attackPower * mult
    );

    // Fire piercing wave or radial arcane bolts
    if (kind === 'staff' || novaRank > 0) {
      const bolts = 6 + novaRank * 2;
      for (let i = 0; i < bolts; i++) {
        const ang = (i / bolts) * Math.PI * 2;
        this.projectiles.push({
          x: this.px + this.pw / 2,
          y: this.py + this.ph / 2,
          vx: Math.cos(ang) * 420,
          vy: Math.sin(ang) * 420,
          fromPlayer: true,
          kind: 'magic',
          color: '#c084fc',
          radius: 10,
          angle: ang,
          damage: stats.attackPower * 0.85,
          life: 0.75,
          gravity: 0,
          pierce: true,
          hitIds: new Set(),
        });
      }
    } else if (kind === 'bow') {
      for (let i = -2; i <= 2; i++) {
        const ang = i * 0.14;
        const vx = Math.cos(ang) * 680 * this.facing;
        const vy = Math.sin(ang) * 680;
        this.projectiles.push({
          x: this.px + this.pw / 2,
          y: this.py + 18,
          vx,
          vy,
          fromPlayer: true,
          kind: 'arrow',
          color: '#38bdf8',
          radius: 8,
          angle: Math.atan2(vy, vx),
          damage: stats.attackPower * 1.15,
          life: 1.4,
          gravity: 90,
          pierce: true,
          hitIds: new Set(),
        });
      }
    }

    this.spawnBurst(this.px + this.pw / 2, this.py + this.ph / 2, '#fbbf24', 18);
  }

  private performDash() {
    if (this.dashCooldown > 0 || this.save.stamina < 16) return;
    const stats = this.computeStats();
    this.save.stamina -= 16;
    this.dashCooldown = stats.dashCd;
    this.dashTimer = 0.18;
    const extraInvuln = (this.save.unlockedSkills.shd_double || 0) * 0.12;
    this.invulnTimer = Math.max(this.invulnTimer, 0.28 + extraInvuln);
    this.pvx = this.facing * 560;
    this.pvy = 0;
    soundEngine.sfxDash();
  }

  private hitEnemiesInRect(
    rx: number,
    ry: number,
    rw: number,
    rh: number,
    rawDmg: number,
    isMelee: boolean
  ) {
    const stats = this.computeStats();
    for (const en of this.enemies) {
      if (!en.alive) continue;
      if (rx < en.x + en.w && rx + rw > en.x && ry < en.y + en.h && ry + rh > en.y) {
        this.damageEnemy(en, rawDmg, isMelee, stats);
      }
    }
  }

  private damageEnemy(
    en: ActiveEnemy,
    rawDmg: number,
    isMelee: boolean,
    stats = this.computeStats()
  ) {
    const isCrit = Math.random() * 100 < stats.critChance;
    let dmg = Math.round(rawDmg * (isCrit ? stats.critMult : 1) * (0.92 + Math.random() * 0.16));
    if (en.def.behavior === 'shielder' && en.facing !== this.facing) {
      dmg = Math.round(dmg * 0.72);
    }
    en.hp -= dmg;
    en.hurtTimer = 0.14;
    if (!en.def.isBoss) {
      en.vx = (en.x + en.w / 2 > this.px + this.pw / 2 ? 1 : -1) * 145;
      en.vy = -120;
    }

    soundEngine.sfxHit(isCrit);
    this.addFloatText(
      en.x + en.w / 2,
      en.y - 6,
      isCrit ? `${dmg}!` : `${dmg}`,
      isCrit ? '#fbbf24' : '#f8fafc',
      isCrit ? 1.35 : 1.0
    );
    this.spawnBurst(en.x + en.w / 2, en.y + en.h / 2, isCrit ? '#fbbf24' : en.def.accent, 7);
    if (isCrit) {
      this.hitstop = 0.04;
      this.triggerShake(0.12, 4.5);
    } else {
      this.triggerShake(0.06, 2);
    }

    if (isMelee && stats.vampiric > 0) {
      const heal = Math.max(1, Math.round(dmg * stats.vampiric));
      this.save.hp = Math.min(stats.maxHp, this.save.hp + heal);
    }

    // Boss phase 2 transition at 50% HP
    if (en.def.isBoss && en.phase === 1 && en.hp > 0 && en.hp <= en.maxHp * 0.5) {
      en.phase = 2;
      soundEngine.sfxBossRoar();
      this.triggerShake(0.35, 9);
      this.pushToast(`${en.def.name} Enraged!`, 'Phase 2 · Attacks intensified', 'boss');
      this.spawnBurst(en.x + en.w / 2, en.y + en.h / 2, en.def.accent, 28);
    }

    if (en.hp <= 0) {
      this.killEnemy(en);
    }
  }

  private killEnemy(en: ActiveEnemy) {
    en.alive = false;
    this.save.totalKills += 1;
    this.save.killsByEnemy[en.def.id] = (this.save.killsByEnemy[en.def.id] || 0) + 1;
    this.save.killsByRegion[this.save.regionId] =
      (this.save.killsByRegion[this.save.regionId] || 0) + 1;

    this.grantXp(en.def.xpReward);
    const coins =
      en.def.coinMin + Math.floor(Math.random() * (en.def.coinMax - en.def.coinMin + 1));
    this.drops.push({
      id: `coin_${Date.now()}_${Math.random()}`,
      x: en.x + en.w / 2,
      y: en.y + en.h / 2,
      vy: -220,
      kind: 'coin',
      amount: coins,
      bob: Math.random() * 6,
    });

    for (const d of en.def.drops) {
      if (Math.random() <= d.chance) {
        const qty = d.min ? d.min + Math.floor(Math.random() * ((d.max || d.min) - d.min + 1)) : 1;
        this.drops.push({
          id: `drop_${Date.now()}_${Math.random()}`,
          x: en.x + en.w / 2 + (Math.random() - 0.5) * 40,
          y: en.y + en.h / 2,
          vy: -260 - Math.random() * 80,
          kind: 'item',
          amount: qty,
          defId: d.defId,
          rarity: ITEM_DEFS[d.defId]?.rarity || 'common',
          bob: Math.random() * 6,
        });
      }
    }

    this.spawnBurst(en.x + en.w / 2, en.y + en.h / 2, en.def.color, en.def.isBoss ? 48 : 16);

    if (en.def.isBoss) {
      this.bossArenaSealed = false;
      this.defeatedBosses.add(this.save.regionId);
      if (!this.save.defeatedBosses.includes(this.save.regionId)) {
        this.save.defeatedBosses.push(this.save.regionId);
      }
      soundEngine.setMood(REGIONS[this.save.regionId].palette.musicMood);
      soundEngine.sfxLevelUp();
      this.triggerShake(0.45, 10);
      this.pushToast(`Boss Defeated: ${en.def.name}`, 'Next Realm Portal Unlocked!', 'boss');

      // Victory screen when Final Dark World boss falls!
      if (this.save.regionId === 'final_dark_world') {
        this.mode = 'victory';
      }
      this.saveNow(false);
    }

    this.evaluateQuests();
  }

  private hitBreakableWalls(rx: number, ry: number, rw: number, rh: number, dmg: number) {
    const reg = REGIONS[this.save.regionId];
    for (const bw of reg.breakableWalls) {
      if (this.brokenWalls.has(bw.id)) continue;
      if (rx < bw.x + bw.w && rx + rw > bw.x && ry < bw.y + bw.h && ry + rh > bw.y) {
        this.brokenWallHp[bw.id] = (this.brokenWallHp[bw.id] ?? bw.hp) - dmg;
        this.spawnBurst(bw.x + bw.w / 2, bw.y + bw.h / 2, '#fbbf24', 6);
        if (this.brokenWallHp[bw.id] <= 0) {
          this.brokenWalls.add(bw.id);
          if (!this.save.brokenWalls.includes(bw.id)) this.save.brokenWalls.push(bw.id);
          soundEngine.sfxWallBreak();
          this.triggerShake(0.22, 6);
          this.spawnBurst(bw.x + bw.w / 2, bw.y + bw.h / 2, '#d4af37', 22);
          this.discoverSecret(bw.secretId);
        }
      }
    }
  }

  private discoverSecret(secretId: string) {
    if (this.save.foundSecrets.includes(secretId)) return;
    this.save.foundSecrets.push(secretId);
    const reg = REGIONS[this.save.regionId];
    const sec = reg.secrets.find((s) => s.id === secretId);
    soundEngine.sfxChest();
    this.pushToast('Secret Area Discovered!', sec?.name || 'Hidden Chamber', 'secret');
    this.grantXp(120 * reg.index);
    this.evaluateQuests();
  }

  private damagePlayer(rawDmg: number, fromX: number) {
    if (this.invulnTimer > 0 || this.mode !== 'playing') return;
    const stats = this.computeStats();
    const mitigated = Math.max(1, Math.round(rawDmg - stats.defense * 0.65));
    const blockedDmg =
      stats.blockPower > 0 && ((fromX > this.px && this.facing === 1) || (fromX < this.px && this.facing === -1))
        ? Math.max(1, Math.round(mitigated * (1 - stats.blockPower * 0.004)))
        : mitigated;

    this.save.hp -= blockedDmg;
    this.hurtTimer = 0.22;
    this.invulnTimer = 0.72;
    this.pvx = (this.px < fromX ? -1 : 1) * 210;
    this.pvy = -190;
    soundEngine.sfxPlayerHurt();
    this.triggerShake(0.16, 5);
    this.addFloatText(this.px + this.pw / 2, this.py - 8, `-${blockedDmg}`, '#ef4444', 1.15);

    if (this.save.hp <= 0) {
      if ((this.save.unlockedSkills.shd_phoenix || 0) > 0 && !this.phoenixUsedInRegion) {
        this.phoenixUsedInRegion = true;
        this.save.hp = Math.round(stats.maxHp * 0.45);
        this.invulnTimer = 2.0;
        soundEngine.sfxLevelUp();
        this.spawnBurst(this.px + this.pw / 2, this.py + this.ph / 2, '#fb923c', 30);
        this.pushToast('Phoenix Revival!', 'Restored with 45% Health', 'level');
      } else {
        this.save.hp = 0;
        this.mode = 'gameover';
        this.emitHud();
      }
    }
  }

  private triggerShake(dur: number, power: number) {
    if (!this.save.settings.screenShake) return;
    this.shakeTimer = Math.max(this.shakeTimer, dur);
    this.shakePower = Math.max(this.shakePower, power);
  }

  // === INTERACTIONS ===
  private getNearInteractPrompt(): string | null {
    const reg = REGIONS[this.save.regionId];
    const cx = this.px + this.pw / 2;
    const cy = this.py + this.ph / 2;

    for (const npc of reg.npcs) {
      if (Math.hypot(cx - npc.x, cy - (npc.y - 24)) < 72) {
        return `[F] Talk to ${npc.name}`;
      }
    }
    for (const ch of reg.chests) {
      if (!this.openedChests.has(ch.id) && Math.hypot(cx - ch.x, cy - ch.y) < 62) {
        return `[F] Open ${ch.rarity.toUpperCase()} Chest`;
      }
    }
    for (const p of reg.portals) {
      if (Math.hypot(cx - p.x, cy - (p.y - 40)) < 76) {
        const locked = p.requiredBoss && !this.defeatedBosses.has(p.requiredBoss);
        return locked ? `Defeat Boss to unlock ${p.label}` : `[F] Enter ${p.label}`;
      }
    }
    for (const s of reg.shrines) {
      if (Math.hypot(cx - s.x, cy - (s.y - 20)) < 68) {
        return `[F] Rest at ${s.name}`;
      }
    }
    return null;
  }

  private tryInteract() {
    const reg = REGIONS[this.save.regionId];
    const cx = this.px + this.pw / 2;
    const cy = this.py + this.ph / 2;

    // 1. NPCs
    for (const npc of reg.npcs) {
      if (Math.hypot(cx - npc.x, cy - (npc.y - 24)) < 72) {
        this.openNpcDialogue(npc);
        return;
      }
    }

    // 2. Chests
    for (const ch of reg.chests) {
      if (!this.openedChests.has(ch.id) && Math.hypot(cx - ch.x, cy - ch.y) < 62) {
        this.openedChests.add(ch.id);
        this.save.openedChests.push(ch.id);
        this.save.totalChestsOpened += 1;
        this.save.coins += ch.coins;
        for (const it of ch.items) {
          this.addItemToBag(it.defId, it.qty);
        }
        soundEngine.sfxChest();
        this.spawnBurst(ch.x, ch.y, '#fbbf24', 20);
        const itemNames = ch.items.map((x) => ITEM_DEFS[x.defId]?.name).filter(Boolean).join(', ');
        this.pushToast('Treasure Found!', `+${ch.coins}g · ${itemNames}`, 'loot');
        if (ch.secret && ch.secretId) this.discoverSecret(ch.secretId);
        this.evaluateQuests();
        this.saveNow(false);
        this.emitHud();
        return;
      }
    }

    // 3. Portals
    for (const p of reg.portals) {
      if (Math.hypot(cx - p.x, cy - (p.y - 40)) < 76) {
        if (p.requiredBoss && !this.defeatedBosses.has(p.requiredBoss)) {
          this.pushToast('Portal Sealed', 'Defeat the region boss first!', 'boss');
          return;
        }
        soundEngine.sfxPortal();
        this.loadRegion(p.targetRegion, p.targetX, p.targetY, true);
        this.saveNow(false);
        this.emitHud();
        return;
      }
    }

    // 4. Healing Shrines
    for (const s of reg.shrines) {
      if (Math.hypot(cx - s.x, cy - (s.y - 20)) < 68) {
        const stats = this.computeStats();
        this.save.hp = stats.maxHp;
        this.save.stamina = stats.maxStamina;
        this.phoenixUsedInRegion = false;
        soundEngine.sfxPotion();
        this.spawnBurst(s.x, s.y - 20, '#fbbf24', 20);
        this.saveNow(true);
        this.emitHud();
        return;
      }
    }
  }

  private openNpcDialogue(npc: NpcDef) {
    if (!this.save.talkedNpcs.includes(npc.id)) {
      this.save.talkedNpcs.push(npc.id);
    }
    this.evaluateQuests();

    const availableQuestIds = ALL_QUESTS.filter(
      (q) =>
        q.giverNpcId === npc.id &&
        this.save.quests[q.id]?.status === 'available' &&
        (!q.prereqQuestId || this.save.quests[q.prereqQuestId]?.status === 'completed')
    ).map((q) => q.id);

    const readyQuestIds = ALL_QUESTS.filter(
      (q) => q.giverNpcId === npc.id && this.save.quests[q.id]?.status === 'ready'
    ).map((q) => q.id);

    this.dialogue = {
      npcId: npc.id,
      npcName: npc.name,
      npcRole: npc.role,
      color: npc.color,
      accent: npc.accent,
      lines: npc.greeting,
      lineIndex: 0,
      shopStock: npc.shopStock,
      regionId: this.save.regionId,
      availableQuestIds,
      readyQuestIds,
    };
    soundEngine.sfxClick();
    this.emitHud();
  }

  // === QUEST EVALUATOR ===
  private evaluateQuests() {
    for (const q of ALL_QUESTS) {
      const qp = this.save.quests[q.id];
      if (!qp || qp.status === 'completed' || qp.status === 'available') continue;
      let val = qp.progress;

      switch (q.goalType) {
        case 'talk_npc':
          val = q.targetId && this.save.talkedNpcs.includes(q.targetId) ? 1 : 0;
          break;
        case 'discover_region':
          val = q.targetId
            ? this.save.discoveredRegions.includes(q.targetId as RegionId)
              ? 1
              : 0
            : this.save.discoveredRegions.length;
          break;
        case 'kill_enemy':
          val = q.targetId ? this.save.killsByEnemy[q.targetId] || 0 : 0;
          break;
        case 'kill_any_in_region':
          val = q.targetId ? this.save.killsByRegion[q.targetId] || 0 : 0;
          break;
        case 'kill_total':
          val = this.save.totalKills;
          break;
        case 'defeat_boss':
          val = q.targetId
            ? Object.values(ENEMY_DEFS).some(
                (e) => e.id === q.targetId && this.save.defeatedBosses.includes(e.regionId)
              )
              ? 1
              : 0
            : this.save.defeatedBosses.length;
          break;
        case 'collect_item':
          val = q.targetId ? this.countItem(q.targetId) : 0;
          break;
        case 'open_chest':
          val = this.save.totalChestsOpened;
          break;
        case 'discover_secret':
          val = q.targetId && this.save.foundSecrets.includes(q.targetId) ? 1 : 0;
          break;
        case 'reach_level':
          val = this.save.level;
          break;
        case 'upgrade_weapon':
          val = this.save.totalUpgrades;
          break;
        case 'craft_item':
          val = this.save.totalCrafts;
          break;
      }

      qp.progress = Math.min(q.targetCount, val);
      if (qp.progress >= q.targetCount && qp.status === 'active') {
        qp.status = 'ready';
        if (!q.giverNpcId) {
          // Auto-hint ready
          this.pushToast('Quest Ready!', `${q.title} — Claim in Quest Log`, 'quest');
        } else {
          this.pushToast('Objective Complete', `${q.title} — Return to NPC`, 'quest');
        }
      }
    }
  }

  // === MAIN LOOP ===
  private startLoop() {
    this.lastTs = performance.now();
    const tick = (ts: number) => {
      const rawDt = (ts - this.lastTs) / 1000;
      this.lastTs = ts;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      this.elapsed += dt;
      if (this.mode === 'playing' && !this.pausedByModal && !this.dialogue) {
        this.save.playTimeSec += dt;
        if (this.hitstop > 0) {
          this.hitstop -= dt;
        } else {
          this.updateSimulation(dt);
        }
        this.autosaveTimer += dt;
        if (this.autosaveTimer >= 35) {
          this.autosaveTimer = 0;
          this.saveNow(false);
        }
      } else {
        this.updateAmbient(dt);
      }

      this.render();

      this.hudTimer += dt;
      if (this.hudTimer >= 0.08) {
        this.hudTimer = 0;
        // Expire old toasts
        const now = performance.now();
        this.toasts = this.toasts.filter((t) => now - t.timestamp < 3600);
        this.emitHud();
      }

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private updateSimulation(dt: number) {
    const reg = REGIONS[this.save.regionId];
    const stats = this.computeStats();

    // Timers
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.attackTimer = Math.max(0, this.attackTimer - dt);
    this.comboResetTimer = Math.max(0, this.comboResetTimer - dt);
    if (this.comboResetTimer === 0) this.attackCombo = 0;
    this.specialCooldown = Math.max(0, this.specialCooldown - dt);
    this.specialTimer = Math.max(0, this.specialTimer - dt);
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.dashTimer = Math.max(0, this.dashTimer - dt);
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    this.hazardTick = Math.max(0, this.hazardTick - dt);
    this.shakeTimer = Math.max(0, this.shakeTimer - dt);

    // Stamina regen
    this.save.stamina = Math.min(stats.maxStamina, this.save.stamina + stats.stamRegen * dt);

    // Continuous attack if holding mouse/key
    if (this.mouseDown && this.attackCooldown <= 0) {
      this.performPrimaryAttack();
    }

    // Player Movement
    const left = this.keys.has('a') || this.keys.has('arrowleft');
    const right = this.keys.has('d') || this.keys.has('arrowright');
    const running = this.keys.has('shift');

    if (this.dashTimer > 0) {
      this.afterimages.push({ x: this.px, y: this.py, alpha: 0.9, facing: this.facing });
    } else {
      const moveDir = (right ? 1 : 0) - (left ? 1 : 0);
      if (moveDir !== 0) {
        this.facing = moveDir as 1 | -1;
        const targetSpd = stats.moveSpeed * (running ? 1.45 : 1.0);
        this.pvx += (moveDir * targetSpd - this.pvx) * Math.min(1, dt * 16);
      } else {
        this.pvx *= this.onGround ? 0.72 : 0.94;
        if (Math.abs(this.pvx) < 6) this.pvx = 0;
      }
      this.pvy += GRAVITY * dt;
    }

    // Coyote time & Jump buffer
    if (this.onGround) {
      this.coyoteTimer = 0.12;
      this.jumpsUsed = 0;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.jumpBuffer > 0) {
      if (this.coyoteTimer > 0) {
        this.pvy = BASE_JUMP - (this.save.unlockedSkills.shd_double || 0) * 28;
        this.onGround = false;
        this.coyoteTimer = 0;
        this.jumpsUsed = 1;
        this.jumpBuffer = 0;
        soundEngine.sfxJump(false);
        this.spawnBurst(this.px + this.pw / 2, this.py + this.ph, '#cbd5e1', 5);
      } else if (this.jumpsUsed < 2) {
        this.pvy = DOUBLE_JUMP - (this.save.unlockedSkills.shd_double || 0) * 28;
        this.jumpsUsed = 2;
        this.jumpBuffer = 0;
        soundEngine.sfxJump(true);
        this.spawnBurst(this.px + this.pw / 2, this.py + this.ph, '#e0f2fe', 8);
      }
    }

    // Apply player velocity & platform collisions
    this.px += this.pvx * dt;
    for (const p of reg.platforms) {
      if (p.kind !== 'wall') continue;
      if (this.px < p.x + p.w && this.px + this.pw > p.x && this.py < p.y + p.h && this.py + this.ph > p.y) {
        if (this.pvx > 0) this.px = p.x - this.pw;
        else if (this.pvx < 0) this.px = p.x + p.w;
        this.pvx = 0;
      }
    }
    // Sealed Boss Arena left barrier
    if (this.bossArenaSealed && this.px < reg.bossSpawn.arenaLeft) {
      this.px = reg.bossSpawn.arenaLeft;
    }
    // Breakable walls solid until broken
    for (const bw of reg.breakableWalls) {
      if (this.brokenWalls.has(bw.id)) continue;
      if (this.px < bw.x + bw.w && this.px + this.pw > bw.x && this.py < bw.y + bw.h && this.py + this.ph > bw.y) {
        if (this.pvx > 0) this.px = bw.x - this.pw;
        else if (this.pvx < 0) this.px = bw.x + bw.w;
        this.pvx = 0;
      }
    }

    const prevBottom = this.py + this.ph;
    this.py += this.pvy * dt;
    this.onGround = false;

    for (const p of reg.platforms) {
      if (p.kind === 'wall') continue;
      const horiz = this.px + this.pw > p.x + 2 && this.px < p.x + p.w - 2;
      if (!horiz) continue;

      if (p.kind === 'cave_ceiling') {
        if (this.py < p.y + p.h && this.pvy < 0) {
          this.py = p.y + p.h;
          this.pvy = 0;
        }
        continue;
      }

      if (p.kind === 'platform' || p.kind === 'bridge') {
        // One-way top collision unless holding down
        if (
          this.pvy >= 0 &&
          !this.keys.has('s') &&
          !this.keys.has('arrowdown') &&
          prevBottom <= p.y + 12 &&
          this.py + this.ph >= p.y
        ) {
          this.py = p.y - this.ph;
          this.pvy = 0;
          this.onGround = true;
        }
      } else {
        // Solid ground
        if (this.pvy >= 0 && prevBottom <= p.y + 28 && this.py + this.ph >= p.y) {
          this.py = p.y - this.ph;
          this.pvy = 0;
          this.onGround = true;
        }
      }
    }

    // Hazards (water / lava / poison / spikes / ice)
    for (const h of reg.hazards) {
      if (this.px < h.x + h.w && this.px + this.pw > h.x && this.py < h.y + h.h && this.py + this.ph > h.y) {
        if (h.kind === 'water') {
          this.pvx *= 0.94;
          if (this.pvy > 90) this.pvy = 90;
        } else if (h.kind === 'ice') {
          this.pvx *= 1.015;
        } else if (h.damage && this.hazardTick <= 0) {
          this.damagePlayer(h.damage, h.x + h.w / 2);
          this.hazardTick = 0.65;
          if (h.kind === 'lava') this.pvy = -440;
        }
      }
    }

    // Respawn safety if somehow falling off bottom
    if (this.py > reg.height + 60) {
      this.px = Math.max(120, this.px - 160);
      this.py = 500;
      this.pvy = 0;
    }

    // Update animation clock & fade afterimages
    this.animTime += dt;
    this.afterimages = this.afterimages
      .map((a) => ({ ...a, alpha: a.alpha - dt * 5 }))
      .filter((a) => a.alpha > 0);

    // Check secret zones
    for (const sec of reg.secrets) {
      if (
        !this.save.foundSecrets.includes(sec.id) &&
        this.px > sec.x &&
        this.px < sec.x + sec.w &&
        this.py > sec.y &&
        this.py < sec.y + sec.h
      ) {
        this.discoverSecret(sec.id);
      }
    }

    // Update Enemies & Bosses
    this.updateEnemies(dt, reg);

    // Update Projectiles
    this.updateProjectiles(dt, reg);

    // Update Drops
    this.updateDrops(dt, reg);

    // Update Particles & Float Texts
    this.particles = this.particles
      .map((pt) => ({
        ...pt,
        x: pt.x + pt.vx * dt,
        y: pt.y + pt.vy * dt,
        vy: pt.vy + pt.gravity * dt,
        life: pt.life - dt,
      }))
      .filter((pt) => pt.life > 0);

    this.floatTexts = this.floatTexts
      .map((ft) => ({ ...ft, y: ft.y - 38 * dt, life: ft.life - dt }))
      .filter((ft) => ft.life > 0);

    this.updateAmbient(dt);

    // Smooth camera follow
    const targetCamX = Math.max(
      0,
      Math.min(reg.width - this.viewW, this.px + this.pw / 2 - this.viewW * 0.42 + this.facing * 40)
    );
    const targetCamY = Math.max(
      0,
      Math.min(reg.height - this.viewH, this.py + this.ph / 2 - this.viewH * 0.56)
    );
    this.camX += (targetCamX - this.camX) * Math.min(1, dt * 7);
    this.camY += (targetCamY - this.camY) * Math.min(1, dt * 7);
  }

  private updateEnemies(dt: number, reg: typeof REGIONS[RegionId]) {
    const pcx = this.px + this.pw / 2;
    const pcy = this.py + this.ph / 2;

    for (const en of this.enemies) {
      if (!en.alive) continue;
      en.hurtTimer = Math.max(0, en.hurtTimer - dt);
      en.attackTimer = Math.max(0, en.attackTimer - dt);
      en.telegraphTimer = Math.max(0, en.telegraphTimer - dt);
      en.jumpTimer = Math.max(0, en.jumpTimer - dt);
      en.teleportTimer = Math.max(0, en.teleportTimer - dt);
      en.animTime += dt;

      const ecx = en.x + en.w / 2;
      const ecy = en.y + en.h / 2;
      const dist = Math.hypot(pcx - ecx, pcy - ecy);
      const aggro = dist < en.def.aggroRange;

      // Boss activation & arena sealing
      if (en.def.isBoss && aggro && !this.bossIntroShown && this.px > reg.bossSpawn.arenaLeft + 30) {
        this.bossIntroShown = true;
        this.bossArenaSealed = true;
        soundEngine.sfxBossRoar();
        soundEngine.setMood('boss');
        this.pushToast(en.def.name, en.def.bossTitle, 'boss');
      }

      if (aggro) {
        en.facing = pcx >= ecx ? 1 : -1;
        const speedMult = en.def.isBoss && en.phase === 2 ? 1.32 : 1.0;

        // Teleport behavior
        if (en.def.behavior === 'teleporter' && en.teleportTimer <= 0 && dist > 120) {
          en.teleportTimer = en.def.isBoss ? (en.phase === 2 ? 3.2 : 4.6) : 4.5;
          const destX = Math.max(
            en.def.isBoss ? reg.bossSpawn.arenaLeft + 40 : 120,
            Math.min(
              en.def.isBoss ? reg.bossSpawn.arenaRight - en.w - 40 : reg.width - 120,
              pcx + (Math.random() < 0.5 ? -160 : 160)
            )
          );
          this.spawnBurst(ecx, ecy, en.def.accent, 14);
          en.x = destX;
          this.spawnBurst(en.x + en.w / 2, ecy, en.def.accent, 14);
        }

        // Flying movement
        if (en.def.behavior === 'flyer') {
          const targetY = pcy - 70 + Math.sin(en.animTime * 3) * 30;
          const dx = pcx - ecx;
          const dy = targetY - ecy;
          const len = Math.max(1, Math.hypot(dx, dy));
          en.vx += ((dx / len) * en.def.speed * speedMult - en.vx) * Math.min(1, dt * 4);
          en.vy += ((dy / len) * en.def.speed * speedMult - en.vy) * Math.min(1, dt * 4);
        } else {
          // Ground chase
          const desiredDist = en.def.behavior === 'ranged' ? 220 : 30;
          if (Math.abs(pcx - ecx) > desiredDist) {
            en.vx += (en.facing * en.def.speed * speedMult - en.vx) * Math.min(1, dt * 5);
          } else if (en.def.behavior === 'ranged' && Math.abs(pcx - ecx) < 120) {
            en.vx += (-en.facing * en.def.speed * 0.7 - en.vx) * Math.min(1, dt * 5);
          } else {
            en.vx *= 0.86;
          }

          if (en.def.behavior === 'jumper' && en.onGround && en.jumpTimer <= 0) {
            en.vy = -420;
            en.jumpTimer = 1.6;
          }
          en.vy += GRAVITY * dt;
        }

        // Telegraphed attacks
        if (en.attackTimer <= 0 && en.pendingAttack === 'none') {
          if (en.def.isBoss) {
            en.telegraphTimer = en.phase === 2 ? 0.36 : 0.5;
            const roll = Math.random();
            if (roll < 0.35) en.pendingAttack = 'spread';
            else if (roll < 0.68) en.pendingAttack = 'slam';
            else en.pendingAttack = 'charge';
            en.attackTimer = (en.def.attackCooldown / (en.phase === 2 ? 1.35 : 1)) + en.telegraphTimer;
          } else if (en.def.behavior === 'ranged' || en.def.projectileColor) {
            en.telegraphTimer = 0.28;
            en.pendingAttack = 'ranged';
            en.attackTimer = en.def.attackCooldown + 0.3;
          }
        }

        // Execute telegraphed attack once telegraph ends
        if (en.pendingAttack !== 'none' && en.telegraphTimer <= 0) {
          this.executeEnemyAttack(en, pcx, pcy);
          en.pendingAttack = 'none';
        }
      } else {
        // Gentle patrol
        if (Math.abs(en.x - en.originX) > en.patrolDist) {
          en.facing = en.x > en.originX ? -1 : 1;
        }
        en.vx = en.facing * en.def.speed * 0.42;
        if (en.def.behavior !== 'flyer') {
          en.vy += GRAVITY * dt;
        } else {
          en.vy = Math.sin(en.animTime * 2) * 28;
        }
      }

      // Move & collide ground
      en.x += en.vx * dt;
      en.y += en.vy * dt;
      en.onGround = false;

      if (en.def.behavior !== 'flyer') {
        for (const p of reg.platforms) {
          if (p.kind === 'wall' || p.kind === 'cave_ceiling') continue;
          if (en.x + en.w > p.x && en.x < p.x + p.w && en.vy >= 0) {
            if (en.y + en.h >= p.y && en.y + en.h <= p.y + 32) {
              en.y = p.y - en.h;
              en.vy = 0;
              en.onGround = true;
            }
          }
        }
      }

      // Clamp boss inside arena
      if (en.def.isBoss) {
        en.x = Math.max(reg.bossSpawn.arenaLeft + 8, Math.min(reg.bossSpawn.arenaRight - en.w - 8, en.x));
        if (en.def.behavior === 'flyer') {
          en.y = Math.max(240, Math.min(660 - en.h - 20, en.y));
        }
      }

      // Contact damage to player
      if (
        this.px < en.x + en.w - 6 &&
        this.px + this.pw > en.x + 6 &&
        this.py < en.y + en.h - 6 &&
        this.py + this.ph > en.y + 6
      ) {
        this.damagePlayer(en.def.damage, ecx);
      }
    }
  }

  private executeEnemyAttack(en: ActiveEnemy, pcx: number, pcy: number) {
    const ecx = en.x + en.w / 2;
    const ecy = en.y + en.h / 2;
    const col = en.def.projectileColor || en.def.accent;

    if (en.pendingAttack === 'ranged') {
      const ang = Math.atan2(pcy - ecy, pcx - ecx);
      this.projectiles.push({
        x: ecx,
        y: ecy,
        vx: Math.cos(ang) * 320,
        vy: Math.sin(ang) * 320,
        fromPlayer: false,
        kind: 'boss_orb',
        color: col,
        radius: 8,
        angle: ang,
        damage: en.def.damage * 0.85,
        life: 2.2,
        gravity: 0,
      });
    } else if (en.pendingAttack === 'spread') {
      const count = en.phase === 2 ? 7 : 5;
      const baseAng = Math.atan2(pcy - ecy, pcx - ecx);
      for (let i = 0; i < count; i++) {
        const ang = baseAng + (i - Math.floor(count / 2)) * 0.22;
        this.projectiles.push({
          x: ecx,
          y: ecy,
          vx: Math.cos(ang) * 340,
          vy: Math.sin(ang) * 340,
          fromPlayer: false,
          kind: 'boss_orb',
          color: col,
          radius: 10,
          angle: ang,
          damage: en.def.damage * 0.78,
          life: 2.4,
          gravity: 0,
        });
      }
    } else if (en.pendingAttack === 'slam') {
      this.triggerShake(0.24, 6);
      // Ground shockwaves both ways
      [-1, 1].forEach((dir) => {
        this.projectiles.push({
          x: ecx,
          y: 644,
          vx: dir * (en.phase === 2 ? 380 : 290),
          vy: 0,
          fromPlayer: false,
          kind: 'shockwave',
          color: col,
          radius: 18,
          angle: 0,
          damage: en.def.damage * 0.9,
          life: 1.8,
          gravity: 0,
        });
      });
    } else if (en.pendingAttack === 'charge') {
      en.vx = en.facing * (en.phase === 2 ? 490 : 390);
      en.vy = -120;
      this.spawnBurst(ecx, ecy, col, 12);
    }
  }

  private updateProjectiles(dt: number, reg: typeof REGIONS[RegionId]) {
    const kept: ActiveProjectile[] = [];
    for (const pr of this.projectiles) {
      pr.life -= dt;
      if (pr.life <= 0) continue;
      pr.vy += pr.gravity * dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      if (pr.kind === 'arrow') {
        pr.angle = Math.atan2(pr.vy, pr.vx);
      }

      if (pr.x < 0 || pr.x > reg.width || pr.y > reg.height) continue;

      if (pr.fromPlayer) {
        let consumed = false;
        this.hitBreakableWalls(pr.x - pr.radius, pr.y - pr.radius, pr.radius * 2, pr.radius * 2, pr.damage);
        for (const en of this.enemies) {
          if (!en.alive) continue;
          if (pr.hitIds?.has(en.id)) continue;
          if (
            pr.x + pr.radius > en.x &&
            pr.x - pr.radius < en.x + en.w &&
            pr.y + pr.radius > en.y &&
            pr.y - pr.radius < en.y + en.h
          ) {
            this.damageEnemy(en, pr.damage, false);
            if (pr.pierce && pr.hitIds) {
              pr.hitIds.add(en.id);
            } else {
              consumed = true;
              break;
            }
          }
        }
        if (consumed) continue;
      } else {
        if (
          pr.x + pr.radius > this.px + 4 &&
          pr.x - pr.radius < this.px + this.pw - 4 &&
          pr.y + pr.radius > this.py + 4 &&
          pr.y - pr.radius < this.py + this.ph - 4
        ) {
          this.damagePlayer(pr.damage, pr.x);
          continue;
        }
      }
      kept.push(pr);
    }
    this.projectiles = kept;
  }

  private updateDrops(dt: number, reg: typeof REGIONS[RegionId]) {
    const pcx = this.px + this.pw / 2;
    const pcy = this.py + this.ph / 2;
    const remaining: RenderDrop[] = [];

    for (const d of this.drops) {
      d.vy += GRAVITY * dt;
      d.y += d.vy * dt;
      for (const p of reg.platforms) {
        if (p.kind === 'wall' || p.kind === 'cave_ceiling') continue;
        if (d.x > p.x && d.x < p.x + p.w && d.vy >= 0 && d.y >= p.y - 6 && d.y <= p.y + 24) {
          d.y = p.y - 6;
          d.vy = 0;
        }
      }

      const dist = Math.hypot(pcx - d.x, pcy - d.y);
      if (dist < 110) {
        d.x += ((pcx - d.x) / Math.max(1, dist)) * 320 * dt;
        d.y += ((pcy - d.y) / Math.max(1, dist)) * 320 * dt;
      }

      if (dist < 32) {
        if (d.kind === 'coin') {
          this.save.coins += d.amount;
          soundEngine.sfxCoin();
          this.addFloatText(d.x, d.y - 12, `+${d.amount}g`, '#eab308', 0.95);
        } else if (d.defId) {
          this.addItemToBag(d.defId, d.amount);
          soundEngine.sfxCoin();
          const name = ITEM_DEFS[d.defId]?.name || 'Item';
          this.addFloatText(d.x, d.y - 12, `+${d.amount} ${name}`, '#38bdf8', 0.95);
          this.evaluateQuests();
        }
        continue;
      }
      remaining.push(d);
    }
    this.drops = remaining;
  }

  private updateAmbient(dt: number) {
    for (const ap of this.ambient) {
      ap.x += ap.vx * dt;
      ap.y += ap.vy * dt;
      if (ap.x < -10) ap.x = this.viewW + 10;
      if (ap.x > this.viewW + 10) ap.x = -10;
      if (ap.y < -10) ap.y = this.viewH + 10;
      if (ap.y > this.viewH + 10) ap.y = -10;
    }
  }

  private render() {
    const reg = REGIONS[this.save.regionId];
    const shakeX = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakePower * 2 : 0;
    const shakeY = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakePower * 2 : 0;

    const npcMarkers: Record<string, 'ready' | 'available' | 'none'> = {};
    for (const npc of reg.npcs) {
      const hasReady = ALL_QUESTS.some(
        (q) => q.giverNpcId === npc.id && this.save.quests[q.id]?.status === 'ready'
      );
      const hasAvail = ALL_QUESTS.some(
        (q) =>
          q.giverNpcId === npc.id &&
          this.save.quests[q.id]?.status === 'available' &&
          (!q.prereqQuestId || this.save.quests[q.prereqQuestId]?.status === 'completed')
      );
      npcMarkers[npc.id] = hasReady ? 'ready' : hasAvail ? 'available' : 'none';
    }

    const stats = this.computeStats();
    renderGameFrame(this.ctx, this.viewW, this.viewH, {
      region: reg,
      time: this.elapsed,
      cameraX: this.camX,
      cameraY: this.camY,
      shakeX,
      shakeY,
      player: {
        x: this.px,
        y: this.py,
        w: this.pw,
        h: this.ph,
        vx: this.pvx,
        vy: this.pvy,
        facing: this.facing,
        onGround: this.onGround,
        running: this.keys.has('shift'),
        attackTimer: this.attackTimer,
        attackCombo: this.attackCombo,
        specialTimer: this.specialTimer,
        dashTimer: this.dashTimer,
        hurtTimer: this.hurtTimer,
        invulnTimer: this.invulnTimer,
        weaponKind: stats.weaponDef.weaponKind || 'sword',
        weaponDefId: stats.weaponDef.id,
        armorDefId: stats.armorDef.id,
        shieldDefId: stats.shieldDef.id,
        animTime: this.animTime,
        afterimages: this.afterimages,
      },
      enemies: this.enemies,
      projectiles: this.projectiles,
      particles: this.particles,
      ambient: this.ambient,
      floatTexts: this.floatTexts,
      drops: this.drops,
      openedChests: this.openedChests,
      brokenWalls: this.brokenWalls,
      defeatedBosses: this.defeatedBosses,
      npcMarkers,
      bossArenaSealed: this.bossArenaSealed,
      showDamageNumbers: this.save.settings.showDamageNumbers,
    });
  }

  private emitHud() {
    const reg = REGIONS[this.save.regionId];
    const stats = this.computeStats();
    const activeBossEnt = this.enemies.find((e) => e.alive && e.def.isBoss && this.bossIntroShown);
    const trackedDef = this.save.trackedQuestId ? QUEST_MAP[this.save.trackedQuestId] : null;
    const trackedProg = trackedDef ? this.save.quests[trackedDef.id] : null;

    const potionCount = this.save.inventory
      .filter((i) => ITEM_DEFS[i.defId]?.type === 'consumable' && ITEM_DEFS[i.defId]?.healHp)
      .reduce((acc, i) => acc + i.qty, 0);

    this.onHudUpdate({
      mode: this.mode,
      regionId: reg.id,
      regionName: reg.name,
      regionIndex: reg.index,
      regionSubtitle: reg.subtitle,
      hp: Math.max(0, Math.round(this.save.hp)),
      maxHp: stats.maxHp,
      stamina: Math.round(this.save.stamina),
      maxStamina: stats.maxStamina,
      level: this.save.level,
      xp: Math.round(this.save.xp),
      xpToNext: getXpForNextLevel(this.save.level),
      coins: this.save.coins,
      skillPoints: this.save.skillPoints,
      attackPower: stats.attackPower,
      defense: stats.defense,
      critChance: stats.critChance,
      activeWeaponName: stats.weaponDef.name,
      activeWeaponKind: stats.weaponDef.weaponKind || 'sword',
      activeWeaponUpgrade: stats.weaponUpgrade,
      activeWeaponRarity: stats.weaponDef.rarity,
      potionCount,
      specialCooldown: this.specialCooldown,
      specialMaxCooldown: 2.6,
      dashCooldown: this.dashCooldown,
      trackedQuest:
        trackedDef && trackedProg && trackedProg.status !== 'completed'
          ? {
              id: trackedDef.id,
              title: trackedDef.title,
              category: trackedDef.category,
              progress: trackedProg.progress,
              targetCount: trackedDef.targetCount,
              status: trackedProg.status,
            }
          : null,
      nearPrompt: this.mode === 'playing' && !this.dialogue ? this.getNearInteractPrompt() : null,
      activeBoss: activeBossEnt
        ? {
            name: activeBossEnt.def.name,
            title: activeBossEnt.def.bossTitle || '',
            hp: Math.max(0, Math.round(activeBossEnt.hp)),
            maxHp: activeBossEnt.maxHp,
            phase: activeBossEnt.phase,
          }
        : null,
      dialogue: this.dialogue ? { ...this.dialogue } : null,
      toasts: [...this.toasts],
      minimap: {
        width: reg.width,
        height: reg.height,
        playerX: this.px,
        playerY: this.py,
        platforms: reg.platforms
          .filter((p) => p.kind === 'ground' || p.kind === 'bridge')
          .map((p) => ({ x: p.x, y: p.y, w: p.w })),
        enemies: this.enemies
          .filter((e) => e.alive)
          .map((e) => ({ x: e.x, y: e.y, isBoss: e.def.isBoss })),
        npcs: reg.npcs.map((n) => ({ x: n.x, y: n.y })),
        portals: reg.portals.map((p) => ({ x: p.x, y: p.y })),
        chests: reg.chests.filter((c) => !this.openedChests.has(c.id)).map((c) => ({ x: c.x, y: c.y })),
      },
      saveState: this.save,
      statsSummary: {
        bossesDefeated: this.save.defeatedBosses.length,
        questsCompleted: Object.values(this.save.quests).filter((q) => q.status === 'completed').length,
        secretsFound: this.save.foundSecrets.length,
        regionsDiscovered: this.save.discoveredRegions.length,
        totalKills: this.save.totalKills,
      },
      activeShopNpcName: this.activeShopNpcName,
      activeShopStock: this.activeShopStock,
      settings: this.save.settings,
      isMuted: this.save.settings.muted,
    });
  }
}
