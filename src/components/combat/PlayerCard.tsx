import React from 'react';
import type { Player } from '../../types/game';
import { getAusweichenWert, getEffectiveProtection } from '../../rules/combat';
import type { SpriteAnim } from '../../hooks/useCombat';

interface PlayerCardProps {
  player: Player;
  anim: SpriteAnim;
}

/** Spielerkarte im Kampf: Werte, Zustände, Eigenart. */
export const PlayerCard: React.FC<PlayerCardProps> = ({ player, anim: playerAnim }) => (
  <div
    id="player-card"
    className={`p-3 sm:p-4 flex gap-3 sm:gap-4 items-center sm:items-start pixel-border ${
      player.vonGrauenErfasst ? 'grauen-effect' : ''
    } ${player.blutend > 0 ? 'bleeding-pulse' : ''} ${
      player.geschockt > 0 ? 'shocked-pulse' : ''
    } ${player.godMode ? 'god-mode' : ''}`}
    style={{
      borderImage: 'none',
      borderColor: player.blutend > 0 ? '#ef4444' : player.geschockt > 0 ? '#facc15' : '#3b82f6',
      boxShadow: 'inset 0 0 0 4px #1f2937, inset 0 0 0 8px ' + (player.blutend > 0 ? '#ef4444' : player.geschockt > 0 ? '#facc15' : '#3b82f6'),
    }}
  >
    <div
      className={`character-image-container w-20 h-20 flex-shrink-0 ${
        playerAnim === 'attack'
          ? 'sprite-attack-player'
          : playerAnim === 'hit'
          ? 'hit-shake hit-flash'
          : 'sprite-idle'
      }`}
      style={{
        borderImage: 'none',
        borderColor: '#3b82f6',
      }}
      dangerouslySetInnerHTML={{ __html: player.svg }}
    />
    <div className="flex-grow min-w-0">
      <h2 className="text-lg sm:text-xl font-bold text-white mb-2 font-tech truncate">
        {player.name}
      </h2>
      <div className="space-y-2">
        <div>
          <span className="text-xs sm:text-sm text-gray-400 font-tech">LEBENSPUNKTE</span>
          <div className="hp-bar-container">
            {Array.from({ length: player.maxHp }).map((_, i) => (
              <div
                key={i}
                className={`hp-block ${i < player.hp ? 'hp-block-full' : ''}`}
              />
            ))}
            {player.boostHp > 0 &&
              Array.from({ length: player.boostHp }).map((_, i) => (
                <div key={i} className="hp-block hp-block-boost" />
              ))}
          </div>
        </div>
        <div>
          <span className="text-xs sm:text-sm text-gray-400 font-tech">STRESS</span>
          <div className="hp-bar-container">
            {Array.from({ length: player.maxStress }).map((_, i) => (
              <div
                key={i}
                className={`stress-block ${i < player.stress ? 'stress-block-full' : ''}`}
              />
            ))}
          </div>
        </div>
        <div className="flex justify-between text-xs sm:text-sm font-tech">
          <span>
            <span className="text-gray-400">SCHUTZ:</span>{' '}
            <span className="text-cyan-300">
              {player.korrodiert > 0 ? (
                <span className="text-red-400" title="Korrodiert!">
                  {getEffectiveProtection(player)}
                </span>
              ) : (
                getEffectiveProtection(player)
              )}
            </span>
          </span>
          <span>
            <span className="text-gray-400">AKTIONEN:</span>{' '}
            <span className="text-green-400">
              {player.aktionen}/{player.maxAktionen}
            </span>
          </span>
        </div>
        <div className="flex justify-between text-xs sm:text-sm font-tech">
          <span>
            <span className="text-gray-400">AUSWEICHEN:</span>{' '}
            <span className="text-cyan-300">{getAusweichenWert(player)}</span>
          </span>
        </div>
        <div className="text-xs sm:text-sm truncate font-tech">
          <span className="text-gray-400">WAFFE:</span>{' '}
          <span className="text-yellow-300">{player.waffe.name}</span>
        </div>
        {player.consumable && (
          <div className="flex items-center gap-2 text-xs sm:text-sm font-tech">
            <span className="text-gray-400">ITEM:</span>
            <div
              className="w-5 h-5 flex-shrink-0"
              dangerouslySetInnerHTML={{ __html: player.consumable.svg }}
            />
            <span className="text-yellow-300">{player.consumable.name}</span>
          </div>
        )}

        {/* Status Badges */}
        <div className="flex items-center gap-2 h-6">
          {player.blutend > 0 && (
            <div className="status-icon" title={`Blutend (${player.blutend})`}>
              <svg viewBox="0 0 16 16">
                <path d="M8 1C8 1 5 4 5 7C5 10 8 15 8 15C8 15 11 10 11 7C11 4 8 1 8 1Z" fill="#ef4444" />
              </svg>
            </div>
          )}
          {player.geschockt > 0 && (
            <div className="status-icon" title={`Geschockt (${player.geschockt})`}>
              <svg viewBox="0 0 16 16">
                <path d="M8 0L6 7H11L8 16L10 9H5L8 0Z" fill="#facc15" />
              </svg>
            </div>
          )}
          {player.isBraced && (
            <div className="status-icon" title="Verschanzt">
              <svg viewBox="0 0 16 16">
                <path d="M2 14h12v-1h-1v-2h-1v-2h-1v-2h-1v-1h-4v1h-1v2h-1v2h-1v2h-1z" fill="#94a3b8" />
              </svg>
            </div>
          )}
          {player.korrodiert > 0 && (
            <div className="status-icon" title={`Korrodiert (${player.korrodiert})`}>
              <svg viewBox="0 0 16 16">
                <path d="M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1zm0 2a5 5 0 1 1 0 10A5 5 0 0 1 8 3z" fill="#a3e635" />
                <path d="M6 6h4v1H6z M6 9h4v1H6z" fill="#4d7c0f" />
              </svg>
            </div>
          )}
        </div>

        {player.eigenart && (
          <div className="mt-2 p-2 bg-gray-900/50 border-l-4 border-purple-400 font-tech">
            <h4 className="font-bold text-purple-300 text-sm">{player.eigenart.name}</h4>
            <p className="text-xs text-gray-300">{player.eigenart.description}</p>
          </div>
        )}
      </div>
    </div>
  </div>
);
