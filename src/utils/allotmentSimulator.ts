import type { WebOptionItem } from '@/utils/webOptionsEngine';

export type ShiftDifficulty = 'easy' | 'moderate' | 'tough';

export interface RankEstimateOptions {
  includeIpe?: boolean;
  shiftDifficulty?: ShiftDifficulty;
}

export interface RankEstimateResult {
  eapcetMarks: number;
  ipeGroupMarks: number;
  includeIpe: boolean;
  shiftDifficulty: ShiftDifficulty;
  normalizedEapcetMarks: number;
  eapcetWeighted: number;
  ipeWeighted: number;
  rawCombinedScore: number;
  normalizedCombinedScore: number;
  estimatedRankLow: number;
  estimatedRankHigh: number;
  midpointRank: number;
  toughShiftRank: number;
  easyShiftRank: number;
  percentileBand: string;
  tierLabel: string;
}

export interface RoundSimulationResult {
  phase: 'Phase 1' | 'Phase 2' | 'Final Phase';
  cutoffFactor: number;
  allotted: WebOptionItem | null;
  status: 'New Allotment' | 'Upgraded' | 'Retained' | 'No Allotment';
  previousPriority?: number;
  missedTopChoices: Array<{
    priority: number;
    collegeShortName: string;
    branchCode: string;
    closingRank: number;
    gap: number;
  }>;
}

const SHIFT_OFFSETS: Record<ShiftDifficulty, number> = {
  easy: -3.5,
  moderate: 0,
  tough: 4.5,
};

// Calibrated AP EAPCET composite score (0–100) -> approximate state rank anchor points
const SCORE_RANK_ANCHORS: Array<[number, number]> = [
  [96, 150],
  [90, 650],
  [84, 1800],
  [78, 4200],
  [72, 8500],
  [65, 16500],
  [58, 29000],
  [50, 49000],
  [42, 78000],
  [34, 115000],
  [25, 158000],
  [10, 210000],
  [0, 240000],
];

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function interpolateRankFromScore(score: number): number {
  const s = clamp(score, 0, 100);
  for (let i = 0; i < SCORE_RANK_ANCHORS.length - 1; i++) {
    const [sHigh, rLow] = SCORE_RANK_ANCHORS[i];
    const [sLow, rHigh] = SCORE_RANK_ANCHORS[i + 1];
    if (s >= sLow && s <= sHigh) {
      const ratio = (sHigh - s) / (sHigh - sLow || 1);
      return Math.round(rLow + ratio * (rHigh - rLow));
    }
  }
  return 240000;
}

function computeCombinedScore(eapcetMarks: number, ipeGroupMarks: number, includeIpe: boolean): {
  eapcetWeighted: number;
  ipeWeighted: number;
  combined: number;
} {
  const safeEapcet = clamp(Number.isFinite(eapcetMarks) ? eapcetMarks : 0, 0, 160);
  const safeIpe = clamp(Number.isFinite(ipeGroupMarks) ? ipeGroupMarks : 0, 0, 600);

  if (!includeIpe) {
    const pct = (safeEapcet / 160) * 100;
    return {
      eapcetWeighted: Number(pct.toFixed(2)),
      ipeWeighted: 0,
      combined: Number(pct.toFixed(2)),
    };
  }

  const eapcetWeighted = (safeEapcet / 160) * 75;
  const ipeWeighted = (safeIpe / 600) * 25;
  return {
    eapcetWeighted: Number(eapcetWeighted.toFixed(2)),
    ipeWeighted: Number(ipeWeighted.toFixed(2)),
    combined: Number((eapcetWeighted + ipeWeighted).toFixed(2)),
  };
}

function getTierInfo(rank: number): { percentileBand: string; tierLabel: string } {
  if (rank <= 2500) return { percentileBand: 'Top 1%', tierLabel: 'Elite Merit (Top Univ / CSE)' };
  if (rank <= 10000) return { percentileBand: 'Top 4%', tierLabel: 'Premier Autonomous Tier' };
  if (rank <= 25000) return { percentileBand: 'Top 10%', tierLabel: 'Strong Merit Tier' };
  if (rank <= 55000) return { percentileBand: 'Top 22%', tierLabel: 'Balanced Regional Tier' };
  if (rank <= 100000) return { percentileBand: 'Top 42%', tierLabel: 'Broad Convenor Scope' };
  return { percentileBand: 'Qualifying Band', tierLabel: 'Wide / Category-B Scope' };
}

/**
 * Estimates AP EAPCET rank from raw marks (/160), IPE MPC group marks (/600),
 * and session difficulty normalization.
 */
export function estimateEapcetRank(
  eapcetMarks: number,
  ipeGroupMarks: number,
  options: RankEstimateOptions = {}
): RankEstimateResult {
  const includeIpe = options.includeIpe ?? true;
  const shiftDifficulty: ShiftDifficulty = options.shiftDifficulty ?? 'moderate';

  const safeEapcet = clamp(Number.isFinite(eapcetMarks) ? eapcetMarks : 0, 0, 160);
  const safeIpe = clamp(Number.isFinite(ipeGroupMarks) ? ipeGroupMarks : 0, 0, 600);

  const raw = computeCombinedScore(safeEapcet, safeIpe, includeIpe);
  const normalizedMarks = clamp(safeEapcet + SHIFT_OFFSETS[shiftDifficulty], 0, 160);
  const normalized = computeCombinedScore(normalizedMarks, safeIpe, includeIpe);

  const midpointRank = interpolateRankFromScore(normalized.combined);
  const spread = Math.max(150, Math.round(midpointRank * 0.14));
  const estimatedRankLow = Math.max(1, midpointRank - spread);
  const estimatedRankHigh = midpointRank + spread;

  const toughScore = computeCombinedScore(clamp(safeEapcet + SHIFT_OFFSETS.tough, 0, 160), safeIpe, includeIpe);
  const easyScore = computeCombinedScore(clamp(safeEapcet + SHIFT_OFFSETS.easy, 0, 160), safeIpe, includeIpe);
  const toughShiftRank = Math.max(1, interpolateRankFromScore(toughScore.combined));
  const easyShiftRank = Math.max(1, interpolateRankFromScore(easyScore.combined));

  const { percentileBand, tierLabel } = getTierInfo(midpointRank);

  return {
    eapcetMarks: safeEapcet,
    ipeGroupMarks: safeIpe,
    includeIpe,
    shiftDifficulty,
    normalizedEapcetMarks: Number(normalizedMarks.toFixed(1)),
    eapcetWeighted: normalized.eapcetWeighted,
    ipeWeighted: normalized.ipeWeighted,
    rawCombinedScore: raw.combined,
    normalizedCombinedScore: normalized.combined,
    estimatedRankLow,
    estimatedRankHigh,
    midpointRank,
    toughShiftRank,
    easyShiftRank,
    percentileBand,
    tierLabel,
  };
}

/**
 * Simulates APSCHE Phase 1 -> Phase 2 -> Final Phase seat allotment
 * by walking the student's ordered Web-Options list top-to-bottom.
 */
export function simulateCounselingRounds(
  options: WebOptionItem[],
  rank: number
): RoundSimulationResult[] {
  const safeRank = Math.max(1, Math.round(rank || 0));
  const phases: Array<{ phase: 'Phase 1' | 'Phase 2' | 'Final Phase'; cutoffFactor: number }> = [
    { phase: 'Phase 1', cutoffFactor: 0.92 },
    { phase: 'Phase 2', cutoffFactor: 0.97 },
    { phase: 'Final Phase', cutoffFactor: 1.0 },
  ];

  let prevAllotted: WebOptionItem | null = null;

  return phases.map(({ phase, cutoffFactor }) => {
    let allotted: WebOptionItem | null = null;
    for (const item of options) {
      const effectiveCutoff = Math.round(item.closingRank * cutoffFactor);
      if (safeRank <= effectiveCutoff) {
        allotted = item;
        break;
      }
    }

    let status: RoundSimulationResult['status'] = 'No Allotment';
    let previousPriority: number | undefined;

    if (allotted) {
      if (!prevAllotted) {
        status = 'New Allotment';
      } else if (allotted.priority < prevAllotted.priority) {
        status = 'Upgraded';
        previousPriority = prevAllotted.priority;
      } else {
        status = 'Retained';
        previousPriority = prevAllotted.priority;
      }
    }

    const upperBound = allotted ? allotted.priority - 1 : options.length;
    const missedTopChoices = options
      .slice(0, Math.min(upperBound, 3))
      .map((item) => ({
        priority: item.priority,
        collegeShortName: item.collegeShortName,
        branchCode: item.branchCode,
        closingRank: Math.round(item.closingRank * cutoffFactor),
        gap: Math.max(1, safeRank - Math.round(item.closingRank * cutoffFactor)),
      }));

    prevAllotted = allotted;

    return {
      phase,
      cutoffFactor,
      allotted,
      status,
      previousPriority,
      missedTopChoices,
    };
  });
}
