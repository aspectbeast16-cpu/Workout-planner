from main import complete_day, generate_full_plan, miss_day


def _count_expected_days(goal: str, requested_days: int) -> int:
    valid = [2, 3, 4, 5, 6]
    if requested_days <= 2:
        return 2
    if requested_days >= 6:
        return 6
    if requested_days in valid:
        return requested_days
    return 2


def run_tests() -> None:
    plan_1 = generate_full_plan("muscle_gain", 5, "gym", seed=7)
    assert len(plan_1) == _count_expected_days("muscle_gain", 5), "Plan length mismatch for muscle_gain"
    assert all(len(day["exercises"]) >= 3 for day in plan_1), "Each day must have at least 3 exercises"
    assert all(ex["name"].strip() for day in plan_1 for ex in day["exercises"]), "Exercise name cannot be empty"
    assert not any(ex["name"] in {"Barbell", "Dumbbell"} for day in plan_1 for ex in day["exercises"]), "Truncated exercise name detected"
    assert all("order" in ex and ex["order"] > 0 for day in plan_1 for ex in day["exercises"]), "Exercise order missing"
    assert all("notes" in ex for day in plan_1 for ex in day["exercises"]), "Exercise notes missing"

    plan_2 = generate_full_plan("fat_loss", 3, "home", seed=11)
    assert len(plan_2) == _count_expected_days("fat_loss", 3), "Plan length mismatch for fat_loss"
    assert all(len(day["exercises"]) >= 3 for day in plan_2), "Each day must have at least 3 exercises"

    cardio_days = [day for day in plan_2 if "cardio" in day["split"]]
    assert cardio_days, "Fat loss 3-day split should include a cardio day"
    for day in cardio_days:
        assert any(ex["type"] == "cardio" and ex.get("duration") for ex in day["exercises"]), "Cardio day missing cardio duration exercise"

    plan_low_days = generate_full_plan("muscle_gain", 1, "gym", seed=1)
    assert len(plan_low_days) == 2, "Days fallback should map 1 to 2"
    plan_high_days = generate_full_plan("muscle_gain", 7, "gym", seed=1)
    assert len(plan_high_days) == 6, "Days fallback should map 7 to 6"

    same_seed_a = generate_full_plan("muscle_gain", 5, "gym", seed=99)
    same_seed_b = generate_full_plan("muscle_gain", 5, "gym", seed=99)
    diff_seed = generate_full_plan("muscle_gain", 5, "gym", seed=100)
    assert same_seed_a == same_seed_b, "Same seed should return same plan"
    assert same_seed_a != diff_seed, "Different seed should vary plan"

    completed = complete_day(plan_1, 2)
    assert len(completed) == len(plan_1) - 1, "complete_day should remove one day"

    shifted = miss_day(plan_1, 2, missed_count=1)
    assert len(shifted) == len(plan_1), "Single miss should keep plan length"

    converted = miss_day(plan_1, 2, missed_count=2)
    assert all(day["split"] == "full_body" for day in converted[1:]), "Two misses should convert remaining days to full_body"

    print("All tests passed.")


if __name__ == "__main__":
    run_tests()
