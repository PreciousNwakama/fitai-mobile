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

type InterruptiblePrintOptions = Parameters<typeof Print.printToFileAsync>[0] & {
  interruptible?: boolean;
};

export function generateReportHTML(report: BodyReportResult, profile?: UserProfile) {
  return generateBodyReportHTML(report, profile);
}

export async function exportBodyReportPDF(report: BodyReportResult, profile?: UserProfile, onProgress?: PDFExportProgressCallback) {
  reportProgress(onProgress, "preparing");
  await releaseUi(2);

  const html = generateReportHTML(report, profile);
  const fileName = `fitai-body-report-${new Date().toISOString().slice(0, 10)}`;
  await releaseUi(2);

  if (Platform.OS === "web") {
    await exportBodyReportForWeb(html, fileName, onProgress);
    reportProgress(onProgress, "complete");
    return `${fileName}.pdf`;
  }

  reportProgress(onProgress, "generating");
  await releaseUi(2);

  const printOptions: InterruptiblePrintOptions = {
    html,
    base64: false,
    interruptible: true
  };

  const { uri } = await withTimeout(
    Print.printToFileAsync(printOptions),
    60000,
    "PDF generation timed out. Please try again."
  );

  if (await Sharing.isAvailableAsync()) {
    reportProgress(onProgress, "sharing");
    await releaseUi(2);

    await withTimeout(
      Sharing.shareAsync(uri, {
        UTI: Platform.OS === "ios" ? "application/pdf" : undefined,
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
  const bmiColor = report.obesityClassification.color || report.bmiColor;
  const bmiPercent = Math.min(Math.max((report.bmi / 40) * 100, 2), 98);
  const scoreColor = report.healthScore >= 70 ? "#34D399" : report.healthScore >= 40 ? "#FBBF24" : "#F87171";
  const scoreLabel = report.healthScore >= 70 ? "Good" : report.healthScore >= 40 ? "Moderate" : "Needs Attention";
  const bodyFatDisplay = report.bodyFatPercent ? `${report.bodyFatPercent}%` : `Estimated ${report.estimatedBodyFatPercent}%`;
  const activity = report.activityLevel.replace(/_/g, " ");
  const goal = profile?.fitnessGoal ?? profile?.goal ?? report.fitnessGoal ?? "Maintain";
  const strength = report.exercisePrescription[0];
  const cardio = report.exercisePrescription[1];
  const daily = report.exercisePrescription[2];

  return `
<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Peefit Body Report</title>
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      body {
        width: 100%;
        max-width: 960px;
        margin: 0 auto;
        padding: 20px;
        background: #0A0A1A;
        color: #E7E0EE;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif;
      }
      .header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 14px;
        padding: 20px 26px;
        border-radius: 18px;
        background: linear-gradient(135deg, #6C3CE1, #4A00E0);
      }
      .logo { color: #fff; font-size: 30px; font-weight: 900; letter-spacing: -0.4px; }
      .logo span { color: #CEBDFF; }
      .subtitle, .date { color: rgba(255,255,255,0.72); font-size: 13px; font-weight: 700; }
      .date { text-align: right; }
      .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
      .stack { display: grid; gap: 12px; }
      .card {
        break-inside: avoid;
        overflow: hidden;
        border: 1px solid rgba(255,255,255,0.08);
        border-radius: 14px;
        background: rgba(255,255,255,0.04);
      }
      .full { grid-column: 1 / -1; margin-top: 0; }
      .page-two-start { page-break-before: always; break-before: page; }
      .page-two-follow { margin-top: 12px; }
      .card-title {
        padding: 9px 13px;
        color: #fff;
        font-size: 10px;
        font-weight: 900;
        letter-spacing: 0.8px;
        text-transform: uppercase;
      }
      .purple { background: linear-gradient(135deg, #6C3CE1, #4A00E0); }
      .blue { background: linear-gradient(135deg, #38BDF8, #0284C7); }
      .teal { background: linear-gradient(135deg, #0D9488, #0F766E); }
      .coral { background: linear-gradient(135deg, #F87171, #EF4444); }
      .gold { background: linear-gradient(135deg, #FBBF24, #D97706); }
      .body { padding: 12px; }
      .info-grid { display: grid; grid-template-columns: 1fr 1fr; column-gap: 16px; }
      .info, .risk {
        display: flex;
        justify-content: space-between;
        gap: 10px;
        padding: 4px 0;
        border-bottom: 1px solid rgba(255,255,255,0.03);
      }
      .label, .risk-label { color: rgba(255,255,255,0.56); font-size: 12px; }
      .value { color: #E7E0EE; font-size: 12px; font-weight: 800; text-align: right; }
      .bmi-row { display: flex; align-items: center; justify-content: center; gap: 10px; }
      .bmi-value { color: ${bmiColor}; font-size: 36px; font-weight: 900; }
      .badge {
        display: inline-block;
        padding: 4px 13px;
        border-radius: 999px;
        font-size: 12px;
        font-weight: 900;
      }
      .bmi-scale {
        margin-top: 10px;
        padding: 9px 11px;
        border: 1px solid rgba(255,255,255,0.05);
        border-radius: 12px;
        background: rgba(255,255,255,0.02);
      }
      .bmi-track {
        position: relative;
        height: 7px;
        border-radius: 999px;
        background: linear-gradient(to right, #47D6FF, #34D399, #FBBF24, #F87171);
      }
      .bmi-marker {
        position: absolute;
        top: -8px;
        left: ${bmiPercent}%;
        width: 4px;
        height: 23px;
        border-radius: 999px;
        background: #fff;
        box-shadow: 0 0 10px rgba(255,255,255,0.45);
      }
      .bmi-labels { display: flex; justify-content: space-between; margin-top: 5px; color: rgba(255,255,255,0.32); font-size: 8px; }
      .hero { color: #CEBDFF; font-size: 20px; font-weight: 900; text-align: center; }
      .muted { color: rgba(255,255,255,0.36); font-size: 11px; text-align: center; margin-top: 3px; }
      .score { display: flex; align-items: center; gap: 16px; }
      .score-ring {
        width: 66px;
        height: 66px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        border: 4px solid ${scoreColor};
        border-radius: 50%;
      }
      .score-number { color: ${scoreColor}; font-size: 21px; font-weight: 900; }
      .score-copy { color: ${scoreColor}; font-size: 15px; font-weight: 900; }
      .risk-badge { padding: 3px 11px; border-radius: 999px; font-size: 11px; font-weight: 900; }
      .macro { margin-bottom: 8px; }
      .macro-row { display: flex; justify-content: space-between; color: rgba(255,255,255,0.62); font-size: 12px; }
      .macro-row b { color: #E7E0EE; }
      .track { height: 5px; margin-top: 3px; overflow: hidden; border-radius: 999px; background: rgba(255,255,255,0.06); }
      .fill { height: 100%; border-radius: 999px; }
      .rec { display: flex; gap: 8px; padding: 5px 0; color: rgba(255,255,255,0.73); font-size: 12px; line-height: 1.4; }
      .bullet { color: #CEBDFF; font-weight: 900; }
      .exercise-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
      .exercise {
        padding: 11px;
        border: 1px solid rgba(255,255,255,0.05);
        border-radius: 12px;
        background: rgba(255,255,255,0.025);
        text-align: center;
      }
      .exercise-label { color: rgba(255,255,255,0.38); font-size: 10px; font-weight: 800; letter-spacing: 0.4px; text-transform: uppercase; }
      .exercise-value { margin: 3px 0; font-size: 18px; font-weight: 900; }
      .exercise-meta { color: rgba(255,255,255,0.45); font-size: 11px; }
      .empty {
        margin-top: 10px;
        padding: 10px;
        border: 1px dashed rgba(255,255,255,0.08);
        border-radius: 10px;
        color: rgba(255,255,255,0.36);
        font-size: 12px;
        text-align: center;
      }
      .footer {
        margin-top: 14px;
        padding: 16px;
        border-top: 1px solid rgba(255,255,255,0.06);
        color: rgba(255,255,255,0.48);
        font-size: 12px;
        text-align: center;
      }
      .disclaimer { color: rgba(255,255,255,0.25); font-size: 9px; margin-top: 4px; }
      @media print { body { padding: 16px; background: #0A0A1A; } .card { break-inside: avoid; } .page-two-start { page-break-before: always; break-before: page; } }
    </style>
  </head>
  <body>
    <section class="header">
      <div>
        <div class="logo">Fit<span>AI</span></div>
        <div class="subtitle">Body Report</div>
      </div>
      <div class="date">${escapeHtml(generatedDate)}</div>
    </section>

    <section class="grid">
      <div class="stack">
        ${card("Personal Information", "purple", `
          <div class="info-grid">
            ${infoItem("Name", profile?.fullName ?? "Peefit Member")}
            ${infoItem("Gender", report.gender)}
            ${infoItem("Age", `${report.age}`)}
            ${infoItem("Height", `${report.heightCm} cm`)}
            ${infoItem("Weight", `${report.weightKg} kg`)}
            ${infoItem("Goal", goal)}
            ${infoItem("Activity", activity)}
            ${infoItem("BMI", `${report.bmi} ${report.obesityClassification.label}`)}
          </div>
        `)}

        ${card("Healthy Weight Range", "blue", `
          <div class="hero">${report.idealWeightMinKg} kg - ${report.idealWeightMaxKg} kg</div>
          <div class="muted">based on BMI 18.5-24.9</div>
          <div class="bmi-scale">
            <div class="bmi-track"><div class="bmi-marker"></div></div>
            <div class="bmi-labels"><span>Underweight</span><span>Normal</span><span>Overweight</span><span>Obese</span></div>
          </div>
        `)}

        ${card("Body Composition", "teal", `
          <div class="info-grid">
            ${infoItem("Body Fat", bodyFatDisplay)}
            ${infoItem("Lean Mass", `${report.leanBodyMassKg} kg`)}
            ${infoItem("Muscle Mass", `${report.muscleMassPercent}%`)}
            ${infoItem("Waist-Height Ratio", report.waistToHeightRatio ? `${report.waistToHeightRatio}` : "Not provided")}
            ${infoItem("Waist-Hip Ratio", report.waistToHipRatio ? `${report.waistToHipRatio}` : "Not provided")}
            ${infoItem("Obesity Class", report.obesityClassification.label)}
          </div>
          ${!report.bodyFatPercent || !report.waistCm ? `<div class="empty">Add body fat % and waist for a more complete analysis.</div>` : ""}
        `)}
      </div>

      <div class="stack">
        ${card("Health Risk Assessment", "coral", `
          <div class="score">
            <div class="score-ring"><span class="score-number">${report.healthScore}</span><span style="font-size:8px;color:${scoreColor};font-weight:900;">Score</span></div>
            <div><div class="score-copy">${scoreLabel}</div><div class="muted" style="text-align:left;">${report.healthScore >= 70 ? "You're on track" : report.healthScore >= 40 ? "Some areas can improve" : "Consider professional guidance"}</div></div>
          </div>
          ${riskItem("Cardiovascular Risk", report.cardiovascularRisk)}
          ${riskItem("Metabolic Risk", report.metabolicRisk)}
          ${riskItem("Visceral Fat Risk", report.visceralFatRisk.level)}
        `)}

        ${card("Nutrition Targets", "gold", `
          <div class="hero">${report.caloricNeeds.target} kcal</div>
          <div class="muted">Daily Recommended Intake</div>
          ${macroItem("Protein", report.proteinTargetG, 300, "#CEBDFF")}
          ${macroItem("Carbs", report.carbsTargetG, 500, "#38BDF8")}
          ${macroItem("Fat", report.fatTargetG, 120, "#F87171")}
        `)}

        ${card("Weight Projection", "teal", `
          <div class="info-grid">
            ${infoItem("Maintenance", `${report.caloricNeeds.maintenance} kcal`)}
            ${infoItem("Target Intake", `${report.caloricNeeds.target} kcal`)}
          </div>
          ${projectionCopy(report)}
        `)}
      </div>

      <div class="card full page-two-start">
        <div class="card-title purple">Recommendations</div>
        <div class="body">
          ${report.recommendations.slice(0, 7).map((item) => `<div class="rec"><span class="bullet">&bull;</span><span>${escapeHtml(item)}</span></div>`).join("")}
          <div class="rec"><span class="bullet">&bull;</span><span>Use this as a planning signal, not a diagnosis.</span></div>
        </div>
      </div>

      <div class="card full page-two-follow">
        <div class="card-title blue">Exercise Prescription</div>
        <div class="body">
          <div class="exercise-grid">
            ${exerciseBlock("Strength", strength?.frequency ?? "2-5 days", strength?.caloriesBurned ?? 0, "#CEBDFF", strength?.note)}
            ${exerciseBlock("Zone 2 Cardio", cardio?.frequency ?? "2-3 days", cardio?.caloriesBurned ?? 0, "#38BDF8", cardio?.note)}
            ${exerciseBlock("Daily Movement", daily?.frequency ?? "Most days", daily?.caloriesBurned ?? 0, "#34D399", daily?.note)}
          </div>
        </div>
      </div>

      <div class="card full page-two-follow">
        <div class="card-title gold">Calorie Strategy</div>
        <div class="body">
          <div class="info-grid">
            ${infoItem("BMR", `${report.bmr} kcal`)}
            ${infoItem("TDEE", `${report.tdee} kcal`)}
            ${infoItem("Maintenance", `${report.caloricNeeds.maintenance} kcal`)}
            ${infoItem("Target Intake", `${report.caloricNeeds.target} kcal`)}
          </div>
          ${projectionCopy(report)}
        </div>
      </div>

      <div class="card full page-two-follow">
        <div class="card-title teal">Next Steps</div>
        <div class="body">
          <div class="rec"><span class="bullet">&bull;</span><span>Re-generate this report when your weight, waist, activity level, or goal changes.</span></div>
          <div class="rec"><span class="bullet">&bull;</span><span>Track food, steps, workouts, and sleep consistently for 7 days to improve Peefit estimates.</span></div>
          <div class="rec"><span class="bullet">&bull;</span><span>Discuss persistent high-risk markers with a qualified healthcare professional.</span></div>
        </div>
      </div>
    </section>

    <footer class="footer">
      <div><b>Peefit</b> &middot; Your All-in-One Health Companion &middot; www.fitai.app &middot; @fitai</div>
      <div class="disclaimer">This report is for informational purposes only. Consult a healthcare professional for medical advice.</div>
    </footer>
  </body>
</html>
`;
}

function card(title: string, colorClass: string, body: string) {
  return `
    <div class="card">
      <div class="card-title ${colorClass}">${escapeHtml(title)}</div>
      <div class="body">${body}</div>
    </div>
  `;
}

function infoItem(label: string, value: string) {
  return `<div class="info"><span class="label">${escapeHtml(label)}</span><span class="value">${escapeHtml(value)}</span></div>`;
}

function riskItem(label: string, value: ExtendedRiskLevel) {
  const color = riskColor(value);
  return `
    <div class="risk">
      <span class="risk-label">${escapeHtml(label)}</span>
      <span class="risk-badge" style="background:${color}22;color:${color};">${escapeHtml(value)}</span>
    </div>
  `;
}

function macroItem(label: string, grams: number, maxGrams: number, color: string) {
  const percent = Math.min(Math.max((grams / maxGrams) * 100, 2), 100);
  return `
    <div class="macro">
      <div class="macro-row"><span>${escapeHtml(label)}</span><b>${grams}g</b></div>
      <div class="track"><div class="fill" style="width:${percent}%;background:${color};"></div></div>
    </div>
  `;
}

function exerciseBlock(label: string, frequency: string, calories: number, color: string, note?: string) {
  return `
    <div class="exercise">
      <div class="exercise-label">${escapeHtml(label)}</div>
      <div class="exercise-value" style="color:${color};">${escapeHtml(frequency)}</div>
      <div class="exercise-meta">${calories} kcal/session</div>
      ${note ? `<div class="exercise-meta" style="margin-top:4px;">${escapeHtml(note)}</div>` : ""}
    </div>
  `;
}

function projectionCopy(report: BodyReportResult) {
  if (report.caloricNeeds.deficit > 0) {
    return `<div style="padding:8px 0;text-align:center;color:#34D399;font-size:13px;font-weight:900;">${report.caloricNeeds.deficit} kcal deficit/day</div><div class="muted">Estimated weekly loss: ${report.caloricNeeds.weeklyLoss.toFixed(2)} kg</div>`;
  }

  if (report.caloricNeeds.deficit < 0) {
    return `<div style="padding:8px 0;text-align:center;color:#FBBF24;font-size:13px;font-weight:900;">${Math.abs(report.caloricNeeds.deficit)} kcal surplus/day</div><div class="muted">Estimated weekly gain: ${Math.abs(report.caloricNeeds.weeklyLoss).toFixed(2)} kg</div>`;
  }

  return `<div class="muted">Maintenance target selected.</div>`;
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

async function exportBodyReportForWeb(html: string, fileName: string, onProgress?: PDFExportProgressCallback) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "pt", format: "a4", orientation: "portrait" });

  if (typeof document === "undefined") {
    reportProgress(onProgress, "sharing");
    await releaseUi(1);
    pdf.text("Peefit Body Report", 40, 40);
    pdf.save(`${fileName}.pdf`);
    return;
  }

  reportProgress(onProgress, "generating");
  await releaseUi(2);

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
              }, 50);
            },
            width: 515,
            windowWidth: 1000,
            margin: [22, 22, 22, 22],
            autoPaging: "text"
          });
        }, 50);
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

async function releaseUi(cycles = 1) {
  for (let index = 0; index < cycles; index += 1) {
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 50);
    });
  }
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

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
