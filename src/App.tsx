/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { CraftingModal } from './components/CraftingModal';
import { DialogueBox } from './components/DialogueBox';
import { HUD } from './components/HUD';
import { InventoryModal } from './components/InventoryModal';
import { PauseSettingsModal } from './components/PauseSettingsModal';
import { QuestLogModal } from './components/QuestLogModal';
import { ShopModal } from './components/ShopModal';
import { SkillTreeModal } from './components/SkillTreeModal';
import { TitleScreen } from './components/TitleScreen';
import { WorldMapModal } from './components/WorldMapModal';
import { ShadowWorldEngine } from './game/engine';
import { DEFAULT_SETTINGS } from './game/save';
import { ActiveModal, HudSnapshot } from './game/types';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ShadowWorldEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [modal, setModal] = useState<ActiveModal>('none');
  const [pauseOpen, setPauseOpen] = useState(false);
  const [titleSettingsOpen, setTitleSettingsOpen] = useState(false);

  // Initialize decoupled game engine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new ShadowWorldEngine(canvas, (snap) => {
      setHud(snap);
    });
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  // Keep engine informed when any overlay modal pauses simulation
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.setModalPaused(modal !== 'none' || pauseOpen);
  }, [modal, pauseOpen]);

  // Global hotkeys for menus & pause
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const eng = engineRef.current;
      if (!eng || !hud || hud.mode !== 'playing') return;
      const k = e.key.toLowerCase();

      if (k === 'escape' || k === 'p') {
        if (hud.dialogue && k === 'escape') {
          eng.closeDialogue();
          return;
        }
        if (modal !== 'none') {
          setModal('none');
        } else {
          setPauseOpen((prev) => !prev);
        }
        return;
      }

      if (pauseOpen) return;

      if (k === 'i' || k === 'tab') {
        e.preventDefault();
        setModal((m) => (m === 'inventory' ? 'none' : 'inventory'));
      } else if (k === 'm') {
        setModal((m) => (m === 'map' ? 'none' : 'map'));
      } else if (k === 'u') {
        setModal((m) => (m === 'quests' ? 'none' : 'quests'));
      } else if (k === 't') {
        setModal((m) => (m === 'skills' ? 'none' : 'skills'));
      } else if (k === 'c') {
        setModal((m) => (m === 'craft' ? 'none' : 'craft'));
      } else if (k === 'b') {
        setModal((m) => (m === 'shop' ? 'none' : 'shop'));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hud, modal, pauseOpen]);

  const eng = engineRef.current;
  const mode = hud?.mode || 'title';

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#090b10]">
      {/* Full-viewport Pixel Art Game Canvas */}
      <canvas
        ref={canvasRef}
        className="pixel-canvas block w-full h-full"
      />

      {/* Title Screen */}
      {mode === 'title' && (
        <div className="absolute inset-0 z-30">
          <TitleScreen
            onNewGame={(slot) => {
              setModal('none');
              setPauseOpen(false);
              eng?.startNewGame(slot);
            }}
            onLoadGame={(slot) => {
              setModal('none');
              setPauseOpen(false);
              eng?.loadGame(slot);
            }}
            onOpenSettings={() => setTitleSettingsOpen(true)}
          />
          {titleSettingsOpen && (
            <PauseSettingsModal
              mode="settings"
              settings={hud?.settings || DEFAULT_SETTINGS}
              inGame={false}
              onClose={() => setTitleSettingsOpen(false)}
              onSaveSlot={(s) => eng?.saveNow(true, s)}
              onLoadSlot={(s) => eng?.loadGame(s)}
              onUpdateSettings={(p) => eng?.updateSettings(p)}
              onReturnTitle={() => {}}
            />
          )}
        </div>
      )}

      {/* Active Gameplay HUD */}
      {mode === 'playing' && hud && (
        <>
          <HUD
            hud={hud}
            onOpenModal={(m) => {
              setPauseOpen(false);
              setModal((cur) => (cur === m ? 'none' : m));
            }}
            onUsePotion={() => eng?.useConsumable()}
            onSwitchWeapon={(k) => eng?.switchWeaponType(k)}
            onToggleMute={() => eng?.toggleMute()}
            onPause={() => {
              setModal('none');
              setPauseOpen(true);
            }}
          />

          {/* NPC Dialogue Box */}
          {hud.dialogue && modal === 'none' && !pauseOpen && (
            <DialogueBox
              dialogue={hud.dialogue}
              onAdvance={() => eng?.advanceDialogue()}
              onClose={() => eng?.closeDialogue()}
              onOpenShop={(npcId) => {
                eng?.openNpcShop(npcId);
                setModal('shop');
              }}
              onOpenCraft={() => {
                eng?.closeDialogue();
                setModal('craft');
              }}
              onAcceptQuest={(qid) => eng?.acceptQuest(qid)}
              onTurnInQuest={(qid) => eng?.turnInQuest(qid)}
            />
          )}

          {/* Modals */}
          {modal === 'inventory' && (
            <InventoryModal
              hud={hud}
              onClose={() => setModal('none')}
              onEquip={(uid) => eng?.equipItem(uid)}
              onUse={(uid) => eng?.useConsumable(uid)}
              onSell={(uid) => eng?.sellItem(uid)}
            />
          )}
          {modal === 'shop' && (
            <ShopModal
              hud={hud}
              onClose={() => setModal('none')}
              onBuy={(defId) => eng?.buyItem(defId)}
            />
          )}
          {modal === 'craft' && (
            <CraftingModal
              hud={hud}
              onClose={() => setModal('none')}
              onCraft={(id) => eng?.craftRecipe(id)}
              onUpgrade={(uid) => eng?.upgradeGear(uid)}
            />
          )}
          {modal === 'skills' && (
            <SkillTreeModal
              hud={hud}
              onClose={() => setModal('none')}
              onUnlock={(id) => eng?.unlockSkill(id)}
            />
          )}
          {modal === 'map' && (
            <WorldMapModal
              hud={hud}
              onClose={() => setModal('none')}
              onFastTravel={(rid) => eng?.fastTravel(rid)}
            />
          )}
          {modal === 'quests' && (
            <QuestLogModal
              hud={hud}
              onClose={() => setModal('none')}
              onAccept={(qid) => eng?.acceptQuest(qid)}
              onTrack={(qid) => eng?.trackQuest(qid)}
              onClaim={(qid) => eng?.turnInQuest(qid)}
            />
          )}
          {pauseOpen && (
            <PauseSettingsModal
              mode="pause"
              settings={hud.settings}
              inGame={true}
              onClose={() => setPauseOpen(false)}
              onSaveSlot={(s) => eng?.saveNow(true, s)}
              onLoadSlot={(s) => eng?.loadGame(s)}
              onUpdateSettings={(p) => eng?.updateSettings(p)}
              onReturnTitle={() => {
                eng?.saveNow(false);
                setPauseOpen(false);
                setModal('none');
                eng?.setMode('title');
              }}
            />
          )}
        </>
      )}

      {/* Game Over Screen */}
      {mode === 'gameover' && hud && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-black/80 p-6 text-center">
          <h2
            className="text-4xl md:text-5xl font-bold text-[#ef4444]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            You Have Fallen
          </h2>
          <p className="mt-3 text-sm text-[#cbd5e1] max-w-md">
            Your progress is safe. Return to the sanctuary in {hud.regionName} and rise again.
          </p>
          <div className="mt-4 flex gap-4 text-xs font-mono tabular-nums text-[#a8a29e]">
            <span>Lv {hud.level}</span>
            <span>·</span>
            <span>{hud.statsSummary.bossesDefeated}/10 Bosses</span>
            <span>·</span>
            <span>{hud.statsSummary.totalKills} Slain</span>
          </div>
          <div className="mt-8 flex items-center gap-3">
            <button
              onClick={() => eng?.respawnAtShrine()}
              className="px-6 py-3 text-sm font-semibold rounded bg-[#d4af5f] text-[#090b10] hover:bg-[#e3c378] cursor-pointer"
            >
              Respawn at Sanctuary
            </button>
            <button
              onClick={() => eng?.setMode('title')}
              className="px-5 py-3 text-sm font-medium rounded bg-[#1f2638] text-[#ece6d8] hover:bg-[#2a334a] cursor-pointer"
            >
              Title Screen
            </button>
          </div>
        </div>
      )}

      {/* Grand Victory Screen */}
      {mode === 'victory' && hud && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-black/85 p-6 text-center">
          <div className="text-xs tracking-[0.22em] uppercase text-[#c8a45c] font-semibold">
            Eclipse Shattered
          </div>
          <h2
            className="mt-2 text-4xl md:text-6xl font-bold text-[#fef08a]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Dawn Restored
          </h2>
          <p className="mt-3 text-sm md:text-base text-[#e2e8f0] max-w-lg">
            Nocturne, the Void Emperor, has fallen. Light returns across all ten realms of Shadow World!
          </p>
          <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
            <StatCard label="Level" value={`${hud.level}`} />
            <StatCard label="Bosses" value={`${hud.statsSummary.bossesDefeated}/10`} />
            <StatCard label="Quests" value={`${hud.statsSummary.questsCompleted}/100`} />
            <StatCard label="Secrets" value={`${hud.statsSummary.secretsFound}/10`} />
          </div>
          <div className="mt-8 flex items-center gap-3">
            <button
              onClick={() => eng?.setMode('playing')}
              className="px-6 py-3 text-sm font-semibold rounded bg-[#d4af5f] text-[#090b10] hover:bg-[#e3c378] cursor-pointer"
            >
              Continue Exploring
            </button>
            <button
              onClick={() => eng?.setMode('title')}
              className="px-5 py-3 text-sm font-medium rounded bg-[#1f2638] text-[#ece6d8] hover:bg-[#2a334a] cursor-pointer"
            >
              Title Screen
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-5 py-3 rounded bg-[#131826] border border-[#c8a45c]/35">
      <div className="text-[11px] text-[#94a3b8]">{label}</div>
      <div className="text-lg font-bold text-[#ece6d8] font-mono tabular-nums">
        {value}
      </div>
    </div>
  );
}
