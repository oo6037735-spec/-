import { useState } from 'react';
import { FolderOpen, Play, Settings, Trash2 } from 'lucide-react';
import { deleteSaveSlot, getMostRecentSlot, listSaveSlots } from '../game/save';
import { SaveSlotSummary } from '../game/types';

interface TitleScreenProps {
  onNewGame: (slot: number) => void;
  onLoadGame: (slot: number) => void;
  onOpenSettings: () => void;
}

const TITLE_ART_SRC = '/src/assets/images/shadow_world_title_1798206794218.jpg';

export function TitleScreen({ onNewGame, onLoadGame, onOpenSettings }: TitleScreenProps) {
  const [showSlots, setShowSlots] = useState(false);
  const [slots, setSlots] = useState<SaveSlotSummary[]>(() => listSaveSlots());
  const recentSlot = getMostRecentSlot();

  const refreshSlots = () => setSlots(listSaveSlots());

  const handleDelete = (slot: number) => {
    deleteSaveSlot(slot);
    refreshSlots();
  };

  return (
    <div className="relative w-full h-full flex flex-col justify-between overflow-hidden bg-[#090b10]">
      {/* Generated pixel art backdrop */}
      <img
        src={TITLE_ART_SRC}
        alt="Shadow World pixel art realm with lone knight overlooking forests, castle, mountains, and eclipsed citadel"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-center"
      />
      {/* Measured contrast scrim for crisp readability */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#090b10]/95 via-[#090b10]/45 to-[#090b10]/55" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#090b10]/85 via-[#090b10]/30 to-transparent" />

      {/* Top minimal bar */}
      <header className="relative z-10 flex items-center justify-between px-8 py-6">
        <div className="text-xs tracking-[0.2em] uppercase text-[#c8a45c] font-semibold">
          2D Open World Action RPG
        </div>
        <button
          onClick={onOpenSettings}
          className="flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#ece6d8] bg-[#121620]/80 border border-[#c8a45c]/30 rounded hover:bg-[#1c2231] hover:border-[#c8a45c]/70 transition-colors cursor-pointer"
        >
          <Settings className="w-3.5 h-3.5" />
          <span>Settings</span>
        </button>
      </header>

      {/* Center / Left Hero Title Block */}
      <main className="relative z-10 px-8 md:px-16 pb-14 max-w-2xl">
        <h1
          className="text-5xl md:text-7xl font-bold tracking-[0.06em] text-[#ece6d8] leading-tight"
          style={{
            fontFamily: 'var(--font-display)',
            textShadow: '0 4px 24px rgba(0,0,0,0.85)',
          }}
        >
          SHADOW WORLD
        </h1>
        <p className="mt-4 text-base md:text-lg text-[#d6cfc0] leading-relaxed max-w-xl">
          Ten interconnected realms lie beneath the eclipse. Wield steel, bow, and arcane
          staff against thirty-three monsters and ten ancient bosses.
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-[#c8a45c] font-mono tabular-nums">
          <span>10 Regions</span>
          <span aria-hidden="true">·</span>
          <span>10 Bosses</span>
          <span aria-hidden="true">·</span>
          <span>100 Quests</span>
          <span aria-hidden="true">·</span>
          <span>Level 100 Cap</span>
        </div>

        {/* Primary actions */}
        <div className="mt-8 flex flex-wrap items-center gap-3">
          {recentSlot !== null ? (
            <button
              onClick={() => onLoadGame(recentSlot)}
              className="flex items-center gap-2.5 px-7 py-3.5 text-sm font-semibold text-[#090b10] bg-[#d4af5f] hover:bg-[#e3c378] rounded transition-colors cursor-pointer shadow-lg shadow-black/50"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Continue Journey</span>
            </button>
          ) : null}

          <button
            onClick={() => onNewGame(recentSlot === null ? 1 : ((recentSlot % 3) + 1))}
            className={`flex items-center gap-2.5 px-7 py-3.5 text-sm font-semibold rounded transition-colors cursor-pointer ${
              recentSlot === null
                ? 'text-[#090b10] bg-[#d4af5f] hover:bg-[#e3c378] shadow-lg shadow-black/50'
                : 'text-[#ece6d8] bg-[#141925]/90 border border-[#c8a45c]/40 hover:bg-[#1e2536]'
            }`}
          >
            <span>New Game</span>
          </button>

          <button
            onClick={() => {
              refreshSlots();
              setShowSlots((s) => !s);
            }}
            className="flex items-center gap-2 px-5 py-3.5 text-sm font-medium text-[#ece6d8] bg-[#141925]/80 border border-white/15 hover:border-[#c8a45c]/50 rounded transition-colors cursor-pointer"
          >
            <FolderOpen className="w-4 h-4" />
            <span>Save Slots</span>
          </button>
        </div>

        {/* Save Slots drawer */}
        {showSlots && (
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl">
            {slots.map((slot) => (
              <div
                key={slot.slot}
                className="p-4 rounded bg-[#10141f]/95 border border-[#c8a45c]/30 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#c8a45c]">
                      Slot {slot.slot}
                    </span>
                    {slot.exists && (
                      <button
                        onClick={() => handleDelete(slot.slot)}
                        aria-label={`Delete Slot ${slot.slot}`}
                        className="text-[#94a3b8] hover:text-[#ef4444] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  {slot.exists ? (
                    <div className="mt-1.5 space-y-0.5">
                      <div className="text-sm font-semibold text-[#ece6d8] truncate">
                        {slot.regionName}
                      </div>
                      <div className="text-xs text-[#a8a29e] font-mono tabular-nums">
                        Lv {slot.level} · {slot.bossesDefeated}/10 Bosses · {slot.questsCompleted}/100 Quests
                      </div>
                    </div>
                  ) : (
                    <div className="mt-2 text-xs text-[#78716c]">Empty Slot</div>
                  )}
                </div>
                <button
                  onClick={() =>
                    slot.exists ? onLoadGame(slot.slot) : onNewGame(slot.slot)
                  }
                  className="w-full py-2 text-xs font-semibold rounded bg-[#1f2638] hover:bg-[#c8a45c] hover:text-[#090b10] text-[#ece6d8] transition-colors cursor-pointer"
                >
                  {slot.exists ? 'Load' : 'Start New'}
                </button>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Quiet bottom controls strip */}
      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-4 px-8 py-4 border-t border-white/10 bg-[#090b10]/70 text-xs text-[#a8a29e]">
        <div className="flex flex-wrap items-center gap-4">
          <span>Move: A / D or Arrows</span>
          <span>Run: Shift</span>
          <span>Jump / Double Jump: Space / W</span>
          <span>Attack: J / Click</span>
          <span>Special: K / Right Click</span>
          <span>Dash: L</span>
          <span>Interact: F</span>
        </div>
        <span>Single Player · Local Autosave</span>
      </footer>
    </div>
  );
}
