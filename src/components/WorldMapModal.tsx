import { Check, Lock, MapPin, X } from 'lucide-react';
import { REGION_ORDER, REGIONS } from '../game/data/regions';
import { HudSnapshot, RegionId } from '../game/types';

interface WorldMapModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onFastTravel: (regionId: RegionId) => void;
}

export function WorldMapModal({ hud, onClose, onFastTravel }: WorldMapModalProps) {
  const discovered = new Set(hud.saveState.discoveredRegions);
  const defeated = new Set(hud.saveState.defeatedBosses);

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-5xl max-h-[88vh] flex flex-col bg-[#0e121c] border border-[#c8a45c]/45 rounded-md shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            <h2
              className="text-xl font-bold text-[#ece6d8]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              World Map — Ten Realms
            </h2>
            <p className="text-xs text-[#94a3b8] font-mono tabular-nums mt-0.5">
              {hud.statsSummary.regionsDiscovered}/10 Discovered · {hud.statsSummary.bossesDefeated}/10 Bosses Defeated · {hud.statsSummary.secretsFound}/10 Secrets
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Map"
            className="p-1.5 text-[#94a3b8] hover:text-[#ece6d8] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Interconnected visual realm map */}
        <div className="relative h-64 sm:h-72 bg-[#0a0f18] border-b border-white/10 overflow-hidden mx-6 mt-5 rounded border">
          <svg className="absolute inset-0 w-full h-full pointer-events-none">
            {REGION_ORDER.map((rid) => {
              const r = REGIONS[rid];
              return r.connections.map((cid) => {
                const c = REGIONS[cid];
                if (r.index > c.index) return null;
                const lit = discovered.has(rid) || discovered.has(cid);
                return (
                  <line
                    key={`${rid}_${cid}`}
                    x1={`${r.mapX}%`}
                    y1={`${r.mapY}%`}
                    x2={`${c.mapX}%`}
                    y2={`${c.mapY}%`}
                    stroke={lit ? 'rgba(200,164,92,0.55)' : 'rgba(148,163,184,0.2)'}
                    strokeWidth={2}
                    strokeDasharray={lit ? undefined : '4 4'}
                  />
                );
              });
            })}
          </svg>

          {REGION_ORDER.map((rid) => {
            const r = REGIONS[rid];
            const isDisc = discovered.has(rid);
            const isCur = hud.regionId === rid;
            const isDef = defeated.has(rid);
            return (
              <button
                key={rid}
                disabled={!isDisc}
                onClick={() => {
                  onFastTravel(rid);
                  onClose();
                }}
                style={{ left: `${r.mapX}%`, top: `${r.mapY}%` }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 transition-transform ${
                  isDisc ? 'cursor-pointer hover:scale-110' : 'opacity-45 cursor-not-allowed'
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center border-2 ${
                    isCur
                      ? 'bg-[#d4af5f] border-white text-[#090b10]'
                      : isDef
                      ? 'bg-[#166534] border-[#4ade80] text-[#dcfce7]'
                      : isDisc
                      ? 'bg-[#1e2638] border-[#c8a45c] text-[#ece6d8]'
                      : 'bg-[#0f131c] border-[#475569] text-[#64748b]'
                  }`}
                >
                  {isCur ? (
                    <MapPin className="w-3.5 h-3.5" />
                  ) : isDef ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : isDisc ? (
                    <span className="text-[10px] font-bold">{r.index}</span>
                  ) : (
                    <Lock className="w-3 h-3" />
                  )}
                </div>
                <span className="text-[10px] font-semibold text-[#ece6d8] whitespace-nowrap bg-[#090b10]/85 px-1.5 rounded">
                  {r.name}
                </span>
              </button>
            );
          })}
        </div>

        {/* Region list & Fast Travel cards */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {REGION_ORDER.map((rid) => {
            const r = REGIONS[rid];
            const isDisc = discovered.has(rid);
            const isCur = hud.regionId === rid;
            const isDef = defeated.has(rid);
            return (
              <button
                key={rid}
                disabled={!isDisc}
                onClick={() => {
                  onFastTravel(rid);
                  onClose();
                }}
                className={`p-3 rounded border text-left transition-colors ${
                  isCur
                    ? 'bg-[#1c2233] border-[#d4af5f]'
                    : isDisc
                    ? 'bg-[#131826] border-white/10 hover:border-[#c8a45c]/60 cursor-pointer'
                    : 'bg-[#0c0f16] border-white/5 opacity-50 cursor-not-allowed'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#c8a45c]">
                  <span>{r.index}. {r.recommendedLevel}</span>
                  {isDef && <span className="text-[#4ade80]">Cleared</span>}
                </div>
                <div className="text-xs font-bold text-[#ece6d8] mt-1 truncate">
                  {r.name}
                </div>
                <div className="text-[10px] text-[#94a3b8] mt-0.5 truncate">
                  {isCur ? 'Current Location' : isDisc ? 'Click to Fast Travel' : 'Undiscovered'}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
