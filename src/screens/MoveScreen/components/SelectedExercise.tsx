import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, AppState, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation, usePreventRemove } from "@react-navigation/native";
import { Image } from "expo-image";
import { ChevronLeft, Heart, Pause, Play, Check, SkipForward } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../../data/auth";
import { exerciseService, type DatasetExercise } from "../../../services/ExerciseService";
import { logWorkout } from "../../../services/WorkoutService";
import { colors } from "../styles";

export function SelectedExercise({ exercise, onBack }: { exercise: DatasetExercise; onBack: () => void }) {
  const { user } = useAuth();
  const { i18n } = useTranslation();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const [favorite, setFavorite] = useState(false);
  const [favoriteSaving, setFavoriteSaving] = useState(false);
  const favoriteLock = useRef(false);
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [completed, setCompleted] = useState(0);
  const [rest, setRest] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const secondsRef = useRef(0);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [allowLeave, setAllowLeave] = useState(false);
  const pendingLeave = useRef<(() => void) | undefined>(undefined);
  const saveLock = useRef(false);
  const sessionId = useRef(makeSessionId());
  const [mediaFailed, setMediaFailed] = useState(false);
  const sets = exercise.difficulty === "advanced" ? 4 : 3;
  const reps = exercise.difficulty === "beginner" ? 12 : 15;
  const complete = completed >= sets;
  const instructions = exercise.instructionSteps[i18n.language] ?? exercise.instructionSteps.en ?? [];
  const instructionText = exercise.instructions[i18n.language] ?? exercise.instructions.en;
  const steps = instructions.length ? instructions : instructionText ? instructionText.split(/(?<=[.!?])\s+/) : [];
  const media = exercise.gifUrl || exercise.imageUrl;

  useEffect(() => {
    let active = true;
    if (user) void exerciseService.getExerciseMarks(user.id, exercise.id).then((marks) => { if (active) setFavorite(marks.favorited); }).catch(() => {});
    return () => { active = false; };
  }, [user?.id, exercise.id]);
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => { if (state !== "active") setPaused(true); });
    return () => listener.remove();
  }, []);
  useEffect(() => {
    if (!started || paused || complete || saving || saved) return;
    let last = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      const elapsed = Math.max(0, (now - last) / 1000);
      last = now;
      if (AppState.currentState !== "active") return;
      if (rest > 0) setRest((value) => Math.max(0, value - elapsed));
      else { secondsRef.current += elapsed; setSeconds(Math.floor(secondsRef.current)); }
    }, 1000);
    return () => clearInterval(timer);
  }, [started, paused, complete, rest > 0, saving, saved]);
  useEffect(() => {
    if (allowLeave && pendingLeave.current) { const leave = pendingLeave.current; pendingLeave.current = undefined; leave(); }
  }, [allowLeave]);
  usePreventRemove(started && !saved && !allowLeave, ({ data }) => {
    Alert.alert("Leave this session?", "Save your activity before leaving, or discard this session.", [
      { text: "Keep exercising", style: "cancel" },
      { text: "Discard", style: "destructive", onPress: () => { pendingLeave.current = () => navigation.dispatch(data.action); setAllowLeave(true); } },
      { text: "Save & leave", onPress: () => void finish(() => navigation.dispatch(data.action)) }
    ]);
  });
  async function toggleFavorite() {
    if (!user) { Alert.alert("Sign in required", "Sign in to save favorite exercises."); return; }
    if (favoriteLock.current) return;
    favoriteLock.current = true; setFavoriteSaving(true);
    try { setFavorite((await exerciseService.toggleFavorite(user.id, exercise.id)).favorited); }
    catch { Alert.alert("Could not save favorite", "Please try again."); }
    finally { favoriteLock.current = false; setFavoriteSaving(false); }
  }
  async function finish(leave: () => void = onBack) {
    if (!started || saved) { leave(); return; }
    if (!user) { Alert.alert("Sign in required", "Sign in to save workout activity."); return; }
    if (saveLock.current) return;
    saveLock.current = true; setSaving(true);
    try {
      const result = await logWorkout(user.id, { clientId: sessionId.current, routineName: exercise.name,
        durationMinutes: secondsRef.current / 60, exercisesCompleted: complete ? 1 : 0, totalExercises: 1,
        intensity: exercise.difficulty === "advanced" ? "high" : exercise.difficulty === "beginner" ? "low" : "medium",
        notes: JSON.stringify({ source: "move-session", exerciseId: exercise.id, activeSeconds: Math.floor(secondsRef.current), setsCompleted: completed, repsPerSet: reps }) });
      if (!result) throw new Error("Workout saving is unavailable. Check your connection and try again.");
      setSaved(true); pendingLeave.current = leave; setAllowLeave(true);
    } catch (error) { Alert.alert("Could not save session", error instanceof Error ? error.message : "Please try again. Your session is still here."); }
    finally { saveLock.current = false; setSaving(false); }
  }
  return <SafeAreaView edges={["top"]} style={s.screen}>
    <ScrollView contentContainerStyle={[s.content, { paddingBottom: insets.bottom + 30 }]} showsVerticalScrollIndicator={false}>
      <View style={s.header}><Pressable accessibilityRole="button" accessibilityLabel="Back to Move" onPress={onBack} style={s.icon}><ChevronLeft color={colors.textPrimary} size={23} /></Pressable><Text style={s.eyebrow}>MOVE / EXERCISE</Text><Pressable accessibilityRole="button" accessibilityLabel={favorite ? "Remove from favorites" : "Add to favorites"} accessibilityState={{ selected: favorite, disabled: favoriteSaving }} disabled={favoriteSaving} onPress={() => void toggleFavorite()} style={s.icon}><Heart color={favorite ? "#EF4444" : "#817B88"} fill={favorite ? "#EF4444" : "transparent"} size={23} /></Pressable></View>
      <Text style={s.title}>{exercise.name}</Text><Text style={s.subtitle}>{label(exercise.equipment)} · {label(exercise.workoutType)}</Text>
      <View style={s.media}>{media && !mediaFailed ? <Image source={{ uri: media }} contentFit="contain" style={s.gif} onError={() => setMediaFailed(true)} /> : <Text style={s.body}>Demonstration unavailable</Text>}<View style={s.level}><Text style={s.levelText}>{label(exercise.difficulty)}</Text></View></View>
      <Text style={s.section}>Your session</Text><Text style={s.hint}>Suggested sets and reps. Move at your own pace.</Text>
      <View style={s.metrics}>{[[String(sets), "Sets"], [String(reps), "Reps"], ["60s", "Rest"]].map(([value, title]) => <View key={title} style={s.metric}><Text style={s.metricValue}>{value}</Text><Text style={s.hint}>{title}</Text></View>)}</View>
      {started ? <View style={s.card}><View style={s.between}><Text style={s.section}>{complete ? "Session complete" : paused ? "Paused" : rest > 0 ? "Rest and recover" : "Keep moving"}</Text><Text style={s.progressText}>{completed}/{sets} sets</Text></View><View style={s.track}><View style={[s.fill, { width: `${completed / sets * 100}%` }]} /></View><View style={s.between}><Text style={s.timer}>{rest > 0 ? `${Math.ceil(rest)}s` : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`}</Text><Text style={s.hint}>{rest > 0 ? "Rest remaining" : "Active time"}</Text></View><Text style={s.hint}>Pauses and rest do not count toward active time.</Text></View> : null}
      <Pressable accessibilityRole="button" disabled={saving || (started && !complete && (paused || rest > 0))} onPress={() => {
        if (!started) { if (!user) { Alert.alert("Sign in required", "Sign in to track and save your workout."); return; } setStarted(true); setPaused(false); }
        else if (complete) void finish();
        else { setCompleted((value) => value + 1); if (completed + 1 < sets) setRest(60); }
      }} style={[s.primary, (saving || (started && !complete && (paused || rest > 0))) && s.disabled]}>{saving ? <ActivityIndicator color="#FFFFFF" /> : started ? <Check color="#FFFFFF" size={20} /> : <Play color="#FFFFFF" size={20} />}<Text style={s.primaryText}>{saving ? "Saving session…" : !started ? "Start session" : complete ? "Save & finish" : rest > 0 ? "Resting…" : paused ? "Paused" : "Complete set"}</Text></Pressable>
      {started && !complete ? <View style={s.actions}><Pressable accessibilityRole="button" disabled={saving} onPress={() => setPaused((value) => !value)} style={s.secondary}>{paused ? <Play color={colors.primary} size={18} /> : <Pause color={colors.primary} size={18} />}<Text style={s.secondaryText}>{paused ? "Resume" : "Pause"}</Text></Pressable>{rest > 0 ? <Pressable accessibilityRole="button" disabled={saving || paused} onPress={() => setRest(0)} style={s.secondary}><SkipForward color={colors.primary} size={18} /><Text style={s.secondaryText}>Skip rest</Text></Pressable> : <Pressable accessibilityRole="button" disabled={saving} onPress={() => void finish()} style={s.secondary}><Text style={s.secondaryText}>Finish early</Text></Pressable>}</View> : null}
      <View style={s.card}><Text style={s.section}>Muscles worked</Text><View style={s.tags}>{[...new Set([exercise.target, exercise.muscleGroup, ...exercise.secondaryMuscles].filter(Boolean))].map((muscle) => <View key={muscle} style={s.tag}><Text style={s.tagText}>{label(muscle)}</Text></View>)}</View></View>
      <View style={s.card}><Text style={s.section}>How to do it</Text>{steps.length ? steps.map((step, index) => <View key={index} style={s.step}><Text style={s.number}>{index + 1}</Text><Text style={s.instruction}>{step}</Text></View>) : <Text style={s.body}>Instructions are unavailable for this exercise.</Text>}</View>
      <Text style={s.hint}>Find saved exercises in Move → Favorites.</Text>
    </ScrollView>
  </SafeAreaView>;
}
function label(value?: string | null) { return (value ?? "").replace(/[_-]/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()); }
function makeSessionId() { return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => { const r = Math.floor(Math.random() * 16); return (c === "x" ? r : (r & 3) | 8).toString(16); }); }
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background }, content: { padding: 20, gap: 16, width: "100%", maxWidth: 700, alignSelf: "center" },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" }, icon: { width: 46, height: 46, borderRadius: 23, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  eyebrow: { fontFamily: "BeVietnamProBold", fontSize: 11, letterSpacing: 1.5, color: colors.primary }, title: { fontFamily: "ManropeExtraBold", fontSize: 30, lineHeight: 38, color: colors.textPrimary, textTransform: "capitalize" }, subtitle: { fontFamily: "BeVietnamPro", color: colors.muted, fontSize: 14, marginTop: -8 },
  media: { width: "100%", aspectRatio: 1.2, borderRadius: 26, backgroundColor: "#FFFFFF", overflow: "hidden", alignItems: "center", justifyContent: "center" }, gif: { width: "100%", height: "100%", backgroundColor: "#FFFFFF" }, level: { position: "absolute", left: 14, top: 14, backgroundColor: "#EEE7FF", padding: 9, borderRadius: 12 }, levelText: { fontFamily: "BeVietnamProBold", color: colors.primary, fontSize: 11 },
  section: { fontFamily: "ManropeBold", fontSize: 18, color: colors.textPrimary, flexShrink: 1 }, hint: { fontFamily: "BeVietnamPro", fontSize: 12, color: colors.muted, lineHeight: 19 }, body: { fontFamily: "BeVietnamPro", color: colors.textSecondary, lineHeight: 22 },
  metrics: { flexDirection: "row", gap: 10 }, metric: { flex: 1, alignItems: "center", backgroundColor: "#FFFFFF", padding: 15, borderRadius: 20 }, metricValue: { fontFamily: "ManropeExtraBold", color: colors.primary, fontSize: 25 },
  card: { backgroundColor: "#FFFFFF", borderRadius: 24, padding: 18, gap: 14 }, between: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }, progressText: { fontFamily: "ManropeBold", color: colors.primary }, track: { height: 7, backgroundColor: "#EEE7FF", borderRadius: 4, overflow: "hidden" }, fill: { height: "100%", backgroundColor: colors.primary }, timer: { fontFamily: "ManropeExtraBold", fontSize: 32, color: colors.primary },
  primary: { minHeight: 56, padding: 16, backgroundColor: colors.primary, borderRadius: 18, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 }, primaryText: { color: "#FFFFFF", fontFamily: "ManropeBold", fontSize: 16 }, disabled: { opacity: 0.5 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 10 }, secondary: { flexGrow: 1, minHeight: 48, padding: 12, borderRadius: 16, backgroundColor: "#EEE7FF", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }, secondaryText: { color: colors.primary, fontFamily: "ManropeBold" }, tags: { flexDirection: "row", flexWrap: "wrap", gap: 8 }, tag: { padding: 9, backgroundColor: "#F0E9FF", borderRadius: 10 }, tagText: { color: colors.primary, fontFamily: "BeVietnamPro", fontSize: 12 }, step: { flexDirection: "row", alignItems: "flex-start", gap: 12 }, number: { color: colors.primary, fontFamily: "ManropeBold", fontSize: 15, width: 26 }, instruction: { flex: 1, fontFamily: "BeVietnamPro", color: colors.textSecondary, fontSize: 14, lineHeight: 23 }
});
