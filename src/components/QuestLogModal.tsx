import { useState } from 'react';
import { CheckCircle2, Target, X } from 'lucide-react';
import { ALL_QUESTS } from '../game/data/quests';
import { REGIONS } from '../game/data/regions';
import { HudSnapshot, QuestCategory } from '../game/types';

interface QuestLogModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onAccept: (questId: string) => void;
  onTrack: (questId: string) => void;
  onClaim: (questId: string) => void;
}

export function QuestLogModal({
  hud,
  onClose,
  onAccept,
  onTrack,
  onClaim,
}: QuestLogModalProps) {
  const [tab, setTab] = useState<'all' | QuestCategory | 'completed'>('all');
  const qs = hud.saveState.quests;

  const filtered = ALL_QUESTS.filter((q) => {
    const st = qs[q.id]?.status || 'available';
    if (tab === 'completed') return st === 'completed';
    if (tab === 'all') return st !== 'completed';
    return q.category === tab && st !== 'completed';
  });

  const completedCount = Object.values(qs).filter((q) => q.status === 'completed').length;

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/65 p-4">
      <div className="w-full max-w-4xl max-h-[86vh] flex flex-col bg-[#0e121c] border border-[#c8a45c]/45 rounded-md shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            <h2
              className="text-xl font-bold text-[#ece6d8]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Quest Journal
            </h2>
            <p className="text-xs text-[#94a3b8] font-mono tabular-nums mt-0.5">
              {completedCount} / {ALL_QUESTS.length} Quests Completed
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Quest Log"
            className="p-1.5 text-[#94a3b8] hover:text-[#ece6d8] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 px-6 py-3 border-b border-white/10 bg-[#121725]">
          {(
            [
              { id: 'all', label: 'Active & Open' },
              { id: 'main', label: 'Main (30)' },
              { id: 'side', label: 'Side (45)' },
              { id: 'secret', label: 'Secret (15)' },
              { id: 'daily', label: 'Daily (10)' },
              { id: 'completed', label: `Completed (${completedCount})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer ${
                tab === t.id ? 'bg-[#c8a45c] text-[#090b10]' : 'bg-[#1a2233] text-[#cbd5e1]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-2.5">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#78716c]">
              No quests in this tab.
            </div>
          ) : (
            filtered.map((q) => {
              const prog = qs[q.id] || { status: 'available', progress: 0 };
              const tracked = hud.saveState.trackedQuestId === q.id;
              const pct = Math.min(100, (prog.progress / Math.max(1, q.targetCount)) * 100);
              return (
                <div
                  key={q.id}
                  className={`p-4 rounded bg-[#131826] border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    prog.status === 'ready'
                      ? 'border-[#4ade80]/60'
                      : tracked
                      ? 'border-[#c8a45c]/60'
                      : 'border-white/10'
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#94a3b8]">
                      <span className="capitalize font-semibold text-[#c8a45c]">
                        {q.category}
                      </span>
                      <span>·</span>
                      <span>{REGIONS[q.regionId]?.name}</span>
                      <span>·</span>
                      <span className="font-mono tabular-nums">
                        +{q.rewardXp} XP / +{q.rewardCoins}g
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-[#ece6d8] mt-0.5">{q.title}</h3>
                    <p className="text-xs text-[#cbd5e1] mt-0.5">{q.description}</p>
                    <div className="mt-2 flex items-center gap-3 max-w-sm">
                      <div className="flex-1 h-1.5 bg-[#090b10] rounded-xs overflow-hidden">
                        <div
                          className={`h-full ${
                            prog.status === 'ready' || prog.status === 'completed'
                              ? 'bg-[#22c55e]'
                              : 'bg-[#d4af5f]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-[#a8a29e]">
                        {prog.progress}/{q.targetCount}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {prog.status === 'completed' ? (
                      <span className="flex items-center gap-1 text-xs font-semibold text-[#4ade80]">
                        <CheckCircle2 className="w-4 h-4" />
                        Done
                      </span>
                    ) : prog.status === 'ready' ? (
                      <button
                        onClick={() => onClaim(q.id)}
                        className="px-4 py-1.5 text-xs font-semibold rounded bg-[#22c55e] text-[#090b10] hover:bg-[#4ade80] cursor-pointer"
                      >
                        Claim Reward
                      </button>
                    ) : prog.status === 'available' ? (
                      <button
                        onClick={() => onAccept(q.id)}
                        className="px-4 py-1.5 text-xs font-semibold rounded bg-[#c8a45c] text-[#090b10] hover:bg-[#e3c378] cursor-pointer"
                      >
                        Accept
                      </button>
                    ) : (
                      <button
                        onClick={() => onTrack(q.id)}
                        className={`flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded cursor-pointer ${
                          tracked
                            ? 'bg-[#c8a45c]/25 text-[#fef08a] border border-[#c8a45c]/60'
                            : 'bg-[#1f2638] text-[#cbd5e1] hover:bg-[#2a334a]'
                        }`}
                      >
                        <Target className="w-3.5 h-3.5" />
                        <span>{tracked ? 'Tracking' : 'Track'}</span>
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
