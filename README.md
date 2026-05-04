# 🏋️ Workout Planner

A smart, structured workout planning app that generates personalized weekly training plans based on your goal, schedule, equipment, and intensity. Built with a focus on real usability, not just demo output.

---

## 🚀 Features

### 🧠 Smart Plan Generation

* Supports goals: `muscle_gain`, `fat_loss`
* Flexible schedules: `2–6 days/week`
* Equipment-aware: `home` or `gym`
* Intensity levels:

  * Beginner
  * Intermediate
  * Advanced

---

### 📅 Structured Weekly Plans

* Split-based training:

  * Push / Pull / Legs
  * Upper / Lower
  * Full Body
* Each day includes:

  * Warm-up
  * Categorized exercises
  * Finisher
  * Duration estimate
  * Progression guidance

---

### 🔁 Adaptive Logic

* Deterministic plan generation using seeds
* No duplicate exercises per day
* Category-based coverage (balanced workouts)
* Smart adjustment system:

  * First incomplete → shifts workout
  * Multiple incomplete → converts to full body

---

### 📊 Progress Tracking

* Mark workouts as **Complete** or **Incomplete**
* Tracks:

  * Completed days
  * Remaining days
  * Streaks
* Persistent state using local storage

---

### 🕘 Plan History

* Stores last 10 generated plans
* Reload any previous plan instantly

---

### 📱 UX Features

* “Today’s Workout” focus mode
* Smooth auto-scroll to current day
* Progress bar visualization
* Copy plan to clipboard
* Regenerate with variation (seed-based)
* Reset progress without losing plan

---

## 🛠 Tech Stack

* **Frontend:** Next.js (React)
* **Styling:** Tailwind CSS
* **State Persistence:** localStorage
* **Deployment:** Vercel

---

## 📁 Project Structure

```
pages/
  index.js          # Input + history
  result.js         # Plan display + interactions
  api/generate.js   # Plan generation endpoint

lib/
  planner.js        # Core generation logic
  planAdjustments.js# Missed workout handling

styles/
  globals.css

postcss.config.mjs
tailwind.config.js
```

---

## ⚙️ Getting Started

### 1. Clone the repo

```
git clone https://github.com/aspectbeast16-cpu/Workout-planner.git
cd Workout-planner
```

### 2. Install dependencies

```
npm install
```

### 3. Run locally

```
npm run dev
```

Open:

```
http://localhost:3000
```

---

## 🚀 Deployment

Deploy instantly using Vercel:

1. Push code to GitHub
2. Import project into Vercel
3. Click **Deploy**

---

## 🧪 Testing Checklist

* Generate plans across all combinations
* Complete + reload (state persists)
* Incomplete → adjustment works
* Regenerate → confirmation + reset
* History → loads correctly
* Mobile UI usability

---

## 🧠 Design Principles

* Minimal but structured UI
* Deterministic + reproducible outputs
* Realistic workout volume (not demo-level)
* Fast, local-first experience (no backend required)

---

## 🔮 Future Improvements

* User accounts + cloud sync
* AI-based progression recommendations
* Exercise substitution customization
* Notifications / reminders
* Advanced analytics

---

## 📄 License

MIT License

---

## 👤 Author

Built by Dhishil Navlakha
