import { Lock, Sparkles, X } from 'lucide-react';
import { SKILL_DEFS } from '../game/data/skills';
import { HudSnapshot, SkillBranch } from '../game/types';

interface SkillTreeModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onUnlock: (skillId: string) => void;
}

const BRANCH_META: Record<SkillBranch, { title: string; color: string; desc: string }> = {
  blade: {
    title: 'Blade Mastery',
    color: '#f87171',
    desc: 'Physical power, crits, whirlwind & iron defense',
  },
  arcane: {
    title: 'Arcane Arts',
    color: '#c084fc',
    desc: 'Staff damage, stamina flow, volley & meteor nova',
  },
  shadow: {
    title: 'Shadow Agility',
    color: '#38bdf8',
    desc: 'Speed, quickstep dash, phantom crits & revival',
  },
};

export function SkillTreeModal({ hud, onClose, onUnlock }: SkillTreeModalProps) {
  const unlocked = hud.saveState.unlockedSkills;

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/65 p-4">
      <div className="w-full max-w-5xl max-h-[86vh] flex flex-col bg-[#0e121c] border border-[#c8a45c]/45 rounded-md shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            <h2
              className="text-xl font-bold text-[#ece6d8]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Skill Tree
            </h2>
            <p className="text-xs text-[#94a3b8] mt-0.5">
              Unlock passive and active abilities across three disciplines
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5 text-sm font-mono tabular-nums text-[#fbbf24]">
              <Sparkles className="w-4 h-4" />
              <span>{hud.skillPoints} Skill Points</span>
            </div>
            <button
              onClick={onClose}
              aria-label="Close Skill Tree"
              className="p-1.5 text-[#94a3b8] hover:text-[#ece6d8] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-3 gap-5">
          {(['blade', 'arcane', 'shadow'] as SkillBranch[]).map((branch) => {
            const meta = BRANCH_META[branch];
            const list = SKILL_DEFS.filter((s) => s.branch === branch);
            return (
              <div key={branch} className="flex flex-col gap-3">
                <div className="pb-2 border-b border-white/10">
                  <h3
                    className="text-base font-bold"
                    style={{ fontFamily: 'var(--font-display)', color: meta.color }}
                  >
                    {meta.title}
                  </h3>
                  <p className="text-[11px] text-[#94a3b8] mt-0.5">{meta.desc}</p>
                </div>

                {list.map((sk) => {
                  const rank = unlocked[sk.id] || 0;
                  const prereqMet = !sk.reqSkillId || (unlocked[sk.reqSkillId] || 0) > 0;
                  const maxed = rank >= sk.maxRank;
                  const canBuy = prereqMet && !maxed && hud.skillPoints >= sk.costPerRank;

                  return (
                    <div
                      key={sk.id}
                      className={`p-3.5 rounded border transition-colors ${
                        rank > 0
                          ? 'bg-[#171e2f] border-[#c8a45c]/50'
                          : prereqMet
                          ? 'bg-[#131826] border-white/10'
                          : 'bg-[#0c0f17] border-white/5 opacity-60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#ece6d8] flex items-center gap-1.5">
                          {!prereqMet && <Lock className="w-3.5 h-3.5 text-[#64748b]" />}
                          {sk.name}
                        </span>
                        <span className="text-xs font-mono tabular-nums text-[#d4af5f]">
                          {rank}/{sk.maxRank}
                        </span>
                      </div>
                      <p className="text-xs text-[#cbd5e1] mt-1">{sk.summary}</p>
                      <div className="mt-2.5 flex items-center justify-between">
                        <span className="text-[11px] text-[#94a3b8] font-mono tabular-nums">
                          {maxed ? 'Max Rank' : `Cost: ${sk.costPerRank} pt`}
                        </span>
                        {!maxed && (
                          <button
                            onClick={() => onUnlock(sk.id)}
                            disabled={!canBuy}
                            className={`px-3 py-1 text-xs font-semibold rounded cursor-pointer ${
                              canBuy
                                ? 'bg-[#c8a45c] text-[#090b10] hover:bg-[#e3c378]'
                                : 'bg-[#1f2638] text-[#64748b] cursor-not-allowed'
                            }`}
                          >
                            Unlock
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
