import { Platform, Share } from "react-native";

import { loadFoodLogsInRange } from "../data/foodLogsRepository";
import type { UserProfile } from "../data/profile";
import { loadWorkoutsInRange } from "../data/workoutsRepository";
import i18n from "../i18n";
import { formatLocalizedDate, formatLocalizedNumber } from "../utils/localeFormat";
import { getStepsForDateRange } from "./HealthService";

declare const require: (moduleName: string) => unknown;

export type AnalyticsRange = "week" | "month" | "quarter";

export type AnalyticsDay = {
  date: string;
  label: string;
  steps: number;
  caloriesConsumed: number;
  caloriesBurned: number;
  workouts: number;
  workoutMinutes: number;
};

export type AnalyticsSummaryStats = {
  totalSteps: number;
  totalCaloriesBurned: number;
  totalCaloriesConsumed: number;
  workoutsCompleted: number;
  stepChangePercent: number;
  calorieChangePercent: number;
  workoutChangePercent: number;
};

export type AnalyticsProgress = {
  stepGoalPercent: number;
  calorieGoalPercent: number;
  workoutGoalPercent: number;
};

export type AnalyticsDashboardData = {
  range: AnalyticsRange;
  days: number;
  rangeLabel: string;
  series: AnalyticsDay[];
  previousSeries: AnalyticsDay[];
  summary: AnalyticsSummaryStats;
  progress: AnalyticsProgress;
  insights: string[];
};

export async function getStepsData(userId: string, days: number) {
  const { start, end } = getPeriodBounds(days);
  const stepRecords = await getStepsForDateRange(start, end, userId);

  return buildEmptySeries(start, days).map((day) => ({
    date: day.date,
    label: day.label,
    steps: stepRecords.find((record) => record.date === day.date)?.stepCount ?? 0
  }));
}

export async function getCalorieData(userId: string, days: number, profile?: UserProfile) {
  const { start, end } = getPeriodBounds(days);
  const [foodLogs, workouts, steps] = await Promise.all([
    loadFoodLogsInRange(userId, start, end),
    loadWorkoutsInRange(userId, start, end),
    getStepsForDateRange(start, end, userId)
  ]);

  return buildEmptySeries(start, days).map((day) => {
    const dayFoods = foodLogs.filter((log) => toDateKey(new Date(log.loggedAt)) === day.date);
    const dayWorkouts = workouts.filter((workout) => toDateKey(new Date(workout.loggedAt)) === day.date);
    const stepCount = steps.find((record) => record.date === day.date)?.stepCount ?? 0;
    const workoutMinutes = dayWorkouts.reduce((total, workout) => total + (workout.durationMinutes ?? 0), 0);

    return {
      date: day.date,
      label: day.label,
      caloriesConsumed: dayFoods.reduce((total, log) => total + log.calories, 0),
      caloriesBurned: estimateActiveCalories(stepCount, workoutMinutes, profile)
    };
  });
}

export async function getWorkoutData(userId: string, days: number) {
  const { start, end } = getPeriodBounds(days);
  const workouts = await loadWorkoutsInRange(userId, start, end);

  return buildEmptySeries(start, days).map((day) => {
    const dayWorkouts = workouts.filter((workout) => toDateKey(new Date(workout.loggedAt)) === day.date);

    return {
      date: day.date,
      label: day.label,
      workouts: dayWorkouts.length,
      workoutMinutes: dayWorkouts.reduce((total, workout) => total + (workout.durationMinutes ?? 0), 0)
    };
  });
}

export async function getSummaryStats(userId: string, days: number, profile?: UserProfile) {
  const [current, previous] = await Promise.all([
    buildAnalyticsSeries(userId, days, profile),
    buildAnalyticsSeries(userId, days, profile, "previous")
  ]);

  return {
    summary: summarizeSeries(current, previous),
    current,
    previous
  };
}

export async function loadAnalyticsDashboard(userId: string, range: AnalyticsRange, profile?: UserProfile) {
  const days = getRangeDays(range);
  const { summary, current, previous } = await getSummaryStats(userId, days, profile);
  const progress = calculateProgress(current, profile, days);

  return {
    range,
    days,
    rangeLabel: getRangeLabel(range),
    series: current,
    previousSeries: previous,
    summary,
    progress,
    insights: buildAnalyticsInsights(summary, progress, profile)
  } satisfies AnalyticsDashboardData;
}

export async function exportAnalyticsReport(data: AnalyticsDashboardData, profile?: UserProfile) {
  const html = buildReportHtml(data, profile);
  const fileName = `peefit-${data.range}-report`;

  if (Platform.OS === "web") {
    return exportReportForWeb(data, profile, fileName);
  }

  const pdf = getPdfModule();
  if (!pdf?.convert) {
    await Share.share({
      title: "Peefit progress report",
      message: stripHtml(html)
    });
    return "Shared text report because PDF export is not available in this build.";
  }

  const result = await pdf.convert({
    html,
    fileName,
    base64: false
  });
  const filePath = result.filePath ?? result.uri;

  await Share.share({
    title: "Peefit progress report",
    message: "Your Peefit progress report is ready.",
    url: filePath
  });

  return "Progress report generated.";
}

async function buildAnalyticsSeries(userId: string, days: number, profile?: UserProfile, period: "current" | "previous" = "current") {
  const { start, end } = getPeriodBounds(days, period);
  const [stepRecords, foodLogs, workouts] = await Promise.all([
    getStepsForDateRange(start, end, userId),
    loadFoodLogsInRange(userId, start, end),
    loadWorkoutsInRange(userId, start, end)
  ]);

  return buildEmptySeries(start, days).map((day) => {
    const dayFoods = foodLogs.filter((log) => toDateKey(new Date(log.loggedAt)) === day.date);
    const dayWorkouts = workouts.filter((workout) => toDateKey(new Date(workout.loggedAt)) === day.date);
    const steps = stepRecords.find((record) => record.date === day.date)?.stepCount ?? 0;
    const workoutMinutes = dayWorkouts.reduce((total, workout) => total + (workout.durationMinutes ?? 0), 0);

    return {
      date: day.date,
      label: day.label,
      steps,
      caloriesConsumed: dayFoods.reduce((total, log) => total + log.calories, 0),
      caloriesBurned: estimateActiveCalories(steps, workoutMinutes, profile),
      workouts: dayWorkouts.length,
      workoutMinutes
    } satisfies AnalyticsDay;
  });
}

function summarizeSeries(current: AnalyticsDay[], previous: AnalyticsDay[]): AnalyticsSummaryStats {
  const totalSteps = sum(current, "steps");
  const previousSteps = sum(previous, "steps");
  const totalCaloriesBurned = sum(current, "caloriesBurned");
  const previousCaloriesBurned = sum(previous, "caloriesBurned");
  const totalCaloriesConsumed = sum(current, "caloriesConsumed");
  const workoutsCompleted = sum(current, "workouts");
  const previousWorkouts = sum(previous, "workouts");

  return {
    totalSteps,
    totalCaloriesBurned,
    totalCaloriesConsumed,
    workoutsCompleted,
    stepChangePercent: percentChange(totalSteps, previousSteps),
    calorieChangePercent: percentChange(totalCaloriesBurned, previousCaloriesBurned),
    workoutChangePercent: percentChange(workoutsCompleted, previousWorkouts)
  };
}

function calculateProgress(series: AnalyticsDay[], profile: UserProfile | undefined, days: number): AnalyticsProgress {
  const stepGoal = (profile?.dailyStepGoal ?? 10000) * days;
  const calorieGoal = (profile?.dailyCalorieGoal ?? 2000) * days;
  const workoutGoal = Math.max(1, Math.round(days / 2));
  const consumed = sum(series, "caloriesConsumed");
  const calorieGoalPercent = consumed === 0 ? 0 : Math.min(consumed / calorieGoal, 1.4);

  return {
    stepGoalPercent: clamp(sum(series, "steps") / stepGoal),
    calorieGoalPercent: clamp(calorieGoalPercent),
    workoutGoalPercent: clamp(sum(series, "workouts") / workoutGoal)
  };
}

function buildAnalyticsInsights(summary: AnalyticsSummaryStats, progress: AnalyticsProgress, profile?: UserProfile) {
  const calorieGoalPercent = Math.round(progress.calorieGoalPercent * 100);
  const calorieRelation = calorieGoalPercent >= 103 ? "above" : calorieGoalPercent <= 97 ? "below" : "near";
  const calorieGoal = profile?.dailyCalorieGoal ?? 2000;
  const language = i18n.language;

  return [
    i18n.t("progress.insightSteps", {
      percent: formatLocalizedNumber(Math.abs(summary.stepChangePercent), language),
      direction: i18n.t(summary.stepChangePercent >= 0 ? "progress.more" : "progress.less")
    }),
    calorieRelation === "near"
      ? i18n.t("progress.insightCaloriesClose", {
          calories: formatLocalizedNumber(calorieGoal, language)
        })
      : i18n.t("progress.insightCaloriesOff", {
          percent: formatLocalizedNumber(Math.abs(100 - calorieGoalPercent), language),
          relation: i18n.t(calorieRelation === "above" ? "progress.above" : "progress.below")
        }),
    i18n.t("progress.insightWorkouts", {
      count: formatLocalizedNumber(summary.workoutsCompleted, language),
      encouragement: i18n.t(summary.workoutChangePercent >= 0 ? "progress.keepItUp" : "progress.tryScheduling")
    })
  ];
}

function getPeriodBounds(days: number, period: "current" | "previous" = "current") {
  const end = new Date();
  end.setHours(0, 0, 0, 0);
  end.setDate(end.getDate() + 1);

  const start = new Date(end);
  start.setDate(start.getDate() - days);

  if (period === "previous") {
    const previousEnd = new Date(start);
    const previousStart = new Date(previousEnd);
    previousStart.setDate(previousStart.getDate() - days);
    return { start: previousStart, end: previousEnd };
  }

  return { start, end };
}

function buildEmptySeries(start: Date, days: number) {
  return Array.from({ length: days }, (_, index) => {
    const date = new Date(start);
    date.setDate(date.getDate() + index);

    return {
      date: toDateKey(date),
      label: buildLabel(date, days)
    };
  });
}

function buildLabel(date: Date, days: number) {
  if (days <= 7) {
    return formatLocalizedDate(date, i18n.language, { weekday: "short" });
  }

  return formatLocalizedDate(date, i18n.language, { month: "short", day: "numeric" });
}

function estimateActiveCalories(steps: number, workoutMinutes: number, profile?: UserProfile) {
  const weight = profile?.weightKg ?? 75;
  const stepCalories = steps * Math.max(0.035, weight * 0.00055);
  const workoutCalories = workoutMinutes * Math.max(5, weight * 0.095);

  return Math.round(stepCalories + workoutCalories);
}

function getRangeDays(range: AnalyticsRange) {
  if (range === "month") {
    return 30;
  }

  if (range === "quarter") {
    return 90;
  }

  return 7;
}

function getRangeLabel(range: AnalyticsRange) {
  if (range === "month") {
    return i18n.t("progress.rangeDays", { count: formatLocalizedNumber(30, i18n.language) });
  }

  if (range === "quarter") {
    return i18n.t("progress.rangeDays", { count: formatLocalizedNumber(90, i18n.language) });
  }

  return i18n.t("progress.rangeDays", { count: formatLocalizedNumber(7, i18n.language) });
}

function percentChange(current: number, previous: number) {
  if (previous <= 0) {
    return current > 0 ? 100 : 0;
  }

  return Math.round(((current - previous) / previous) * 100);
}

function sum<T extends Record<string, unknown>>(items: T[], key: keyof T) {
  return Math.round(
    items.reduce((total, item) => {
      const value = item[key];
      return total + (typeof value === "number" ? value : 0);
    }, 0)
  );
}

function clamp(value: number) {
  return Math.min(Math.max(value, 0), 1);
}

function toDateKey(date: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
}

function getPdfModule() {
  try {
    return require("react-native-html-to-pdf") as {
      convert?: (options: { html: string; fileName: string; base64?: boolean }) => Promise<{ filePath?: string; uri?: string }>;
    };
  } catch {
    return undefined;
  }
}

async function exportReportForWeb(data: AnalyticsDashboardData, profile: UserProfile | undefined, fileName: string) {
  if (typeof document === "undefined") {
    return "Report generated.";
  }

  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 42;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;

  pdf.setFillColor(0, 107, 95);
  pdf.rect(0, 0, pageWidth, 96, "F");
  pdf.setTextColor(255, 255, 255);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(22);
  pdf.text(`Peefit ${data.rangeLabel} Progress Report`, margin, 44);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(11);
  pdf.text(`${profile?.fullName ?? "Peefit member"} progress summary generated from Peefit logs.`, margin, 66);
  y = 124;

  const cardGap = 12;
  const cardWidth = (contentWidth - cardGap * 2) / 3;
  drawStatCard(pdf, margin, y, cardWidth, "Total Steps", data.summary.totalSteps.toLocaleString());
  drawStatCard(pdf, margin + cardWidth + cardGap, y, cardWidth, "Calories Burned", data.summary.totalCaloriesBurned.toLocaleString());
  drawStatCard(pdf, margin + (cardWidth + cardGap) * 2, y, cardWidth, "Workouts", `${data.summary.workoutsCompleted}`);
  y += 96;

  pdf.setTextColor(18, 28, 42);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(15);
  pdf.text("Insights", margin, y);
  y += 24;

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(11);
  data.insights.forEach((insight) => {
    const lines = pdf.splitTextToSize(`- ${insight}`, contentWidth);
    pdf.text(lines, margin, y);
    y += lines.length * 14 + 8;
  });

  y += 10;
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(15);
  pdf.text("Daily Breakdown", margin, y);
  y += 22;

  drawTableHeader(pdf, margin, y, contentWidth);
  y += 24;

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  data.series.forEach((day) => {
    if (y > pageHeight - 56) {
      pdf.addPage();
      y = margin;
      drawTableHeader(pdf, margin, y, contentWidth);
      y += 24;
    }

    drawTableRow(pdf, margin, y, contentWidth, [
      day.label,
      day.steps.toLocaleString(),
      day.caloriesConsumed.toLocaleString(),
      day.caloriesBurned.toLocaleString(),
      `${day.workouts}`
    ]);
    y += 22;
  });

  pdf.save(`${fileName}.pdf`);

  return "PDF report downloaded.";
}

function drawStatCard(pdf: WebPdfDocument, x: number, y: number, width: number, label: string, value: string) {
  pdf.setDrawColor(186, 202, 197);
  pdf.setFillColor(248, 249, 255);
  pdf.roundedRect(x, y, width, 70, 10, 10, "FD");
  pdf.setTextColor(60, 74, 70);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  pdf.text(label.toUpperCase(), x + 12, y + 20);
  pdf.setTextColor(18, 28, 42);
  pdf.setFontSize(18);
  pdf.text(value, x + 12, y + 48);
}

function drawTableHeader(pdf: WebPdfDocument, x: number, y: number, width: number) {
  pdf.setFillColor(216, 226, 255);
  pdf.rect(x, y - 14, width, 22, "F");
  pdf.setTextColor(0, 26, 66);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9);
  drawTableCells(pdf, x, y, width, ["Day", "Steps", "Calories In", "Burned", "Workouts"]);
}

function drawTableRow(pdf: WebPdfDocument, x: number, y: number, width: number, cells: string[]) {
  pdf.setDrawColor(217, 227, 246);
  pdf.line(x, y + 8, x + width, y + 8);
  pdf.setTextColor(18, 28, 42);
  pdf.setFont("helvetica", "normal");
  drawTableCells(pdf, x, y, width, cells);
}

function drawTableCells(pdf: WebPdfDocument, x: number, y: number, width: number, cells: string[]) {
  const columnWidths = [0.22, 0.2, 0.22, 0.2, 0.16].map((fraction) => fraction * width);
  let cursor = x + 8;

  cells.forEach((cell, index) => {
    pdf.text(cell, cursor, y);
    cursor += columnWidths[index];
  });
}

type WebPdfDocument = {
  internal: {
    pageSize: {
      getWidth: () => number;
      getHeight: () => number;
    };
  };
  setFillColor: (...args: number[]) => void;
  setDrawColor: (...args: number[]) => void;
  setTextColor: (...args: number[]) => void;
  setFont: (name: string, style?: string) => void;
  setFontSize: (size: number) => void;
  rect: (x: number, y: number, width: number, height: number, style?: string) => void;
  roundedRect: (x: number, y: number, width: number, height: number, rx: number, ry: number, style?: string) => void;
  line: (x1: number, y1: number, x2: number, y2: number) => void;
  text: (text: string | string[], x: number, y: number) => void;
  splitTextToSize: (text: string, size: number) => string[];
  addPage: () => void;
  save: (fileName: string) => void;
};

function buildReportHtml(data: AnalyticsDashboardData, profile?: UserProfile) {
  const rows = data.series
    .map(
      (day) => `
        <tr>
          <td>${day.label}</td>
          <td>${day.steps.toLocaleString()}</td>
          <td>${day.caloriesConsumed.toLocaleString()}</td>
          <td>${day.caloriesBurned.toLocaleString()}</td>
          <td>${day.workouts}</td>
        </tr>`
    )
    .join("");

  return `
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: Arial, sans-serif; color: #121c2a; padding: 28px; }
          h1 { color: #006b5f; }
          .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
          .card { border: 1px solid #bacac5; border-radius: 12px; padding: 14px; }
          .label { color: #3c4a46; font-size: 12px; text-transform: uppercase; }
          .value { font-size: 26px; font-weight: 700; margin-top: 6px; }
          table { width: 100%; border-collapse: collapse; margin-top: 18px; }
          th, td { border-bottom: 1px solid #d9e3f6; padding: 9px; text-align: left; }
          li { margin-bottom: 8px; }
        </style>
      </head>
      <body>
        <h1>Peefit ${data.rangeLabel} Progress Report</h1>
        <p>${profile?.fullName ?? "Peefit member"} progress summary generated from Peefit logs.</p>
        <div class="grid">
          <div class="card"><div class="label">Steps</div><div class="value">${data.summary.totalSteps.toLocaleString()}</div></div>
          <div class="card"><div class="label">Calories Burned</div><div class="value">${data.summary.totalCaloriesBurned.toLocaleString()}</div></div>
          <div class="card"><div class="label">Workouts</div><div class="value">${data.summary.workoutsCompleted}</div></div>
        </div>
        <h2>Insights</h2>
        <ul>${data.insights.map((insight) => `<li>${insight}</li>`).join("")}</ul>
        <h2>Daily Breakdown</h2>
        <table>
          <thead><tr><th>Day</th><th>Steps</th><th>Calories In</th><th>Calories Burned</th><th>Workouts</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </body>
    </html>
  `;
}

function stripHtml(html: string) {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}
