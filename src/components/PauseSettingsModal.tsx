import { useState } from 'react';
import { Save, X } from 'lucide-react';
import { listSaveSlots } from '../game/save';
import { GameSettings } from '../game/types';

interface PauseSettingsModalProps {
  mode: 'pause' | 'settings';
  settings: GameSettings;
  inGame: boolean;
  onClose: () => void;
  onSaveSlot: (slot: number) => void;
  onLoadSlot: (slot: number) => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onReturnTitle: () => void;
}

export function PauseSettingsModal({
  mode,
  settings,
  inGame,
  onClose,
  onSaveSlot,
  onLoadSlot,
  onUpdateSettings,
  onReturnTitle,
}: PauseSettingsModalProps) {
  const [slots, setSlots] = useState(() => listSaveSlots());

  const handleSave = (s: number) => {
    onSaveSlot(s);
    setSlots(listSaveSlots());
  };

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-lg bg-[#0e121c] border border-[#c8a45c]/45 rounded-md shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <h2
            className="text-xl font-bold text-[#ece6d8]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {mode === 'pause' ? 'Game Paused' : 'Settings'}
          </h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 text-[#94a3b8] hover:text-[#ece6d8] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Audio Sliders */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#c8a45c]">
              Audio
            </h3>
            <SliderRow
              label="Master Volume"
              value={settings.masterVolume}
              onChange={(v) => onUpdateSettings({ masterVolume: v })}
            />
            <SliderRow
              label="Music Volume"
              value={settings.musicVolume}
              onChange={(v) => onUpdateSettings({ musicVolume: v })}
            />
            <SliderRow
              label="SFX Volume"
              value={settings.sfxVolume}
              onChange={(v) => onUpdateSettings({ sfxVolume: v })}
            />
          </div>

          {/* Gameplay Toggles */}
          <div className="space-y-2.5 pt-3 border-t border-white/10">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#c8a45c]">
              Gameplay
            </h3>
            <ToggleRow
              label="Screen Shake"
              checked={settings.screenShake}
              onChange={(c) => onUpdateSettings({ screenShake: c })}
            />
            <ToggleRow
              label="Floating Damage Numbers"
              checked={settings.showDamageNumbers}
              onChange={(c) => onUpdateSettings({ showDamageNumbers: c })}
            />
            <ToggleRow
              label="Mute All Sound"
              checked={settings.muted}
              onChange={(c) => onUpdateSettings({ muted: c })}
            />
          </div>

          {/* Save & Load Slots (when paused in-game) */}
          {inGame && (
            <div className="space-y-2.5 pt-3 border-t border-white/10">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#c8a45c]">
                Save & Load
              </h3>
              <div className="space-y-2">
                {slots.map((slot) => (
                  <div
                    key={slot.slot}
                    className="flex items-center justify-between p-3 rounded bg-[#131826] border border-white/10"
                  >
                    <div>
                      <div className="text-xs font-semibold text-[#ece6d8]">
                        Slot {slot.slot}{' '}
                        {slot.exists ? `· ${slot.regionName}` : '· Empty'}
                      </div>
                      {slot.exists && (
                        <div className="text-[11px] font-mono tabular-nums text-[#94a3b8]">
                          Lv {slot.level} · {slot.bossesDefeated}/10 Bosses
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleSave(slot.slot)}
                        className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded bg-[#c8a45c] text-[#090b10] hover:bg-[#e3c378] cursor-pointer"
                      >
                        <Save className="w-3 h-3" />
                        <span>Save</span>
                      </button>
                      {slot.exists && (
                        <button
                          onClick={() => {
                            onLoadSlot(slot.slot);
                            onClose();
                          }}
                          className="px-3 py-1.5 text-xs font-semibold rounded bg-[#1f2638] text-[#ece6d8] hover:bg-[#2b354e] cursor-pointer"
                        >
                          Load
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-between pt-3 border-t border-white/10">
            {inGame ? (
              <button
                onClick={onReturnTitle}
                className="px-4 py-2 text-xs font-semibold rounded bg-[#1f2638] text-[#fca5a5] hover:bg-[#3f1d24] cursor-pointer"
              >
                Return to Title
              </button>
            ) : (
              <div />
            )}
            <button
              onClick={onClose}
              className="px-5 py-2 text-xs font-semibold rounded bg-[#d4af5f] text-[#090b10] hover:bg-[#e3c378] cursor-pointer"
            >
              {inGame ? 'Resume Game' : 'Done'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SliderRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-4 text-xs text-[#cbd5e1]">
      <span>{label}</span>
      <div className="flex items-center gap-2 w-44">
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          className="flex-1 accent-[#c8a45c] cursor-pointer"
        />
        <span className="w-8 text-right font-mono tabular-nums text-[#a8a29e]">
          {Math.round(value * 100)}
        </span>
      </div>
    </label>
  );
}

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (c: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between text-xs text-[#cbd5e1] cursor-pointer">
      <span>{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="w-4 h-4 accent-[#c8a45c] cursor-pointer"
      />
    </label>
  );
}
