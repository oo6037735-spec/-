import { ITEM_DEFS, RARITY_COLORS } from './data/items';
import {
  EnemyDef,
  ItemRarity,
  NpcDef,
  PropDef,
  RegionDef,
  WeaponKind,
} from './types';

export interface RenderEnemy {
  id: string;
  def: EnemyDef;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  facing: 1 | -1;
  hurtTimer: number;
  telegraphTimer: number;
  phase: 1 | 2;
  animTime: number;
  alive: boolean;
}

export interface RenderProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  fromPlayer: boolean;
  kind: 'arrow' | 'magic' | 'shockwave' | 'boss_orb' | 'slash_wave' | 'meteor';
  color: string;
  radius: number;
  angle: number;
}

export interface RenderParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
}

export interface RenderFloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface RenderDrop {
  id: string;
  x: number;
  y: number;
  vy: number;
  kind: 'coin' | 'item';
  amount: number;
  defId?: string;
  rarity?: ItemRarity;
  bob: number;
}

export interface RenderAmbientParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
}

export interface RenderState {
  region: RegionDef;
  time: number;
  cameraX: number;
  cameraY: number;
  shakeX: number;
  shakeY: number;
  player: {
    x: number;
    y: number;
    w: number;
    h: number;
    vx: number;
    vy: number;
    facing: 1 | -1;
    onGround: boolean;
    running: boolean;
    attackTimer: number;
    attackCombo: number;
    specialTimer: number;
    dashTimer: number;
    hurtTimer: number;
    invulnTimer: number;
    weaponKind: WeaponKind;
    weaponDefId: string;
    armorDefId: string;
    shieldDefId: string;
    animTime: number;
    afterimages: { x: number; y: number; alpha: number; facing: 1 | -1 }[];
  };
  enemies: RenderEnemy[];
  projectiles: RenderProjectile[];
  particles: RenderParticle[];
  ambient: RenderAmbientParticle[];
  floatTexts: RenderFloatText[];
  drops: RenderDrop[];
  openedChests: Set<string>;
  brokenWalls: Set<string>;
  defeatedBosses: Set<string>;
  npcMarkers: Record<string, 'ready' | 'available' | 'none'>;
  bossArenaSealed: boolean;
  showDamageNumbers: boolean;
}

// Helper for crisp integer pixel rects
function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function renderGameFrame(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  state: RenderState
) {
  const { region, time, cameraX, cameraY, shakeX, shakeY } = state;
  const pal = region.palette;

  ctx.imageSmoothingEnabled = false;

  // 1. Sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, viewH);
  skyGrad.addColorStop(0, pal.skyTop);
  skyGrad.addColorStop(0.55, pal.skyMid);
  skyGrad.addColorStop(1, pal.skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, viewW, viewH);

  // 2. Stars for dark/night biomes
  if (
    pal.celestialType === 'moon' ||
    pal.celestialType === 'eclipse' ||
    pal.celestialType === 'aurora' ||
    pal.celestialType === 'crystal_glow'
  ) {
    for (let i = 0; i < 65; i++) {
      const sx = ((i * 197 + 43) % (viewW + 120)) - ((cameraX * 0.04) % (viewW + 120));
      const sy = (i * 89 + 17) % (viewH * 0.56);
      const twinkle = 0.45 + 0.55 * Math.sin(time * 2 + i * 1.7);
      ctx.globalAlpha = twinkle * 0.85;
      const sz = i % 7 === 0 ? 3 : 2;
      px(ctx, sx < 0 ? sx + viewW + 120 : sx, sy, sz, sz, '#f8fafc');
    }
    ctx.globalAlpha = 1;
  }

  // 3. Celestial body
  drawCelestial(ctx, viewW, viewH, pal, time);

  // 4. Far parallax mountains / spires
  drawParallaxLayer(ctx, viewW, viewH, cameraX * 0.14, pal.farMountain, viewH * 0.58, 120, region.id === 'desert_kingdom' ? 'pyramid' : region.id === 'ancient_castle' || region.id === 'shadow_kingdom' ? 'castle' : 'peak');

  // 5. Mid parallax hills / forest ridge
  drawParallaxLayer(ctx, viewW, viewH, cameraX * 0.3, pal.midHill, viewH * 0.72, 74, 'hill');

  // Subtle horizon mist
  const fogGrad = ctx.createLinearGradient(0, viewH * 0.48, 0, viewH);
  fogGrad.addColorStop(0, 'rgba(0,0,0,0)');
  fogGrad.addColorStop(1, pal.fog);
  ctx.fillStyle = fogGrad;
  ctx.fillRect(0, 0, viewW, viewH);

  // Enter world camera space
  ctx.save();
  ctx.translate(Math.round(-cameraX + shakeX), Math.round(-cameraY + shakeY));

  // 6. Background Props (trees, houses, pyramids, pillars, ruins, banners)
  for (const prop of region.props) {
    if (prop.x < cameraX - 240 || prop.x > cameraX + viewW + 240) continue;
    drawProp(ctx, prop, pal, time);
  }

  // 7. Hazards behind bridge rims (water / lava / poison / ice)
  for (const h of region.hazards) {
    if (h.x + h.w < cameraX - 40 || h.x > cameraX + viewW + 40) continue;
    drawHazard(ctx, h, time);
  }

  // 8. Platforms, Ground, Bridges, Cave ceiling
  for (const p of region.platforms) {
    if (p.x + p.w < cameraX - 40 || p.x > cameraX + viewW + 40) continue;
    drawPlatform(ctx, p, pal);
  }

  // 9. Breakable Secret Walls
  for (const bw of region.breakableWalls) {
    if (state.brokenWalls.has(bw.id)) continue;
    drawBreakableWall(ctx, bw.x, bw.y, bw.w, bw.h, pal, time);
  }

  // 10. Portals
  for (const portal of region.portals) {
    if (portal.x < cameraX - 100 || portal.x > cameraX + viewW + 100) continue;
    const locked = portal.requiredBoss ? !state.defeatedBosses.has(portal.requiredBoss) : false;
    drawPortal(ctx, portal.x, portal.y, portal.label, locked, time);
  }

  // 11. Healing Shrines / Bonfires
  for (const s of region.shrines) {
    drawShrine(ctx, s.x, s.y, pal, time);
  }

  // 12. Treasure Chests
  for (const ch of region.chests) {
    if (ch.x < cameraX - 80 || ch.x > cameraX + viewW + 80) continue;
    drawChest(ctx, ch.x, ch.y, ch.rarity, state.openedChests.has(ch.id), time);
  }

  // 13. Boss Arena seal barriers when fighting boss
  if (state.bossArenaSealed) {
    const aL = region.bossSpawn.arenaLeft;
    const pulse = 0.55 + 0.3 * Math.sin(time * 8);
    ctx.globalAlpha = pulse;
    px(ctx, aL - 8, 200, 14, 460, '#e879f9');
    px(ctx, aL - 4, 200, 6, 460, '#fdf4ff');
    ctx.globalAlpha = 1;
  }

  // 14. NPCs
  for (const npc of region.npcs) {
    if (npc.x < cameraX - 80 || npc.x > cameraX + viewW + 80) continue;
    drawNpc(ctx, npc, time, state.npcMarkers[npc.id] || 'none');
  }

  // 15. Loot Drops
  for (const drop of state.drops) {
    drawDrop(ctx, drop, time);
  }

  // 16. Enemies & Bosses
  for (const en of state.enemies) {
    if (!en.alive) continue;
    if (en.x + en.w < cameraX - 100 || en.x > cameraX + viewW + 100) continue;
    drawEnemy(ctx, en, time);
  }

  // 17. Player Afterimages (dash trail)
  for (const img of state.player.afterimages) {
    ctx.globalAlpha = img.alpha * 0.45;
    px(ctx, img.x + 4, img.y + 4, 20, 38, '#a78bfa');
    px(ctx, img.x + 8, img.y, 12, 12, '#e879f9');
    ctx.globalAlpha = 1;
  }

  // 18. Player Hero
  drawPlayer(ctx, state.player, time);

  // 19. Projectiles & Slash Waves
  for (const proj of state.projectiles) {
    drawProjectile(ctx, proj, time);
  }

  // 20. World Combat Particles
  for (const pt of state.particles) {
    const a = Math.max(0, pt.life / pt.maxLife);
    ctx.globalAlpha = a;
    px(ctx, pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size, pt.color);
  }
  ctx.globalAlpha = 1;

  // 21. Floating Damage & Loot Texts
  if (state.showDamageNumbers) {
    ctx.textAlign = 'center';
    for (const ft of state.floatTexts) {
      const a = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.globalAlpha = a;
      ctx.font = `700 ${Math.round(14 * ft.scale)}px "JetBrains Mono", monospace`;
      ctx.fillStyle = '#090b10';
      ctx.fillText(ft.text, Math.round(ft.x) + 1.5, Math.round(ft.y) + 1.5);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
    }
    ctx.globalAlpha = 1;
  }

  ctx.restore();

  // 22. Foreground Ambient Biome Particles (screen space drift)
  for (const ap of state.ambient) {
    const alpha =
      pal.particleKind === 'firefly' || pal.particleKind === 'wisp'
        ? 0.35 + 0.55 * Math.abs(Math.sin(time * 2.5 + ap.phase))
        : 0.55;
    ctx.globalAlpha = alpha;
    px(ctx, ap.x, ap.y, ap.size, ap.size, pal.particle);
  }
  ctx.globalAlpha = 1;

  // 23. Subtle cinematic vignette framing the action
  const vig = ctx.createRadialGradient(
    viewW / 2,
    viewH / 2,
    Math.min(viewW, viewH) * 0.36,
    viewW / 2,
    viewH / 2,
    Math.max(viewW, viewH) * 0.78
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(5,6,10,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, viewW, viewH);
}

function drawCelestial(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  pal: RegionDef['palette'],
  time: number
) {
  const cx = Math.round(w * 0.76);
  const cy = Math.round(h * 0.22);

  if (pal.celestialType === 'aurora') {
    ctx.save();
    for (let i = 0; i < 3; i++) {
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = i % 2 === 0 ? '#38bdf8' : '#34d399';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.18 + i * 24);
      for (let x = 0; x <= w; x += 60) {
        const y = h * 0.14 + i * 24 + Math.sin(x * 0.008 + time * 0.9 + i) * 26;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h * 0.34 + i * 22);
      ctx.lineTo(0, h * 0.34 + i * 22);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (pal.celestialType === 'eclipse') {
    // Glowing eclipse corona
    const g = ctx.createRadialGradient(cx, cy, 24, cx, cy, 130);
    g.addColorStop(0, pal.celestial);
    g.addColorStop(0.35, 'rgba(232,121,249,0.28)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 130, 0, Math.PI * 2);
    ctx.fill();
    // Dark eclipsed disc
    ctx.fillStyle = '#07030c';
    ctx.beginPath();
    ctx.arc(cx, cy, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.celestial;
    ctx.lineWidth = 3;
    ctx.stroke();
    return;
  }

  // Sun / Moon / Volcano Sun / Crystal glow
  const r = pal.celestialType === 'volcano_sun' ? 48 : 38;
  const g = ctx.createRadialGradient(cx, cy, r * 0.4, cx, cy, r * 3.1);
  g.addColorStop(0, pal.celestial);
  g.addColorStop(0.35, pal.celestial + '55');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 3.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = pal.celestial;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawParallaxLayer(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  scrollX: number,
  color: string,
  baseY: number,
  amp: number,
  style: 'peak' | 'hill' | 'pyramid' | 'castle'
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, viewH);
  const seg = style === 'pyramid' ? 180 : style === 'castle' ? 110 : 90;
  const start = Math.floor(scrollX / seg) * seg - seg;
  for (let wx = start; wx < scrollX + viewW + seg * 2; wx += seg) {
    const sx = wx - scrollX;
    const seed = Math.abs(Math.sin(wx * 0.013) * 1000) % 1;
    if (style === 'peak') {
      ctx.lineTo(sx, baseY - amp * (0.25 + seed * 0.75));
      ctx.lineTo(sx + seg * 0.5, baseY + amp * 0.12);
    } else if (style === 'pyramid') {
      ctx.lineTo(sx, baseY + 10);
      ctx.lineTo(sx + seg * 0.5, baseY - amp * (0.5 + seed * 0.55));
      ctx.lineTo(sx + seg, baseY + 10);
    } else if (style === 'castle') {
      const h = amp * (0.35 + seed * 0.55);
      ctx.lineTo(sx, baseY - h);
      ctx.lineTo(sx + seg * 0.35, baseY - h);
      ctx.lineTo(sx + seg * 0.35, baseY - h - (seed > 0.5 ? 28 : 0));
      ctx.lineTo(sx + seg * 0.65, baseY - h - (seed > 0.5 ? 28 : 0));
      ctx.lineTo(sx + seg * 0.65, baseY - h * 0.6);
      ctx.lineTo(sx + seg, baseY - h * 0.6);
    } else {
      ctx.lineTo(sx, baseY - amp * (0.2 + Math.sin(wx * 0.008) * 0.3 + seed * 0.3));
    }
  }
  ctx.lineTo(viewW, viewH);
  ctx.closePath();
  ctx.fill();
}

function drawPlatform(
  ctx: CanvasRenderingContext2D,
  p: RegionDef['platforms'][number],
  pal: RegionDef['palette']
) {
  if (p.kind === 'wall') return;

  if (p.kind === 'cave_ceiling') {
    px(ctx, p.x, p.y, p.w, p.h, pal.groundAccent);
    for (let x = 0; x < p.w; x += 64) {
      px(ctx, x, p.h, 24, 18 + (x % 3) * 8, pal.groundFill);
      px(ctx, x + 6, p.h + 18, 12, 12, pal.groundFill);
    }
    return;
  }

  if (p.kind === 'bridge') {
    px(ctx, p.x, p.y, p.w, 10, pal.bridge);
    px(ctx, p.x, p.y + 10, p.w, 6, '#3e2723');
    // Planks & posts
    for (let x = p.x; x < p.x + p.w; x += 22) {
      px(ctx, x, p.y, 2, 14, '#2a1a12');
    }
    for (let x = p.x + 8; x < p.x + p.w - 8; x += 52) {
      px(ctx, x, p.y - 20, 6, 22, '#5c3c24');
    }
    px(ctx, p.x, p.y - 16, p.w, 4, pal.bridge);
    return;
  }

  if (p.kind === 'platform') {
    px(ctx, p.x, p.y, p.w, p.h, pal.platform);
    px(ctx, p.x, p.y, p.w, 6, pal.groundTop);
    px(ctx, p.x, p.y + p.h - 4, p.w, 4, 'rgba(0,0,0,0.35)');
    // Pixel brick/stone texture
    for (let x = p.x + 12; x < p.x + p.w - 8; x += 28) {
      px(ctx, x, p.y + 10, 14, 4, 'rgba(255,255,255,0.08)');
      px(ctx, x + 4, p.y + 14, 6, 4, 'rgba(0,0,0,0.2)');
    }
    return;
  }

  // Ground
  px(ctx, p.x, p.y, p.w, p.h, pal.groundFill);
  px(ctx, p.x, p.y, p.w, 14, pal.groundTop);
  px(ctx, p.x, p.y + 14, p.w, 6, pal.groundAccent);
  // Rich pixel tufts & cobbles
  for (let x = p.x + 8; x < p.x + p.w - 16; x += 36) {
    px(ctx, x, p.y - 4, 8, 4, pal.groundTop);
    px(ctx, x + 16, p.y - 2, 6, 2, pal.groundTop);
    px(ctx, x + 6, p.y + 30 + (x % 3) * 14, 18, 10, pal.groundAccent);
    px(ctx, x + 22, p.y + 64 + (x % 4) * 10, 14, 8, pal.groundAccent);
  }
}

function drawHazard(
  ctx: CanvasRenderingContext2D,
  h: RegionDef['hazards'][number],
  time: number
) {
  if (h.kind === 'spikes') {
    for (let x = h.x; x < h.x + h.w; x += 12) {
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.moveTo(x, h.y + h.h);
      ctx.lineTo(x + 6, h.y);
      ctx.lineTo(x + 12, h.y + h.h);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(x + 4, h.y + 2, 4, 4);
    }
    return;
  }

  const colors = {
    water: ['#0284c7', '#38bdf8'],
    lava: ['#b91c1c', '#fb923c'],
    ice: ['#38bdf8', '#e0f2fe'],
    poison: ['#4d7c0f', '#a3e635'],
  }[h.kind];

  px(ctx, h.x, h.y, h.w, h.h, colors[0]);
  for (let x = h.x; x < h.x + h.w; x += 18) {
    const wave = Math.sin(time * 3 + x * 0.08) * 3;
    px(ctx, x, h.y + wave, 14, 5, colors[1]);
  }
}

function drawBreakableWall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  pal: RegionDef['palette'],
  time: number
) {
  px(ctx, x, y, w, h, pal.groundFill);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  // Glowing golden cracks hinting secret passage
  const pulse = 0.55 + 0.45 * Math.sin(time * 4);
  ctx.globalAlpha = pulse;
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 6, y + 12);
  ctx.lineTo(x + 18, y + 36);
  ctx.lineTo(x + 10, y + 60);
  ctx.lineTo(x + 24, y + 86);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawProp(
  ctx: CanvasRenderingContext2D,
  prop: PropDef,
  pal: RegionDef['palette'],
  time: number
) {
  const { x, y, kind } = prop;
  const s = prop.scale || 1;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(s, s);

  switch (kind) {
    case 'tree':
      px(ctx, -10, -68, 20, 68, '#5c3c24');
      px(ctx, -4, -68, 6, 68, '#7a5234');
      px(ctx, -42, -118, 84, 54, '#245e35');
      px(ctx, -32, -138, 64, 34, '#368046');
      px(ctx, -20, -148, 40, 20, '#4ea854');
      break;
    case 'pine':
      px(ctx, -7, -42, 14, 42, '#4a3020');
      px(ctx, -36, -64, 72, 26, '#1e423d');
      px(ctx, -28, -90, 56, 28, '#285950');
      px(ctx, -18, -114, 36, 26, '#367567');
      px(ctx, -8, -130, 16, 18, '#629c8e');
      break;
    case 'dead_tree':
      px(ctx, -8, -86, 16, 86, '#2e252e');
      px(ctx, -30, -68, 24, 8, '#2e252e');
      px(ctx, 6, -80, 26, 8, '#2e252e');
      px(ctx, -38, -82, 10, 16, '#2e252e');
      px(ctx, 26, -98, 8, 20, '#2e252e');
      break;
    case 'palm':
      px(ctx, -6, -92, 12, 92, '#8b5a2b');
      px(ctx, -38, -102, 36, 10, '#3f7d20');
      px(ctx, 2, -102, 36, 10, '#3f7d20');
      px(ctx, -26, -116, 52, 12, '#5cb85c');
      break;
    case 'house':
      px(ctx, -56, -74, 112, 74, '#473c36');
      px(ctx, -48, -68, 96, 68, '#6e5d52');
      // Roof
      ctx.fillStyle = '#5e2b27';
      ctx.beginPath();
      ctx.moveTo(-66, -70);
      ctx.lineTo(0, -118);
      ctx.lineTo(66, -70);
      ctx.closePath();
      ctx.fill();
      // Door & warm glowing window
      px(ctx, -14, -40, 28, 40, '#362216');
      px(ctx, -40, -48, 18, 18, '#f59e0b');
      px(ctx, -36, -44, 10, 10, '#fef08a');
      px(ctx, 22, -48, 18, 18, '#f59e0b');
      px(ctx, 26, -44, 10, 10, '#fef08a');
      break;
    case 'pyramid':
      ctx.fillStyle = '#b47d3d';
      ctx.beginPath();
      ctx.moveTo(-80, 0);
      ctx.lineTo(0, -115);
      ctx.lineTo(80, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#d49a4a';
      ctx.beginPath();
      ctx.moveTo(-80, 0);
      ctx.lineTo(0, -115);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      break;
    case 'pillar':
      px(ctx, -14, -108, 28, 108, '#475569');
      px(ctx, -20, -116, 40, 12, '#64748b');
      px(ctx, -20, -10, 40, 10, '#334155');
      break;
    case 'ruin':
      px(ctx, -28, -56, 56, 56, '#4b5563');
      px(ctx, -24, -68, 18, 16, '#6b7280');
      px(ctx, 8, -74, 16, 22, '#6b7280');
      px(ctx, -10, -28, 20, 28, '#1f2937');
      break;
    case 'crystal':
      ctx.fillStyle = pal.celestial;
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(-4, -56);
      ctx.lineTo(8, -28);
      ctx.lineTo(14, 0);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-4, -44, 4, 22);
      ctx.globalAlpha = 1;
      break;
    case 'mushroom':
      px(ctx, -5, -24, 10, 24, '#e2e8f0');
      px(ctx, -18, -36, 36, 14, pal.particle);
      px(ctx, -10, -34, 6, 4, '#ffffff');
      break;
    case 'lantern': {
      px(ctx, -3, -64, 6, 64, '#334155');
      px(ctx, -6, -68, 18, 4, '#475569');
      const glow = 0.25 + 0.08 * Math.sin(time * 5 + x);
      const g = ctx.createRadialGradient(8, -58, 2, 8, -58, 46);
      g.addColorStop(0, `rgba(251, 191, 36, ${glow + 0.25})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(8, -58, 46, 0, Math.PI * 2);
      ctx.fill();
      px(ctx, 4, -64, 8, 10, '#fef08a');
      break;
    }
    case 'obelisk':
      ctx.fillStyle = '#272033';
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(-8, -98);
      ctx.lineTo(0, -118);
      ctx.lineTo(8, -98);
      ctx.lineTo(14, 0);
      ctx.closePath();
      ctx.fill();
      px(ctx, -3, -84, 6, 26, pal.celestial);
      break;
    case 'statue':
      px(ctx, -18, -18, 36, 18, '#475569');
      px(ctx, -10, -70, 20, 52, '#64748b');
      px(ctx, -8, -88, 16, 18, '#94a3b8');
      break;
    case 'banner':
      px(ctx, -3, -96, 6, 96, '#475569');
      px(ctx, -20, -88, 40, 6, '#ca8a04');
      px(ctx, -14, -82, 28, 44, '#991b1b');
      px(ctx, -6, -70, 12, 18, '#facc15');
      break;
    case 'grave':
      px(ctx, -12, -32, 24, 32, '#475569');
      px(ctx, -8, -36, 16, 6, '#64748b');
      px(ctx, -2, -24, 4, 14, '#1e293b');
      break;
    case 'gate_arch':
      px(ctx, -46, -150, 22, 150, '#334155');
      px(ctx, 24, -150, 22, 150, '#334155');
      px(ctx, -56, -168, 112, 22, '#475569');
      px(ctx, -24, -164, 48, 10, pal.celestial);
      break;
    default:
      break;
  }

  ctx.restore();
}

function drawPortal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  locked: boolean,
  time: number
) {
  const color = locked ? '#64748b' : '#c084fc';
  const core = locked ? '#334155' : '#f5d0fe';

  // Stone ring
  px(ctx, x - 34, y - 92, 12, 92, '#334155');
  px(ctx, x + 22, y - 92, 12, 92, '#334155');
  px(ctx, x - 40, y - 102, 80, 14, '#475569');

  // Swirling energy
  if (!locked) {
    const g = ctx.createRadialGradient(x, y - 48, 6, x, y - 48, 56);
    g.addColorStop(0, 'rgba(245,208,254,0.85)');
    g.addColorStop(0.55, 'rgba(168,85,247,0.45)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y - 48, 56 + Math.sin(time * 4) * 5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = color;
  ctx.globalAlpha = 0.72;
  ctx.beginPath();
  ctx.ellipse(x, y - 46, 18, 38, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.ellipse(x, y - 46, 9 + Math.sin(time * 6) * 2, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.font = '600 11px "DM Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = locked ? '#94a3b8' : '#fef08a';
  ctx.fillText(locked ? `Boss Sealed: ${label}` : label, x, y - 114);
}

function drawShrine(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  _pal: RegionDef['palette'],
  time: number
) {
  px(ctx, x - 16, y - 10, 32, 10, '#475569');
  px(ctx, x - 10, y - 16, 20, 6, '#334155');
  const flicker = Math.sin(time * 12) * 3;
  const g = ctx.createRadialGradient(x, y - 28, 2, x, y - 28, 54);
  g.addColorStop(0, 'rgba(251,146,60,0.45)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y - 28, 54, 0, Math.PI * 2);
  ctx.fill();
  px(ctx, x - 7, y - 30, 14, 16, '#f97316');
  px(ctx, x - 4, y - 38 + flicker * 0.4, 8, 16, '#fde047');
}

function drawChest(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rarity: ItemRarity,
  opened: boolean,
  time: number
) {
  const trim = RARITY_COLORS[rarity];
  if (!opened && (rarity === 'legendary' || rarity === 'epic')) {
    ctx.globalAlpha = 0.25 + 0.12 * Math.sin(time * 4);
    px(ctx, x - 12, y - 42, 24, 42, trim);
    ctx.globalAlpha = 1;
  }
  px(ctx, x - 18, y + 4, 36, 24, '#5c3c24');
  px(ctx, x - 18, y + (opened ? -8 : 2), 36, 12, opened ? '#3e2723' : '#784c29');
  px(ctx, x - 18, y + 4, 36, 3, trim);
  px(ctx, x - 4, y + 8, 8, 8, trim);
}

function drawNpc(
  ctx: CanvasRenderingContext2D,
  npc: NpcDef,
  time: number,
  marker: 'ready' | 'available' | 'none'
) {
  const x = Math.round(npc.x);
  const y = Math.round(npc.y);
  const bob = Math.round(Math.sin(time * 3 + x) * 1.5);

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y, 14, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body & robe
  px(ctx, x - 10, y - 30 + bob, 20, 30, npc.color);
  px(ctx, x - 10, y - 16 + bob, 20, 4, npc.accent);
  // Head
  px(ctx, x - 8, y - 46 + bob, 16, 16, '#f1c27d');
  // Hat / Hood
  px(ctx, x - 10, y - 50 + bob, 20, 8, npc.accent);
  // Eyes
  px(ctx, x - 4, y - 40 + bob, 2, 3, '#1e1b18');
  px(ctx, x + 2, y - 40 + bob, 2, 3, '#1e1b18');

  // Name plate
  ctx.font = '600 11px "DM Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ece6d8';
  ctx.fillText(npc.name, x, y - 58);

  // Quest indicator
  if (marker !== 'none') {
    const my = y - 74 + Math.sin(time * 6) * 3;
    ctx.font = '700 18px "Cinzel", serif';
    ctx.fillStyle = marker === 'ready' ? '#4ade80' : '#fbbf24';
    ctx.fillText(marker === 'ready' ? '?' : '!', x, my);
  }
}

function drawDrop(ctx: CanvasRenderingContext2D, drop: RenderDrop, time: number) {
  const by = drop.y + Math.sin(time * 5 + drop.bob) * 4;
  if (drop.kind === 'coin') {
    px(ctx, drop.x - 5, by - 5, 10, 10, '#eab308');
    px(ctx, drop.x - 3, by - 3, 6, 6, '#fef08a');
    return;
  }
  const col = RARITY_COLORS[drop.rarity || 'common'];
  ctx.globalAlpha = 0.25 + 0.12 * Math.sin(time * 6);
  px(ctx, drop.x - 4, by - 28, 8, 28, col);
  ctx.globalAlpha = 1;
  px(ctx, drop.x - 7, by - 7, 14, 14, col);
  px(ctx, drop.x - 4, by - 4, 8, 8, '#ffffff');
}

function drawPlayer(
  ctx: CanvasRenderingContext2D,
  p: RenderState['player'],
  time: number
) {
  // Blink during invulnerability
  if (p.invulnTimer > 0 && Math.floor(time * 18) % 2 === 0) {
    ctx.globalAlpha = 0.45;
  }

  const cx = Math.round(p.x + p.w / 2);
  const by = Math.round(p.y + p.h);
  const armorDef = ITEM_DEFS[p.armorDefId];
  const weaponDef = ITEM_DEFS[p.weaponDefId];
  const shieldDef = ITEM_DEFS[p.shieldDefId];
  const armorCol = armorDef?.color || '#475569';
  const armorAcc = armorDef?.accent || '#eab308';
  const weaponCol = weaponDef?.color || '#cbd5e1';

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, by, 14, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, by);
  ctx.scale(p.facing, 1);

  const moving = Math.abs(p.vx) > 20 && p.onGround;
  const legSwing = moving ? Math.sin(p.animTime * (p.running ? 16 : 11)) * 6 : 0;
  const bob = moving ? Math.abs(Math.cos(p.animTime * (p.running ? 16 : 11))) * -2 : Math.sin(time * 3) * 1;

  // Flowing dark cloak
  const capeSway = moving ? -8 - Math.sin(p.animTime * 12) * 3 : -4 + Math.sin(time * 3) * 2;
  ctx.fillStyle = '#2d1e3e';
  ctx.beginPath();
  ctx.moveTo(-6, -34 + bob);
  ctx.lineTo(-14 + capeSway, -6 + bob);
  ctx.lineTo(-2, -10 + bob);
  ctx.closePath();
  ctx.fill();

  // Legs
  px(ctx, -7 + legSwing * 0.5, -14, 6, 14, '#1e293b');
  px(ctx, 1 - legSwing * 0.5, -14, 6, 14, '#334155');
  px(ctx, -7 + legSwing * 0.5, -4, 8, 4, '#5c3c24');
  px(ctx, 1 - legSwing * 0.5, -4, 8, 4, '#5c3c24');

  // Torso Armor
  px(ctx, -9, -32 + bob, 18, 20, armorCol);
  px(ctx, -9, -20 + bob, 18, 3, armorAcc);
  px(ctx, -5, -30 + bob, 10, 6, armorAcc);

  // Head & Helmet
  px(ctx, -7, -46 + bob, 14, 14, '#f1c27d');
  px(ctx, -9, -50 + bob, 18, 8, '#334155');
  px(ctx, -4, -46 + bob, 12, 4, armorAcc);
  px(ctx, 2, -41 + bob, 3, 3, '#0f172a');

  // Shield on back/off-hand
  if (shieldDef) {
    px(ctx, -12, -28 + bob, 8, 16, shieldDef.color);
    px(ctx, -11, -24 + bob, 6, 6, shieldDef.accent || '#fef08a');
  }

  // Weapon rendering & attack animation
  const swinging = p.attackTimer > 0;
  const hitFlash = p.hurtTimer > 0;

  if (p.weaponKind === 'sword') {
    const angle = swinging ? -1.4 + (1 - p.attackTimer / 0.22) * 3.1 : -0.35;
    ctx.save();
    ctx.translate(6, -24 + bob);
    ctx.rotate(angle);
    px(ctx, -2, -3, 6, 10, '#78350f');
    px(ctx, -6, -6, 14, 4, '#eab308');
    px(ctx, -2, -38, 5, 32, weaponCol);
    px(ctx, 0, -40, 2, 34, '#ffffff');
    ctx.restore();

    // Sword slash arc VFX
    if (swinging) {
      ctx.globalAlpha = 0.72 * (p.attackTimer / 0.22);
      ctx.strokeStyle = weaponCol;
      ctx.lineWidth = p.attackCombo === 2 ? 12 : 8;
      ctx.beginPath();
      ctx.arc(8, -24, p.attackCombo === 2 ? 54 : 44, -1.35, 1.05);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  } else if (p.weaponKind === 'bow') {
    ctx.save();
    ctx.translate(8, -24 + bob);
    px(ctx, 0, -14, 4, 28, weaponCol);
    px(ctx, -2, -12, 2, 24, '#fef3c7');
    ctx.restore();
  } else {
    // Staff
    const angle = swinging ? 0.65 : -0.25;
    ctx.save();
    ctx.translate(8, -22 + bob);
    ctx.rotate(angle);
    px(ctx, -2, -32, 4, 44, '#78350f');
    px(ctx, -5, -40, 10, 10, weaponCol);
    px(ctx, -2, -37, 4, 4, '#ffffff');
    ctx.restore();
  }

  // Whirlwind / Special Ring VFX
  if (p.specialTimer > 0) {
    const prog = 1 - p.specialTimer / 0.36;
    const rad = 28 + prog * 72;
    ctx.globalAlpha = (1 - prog) * 0.85;
    ctx.strokeStyle = p.weaponKind === 'staff' ? '#c084fc' : p.weaponKind === 'bow' ? '#38bdf8' : '#fbbf24';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(0, -24, rad, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  if (hitFlash) {
    ctx.globalAlpha = 0.6;
    px(ctx, -10, -48, 20, 48, '#ef4444');
    ctx.globalAlpha = 1;
  }

  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawEnemy(ctx: CanvasRenderingContext2D, en: RenderEnemy, time: number) {
  const { def, x, y, w, h, facing, hurtTimer, telegraphTimer, phase } = en;
  const cx = Math.round(x + w / 2);
  const by = Math.round(y + h);
  const bob = Math.sin(time * (def.isBoss ? 3.5 : 5) + x * 0.05) * (def.behavior === 'flyer' ? 5 : 2);

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, by, w * 0.44, def.isBoss ? 9 : 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, by + bob);
  ctx.scale(facing, 1);

  // Telegraph attack aura
  if (telegraphTimer > 0) {
    ctx.globalAlpha = 0.35 + 0.25 * Math.sin(time * 24);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.5, w * 0.72, h * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Boss Phase 2 Aura
  if (def.isBoss && phase === 2) {
    ctx.globalAlpha = 0.25 + 0.1 * Math.sin(time * 10);
    ctx.fillStyle = def.accent;
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.5, w * 0.76, h * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  const col = hurtTimer > 0 ? '#ffffff' : def.color;
  const acc = hurtTimer > 0 ? '#fca5a5' : def.accent;

  // Distinct pixel silhouettes by visual category
  if (def.visual === 'slime') {
    px(ctx, -w / 2, -h * 0.7, w, h * 0.7, col);
    px(ctx, -w * 0.38, -h, w * 0.76, h * 0.4, col);
    px(ctx, -w * 0.25, -h * 0.7, 5, 5, '#ffffff');
    px(ctx, w * 0.1, -h * 0.5, 4, 4, '#090b10');
    px(ctx, w * 0.28, -h * 0.5, 4, 4, '#090b10');
  } else if (def.visual === 'wolf' || def.visual === 'chaos_hound' || def.visual === 'boss_shadow_wolf') {
    px(ctx, -w * 0.45, -h * 0.65, w * 0.85, h * 0.42, col);
    px(ctx, w * 0.18, -h * 0.9, w * 0.34, h * 0.38, col);
    px(ctx, w * 0.28, -h, 8, 12, col);
    px(ctx, -w * 0.38, -h * 0.26, 7, h * 0.26, col);
    px(ctx, w * 0.18, -h * 0.26, 7, h * 0.26, col);
    px(ctx, w * 0.36, -h * 0.76, 5, 5, acc);
    // Tail
    px(ctx, -w * 0.58, -h * 0.75, 14, 7, acc);
  } else if (def.behavior === 'flyer' && !def.isBoss) {
    const flap = Math.sin(time * 16) * 8;
    px(ctx, -w * 0.25, -h * 0.75, w * 0.5, h * 0.5, col);
    px(ctx, -w * 0.62, -h * 0.7 + flap, w * 0.42, 10, acc);
    px(ctx, w * 0.2, -h * 0.7 - flap, w * 0.42, 10, acc);
    px(ctx, 2, -h * 0.6, 5, 5, '#fef08a');
  } else if (def.visual === 'boss_magma_dragon' || def.visual === 'boss_crystal_wyrm') {
    const flap = Math.sin(time * 7) * 14;
    // Wings
    ctx.fillStyle = acc;
    ctx.beginPath();
    ctx.moveTo(-10, -h * 0.55);
    ctx.lineTo(-w * 0.85, -h * 0.95 + flap);
    ctx.lineTo(-w * 0.45, -h * 0.25);
    ctx.closePath();
    ctx.fill();
    // Body
    px(ctx, -w * 0.4, -h * 0.65, w * 0.78, h * 0.5, col);
    // Head & jaws
    px(ctx, w * 0.2, -h * 0.92, w * 0.36, h * 0.38, col);
    px(ctx, w * 0.35, -h * 0.8, 8, 8, '#fef08a');
    // Horns
    px(ctx, w * 0.16, -h * 1.08, 10, 20, acc);
    px(ctx, -w * 0.25, -h * 0.2, 14, h * 0.2, col);
    px(ctx, w * 0.15, -h * 0.2, 14, h * 0.2, col);
  } else if (def.isBoss) {
    // Imposing humanoid/colossus boss silhouette with crown/horns & weapon
    px(ctx, -w * 0.38, -h * 0.78, w * 0.76, h * 0.64, col);
    px(ctx, -w * 0.26, -h * 0.98, w * 0.52, h * 0.26, col);
    // Crown / Horns
    px(ctx, -w * 0.3, -h * 1.12, 10, 18, acc);
    px(ctx, -5, -h * 1.16, 10, 22, acc);
    px(ctx, w * 0.3 - 10, -h * 1.12, 10, 18, acc);
    // Chest rune / core
    px(ctx, -w * 0.16, -h * 0.62, w * 0.32, h * 0.2, acc);
    // Glowing eyes
    px(ctx, 2, -h * 0.9, 8, 6, '#fef08a');
    px(ctx, -12, -h * 0.9, 8, 6, '#fef08a');
    // Legs
    px(ctx, -w * 0.3, -h * 0.18, 18, h * 0.18, col);
    px(ctx, w * 0.12, -h * 0.18, 18, h * 0.18, col);
    // Giant weapon
    px(ctx, w * 0.36, -h * 0.95, 10, h * 0.72, acc);
    px(ctx, w * 0.26, -h * 0.42, 28, 8, '#eab308');
  } else {
    // Standard humanoid / golem / knight / skeleton / mage
    px(ctx, -w * 0.38, -h * 0.68, w * 0.76, h * 0.48, col);
    px(ctx, -w * 0.28, -h, w * 0.56, h * 0.34, col);
    px(ctx, -w * 0.36, -h * 0.22, 9, h * 0.22, col);
    px(ctx, w * 0.12, -h * 0.22, 9, h * 0.22, col);
    // Accent & eyes
    px(ctx, -w * 0.24, -h * 0.56, w * 0.48, 6, acc);
    px(ctx, w * 0.04, -h * 0.86, 5, 4, acc);
    if (def.behavior === 'shielder') {
      px(ctx, w * 0.28, -h * 0.68, 9, h * 0.48, '#cbd5e1');
      px(ctx, w * 0.3, -h * 0.54, 5, 14, acc);
    }
  }

  ctx.restore();

  // Regular enemy mini HP bar (bosses use dramatic top HUD bar)
  if (!def.isBoss && en.hp < en.maxHp) {
    const bw = Math.max(32, w);
    const pct = Math.max(0, en.hp / en.maxHp);
    px(ctx, cx - bw / 2, y - 14, bw, 5, '#090b10');
    px(ctx, cx - bw / 2 + 1, y - 13, (bw - 2) * pct, 3, '#dc2626');
  }
}

function drawProjectile(
  ctx: CanvasRenderingContext2D,
  proj: RenderProjectile,
  time: number
) {
  ctx.save();
  ctx.translate(Math.round(proj.x), Math.round(proj.y));
  ctx.rotate(proj.angle);

  if (proj.kind === 'arrow') {
    px(ctx, -12, -1.5, 22, 3, '#d6b27c');
    px(ctx, 8, -3, 6, 6, proj.color);
    px(ctx, -14, -4, 5, 8, '#f8fafc');
  } else if (proj.kind === 'shockwave') {
    px(ctx, -proj.radius, -14, proj.radius * 2, 28, proj.color);
    px(ctx, -proj.radius * 0.6, -22, proj.radius * 1.2, 22, '#fef08a');
  } else {
    const pulse = proj.radius + Math.sin(time * 20) * 2;
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = proj.color;
    ctx.beginPath();
    ctx.arc(0, 0, pulse * 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = proj.color;
    ctx.beginPath();
    ctx.arc(0, 0, pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, pulse * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
