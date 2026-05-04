import json
import random
from pathlib import Path
from typing import Any


DATA_FILE = Path(__file__).with_name("workout_data.json")


def load_workout_data() -> dict[str, Any]:
    """Load workout planning rules and templates from JSON file."""
    with DATA_FILE.open("r", encoding="utf-8") as file:
        return json.load(file)


def get_weekly_split(goal: str, days_per_week: int) -> list[str]:
    """
    Return a weekly workout split from stored rules.

    Example:
      get_weekly_split("muscle_gain", 3) -> ["Push", "Pull", "Legs"]
    """
    data = load_workout_data()
    splits = data["weekly_split_rules"]
    goal_key = _normalize_goal(goal)
    day_key = str(days_per_week)

    if goal_key not in splits:
        raise ValueError(f"Unsupported goal: {goal}")
    if day_key not in splits[goal_key]:
        raise ValueError(f"Unsupported day count for {goal}: {days_per_week}")

    return splits[goal_key][day_key]


def _normalize_goal(goal: str) -> str:
    return goal.strip().lower().replace(" ", "_")


def _normalize_equipment(equipment: str) -> str:
    return equipment.strip().lower()


def _normalize_split_name(split_name: str) -> str:
    return split_name.strip().lower().replace(" ", "_")


def _apply_equipment_substitution(exercise_name: str, equipment: str, data: dict[str, Any]) -> str:
    """
    Apply explicit equipment substitutions from workout_data.json.
    """
    if equipment != "home":
        return exercise_name

    substitutions = data["equipment_variations"]["home"]
    updated = exercise_name
    for gym_name, home_name in substitutions.items():
        updated = updated.replace(gym_name, home_name)
    return updated


def _choose_exercise_option(options: list[dict[str, Any]], equipment: str) -> dict[str, Any]:
    """
    Pick one full exercise option from explicit alternatives.
    """
    if equipment == "home":
        for option in options:
            lowered = option["name"].lower()
            if any(
                keyword in lowered
                for keyword in ("push-up", "bodyweight", "band", "jump rope", "running", "cycling")
            ):
                return option
        return options[-1]
    return options[0]


def _exercise_type(exercise: str) -> str:
    """
    Roughly classify an exercise as compound or isolation.
    """
    compound_keywords = (
        "squat",
        "deadlift",
        "lunge",
        "bench",
        "push-up",
        "pull-up",
        "row",
        "lat pulldown",
        "shoulder press",
        "press",
    )
    isolation_keywords = (
        "curl",
        "raise",
        "extension",
        "pushdown",
        "calf",
        "face pull",
        "leg curl",
        "hamstring curl",
        "tricep",
        "bicep",
    )

    lowered = exercise.lower()
    if any(keyword in lowered for keyword in isolation_keywords):
        return "isolation"
    if any(keyword in lowered for keyword in compound_keywords):
        return "compound"
    return "compound"


def _sets_reps_for_exercise(goal_key: str, exercise: str) -> tuple[int, int]:
    """
    Set/reps by goal and movement type (compound vs isolation).
    """
    exercise_kind = _exercise_type(exercise)
    if goal_key == "muscle_gain":
        return (3, 10) if exercise_kind == "compound" else (3, 12)
    if goal_key == "fat_loss":
        return (3, 15) if exercise_kind == "compound" else (3, 18)
    raise ValueError(f"Unsupported goal: {goal_key}")


def _day_caps(split_day: str) -> tuple[int, int]:
    if split_day in {"Push", "Pull", "Legs"}:
        return (4, 6)
    if split_day == "Full Body":
        return (4, 5)
    return (3, 6)


def _is_chest(exercise: str) -> bool:
    lowered = exercise.lower()
    return "bench" in lowered or "push-up" in lowered or "incline" in lowered


def _is_shoulder(exercise: str) -> bool:
    lowered = exercise.lower()
    return "shoulder" in lowered or "lateral raise" in lowered


def _is_tricep(exercise: str) -> bool:
    lowered = exercise.lower()
    return "tricep" in lowered or "pushdown" in lowered or "dip" in lowered


def _is_vertical_pull(exercise: str) -> bool:
    lowered = exercise.lower()
    return "pull-up" in lowered or "lat pulldown" in lowered


def _is_horizontal_pull(exercise: str) -> bool:
    lowered = exercise.lower()
    return "row" in lowered or "face pull" in lowered


def _resolve_goal(goal: str, data: dict[str, Any]) -> str:
    goal_key = _normalize_goal(goal)
    if goal_key not in data["weekly_split_rules"]:
        return "muscle_gain"
    return goal_key


def _resolve_days(goal_key: str, days: int, data: dict[str, Any]) -> int:
    valid_days = sorted(int(day) for day in data["weekly_split_rules"][goal_key].keys())
    if days in valid_days:
        return days
    if days <= valid_days[0]:
        return valid_days[0]
    if days >= valid_days[-1]:
        return valid_days[-1]
    return valid_days[0]


def _resolve_template_split(split_day: str, templates: dict[str, Any]) -> str:
    if split_day in templates and templates[split_day].get("exercises"):
        return split_day
    return "Full Body"


def _infer_category(exercise_name: str, split_day: str) -> str:
    lowered = exercise_name.lower()
    if "bench" in lowered or "push-up" in lowered or "incline" in lowered:
        return "chest"
    if "shoulder" in lowered or "lateral raise" in lowered:
        return "shoulder"
    if "tricep" in lowered or "pushdown" in lowered or "dip" in lowered:
        return "tricep"
    if "pull-up" in lowered or "lat pulldown" in lowered:
        return "vertical_pull"
    if "row" in lowered or "face pull" in lowered:
        return "horizontal_pull"
    return _normalize_split_name(split_day)


def _build_exercise_entry(
    exercise_entry: dict[str, Any],
    goal_key: str,
    equipment_key: str,
    split_day: str,
    data: dict[str, Any],
) -> dict[str, Any] | None:
    exercise_name = _apply_equipment_substitution(exercise_entry["name"], equipment_key, data).strip()
    if not exercise_name:
        return None

    exercise_type = exercise_entry.get("type", "strength")
    category = exercise_entry.get("category", _infer_category(exercise_name, split_day))

    if exercise_type == "cardio":
        return {
            "name": exercise_name,
            "type": "cardio",
            "category": category,
            "duration": exercise_entry.get("duration", "20-40 min"),
            "notes": "",
        }

    sets, reps = _sets_reps_for_exercise(goal_key, exercise_name)
    return {
        "name": exercise_name,
        "type": "strength",
        "category": category,
        "sets": sets,
        "reps": str(reps),
        "notes": "",
    }


def _pick_required_categories(
    split_day: str,
    pool: list[dict[str, Any]],
    rng: random.Random,
) -> list[dict[str, Any]]:
    required: list[str] = []
    if split_day == "Push":
        required = ["chest", "shoulder", "tricep"]
    elif split_day == "Pull":
        required = ["vertical_pull", "horizontal_pull"]

    chosen: list[dict[str, Any]] = []
    used_names: set[str] = set()
    for category in required:
        candidates = [exercise for exercise in pool if exercise["category"] == category and exercise["name"] not in used_names]
        if not candidates:
            continue
        pick = rng.choice(candidates)
        chosen.append(pick)
        used_names.add(pick["name"])
    return chosen


def _choose_day_exercises(
    split_day: str,
    template_exercises: list[Any],
    goal_key: str,
    equipment_key: str,
    data: dict[str, Any],
    rng: random.Random,
) -> list[dict[str, Any]]:
    pool: list[dict[str, Any]] = []
    seen_names: set[str] = set()

    for template_exercise in template_exercises:
        if isinstance(template_exercise, list):
            shuffled = template_exercise[:]
            rng.shuffle(shuffled)
            exercise_entry = _choose_exercise_option(shuffled, equipment_key)
        else:
            exercise_entry = template_exercise

        canonical = _build_exercise_entry(exercise_entry, goal_key, equipment_key, split_day, data)
        if canonical is None:
            continue
        if canonical["name"] in seen_names:
            continue
        seen_names.add(canonical["name"])
        pool.append(canonical)

    min_cap, max_cap = _day_caps(split_day)
    chosen = _pick_required_categories(split_day, pool, rng)
    chosen_names = {exercise["name"] for exercise in chosen}
    remaining_pool = [exercise for exercise in pool if exercise["name"] not in chosen_names]
    rng.shuffle(remaining_pool)

    target_count = min(max_cap, max(min_cap, len(chosen)))
    for exercise in remaining_pool:
        if len(chosen) >= target_count:
            break
        chosen.append(exercise)

    if len(chosen) < min_cap:
        for exercise in remaining_pool:
            if exercise in chosen:
                continue
            chosen.append(exercise)
            if len(chosen) >= min_cap:
                break

    return chosen[:max_cap]


def generate_full_plan(goal: str, days: int, equipment: str, seed: int = 42) -> list[dict[str, Any]]:
    """
    Build a complete plan with day split + exercises for each day.
    """
    data = load_workout_data()
    goal_key = _resolve_goal(goal, data)
    days_resolved = _resolve_days(goal_key, days, data)
    equipment_key = _normalize_equipment(equipment)
    if equipment_key not in data["equipment_variations"]:
        equipment_key = "home"

    split = data["weekly_split_rules"][goal_key][str(days_resolved)]
    full_plan: list[dict[str, Any]] = []

    for index, split_day in enumerate(split, start=1):
        resolved_split = _resolve_template_split(split_day, data["workout_templates"])
        template = data["workout_templates"].get(resolved_split, {})
        template_exercises = template.get("exercises", [])
        day_rng = random.Random(seed + index)
        exercises = _choose_day_exercises(resolved_split, template_exercises, goal_key, equipment_key, data, day_rng)
        for order_index, exercise in enumerate(exercises, start=1):
            exercise["order"] = order_index
        full_plan.append(
            {
                "day": index,
                "split": _normalize_split_name(resolved_split),
                "exercises": exercises,
            }
        )
    return full_plan


def _format_exercise_line(exercise: dict[str, Any]) -> str:
    if exercise["type"] == "cardio":
        return f"{exercise['name']} — {exercise['duration']}"
    return f"{exercise['name']} — {exercise['sets']}x{exercise['reps']}"


def complete_day(plan: list[dict[str, Any]], day_number: int) -> list[dict[str, Any]]:
    return [day for day in plan if day["day"] != day_number]


def miss_day(plan: list[dict[str, Any]], day_number: int, missed_count: int = 1) -> list[dict[str, Any]]:
    if not plan:
        return []
    day_map = {day["day"]: day for day in plan}
    if day_number not in day_map:
        return plan

    pivot_day = day_map[day_number]
    remaining = [day for day in plan if day["day"] >= day_number and day["day"] != day_number]
    before = [day for day in plan if day["day"] < day_number]

    if missed_count >= 2:
        converted: list[dict[str, Any]] = []
        for day in [pivot_day] + remaining:
            converted.append({**day, "split": "full_body"})
        updated = before + converted
    else:
        shifted: list[dict[str, Any]] = []
        shifted.append({**pivot_day, "day": day_number + 1})
        for day in remaining:
            shifted.append(day)
        updated = before + shifted

    # Reindex to keep day numbering contiguous.
    for new_day, day in enumerate(updated, start=1):
        day["day"] = new_day
    return updated


def format_plan(plan: list[dict[str, Any]]) -> str:
    """
    Return a readable multi-line string for console/UI preview.
    """
    lines: list[str] = []
    for day in plan:
        lines.append(f"Day {day['day']}: {day['split'].replace('_', ' ').title()}")
        lines.append("")
        for exercise in day["exercises"]:
            lines.append(_format_exercise_line(exercise))
        lines.append("")
    return "\n".join(lines).strip()


def _validate_inputs(goal: str, days: int, equipment: str, seed: int) -> tuple[str, int, str, int]:
    data = load_workout_data()
    goal_key = _resolve_goal(goal, data)
    days_resolved = _resolve_days(goal_key, days, data)
    equipment_key = _normalize_equipment(equipment)
    if equipment_key not in data["equipment_variations"]:
        supported_equipment = ", ".join(sorted(data["equipment_variations"].keys()))
        raise ValueError(f"Equipment must be one of: {supported_equipment}")
    if seed < 0:
        raise ValueError("Seed must be a non-negative integer")

    return goal_key, days_resolved, equipment_key, seed


if __name__ == "__main__":
    try:
        goal_input = input("Enter goal (muscle_gain / fat_loss): ").strip()
        days_input_raw = input("Enter days per week (2-6): ").strip()
        equipment_input = input("Enter equipment (home / gym): ").strip()
        seed_input_raw = input("Enter seed (default 42): ").strip() or "42"

        days_input = int(days_input_raw)
        seed_input = int(seed_input_raw)
        goal, days, equipment, seed = _validate_inputs(goal_input, days_input, equipment_input, seed_input)

        plan = generate_full_plan(goal, days, equipment, seed)
        print()
        print(format_plan(plan))
    except ValueError as error:
        print(f"Input error: {error}")
