import React from 'react';
import { useEscapeKey } from '../../hooks/useEscapeKey';

interface HelpOverlayProps {
  onClose: () => void;
}

export const HelpOverlay: React.FC<HelpOverlayProps> = ({ onClose }) => {
  useEscapeKey(onClose);
  return (
    <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center p-4 z-[200]">
      <div className="bg-gray-800 text-gray-200 rounded-lg shadow-xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto relative border-2 border-cyan-400 overlay-content">
        <button
          onClick={onClose}
          className="absolute top-2 right-4 text-gray-400 hover:text-white text-4xl font-bold"
        >
          &times;
        </button>
        <h2 className="text-3xl font-bold text-cyan-400 font-tech mb-4">SPIELANLEITUNG</h2>
        
        <h3 className="text-cyan-300 font-bold border-b border-gray-700 pb-1 mt-4 mb-2">Erkundung</h3>
        <p className="text-sm text-gray-300 mb-3">
          Bewege dich mit den <strong>Pfeiltasten</strong>, den <strong>HJKL-Tasten</strong> (Vim-Stil) oder dem <strong>Steuerkreuz</strong> (mobil) durch das Labyrinth. Dein Ziel ist es, alle Monster auf der Ebene zu besiegen. Monster erkennst du an ihrer <strong>roten Kontur</strong>. Stärkere <strong>Elite-Monster</strong> tragen eine <strong>goldene Krone</strong> und goldene Eckwinkel und können wertvolle <strong>Items</strong> hinterlassen. Halte auch Ausschau nach <strong>Tagebuchfragmenten</strong>, um die Geschichte aufzudecken. Beachte: Nach einem Kampf regenerierst du nur einen Teil deiner Lebenspunkte. Vorsicht ist geboten!
        </p>

        <h3 className="text-cyan-300 font-bold border-b border-gray-700 pb-1 mt-4 mb-2">Der Kampf</h3>
        <p className="text-sm text-gray-300 mb-3">
          Wenn du auf ein Monster triffst, beginnt der rundenbasierte Kampf. Du hast <strong>3 Aktionen</strong> pro Runde.
        </p>
        <p className="text-sm text-gray-300 mb-3">
          <strong>Tastatur:</strong> <strong>1</strong> Angriff, <strong>2</strong> Verschanzen, <strong>3</strong> Entwaffnen,
          <strong> 4</strong> Zielen, <strong>5</strong> Gewaltig, <strong>6</strong> Item, <strong>Leertaste</strong> Zug beenden.
          Bei einem gegnerischen Angriff: <strong>A</strong> Ausweichen, <strong>T</strong> Treffer einstecken.
          Unter den Knöpfen stehen Ø-Schaden und Erfolgschancen – exakt aus den Würfelregeln berechnet.
        </p>
        <ul className="text-sm text-gray-300 list-disc list-inside space-y-1 mb-3">
          <li><strong>Angriff (1 Aktion):</strong> Ein Standard-Nahkampfangriff.</li>
          <li><strong>Item (1 Aktion):</strong> Benutze deinen getragenen Gegenstand.</li>
          <li><strong>Entwaffnen (1 Aktion):</strong> Schwächt den nächsten Angriff des Gegners erheblich.</li>
          <li><strong>Zielen (1 Aktion):</strong> Dein nächster Angriff erhält +2 Würfel.</li>
          <li><strong>Gewaltig (2 Aktionen):</strong> Ein mächtiger Angriff, der +3 Würfel erhält.</li>
          <li><strong>Verschanzen (1 Aktion):</strong> Verdoppelt deinen Schutz bis zur nächsten Runde, du kannst aber nicht mehr ausweichen.</li>
        </ul>

        <h3 className="text-cyan-300 font-bold border-b border-gray-700 pb-1 mt-4 mb-2">Gegnertypen & Fähigkeiten</h3>
        <p className="text-sm text-gray-300 mb-3">
          Achtung! Die Kreaturen des Nexus sind vielfältig und tödlich. Kenne deinen Feind!
        </p>
        <ul className="text-sm text-gray-300 list-disc list-inside space-y-1 mb-3">
          <li><strong>Verseuchter Leichnam:</strong> Seine Klauen können dich mit Krankheit infizieren (Status: <strong>Geschockt</strong>).</li>
          <li><strong>Kultisten-Zelot:</strong> Kann einen mächtigen Angriff über eine Runde <strong>kanalisieren</strong>. Unterbrich ihn!</li>
          <li><strong>Gespenst:</strong> Schwer zu treffen! Hat eine Chance, deinen Angriffen komplett zu <strong>entgehen</strong>.</li>
          <li><strong>Ätzende Ausgeburt:</strong> Spritzt bei Treffern Säure, die deine Rüstung <strong>korrodieren</strong> lässt (-1 Schutz).</li>
          <li><strong>Phasen-Kriecher:</strong> Seine Klingen ignorieren deine Rüstung (<strong>panzerbrechend</strong>) und verursachen <strong>Blutung</strong>.</li>
          <li><strong>Vampir-Adel:</strong> Heilt sich selbst, wenn er dir Schaden zufügt (<strong>Lebensraub</strong>).</li>
        </ul>

        <h3 className="text-cyan-300 font-bold border-b border-gray-700 pb-1 mt-4 mb-2">Elite-Gegner</h3>
        <p className="text-sm text-gray-300 mb-3">
          Diese verstärkten Versionen normaler Monster erkennst du an <strong>Krone und goldenen Eckwinkeln</strong> auf der Karte. Sie sind zäher, treffen härter und verursachen mehr Stress. Dafür lassen sie mit hoher Wahrscheinlichkeit wertvolle <strong>Items</strong> fallen.
        </p>

        <h3 className="text-cyan-300 font-bold border-b border-gray-700 pb-1 mt-4 mb-2">Items & Stress</h3>
        <p className="text-sm text-gray-300 mb-4">
          Items können von <strong>Elite-Monstern</strong> erbeutet werden und kosten <strong>1 Aktion</strong>. Kämpfe gegen das Übernatürliche fordern einen mentalen Tribut (<strong>Stress</strong>). Ist deine Stressleiste voll, erleidest du eine permanente negative Veränderung (Eigenart).
        </p>

        <button
          onClick={onClose}
          className="action-btn w-full mt-4"
        >
          Verstanden
        </button>
      </div>
    </div>
  );
};
