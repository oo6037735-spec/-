import { Coins, X } from 'lucide-react';
import { ITEM_DEFS, RARITY_COLORS } from '../game/data/items';
import { REGIONS } from '../game/data/regions';
import { HudSnapshot } from '../game/types';

interface ShopModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onBuy: (defId: string) => void;
}

export function ShopModal({ hud, onClose, onBuy }: ShopModalProps) {
  const reg = REGIONS[hud.regionId];
  const npcStock =
    hud.activeShopStock && hud.activeShopStock.length > 0
      ? hud.activeShopStock
      : reg.npcs.find((n) => n.shopStock && n.shopStock.length > 0)?.shopStock || [];
  const shopName = hud.activeShopNpcName || reg.npcs[1]?.name || 'Merchant';

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/65 p-4">
      <div className="w-full max-w-4xl max-h-[85vh] flex flex-col bg-[#0e121c] border border-[#c8a45c]/45 rounded-md shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            <h2
              className="text-xl font-bold text-[#ece6d8]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {shopName}
            </h2>
            <p className="text-xs text-[#94a3b8] mt-0.5">
              Stocked wares from {reg.name}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5 text-sm font-mono tabular-nums text-[#eab308]">
              <Coins className="w-4 h-4" />
              <span>{hud.coins.toLocaleString()}</span>
            </div>
            <button
              onClick={onClose}
              aria-label="Close Shop"
              className="p-1.5 text-[#94a3b8] hover:text-[#ece6d8] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-3">
          {npcStock.map((defId) => {
            const def = ITEM_DEFS[defId];
            if (!def) return null;
            const canAfford = hud.coins >= def.price;
            return (
              <div
                key={defId}
                className="p-4 rounded bg-[#131826] border border-white/10 flex flex-col justify-between gap-3"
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
                    <div
                      className="text-sm font-semibold"
                      style={{ color: RARITY_COLORS[def.rarity] }}
                    >
                      {def.name}
                    </div>
                    <div className="text-[11px] text-[#94a3b8] capitalize">
                      {def.rarity} {def.weaponKind || def.type} · Lv {def.levelReq}+
                    </div>
                    <p className="text-xs text-[#cbd5e1] mt-1">{def.description}</p>
                    <div className="mt-1.5 flex flex-wrap gap-2 text-[11px] font-mono tabular-nums text-[#d4af5f]">
                      {def.damage && <span>DMG {def.damage}</span>}
                      {def.defense && <span>DEF {def.defense}</span>}
                      {def.maxHp && <span>HP +{def.maxHp}</span>}
                      {def.critChance && <span>CRIT +{def.critChance}%</span>}
                      {def.healHp && <span>HEAL +{def.healHp}</span>}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/5">
                  <span className="text-xs font-mono tabular-nums text-[#eab308]">
                    {def.price.toLocaleString()} Coins
                  </span>
                  <button
                    onClick={() => onBuy(defId)}
                    disabled={!canAfford}
                    className={`px-4 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
                      canAfford
                        ? 'bg-[#c8a45c] text-[#090b10] hover:bg-[#e3c378]'
                        : 'bg-[#1f2638] text-[#64748b] cursor-not-allowed'
                    }`}
                  >
                    Buy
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
