import { CameraView, useCameraPermissions } from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { Camera, ImagePlus, Pencil, RotateCcw, Sparkles, Utensils, X } from "lucide-react-native";
import { useRef, useState } from "react";
import type { MutableRefObject } from "react";
import { ActivityIndicator, Alert, Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";

import { foodRecognitionService, type FoodRecognitionResult } from "../../services/FoodRecognitionService";

export type PhotoFoodLogInput = {
  foodName: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  servingSize: string;
  confidence?: number;
  imageUri?: string;
  imageUrl?: string;
  isFromPhoto: true;
  isEstimated: boolean;
};

type EditedFood = {
  name: string;
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
  servingSize: string;
};

type ScannerStep = "camera" | "result" | "edit";

type FoodPhotoScannerProps = {
  visible: boolean;
  onClose: () => void;
  onLogFood: (food: PhotoFoodLogInput) => Promise<void> | void;
};

const emptyEditedFood: EditedFood = {
  name: "",
  calories: "",
  protein: "",
  carbs: "",
  fat: "",
  servingSize: ""
};

export function FoodPhotoScanner({ visible, onClose, onLogFood }: FoodPhotoScannerProps) {
  const { t } = useTranslation();
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView | null>(null);
  const [loading, setLoading] = useState(false);
  const [logging, setLogging] = useState(false);
  const [photoUri, setPhotoUri] = useState<string>();
  const [recognizedFood, setRecognizedFood] = useState<FoodRecognitionResult>();
  const [editedFood, setEditedFood] = useState<EditedFood>(emptyEditedFood);
  const [step, setStep] = useState<ScannerStep>("camera");

  const canLog = Boolean(editedFood.name.trim() && toNumber(editedFood.calories) > 0 && !logging);

  async function capturePhoto() {
    if (!cameraRef.current || loading) {
      return;
    }

    try {
      setLoading(true);
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.82 });
      if (photo?.uri) {
        await analyzePhoto(photo.uri);
      }
    } catch (error) {
      Alert.alert(t("common.error"), getErrorMessage(error, t("fuel.photoCaptureFailed", { defaultValue: "Could not capture this food photo." })));
      setStep("camera");
    } finally {
      setLoading(false);
    }
  }

  async function choosePhoto() {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissionResult.granted) {
      Alert.alert(
        t("fuel.photoPermissionTitle", { defaultValue: "Photo access needed" }),
        t("fuel.photoPermissionMessage", { defaultValue: "Allow photo access to choose a meal image." })
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      allowsEditing: true,
      aspect: [4, 3],
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.82
    });

    if (!result.canceled && result.assets[0]?.uri) {
      try {
        setLoading(true);
        await analyzePhoto(result.assets[0].uri);
      } catch (error) {
        Alert.alert(t("common.error"), getErrorMessage(error, t("fuel.photoAnalyzeFailed", { defaultValue: "Could not analyze this food photo." })));
      } finally {
        setLoading(false);
      }
    }
  }

  async function analyzePhoto(uri: string) {
    setPhotoUri(uri);
    const result = await foodRecognitionService.recognizeFoodFromImage(uri);
    setRecognizedFood(result);

    if (result.requiresManualInput) {
      setEditedFood({
        ...emptyEditedFood,
        servingSize: "1 serving"
      });
      setStep("edit");
      return;
    }

    setEditedFood({
      name: result.foodName ?? "",
      calories: result.calories ? String(result.calories) : "",
      protein: result.protein ? String(result.protein) : "",
      carbs: result.carbs ? String(result.carbs) : "",
      fat: result.fat ? String(result.fat) : "",
      servingSize: result.servingSize ?? "1 serving"
    });
    setStep("result");
  }

  async function handleLogFood() {
    if (!canLog) {
      return;
    }

    setLogging(true);
    try {
      await onLogFood({
        foodName: editedFood.name.trim(),
        calories: toNumber(editedFood.calories),
        protein: toNumber(editedFood.protein),
        carbs: toNumber(editedFood.carbs),
        fat: toNumber(editedFood.fat),
        servingSize: editedFood.servingSize.trim() || "1 serving",
        confidence: recognizedFood?.confidence,
        imageUri: photoUri,
        imageUrl: photoUri,
        isFromPhoto: true,
        isEstimated: Boolean(recognizedFood?.isEstimated)
      });
      resetState();
    } catch (error) {
      Alert.alert(t("common.error"), getErrorMessage(error, t("fuel.photoLogFailed", { defaultValue: "Could not log this food." })));
    } finally {
      setLogging(false);
    }
  }

  function resetState() {
    setPhotoUri(undefined);
    setRecognizedFood(undefined);
    setEditedFood(emptyEditedFood);
    setStep("camera");
    setLoading(false);
  }

  function handleClose() {
    resetState();
    onClose();
  }

  function updateEditedFood(patch: Partial<EditedFood>) {
    setEditedFood((current) => ({ ...current, ...patch }));
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
      <BlurView intensity={34} tint="dark" style={styles.overlay}>
        <View style={styles.panel}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <View style={styles.headerTitleRow}>
              <View style={styles.titleIcon}>
                <Camera color="#ffffff" size={18} />
              </View>
              <View>
                <Text style={styles.title}>{t("fuel.foodPhotoScanner", { defaultValue: "Food Photo Scanner" })}</Text>
                <Text style={styles.subtitle}>{t("fuel.foodPhotoSubtitle", { defaultValue: "Capture, review, edit, then log." })}</Text>
              </View>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={t("common.close")} onPress={handleClose} style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}>
              <X color="#e7e0ee" size={18} />
            </Pressable>
          </View>

          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator color="#00f5a0" size="large" />
              <Text style={styles.loadingText}>{t("fuel.analyzingFood", { defaultValue: "Analyzing your food..." })}</Text>
            </View>
          ) : step === "camera" ? (
            <CameraStep
              permissionGranted={Boolean(permission?.granted)}
              onRequestPermission={() => void requestPermission()}
              onCapture={() => void capturePhoto()}
              onChoosePhoto={() => void choosePhoto()}
              cameraRef={cameraRef}
            />
          ) : (
            <ResultStep
              photoUri={photoUri}
              recognizedFood={recognizedFood}
              editedFood={editedFood}
              editing={step === "edit"}
              logging={logging}
              canLog={canLog}
              onEdit={() => setStep("edit")}
              onLog={() => void handleLogFood()}
              onRetake={() => resetState()}
              onChange={updateEditedFood}
            />
          )}
        </View>
      </BlurView>
    </Modal>
  );
}

function CameraStep({
  permissionGranted,
  onRequestPermission,
  onCapture,
  onChoosePhoto,
  cameraRef
}: {
  permissionGranted: boolean;
  onRequestPermission: () => void;
  onCapture: () => void;
  onChoosePhoto: () => void;
  cameraRef: MutableRefObject<CameraView | null>;
}) {
  const { t } = useTranslation();

  if (!permissionGranted) {
    return (
      <View style={styles.permissionContainer}>
        <Camera color="#cebdff" size={34} />
        <Text style={styles.permissionTitle}>{t("fuel.cameraPermissionTitle", { defaultValue: "Camera permission needed" })}</Text>
        <Text style={styles.permissionText}>{t("fuel.cameraPermissionMessage", { defaultValue: "Allow camera access to photograph meals for logging." })}</Text>
        <Pressable accessibilityRole="button" onPress={onRequestPermission} style={({ pressed }) => [styles.permissionButton, pressed && styles.pressed]}>
          <Text style={styles.permissionButtonText}>{t("fuel.grantPermission", { defaultValue: "Grant Permission" })}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onChoosePhoto} style={({ pressed }) => [styles.libraryButton, pressed && styles.pressed]}>
          <ImagePlus color="#cebdff" size={18} />
          <Text style={styles.libraryButtonText}>{t("fuel.chooseFromLibrary", { defaultValue: "Choose from library" })}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.cameraWrap}>
      {Platform.OS === "web" ? (
        <View style={styles.permissionContainer}>
          <Camera color="#cebdff" size={34} />
          <Text style={styles.permissionTitle}>{t("fuel.phoneCameraOnly", { defaultValue: "Camera preview is best tested on your phone." })}</Text>
          <Text style={styles.permissionText}>{t("fuel.choosePhotoInstead", { defaultValue: "Choose a saved image in browser preview, or test camera capture in a development build." })}</Text>
        </View>
      ) : (
        <CameraView ref={cameraRef} style={styles.camera} facing="back" mode="picture">
          <View style={styles.cameraOverlay}>
            <View style={styles.frame}>
              <View style={[styles.corner, styles.cornerTopLeft]} />
              <View style={[styles.corner, styles.cornerTopRight]} />
              <View style={[styles.corner, styles.cornerBottomLeft]} />
              <View style={[styles.corner, styles.cornerBottomRight]} />
              <Text style={styles.cameraInstruction}>{t("fuel.placeFoodFrame", { defaultValue: "Place food in the frame" })}</Text>
            </View>
          </View>
        </CameraView>
      )}

      <View style={styles.cameraActions}>
        {Platform.OS !== "web" ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t("fuel.takePhoto", { defaultValue: "Take photo" })} onPress={onCapture} style={({ pressed }) => [styles.shutterButton, pressed && styles.pressed]}>
            <View style={styles.shutterInner} />
          </Pressable>
        ) : null}
        <Pressable accessibilityRole="button" onPress={onChoosePhoto} style={({ pressed }) => [styles.galleryButton, pressed && styles.pressed]}>
          <ImagePlus color="#ffffff" size={18} />
          <Text style={styles.galleryButtonText}>{t("fuel.library", { defaultValue: "Library" })}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function ResultStep({
  photoUri,
  recognizedFood,
  editedFood,
  editing,
  logging,
  canLog,
  onEdit,
  onLog,
  onRetake,
  onChange
}: {
  photoUri?: string;
  recognizedFood?: FoodRecognitionResult;
  editedFood: EditedFood;
  editing: boolean;
  logging: boolean;
  canLog: boolean;
  onEdit: () => void;
  onLog: () => void;
  onRetake: () => void;
  onChange: (patch: Partial<EditedFood>) => void;
}) {
  const { t } = useTranslation();

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.resultScroll}>
      {photoUri ? (
        <View style={styles.photoPreviewWrap}>
          <Image source={{ uri: photoUri }} style={styles.photoPreview} />
          <View style={styles.matchBadge}>
            <Sparkles color="#cebdff" size={13} />
            <Text style={styles.matchBadgeText}>
              {recognizedFood?.confidence ? t("fuel.photoMatch", { confidence: recognizedFood.confidence, defaultValue: "{{confidence}}% match" }) : t("fuel.manualReview", { defaultValue: "Manual review" })}
            </Text>
          </View>
        </View>
      ) : null}

      <View style={styles.resultContent}>
        <Text style={styles.resultTitle}>
          {editing ? t("fuel.editPhotoFood", { defaultValue: "Review food details" }) : t("fuel.recognizedFood", { defaultValue: "Recognized Food" })}
        </Text>
        <Text style={styles.resultHint}>
          {recognizedFood?.requiresManualInput
            ? t("fuel.photoManualHint", { defaultValue: "Recognition needs your help. Enter the meal details before logging." })
            : t("fuel.photoEstimateHint", { defaultValue: "Nutrition is estimated. Edit anything that looks off before logging." })}
        </Text>

        {editing ? (
          <View style={styles.editCard}>
            <EditInput label={t("fuel.foodName")} value={editedFood.name} placeholder={t("fuel.foodNamePlaceholder", { defaultValue: "e.g. Chicken rice bowl" })} onChangeText={(name) => onChange({ name })} />
            <View style={styles.editRow}>
              <EditInput label={t("fuel.calories")} value={editedFood.calories} keyboardType="numeric" placeholder="250" onChangeText={(calories) => onChange({ calories: cleanNumber(calories) })} />
              <EditInput label={t("fuel.servingSize", { defaultValue: "Serving" })} value={editedFood.servingSize} placeholder="1 serving" onChangeText={(servingSize) => onChange({ servingSize })} />
            </View>
            <View style={styles.editRow}>
              <EditInput label={`${t("fuel.protein")} (g)`} value={editedFood.protein} keyboardType="numeric" placeholder="15" onChangeText={(protein) => onChange({ protein: cleanNumber(protein) })} />
              <EditInput label={`${t("fuel.carbs")} (g)`} value={editedFood.carbs} keyboardType="numeric" placeholder="20" onChangeText={(carbs) => onChange({ carbs: cleanNumber(carbs) })} />
              <EditInput label={`${t("fuel.fat")} (g)`} value={editedFood.fat} keyboardType="numeric" placeholder="12" onChangeText={(fat) => onChange({ fat: cleanNumber(fat) })} />
            </View>
          </View>
        ) : (
          <View style={styles.resultCard}>
            <View style={styles.resultFoodHeader}>
              <View style={styles.foodPhotoIcon}>
                <Utensils color="#00f5a0" size={21} />
              </View>
              <View style={styles.resultFoodCopy}>
                <Text style={styles.resultFoodName}>{editedFood.name || recognizedFood?.foodName || t("fuel.customFood", { defaultValue: "Custom Food" })}</Text>
                <Text style={styles.resultServing}>{editedFood.servingSize || t("fuel.oneServing", { defaultValue: "1 serving" })}</Text>
              </View>
            </View>
            <View style={styles.nutritionGrid}>
              <NutritionMetric label={t("fuel.kcal")} value={editedFood.calories || "0"} />
              <NutritionMetric label={t("fuel.protein")} value={`${editedFood.protein || 0}g`} />
              <NutritionMetric label={t("fuel.carbs")} value={`${editedFood.carbs || 0}g`} />
              <NutritionMetric label={t("fuel.fat")} value={`${editedFood.fat || 0}g`} />
            </View>
          </View>
        )}

        <View style={styles.resultActions}>
          {!editing ? (
            <Pressable accessibilityRole="button" onPress={onEdit} style={({ pressed }) => [styles.editButton, pressed && styles.pressed]}>
              <Pencil color="#cebdff" size={16} />
              <Text style={styles.editButtonText}>{t("common.edit")}</Text>
            </Pressable>
          ) : null}
          <Pressable accessibilityRole="button" disabled={!canLog} onPress={onLog} style={({ pressed }) => [styles.logButton, !canLog && styles.disabled, pressed && styles.pressed]}>
            <LinearGradient colors={["#00f5a0", "#059669"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.logGradient}>
              {logging ? <ActivityIndicator color="#ffffff" size="small" /> : <Text style={styles.logButtonText}>{t("fuel.logPhotoFood", { defaultValue: "Log Food" })}</Text>}
            </LinearGradient>
          </Pressable>
        </View>

        <Pressable accessibilityRole="button" onPress={onRetake} style={({ pressed }) => [styles.retakeButton, pressed && styles.pressed]}>
          <RotateCcw color="rgba(255,255,255,0.48)" size={15} />
          <Text style={styles.retakeText}>{t("fuel.takeAnotherPhoto", { defaultValue: "Take another photo" })}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

function EditInput({
  label,
  value,
  placeholder,
  keyboardType,
  onChangeText
}: {
  label: string;
  value: string;
  placeholder: string;
  keyboardType?: "default" | "numeric";
  onChangeText: (value: string) => void;
}) {
  return (
    <View style={styles.editField}>
      <Text style={styles.editLabel}>{label}</Text>
      <TextInput
        value={value}
        placeholder={placeholder}
        placeholderTextColor="rgba(255,255,255,0.32)"
        keyboardType={keyboardType}
        onChangeText={onChangeText}
        style={styles.editInput}
      />
    </View>
  );
}

function NutritionMetric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.nutritionMetric}>
      <Text style={styles.nutritionValue}>{value}</Text>
      <Text style={styles.nutritionLabel}>{label}</Text>
    </View>
  );
}

function cleanNumber(value: string) {
  return value.replace(/[^0-9.]/g, "");
}

function toNumber(value: string) {
  return Number.parseFloat(value) || 0;
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(10,10,26,0.48)"
  },
  panel: {
    maxHeight: "92%",
    minHeight: 430,
    overflow: "hidden",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "rgba(26,26,46,0.96)"
  },
  handle: {
    alignSelf: "center",
    width: 48,
    height: 4,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.2)",
    marginBottom: 16
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
    marginBottom: 16
  },
  headerTitleRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  titleIcon: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
    backgroundColor: "#059669"
  },
  title: {
    color: "#e7e0ee",
    fontSize: 19,
    fontWeight: "900",
    lineHeight: 24
  },
  subtitle: {
    color: "rgba(203,195,215,0.68)",
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 16,
    marginTop: 2
  },
  closeButton: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.06)"
  },
  loadingContainer: {
    minHeight: 360,
    alignItems: "center",
    justifyContent: "center",
    gap: 12
  },
  loadingText: {
    color: "#cbc3d7",
    fontSize: 15,
    fontWeight: "800"
  },
  cameraWrap: {
    minHeight: 430,
    overflow: "hidden",
    borderRadius: 20,
    backgroundColor: "#080814"
  },
  camera: {
    flex: 1,
    minHeight: 430
  },
  cameraOverlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.24)"
  },
  frame: {
    width: 230,
    height: 230,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.26)",
    borderRadius: 24
  },
  corner: {
    position: "absolute",
    width: 30,
    height: 30,
    borderColor: "#00f5a0"
  },
  cornerTopLeft: {
    top: -2,
    left: -2,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: 12
  },
  cornerTopRight: {
    top: -2,
    right: -2,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: 12
  },
  cornerBottomLeft: {
    bottom: -2,
    left: -2,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: 12
  },
  cornerBottomRight: {
    right: -2,
    bottom: -2,
    borderRightWidth: 4,
    borderBottomWidth: 4,
    borderBottomRightRadius: 12
  },
  cameraInstruction: {
    color: "rgba(255,255,255,0.76)",
    fontSize: 14,
    fontWeight: "800",
    textAlign: "center"
  },
  cameraActions: {
    position: "absolute",
    right: 0,
    bottom: 24,
    left: 0,
    alignItems: "center",
    gap: 14
  },
  shutterButton: {
    width: 76,
    height: 76,
    padding: 5,
    borderRadius: 38,
    backgroundColor: "rgba(255,255,255,0.32)"
  },
  shutterInner: {
    flex: 1,
    borderRadius: 34,
    backgroundColor: "#ffffff"
  },
  galleryButton: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.12)"
  },
  galleryButtonText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "900"
  },
  permissionContainer: {
    minHeight: 360,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12
  },
  permissionTitle: {
    color: "#e7e0ee",
    fontSize: 18,
    fontWeight: "900",
    textAlign: "center"
  },
  permissionText: {
    color: "#cbc3d7",
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
    textAlign: "center"
  },
  permissionButton: {
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 22,
    borderRadius: 14,
    backgroundColor: "#059669"
  },
  permissionButtonText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "900"
  },
  libraryButton: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16
  },
  libraryButtonText: {
    color: "#cebdff",
    fontSize: 13,
    fontWeight: "800"
  },
  resultScroll: {
    paddingBottom: 12
  },
  photoPreviewWrap: {
    height: 210,
    overflow: "hidden",
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  photoPreview: {
    width: "100%",
    height: "100%"
  },
  matchBadge: {
    position: "absolute",
    top: 12,
    right: 12,
    minHeight: 30,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 11,
    borderRadius: 999,
    backgroundColor: "rgba(10,10,26,0.74)"
  },
  matchBadgeText: {
    color: "#cebdff",
    fontSize: 11,
    fontWeight: "900"
  },
  resultContent: {
    paddingTop: 16,
    gap: 12
  },
  resultTitle: {
    color: "#e7e0ee",
    fontSize: 18,
    fontWeight: "900",
    lineHeight: 23
  },
  resultHint: {
    color: "rgba(203,195,215,0.68)",
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18
  },
  resultCard: {
    gap: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  resultFoodHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  foodPhotoIcon: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: "rgba(0,245,160,0.12)"
  },
  resultFoodCopy: {
    flex: 1,
    minWidth: 0
  },
  resultFoodName: {
    color: "#e7e0ee",
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 25
  },
  resultServing: {
    color: "rgba(255,255,255,0.48)",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 2
  },
  nutritionGrid: {
    flexDirection: "row",
    gap: 8
  },
  nutritionMetric: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  nutritionValue: {
    color: "#cebdff",
    fontSize: 16,
    fontWeight: "900",
    lineHeight: 20
  },
  nutritionLabel: {
    color: "rgba(255,255,255,0.42)",
    fontSize: 10,
    fontWeight: "800",
    marginTop: 2
  },
  editCard: {
    gap: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.04)"
  },
  editRow: {
    flexDirection: "row",
    gap: 10
  },
  editField: {
    flex: 1,
    gap: 5
  },
  editLabel: {
    color: "rgba(255,255,255,0.5)",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.5,
    textTransform: "uppercase"
  },
  editInput: {
    minHeight: 44,
    color: "#e7e0ee",
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 11,
    backgroundColor: "rgba(255,255,255,0.05)",
    fontSize: 14,
    fontWeight: "700"
  },
  resultActions: {
    flexDirection: "row",
    gap: 10
  },
  editButton: {
    minHeight: 48,
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.06)"
  },
  editButtonText: {
    color: "#cebdff",
    fontSize: 13,
    fontWeight: "900"
  },
  logButton: {
    minHeight: 48,
    flex: 2,
    overflow: "hidden",
    borderRadius: 14
  },
  logGradient: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  logButtonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "900"
  },
  retakeButton: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8
  },
  retakeText: {
    color: "rgba(255,255,255,0.48)",
    fontSize: 13,
    fontWeight: "800"
  },
  disabled: {
    opacity: 0.48
  },
  pressed: {
    opacity: 0.84,
    transform: [{ scale: 0.985 }]
  }
});
