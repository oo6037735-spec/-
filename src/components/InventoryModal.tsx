import { useState } from 'react';
import { Shield, Sword, X } from 'lucide-react';
import { getUpgradeMultiplier, ITEM_DEFS, RARITY_COLORS } from '../game/data/items';
import { HudSnapshot, ItemType } from '../game/types';

interface InventoryModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onEquip: (uid: string) => void;
  onUse: (uid: string) => void;
  onSell: (uid: string) => void;
}

export function InventoryModal({
  hud,
  onClose,
  onEquip,
  onUse,
  onSell,
}: InventoryModalProps) {
  const [filter, setFilter] = useState<'all' | ItemType>('all');
  const save = hud.saveState;

  const filtered = save.inventory.filter((it) => {
    const def = ITEM_DEFS[it.defId];
    if (!def) return false;
    return filter === 'all' ? true : def.type === filter;
  });

  const isEquipped = (uid: string) =>
    uid === save.equippedWeaponUid ||
    uid === save.equippedArmorUid ||
    uid === save.equippedShieldUid;

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/65 p-4">
      <div className="w-full max-w-4xl max-h-[86vh] flex flex-col bg-[#0e121c] border border-[#c8a45c]/45 rounded-md shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            <h2
              className="text-xl font-bold text-[#ece6d8]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Inventory & Equipment
            </h2>
            <p className="text-xs text-[#94a3b8] font-mono tabular-nums mt-0.5">
              Lv {hud.level} · Attack {hud.attackPower} · Defense {hud.defense} · Crit {hud.critChance}% · {hud.coins.toLocaleString()} Coins
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Inventory"
            className="p-1.5 text-[#94a3b8] hover:text-[#ece6d8] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Equipped Gear Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 px-6 py-4 border-b border-white/10 bg-[#121725]">
          {[
            { label: 'Weapon', uid: save.equippedWeaponUid, icon: Sword },
            { label: 'Armor', uid: save.equippedArmorUid, icon: Shield },
            { label: 'Shield', uid: save.equippedShieldUid, icon: Shield },
          ].map(({ label, uid, icon: Icon }) => {
            const it = save.inventory.find((x) => x.uid === uid);
            const def = it ? ITEM_DEFS[it.defId] : null;
            return (
              <div
                key={label}
                className="flex items-center gap-3 p-3 rounded bg-[#0c1018] border border-white/10"
              >
                <Icon className="w-5 h-5 shrink-0 text-[#c8a45c]" />
                <div className="min-w-0">
                  <div className="text-[11px] text-[#94a3b8]">{label}</div>
                  <div
                    className="text-sm font-semibold truncate"
                    style={{ color: def ? RARITY_COLORS[def.rarity] : '#64748b' }}
                  >
                    {def ? `${def.name}${it && it.upgradeLevel > 0 ? ` +${it.upgradeLevel}` : ''}` : 'None'}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 px-6 py-3 border-b border-white/10">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'weapon', label: 'Weapons' },
              { id: 'armor', label: 'Armor' },
              { id: 'shield', label: 'Shields' },
              { id: 'consumable', label: 'Potions' },
              { id: 'material', label: 'Materials' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setFilter(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                filter === t.id
                  ? 'bg-[#c8a45c] text-[#090b10]'
                  : 'bg-[#161c2a] text-[#cbd5e1] hover:bg-[#1f283b]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Item Grid */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.length === 0 ? (
            <div className="col-span-full py-12 text-center text-sm text-[#78716c]">
              No items in this category yet.
            </div>
          ) : (
            filtered.map((item) => {
              const def = ITEM_DEFS[item.defId];
              if (!def) return null;
              const mult = getUpgradeMultiplier(item.upgradeLevel);
              const eq = isEquipped(item.uid);
              return (
                <div
                  key={item.uid}
                  className={`p-3.5 rounded bg-[#131826] border flex flex-col justify-between gap-3 ${
                    eq ? 'border-[#c8a45c]/70' : 'border-white/10'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className="w-10 h-10 rounded shrink-0 flex items-center justify-center border border-white/15"
                      style={{ backgroundColor: def.color + '33' }}
                    >
                      <div
                        className="w-4 h-4 rounded-xs"
                        style={{ backgroundColor: def.color }}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="text-sm font-semibold truncate"
                          style={{ color: RARITY_COLORS[def.rarity] }}
                        >
                          {def.name}
                          {item.upgradeLevel > 0 ? ` +${item.upgradeLevel}` : ''}
                        </span>
                        {item.qty > 1 && (
                          <span className="text-xs font-mono tabular-nums text-[#a8a29e]">
                            x{item.qty}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#94a3b8] capitalize mt-0.5">
                        {def.rarity} {def.weaponKind || def.type}
                        {eq ? ' · Equipped' : ''}
                      </div>
                      <p className="text-xs text-[#cbd5e1] mt-1">{def.description}</p>
                      <div className="mt-1.5 flex flex-wrap gap-2 text-[11px] font-mono tabular-nums text-[#d4af5f]">
                        {def.damage && <span>DMG {Math.round(def.damage * mult)}</span>}
                        {def.defense && <span>DEF {Math.round(def.defense * mult)}</span>}
                        {def.maxHp && <span>HP +{Math.round(def.maxHp * mult)}</span>}
                        {def.critChance && <span>CRIT +{def.critChance}%</span>}
                        {def.healHp && <span>HEAL +{def.healHp}</span>}
                        {def.healStamina && <span>STAM +{def.healStamina}</span>}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    {(def.type === 'weapon' || def.type === 'armor' || def.type === 'shield') &&
                      !eq && (
                        <button
                          onClick={() => onEquip(item.uid)}
                          className="px-3 py-1.5 text-xs font-semibold rounded bg-[#c8a45c] text-[#090b10] hover:bg-[#e3c378] cursor-pointer"
                        >
                          Equip
                        </button>
                      )}
                    {def.type === 'consumable' && (
                      <button
                        onClick={() => onUse(item.uid)}
                        className="px-3 py-1.5 text-xs font-semibold rounded bg-[#22c55e] text-[#090b10] hover:bg-[#4ade80] cursor-pointer"
                      >
                        Use
                      </button>
                    )}
                    {!eq && (
                      <button
                        onClick={() => onSell(item.uid)}
                        className="px-3 py-1.5 text-xs font-medium rounded bg-[#1f2638] text-[#eab308] hover:bg-[#2a334a] cursor-pointer font-mono tabular-nums"
                      >
                        Sell ({Math.round(def.sellPrice * mult)}g)
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
