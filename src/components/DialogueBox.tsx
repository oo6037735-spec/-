import { ChevronRight, Hammer, Store, X } from 'lucide-react';
import { QUEST_MAP } from '../game/data/quests';
import { ActiveDialogue } from '../game/types';

interface DialogueBoxProps {
  dialogue: ActiveDialogue;
  onAdvance: () => void;
  onClose: () => void;
  onOpenShop: (npcId: string) => void;
  onOpenCraft: () => void;
  onAcceptQuest: (questId: string) => void;
  onTurnInQuest: (questId: string) => void;
}

export function DialogueBox({
  dialogue,
  onAdvance,
  onClose,
  onOpenShop,
  onOpenCraft,
  onAcceptQuest,
  onTurnInQuest,
}: DialogueBoxProps) {
  const line = dialogue.lines[dialogue.lineIndex] || '';
  const hasMore = dialogue.lineIndex < dialogue.lines.length - 1;

  return (
    <div className="absolute bottom-20 left-1/2 -translate-x-1/2 w-[92%] max-w-2xl z-30 bg-[#0d111a]/95 border border-[#c8a45c]/55 rounded-md p-5 shadow-2xl shadow-black/70">
      <div className="flex items-start gap-4">
        {/* Crisp Pixel Portrait */}
        <div
          className="w-16 h-16 rounded border border-[#c8a45c]/40 flex items-center justify-center shrink-0 overflow-hidden"
          style={{ backgroundColor: '#151b28' }}
        >
          <div className="relative w-10 h-12">
            <div
              className="absolute top-0 left-1 w-8 h-3"
              style={{ backgroundColor: dialogue.accent }}
            />
            <div className="absolute top-2.5 left-1.5 w-7 h-5 bg-[#f1c27d]" />
            <div className="absolute top-4 left-2.5 w-1 h-1 bg-[#1e1b18]" />
            <div className="absolute top-4 right-2.5 w-1 h-1 bg-[#1e1b18]" />
            <div
              className="absolute bottom-0 left-0.5 w-9 h-5"
              style={{ backgroundColor: dialogue.color }}
            />
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3
                className="text-base font-bold text-[#d4af5f]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {dialogue.npcName}
              </h3>
              <span className="text-[11px] capitalize text-[#94a3b8]">
                {dialogue.npcRole}
              </span>
            </div>
            <button
              onClick={onClose}
              aria-label="Close Dialogue"
              className="p-1 text-[#94a3b8] hover:text-[#ece6d8] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="mt-2 text-sm text-[#ece6d8] leading-relaxed">{line}</p>

          {/* Quest Turn-ins & Accepts */}
          {(dialogue.readyQuestIds.length > 0 || dialogue.availableQuestIds.length > 0) && (
            <div className="mt-3 flex flex-wrap gap-2">
              {dialogue.readyQuestIds.map((qid) => {
                const q = QUEST_MAP[qid];
                if (!q) return null;
                return (
                  <button
                    key={qid}
                    onClick={() => onTurnInQuest(qid)}
                    className="px-3 py-1.5 text-xs font-semibold rounded bg-[#22c55e]/20 border border-[#4ade80]/60 text-[#bbf7d0] hover:bg-[#22c55e]/35 cursor-pointer"
                  >
                    Turn In: {q.title}
                  </button>
                );
              })}
              {dialogue.availableQuestIds.slice(0, 2).map((qid) => {
                const q = QUEST_MAP[qid];
                if (!q) return null;
                return (
                  <button
                    key={qid}
                    onClick={() => onAcceptQuest(qid)}
                    className="px-3 py-1.5 text-xs font-semibold rounded bg-[#eab308]/20 border border-[#fbbf24]/60 text-[#fef08a] hover:bg-[#eab308]/35 cursor-pointer"
                  >
                    Accept Quest: {q.title}
                  </button>
                );
              })}
            </div>
          )}

          {/* Action footer */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
            <div className="flex items-center gap-2">
              {dialogue.shopStock && dialogue.shopStock.length > 0 && (
                <button
                  onClick={() => onOpenShop(dialogue.npcId)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded bg-[#1d2536] border border-[#c8a45c]/40 text-[#ece6d8] hover:border-[#c8a45c] cursor-pointer"
                >
                  <Store className="w-3.5 h-3.5" />
                  <span>Shop</span>
                </button>
              )}
              {(dialogue.npcRole === 'blacksmith' || dialogue.npcRole === 'merchant') && (
                <button
                  onClick={onOpenCraft}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded bg-[#1d2536] border border-[#c8a45c]/40 text-[#ece6d8] hover:border-[#c8a45c] cursor-pointer"
                >
                  <Hammer className="w-3.5 h-3.5" />
                  <span>Forge</span>
                </button>
              )}
            </div>

            <button
              onClick={onAdvance}
              className="flex items-center gap-1 px-4 py-1.5 text-xs font-semibold rounded bg-[#d4af5f] text-[#090b10] hover:bg-[#e5c57c] cursor-pointer"
            >
              <span>{hasMore ? 'Continue' : 'Close'}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
