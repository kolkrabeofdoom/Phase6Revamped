import React from 'react';
import type { Enemy } from '../../types/game';
import type { SpriteAnim } from '../../hooks/useCombat';

interface EnemyCardProps {
  enemy: Enemy;
  anim: SpriteAnim;
}

/** Gegnerkarte im Kampf. */
export const EnemyCard: React.FC<EnemyCardProps> = ({ enemy, anim: enemyAnim }) => (
  <div
    id="enemy-card"
    className={`p-3 sm:p-4 flex gap-3 sm:gap-4 items-center sm:items-start pixel-border ${
      enemy.isElite ? 'elite-glow' : ''
    }`}
    style={{
      borderImage: 'none',
      borderColor: '#ef4444',
      boxShadow: 'inset 0 0 0 4px #1f2937, inset 0 0 0 8px #ef4444',
    }}
  >
    <div
      className={`character-image-container w-20 h-20 flex-shrink-0 ${
        enemyAnim === 'attack'
          ? 'sprite-attack-enemy'
          : enemyAnim === 'hit'
          ? 'hit-shake hit-flash'
          : 'sprite-idle'
      }`}
      style={{
        borderImage: 'none',
        borderColor: '#ef4444',
      }}
      dangerouslySetInnerHTML={{ __html: enemy.svg }}
    />
    <div className="flex-grow min-w-0">
      <h2 className="text-lg sm:text-xl font-bold text-white mb-2 font-tech truncate">
        {enemy.name}
      </h2>
      <div className="space-y-2">
        <div>
          <span className="text-xs sm:text-sm text-gray-400 font-tech">BEDROHUNG</span>
          <div className="hp-bar-container">
            {Array.from({ length: enemy.maxHp }).map((_, i) => (
              <div
                key={i}
                className="hp-block hp-block-enemy"
                style={{
                  backgroundColor: i < enemy.hp ? '#ef4444' : 'transparent',
                }}
              />
            ))}
          </div>
        </div>
        <div className="flex justify-between text-xs sm:text-sm font-tech">
          <span>
            <span className="text-gray-400">SCHUTZ:</span>{' '}
            <span className="text-cyan-300">{enemy.schutz}</span>
          </span>
        </div>
        <div className="text-xs sm:text-sm truncate font-tech">
          <span className="text-gray-400">WAFFE:</span>{' '}
          <span className="text-yellow-300">{enemy.waffe.name}</span>
        </div>

        {/* Enemy Status Display */}
        <div className="text-xs sm:text-sm text-yellow-400 h-6 flex items-center gap-2 font-tech font-bold">
          {enemy.isDisarmed && <span>ENTWAFFNET </span>}
          {enemy.isStunned && <span>BETÄUBT </span>}
          {enemy.isChanneling && <span className="animate-pulse">KANALISIERT... </span>}
        </div>
      </div>
    </div>
  </div>
);
