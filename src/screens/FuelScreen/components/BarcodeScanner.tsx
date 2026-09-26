import { CameraView, useCameraPermissions, type BarcodeScanningResult } from "expo-camera";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, Linking, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { searchOpenFoodFacts, type FoodSearchResult } from "../../../services/FoodService";
import { colors, styles } from "../styles";

export function BarcodeScanner({ onFound, onManualEntry }: { onFound: (food: FoodSearchResult) => void; onManualEntry: () => void }) {
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const [foreground, setForeground] = useState(AppState.currentState === "active");
  const [barcode, setBarcode] = useState("");
  const [scanning, setScanning] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string>();
  const [cameraError, setCameraError] = useState<string>();
  const alive = useRef(true);
  const pending = useRef<AbortController | null>(null);
  const scanLocked = useRef(false);

  useEffect(() => {
    alive.current = true;
    void getPermission().then((current) => {
      if (alive.current && !current.granted && current.canAskAgain) return requestPermission();
    }).catch(() => { if (alive.current) setCameraError("Camera access could not be requested. Enter the barcode manually."); });
    const subscription = AppState.addEventListener("change", (state) => {
      setForeground(state === "active");
      if (state === "active") void getPermission().catch(() => {});
    });
    return () => { alive.current = false; pending.current?.abort(); subscription.remove(); };
  }, [getPermission, requestPermission]);

  async function lookup(value: string) {
    if (pending.current) return;
    const code = value.trim();
    if (!/^\d{6,14}$/.test(code)) {
      setScanning(false);
      setNotice("Enter the digits printed below the food barcode.");
      return;
    }
    scanLocked.current = true;
    setScanning(false);
    setBarcode(code);
    setBusy(true);
    setNotice(undefined);
    const controller = new AbortController();
    pending.current = controller;
    try {
      const food = await searchOpenFoodFacts(code, { signal: controller.signal });
      if (!alive.current || controller.signal.aborted) return;
      if (food) onFound(food);
      else setNotice("No product was found. Try another barcode or enter the meal manually.");
    } catch {
      if (alive.current && !controller.signal.aborted) setNotice("Food lookup failed. Check your connection and try again.");
    } finally {
      if (pending.current === controller) pending.current = null;
      if (alive.current) setBusy(false);
    }
  }

  function onScanned(result: BarcodeScanningResult) {
    if (scanLocked.current || pending.current) return;
    scanLocked.current = true;
    void lookup(result.data);
  }

  async function enableCamera() {
    try {
      setCameraError(undefined);
      if (permission?.canAskAgain === false) await Linking.openSettings();
      else await requestPermission();
    } catch { setCameraError("Camera access is unavailable. You can still enter the barcode manually."); }
  }

  return <>
    <View style={scannerStyles.preview}>
      {permission?.granted && foreground && !cameraError ? <>
        <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e", "code128", "code39", "itf14"] }}
          onBarcodeScanned={scanning && !busy ? onScanned : undefined}
          onMountError={() => setCameraError("The camera could not start. Retry or enter the barcode manually.")} />
        <View pointerEvents="none" style={scannerStyles.guide}><View style={scannerStyles.frame} /><Text style={scannerStyles.guideText}>{busy ? "Looking up food..." : scanning ? "Align the food barcode inside the frame" : "Scan paused"}</Text></View>
      </> : <View style={scannerStyles.permission}>
        {!permission && !cameraError ? <ActivityIndicator color={colors.primary} /> : <>
          <Text style={styles.scannerText}>{cameraError ?? (foreground ? "Allow camera access to scan a food barcode." : "Camera paused while the app is in the background.")}</Text>
          <Pressable accessibilityRole="button" onPress={() => void enableCamera()} style={styles.sheetSecondary}><Text style={styles.sheetSecondaryText}>{permission?.canAskAgain === false ? "Open settings" : "Enable camera"}</Text></Pressable>
        </>}
      </View>}
    </View>
    {notice ? <Text accessibilityRole="alert" style={scannerStyles.notice}>{notice}</Text> : null}
    <Text style={styles.sheetFieldLabel}>Barcode number</Text>
    <TextInput accessibilityLabel="Barcode number" value={barcode} editable={!busy} onFocus={() => { scanLocked.current = true; setScanning(false); }}
      onChangeText={(value) => setBarcode(value.replace(/[^0-9]/g, ""))} keyboardType="number-pad" placeholder="Enter barcode manually" placeholderTextColor={colors.muted} style={styles.sheetInput} />
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy }} disabled={busy} onPress={() => void lookup(barcode)} style={[styles.sheetPrimary, busy && { opacity: 0.6 }]}>
      {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.sheetPrimaryText}>Look up food</Text>}
    </Pressable>
    <Pressable accessibilityRole="button" disabled={busy} onPress={() => { scanLocked.current = false; setScanning(true); setNotice(undefined); setCameraError(undefined); }} style={styles.sheetSecondary}><Text style={styles.sheetSecondaryText}>Scan again</Text></Pressable>
    <Pressable accessibilityRole="button" disabled={busy} onPress={onManualEntry} style={styles.sheetSecondary}><Text style={styles.sheetSecondaryText}>Enter meal manually</Text></Pressable>
  </>;
}

const scannerStyles = StyleSheet.create({
  preview: { height: 240, overflow: "hidden", borderRadius: 20, backgroundColor: "#EAF7F3", marginBottom: 16 },
  guide: { flex: 1, justifyContent: "center", alignItems: "center", gap: 16, padding: 20 },
  frame: { width: "85%", height: 110, borderWidth: 2, borderColor: "#FFFFFF", borderRadius: 12 },
  guideText: { color: "#FFFFFF", backgroundColor: "rgba(0,0,0,0.65)", padding: 8, borderRadius: 8, textAlign: "center" },
  permission: { flex: 1, justifyContent: "center", padding: 20 },
  notice: { color: colors.textPrimary, marginBottom: 14, lineHeight: 22 }
});
