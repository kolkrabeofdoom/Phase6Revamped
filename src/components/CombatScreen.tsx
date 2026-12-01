import React, { useState, useEffect, useRef } from 'react';
import type { Player, Enemy, EnemyTemplate, LogEntry, Weapon, Consumable } from '../types/game';
import { SynthSystem } from '../systems/Synth';
import { SoundToggle } from './SoundToggle';
import { random, randomInt } from '../utils/random';

interface CombatScreenProps {
  initialPlayer: Player;
  initialEnemy: EnemyTemplate;
  monstersLeft: number;
  soundOn: boolean;
  onToggleSound: () => void;
  onOpenHelp: () => void;
  onCombatEnd: (result: 'win' | 'lose', finalPlayer: Player, defeatedEnemy: EnemyTemplate | null) => void;
  onUnlockAchievement: (id: string) => void;
}

interface DamagePopup {
  id: number;
  damage: number;
  target: 'player' | 'enemy';
}

export const CombatScreen: React.FC<CombatScreenProps> = ({
  initialPlayer,
  initialEnemy,
  monstersLeft,
  soundOn,
  onToggleSound,
  onOpenHelp,
  onCombatEnd,
  onUnlockAchievement,
}) => {
  // Combat states
  const [player, setPlayer] = useState<Player>({
    ...initialPlayer,
    hpAtCombatStart: initialPlayer.hp + initialPlayer.boostHp,
  });

  const [enemy, setEnemy] = useState<Enemy>(() => {
    const isElite = initialEnemy.isElite || false;
    let hp = initialEnemy.hp;
    let maxHp = initialEnemy.maxHp;
    if (initialEnemy.name === "Vampir-Adel") {
      // Dynamic HP for vampire based on player's max HP
      hp = initialPlayer.maxHp;
      maxHp = initialPlayer.maxHp;
    }
    return {
      ...initialEnemy,
      hp,
      maxHp,
      isElite,
      isDisarmed: false,
      isStunned: false,
      isChanneling: false,
    };
  });

  const [isPlayerTurn, setIsPlayerTurn] = useState(true);
  const [isReacting, setIsReacting] = useState(false);
  const [pendingAttack, setPendingAttack] = useState<{
    normalHits: number;
    criticalHits: number;
    wunden: number;
  } | null>(null);

  const [aimBonus, setAimBonus] = useState(0);
  const [diceRolls, setDiceRolls] = useState<{ value: number; isExploded: boolean }[]>([]);
  const [combatLogs, setCombatLogs] = useState<LogEntry[]>([]);
  const [damagePopups, setDamagePopups] = useState<DamagePopup[]>([]);
  
  // Animation states
  const [playerAnim, setPlayerAnim] = useState<'idle' | 'attack' | 'hit'>('idle');
  const [enemyAnim, setEnemyAnim] = useState<'idle' | 'attack' | 'hit'>('idle');
  const [shakeContainer, setShakeContainer] = useState(false);
  
  const [turnIndicator, setTurnIndicator] = useState<{
    text: string;
    colorClass: string;
  } | null>(null);

  const pendingAttackResolveRef = useRef<((value: boolean) => void) | null>(null);
  const logContainerRef = useRef<HTMLDivElement | null>(null);
  const synth = SynthSystem.getInstance();

  const playerRef = useRef(player);
  const enemyRef = useRef(enemy);

  useEffect(() => {
    playerRef.current = player;
  }, [player]);

  useEffect(() => {
    enemyRef.current = enemy;
  }, [enemy]);

  useEffect(() => {
    if (enemy.hp <= 0) {
      handleEnemyDefeated();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enemy.hp]);

  useEffect(() => {
    if (player.hp <= 0) {
      handlePlayerDefeat();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player.hp]);

  // Verhindert, dass Intro + Stresstest unter React StrictMode doppelt laufen
  const introDoneRef = useRef(false);
  // Verhindert, dass ein Gegnerzug mehrfach eingeplant wird
  const enemyTurnScheduledRef = useRef(false);

  useEffect(() => {
    if (introDoneRef.current) return;
    introDoneRef.current = true;
    addLog(`<b>${enemy.name}</b> erscheint!`, 'danger');
    addLog(enemy.intro, 'danger');
    
    // Performance stress test on encounter start
    if (enemy.stressValue) {
      setTimeout(() => {
        performStressTest(enemy.stressValue);
      }, 800);
    }
    
    showTurnIndicator("Dein Zug", "turn-player");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTop = 0;
    }
  }, [combatLogs]);

  // General log adder
  function addLog(message: string, type: LogEntry['type']) {
    const newEntry: LogEntry = {
      timestamp: new Date().toISOString(),
      message,
      type,
    };
    setCombatLogs((prev) => [newEntry, ...prev]);

    // Save globally too
    try {
      const logsStr = localStorage.getItem('nexusCombatLog') || '[]';
      const parsed = JSON.parse(logsStr);
      parsed.unshift(newEntry);
      if (parsed.length > 200) parsed.splice(200);
      localStorage.setItem('nexusCombatLog', JSON.stringify(parsed));
    } catch (e) {
      console.error(e);
    }
  }

  function showTurnIndicator(text: string, colorClass: string) {
    setTurnIndicator({ text, colorClass });
    setTimeout(() => {
      setTurnIndicator(null);
    }, 1450);
  }

  // Popup logic
  function triggerDamagePopup(damage: number, target: 'player' | 'enemy') {
    const id = Date.now() + random();
    setDamagePopups((prev) => [...prev, { id, damage, target }]);
    setTimeout(() => {
      setDamagePopups((prev) => prev.filter((p) => p.id !== id));
    }, 1000);
  }

  // Roll dice engine with exploding 6s
  function rollDice(numDice: number): { normalHits: number; criticalHits: number; rolls: { value: number; isExploded: boolean }[] } {
    synth.playSound('dice');
    let normalHits = 0;
    let criticalHits = 0;
    const rolls: { value: number; isExploded: boolean }[] = [];

    for (let i = 0; i < numDice; i++) {
      let rollValue = 0;
      let isFirstRoll = true;
      let currentRoll;
      do {
        currentRoll = randomInt(6) + 1;
        rollValue += currentRoll;
        rolls.push({ value: currentRoll, isExploded: !isFirstRoll });
        isFirstRoll = false;
      } while (currentRoll === 6);

      if (rollValue >= 11) {
        criticalHits++;
      } else if (rollValue >= 5) {
        normalHits++;
      }
    }
    setDiceRolls(rolls);
    return { normalHits, criticalHits, rolls };
  }

  // Perform checks (max roll must be >= target)
  function performCheck(numDice: number, target: number): boolean {
    synth.playSound('dice');
    let maxRoll = 0;
    const rolls: { value: number; isExploded: boolean }[] = [];

    for (let i = 0; i < numDice; i++) {
      let currentRollValue = 0;
      let roll;
      let isFirstInChain = true;
      do {
        roll = randomInt(6) + 1;
        currentRollValue += roll;
        rolls.push({ value: roll, isExploded: !isFirstInChain });
        isFirstInChain = false;
      } while (roll === 6);
      if (currentRollValue > maxRoll) {
        maxRoll = currentRollValue;
      }
    }

    setDiceRolls(rolls);
    const successful = maxRoll >= target;
    addLog(
      `Probe gegen ${target}+: ${successful ? 'Erfolgreich' : 'Gescheitert'} (Max: ${maxRoll})`,
      successful ? 'success' : 'danger'
    );
    return successful;
  }

  // Calculate dodge and defense
  const getAusweichenWert = (p: Player) => Math.ceil((p.schnelligkeit + p.geschick) / 2);

  const getEffectiveProtection = (c: Player | Enemy) => {
    const isPlayer = 'korrodiert' in c;
    const armorDebuff = isPlayer && (c as Player).korrodiert > 0 ? 1 : 0;
    const baseProtection = c.schutz - armorDebuff;
    return 'isBraced' in c && (c as Player).isBraced ? baseProtection * 2 : baseProtection;
  };

  // Stress tests
  function performStressTest(stressValue: string) {
    if (player.vonGrauenErfasst) return;
    addLog('Du blickst in den Abgrund...', 'danger');
    const [successStress, failStress] = stressValue.split('/').map(Number);
    const diceToRoll = player.logik + player.willenskraft;
    const stressTestSuccess = performCheck(diceToRoll, 5);
    addStress(stressTestSuccess ? successStress : failStress);
  }

  function addStress(amount: number) {
    // Aktuellen Zustand lesen und Zufall/Logs/Erfolge AUSSERHALB des State-Updaters
    // ausführen, damit nichts doppelt gewürfelt oder protokolliert wird.
    const prev = playerRef.current;
    if (prev.vonGrauenErfasst) return;
    {
      const newStress = Math.min(prev.maxStress, prev.stress + amount);
      let vonGrauenErfasst: boolean = prev.vonGrauenErfasst;
      let eigenart = prev.eigenart;
      let schnelligkeit = prev.schnelligkeit;
      let geschick = prev.geschick;
      let nahkampfSkill = prev.nahkampfSkill;
      let bonusWunden = prev.bonusWunden;
      let schutz = prev.schutz;
      let maxAktionen = prev.maxAktionen;
      let maxHp = prev.maxHp;
      let hp = prev.hp;

      addLog(`Du erleidest <b>${amount}</b> Stress.`, 'danger');

      if (newStress >= prev.maxStress && !prev.vonGrauenErfasst) {
        vonGrauenErfasst = true;
        onUnlockAchievement('marked_by_horror');
        addLog('<b>VON GRAUEN ERFASST!</b> Dein Verstand bricht.', 'danger');

        // Apply a random Eigenart
        const eigenartenPool = [
          { name: "Paranoia", description: "Du bist übervorsichtig. (+2 Ausweichen, -1 Nahkampfskill)" },
          { name: "Jähzorn", description: "Dein Zorn macht dich stark, aber unvorsichtig. (+1 Wunde bei allen Angriffen, -1 Schutz)" },
          { name: "Rastlosigkeit", description: "Du kannst nicht stillhalten. (+1 Max. Aktion, -2 Lebenspunkte)" }
        ];
        const randomEigenart = eigenartenPool[randomInt(eigenartenPool.length)];
        eigenart = randomEigenart;
        addLog(`Neue Eigenart: <b>${randomEigenart.name}</b>.`, 'danger');

        if (randomEigenart.name === "Paranoia") {
          schnelligkeit += 2;
          geschick += 2;
          nahkampfSkill -= 1;
        } else if (randomEigenart.name === "Jähzorn") {
          bonusWunden = 1;
          schutz -= 1;
        } else if (randomEigenart.name === "Rastlosigkeit") {
          maxAktionen += 1;
          // Laut Eigenart-Beschreibung: -2 Lebenspunkte (vorher wurde doppelt abgezogen)
          maxHp -= 2;
          hp = Math.min(hp, maxHp);
        }
      }

      const changes = {
        stress: newStress,
        vonGrauenErfasst,
        eigenart,
        schnelligkeit,
        geschick,
        nahkampfSkill,
        bonusWunden,
        schutz,
        maxAktionen,
        maxHp,
        hp,
      };
      setPlayer((p) => ({ ...p, ...changes }));
    }
  }

  // Player Actions
  const handlePlayerAttack = () => {
    if (!isPlayerTurn || player.aktionen <= 0) return;

    setPlayer((prev) => ({ ...prev, aktionen: prev.aktionen - 1 }));
    const diceMalus = player.geschockt > 0 ? player.geschockt : 0;
    const diceToRoll = player.nahkampfSkill + player.waffe.schadenspotential + aimBonus - diceMalus;
    const attackType = aimBonus > 0 ? 'gezielten Angriff' : 'Angriff';
    addLog(`Du startest einen ${attackType}.`, 'player');
    setAimBonus(0);
    performPlayerAttack(diceToRoll, false, player.aktionen - 1);
  };

  const performPlayerAttack = (diceToRoll: number, isMighty: boolean, actionsLeft: number) => {
    setPlayerAnim('attack');
    setTimeout(() => setPlayerAnim('idle'), 400);

    const { normalHits, criticalHits } = rollDice(diceToRoll);
    
    // Ghost dodge ability
    if (enemy.ability?.type === 'passive_dodge' && random() < (enemy.ability.chance || 0)) {
      addLog(`<b>${enemy.name}</b> löst sich auf und der Angriff geht ins Leere!`, 'system');
      synth.playSound('miss');
      checkNextAction(actionsLeft);
      return;
    }

    if (criticalHits > 0) {
      synth.playSound('critical_hit');
      setShakeContainer(true);
      setTimeout(() => setShakeContainer(false), 400);
    } else if (normalHits > 0) {
      synth.playSound('hit_player');
    } else {
      synth.playSound('miss');
    }

    addLog(`Würfel: ${normalHits} normal, ${criticalHits} kritisch.`, 'system');
    
    const wundePower = player.waffe.wunden + player.bonusWunden;
    let totalDamage = criticalHits * wundePower;
    const effectiveNormalHits = Math.max(0, normalHits - enemy.schutz);
    totalDamage += effectiveNormalHits * wundePower;

    if (totalDamage > 0) {
      if (isMighty && totalDamage > enemy.hp) {
        onUnlockAchievement('overkill');
      }

      setEnemyAnim('hit');
      triggerDamagePopup(totalDamage, 'enemy');
      setTimeout(() => {
        setEnemyAnim('idle');
      }, 500);

      // Zufall & Seiteneffekte außerhalb des State-Updaters
      const target = enemyRef.current;
      const nextHp = Math.max(0, target.hp - totalDamage);
      if (nextHp > 0 && target.ability?.type === 'on_hit' && random() < (target.ability.chance || 0)) {
        if (target.ability.effect === 'corrode') {
          addLog(`Ätzender Schleim spritzt auf deine Rüstung!`, 'danger');
          const duration = target.ability.duration || 3;
          setPlayer((p) => ({
            ...p,
            korrodiert: Math.max(p.korrodiert, duration),
          }));
          synth.playSound('status_inflict');
        }
      }

      setEnemy((prev) => ({ ...prev, hp: Math.max(0, prev.hp - totalDamage) }));

      addLog(`Treffer! <b>${enemy.name}</b> erleidet <b>${totalDamage}</b> Schaden.`, 'success');
    } else {
      addLog(`Der Angriff wird abgewehrt!`, 'system');
    }

    checkNextAction(actionsLeft);
  };

  const handlePlayerDisarm = () => {
    if (!isPlayerTurn || player.aktionen <= 0) return;
    setPlayer((prev) => ({ ...prev, aktionen: prev.aktionen - 1 }));

    const diceToRoll =
      player.nahkampfSkill - 2 + player.waffe.schadenspotential + aimBonus - (player.geschockt > 0 ? player.geschockt : 0);
    addLog(`Du versuchst zu entwaffnen.`, 'player');
    setAimBonus(0);

    const { normalHits, criticalHits } = rollDice(diceToRoll);
    if (normalHits + criticalHits > enemy.schutz) {
      synth.playSound('hit_player');


      setEnemy((prev) => ({ ...prev, isDisarmed: true }));
      addLog(`Erfolg! <b>${enemy.name}</b> ist entwaffnet.`, 'success');
    } else {
      synth.playSound('miss');
      addLog(`Entwaffnen gescheitert!`, 'system');
    }

    checkNextAction(player.aktionen - 1);
  };

  const handlePlayerMightyAttack = () => {
    if (!isPlayerTurn || player.aktionen < 2 || aimBonus > 0) return;
    setPlayer((prev) => ({ ...prev, aktionen: prev.aktionen - 2 }));

    const diceToRoll =
      player.nahkampfSkill + player.waffe.schadenspotential + 3 - (player.geschockt > 0 ? player.geschockt : 0);
    addLog(`Du holst zu einem gewaltigen Schlag aus!`, 'player');
    performPlayerAttack(diceToRoll, true, player.aktionen - 2);
  };

  const handlePlayerAim = () => {
    if (!isPlayerTurn || player.aktionen <= 0 || aimBonus > 0) return;
    setPlayer((prev) => ({ ...prev, aktionen: prev.aktionen - 1 }));
    setAimBonus(2);
    addLog(`Du zielst... (+2 Würfel).`, 'player');
  };

  const handlePlayerBrace = () => {
    if (!isPlayerTurn || player.aktionen <= 0 || player.isBraced) return;
    setPlayer((prev) => ({ ...prev, aktionen: prev.aktionen - 1, isBraced: true }));
    addLog('Du verschanzt dich! Dein Schutz ist bis zur nächsten Runde verdoppelt.', 'player');
    checkNextAction(player.aktionen - 1);
  };

  const handleUseConsumable = () => {
    if (!isPlayerTurn || player.aktionen <= 0 || !player.consumable) return;
    setPlayer((prev) => ({ ...prev, aktionen: prev.aktionen - 1 }));

    const item = player.consumable;
    addLog(`Du benutzt <b>${item.name}</b>.`, 'player');

    if (item.id === 'adrenaline') {
      synth.playSound('use_adrenaline');
      setPlayer((prev) => ({
        ...prev,
        boostHp: prev.boostHp + 5,
        consumable: null,
      }));
      addLog('Ein Schuss Adrenalin! Du erhältst temporäre Lebenspunkte.', 'success');
    } else if (item.id === 'stun_grenade') {
      synth.playSound('use_stun_grenade');
      const target = enemyRef.current;
      if (target.isChanneling) {
        addLog(`Das Ritual von <b>${target.name}</b> wird unterbrochen!`, 'success');
        if (target.id === 'kultist') {
          onUnlockAchievement('ritual_breaker');
        }
      }
      setEnemy((prev) => ({ ...prev, isStunned: true, isChanneling: false }));
      setPlayer((prev) => ({ ...prev, consumable: null }));
      addLog(`Ein greller Blitz! <b>${enemy.name}</b> ist für eine Runde betäubt.`, 'success');
    }

    checkNextAction(player.aktionen - 1);
  };

  const handleEndTurn = () => {
    if (!isPlayerTurn) return;
    addLog(`Du beendest deine Runde.`, 'system');
    scheduleEnemyTurn(0);
  };

  // Checks actions left, auto-ends turn if 0
  const checkNextAction = (actionsLeft: number) => {
    if (playerRef.current.hp > 0 && actionsLeft <= 0) {
      scheduleEnemyTurn(500);
    }
  };

  // Plant den Gegnerzug genau einmal ein
  const scheduleEnemyTurn = (delay: number) => {
    if (enemyTurnScheduledRef.current) return;
    enemyTurnScheduledRef.current = true;
    setTimeout(() => {
      setIsPlayerTurn(false);
      showTurnIndicator("Gegner am Zug", "turn-enemy");
      setTimeout(() => handleEnemyTurn(), 1500);
    }, delay);
  };

  // Enemy Turn Implementation
  const handleEnemyTurn = async () => {
    const currentEnemyState = enemyRef.current;
    const currentPlayerState = playerRef.current;

    if (currentEnemyState.hp <= 0 || currentPlayerState.hp <= 0) return;

    if (currentEnemyState.isStunned) {
      addLog(`<b>${currentEnemyState.name}</b> ist betäubt!`, 'system');
      setEnemy((prev) => ({ ...prev, isStunned: false }));
      setTimeout(() => startPlayerTurn(), 1000);
      return;
    }

    if (currentEnemyState.isChanneling) {
      addLog(`<b>${currentEnemyState.name}</b> entfesselt die kanalisierte Energie!`, 'danger');
      setEnemy((prev) => ({ ...prev, isChanneling: false }));

      const diceToRoll = currentEnemyState.ability?.power_attack_dice || 6;
      const { normalHits, criticalHits } = rollDice(diceToRoll);
      addLog(`<b>${currentEnemyState.name}</b> greift mächtig an! (${normalHits} normal, ${criticalHits} kritisch)`, 'enemy');

      const hitSuccess = await promptPlayerReaction(normalHits, criticalHits, currentEnemyState.waffe.wunden + 1);
      if (hitSuccess) {
        // Wait and start player turn
        setTimeout(() => startPlayerTurn(), 1000);
      }
      return;
    }

    // Ritual initiation chance
    if (currentEnemyState.ability?.type === 'channel' && !currentEnemyState.isChanneling && random() < 0.4) {
      addLog(`<b>${currentEnemyState.name}</b> beginnt ein finsteres Ritual...`, 'danger');
      setEnemy((prev) => ({ ...prev, isChanneling: true }));
      setTimeout(() => startPlayerTurn(), 1000);
      return;
    }

    // Basic attacking (multiple actions support like Vampire)
    const enemyActions = currentEnemyState.aktionen || 1;
    for (let i = 0; i < enemyActions; i++) {
      // Fetch latest states inside loop
      const innerEnemy = enemyRef.current;
      const innerPlayer = playerRef.current;

      if (innerPlayer.hp <= 0 || innerEnemy.hp <= 0) break;

      addLog(`<b>${innerEnemy.name}</b> Aktion ${i + 1}/${enemyActions}`, 'enemy');

      let diceToRoll = innerEnemy.skill;
      let wunden = innerEnemy.waffe.wunden;

      if (innerEnemy.isDisarmed) {
        wunden = 1;
        setEnemy((prev) => ({ ...prev, isDisarmed: false }));
        addLog(`<b>${innerEnemy.name}</b> ist entwaffnet und greift schwach an!`, 'enemy');
      } else {
        diceToRoll += innerEnemy.waffe.schadenspotential;
      }

      setEnemyAnim('attack');
      setTimeout(() => setEnemyAnim('idle'), 400);

      const { normalHits, criticalHits } = rollDice(diceToRoll);
      addLog(`<b>${innerEnemy.name}</b> greift an! (${normalHits} normal, ${criticalHits} kritisch)`, 'enemy');

      const totalHits = normalHits + criticalHits;
      if (totalHits > 0) {
        await promptPlayerReaction(normalHits, criticalHits, wunden);
      } else {
        synth.playSound('miss');
        addLog(`Der Angriff verfehlt!`, 'system');
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }

    // Double check that player and enemy are alive
    const finalPlayer = playerRef.current;
    const finalEnemy = enemyRef.current;

    if (finalPlayer.hp > 0 && finalEnemy.hp > 0) {
      setTimeout(() => startPlayerTurn(), 1000);
    }
  };

  const promptPlayerReaction = (normalHits: number, criticalHits: number, wunden: number): Promise<boolean> => {
    setIsReacting(true);
    setPendingAttack({ normalHits, criticalHits, wunden });
    addLog(`Gefahr! <b>${normalHits + criticalHits}</b> Treffer! Reagieren?`, 'danger');

    return new Promise((resolve) => {
      pendingAttackResolveRef.current = resolve;
    });
  };

  const handleResolveReaction = (isDodging: boolean) => {
    if (!pendingAttack || !pendingAttackResolveRef.current) return;
    const { normalHits, criticalHits, wunden } = pendingAttack;
    const resolve = pendingAttackResolveRef.current;
    
    setIsReacting(false);
    setPendingAttack(null);
    pendingAttackResolveRef.current = null;

    if (isDodging && !player.isBraced) {
      addLog(`Du versuchst auszuweichen...`, 'player');
      setPlayer((prev) => ({ ...prev, hasReacted: true }));
      
      const dodgeTarget = 5 + (normalHits + criticalHits);
      const dodgeSuccess = performCheck(getAusweichenWert(player), dodgeTarget);

      if (dodgeSuccess) {
        addLog('Erfolgreich ausgewichen!', 'success');
        if (enemy.id === 'gespenst') {
          onUnlockAchievement('exorcist');
        }

        // Dodge Counter Attack!
        addLog('Du nutzt die Gelegenheit für einen Gegenangriff!', 'player');
        const counterDice = Math.ceil(player.nahkampfSkill / 2) + player.waffe.schadenspotential;
        const { normalHits: counterNormal, criticalHits: counterCritical } = rollDice(counterDice);

        const counterWunde = player.waffe.wunden + player.bonusWunden;
        let counterDamage = counterCritical * counterWunde;
        const effectiveCounterNormal = Math.max(0, counterNormal - enemy.schutz);
        counterDamage += effectiveCounterNormal * counterWunde;

        if (counterDamage > 0) {
          if (counterCritical > 0) {
            synth.playSound('critical_hit');
          } else {
            synth.playSound('hit_player');
          }

          setEnemyAnim('hit');
          triggerDamagePopup(counterDamage, 'enemy');
          setTimeout(() => {
            setEnemyAnim('idle');
          }, 500);

          setEnemy((prev) => {
            const nextHp = Math.max(0, prev.hp - counterDamage);
            return { ...prev, hp: nextHp };
          });

          addLog(`Dein Gegenangriff trifft! <b>${enemy.name}</b> erleidet <b>${counterDamage}</b> Schaden.`, 'success');
        } else {
          synth.playSound('miss');
          addLog('Dein Gegenangriff wird abgewehrt.', 'system');
        }

        setTimeout(() => {
          resolve(true);
        }, 2000);
        return;
      } else {
        addLog('Ausweichen fehlgeschlagen!', 'danger');
      }
    }

    // Take Hit
    if (criticalHits > 0) {
      synth.playSound('critical_hit');
      setShakeContainer(true);
      setTimeout(() => setShakeContainer(false), 400);
    } else {
      synth.playSound('hit_enemy');
    }

    let finalProtection = getEffectiveProtection(player);
    if (enemy.ability?.type === 'armor_piercing') {
      addLog(`Der Angriff des <b>${enemy.name}</b> durchdringt deine Rüstung!`, 'danger');
      finalProtection = 0;
    }

    if (player.isBraced) {
      addLog(`Deine verschanzte Position absorbiert einen Teil des Angriffs!`, 'player');
    }

    let totalDamage = criticalHits * wunden;
    const effectiveNormalHits = Math.max(0, normalHits - finalProtection);
    totalDamage += effectiveNormalHits * wunden;

    if (totalDamage > 0) {
      setPlayerAnim('hit');
      triggerDamagePopup(totalDamage, 'player');
      setTimeout(() => {
        setPlayerAnim('idle');
      }, 500);

      // Zustand lesen, Zufall/Logs/Sounds außerhalb des State-Updaters ausführen
      {
        const prev = playerRef.current;
        let remainingDamage = totalDamage;
        let boostHp = prev.boostHp;
        let hp = prev.hp;

        if (boostHp > 0) {
          const damageToBoostHp = Math.min(remainingDamage, boostHp);
          boostHp -= damageToBoostHp;
          remainingDamage -= damageToBoostHp;
        }
        hp = Math.max(0, hp - remainingDamage);

        // Apply on hit abilities
        let blutend = prev.blutend;
        let geschockt = prev.geschockt;
        let korrodiert = prev.korrodiert;

        if (hp > 0 && enemy.ability?.type === 'on_hit' && random() < (enemy.ability.chance || 0)) {
          const ability = enemy.ability;
          if (ability.effect === 'infect') {
            addLog(`Die Berührung von <b>${enemy.name}</b> schwächt dich!`, 'danger');
            if (ability.status === 'geschockt') {
              geschockt += ability.value || 1;
            }
            synth.playSound('status_inflict');
          }
        }

        // Weapon Status inflict
        const status = enemy.waffe.statusInflict;
        if (hp > 0 && status) {
          synth.playSound('status_inflict');
          if (status.type === 'blutend') {
            blutend += status.value;
          } else if (status.type === 'geschockt') {
            geschockt += status.value;
          } else if (status.type === 'korrodiert') {
            korrodiert += status.value;
          }
          addLog(`Du bist nun <b>${status.type.toUpperCase()}!</b>`, 'danger');
        }

        setPlayer((p) => ({
          ...p,
          hp,
          boostHp,
          blutend,
          geschockt,
          korrodiert,
        }));
      }

      addLog(`Du erleidest <b>${totalDamage}</b> Schaden.`, 'danger');

      // Lifesteal
      if (enemy.ability?.type === 'lifesteal') {
        const healAmt = enemy.ability.amount || 1;
        setEnemy((prev) => ({
          ...prev,
          hp: Math.min(prev.maxHp, prev.hp + healAmt),
        }));
        addLog(`<b>${enemy.name}</b> heilt sich um <b>${healAmt}</b> Leben!`, 'enemy');
      }
    } else {
      addLog(`Deine Rüstung blockt den Angriff!`, 'system');
    }

    setTimeout(() => {
      resolve(true);
    }, 1500);
  };

  const startPlayerTurn = () => {
    enemyTurnScheduledRef.current = false;
    showTurnIndicator("Dein Zug", "turn-player");
    setAimBonus(0);

    const prev = playerRef.current;
    let hp = prev.hp;
    let boostHp = prev.boostHp;
    let blutend = prev.blutend;
    let geschockt = prev.geschockt;
    let korrodiert = prev.korrodiert;
    const hasReacted = prev.hasReacted;

    if (blutend > 0) {
      synth.playSound('status_bleed');
      addLog(`Du verlierst <b>1</b> Leben durch Blutung.`, 'danger');
      triggerDamagePopup(1, 'player');

      if (boostHp > 0) {
        boostHp -= 1;
      } else {
        hp = Math.max(0, hp - 1);
      }
      blutend--;

      if (hp <= 0) {
        setPlayer((p) => ({ ...p, hp, boostHp, blutend }));
        return;
      }
    }

    if (geschockt > 0) {
      synth.playSound('status_shock');
      geschockt--;
    }

    if (korrodiert > 0) {
      addLog(`Deine Rüstung ist korrodiert!`, 'danger');
      korrodiert--;
    }

    const actionsToSet = prev.maxAktionen - (hasReacted ? 1 : 0);
    addLog(`Du bist am Zug.`, 'system');
    setIsPlayerTurn(true);

    setPlayer((p) => ({
      ...p,
      hp,
      boostHp,
      blutend,
      geschockt,
      korrodiert,
      isBraced: false, // Reset brace on turn start
      aktionen: actionsToSet,
      hasReacted: false,
    }));
  };

  // Winning and Losing Cleanups
  function handleEnemyDefeated() {
    addLog(`<b>${enemy.name}</b> wurde besiegt!`, 'success');
    
    // Checks for achievements
    if (player.hp + player.boostHp >= (player.hpAtCombatStart || player.maxHp)) {
      onUnlockAchievement('unscathed');
    }
    if (enemy.isElite) {
      onUnlockAchievement('elite_hunter');
    }

    const finalPlayer = { ...player };

    // Elite loot chance (consumable)
    if (enemy.isElite && !player.consumable) {
      if (random() < 0.75) {
        synth.playSound('loot');
        const consumablePool: Consumable[] = [
          {
            id: 'adrenaline',
            name: 'Adrenalinspritze',
            svg: `<svg viewBox="0 0 16 16" style="shape-rendering: crispEdges;" xmlns="http://www.w3.org/2000/svg"><g fill="#a78bfa"><rect x="6" y="10" width="4" height="5"/><rect x="5" y="8" width="6" height="2"/><rect x="7" y="7" width="2" height="1"/></g><rect x="7" y="1" width="2" height="6" fill="#7c3aed"/><rect x="6" y="2" width="1" height="1" fill="#c4b5fd"/><rect x="9" y="4" width="1" height="1" fill="#c4b5fd"/></svg>`
          },
          {
            id: 'stun_grenade',
            name: 'Blendgranate',
            svg: `<svg viewBox="0 0 16 16" style="shape-rendering: crispEdges;" xmlns="http://www.w3.org/2000/svg"><rect x="5" y="4" width="6" height="9" fill="#facc15"/><rect x="6" y="2" width="4" height="2" fill="#a1a1aa"/><rect x="7" y="1" width="2" height="1" fill="#71717a"/><rect x="4" y="5" width="8" height="1" fill="#eab308"/><rect x="4" y="7" width="8" height="1" fill="#eab308"/><rect x="4" y="9" width="8" height="1" fill="#eab308"/><rect x="4" y="11" width="8" height="1" fill="#eab308"/></svg>`
          }
        ];
        const newConsumable = consumablePool[randomInt(consumablePool.length)];
        finalPlayer.consumable = newConsumable;
        addLog(`Das Elite-Monster hinterlässt: <b>${newConsumable.name}</b>!`, 'loot');
      }
    }

    // Weapon loot chance (25%)
    if (random() < 0.25) {
      synth.playSound('loot');
      const weaponLootPool: Weapon[] = [
        { name: 'Machete', schadenspotential: 3, wunden: 1 },
        { name: 'Feuerwehraxt', schadenspotential: 3, wunden: 1 },
        { name: 'Streitkolben', schadenspotential: 3, wunden: 1 },
        { name: 'Brechstange', schadenspotential: 1, wunden: 1 },
      ];
      let newWeapon;
      do {
        newWeapon = weaponLootPool[randomInt(weaponLootPool.length)];
      } while (newWeapon.name === player.waffe.name);
      
      finalPlayer.waffe = newWeapon;
      addLog(
        `Neue Waffe gefunden: <b>${newWeapon.name}</b>! (SP: ${newWeapon.schadenspotential}, Wunden: ${newWeapon.wunden})`,
        'loot'
      );
    }

    setTimeout(() => {
      onCombatEnd('win', finalPlayer, enemy);
    }, 1500);
  }

  function handlePlayerDefeat() {
    addLog('Mission gescheitert.', 'danger');
    setIsPlayerTurn(false);
    setTimeout(() => {
      onCombatEnd('lose', player, null);
    }, 2000);
  }

  return (
    <div
      id="game-container"
      className={`w-full max-w-4xl mx-auto shadow-2xl pixel-border block relative ${
        shakeContainer ? 'critical-shake' : ''
      }`}
    >
      {turnIndicator && (
        <div id="turn-indicator" className="block">
          <h2 id="turn-indicator-text" className={turnIndicator.colorClass}>
            {turnIndicator.text}
          </h2>
        </div>
      )}

      {/* Render Popups */}
      {damagePopups.map((popup) => {
        const style = popup.target === 'player'
          ? { left: '10%', top: '30%' }
          : { right: '10%', top: '30%' };
        return (
          <div
            key={popup.id}
            className="damage-popup absolute z-50"
            style={style}
          >
            -{popup.damage}
          </div>
        );
      })}

      <header className="text-center mb-4 sm:mb-6 relative select-none">
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-cyan-400 tracking-wider font-tech">
          KAMPFMODUS
        </h1>
        <div className="flex justify-center items-center gap-4 mt-2">
          <p className="text-cyan-400 text-base sm:text-lg font-tech">
            MONSTER ÜBRIG: {monstersLeft}
          </p>
        </div>
        <div className="absolute top-0 right-0 flex gap-2">
          <button
            onClick={onOpenHelp}
            className="sound-toggle-btn border-cyan-400"
            title="Spielanleitung"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-cyan-300">
              <circle cx="12" cy="12" r="10" />
              <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
          </button>
          <SoundToggle soundOn={soundOn} onToggle={onToggleSound} />
        </div>
      </header>

      <main>
        <div id="combat-screen" className="block select-none">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 mb-4">
            
            {/* Player Card */}
            <div
              id="player-card"
              className={`p-3 sm:p-4 flex gap-3 sm:gap-4 items-center sm:items-start pixel-border ${
                player.vonGrauenErfasst ? 'grauen-effect' : ''
              } ${player.blutend > 0 ? 'bleeding-pulse' : ''} ${
                player.geschockt > 0 ? 'shocked-pulse' : ''
              }`}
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

            {/* Enemy Card */}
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
          </div>

          {/* Dice display */}
          <div className="pixel-border mb-4 min-h-[70px]">
            <h3 className="text-cyan-400 mb-2 text-sm sm:text-base font-tech">WÜRFELERGEBNIS</h3>
            <div id="dice-display" className="dice-container">
              {diceRolls.map((roll, idx) => (
                <div
                  key={idx}
                  className={`dice ${roll.value >= 5 ? 'dice-success' : ''} ${
                    roll.isExploded ? 'dice-exploded' : ''
                  }`}
                >
                  {roll.value}
                </div>
              ))}
            </div>
          </div>

          {/* Actions panel */}
          <div className="pixel-border p-3 sm:p-4 mb-4 sm:mb-6">
            <h3 className="text-center font-bold mb-3 font-tech text-white">
              {isReacting ? 'REAGIEREN' : 'AKTIONEN WÄHLEN'}
            </h3>
            
            <div className="flex flex-wrap gap-2 sm:gap-4 justify-center">
              {isReacting ? (
                <>
                  <button
                    onClick={() => handleResolveReaction(true)}
                    className="action-btn"
                    disabled={player.isBraced}
                    title={player.isBraced ? 'Im verschanzten Zustand kein Ausweichen möglich!' : 'Versuche auszuweichen'}
                  >
                    Ausweichen
                  </button>
                  <button
                    onClick={() => handleResolveReaction(false)}
                    className="action-btn"
                  >
                    Treffer einstecken
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={handlePlayerAttack}
                    className="action-btn"
                    disabled={!isPlayerTurn || player.aktionen < 1}
                  >
                    Angriff (1)
                  </button>
                  <button
                    onClick={handlePlayerBrace}
                    className="action-btn"
                    disabled={!isPlayerTurn || player.aktionen < 1 || player.isBraced}
                  >
                    Verschanzen (1)
                  </button>
                  <button
                    onClick={handlePlayerDisarm}
                    className="action-btn"
                    disabled={!isPlayerTurn || player.aktionen < 1}
                  >
                    Entwaffnen (1)
                  </button>
                  <button
                    onClick={handlePlayerAim}
                    className="action-btn"
                    disabled={!isPlayerTurn || player.aktionen < 1 || aimBonus > 0}
                  >
                    Zielen (1)
                  </button>
                  <button
                    onClick={handlePlayerMightyAttack}
                    className="action-btn"
                    disabled={!isPlayerTurn || player.aktionen < 2 || aimBonus > 0}
                  >
                    Gewaltig (2)
                  </button>
                  {player.consumable && (
                    <button
                      onClick={handleUseConsumable}
                      className="action-btn"
                      disabled={!isPlayerTurn || player.aktionen < 1}
                    >
                      Item (1)
                    </button>
                  )}
                  <button
                    onClick={handleEndTurn}
                    className="action-btn"
                    disabled={!isPlayerTurn}
                  >
                    Beenden
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Combat Log */}
          <div className="pixel-border p-3 sm:p-4 h-48 sm:h-56 overflow-y-auto">
            <h3 className="text-cyan-400 mb-2 text-sm sm:text-base font-tech">KAMPFPROTOKOLL</h3>
            <div ref={logContainerRef} className="space-y-1 font-mono text-sm max-h-[160px] overflow-y-auto">
              {combatLogs.map((log, idx) => (
                <div
                  key={idx}
                  className={`log-entry log-${log.type}`}
                  dangerouslySetInnerHTML={{ __html: log.message }}
                />
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
