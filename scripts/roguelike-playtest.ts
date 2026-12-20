import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {globalInitialize} from '../src/server/globalInitialize';
import {Database} from '../src/server/database/Database';
import {IDatabase} from '../src/server/database/IDatabase';
import {SerializedGame} from '../src/server/SerializedGame';
import {ProfileManager} from '../src/server/roguelike/ProfileManager';
import {
  PlaytestPersona,
  SimulatedRunResult,
  autoInvestProfile,
  simulateSingleRun,
} from '../src/server/roguelike/PlaytestAgent';
import {getLevel} from '../src/common/roguelike/Leveling';
import {getPendingAscensionPoints} from '../src/common/roguelike/Profile';

const NOOP_DATABASE: IDatabase = {
  markFinished: () => Promise.resolve(),
  deleteGameNbrSaves: () => Promise.resolve(),
  getPlayerCount: () => Promise.resolve(0),
  getGame: () => Promise.resolve({} as SerializedGame),
  getGameId: () => Promise.resolve('g'),
  getGameVersion: () => Promise.resolve({} as SerializedGame),
  getGameIds: () => Promise.resolve([]),
  getSaveIds: () => Promise.resolve([]),
  initialize: () => Promise.resolve(),
  saveGameResults: () => {},
  saveGame: () => Promise.resolve(),
  purgeUnfinishedGames: () => Promise.resolve([]),
  compressCompletedGames: () => Promise.resolve(),
  stats: () => Promise.resolve({}),
  storeParticipants: () => Promise.resolve(),
  getParticipants: () => Promise.resolve([]),
  createSession: () => Promise.resolve(),
  deleteSession: () => Promise.resolve(),
  getSessions: () => Promise.resolve([]),
  deleteExpiredSessions: () => Promise.resolve(0),
};
Database.getInstance = () => NOOP_DATABASE;

interface CareerSummary {
  persona: PlaytestPersona;
  runs: SimulatedRunResult[];
  firstWinRun: number | null;
  level6Run: number | null;
  firstAscensionRun: number | null;
  finalLevel: number;
  finalTotalXP: number;
  ascensions: number;
  totalAscPoints: number;
  pendingAscPoints: number;
  unlockedAscNodes: string[];
  stalledRuns: number;
}

function parseArg(name: string, fallback: number): number {
  const idx = process.argv.indexOf(name);
  if (idx >= 0 && process.argv[idx + 1]) {
    const n = Number(process.argv[idx + 1]);
    if (Number.isFinite(n) && n > 0) {
      return n;
    }
  }
  return fallback;
}

function runCareer(persona: PlaytestPersona, numRuns: number, seedBase: number): CareerSummary {
  const pm = ProfileManager.getInstance();
  const profile = pm.createProfile(`Bot-${persona}-${seedBase}`);
  const runs: SimulatedRunResult[] = [];

  let firstWinRun: number | null = null;
  let level6Run: number | null = null;
  let firstAscensionRun: number | null = null;

  for (let i = 0; i < numRuns; i++) {
    const res = simulateSingleRun({
      profileId: profile.id,
      seed: seedBase + i * 7919,
      persona,
    });
    runs.push(res);

    if (res.won && firstWinRun === null) {
      firstWinRun = i + 1;
    }
    if (res.profileLevelAfter >= 6 && level6Run === null) {
      level6Run = i + 1;
    }

    const ascBefore = pm.getProfile(profile.id)?.ascensionCount ?? 0;
    autoInvestProfile(profile.id, persona);
    const ascAfter = pm.getProfile(profile.id)?.ascensionCount ?? 0;
    if (ascAfter > ascBefore && firstAscensionRun === null) {
      firstAscensionRun = i + 1;
    }
    if ((i + 1) % 50 === 0) {
      const pNow = pm.getProfile(profile.id);
      process.stderr.write(
        `[${persona}] run ${i + 1}/${numRuns} | Asc ${pNow?.ascensionCount ?? 0} | AP ${pNow?.ascensionPoints ?? 0} | Nodes ${pNow?.ascensionTree.unlockedNodes.length ?? 0} | Lvl ${getLevel(pNow?.totalXP ?? 0)}\n`,
      );
    }
  }

  const finalProfile = pm.getProfile(profile.id)!;
  return {
    persona,
    runs,
    firstWinRun,
    level6Run,
    firstAscensionRun,
    finalLevel: getLevel(finalProfile.totalXP),
    finalTotalXP: finalProfile.totalXP,
    ascensions: finalProfile.ascensionCount ?? 0,
    totalAscPoints: finalProfile.ascensionPoints ?? 0,
    pendingAscPoints: getPendingAscensionPoints(finalProfile),
    unlockedAscNodes: [...finalProfile.ascensionTree.unlockedNodes],
    stalledRuns: runs.filter((r) => r.stalled).length,
  };
}

function avg(nums: number[]): string {
  if (nums.length === 0) {
    return '0.0';
  }
  return (nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(1);
}

function main(): void {
  const runsPerCareer = parseArg('--runs', 25);
  const careersPerPersona = parseArg('--careers', 2);
  const baseSeed = parseArg('--seed', 42001);

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tm-playtest-'));
  // Point singleton ProfileManager to isolated temp dir
  const pm = new ProfileManager(tempDir);
  (ProfileManager as unknown as {instance: ProfileManager}).instance = pm;

  // Silence noisy console.log from XPCalculator during bulk sim
  const origLog = console.log;
  const origWarn = console.warn;
  console.log = () => {};
  console.warn = () => {};

  try {
    globalInitialize();
    const personas: PlaytestPersona[] = ['terraformer', 'balanced', 'engine'];
    const allCareers: CareerSummary[] = [];

    for (let pIdx = 0; pIdx < personas.length; pIdx++) {
      const persona = personas[pIdx];
      for (let c = 0; c < careersPerPersona; c++) {
        const seed = baseSeed + pIdx * 100000 + c * 10000;
        allCareers.push(runCareer(persona, runsPerCareer, seed));
      }
    }

    console.log = origLog;
    console.warn = origWarn;

    const allRuns = allCareers.flatMap((c) => c.runs);
    const totalWins = allRuns.filter((r) => r.won).length;
    const totalFullTF = allRuns.filter((r) => r.fullTerraformWin).length;
    const totalStalls = allRuns.filter((r) => r.stalled).length;
    const totalMarketBuys = allRuns.reduce((s, r) => s + r.blackMarketBuys, 0);
    const totalEvents = allRuns.reduce((s, r) => s + r.eventsCompleted, 0);
    const totalEditions = allRuns.reduce((s, r) => s + r.cardEditionsCount, 0);
    const hotRuns = allRuns.filter((r) => r.protocolHeat > 0).length;

    console.log(`\n=== ROGUELIKE PLAYTEST REPORT (1x speed | ${allRuns.length} games across ${allCareers.length} careers of ${runsPerCareer} runs each) ===`);
    console.log(`Overall Win Rate: ${((100 * totalWins) / allRuns.length).toFixed(1)}% (${totalWins}/${allRuns.length}, Full TF: ${totalFullTF}), Stalls: ${totalStalls}`);
    console.log(`Overall Avg: TR=${avg(allRuns.map((r) => r.finalTR))}, VP=${avg(allRuns.map((r) => r.finalVP))}, Cards=${avg(allRuns.map((r) => r.cardsPlayed))}, Tiles=${avg(allRuns.map((r) => r.tilesPlaced))}, XP=${avg(allRuns.map((r) => r.xpEarned))}`);
    console.log(`Mechanics Exercised: Events=${totalEvents} (${avg(allRuns.map((r) => r.eventsCompleted))}/run) | MarketBuys=${totalMarketBuys} (${avg(allRuns.map((r) => r.blackMarketBuys))}/run) | CardEditions=${totalEditions} (${avg(allRuns.map((r) => r.cardEditionsCount))}/run) | ProtocolRuns=${hotRuns}/${allRuns.length}`);

    console.log('\n--- By Persona ---');
    for (const persona of personas) {
      const subset = allCareers.filter((c) => c.persona === persona);
      const runs = subset.flatMap((c) => c.runs);
      const wins = runs.filter((r) => r.won).length;
      const firstWins = subset.map((c) => c.firstWinRun).filter((n): n is number => n !== null);
      const lvl6 = subset.map((c) => c.level6Run).filter((n): n is number => n !== null);
      const firstAsc = subset.map((c) => c.firstAscensionRun).filter((n): n is number => n !== null);
      const maxAsc = Math.max(...subset.map((c) => c.ascensions));
      const maxAP = Math.max(...subset.map((c) => c.totalAscPoints));
      const sampleNodes = subset[0]?.unlockedAscNodes ?? [];
      const exps = sampleNodes.filter((id) => ['asc_moon', 'asc_venus', 'asc_colonies', 'asc_turmoil', 'asc_ares', 'asc_pathfinders'].includes(id));
      const bps = sampleNodes.filter((id) => id.startsWith('asc_card_'));
      console.log(
        `  ${persona.padEnd(12)} | Win%=${((100 * wins) / runs.length).toFixed(1).padStart(5)}% | ` +
        `AvgTR=${avg(runs.map((r) => r.finalTR)).padStart(4)} | AvgXP=${avg(runs.map((r) => r.xpEarned)).padStart(6)} | ` +
        `1stWin=${firstWins.length ? avg(firstWins) : 'none'} | Lvl6=${lvl6.length ? avg(lvl6) : 'none'} | ` +
        `1stAsc=${firstAsc.length ? avg(firstAsc) : 'none'} | Ascs=${maxAsc} | AP=${maxAP} | ` +
        `Nodes=${sampleNodes.length} (Exps:${exps.length}, BPs:${bps.length})`,
      );
    }

    console.log('\n--- By Ascension Depth ---');
    const ascBrackets: Array<{label: string; match: (r: SimulatedRunResult) => boolean}> = [
      {label: 'Asc 0 L0-L5', match: (r) => r.ascensionCount === 0 && r.profileLevelBefore <= 5},
      {label: 'Asc 0 L6-L10', match: (r) => r.ascensionCount === 0 && r.profileLevelBefore >= 6 && r.profileLevelBefore <= 10},
      {label: 'Asc 0 L11+', match: (r) => r.ascensionCount === 0 && r.profileLevelBefore >= 11},
      {label: 'Asc 1', match: (r) => r.ascensionCount === 1},
      {label: 'Asc 2', match: (r) => r.ascensionCount === 2},
      {label: 'Asc 3-4', match: (r) => r.ascensionCount >= 3 && r.ascensionCount <= 4},
      {label: 'Asc 5-7', match: (r) => r.ascensionCount >= 5 && r.ascensionCount <= 7},
      {label: 'Asc 8+', match: (r) => r.ascensionCount >= 8},
    ];
    for (const b of ascBrackets) {
      const sub = allRuns.filter(b.match);
      if (sub.length === 0) {
        continue;
      }
      const w = sub.filter((r) => r.won).length;
      console.log(
        `  ${b.label.padEnd(14)} | n=${String(sub.length).padStart(4)} | Win%=${((100 * w) / sub.length).toFixed(1).padStart(5)}% | ` +
        `AvgTR=${avg(sub.map((r) => r.finalTR)).padStart(4)} | AvgGens=${avg(sub.map((r) => r.maxGenerations)).padStart(4)} | ` +
        `AvgXP=${avg(sub.map((r) => r.xpEarned)).padStart(7)} | Heat=${avg(sub.map((r) => r.protocolHeat))} | Mkt=${avg(sub.map((r) => r.blackMarketBuys))} | Eds=${avg(sub.map((r) => r.cardEditionsCount))}`,
      );
    }

    console.log('\n--- By Board ---');
    const byBoard = new Map<string, SimulatedRunResult[]>();
    for (const r of allRuns) {
      const list = byBoard.get(r.board) ?? [];
      list.push(r);
      byBoard.set(r.board, list);
    }
    for (const [board, sub] of [...byBoard.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      const w = sub.filter((r) => r.won).length;
      console.log(
        `  ${board.padEnd(20)} | n=${String(sub.length).padStart(3)} | Win%=${((100 * w) / sub.length).toFixed(1).padStart(5)}% | ` +
        `AvgTR=${avg(sub.map((r) => r.finalTR)).padStart(4)} | AvgXP=${avg(sub.map((r) => r.xpEarned)).padStart(6)}`,
      );
    }

    const relicCounts = new Map<string, {picks: number; wins: number}>();
    for (const r of allRuns) {
      for (const relic of r.chosenRelics) {
        const entry = relicCounts.get(relic) ?? {picks: 0, wins: 0};
        entry.picks++;
        if (r.won) {
          entry.wins++;
        }
        relicCounts.set(relic, entry);
      }
    }
    if (relicCounts.size > 0) {
      console.log('\n--- Top Relics Picked ---');
      for (const [relic, stats] of [...relicCounts.entries()].sort((a, b) => b[1].picks - a[1].picks).slice(0, 12)) {
        console.log(`  ${relic.padEnd(24)} | picks=${String(stats.picks).padStart(3)} | win%=${((100 * stats.wins) / stats.picks).toFixed(1)}%`);
      }
    }
  } finally {
    console.log = origLog;
    console.warn = origWarn;
    fs.rmSync(tempDir, {recursive: true, force: true});
  }
}

main();
