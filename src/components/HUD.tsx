import {
  Backpack,
  Coins,
  Hammer,
  Map,
  Pause,
  ScrollText,
  Sparkles,
  Store,
  Sword,
  Volume2,
  VolumeX,
  Wand2,
  Crosshair,
} from 'lucide-react';
import { ActiveModal, HudSnapshot, WeaponKind } from '../game/types';
import { RARITY_COLORS } from '../game/data/items';

interface HUDProps {
  hud: HudSnapshot;
  onOpenModal: (m: ActiveModal) => void;
  onUsePotion: () => void;
  onSwitchWeapon: (kind: WeaponKind) => void;
  onToggleMute: () => void;
  onPause: () => void;
}

export function HUD({
  hud,
  onOpenModal,
  onUsePotion,
  onSwitchWeapon,
  onToggleMute,
  onPause,
}: HUDProps) {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const stamPct = Math.max(0, Math.min(100, (hud.stamina / Math.max(1, hud.maxStamina)) * 100));
  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100));
  const mm = hud.minimap;

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-4">
      {/* === TOP ROW === */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Vitals & Level & Coins */}
        <div className="pointer-events-auto flex flex-col gap-2 w-64 sm:w-72 bg-[#0c1018]/85 border border-[#c8a45c]/30 rounded p-3 backdrop-blur-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span
                className="text-sm font-bold text-[#d4af5f] font-mono tabular-nums"
              >
                Lv {hud.level}
              </span>
              <span className="text-xs text-[#94a3b8]">·</span>
              <span className="text-xs font-medium text-[#ece6d8] truncate max-w-[120px]">
                {hud.activeWeaponName}
                {hud.activeWeaponUpgrade > 0 ? ` +${hud.activeWeaponUpgrade}` : ''}
              </span>
            </div>
            <div className="flex items-center gap-1 text-xs font-mono tabular-nums text-[#eab308]">
              <Coins className="w-3.5 h-3.5" />
              <span>{hud.coins.toLocaleString()}</span>
            </div>
          </div>

          {/* HP Bar */}
          <div className="space-y-0.5">
            <div className="flex justify-between text-[11px] font-mono tabular-nums">
              <span className="text-[#fca5a5]">Health</span>
              <span className="text-[#ece6d8]">
                {hud.hp} / {hud.maxHp}
              </span>
            </div>
            <div className="h-2.5 w-full bg-[#1a1f2c] rounded-xs overflow-hidden">
              <div
                className="h-full bg-[#dc2626] transition-[width] duration-100"
                style={{ width: `${hpPct}%` }}
              />
            </div>
          </div>

          {/* Stamina Bar */}
          <div className="space-y-0.5">
            <div className="flex justify-between text-[11px] font-mono tabular-nums">
              <span className="text-[#86efac]">Stamina</span>
              <span className="text-[#ece6d8]">
                {hud.stamina} / {hud.maxStamina}
              </span>
            </div>
            <div className="h-2 w-full bg-[#1a1f2c] rounded-xs overflow-hidden">
              <div
                className="h-full bg-[#22c55e] transition-[width] duration-100"
                style={{ width: `${stamPct}%` }}
              />
            </div>
          </div>

          {/* XP Bar */}
          <div className="space-y-0.5">
            <div className="flex justify-between text-[10px] font-mono tabular-nums text-[#94a3b8]">
              <span>XP</span>
              <span>
                {hud.xp} / {hud.xpToNext}
              </span>
            </div>
            <div className="h-1.5 w-full bg-[#1a1f2c] rounded-xs overflow-hidden">
              <div
                className="h-full bg-[#60a5fa] transition-[width] duration-150"
                style={{ width: `${xpPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Top-Center: Active Boss Health Bar */}
        {hud.activeBoss && (
          <div className="flex-1 max-w-lg mx-auto mt-1 bg-[#0b0710]/90 border border-[#e879f9]/55 rounded px-4 py-2.5">
            <div className="flex items-baseline justify-between gap-3">
              <span
                className="text-sm sm:text-base font-bold text-[#f5d0fe] tracking-wide truncate"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {hud.activeBoss.name}
              </span>
              <span className="text-[11px] font-mono tabular-nums text-[#f9a8d4] shrink-0">
                Phase {hud.activeBoss.phase} · {hud.activeBoss.hp.toLocaleString()} / {hud.activeBoss.maxHp.toLocaleString()}
              </span>
            </div>
            <div className="mt-1.5 h-3 w-full bg-[#1f1229] rounded-xs overflow-hidden relative">
              <div
                className={`h-full transition-[width] duration-100 ${
                  hud.activeBoss.phase === 2 ? 'bg-[#ec4899]' : 'bg-[#a855f7]'
                }`}
                style={{
                  width: `${Math.max(0, (hud.activeBoss.hp / Math.max(1, hud.activeBoss.maxHp)) * 100)}%`,
                }}
              />
              {/* 50% phase marker */}
              <div className="absolute top-0 bottom-0 left-1/2 w-px bg-white/40" />
            </div>
          </div>
        )}

        {/* Top-Right: Region + Mini-map + Tracked Quest */}
        <div className="pointer-events-auto flex flex-col items-end gap-2 w-56 sm:w-64">
          <div className="w-full bg-[#0c1018]/85 border border-[#c8a45c]/30 rounded p-2.5 backdrop-blur-xs">
            <div className="flex items-center justify-between mb-1.5">
              <div className="min-w-0">
                <div
                  className="text-xs font-bold text-[#ece6d8] truncate"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {hud.regionIndex}. {hud.regionName}
                </div>
              </div>
              <button
                onClick={() => onOpenModal('map')}
                className="text-[10px] text-[#c8a45c] hover:underline shrink-0 ml-2 cursor-pointer"
              >
                Map
              </button>
            </div>

            {/* Live Pixel Mini-Map */}
            <div
              onClick={() => onOpenModal('map')}
              className="relative w-full h-11 bg-[#141a26] rounded-xs overflow-hidden border border-white/10 cursor-pointer"
            >
              {/* Ground bars */}
              {mm.platforms.map((pl, idx) => (
                <div
                  key={idx}
                  className="absolute bg-[#475569]"
                  style={{
                    left: `${(pl.x / mm.width) * 100}%`,
                    top: `${(pl.y / mm.height) * 100}%`,
                    width: `${(pl.w / mm.width) * 100}%`,
                    height: '3px',
                  }}
                />
              ))}
              {/* NPCs */}
              {mm.npcs.map((n, idx) => (
                <div
                  key={`n${idx}`}
                  className="absolute w-1.5 h-1.5 bg-[#38bdf8] rounded-full"
                  style={{
                    left: `${(n.x / mm.width) * 100}%`,
                    top: `${(n.y / mm.height) * 100 - 10}%`,
                  }}
                />
              ))}
              {/* Chests */}
              {mm.chests.map((c, idx) => (
                <div
                  key={`c${idx}`}
                  className="absolute w-1.5 h-1.5 bg-[#eab308]"
                  style={{
                    left: `${(c.x / mm.width) * 100}%`,
                    top: `${(c.y / mm.height) * 100 - 8}%`,
                  }}
                />
              ))}
              {/* Portals */}
              {mm.portals.map((pt, idx) => (
                <div
                  key={`p${idx}`}
                  className="absolute w-1.5 h-2.5 bg-[#c084fc]"
                  style={{
                    left: `${(pt.x / mm.width) * 100}%`,
                    top: `${(pt.y / mm.height) * 100 - 14}%`,
                  }}
                />
              ))}
              {/* Enemies */}
              {mm.enemies.map((e, idx) => (
                <div
                  key={`e${idx}`}
                  className={`absolute rounded-full ${
                    e.isBoss ? 'w-2.5 h-2.5 bg-[#ec4899]' : 'w-1 h-1 bg-[#ef4444]'
                  }`}
                  style={{
                    left: `${(e.x / mm.width) * 100}%`,
                    top: `${(e.y / mm.height) * 100 - 8}%`,
                  }}
                />
              ))}
              {/* Player marker */}
              <div
                className="absolute w-2 h-2 bg-[#fef08a] border border-[#090b10] rounded-full -translate-x-1 -translate-y-1"
                style={{
                  left: `${(mm.playerX / mm.width) * 100}%`,
                  top: `${(mm.playerY / mm.height) * 100}%`,
                }}
              />
            </div>

            {/* Compact Tracked Quest */}
            {hud.trackedQuest && (
              <div
                onClick={() => onOpenModal('quests')}
                className="mt-2 pt-2 border-t border-white/10 cursor-pointer hover:opacity-90"
              >
                <div className="flex items-center justify-between text-[10px] text-[#c8a45c]">
                  <span className="capitalize">{hud.trackedQuest.category} Quest</span>
                  <span className="font-mono tabular-nums">
                    {hud.trackedQuest.progress}/{hud.trackedQuest.targetCount}
                  </span>
                </div>
                <div className="text-[11px] font-medium text-[#ece6d8] truncate">
                  {hud.trackedQuest.status === 'ready' ? 'Ready: ' : ''}
                  {hud.trackedQuest.title}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* === TOAST NOTIFICATIONS (Upper-Center-Left, non-blocking) === */}
      {hud.toasts.length > 0 && (
        <div className="absolute top-28 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 z-20">
          {hud.toasts.slice(0, 2).map((t) => (
            <div
              key={t.id}
              className="px-4 py-2 rounded bg-[#0c1018]/92 border border-[#c8a45c]/50 text-center shadow-lg shadow-black/50"
            >
              <div
                className={`text-sm font-bold ${
                  t.kind === 'boss'
                    ? 'text-[#f5d0fe]'
                    : t.kind === 'level'
                    ? 'text-[#fbbf24]'
                    : t.kind === 'secret'
                    ? 'text-[#38bdf8]'
                    : 'text-[#ece6d8]'
                }`}
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {t.title}
              </div>
              {t.subtitle && (
                <div className="text-[11px] text-[#cbd5e1]">{t.subtitle}</div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* === BOTTOM BAR === */}
      <div className="flex flex-col items-center gap-2">
        {/* Contextual Interact Prompt */}
        {hud.nearPrompt && !hud.dialogue && (
          <div className="px-4 py-1.5 rounded bg-[#0c1018]/90 border border-[#c8a45c]/55 text-xs font-semibold text-[#fef08a] shadow-md">
            {hud.nearPrompt}
          </div>
        )}

        {/* Quick Weapon Switchers + Menu Dock */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 bg-[#0c1018]/88 border border-[#c8a45c]/30 rounded px-2.5 py-1.5 backdrop-blur-xs">
          {/* Weapon type slots 1/2/3 */}
          {(
            [
              { kind: 'sword', key: '1', label: 'Sword', icon: Sword },
              { kind: 'bow', key: '2', label: 'Bow', icon: Crosshair },
              { kind: 'staff', key: '3', label: 'Staff', icon: Wand2 },
            ] as const
          ).map(({ kind, key, label, icon: Icon }) => {
            const active = hud.activeWeaponKind === kind;
            return (
              <button
                key={kind}
                onClick={() => onSwitchWeapon(kind)}
                title={`${label} (${key})`}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#c8a45c]/25 text-[#fef08a] border border-[#c8a45c]/60'
                    : 'text-[#94a3b8] hover:text-[#ece6d8] hover:bg-white/5 border border-transparent'
                }`}
              >
                <Icon
                  className="w-3.5 h-3.5"
                  style={active ? { color: RARITY_COLORS[hud.activeWeaponRarity] } : undefined}
                />
                <span className="hidden sm:inline">{key}</span>
              </button>
            );
          })}

          <div className="w-px h-5 bg-white/10 mx-1" />

          {/* Potion quick button */}
          <button
            onClick={onUsePotion}
            title="Drink Health Potion (Q)"
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded text-[#fca5a5] hover:bg-[#dc2626]/20 transition-colors cursor-pointer font-mono tabular-nums"
          >
            <span>Q</span>
            <span className="text-[#ece6d8]">Pot {hud.potionCount}</span>
          </button>

          <div className="w-px h-5 bg-white/10 mx-1" />

          {/* Core RPG menu buttons */}
          <NavBtn icon={Backpack} label="Bag" shortcut="I" onClick={() => onOpenModal('inventory')} />
          <NavBtn icon={Map} label="World" shortcut="M" onClick={() => onOpenModal('map')} />
          <NavBtn icon={ScrollText} label="Quests" shortcut="U" onClick={() => onOpenModal('quests')} />
          <NavBtn
            icon={Sparkles}
            label={hud.skillPoints > 0 ? `Skills (${hud.skillPoints})` : 'Skills'}
            shortcut="T"
            highlight={hud.skillPoints > 0}
            onClick={() => onOpenModal('skills')}
          />
          <NavBtn icon={Hammer} label="Forge" shortcut="C" onClick={() => onOpenModal('craft')} />
          <NavBtn icon={Store} label="Shop" shortcut="B" onClick={() => onOpenModal('shop')} />

          <div className="w-px h-5 bg-white/10 mx-1" />

          <button
            onClick={onToggleMute}
            aria-label={hud.isMuted ? 'Unmute audio' : 'Mute audio'}
            className="p-1.5 rounded text-[#a8a29e] hover:text-[#ece6d8] hover:bg-white/5 cursor-pointer"
          >
            {hud.isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            onClick={onPause}
            aria-label="Pause Menu"
            className="p-1.5 rounded text-[#a8a29e] hover:text-[#ece6d8] hover:bg-white/5 cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

function NavBtn({
  icon: Icon,
  label,
  shortcut,
  highlight,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  shortcut: string;
  highlight?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      title={`${label} (${shortcut})`}
      className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
        highlight
          ? 'text-[#fbbf24] bg-[#fbbf24]/15 hover:bg-[#fbbf24]/25'
          : 'text-[#d6cfc0] hover:text-[#ece6d8] hover:bg-white/10'
      }`}
    >
      <Icon className="w-3.5 h-3.5" />
      <span className="hidden md:inline">{label}</span>
    </button>
  );
}
