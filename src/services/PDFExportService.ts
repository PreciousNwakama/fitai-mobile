import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";

import type { UserProfile } from "../data/profile";
import type { BodyReportResult, ExtendedRiskLevel } from "./BodyReportService";

export type PDFExportProgressStage = "preparing" | "generating" | "sharing" | "complete";
export type PDFExportProgressCallback = (stage: PDFExportProgressStage, message: string) => void;

const progressMessages: Record<PDFExportProgressStage, string> = {
  preparing: "Preparing report...",
  generating: "Generating PDF...",
  sharing: "Opening share dialog...",
  complete: "Body report PDF generated."
};

export async function exportBodyReportPDF(report: BodyReportResult, profile?: UserProfile, onProgress?: PDFExportProgressCallback) {
  reportProgress(onProgress, "preparing");
  await yieldToUi();

  const html = generateBodyReportHTML(report, profile);
  const fileName = `fitai-body-report-${new Date().toISOString().slice(0, 10)}`;

  if (Platform.OS === "web") {
    await exportBodyReportForWeb(report, profile, fileName, onProgress);
    reportProgress(onProgress, "complete");
    return `${fileName}.pdf`;
  }

  reportProgress(onProgress, "generating");
  await yieldToUi();

  const { uri } = await withTimeout(
    Print.printToFileAsync({
      html,
      base64: false
    }),
    60000,
    "PDF generation timed out. Please try again."
  );

  if (await Sharing.isAvailableAsync()) {
    reportProgress(onProgress, "sharing");
    await yieldToUi();

    await withTimeout(
      Sharing.shareAsync(uri, {
        UTI: "application/pdf",
        mimeType: "application/pdf",
        dialogTitle: "Share Body Report"
      }),
      60000,
      "Share dialog timed out. Please try again."
    );
  }

  reportProgress(onProgress, "complete");
  return uri;
}

export function generateBodyReportHTML(report: BodyReportResult, profile?: UserProfile) {
  const generatedDate = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  const memberName = escapeHtml(profile?.fullName ?? "FitAI Member");
  const goal = escapeHtml(profile?.fitnessGoal ?? profile?.goal ?? report.fitnessGoal ?? "Maintain");
  const activity = escapeHtml(report.activityLevel.replace(/_/g, " "));
  const bodyFatDisplay = report.bodyFatPercent ? `${report.bodyFatPercent}%` : `Estimated ${report.estimatedBodyFatPercent}%`;
  const bmiPercent = Math.min(Math.max((report.bmi / 40) * 100, 2), 98);
  const bmiColor = report.obesityClassification.color || report.bmiColor;
  const scoreColor = report.healthScore >= 75 ? "#34D399" : report.healthScore >= 50 ? "#FBBF24" : "#F87171";
  const scoreLabel = report.healthScore >= 75 ? "Good" : report.healthScore >= 50 ? "Moderate" : "Needs Attention";
  const strength = report.exercisePrescription[0];
  const cardio = report.exercisePrescription[1];
  const daily = report.exercisePrescription[2];

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>FitAI Body Report</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <style>
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body {
            background: #0A0A1A;
            color: #E7E0EE;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif;
            padding: 32px;
            max-width: 1000px;
            margin: 0 auto;
          }
          .report {
            width: 100%;
          }
          .header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 30px 40px;
            margin-bottom: 24px;
            border-radius: 20px;
            background: linear-gradient(135deg, #6C3CE1, #4A00E0);
            box-shadow: 0 20px 50px rgba(108,60,225,0.2);
          }
          .logo { color: #FFFFFF; font-size: 32px; font-weight: 900; letter-spacing: -0.5px; }
          .logo span { color: #CEBDFF; }
          .subtitle { color: rgba(255,255,255,0.72); font-size: 14px; margin-top: 2px; }
          .date { color: rgba(255,255,255,0.72); font-size: 13px; font-weight: 700; text-align: right; }
          .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px; }
          .column { display: grid; gap: 20px; }
          .card {
            break-inside: avoid;
            border-radius: 16px;
            overflow: hidden;
            border: 1px solid rgba(255,255,255,0.08);
            background: rgba(255,255,255,0.04);
          }
          .full-width { grid-column: 1 / -1; margin-bottom: 20px; }
          .card-header {
            padding: 12px 16px;
            color: #FFFFFF;
            font-size: 11px;
            font-weight: 800;
            letter-spacing: 1px;
            text-transform: uppercase;
          }
          .purple { background: linear-gradient(135deg, #6C3CE1, #4A00E0); }
          .teal { background: linear-gradient(135deg, #0D9488, #0F766E); }
          .coral { background: linear-gradient(135deg, #F87171, #EF4444); }
          .blue { background: linear-gradient(135deg, #38BDF8, #0284C7); }
          .gold { background: linear-gradient(135deg, #FBBF24, #D97706); }
          .forest { background: linear-gradient(135deg, #2D6A4F, #1B4332); }
          .card-body { padding: 16px; }
          .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 16px; }
          .info-item, .risk-item {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 10px;
            padding: 6px 0;
            border-bottom: 1px solid rgba(255,255,255,0.03);
          }
          .info-label, .risk-label { color: rgba(255,255,255,0.55); font-size: 13px; }
          .info-value { color: #E7E0EE; font-size: 13px; font-weight: 700; text-align: right; }
          .hero-number { color: #CEBDFF; font-size: 28px; font-weight: 900; text-align: center; margin: 4px 0 8px; }
          .muted { color: rgba(255,255,255,0.34); font-size: 12px; text-align: center; margin-bottom: 10px; }
          .badge {
            display: inline-block;
            border-radius: 999px;
            padding: 3px 14px;
            font-size: 12px;
            font-weight: 800;
          }
          .bmi-value { display: inline-block; font-size: 42px; font-weight: 900; color: ${bmiColor}; }
          .bmi-category { display: inline-block; margin-left: 12px; padding: 4px 16px; border-radius: 20px; color: ${bmiColor}; background: ${bmiColor}22; font-size: 14px; font-weight: 800; vertical-align: middle; }
          .bmi-scale { margin: 16px 0 8px; padding: 12px 16px; border: 1px solid rgba(255,255,255,0.04); border-radius: 12px; background: rgba(255,255,255,0.02); }
          .bmi-track {
            position: relative;
            height: 8px;
            border-radius: 4px;
            background: linear-gradient(to right, #47D6FF, #34D399, #FBBF24, #F87171);
          }
          .bmi-marker {
            position: absolute;
            top: -10px;
            left: ${bmiPercent}%;
            width: 4px;
            height: 28px;
            background: #FFFFFF;
            border-radius: 2px;
            box-shadow: 0 0 12px rgba(255,255,255,0.4);
          }
          .bmi-labels { display: flex; justify-content: space-between; margin-top: 6px; color: rgba(255,255,255,0.32); font-size: 9px; }
          .health-score-container { display: flex; align-items: center; gap: 20px; padding: 8px 0 12px; }
          .health-score-circle { width: 72px; height: 72px; border-radius: 50%; display: flex; flex-direction: column; align-items: center; justify-content: center; border: 4px solid ${scoreColor}; flex-shrink: 0; }
          .health-score-number { color: ${scoreColor}; font-size: 24px; font-weight: 900; }
          .health-score-label { color: ${scoreColor}; font-size: 9px; text-transform: uppercase; letter-spacing: 0.5px; }
          .risk-badge { padding: 3px 14px; border-radius: 12px; font-size: 12px; font-weight: 800; }
          .macro-item { margin: 7px 0; }
          .macro-row { display: flex; justify-content: space-between; font-size: 13px; }
          .macro-label { color: rgba(255,255,255,0.55); }
          .macro-value { font-weight: 800; }
          .macro-track { height: 5px; margin-top: 4px; overflow: hidden; border-radius: 3px; background: rgba(255,255,255,0.06); }
          .macro-fill { height: 100%; border-radius: 3px; }
          .rec-item { display: flex; gap: 10px; align-items: flex-start; padding: 7px 0; color: rgba(255,255,255,0.72); font-size: 13px; line-height: 1.4; }
          .rec-bullet { color: #6C3CE1; font-weight: 900; flex-shrink: 0; }
          .exercise-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 16px; }
          .exercise-card { padding: 12px; border: 1px solid rgba(255,255,255,0.04); border-radius: 12px; background: rgba(255,255,255,0.025); text-align: center; }
          .exercise-label { color: rgba(255,255,255,0.34); font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px; }
          .exercise-value { margin: 4px 0; font-size: 20px; font-weight: 900; }
          .exercise-meta { color: rgba(255,255,255,0.46); font-size: 12px; }
          .empty-state { margin-top: 10px; padding: 12px; border: 1px dashed rgba(255,255,255,0.08); border-radius: 10px; color: rgba(255,255,255,0.38); font-size: 13px; text-align: center; }
          .footer {
            margin-top: 24px;
            padding: 20px;
            border-top: 1px solid rgba(255,255,255,0.06);
            text-align: center;
          }
          .footer-brand { color: rgba(255,255,255,0.5); font-size: 14px; font-weight: 700; }
          .footer-link { color: #6C3CE1; font-size: 13px; text-decoration: none; }
          .footer-disclaimer {
            margin-top: 6px;
            color: rgba(255,255,255,0.24);
            font-size: 10px;
          }
          @media print { body { background: #0A0A1A; padding: 20px; } .card { break-inside: avoid; } }
        </style>
      </head>
      <body>
        <main class="report">
          <div class="header">
            <div>
              <div class="logo">Fit<span>AI</span></div>
              <div class="subtitle">Body Report</div>
            </div>
            <div class="date">${generatedDate}</div>
          </div>

          <div class="grid">
            <div class="column">
              <div class="card">
                  <div class="card-header purple">Personal Information</div>
                  <div class="card-body">
                    <div class="info-grid">
                      ${infoItem("Name", memberName)}
                      ${infoItem("Gender", report.gender)}
                      ${infoItem("Age", `${report.age}`)}
                      ${infoItem("Height", `${report.heightCm} cm`)}
                      ${infoItem("Weight", `${report.weightKg} kg`)}
                      ${infoItem("Goal", goal)}
                      ${infoItem("Activity", activity)}
                      ${infoItem("BMI", `${report.bmi} <span style="color:${bmiColor};font-weight:800;">${report.obesityClassification.label}</span>`)}
                    </div>
                  </div>
              </div>

              <div class="card">
                  <div class="card-header blue">Healthy Weight Range</div>
                  <div class="card-body">
                    <div style="text-align:center;">
                      <span class="bmi-value">${report.bmi}</span>
                      <span class="bmi-category">${report.bmiCategory}</span>
                    </div>
                    <div class="hero-number" style="font-size:20px;">${report.idealWeightMinKg} kg - ${report.idealWeightMaxKg} kg</div>
                    <div class="muted">based on BMI 18.5-24.9</div>
                    <div class="bmi-scale">
                      <div class="bmi-track"><div class="bmi-marker"></div></div>
                      <div class="bmi-labels"><span>Underweight</span><span>Normal</span><span>Overweight</span><span>Obese</span></div>
                    </div>
                  </div>
              </div>

              <div class="card">
                  <div class="card-header teal">Body Composition</div>
                  <div class="card-body">
                    <div class="info-grid">
                      ${infoItem("Body Fat", bodyFatDisplay)}
                      ${infoItem("Lean Mass", `${report.leanBodyMassKg} kg`)}
                      ${infoItem("Muscle Mass", `${report.muscleMassPercent}%`)}
                      ${infoItem("Waist-Height Ratio", report.waistToHeightRatio ? `${report.waistToHeightRatio}` : "Not provided")}
                      ${infoItem("Waist-Hip Ratio", report.waistToHipRatio ? `${report.waistToHipRatio}` : "Not provided")}
                      ${infoItem("Obesity Class", `<span style="color:${bmiColor};font-weight:800;">${report.obesityClassification.label}</span>`)}
                    </div>
                    ${!report.bodyFatPercent || !report.waistCm ? `<div class="empty-state">Add body fat % and waist for a more complete analysis</div>` : ""}
                  </div>
              </div>
            </div>

            <div class="column">
              <div class="card">
                  <div class="card-header coral">Health Risk Assessment</div>
                  <div class="card-body">
                    <div class="health-score-container">
                      <div class="health-score-circle">
                        <span class="health-score-number">${report.healthScore}</span>
                        <span class="health-score-label">Score</span>
                      </div>
                      <div>
                        <div style="color:${scoreColor};font-size:16px;font-weight:800;">${scoreLabel}</div>
                        <div style="color:rgba(255,255,255,0.34);font-size:12px;">${report.healthScore >= 75 ? "You're on the right track" : report.healthScore >= 50 ? "Some areas can improve" : "Consider professional guidance"}</div>
                      </div>
                    </div>
                    ${riskItem("Cardiovascular Risk", report.cardiovascularRisk)}
                    ${riskItem("Metabolic Risk", report.metabolicRisk)}
                    ${riskItem("Visceral Fat Risk", report.visceralFatRisk.level)}
                  </div>
              </div>

              <div class="card">
                  <div class="card-header gold">Nutrition Targets</div>
                  <div class="card-body">
                    <div class="hero-number">${report.caloricNeeds.target} kcal</div>
                    <div class="muted">Daily Recommended Intake</div>
                    ${macroItem("Protein", report.proteinTargetG, Math.min((report.proteinTargetG / 300) * 100, 100), "#CEBDFF")}
                    ${macroItem("Carbs", report.carbsTargetG, Math.min((report.carbsTargetG / 500) * 100, 100), "#38BDF8")}
                    ${macroItem("Fat", report.fatTargetG, Math.min((report.fatTargetG / 120) * 100, 100), "#F87171")}
                  </div>
              </div>

              <div class="card">
                  <div class="card-header teal">Weight Projection</div>
                  <div class="card-body">
                    <div class="info-grid">
                      ${infoItem("Maintenance", `${report.caloricNeeds.maintenance} kcal`)}
                      ${infoItem("Target Intake", `${report.caloricNeeds.target} kcal`)}
                    </div>
                    ${report.caloricNeeds.deficit > 0 ? `<div style="padding:8px 0;text-align:center;color:#34D399;font-weight:800;font-size:14px;">${report.caloricNeeds.deficit} kcal deficit per day</div><div style="padding:4px 0;text-align:center;color:rgba(255,255,255,0.34);font-size:12px;">Estimated weekly loss: ${report.caloricNeeds.weeklyLoss.toFixed(2)} kg</div>` : ""}
                    ${report.caloricNeeds.deficit < 0 ? `<div style="padding:8px 0;text-align:center;color:#FBBF24;font-weight:800;font-size:14px;">${Math.abs(report.caloricNeeds.deficit)} kcal surplus per day</div><div style="padding:4px 0;text-align:center;color:rgba(255,255,255,0.34);font-size:12px;">Estimated weekly gain: ${Math.abs(report.caloricNeeds.weeklyLoss).toFixed(2)} kg</div>` : ""}
                  </div>
              </div>
            </div>
          </div>

          <div class="card full-width">
            <div class="card-header purple">Recommendations</div>
            <div class="card-body">
              ${report.recommendations.map((item) => `<div class="rec-item"><span class="rec-bullet">•</span><span>${escapeHtml(item)}</span></div>`).join("")}
              <div class="rec-item"><span class="rec-bullet">•</span><span>Use this as a planning signal, not a diagnosis.</span></div>
            </div>
          </div>

          <div class="card full-width">
            <div class="card-header blue">Exercise Prescription</div>
            <div class="card-body">
              <div class="exercise-grid">
                ${exerciseBlock("Strength", strength?.frequency ?? "2-5 days", strength?.caloriesBurned ?? 0, "#CEBDFF")}
                ${exerciseBlock("Zone 2 Cardio", cardio?.frequency ?? "2-3 days", cardio?.caloriesBurned ?? 0, "#38BDF8")}
                ${exerciseBlock("Daily Movement", daily?.frequency ?? "Most days", daily?.caloriesBurned ?? 0, "#34D399")}
              </div>
              <div style="margin-top:12px;color:rgba(255,255,255,0.54);font-size:13px;text-align:center;">${escapeHtml(strength?.note ?? "Prioritize full-body compound movements and progressive overload.")}</div>
            </div>
          </div>

          <div class="footer">
            <div class="footer-brand">FitAI · Your All-in-One Health Companion</div>
            <div style="margin:4px 0;"><span class="footer-link">www.fitai.app</span> · <span class="footer-link">@fitai</span></div>
            <div class="footer-disclaimer">This report is for informational purposes only. Consult a healthcare professional for medical advice.</div>
          </div>
        </main>
      </body>
    </html>
  `;
}

function infoItem(label: string, value: string) {
  return `<div class="info-item"><span class="info-label">${escapeHtml(label)}</span><span class="info-value">${value}</span></div>`;
}

function riskItem(label: string, value: ExtendedRiskLevel) {
  const color = riskColor(value);
  return `
    <div class="risk-item">
      <span class="risk-label">${escapeHtml(label)}</span>
      <span class="risk-badge" style="background:${color}22;color:${color};">${value}</span>
    </div>
  `;
}

function macroItem(label: string, grams: number, percent: number, color: string) {
  return `
    <div class="macro-item">
      <div class="macro-row"><span class="macro-label">${escapeHtml(label)}</span><span class="macro-value">${grams}g</span></div>
      <div class="macro-track"><div class="macro-fill" style="width:${Math.min(Math.max(percent, 0), 100)}%;background:${color};"></div></div>
    </div>
  `;
}

function exerciseBlock(label: string, frequency: string, calories: number, color: string) {
  return `
    <div class="exercise-card">
      <div class="exercise-label">${escapeHtml(label)}</div>
      <div class="exercise-value" style="color:${color};">${escapeHtml(frequency)}</div>
      <div class="exercise-meta">${calories} kcal/session</div>
    </div>
  `;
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

async function exportBodyReportForWeb(report: BodyReportResult, profile: UserProfile | undefined, fileName: string, onProgress?: PDFExportProgressCallback) {
  const { jsPDF } = await import("jspdf");
  reportProgress(onProgress, "generating");
  await yieldToUi();

  const html = generateBodyReportHTML(report, profile);
  const pdf = new jsPDF({ unit: "pt", format: "a4", orientation: "portrait" });

  if (typeof document === "undefined") {
    reportProgress(onProgress, "sharing");
    await yieldToUi();
    pdf.text("FitAI Body Report", 40, 40);
    pdf.save(`${fileName}.pdf`);
    return;
  }

  const container = document.createElement("div");
  container.innerHTML = html;
  container.style.width = "1000px";
  container.style.background = "#0A0A1A";
  container.style.position = "fixed";
  container.style.left = "-10000px";
  container.style.top = "0";
  document.body.appendChild(container);

  try {
    await withTimeout(
      new Promise<void>((resolve) => {
        setTimeout(() => {
          pdf.html(container, {
            callback: (doc) => {
              reportProgress(onProgress, "sharing");
              setTimeout(() => {
                doc.save(`${fileName}.pdf`);
                resolve();
              }, 80);
            },
            width: 515,
            windowWidth: 1000,
            margin: [24, 24, 24, 24],
            autoPaging: "text"
          });
        }, 80);
      }),
      60000,
      "PDF generation timed out. Please try again."
    );
  } finally {
    if (container.parentNode) {
      container.parentNode.removeChild(container);
    }
  }
}

function reportProgress(onProgress: PDFExportProgressCallback | undefined, stage: PDFExportProgressStage) {
  onProgress?.(stage, progressMessages[stage]);
}

function yieldToUi(timeoutMs = 80) {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, timeoutMs);
  });
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, message: string) {
  let timeout: ReturnType<typeof setTimeout> | undefined;

  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timeout = setTimeout(() => reject(new Error(message)), timeoutMs);
      })
    ]);
  } finally {
    if (timeout) {
      clearTimeout(timeout);
    }
  }
}
