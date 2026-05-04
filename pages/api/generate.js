import { generateFullPlan } from "../../lib/planner";

export default function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { goal, days, equipment, seed, intensity } = req.body || {};
    const result = generateFullPlan({
      goal,
      days: Number(days),
      equipment,
      seed: seed === undefined ? 42 : Number(seed),
      intensity,
    });
    return res.status(200).json(result);
  } catch (error) {
    return res.status(400).json({ error: error.message || "Failed to generate plan" });
  }
}
