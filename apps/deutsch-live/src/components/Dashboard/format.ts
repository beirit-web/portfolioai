import { ui } from "../../i18n";

export function formatLevel(level?: string) {
  const normalized = level?.toLowerCase();
  if (normalized === "a2") return ui.levels.medium;
  if (normalized === "b1") return ui.levels.hard;
  return ui.levels.easy;
}

export function percentage(value: number, total: number) {
  if (total <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((value / total) * 100)));
}

export function formatDuration(seconds: number) {
  if (!seconds) return `0 ${ui.quiz.seconds}`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (minutes === 0) return `${rest} ${ui.quiz.seconds}`;
  return `${minutes} ${ui.dashboard.minutesShort} ${rest} ${ui.quiz.seconds}`;
}

export function difficultyLabel(difficulty: "easy" | "medium" | "hard") {
  if (difficulty === "hard") return ui.quiz.hard;
  if (difficulty === "medium") return ui.quiz.medium;
  return ui.quiz.easy;
}
