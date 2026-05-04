import { useEffect, useState } from "react";
import { useRouter } from "next/router";

const HISTORY_KEY = "workoutPlanHistory";
const CURRENT_PLAN_KEY = "savedWorkoutPlan";

function readHistory() {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
  } catch (_error) {
    return [];
  }
}

function formatDate(timestamp) {
  return new Date(timestamp).toLocaleString();
}

export default function HomePage() {
  const router = useRouter();
  const [goal, setGoal] = useState("muscle_gain");
  const [days, setDays] = useState(3);
  const [equipment, setEquipment] = useState("home");
  const [intensity, setIntensity] = useState("intermediate");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [history, setHistory] = useState([]);

  useEffect(() => {
    setHistory(readHistory());
  }, []);

  async function goToSavedPlan() {
    const saved = localStorage.getItem(CURRENT_PLAN_KEY);
    if (!saved) {
      setError("No saved plan found yet. Generate and save one first.");
      return;
    }
    await router.push("/result");
  }

  async function onGenerate(event) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goal, days: Number(days), equipment, intensity }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || "Could not generate plan");
      }
      sessionStorage.setItem("workoutPlan", JSON.stringify(payload));
      localStorage.setItem(
        CURRENT_PLAN_KEY,
        JSON.stringify({
          result: payload,
          completedDays: [],
          missedCount: 0,
          timestamp: Date.now(),
        })
      );
      await router.push("/result");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-gray-50 p-6 font-sans">
      <div className="mx-auto max-w-xl space-y-4">
      <h1 className="text-xl font-bold text-gray-900">Workout Planner</h1>
      <p className="text-base text-gray-500">Select your preferences and generate your plan.</p>

      <form onSubmit={onGenerate} className="grid gap-4 bg-white rounded-2xl shadow-md p-5">
        <label className="grid gap-1 text-sm font-medium text-gray-500">
          Goal
          <select className="rounded-lg border border-gray-300 px-3 py-2 text-gray-900" value={goal} onChange={(e) => setGoal(e.target.value)}>
            <option value="muscle_gain">Muscle Gain</option>
            <option value="fat_loss">Fat Loss</option>
          </select>
        </label>

        <label className="grid gap-1 text-sm font-medium text-gray-500">
          Days Per Week
          <input
            className="rounded-lg border border-gray-300 px-3 py-2 text-gray-900"
            type="number"
            min={1}
            max={7}
            value={days}
            onChange={(e) => setDays(e.target.value)}
          />
        </label>

        <label className="grid gap-1 text-sm font-medium text-gray-500">
          Equipment
          <select
            className="rounded-lg border border-gray-300 px-3 py-2 text-gray-900"
            value={equipment}
            onChange={(e) => setEquipment(e.target.value)}
          >
            <option value="home">Home</option>
            <option value="gym">Gym</option>
          </select>
        </label>

        <label className="grid gap-1 text-sm font-medium text-gray-500">
          Intensity
          <select
            className="rounded-lg border border-gray-300 px-3 py-2 text-gray-900"
            value={intensity}
            onChange={(e) => setIntensity(e.target.value)}
          >
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </label>

        <button
          className="rounded-lg bg-black text-white py-2 hover:opacity-90 active:scale-95 transition disabled:opacity-60"
          type="submit"
          disabled={loading}
        >
          {loading ? "Generating..." : "Generate Plan"}
        </button>
        <button
          className="rounded-lg border border-gray-300 py-2 text-gray-900 hover:opacity-90 active:scale-95 transition"
          type="button"
          onClick={goToSavedPlan}
        >
          Load Saved Plan
        </button>
      </form>

      {error ? <p className="text-sm text-rose-700">{error}</p> : null}

      {history.length ? (
        <section className="bg-white rounded-2xl shadow-md p-5 space-y-4">
          <h2 className="text-xl font-bold text-gray-900">History</h2>
          <ul className="space-y-2">
            {history.map((entry) => (
              <li key={entry.id} className="flex items-center justify-between rounded-lg border border-gray-200 px-3 py-2">
                <div className="text-sm">
                  <p className="font-medium">
                    {entry.input.goal} • {entry.input.days} days • {entry.input.equipment} • {entry.input.intensity || "intermediate"}
                  </p>
                  <p className="text-gray-500">{formatDate(entry.createdAt || entry.timestamp)}</p>
                </div>
                <button
                  type="button"
                  className="rounded-lg border border-gray-300 px-3 py-1 text-sm hover:opacity-90 active:scale-95 transition"
                  onClick={async () => {
                    const restoredPlan = entry.plan || entry.payload;
                    if (!restoredPlan) return;
                    const restored = {
                      result: structuredClone(restoredPlan),
                      completedDays: [...(entry.progress?.completedDays || [])],
                      missedCount: entry.progress?.missedCount || 0,
                      timestamp: Date.now(),
                    };
                    localStorage.setItem(CURRENT_PLAN_KEY, JSON.stringify(restored));
                    sessionStorage.setItem("workoutPlan", JSON.stringify(restored.result));
                    await router.push("/result");
                  }}
                >
                  Load
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      </div>
    </main>
  );
}
