import fs from "fs";
import path from "path";

const DATA_FILE = path.join(process.cwd(), "workout_data.json");
const PLAN_VERSION = 2;

const INTENSITY_CONFIG = {
  beginner: {
    sets: { compound: 3, isolation: 3 },
    repRanges: { compound: "8-12", isolation: "10-15" },
    exerciseDelta: -1,
  },
  intermediate: {
    sets: { compound: 4, isolation: 3 },
    repRanges: { compound: "6-10", isolation: "10-15" },
    exerciseDelta: 0,
  },
  advanced: {
    sets: { compound: 4, isolation: 4 },
    repRanges: { compound: "4-8", isolation: "8-12" },
    exerciseDelta: 1,
  },
};

const BASE_TARGETS = {
  push: 6,
  pull: 6,
  legs: 6,
  upper: 6,
  lower: 5,
  full_body: 5,
  cardio_core: 5,
  cardio: 4,
};

const COVERAGE_RULES = {
  push: ["chest", "shoulder", "tricep"],
  pull: ["vertical_pull", "horizontal_pull"],
  legs: ["quad", "hamstring", "calf"],
};

const DAY_META = {
  push: {
    warmup: "5-10 min light cardio + dynamic stretches",
    finisher: "Push-ups to failure (2 sets)",
  },
  pull: {
    warmup: "5-10 min light cardio + band shoulder activation",
    finisher: "Dead hang + row hold superset (2 rounds)",
  },
  legs: {
    warmup: "5-10 min light cardio + hip mobility drills",
    finisher: "Walking lunges burnout (2 sets)",
  },
  upper: {
    warmup: "5-10 min light cardio + band warm-up",
    finisher: "",
  },
  lower: {
    warmup: "5-10 min light cardio + dynamic leg swings",
    finisher: "",
  },
  full_body: {
    warmup: "5-10 min light cardio + dynamic stretches",
    finisher: "",
  },
  cardio_core: {
    warmup: "5 min brisk walk + core activation",
    finisher: "",
  },
  cardio: {
    warmup: "5 min easy pace ramp-up",
    finisher: "",
  },
};

function loadWorkoutData() {
  const raw = fs.readFileSync(DATA_FILE, "utf-8");
  return JSON.parse(raw);
}

function normalizeGoal(goal) {
  return String(goal || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
}

function normalizeIntensity(intensity) {
  const normalized = String(intensity || "intermediate").trim().toLowerCase();
  if (normalized === "beginner" || normalized === "advanced") return normalized;
  return "intermediate";
}

function normalizeEquipment(equipment) {
  return String(equipment || "").trim().toLowerCase();
}

function normalizeSplitName(split) {
  return String(split || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
}

function resolveGoal(goal, data) {
  const normalized = normalizeGoal(goal);
  if (data.weekly_split_rules[normalized]) return normalized;
  return "muscle_gain";
}

function resolveDays(days) {
  const value = Number(days);
  if (Number.isNaN(value)) return 3;
  if (value <= 2) return 2;
  if (value >= 6) return 6;
  return value;
}

function applyEquipmentSubstitution(name, equipment, data) {
  if (equipment !== "home") return name;
  const substitutions = data.equipment_variations.home || {};
  let updated = name;
  for (const [gymName, homeName] of Object.entries(substitutions)) {
    updated = updated.replaceAll(gymName, homeName);
  }
  return updated;
}

function setsRepsForExercise(intensity, movementType) {
  const config = INTENSITY_CONFIG[intensity] || INTENSITY_CONFIG.intermediate;
  const key = movementType === "isolation" ? "isolation" : "compound";
  return {
    sets: config.sets[key],
    reps: config.repRanges[key],
  };
}

function chooseVariant(variants, equipment, rng) {
  const candidates = [...variants];
  if (equipment === "home") {
    const preferred = candidates.find((name) => {
      const lowered = name.toLowerCase();
      return (
        lowered.includes("push-up") ||
        lowered.includes("bodyweight") ||
        lowered.includes("band") ||
        lowered.includes("jump rope") ||
        lowered.includes("running") ||
        lowered.includes("cycling")
      );
    });
    if (preferred) return preferred;
  }
  return candidates[Math.floor(rng.random() * candidates.length)];
}

function getTargetCount(splitKey, intensity) {
  const base = BASE_TARGETS[splitKey] || 5;
  const delta = (INTENSITY_CONFIG[intensity] || INTENSITY_CONFIG.intermediate).exerciseDelta;
  if (splitKey === "cardio" || splitKey === "cardio_core") return base;
  return Math.max(3, base + delta);
}

function buildExerciseEntry(templateItem, intensity, equipment, splitKey, data, rng) {
  const variants = Array.isArray(templateItem.variants) ? templateItem.variants : [];
  if (!variants.length) return null;
  const chosenVariant = chooseVariant(variants, equipment, rng);
  const name = applyEquipmentSubstitution(chosenVariant, equipment, data).trim();
  if (!name) return null;

  const type = templateItem.type || "strength";
  const category = templateItem.category || splitKey;
  const tags = Array.isArray(templateItem.tags) ? templateItem.tags : ["compound"];
  if (type === "cardio") {
    return { name, type: "cardio", category, duration: templateItem.duration || "20-40 min", notes: "", tags };
  }

  const movementType = tags.includes("isolation") ? "isolation" : "compound";
  const { sets, reps } = setsRepsForExercise(intensity, movementType);
  return { name, type: "strength", category, sets, reps, notes: "", tags };
}

function pickRequiredCategories(splitKey, pool, rng) {
  const required = COVERAGE_RULES[splitKey] || [];
  const chosen = [];
  const used = new Set();
  for (const category of required) {
    const matches = pool.filter((item) => item.category === category && !used.has(item.name));
    if (!matches.length) continue;
    const pick = matches[Math.floor(rng.random() * matches.length)];
    chosen.push(pick);
    used.add(pick.name);
  }
  return chosen;
}

function buildPool(splitKey, templateExercises, intensity, equipment, data, rng) {
  const pool = [];
  const seen = new Set();
  for (const templateExercise of templateExercises) {
    const built = buildExerciseEntry(
      templateExercise,
      intensity,
      equipment,
      splitKey,
      data,
      rng
    );
    if (!built || seen.has(built.name)) continue;
    seen.add(built.name);
    pool.push(built);
  }
  // Stable deterministic shuffle for day pool.
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool;
}

function chooseDayExercises(splitKey, templateExercises, intensity, equipment, data, rng, prevDayNames) {
  const pool = buildPool(splitKey, templateExercises, intensity, equipment, data, rng);
  const chosen = pickRequiredCategories(splitKey, pool, rng);
  const chosenNames = new Set(chosen.map((item) => item.name));
  const target = getTargetCount(splitKey, intensity);

  const remaining = pool.filter((item) => !chosenNames.has(item.name));
  const categoryCounts = {};
  for (const exercise of chosen) {
    categoryCounts[exercise.category] = (categoryCounts[exercise.category] || 0) + 1;
  }

  while (chosen.length < target) {
    const filtered = remaining.filter((item) => !chosenNames.has(item.name));
    if (!filtered.length) break;
    filtered.sort((a, b) => {
      const aCount = categoryCounts[a.category] || 0;
      const bCount = categoryCounts[b.category] || 0;
      if (aCount !== bCount) return aCount - bCount;
      const aAdjacent = prevDayNames.has(a.name) ? 1 : 0;
      const bAdjacent = prevDayNames.has(b.name) ? 1 : 0;
      return aAdjacent - bAdjacent;
    });
    const next = filtered[0];
    chosen.push(next);
    chosenNames.add(next.name);
    categoryCounts[next.category] = (categoryCounts[next.category] || 0) + 1;
  }

  if (chosen.length < 3) {
    for (const item of remaining) {
      if (chosenNames.has(item.name)) continue;
      chosen.push(item);
      chosenNames.add(item.name);
      if (chosen.length >= 3) break;
    }
  }

  return chosen.map((exercise, index) => ({ ...exercise, order: index + 1 }));
}

function createDayMeta(splitKey) {
  return DAY_META[splitKey] || { warmup: "5-10 min light cardio + dynamic stretches", finisher: "" };
}

export function generateFullPlan({ goal, days, equipment, seed = 42, intensity = "intermediate" }) {
  const data = loadWorkoutData();
  const resolvedGoal = resolveGoal(goal, data);
  const resolvedDays = resolveDays(days);
  const resolvedEquipment = ["home", "gym"].includes(normalizeEquipment(equipment))
    ? normalizeEquipment(equipment)
    : "home";
  const resolvedIntensity = normalizeIntensity(intensity);

  const split = data.weekly_split_rules[resolvedGoal][String(resolvedDays)];
  const plan = [];
  let prevDayNames = new Set();

  split.forEach((splitDay, idx) => {
    const templateName =
      data.workout_templates[splitDay] && data.workout_templates[splitDay].exercises?.length
        ? splitDay
        : "Full Body";
    const templateExercises = data.workout_templates[templateName]?.exercises || [];
    const rng = new SeededRandom(seed + idx + 1);
    const exercises = chooseDayExercises(
      normalizeSplitName(templateName),
      templateExercises,
      resolvedIntensity,
      resolvedEquipment,
      data,
      rng,
      prevDayNames
    );
    prevDayNames = new Set(exercises.map((exercise) => exercise.name));
    const effectiveSplit = normalizeSplitName(templateName);

    plan.push({
      day: idx + 1,
      split: effectiveSplit,
      exercises,
      meta: createDayMeta(effectiveSplit),
    });
  });

  return {
    input: {
      goal: resolvedGoal,
      days: resolvedDays,
      equipment: resolvedEquipment,
      seed,
      intensity: resolvedIntensity,
    },
    progress: { completedDays: [], missedCount: 0 },
    version: PLAN_VERSION,
    createdAt: Date.now(),
    plan,
  };
}

export function formatExercise(exercise) {
  if (exercise.type === "cardio") return `${exercise.name} — ${exercise.duration}`;
  return `${exercise.name} — ${exercise.sets}x${exercise.reps}`;
}

export function completeDay(plan, dayNumber) {
  return plan.filter((day) => day.day !== dayNumber).map((day, index) => ({ ...day, day: index + 1 }));
}

export function missDay(plan, dayNumber, missedCount = 1) {
  if (!Array.isArray(plan) || !plan.length) return [];
  const index = plan.findIndex((day) => day.day === dayNumber);
  if (index === -1) return plan;

  const updated = plan.map((day) => ({ ...day, exercises: day.exercises.map((exercise) => ({ ...exercise })) }));

  if (missedCount >= 2) {
    for (let i = index; i < updated.length; i += 1) {
      updated[i].split = "full_body";
    }
    return updated.map((day, idx) => ({ ...day, day: idx + 1 }));
  }

  if (index < updated.length - 1) {
    const [missed] = updated.splice(index, 1);
    updated.splice(index + 1, 0, missed);
  }
  return updated.map((day, idx) => ({ ...day, day: idx + 1 }));
}

class SeededRandom {
  constructor(seed) {
    this.state = (seed >>> 0) || 1;
  }

  random() {
    this.state = (1664525 * this.state + 1013904223) >>> 0;
    return this.state / 4294967296;
  }
}

