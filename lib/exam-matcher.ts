import type {
  ExamKey,
  ExamMicroBadge,
  ExamRequirements,
  ExamScoreEntry,
  ExamScoresMap,
  Scholarship,
  StudentProfile,
} from "./types";

export interface ExamFieldDefinition {
  key: ExamKey;
  label: string;
  shortLabel: string;
  placeholder: string;
  min: number;
  max: number;
  step: number;
  unitHint: string;
}

export const EXAM_DEFINITIONS: ExamFieldDefinition[] = [
  {
    key: "ielts",
    label: "IELTS Academic",
    shortLabel: "IELTS",
    placeholder: "e.g., 7.0",
    min: 0,
    max: 9,
    step: 0.5,
    unitHint: "Band 0–9",
  },
  {
    key: "toefl",
    label: "TOEFL iBT",
    shortLabel: "TOEFL",
    placeholder: "e.g., 95",
    min: 0,
    max: 120,
    step: 1,
    unitHint: "0–120",
  },
  {
    key: "det",
    label: "Duolingo (DET)",
    shortLabel: "DET",
    placeholder: "e.g., 120",
    min: 10,
    max: 160,
    step: 5,
    unitHint: "10–160",
  },
  {
    key: "sat",
    label: "SAT",
    shortLabel: "SAT",
    placeholder: "e.g., 1420",
    min: 400,
    max: 1600,
    step: 10,
    unitHint: "400–1600",
  },
  {
    key: "gre",
    label: "GRE General",
    shortLabel: "GRE",
    placeholder: "e.g., 318",
    min: 260,
    max: 340,
    step: 1,
    unitHint: "260–340",
  },
  {
    key: "gmat",
    label: "GMAT",
    shortLabel: "GMAT",
    placeholder: "e.g., 680",
    min: 200,
    max: 805,
    step: 10,
    unitHint: "200–805",
  },
  {
    key: "gate",
    label: "GATE",
    shortLabel: "GATE",
    placeholder: "e.g., 650",
    min: 0,
    max: 1000,
    step: 5,
    unitHint: "Score 0–1000",
  },
  {
    key: "cents_jee",
    label: "CEnT-S / JEE",
    shortLabel: "CEnT-S/JEE",
    placeholder: "e.g., 42 (or %ile)",
    min: 0,
    max: 100,
    step: 1,
    unitHint: "0–100",
  },
];

export const DEFAULT_EXAM_REQUIREMENTS: ExamRequirements = {
  ielts_min: 6.5,
  toefl_min: 90,
  det_min: 115,
  sat_min: null,
  gre_required: false,
  gre_min: null,
  gmat_required: false,
  gmat_min: null,
  gate_accepted: false,
  cents_min: null,
  jee_accepted: false,
  no_exam_or_waiver: false,
  waiver_note: "Check official portal for language waiver eligibility.",
};

function getNumericScore(entry?: ExamScoreEntry): number | null {
  if (!entry || !entry.taken) return null;
  if (typeof entry.score === "number" && Number.isFinite(entry.score)) {
    return entry.score;
  }
  return null;
}

export function hasAnyExamTaken(scores?: ExamScoresMap): boolean {
  if (!scores) return false;
  return Object.values(scores).some((entry) => Boolean(entry?.taken));
}

export function evaluateExamMatch(
  profile: StudentProfile,
  scholarship: Scholarship
) {
  const scores: ExamScoresMap = profile.examScores ?? {};
  const req = scholarship.examRequirements ?? DEFAULT_EXAM_REQUIREMENTS;
  const microBadges: ExamMicroBadge[] = [];

  let passCount = 0;
  let warnCount = 0;
  let belowMinCount = 0;
  let marginBonus = 0;

  // 1. English Language Check (IELTS / TOEFL / DET)
  const needsEnglish =
    req.ielts_min !== null || req.toefl_min !== null || req.det_min !== null;

  if (needsEnglish) {
    const ieltsScore = getNumericScore(scores.ielts);
    const toeflScore = getNumericScore(scores.toefl);
    const detScore = getNumericScore(scores.det);

    if (scores.ielts?.taken) {
      const min = req.ielts_min ?? 6.5;
      if (ieltsScore !== null) {
        if (ieltsScore >= min) {
          passCount++;
          marginBonus += Math.min(6, Math.round((ieltsScore - min) * 4));
          microBadges.push({
            status: "pass",
            text: `✅ IELTS ${ieltsScore} Meets Min ${min}`,
          });
        } else {
          warnCount++;
          belowMinCount++;
          microBadges.push({
            status: "warn",
            text: `⚠️ IELTS ${ieltsScore} Below Min ${min}`,
          });
        }
      } else {
        passCount++;
        microBadges.push({
          status: "info",
          text: `ℹ️ IELTS Taken (Min ${min})`,
        });
      }
    } else if (scores.toefl?.taken) {
      const min = req.toefl_min ?? 85;
      if (toeflScore !== null) {
        if (toeflScore >= min) {
          passCount++;
          marginBonus += Math.min(6, Math.round((toeflScore - min) / 3));
          microBadges.push({
            status: "pass",
            text: `✅ TOEFL ${toeflScore} Meets Min ${min}`,
          });
        } else {
          warnCount++;
          belowMinCount++;
          microBadges.push({
            status: "warn",
            text: `⚠️ TOEFL ${toeflScore} Below Min ${min}`,
          });
        }
      } else {
        passCount++;
        microBadges.push({
          status: "info",
          text: `ℹ️ TOEFL Taken (Min ${min})`,
        });
      }
    } else if (scores.det?.taken && req.det_min !== null) {
      const min = req.det_min;
      if (detScore !== null) {
        if (detScore >= min) {
          passCount++;
          marginBonus += 3;
          microBadges.push({
            status: "pass",
            text: `✅ DET ${detScore} Meets Min ${min}`,
          });
        } else {
          warnCount++;
          belowMinCount++;
          microBadges.push({
            status: "warn",
            text: `⚠️ DET ${detScore} Below Min ${min}`,
          });
        }
      } else {
        passCount++;
        microBadges.push({
          status: "info",
          text: `ℹ️ DET Taken (Min ${min})`,
        });
      }
    } else if (req.no_exam_or_waiver) {
      microBadges.push({
        status: "info",
        text: "✅ MOI / Language Waiver Option",
      });
    } else if (req.ielts_min !== null) {
      warnCount++;
      microBadges.push({
        status: "warn",
        text: `⚠️ Needs IELTS ${req.ielts_min}+`,
      });
    }
  }

  // 2. GRE / GATE Check
  if (req.gre_required) {
    const greScore = getNumericScore(scores.gre);
    const min = req.gre_min ?? 310;
    if (scores.gre?.taken) {
      if (greScore !== null) {
        if (greScore >= min) {
          passCount++;
          marginBonus += Math.min(6, Math.round((greScore - min) / 3));
          microBadges.push({
            status: "pass",
            text: `✅ GRE ${greScore} Meets Min ${min}`,
          });
        } else {
          warnCount++;
          belowMinCount++;
          microBadges.push({
            status: "warn",
            text: `⚠️ GRE ${greScore} Below Min ${min}`,
          });
        }
      } else {
        passCount++;
        microBadges.push({ status: "info", text: "ℹ️ GRE Taken" });
      }
    } else if (req.gate_accepted && scores.gate?.taken) {
      passCount++;
      microBadges.push({
        status: "pass",
        text: `✅ GATE Accepted (${scores.gate.score ?? "Taken"})`,
      });
    } else {
      warnCount++;
      microBadges.push({
        status: "warn",
        text: `⚠️ Needs GRE${req.gre_min ? ` (${req.gre_min}+)` : ""}`,
      });
    }
  } else if (req.gre_min && scores.gre?.taken) {
    const greScore = getNumericScore(scores.gre);
    if (greScore === null || greScore >= req.gre_min) {
      passCount++;
      marginBonus += 4;
      microBadges.push({
        status: "pass",
        text: `✅ GRE ${greScore ?? "Taken"} Boosts Profile`,
      });
    }
  }

  if (req.gate_accepted && !req.gre_required && scores.gate?.taken) {
    passCount++;
    marginBonus += 4;
    microBadges.push({
      status: "pass",
      text: `✅ GATE Accepted (${scores.gate.score ?? "Taken"})`,
    });
  }

  // 3. GMAT Check
  if (req.gmat_required) {
    const gmatScore = getNumericScore(scores.gmat);
    const min = req.gmat_min ?? 650;
    if (scores.gmat?.taken) {
      if (gmatScore !== null && gmatScore < min) {
        warnCount++;
        belowMinCount++;
        microBadges.push({
          status: "warn",
          text: `⚠️ GMAT ${gmatScore} Below Min ${min}`,
        });
      } else {
        passCount++;
        microBadges.push({
          status: "pass",
          text: `✅ GMAT ${gmatScore ?? "Taken"} Meets Min ${min}`,
        });
      }
    } else {
      warnCount++;
      microBadges.push({ status: "warn", text: `⚠️ Needs GMAT (${min}+)` });
    }
  }

  // 4. SAT Check
  if (req.sat_min !== null) {
    const satScore = getNumericScore(scores.sat);
    if (scores.sat?.taken) {
      if (satScore !== null) {
        if (satScore >= req.sat_min) {
          passCount++;
          marginBonus += 5;
          microBadges.push({
            status: "pass",
            text: `✅ SAT ${satScore} Meets Min ${req.sat_min}`,
          });
        } else {
          warnCount++;
          belowMinCount++;
          microBadges.push({
            status: "warn",
            text: `⚠️ SAT ${satScore} Below Min ${req.sat_min}`,
          });
        }
      } else {
        passCount++;
        microBadges.push({ status: "info", text: "ℹ️ SAT Taken" });
      }
    } else {
      warnCount++;
      microBadges.push({
        status: "warn",
        text: `⚠️ Needs SAT (${req.sat_min}+)`,
      });
    }
  }

  // 5. CEnT-S / JEE Check
  if (req.cents_min !== null) {
    const centsScore = getNumericScore(scores.cents_jee);
    if (scores.cents_jee?.taken) {
      if (centsScore !== null) {
        if (centsScore >= req.cents_min) {
          passCount++;
          marginBonus += 5;
          microBadges.push({
            status: "pass",
            text: `✅ CEnT-S ${centsScore} Meets Min ${req.cents_min}`,
          });
        } else {
          warnCount++;
          belowMinCount++;
          microBadges.push({
            status: "warn",
            text: `⚠️ CEnT-S ${centsScore} Below Min ${req.cents_min}`,
          });
        }
      } else {
        passCount++;
        microBadges.push({ status: "info", text: "ℹ️ CEnT-S Taken" });
      }
    } else {
      warnCount++;
      microBadges.push({
        status: "warn",
        text: `⚠️ Needs CEnT-S (${req.cents_min}+)`,
      });
    }
  } else if (req.jee_accepted && scores.cents_jee?.taken) {
    passCount++;
    marginBonus += 4;
    microBadges.push({
      status: "pass",
      text: `✅ JEE / Entrance Score (${scores.cents_jee.score ?? "Taken"})`,
    });
  }

  // 6. No Exam / Waiver Badge
  if (req.no_exam_or_waiver && microBadges.length === 0) {
    microBadges.push({
      status: "info",
      text: "✅ No Exam / Waiver Available",
    });
  }

  // Calculate examScoreDelta for dynamic recalculation in matching-engine
  let examScoreDelta = 0;
  if (belowMinCount > 0) {
    examScoreDelta = -22 * belowMinCount;
  } else if (passCount > 0 && warnCount === 0) {
    examScoreDelta = 12 + marginBonus;
  } else if (passCount > 0 && warnCount > 0) {
    examScoreDelta = 4 - warnCount * 6;
  } else if (warnCount > 0 && hasAnyExamTaken(scores)) {
    examScoreDelta = -10;
  }

  const meetsAllExamRequirements =
    belowMinCount === 0 && (warnCount === 0 || req.no_exam_or_waiver);

  return {
    meetsAllExamRequirements,
    noExamOrWaiver: req.no_exam_or_waiver,
    examScoreDelta,
    microBadges: microBadges.slice(0, 3),
  };
}
