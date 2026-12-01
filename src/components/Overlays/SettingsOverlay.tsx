import React, { useEffect, useRef, useState } from 'react';
import { SynthSystem } from '../../systems/Synth';
import { loadSave, saveSettings, type Settings } from '../../systems/storage';
import { useEscapeKey } from '../../hooks/useEscapeKey';

interface SettingsOverlayProps {
  soundOn: boolean;
  onToggleSound: () => void;
  onClose: () => void;
}

/** Einstellungen: Ton an/aus, Lautstärke für Musik und Effekte getrennt. */
export const SettingsOverlay: React.FC<SettingsOverlayProps> = ({ soundOn, onToggleSound, onClose }) => {
  const synth = SynthSystem.getInstance();
  const [settings, setSettings] = useState<Settings>(() => loadSave().settings);
  const first = useRef(true);
  /** Noch nicht gespeicherte Änderung (wird beim Schließen nachgeholt). */
  const unsaved = useRef<Settings | null>(null);

  // Live anwenden, kurz verzögert speichern (Regler feuern viele Ereignisse)
  useEffect(() => {
    synth.setVolumes({ music: settings.musicVolume, sfx: settings.sfxVolume });
    if (first.current) {
      first.current = false;
      return;
    }
    unsaved.current = settings;
    const t = setTimeout(() => {
      unsaved.current = null;
      saveSettings(settings);
    }, 300);
    return () => clearTimeout(t);
  }, [settings, synth]);

  // Fenster zu, bevor die Verzögerung um ist → jetzt speichern, sonst ginge die Änderung verloren
  useEffect(
    () => () => {
      if (unsaved.current) saveSettings(unsaved.current);
      unsaved.current = null;
    },
    []
  );

  useEscapeKey(onClose);

  const slider = (key: keyof Settings, label: string, onRelease?: () => void) => {
    const pct = Math.round(settings[key] * 100);
    return (
      <label className="block mb-5">
        <span className="flex justify-between text-sm text-gray-300 mb-2 font-tech">
          <span>{label}</span>
          <span className="text-cyan-300">{pct} %</span>
        </span>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={pct}
          onChange={(e) => setSettings((s) => ({ ...s, [key]: Number(e.target.value) / 100 }))}
          onPointerUp={onRelease}
          onKeyUp={onRelease}
          className="volume-slider w-full"
          aria-valuetext={`${pct} Prozent`}
        />
      </label>
    );
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center p-4 z-[200]" onClick={onClose}>
      <div
        className="bg-gray-800 text-gray-200 rounded-lg shadow-xl p-6 w-full max-w-md relative border-2 border-cyan-400 overlay-content"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button onClick={onClose} className="absolute top-2 right-4 text-gray-400 hover:text-white text-4xl font-bold" aria-label="Schließen">
          &times;
        </button>
        <h2 id="settings-title" className="text-3xl font-bold text-cyan-400 font-tech mb-6">EINSTELLUNGEN</h2>

        <div className="flex items-center justify-between mb-6 font-tech">
          <span className="text-sm text-gray-300">Ton</span>
          <button onClick={onToggleSound} className="action-btn" aria-pressed={soundOn}>
            {soundOn ? 'An' : 'Aus'}
          </button>
        </div>

        <fieldset disabled={!soundOn} className={soundOn ? '' : 'opacity-50'}>
          {slider('musicVolume', 'Musik')}
          {slider('sfxVolume', 'Effekte', () => synth.playSound('dice'))}
        </fieldset>
        {!soundOn && <p className="text-xs text-gray-400 font-tech">Schalte den Ton ein, um die Lautstärke zu regeln.</p>}
      </div>
    </div>
  );
};
