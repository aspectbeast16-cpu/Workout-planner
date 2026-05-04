import Link from "next/link";
import { useEffect, useState } from "react";
import { missDay } from "../lib/planAdjustments";

const CURRENT_PLAN_KEY = "savedWorkoutPlan";
const HISTORY_KEY = "workoutPlanHistory";
const MAX_HISTORY = 10;
const SCROLL_KEY = "resultScrollY";

function renderExerciseLine(exercise) {
  if (exercise.type === "cardio") {
    return `${exercise.name} — ${exercise.duration}`;
  }
  return `${exercise.name} — ${exercise.sets}x${exercise.reps}`;
}

function prettySplit(split) {
  return split.replaceAll("_", " ").replace(/\b\w/g, (char) => char.toUpperCase());
}

function serializePlanState(result, completedDays, missedCount) {
  return {
    result,
    completedDays,
    missedCount,
    timestamp: Date.now(),
  };
}

function loadSavedPlanState() {
  try {
    return JSON.parse(localStorage.getItem(CURRENT_PLAN_KEY) || "null");
  } catch (_error) {
    return null;
  }
}

function normalizeSavedState(saved) {
  if (!saved) return null;
  if (saved.result?.version >= 2) return saved;
  if (saved.version >= 2 && saved.plan) {
    return {
      result: {
        ...saved,
        progress: saved.progress || { completedDays: [], missedCount: 0 },
      },
      completedDays: saved.progress?.completedDays || [],
      missedCount: saved.progress?.missedCount || 0,
      timestamp: saved.createdAt || Date.now(),
    };
  }
  if (saved.plan && saved.input) {
    return {
      result: {
        ...saved,
        progress: { completedDays: [], missedCount: 0 },
        version: 2,
        createdAt: Date.now(),
      },
      completedDays: [],
      missedCount: 0,
      timestamp: Date.now(),
    };
  }
  return null;
}

function saveCurrentState(state) {
  localStorage.setItem(CURRENT_PLAN_KEY, JSON.stringify(state));
}

function pushHistoryEntry(state) {
  const nextEntry = {
    id: `${state.timestamp}-${Math.random().toString(16).slice(2, 8)}`,
    createdAt: state.timestamp,
    input: state.result.input,
    progress: { completedDays: state.completedDays, missedCount: state.missedCount },
    plan: state.result,
  };

  let history = [];
  try {
    history = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
  } catch (_error) {
    history = [];
  }

  const merged = [nextEntry, ...history].slice(0, MAX_HISTORY);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(merged));
}

function getTodayDayIndex(totalDays) {
  if (!totalDays) return 1;
  const jsDay = new Date().getDay();
  const mondayBased = jsDay === 0 ? 7 : jsDay;
  return ((mondayBased - 1) % totalDays) + 1;
}

function buildPlainTextPlan(plan) {
  return plan
    .map((day) => {
      const lines = day.exercises.map((exercise) => `- ${renderExerciseLine(exercise)}`).join("\n");
      return `Day ${day.day}: ${prettySplit(day.split)}\n${lines}`;
    })
    .join("\n\n");
}

function titleCase(value) {
  return String(value || "").replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function DayCard({
  day,
  isToday,
  completed,
  loading,
  copying,
  onComplete,
  onIncomplete,
}) {
  let previousCategory = "";
  const isBusy = loading || copying;

  return (
    <div className="bg-white rounded-2xl shadow-md p-5 space-y-4 hover:shadow-lg transition">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-gray-900">
          DAY {day.day} - {titleCase(day.split).toUpperCase()}
        </h2>
        {isToday ? <span className="text-xs bg-black text-white px-2 py-1 rounded">TODAY</span> : null}
      </div>

      <p className="text-sm text-gray-500">Duration: ~45-60 min</p>
      <p className="text-sm text-gray-500">Warm-up: {day.meta?.warmup || "5-10 min light cardio + dynamic stretches"}</p>

      <div className="space-y-2">
        {day.exercises.map((exercise) => {
          const currentCategory = exercise.category || "general";
          const showCategory = currentCategory !== previousCategory;
          previousCategory = currentCategory;
          return (
            <div key={`${day.day}-${exercise.order}-${exercise.name}`} className="space-y-1">
              {showCategory ? (
                <p className="text-xs text-gray-400 uppercase">{titleCase(currentCategory)}</p>
              ) : null}
              <div className="flex justify-between text-base text-gray-900">
                <span>{exercise.name}</span>
                <span className="font-medium">
                  {exercise.type === "cardio" ? exercise.duration : `${exercise.sets}x${exercise.reps}`}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {day.meta?.finisher ? (
        <div className="bg-gray-100 rounded-lg p-3 text-sm text-gray-900">Finisher: {day.meta.finisher}</div>
      ) : null}

      <div className="flex gap-2 pt-2">
        {!completed ? (
          <>
            <button
              className="flex-1 bg-black text-white py-2 rounded-lg hover:opacity-90 active:scale-95 transition disabled:opacity-60"
              type="button"
              onClick={onComplete}
              disabled={isBusy}
            >
              Complete
            </button>
            <button
              className="flex-1 border border-gray-300 text-gray-900 py-2 rounded-lg hover:opacity-90 active:scale-95 transition disabled:opacity-60"
              type="button"
              onClick={onIncomplete}
              disabled={isBusy}
            >
              Incomplete
            </button>
          </>
        ) : (
          <div className="w-full text-center text-green-600 font-medium py-2">Completed</div>
        )}
      </div>
    </div>
  );
}

export default function ResultPage() {
  const [result, setResult] = useState(null);
  const [completedDays, setCompletedDays] = useState([]);
  const [missedCount, setMissedCount] = useState(0);
  const [saveMessage, setSaveMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [copying, setCopying] = useState(false);

  useEffect(() => {
    const saved = normalizeSavedState(loadSavedPlanState());
    if (saved?.result) {
      setResult(saved.result);
      setCompletedDays(saved.completedDays || []);
      setMissedCount(saved.missedCount || 0);
      return;
    }

    const raw = sessionStorage.getItem("workoutPlan");
    if (!raw) return;
    try {
      setResult(JSON.parse(raw));
    } catch (_error) {
      setResult(null);
    }
  }, []);

  useEffect(() => {
    if (!result) return;
    const persistedResult = {
      ...result,
      version: 2,
      progress: { completedDays, missedCount },
    };
    saveCurrentState(serializePlanState(persistedResult, completedDays, missedCount));
  }, [result, completedDays, missedCount]);

  useEffect(() => {
    const savedY = Number(sessionStorage.getItem(SCROLL_KEY) || 0);
    if (savedY > 0) window.scrollTo(0, savedY);
    const onScroll = () => sessionStorage.setItem(SCROLL_KEY, String(window.scrollY));
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  function savePlanToHistory() {
    if (!result) return;
    const state = serializePlanState(result, completedDays, missedCount);
    saveCurrentState(state);
    pushHistoryEntry(state);
    setSaveMessage("Plan saved locally.");
    setTimeout(() => setSaveMessage(""), 2000);
  }

  function resetProgress() {
    if (!result) return;
    setCompletedDays([]);
    setMissedCount(0);
    setSaveMessage("Progress reset.");
    setTimeout(() => setSaveMessage(""), 1500);
  }

  function toggleDayComplete(dayNumber) {
    setCompletedDays((current) =>
      current.includes(dayNumber) ? current.filter((day) => day !== dayNumber) : [...current, dayNumber].sort((a, b) => a - b)
    );
  }

  function onMissDay(dayNumber) {
    if (!result) return;
    if (completedDays.includes(dayNumber)) {
      setSaveMessage("Completed days cannot be marked as missed.");
      setTimeout(() => setSaveMessage(""), 2000);
      return;
    }
    const nextMissedCount = missedCount + 1;
    const updatedPlan = missDay(result.plan, dayNumber, nextMissedCount);
    setMissedCount(nextMissedCount);
    setCompletedDays((current) => current.filter((day) => day <= updatedPlan.length));
    setResult((current) => ({ ...current, plan: updatedPlan, progress: { completedDays, missedCount: nextMissedCount } }));
  }

  async function regeneratePlan() {
    if (!result) return;
    if (!window.confirm("Regenerating will reset progress. Continue?")) {
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goal: result.input.goal,
          days: result.input.days,
          equipment: result.input.equipment,
          seed: Number(result.input.seed || 42) + 1,
          intensity: result.input.intensity || "intermediate",
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || "Could not regenerate plan");
      }
      setMissedCount(0);
      setCompletedDays([]);
      setResult(payload);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (_error) {
      setSaveMessage("Could not regenerate plan right now.");
      setTimeout(() => setSaveMessage(""), 2000);
    } finally {
      setLoading(false);
    }
  }

  async function copyPlan() {
    if (!result) return;
    setCopying(true);
    try {
      await navigator.clipboard.writeText(buildPlainTextPlan(result.plan));
      setSaveMessage("Plan copied to clipboard.");
      setTimeout(() => setSaveMessage(""), 2000);
    } catch (_error) {
      setSaveMessage("Copy failed. Please try again.");
      setTimeout(() => setSaveMessage(""), 2000);
    } finally {
      setCopying(false);
    }
  }

  const totalDays = result?.plan?.length || 0;
  const completed = completedDays.length;
  const remaining = Math.max(totalDays - completed, 0);
  const streak = completed;
  const todayIndex = getTodayDayIndex(totalDays);
  const todayWorkout = result?.plan?.find((day) => day.day === todayIndex);

  useEffect(() => {
    if (!todayWorkout) return;
    const timer = setTimeout(() => {
      const el = document.getElementById(`day-card-${todayWorkout.day}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 100);
    return () => clearTimeout(timer);
  }, [todayWorkout?.day]);

  const progressPercent = totalDays ? Math.round((completed / totalDays) * 100) : 0;

  return (
    <main className="min-h-screen bg-gray-50 p-6 space-y-6 font-sans text-gray-900">
      <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-xl font-bold">Your Workout Plan</h1>
      {!result ? (
        <p className="text-base text-gray-500">
          No plan generated yet. <Link href="/">Go back</Link> and create one.
        </p>
      ) : (
        <>
          <p className="text-base text-gray-500">
            Goal: <strong>{result.input.goal}</strong> | Days: <strong>{result.input.days}</strong> | Equipment:{" "}
            <strong>{result.input.equipment}</strong> | Intensity: <strong>{result.input.intensity || "intermediate"}</strong>
          </p>
          <div className="bg-white rounded-2xl shadow-md p-5 space-y-4">
            <div className="flex justify-between">
              <div>
                <p className="text-sm font-medium text-gray-500">Completed</p>
                <p className="text-lg font-bold text-gray-900">
                  {completed} / {totalDays}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Streak</p>
                <p className="text-lg font-bold text-gray-900">🔥 {streak}</p>
              </div>
            </div>
            <p className="text-sm text-gray-500">Remaining: {remaining}</p>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div className="bg-black h-2 rounded-full" style={{ width: `${progressPercent}%` }} />
            </div>
          </div>
          {todayWorkout ? (
            <section className="space-y-2">
              <h3 className="text-lg font-semibold text-gray-900">Today&apos;s Workout</h3>
              <div id={`day-card-${todayWorkout.day}`}>
                <DayCard
                  day={todayWorkout}
                  isToday
                  completed={completedDays.includes(todayWorkout.day)}
                  loading={loading}
                  copying={copying}
                  onComplete={() => toggleDayComplete(todayWorkout.day)}
                  onIncomplete={() => onMissDay(todayWorkout.day)}
                />
              </div>
            </section>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button
              className="bg-black text-white py-2 px-4 rounded-lg hover:opacity-90 active:scale-95 transition disabled:opacity-60"
              type="button"
              onClick={savePlanToHistory}
              disabled={loading}
            >
              Save Plan
            </button>
            <button
              className="border border-gray-300 bg-white py-2 px-4 rounded-lg text-gray-900 hover:opacity-90 active:scale-95 transition disabled:opacity-60"
              type="button"
              onClick={regeneratePlan}
              disabled={loading}
            >
              {loading ? "Regenerating..." : "Regenerate Plan"}
            </button>
            <button
              className="border border-gray-300 bg-white py-2 px-4 rounded-lg text-gray-900 hover:opacity-90 active:scale-95 transition disabled:opacity-60"
              type="button"
              onClick={copyPlan}
              disabled={copying || loading}
            >
              {copying ? "Copying..." : "Copy Plan"}
            </button>
            <button
              className="border border-gray-300 bg-white py-2 px-4 rounded-lg text-gray-900 hover:opacity-90 active:scale-95 transition disabled:opacity-60"
              type="button"
              onClick={resetProgress}
              disabled={loading || copying}
            >
              Reset Progress
            </button>
          </div>
          {saveMessage ? <p className="text-sm text-green-600">{saveMessage}</p> : null}
          <div className="space-y-4">
            {result.plan.map((day) => (
              <div key={day.day} id={`day-card-${day.day}`}>
                <DayCard
                  day={day}
                  isToday={day.day === todayIndex}
                  completed={completedDays.includes(day.day)}
                  loading={loading}
                  copying={copying}
                  onComplete={() => toggleDayComplete(day.day)}
                  onIncomplete={() => onMissDay(day.day)}
                />
              </div>
            ))}
          </div>
          <p className="text-sm text-gray-500">
            <Link href="/">Generate another plan</Link>
          </p>
        </>
      )}
      </div>
    </main>
  );
}
