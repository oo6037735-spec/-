import { useState } from 'react';
import { Coins, Hammer, X } from 'lucide-react';
import {
  CRAFTING_RECIPES,
  getUpgradeCost,
  getUpgradeMultiplier,
  ITEM_DEFS,
  RARITY_COLORS,
} from '../game/data/items';
import { HudSnapshot } from '../game/types';

interface CraftingModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onCraft: (recipeId: string) => void;
  onUpgrade: (uid: string) => void;
}

export function CraftingModal({
  hud,
  onClose,
  onCraft,
  onUpgrade,
}: CraftingModalProps) {
  const [tab, setTab] = useState<'upgrade' | 'craft'>('upgrade');
  const save = hud.saveState;

  const countMat = (defId: string) =>
    save.inventory.filter((i) => i.defId === defId).reduce((a, b) => a + b.qty, 0);

  const gearList = save.inventory.filter((i) => {
    const def = ITEM_DEFS[i.defId];
    return def && (def.type === 'weapon' || def.type === 'armor' || def.type === 'shield');
  });

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/65 p-4">
      <div className="w-full max-w-4xl max-h-[86vh] flex flex-col bg-[#0e121c] border border-[#c8a45c]/45 rounded-md shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            <h2
              className="text-xl font-bold text-[#ece6d8]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Forge & Crafting
            </h2>
            <p className="text-xs text-[#94a3b8] mt-0.5">
              Upgrade equipment up to +10 or forge rare & legendary gear
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5 text-sm font-mono tabular-nums text-[#eab308]">
              <Coins className="w-4 h-4" />
              <span>{hud.coins.toLocaleString()}</span>
            </div>
            <button
              onClick={onClose}
              aria-label="Close Forge"
              className="p-1.5 text-[#94a3b8] hover:text-[#ece6d8] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 px-6 py-3 border-b border-white/10 bg-[#121725]">
          <button
            onClick={() => setTab('upgrade')}
            className={`px-4 py-1.5 text-xs font-semibold rounded cursor-pointer ${
              tab === 'upgrade' ? 'bg-[#c8a45c] text-[#090b10]' : 'bg-[#1a2233] text-[#cbd5e1]'
            }`}
          >
            Upgrade Gear
          </button>
          <button
            onClick={() => setTab('craft')}
            className={`px-4 py-1.5 text-xs font-semibold rounded cursor-pointer ${
              tab === 'craft' ? 'bg-[#c8a45c] text-[#090b10]' : 'bg-[#1a2233] text-[#cbd5e1]'
            }`}
          >
            Craft Recipes ({CRAFTING_RECIPES.length})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-3">
          {tab === 'upgrade'
            ? gearList.map((item) => {
                const def = ITEM_DEFS[item.defId];
                if (!def) return null;
                const cost = getUpgradeCost(def, item.upgradeLevel);
                const haveMat = countMat(cost.materialId);
                const maxed = item.upgradeLevel >= 10;
                const canDo =
                  !maxed && hud.coins >= cost.coins && haveMat >= cost.materialQty;
                const curMult = getUpgradeMultiplier(item.upgradeLevel);
                const nextMult = getUpgradeMultiplier(item.upgradeLevel + 1);
                return (
                  <div
                    key={item.uid}
                    className="p-4 rounded bg-[#131826] border border-white/10 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span
                          className="text-sm font-semibold"
                          style={{ color: RARITY_COLORS[def.rarity] }}
                        >
                          {def.name} +{item.upgradeLevel}
                        </span>
                        <span className="text-[11px] font-mono tabular-nums text-[#94a3b8]">
                          {maxed ? 'MAX' : `→ +${item.upgradeLevel + 1}`}
                        </span>
                      </div>
                      <div className="mt-1.5 text-xs font-mono tabular-nums text-[#d4af5f]">
                        {def.damage && (
                          <span>
                            DMG {Math.round(def.damage * curMult)} →{' '}
                            {Math.round(def.damage * nextMult)}
                          </span>
                        )}
                        {def.defense && (
                          <span>
                            DEF {Math.round(def.defense * curMult)} →{' '}
                            {Math.round(def.defense * nextMult)}
                          </span>
                        )}
                      </div>
                    </div>

                    {!maxed ? (
                      <div className="flex items-center justify-between pt-2 border-t border-white/5 gap-2">
                        <div className="text-[11px] text-[#cbd5e1] font-mono tabular-nums">
                          {cost.coins}g · {ITEM_DEFS[cost.materialId]?.name} ({haveMat}/
                          {cost.materialQty})
                        </div>
                        <button
                          onClick={() => onUpgrade(item.uid)}
                          disabled={!canDo}
                          className={`flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded cursor-pointer ${
                            canDo
                              ? 'bg-[#c8a45c] text-[#090b10] hover:bg-[#e3c378]'
                              : 'bg-[#1f2638] text-[#64748b] cursor-not-allowed'
                          }`}
                        >
                          <Hammer className="w-3.5 h-3.5" />
                          <span>Upgrade</span>
                        </button>
                      </div>
                    ) : (
                      <div className="text-xs text-[#4ade80] font-semibold">
                        Masterwork Reached
                      </div>
                    )}
                  </div>
                );
              })
            : CRAFTING_RECIPES.map((rec) => {
                const resDef = ITEM_DEFS[rec.resultDefId];
                if (!resDef) return null;
                const hasAll =
                  hud.coins >= rec.coinCost &&
                  rec.ingredients.every((ing) => countMat(ing.defId) >= ing.qty);
                return (
                  <div
                    key={rec.id}
                    className="p-4 rounded bg-[#131826] border border-white/10 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span
                          className="text-sm font-semibold"
                          style={{ color: RARITY_COLORS[resDef.rarity] }}
                        >
                          {resDef.name}
                          {rec.resultQty > 1 ? ` x${rec.resultQty}` : ''}
                        </span>
                        <span className="text-[11px] text-[#94a3b8] capitalize">
                          {resDef.rarity}
                        </span>
                      </div>
                      <p className="text-xs text-[#cbd5e1] mt-1">{rec.description}</p>
                      <div className="mt-2 flex flex-wrap gap-2 text-[11px] font-mono tabular-nums">
                        <span
                          className={
                            hud.coins >= rec.coinCost ? 'text-[#eab308]' : 'text-[#ef4444]'
                          }
                        >
                          {rec.coinCost}g
                        </span>
                        {rec.ingredients.map((ing) => {
                          const have = countMat(ing.defId);
                          return (
                            <span
                              key={ing.defId}
                              className={have >= ing.qty ? 'text-[#86efac]' : 'text-[#fca5a5]'}
                            >
                              {ITEM_DEFS[ing.defId]?.name} {have}/{ing.qty}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                    <div className="flex justify-end pt-2 border-t border-white/5">
                      <button
                        onClick={() => onCraft(rec.id)}
                        disabled={!hasAll}
                        className={`px-4 py-1.5 text-xs font-semibold rounded cursor-pointer ${
                          hasAll
                            ? 'bg-[#c8a45c] text-[#090b10] hover:bg-[#e3c378]'
                            : 'bg-[#1f2638] text-[#64748b] cursor-not-allowed'
                        }`}
                      >
                        Craft
                      </button>
                    </div>
                  </div>
                );
              })}
        </div>
      </div>
    </div>
  );
}
