import { Camera } from "expo-camera";
import type { PermissionStatus } from "expo-camera";
import { Platform } from "react-native";

import { lookupFoodByBarcode, type ScannedFoodProduct } from "../data/openFoodFacts";
import i18n from "../i18n";

export type BarcodePermissionResult = {
  granted: boolean;
  canAskAgain?: boolean;
  status: "granted" | "denied" | "undetermined" | "unavailable";
  message: string;
};

export type BarcodeScanSession = BarcodePermissionResult & {
  ready: boolean;
};

export type BarcodeLookupResult = {
  barcode: string;
  product: ScannedFoodProduct | null;
  message: string;
};

export async function requestCameraPermission(): Promise<BarcodePermissionResult> {
  if (Platform.OS === "web" && typeof navigator === "undefined") {
    return {
      granted: false,
      status: "unavailable",
      message: "Camera access is unavailable in this runtime. Enter the barcode manually."
    };
  }

  try {
    const current = await Camera.getCameraPermissionsAsync();
    if (current.granted) {
      return {
        granted: true,
        canAskAgain: current.canAskAgain,
        status: "granted",
        message: "Camera permission is already granted."
      };
    }

    const next = current.canAskAgain ? await Camera.requestCameraPermissionsAsync() : current;
    return {
      granted: next.granted,
      canAskAgain: next.canAskAgain,
      status: normalizeCameraStatus(next.status),
      message: next.granted
        ? "Camera permission granted. Ready to scan barcodes."
        : "Camera permission is needed to scan food barcodes. You can still enter the barcode manually."
    };
  } catch {
    return {
      granted: false,
      status: "unavailable",
      message: "Camera permission could not be checked in this runtime. Enter the barcode manually."
    };
  }
}

export async function scanBarcode(): Promise<BarcodeScanSession> {
  const permission = await requestCameraPermission();

  return {
    ...permission,
    ready: permission.granted,
    message: permission.granted
      ? "Scanner is ready. Open the Food Scanner screen and align the barcode inside the frame."
      : permission.message
  };
}

export async function handleScanResult(barcode: string): Promise<BarcodeLookupResult> {
  const cleanedBarcode = normalizeBarcode(barcode);
  if (!cleanedBarcode) {
    throw new Error("Enter or scan a valid barcode.");
  }

  const product = await lookupFoodByBarcode(cleanedBarcode);
  return {
    barcode: cleanedBarcode,
    product,
    message: product
      ? i18n.t("foodScanner.productFound", { name: product.name, source: i18n.t("fuel.openFoodFacts"), defaultValue: "{{name}} found in {{source}}." })
      : i18n.t("foodScanner.noNutritionData", { defaultValue: "No nutrition data was found for this barcode yet." })
  };
}

export async function handleManualEntry(barcode: string): Promise<BarcodeLookupResult> {
  return handleScanResult(barcode);
}

export const barcodeService = {
  requestCameraPermission,
  scanBarcode,
  handleScanResult,
  handleManualEntry
};

function normalizeBarcode(barcode: string) {
  return barcode.trim().replace(/[^0-9A-Za-z-]/g, "");
}

function normalizeCameraStatus(status: PermissionStatus | string): BarcodePermissionResult["status"] {
  if (status === "granted" || status === "denied" || status === "undetermined") {
    return status;
  }

  return "unavailable";
}
