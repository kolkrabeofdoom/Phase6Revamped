import type { Player, EnemyTemplate, Achievement } from '../types/game';

export const getEnemyPool = (): EnemyTemplate[] => [
  {
    id: "leiche",
    name: "Verseuchter Leichnam",
    hp: 8,
    maxHp: 8,
    schutz: 1,
    skill: 3,
    waffe: { name: "Faulige Klauen", schadenspotential: 1, wunden: 1 },
    aktionen: 1,
    svg: `<svg viewBox="0 0 16 16" style="shape-rendering: crispEdges;" xmlns="http://www.w3.org/2000/svg"><g fill="#748c5c"><rect x="4" y="2" width="8" height="7"/><rect x="3" y="4" width="1" height="3"/><rect x="12" y="4" width="1" height="3"/></g><rect x="6" y="4" width="1" height="1" fill="#dc2626"/><rect x="9" y="4" width="1" height="1" fill="#dc2626"/><rect x="6" y="7" width="4" height="1" fill="#4a573a"/><g fill="#57493f"><rect x="4" y="9" width="8" height="5"/><rect x="4" y="14" width="3" height="1"/><rect x="9" y="14" width="3" height="1"/></g><rect x="7" y="10" width="2" height="1" fill="#8d7a6d"/><rect x="5" y="11" width="1" height="1" fill="#dc2626"/><rect x="10" y="12" width="1" height="1" fill="#dc2626"/></svg>`,
    intro: "Ein aufgeblähter Leichnam torkelt auf dich zu, eine ansteckende Aura umgibt ihn.",
    stressValue: '1/2',
    kill_desc: "Die wandelnde Seuche ist beendet.",
    ability: { type: 'on_hit', effect: 'infect', chance: 0.33, status: 'geschockt', value: 1 }
  },
  {
    id: "kultist",
    name: "Kultisten-Zelot",
    hp: 8,
    maxHp: 8,
    schutz: 2,
    skill: 4,
    waffe: { name: "Ritualdolch", schadenspotential: 1, wunden: 1 },
    aktionen: 1,
    svg: `<svg viewBox="0 0 16 16" style="shape-rendering: crispEdges;" xmlns="http://www.w3.org/2000/svg"><g fill="#4a044e"><rect x="4" y="2" width="8" height="12"/><rect x="3" y="3" width="1" height="9"/><rect x="12" y="3" width="1" height="9"/><path d="M4 14h8v1H4z"/></g><rect x="5" y="3" width="6" height="5" fill="#1b121b"/><rect x="6" y="5" width="1" height="1" fill="#fde047"/><rect x="9" y="5" width="1" height="1" fill="#fde047"/><rect x="7" y="10" width="2" height="2" fill="#d49dff"/></svg>`,
    intro: "Der Geruch von Weihrauch und Wahnsinn hängt in der Luft...",
    stressValue: '1/3',
    kill_desc: "Sein Eifer wurde in seinem eigenen Blut ertränkt.",
    ability: { type: 'channel', turns: 1, power_attack_dice: 6 }
  },
  {
    id: "gespenst",
    name: "Gespenst",
    hp: 10,
    maxHp: 10,
    schutz: 0,
    skill: 4,
    waffe: { name: "Eiskalte Berührung", schadenspotential: 2, wunden: 1 },
    aktionen: 1,
    svg: `<svg viewBox="0 0 16 16" style="shape-rendering: crispEdges;" xmlns="http://www.w3.org/2000/svg"><path d="M5 5h6v6H5z" fill="#e0e7ff"/><path d="M6 6h4v4H6z" fill="#ffffff"/><path d="M7 7h1v1H7zM9 7h1v1H9z" fill="#1e293b"/><path d="M5 11h1v1H5zM7 11h2v1H7zM10 11h1v1h-1z" fill="#a5b4fc"/><path d="M4 6h1v4H4zM11 6h1v4h-1z" fill="#c7d2fe"/></svg>`,
    intro: "Eine kalte Präsenz manifestiert sich vor dir.",
    stressValue: '2/4',
    kill_desc: "Die gequälte Seele wurde ins Nichts verbannt.",
    ability: { type: 'passive_dodge', chance: 0.25 }
  },
  {
    id: "ausgeburt",
    name: "Ätzende Ausgeburt",
    hp: 10,
    maxHp: 10,
    schutz: 0,
    skill: 4,
    waffe: { name: "Säure-Pseudopoden", schadenspotential: 2, wunden: 1 },
    aktionen: 1,
    svg: `<svg viewBox="0 0 16 16" style="shape-rendering: crispEdges;" xmlns="http://www.w3.org/2000/svg"><path d="M3 8 C 3 4, 5 3, 8 4 C 11 5, 13 6, 13 9 C 13 12, 11 14, 8 14 C 5 14, 3 11, 3 8 Z" fill="#5b21b6"/><path d="M4 7 C 4 5, 6 5, 8 6 C 10 7, 12 7, 12 9 C 12 11, 10 13, 8 13 C 6 13, 4 10, 4 7 Z" fill="#7c3aed"/><rect x="7" y="7" width="1" height="1" fill="#facc15"/><rect x="10" y="8" width="1" height="1" fill="#facc15"/><rect x="6" y="10" width="1" height="1" fill="#facc15"/><rect x="3" y="11" width="1" height="2" fill="#5b21b6"/><rect x="12" y="11" width="1" height="1" fill="#5b21b6"/></svg>`,
    intro: "Eine blubbernde, amorphe Masse quillt aus einem Riss.",
    stressValue: '1/3',
    kill_desc: "Das unbeschreibliche Grauen ist zu einer stillen Pfütze zerflossen.",
    ability: { type: 'on_hit', effect: 'corrode', chance: 0.5, value: 1, duration: 3 }
  },
  {
    id: "kriecher",
    name: "Phasen-Kriecher",
    hp: 6,
    maxHp: 6,
    schutz: 2,
    skill: 5,
    waffe: { name: "Dimensions-Klinge", schadenspotential: 1, wunden: 1, statusInflict: { type: 'blutend', value: 2 } },
    aktionen: 1,
    svg: `<svg viewBox="0 0 16 16" style="shape-rendering: crispEdges;" xmlns="http://www.w3.org/2000/svg"><path d="M2 14h12v1H2z" fill="#1e293b"/><path d="M3 13h10v1H3z" fill="#334155"/><path d="M4 12h8v1H4z" fill="#475569"/><path d="M5 8h2v4H5zM9 8h2v4H9z" fill="#1e293b"/><path d="M6 5h1v1H6zM9 5h1v1H9z" fill="#f87171"/></svg>`,
    intro: "Etwas huscht knapp außerhalb deines Sichtfeldes. Eine kauernde Gestalt löst sich aus den Schatten!",
    stressValue: '1/3',
    kill_desc: "Der Schatten kann sich nicht mehr verbergen.",
    ability: { type: 'armor_piercing' }
  },
  {
    id: "vampir",
    name: "Vampir-Adel",
    hp: 12,
    maxHp: 12,
    schutz: 1,
    skill: 4,
    waffe: { name: "Vampirbiss", schadenspotential: 1, wunden: 1, statusInflict: { type: 'blutend', value: 1 } },
    aktionen: 2,
    svg: `<svg viewBox="0 0 16 16" style="shape-rendering: crispEdges;" xmlns="http://www.w3.org/2000/svg"><path d="M4 2h8v1H4z" fill="#f1f5f9"/><path d="M3 3h10v1H3z" fill="#94a3b8"/><path d="M4 4h8v7H4z" fill="#e2e8f0"/><path d="M5 5h1v1H5zM10 5h1v1h-1z" fill="#dc2626"/><path d="M4 11h1v2H4zM11 11h1v2h-1z" fill="#475569"/><path d="M5 11h6v1H5z" fill="#1e293b"/><rect x="6" y="9" width="1" height="1" fill="#dc2626"/><rect x="9" y="9" width="1" height="1" fill="#dc2626"/></svg>`,
    intro: "Eine bleiche Gestalt mit hungrigen Augen stürzt sich auf dich, ihre Zähne entblößt!",
    stressValue: '2/3',
    kill_desc: "Der Blutdurst der Kreatur wurde endgültig gestillt.",
    ability: { type: 'lifesteal', amount: 1 }
  }
];

export const getJournalData = () => ({
  level1: [
    { id: 1, title: "14. März", text: "Bruder Alistairs Zirkel ist... verlockend. Sie sprechen von einer tieferen Wahrheit jenseits unserer stumpfen, wissenschaftlichen Realität. Ihre Augen leuchten mit einem fiebrigen Wissen, das ich in den verstaubten Büchern meiner Bibliothek nie fand." },
    { id: 2, title: "28. April", text: "Die Schriften! Unmögliche Geometrien, die den Verstand krümmen. Ich sehe die Muster jetzt überall... Meine Träume sind intensiv, gefüllt mit titanischen Formen im Zwielicht und einem leisen, summenden Gesang." },
    { id: 3, title: "19. Mai", text: "Schlaf ist ein Luxus für die Blinden. Die Welt da draußen ist eine dünne Fassade! Er, der jenseits der Winkel wartet, flüstert mir nun direkt zu. Seine Stimme ist im Sirren der Lampe, im Rauschen meines eigenen Blutes." },
    { id: 4, title: "20. Mai", text: "Bruder Alistair lächelt nur und sagt, ich sei fast bereit, die wahre Form der Dinge zu erkennen. Die anderen Mitglieder des Zirkels meiden meinen Blick. Ihre Angst amüsiert mich." },
    { id: 5, title: "21. Mai", text: "Die Zeit ist eine Illusion. Die Wände meines Zimmers atmen. Ihre Ecken sind nicht mehr rechtwinklig. Sie sind Tore! Das Zeremonienmesser liegt bereit, seine Klinge singt mir das süße Lied der Befreiung. Es ist kein Opfer. Es ist eine Metamorphose." }
  ],
  higherLevels: [
    { id: 6, title: "Unbekanntes Datum", text: "Das Fleisch ist schwach. Ich habe Teile von mir durch glänzendes Metall und summende Kabel ersetzt. Die Schmerzen sind exquisit, ein Beweis für meine Transformation. Ich höre die Harmonien des Nexus jetzt klarer als je zuvor." },
    { id: 7, title: "Eintrag 77", text: "Sie nennen es 'Monster'. Ich nenne sie 'Boten'. Ihre verdrehten Formen sind eine höhere Sprache, ihre Schreie eine Symphonie der Offenbarung. Ich habe heute einem die Hand geschüttelt. Es fühlte sich an wie Zuhause." },
    { id: 8, title: "Reflexion", text: "Die Geometrie dieses Ortes ist falsch, aber nur für ungeschulte Augen. Für mich entfaltet sie sich in perfekter, schrecklicher Harmonie. Die Wände sind nicht aus Stein, sondern aus erstarrten Schreien. Ich habe gelernt, ihnen zuzuhören." },
    { id: 9, title: "Nahrungsaufnahme", text: "Ich ernähre mich nicht mehr von gewöhnlicher Speise. Das rohe, pulsierende Gewebe, das ich von den 'Wächter' schneide, nährt meinen Geist. Jeder Bissen bringt mich der endgültigen Vereinigung näher." },
    { id: 10, title: "Erkenntnis", text: "Die Realität blutet an den Rändern. Farben schmecken, Geräusche haben Textur. Bruder Alistair wäre so stolz. Er war nur ein Vorläufer. Ich am derjenige, der die Tür ganz aufstoßen wird." }
  ]
});

export const getInitialAchievements = (): Record<string, Achievement> => ({
  level_2: { name: "Erste Schritte im Wahnsinn", desc: "Erreiche Ebene 2.", unlocked: false, icon: `<svg viewBox="0 0 16 16"><path d="M7 1v1h1v1h1v10H8V3H7z" fill="#a3a3a3"/><path d="M6 13c-2 0-2-2-2-2s0-2 2-2h4v4z" fill="#a3a3a3"/></svg>` },
  level_5: { name: "Tiefer in den Abgrund", desc: "Erreiche Ebene 5.", unlocked: false, icon: `<svg viewBox="0 0 16 16"><path d="M4 1h8v1H4zM4 3h8v1H4zM4 5h8v1H4zM4 7h8v1H4zM4 9h8v1H4zM4 11h8v1H4zM4 13h8v1H4z" fill="#737373"/></svg>` },
  level_10: { name: "Herz der Finsternis", desc: "Erreiche Ebene 10.", unlocked: false, icon: `<svg viewBox="0 0 16 16"><path d="M8 4c-2 0-4 2-4 4 0 4 4 6 4 6s4-2 4-6c0-2-2-4-4-4z" fill="#171717"/><path d="M8 5c-1 0-3 1-3 3 0 3 3 5 3 5s3-2 3-5c0-2-2-3-3-3z" fill="#dc2626"/></svg>` },
  reborn: { name: "Wiedergeboren", desc: "Starte deine erste Inkarnation.", unlocked: false, icon: `<svg viewBox="0 0 16 16"><path d="M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1zm0 1.5a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11z" fill="#f59e0b"/><path d="M8 4l2.5 3h-2l1 2.5-3-2v-2z" fill="#f59e0b"/></svg>` },
  marked_by_horror: { name: "Gezeichnet", desc: "Erleide deine erste 'Eigenart'.", unlocked: false, icon: `<svg viewBox="0 0 16 16"><path d="M8 8a4 4 0 0 0-4-4 4 4 0 0 0-4 4 4 4 0 0 0 4 4 4 4 0 0 0 4-4zm0 2a2 2 0 1 1 0-4 2 2 0 0 1 0 4z" fill="#8b5cf6" transform="translate(4 4)"/></svg>` },
  unscathed: { name: "Unberührbar", desc: "Gewinne einen Kampf, ohne Schaden zu erleiden.", unlocked: false, icon: `<svg viewBox="0 0 16 16"><path d="M2 2h12v1H3v10H2z" fill="#f0f9ff"/><path d="M3 3h10v10H3z" fill="#e0f2fe"/><path d="M4 4h8v8H4z" fill="#bae6fd"/></svg>` },
  elite_hunter: { name: "Jäger der Jäger", desc: "Besiege deinen ersten Elite-Gegner.", unlocked: false, icon: `<svg viewBox="0 0 16 16"><path d="M4 4h8v5H4z" fill="#f59e0b"/><path d="M6 6h1v1H6zM9 6h1v1H9z" fill="#171717"/><path d="M5 9h6v1H5z" fill="#a16207"/><path d="M6 10h1v1H6zM9 10h1v1H9z" fill="#a16207"/></svg>` },
  overkill: { name: "Overkill", desc: "Besiege einen Gegner mit einem 'Gewaltig'-Angriff.", unlocked: false, icon: `<svg viewBox="0 0 16 16"><path d="M4 6h8v4H4z" fill="#ef4444"/><path d="M3 7h1v2H3zM12 7h1v2h-1z" fill="#ef4444"/><path d="M2 8h1v1H2zM13 8h1v1h-1z" fill="#f87171"/></svg>` },
  ritual_breaker: { name: "Ritualbrecher", desc: "Unterbrich einen kanalisierenden Kultisten.", unlocked: false, icon: `<svg viewBox="0 0 16 16"><path d="M8 2L2 8l6 6 6-6z" fill="#4a044e"/><path d="M8 4L4 8l4 4 4-4z" fill="#d49dff"/><path d="M2 2L14 14" stroke="#f87171" stroke-width="2"/></svg>` },
  exorcist: { name: "Exorzist", desc: "Weiche einem Gespenst aus und besiege es.", unlocked: false, icon: `<svg viewBox="0 0 16 16"><path d="M4 4h8v8H4z" fill="#e0e7ff" /><path d="M5 5h6v6H5z" fill="#ffffff" opacity="0.5"/><path d="M2 2L14 14" stroke="#4ade80" stroke-width="2"/></svg>` },
  exterminator: { name: "Kammerjäger", desc: "Besiege jeden Standard-Gegnertyp.", unlocked: false, icon: `<svg viewBox="0 0 16 16"><path d="M2 2h12v12H2z" fill="#404040"/><path d="M4 4h2v2H4zM7 4h2v2H7zM10 4h2v2h-2zM4 7h2v2H4zM7 7h2v2H7zM10 7h2v2H7zM4 10h2v2H4z" fill="#737373"/><path d="M3 3l10 10" stroke="#4ade80" stroke-width="1"/></svg>` },
  archivist: { name: "Archivar des Grauens", desc: "Finde alle Tagebucheinträge einer Ebene.", unlocked: false, icon: `<svg viewBox="0 0 16 16"><path d="M3 1h10v14H3z" fill="#a16207"/><path d="M4 2h8v12H4z" fill="#fef08a"/><path d="M5 4h6v1H5zM5 6h6v1H5zM5 8h6v1H5z" fill="#ca8a04"/></svg>` },
  lucky_escape: { name: "Glück im Unglück", desc: "Überlebe eine Falle durch Ausweichen.", unlocked: false, icon: `<svg viewBox="0 0 16 16"><path d="M2 7h12v2H2z" fill="#737373"/><path d="M3 2l5 5-5 5zM13 2l-5 5 5 5z" fill="#737373"/><path d="M7 1c0 2-2 2-2 2s-2-0-2-2 2-1 2-1 2-1 2 1z" fill="#4ade80"/></svg>` },
  doomed: { name: "DOOMed", desc: "Benutze einen Cheat-Code (IDDQD oder Konami-Code).", unlocked: false, icon: `<svg viewBox="0 0 16 16"><path d="M4 4h8v6H4z" fill="#fca5a5"/><rect x="6" y="5" width="1" height="2" fill="#171717"/><rect x="9" y="5" width="1" height="2" fill="#171717"/><rect x="6" y="8" width="4" height="1" fill="#171717"/></svg>` },
  wall_hugger: { name: "Wand-Umarmer", desc: "Laufe 50-mal gegen eine Wand.", unlocked: false, icon: `<svg viewBox="0 0 16 16"><path d="M4 1h8v14H4z" fill="#737373"/><path d="M5 2h6v12H5z" fill="#a3a3a3"/><path d="M6 6h1v1H6zM9 9h1v1H9z" fill="#737373"/></svg>` },
});

export const getAmbientEvents = () => [
  { type: 'sound', value: 'scrape' },
  { type: 'sound', value: 'whisper' },
  { type: 'text', value: 'Ein eiskalter Lufthauch streicht dir durchs Haar. Du bist nicht allein.' },
  { type: 'text', value: 'Für einen Moment riecht es nach Ozon und altem Blut.' },
  { type: 'text', value: 'Aus den Augenwinkeln siehst du eine Bewegung... aber da ist nichts.' },
  { type: 'text', value: 'Ein leises Flüstern scheint von den Wänden selbst zu kommen.' }
];

export const getPlayerBase = (): Player => ({
  name: "Agent Falk",
  x: 0,
  y: 0,
  hp: 10,
  maxHp: 10,
  schutz: 3,
  aktionen: 3,
  maxAktionen: 3,
  nahkampfSkill: 5,
  schnelligkeit: 4,
  geschick: 4,
  wahrnehmung: 4,
  logik: 3,
  willenskraft: 4,
  stress: 0,
  maxStress: 10,
  waffe: { name: "Kampfmesser", schadenspotential: 2, wunden: 1 },
  svg: `<svg viewBox="0 0 16 16" style="shape-rendering: crispEdges;" xmlns="http://www.w3.org/2000/svg"><g fill="#7f5539"><rect x="4" y="2" width="8" height="1"/><rect x="3" y="3" width="10" height="1"/></g><rect x="5" y="4" width="6" height="3" fill="#ffdab9"/><rect x="5" y="5" width="1" height="1" fill="#212529"/><rect x="10" y="5" width="1" height="1" fill="#212529"/><g fill="#582f0e"><rect x="3" y="7" width="10" height="7"/><rect x="4" y="14" width="2" height="1"/><rect x="10" y="14" width="2" height="1"/></g><rect x="7" y="8" width="2" height="3" fill="#9c6644"/><rect x="6" y="7" width="4" height="1" fill="#9c6644"/></svg>`,
  eigenart: null,
  vonGrauenErfasst: false,
  bonusWunden: 0,
  blutend: 0,
  geschockt: 0,
  korrodiert: 0,
  consumable: null,
  boostHp: 0,
  isBraced: false
});
