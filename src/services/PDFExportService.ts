import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";

import type { UserProfile } from "../data/profile";
import type { BodyReportResult, ExtendedRiskLevel } from "./BodyReportService";

export async function exportBodyReportPDF(report: BodyReportResult, profile?: UserProfile) {
  const html = generateBodyReportHTML(report, profile);
  const fileName = `fitai-body-report-${new Date().toISOString().slice(0, 10)}`;

  if (Platform.OS === "web") {
    await exportBodyReportForWeb(report, profile, fileName);
    return `${fileName}.pdf`;
  }

  const { uri } = await Print.printToFileAsync({
    html,
    base64: false
  });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      UTI: "application/pdf",
      mimeType: "application/pdf",
      dialogTitle: "Share Body Report"
    });
  }

  return uri;
}

export function generateBodyReportHTML(report: BodyReportResult, profile?: UserProfile) {
  const generatedDate = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  const memberName = escapeHtml(profile?.fullName ?? "FitAI Member");
  const goal = escapeHtml(profile?.fitnessGoal ?? profile?.goal ?? report.fitnessGoal ?? "Maintain");
  const activity = escapeHtml(report.activityLevel.replace(/_/g, " "));
  const bodyFatDisplay = report.bodyFatPercent ? `${report.bodyFatPercent}%` : `Estimated ${report.estimatedBodyFatPercent}%`;
  const bmiPercent = Math.min(Math.max((report.bmi / 40) * 100, 2), 98);
  const scoreColor = report.healthScore >= 75 ? "#34D399" : report.healthScore >= 50 ? "#FBBF24" : "#F87171";

  return `
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <style>
          * { box-sizing: border-box; }
          body {
            margin: 0;
            background: #0A0A1A;
            color: #E7E0EE;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif;
            padding: 32px;
          }
          .report {
            max-width: 920px;
            margin: 0 auto;
            border: 1px solid rgba(255,255,255,0.12);
            border-radius: 24px;
            background: linear-gradient(180deg, rgba(255,255,255,0.06), rgba(255,255,255,0.025));
            overflow: hidden;
          }
          .header {
            display: flex;
            align-items: center;
            gap: 18px;
            padding: 26px;
            background: linear-gradient(135deg, #6C3CE1, #2D6A4F);
          }
          .mark {
            width: 70px;
            height: 70px;
            border-radius: 20px;
            display: flex;
            align-items: center;
            justify-content: center;
            background: rgba(255,255,255,0.16);
            border: 1px solid rgba(255,255,255,0.28);
            font-size: 18px;
            font-weight: 900;
          }
          h1 { margin: 0; font-size: 30px; line-height: 1.1; }
          .generated { margin-top: 6px; color: rgba(255,255,255,0.72); font-size: 12px; font-weight: 700; letter-spacing: 0.6px; text-transform: uppercase; }
          .content { padding: 22px; }
          .columns { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; align-items: start; }
          .stack { display: grid; gap: 18px; }
          .card {
            border-radius: 16px;
            overflow: hidden;
            border: 1px solid rgba(255,255,255,0.12);
            background: rgba(255,255,255,0.05);
          }
          .card-title {
            padding: 12px 16px;
            color: #fff;
            font-size: 12px;
            font-weight: 900;
            letter-spacing: 0.7px;
            text-transform: uppercase;
          }
          .purple { background: linear-gradient(90deg, #6C3CE1, #4A00E0); }
          .green { background: linear-gradient(90deg, #34D399, #0F766E); }
          .blue { background: linear-gradient(90deg, #47D6FF, #2563EB); }
          .yellow { background: linear-gradient(90deg, #FBBF24, #D97706); }
          .red { background: linear-gradient(90deg, #F87171, #991B1B); }
          .forest { background: linear-gradient(90deg, #2D6A4F, #1B4332); }
          .card-body { padding: 16px; display: grid; gap: 10px; }
          .row {
            display: flex;
            justify-content: space-between;
            gap: 12px;
            padding: 8px 0;
            border-bottom: 1px solid rgba(255,255,255,0.06);
          }
          .row:last-child { border-bottom: 0; }
          .label { color: rgba(255,255,255,0.5); font-size: 11px; font-weight: 800; text-transform: uppercase; }
          .value { color: #E7E0EE; font-size: 13px; font-weight: 800; text-align: right; }
          .hero-number { font-size: 28px; font-weight: 900; color: #CEBDFF; text-align: center; }
          .muted { color: rgba(255,255,255,0.48); font-size: 12px; text-align: center; }
          .badge {
            display: inline-block;
            border-radius: 999px;
            padding: 5px 10px;
            font-size: 10px;
            font-weight: 900;
            text-transform: uppercase;
          }
          .bmi-track {
            position: relative;
            height: 12px;
            margin: 24px 0 8px;
            border-radius: 999px;
            background: linear-gradient(90deg, #47D6FF 0 25%, #34D399 25% 50%, #FBBF24 50% 75%, #F87171 75% 100%);
          }
          .bmi-marker {
            position: absolute;
            top: -11px;
            left: ${bmiPercent}%;
            transform: translateX(-50%);
            min-width: 44px;
            padding: 5px 8px;
            border: 2px solid ${report.bmiColor};
            border-radius: 999px;
            background: #0A0A1A;
            color: #fff;
            font-size: 10px;
            font-weight: 900;
            text-align: center;
          }
          .bmi-labels { display: flex; justify-content: space-between; color: rgba(255,255,255,0.38); font-size: 9px; font-weight: 800; text-transform: uppercase; }
          .bar-row { display: grid; gap: 5px; }
          .bar-head { display: flex; justify-content: space-between; font-size: 12px; font-weight: 800; }
          .bar-track { height: 8px; border-radius: 999px; background: rgba(255,255,255,0.08); overflow: hidden; }
          .bar-fill { height: 100%; border-radius: 999px; }
          .risk { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 10px; border-radius: 12px; background: rgba(255,255,255,0.035); }
          .score { display: grid; gap: 8px; padding: 12px; border-radius: 12px; background: rgba(255,255,255,0.035); }
          .score-value { color: ${scoreColor}; font-size: 28px; font-weight: 900; }
          .recommendation { display: flex; gap: 10px; padding: 10px; border-radius: 12px; background: rgba(255,255,255,0.035); color: #CBC3D7; font-size: 12px; line-height: 1.45; }
          .accent { width: 4px; border-radius: 999px; background: #CEBDFF; flex: 0 0 4px; }
          .footer {
            margin-top: 20px;
            padding-top: 18px;
            border-top: 1px solid rgba(255,255,255,0.1);
            text-align: center;
            color: rgba(255,255,255,0.48);
            font-size: 11px;
            line-height: 1.5;
          }
          .disclaimer { margin-top: 6px; color: rgba(255,255,255,0.34); font-size: 10px; }
        </style>
      </head>
      <body>
        <main class="report">
          <section class="header">
            <div class="mark">FitAI</div>
            <div>
              <h1>FitAI Body Report</h1>
              <div class="generated">Generated: ${generatedDate}</div>
            </div>
          </section>

          <section class="content">
            <div class="columns">
              <div class="stack">
                <article class="card">
                  <div class="card-title purple">Personal Information</div>
                  <div class="card-body">
                    ${row("Name", memberName)}
                    ${row("Gender", report.gender)}
                    ${row("Age", `${report.age}`)}
                    ${row("Height", `${report.heightCm} cm`)}
                    ${row("Weight", `${report.weightKg} kg`)}
                    ${row("BMI", `${report.bmi} - ${report.bmiCategory}`)}
                    ${row("Goal", goal)}
                    ${row("Activity", activity)}
                  </div>
                </article>

                <article class="card">
                  <div class="card-title green">Nutrition Targets</div>
                  <div class="card-body">
                    <div class="hero-number">${report.caloricNeeds.target} kcal</div>
                    <div class="muted">Daily recommended target</div>
                    ${macroBar("Carbs", report.carbsTargetG, report.macroDistribution.carbs, "#FBBF24")}
                    ${macroBar("Protein", report.proteinTargetG, report.macroDistribution.protein, "#CEBDFF")}
                    ${macroBar("Fat", report.fatTargetG, report.macroDistribution.fat, "#F87171")}
                  </div>
                </article>

                <article class="card">
                  <div class="card-title purple">Recommendations</div>
                  <div class="card-body">
                    ${report.recommendations.map((item, index) => recommendation(item, index)).join("")}
                  </div>
                </article>
              </div>

              <div class="stack">
                <article class="card">
                  <div class="card-title blue">Healthy Weight Range</div>
                  <div class="card-body">
                    <div class="hero-number">${report.idealWeightMinKg} - ${report.idealWeightMaxKg} kg</div>
                    <div class="muted">Based on BMI 18.5-24.9</div>
                    <div class="bmi-track"><div class="bmi-marker">${report.bmi}</div></div>
                    <div class="bmi-labels"><span>Under</span><span>Normal</span><span>Over</span><span>Obese</span></div>
                  </div>
                </article>

                <article class="card">
                  <div class="card-title yellow">Body Composition</div>
                  <div class="card-body">
                    ${row("Body Fat", bodyFatDisplay)}
                    ${row("Lean Body Mass", `${report.leanBodyMassKg} kg`)}
                    ${row("Muscle Mass", `${report.muscleMassPercent}%`)}
                    ${row("Waist-Hip Ratio", report.waistToHipRatio ? `${report.waistToHipRatio}` : "Not provided")}
                    ${row("Waist-Height Ratio", report.waistToHeightRatio ? `${report.waistToHeightRatio}` : "Not provided")}
                    ${row("Obesity Class", `<span class="badge" style="color:${report.obesityClassification.color};background:${report.obesityClassification.color}22;">${report.obesityClassification.label}</span>`)}
                  </div>
                </article>

                <article class="card">
                  <div class="card-title red">Health Risk Assessment</div>
                  <div class="card-body">
                    <div class="score"><div class="score-value">${report.healthScore}/100</div><div class="label">Overall Health Score</div></div>
                    ${riskRow("Cardiovascular", report.cardiovascularRisk)}
                    ${riskRow("Metabolic", report.metabolicRisk)}
                    ${riskRow("Visceral Fat", report.visceralFatRisk.level)}
                  </div>
                </article>

                <article class="card">
                  <div class="card-title forest">Exercise Prescription</div>
                  <div class="card-body">
                    ${report.exercisePrescription.map((item) => `
                      <div class="row">
                        <span class="label">${escapeHtml(item.title)}</span>
                        <span class="value">${escapeHtml(item.frequency)} - ${item.caloriesBurned} kcal/session</span>
                      </div>
                    `).join("")}
                    ${row("Projected Change", `${report.weeklyWeightLossProjectionKg} kg/week`)}
                  </div>
                </article>
              </div>
            </div>

            <footer class="footer">
              <strong>FitAI</strong> - Your All-in-One Health Companion - www.fitai.app - @fitai
              <div class="disclaimer">This report is for informational purposes only. Consult a healthcare professional for medical advice.</div>
            </footer>
          </section>
        </main>
      </body>
    </html>
  `;
}

function row(label: string, value: string) {
  return `<div class="row"><span class="label">${escapeHtml(label)}</span><span class="value">${value}</span></div>`;
}

function macroBar(label: string, grams: number, percent: number, color: string) {
  return `
    <div class="bar-row">
      <div class="bar-head"><span>${escapeHtml(label)}</span><span>${grams}g (${percent}%)</span></div>
      <div class="bar-track"><div class="bar-fill" style="width:${Math.min(Math.max(percent, 0), 100)}%;background:${color};"></div></div>
    </div>
  `;
}

function riskRow(label: string, value: ExtendedRiskLevel) {
  const color = riskColor(value);
  return `
    <div class="risk">
      <span class="label">${escapeHtml(label)}</span>
      <span class="badge" style="color:${color};background:${color}22;">${value}</span>
    </div>
  `;
}

function recommendation(value: string, index: number) {
  const colors = ["#CEBDFF", "#47D6FF", "#34D399", "#FBBF24", "#F87171"];
  return `<div class="recommendation"><span class="accent" style="background:${colors[index % colors.length]};"></span><span>${escapeHtml(value)}</span></div>`;
}

function riskColor(value: ExtendedRiskLevel) {
  if (value === "Low") {
    return "#34D399";
  }
  if (value === "Medium") {
    return "#FBBF24";
  }
  if (value === "High") {
    return "#F87171";
  }
  return "#6B7280";
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

async function exportBodyReportForWeb(report: BodyReportResult, profile: UserProfile | undefined, fileName: string) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "pt", format: "a4" });
  const margin = 42;
  let y = 42;

  pdf.setFillColor(108, 60, 225);
  pdf.rect(0, 0, pdf.internal.pageSize.getWidth(), 96, "F");
  pdf.setTextColor(255, 255, 255);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(22);
  pdf.text("FitAI Body Report", margin, y);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(11);
  pdf.text(`${profile?.fullName ?? "FitAI member"} health assessment summary`, margin, y + 22);
  y = 126;

  drawPdfMetric(pdf, margin, y, "BMI", `${report.bmi}`, report.bmiCategory);
  drawPdfMetric(pdf, margin + 170, y, "BMR", `${report.bmr}`, "kcal/day");
  drawPdfMetric(pdf, margin + 340, y, "Target", `${report.caloricNeeds.target}`, "kcal/day");
  y += 106;

  drawPdfMetric(pdf, margin, y, "Health Score", `${report.healthScore}/100`, "overall");
  drawPdfMetric(pdf, margin + 170, y, "Cardio Risk", report.cardiovascularRisk, "screening");
  drawPdfMetric(pdf, margin + 340, y, "Metabolic Risk", report.metabolicRisk, "screening");
  y += 106;

  pdf.setTextColor(18, 28, 42);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(15);
  pdf.text("Healthy Weight Range", margin, y);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(12);
  pdf.text(`${report.idealWeightMinKg} kg - ${report.idealWeightMaxKg} kg based on BMI 18.5-24.9`, margin, y + 22);
  y += 58;

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(15);
  pdf.text("Body Composition", margin, y);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(11);
  pdf.text(`Body fat: ${report.bodyFatPercent ? `${report.bodyFatPercent}%` : `Estimated ${report.estimatedBodyFatPercent}%`}`, margin, y + 22);
  pdf.text(`Lean body mass: ${report.leanBodyMassKg} kg`, margin, y + 38);
  pdf.text(`Waist-to-height ratio: ${report.waistToHeightRatio ?? "Not provided"}`, margin, y + 54);
  y += 84;

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(15);
  pdf.text("Nutrition Targets", margin, y);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(11);
  pdf.text(`Protein ${report.proteinTargetG}g - Carbs ${report.carbsTargetG}g - Fat ${report.fatTargetG}g`, margin, y + 22);
  y += 58;

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(15);
  pdf.text("Exercise Prescription", margin, y);
  y += 22;
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(10);
  report.exercisePrescription.forEach((item) => {
    const lines = pdf.splitTextToSize(`- ${item.title}: ${item.frequency}, ~${item.caloriesBurned} kcal/session. ${item.note}`, 500);
    pdf.text(lines, margin, y);
    y += lines.length * 12 + 8;
  });
  y += 10;

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(15);
  pdf.text("Recommendations", margin, y);
  y += 24;
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(11);
  report.recommendations.forEach((recommendationText) => {
    const lines = pdf.splitTextToSize(`- ${recommendationText}`, 500);
    pdf.text(lines, margin, y);
    y += lines.length * 14 + 10;
  });

  pdf.save(`${fileName}.pdf`);
}

function drawPdfMetric(pdf: WebPdfDocument, x: number, y: number, label: string, value: string, unit: string) {
  pdf.setDrawColor(186, 202, 197);
  pdf.setFillColor(248, 249, 255);
  pdf.roundedRect(x, y, 150, 74, 10, 10, "FD");
  pdf.setTextColor(60, 74, 70);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  pdf.text(label, x + 12, y + 20);
  pdf.setTextColor(18, 28, 42);
  pdf.setFontSize(18);
  pdf.text(value, x + 12, y + 46);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.text(unit, x + 12, y + 62);
}

type WebPdfDocument = {
  internal: {
    pageSize: {
      getWidth: () => number;
    };
  };
  setFillColor: (...args: number[]) => void;
  setDrawColor: (...args: number[]) => void;
  setTextColor: (...args: number[]) => void;
  setFont: (name: string, style?: string) => void;
  setFontSize: (size: number) => void;
  rect: (x: number, y: number, width: number, height: number, style?: string) => void;
  roundedRect: (x: number, y: number, width: number, height: number, rx: number, ry: number, style?: string) => void;
  text: (text: string | string[], x: number, y: number) => void;
  splitTextToSize: (text: string, size: number) => string[];
  save: (fileName: string) => void;
};
