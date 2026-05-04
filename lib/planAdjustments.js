const DAY_META = {
  full_body: {
    warmup: "5-10 min light cardio + dynamic stretches",
    finisher: "",
  },
};

export function missDay(plan, dayNumber, missedCount = 1) {
  if (!Array.isArray(plan) || !plan.length) return [];
  const index = plan.findIndex((day) => day.day === dayNumber);
  if (index === -1) return plan;

  const updated = plan.map((day) => ({ ...day, exercises: day.exercises.map((exercise) => ({ ...exercise })) }));

  if (missedCount >= 2) {
    for (let i = index; i < updated.length; i += 1) {
      updated[i].split = "full_body";
      updated[i].meta = DAY_META.full_body;
    }
    return updated.map((day, idx) => ({ ...day, day: idx + 1 }));
  }

  if (index < updated.length - 1) {
    const [missed] = updated.splice(index, 1);
    updated.splice(index + 1, 0, missed);
  }
  return updated.map((day, idx) => ({ ...day, day: idx + 1 }));
}
