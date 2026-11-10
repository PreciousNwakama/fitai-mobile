import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useEffect, useRef, useState } from "react";

import { getDailySummary, type DailySummary } from "../services/DailySummaryService";

export type MeAnalyticsState = {
  accountId?: string;
  status: "loading" | "ready" | "empty" | "error";
  summary?: DailySummary;
};

function hasRecordedActivity(summary: DailySummary) {
  return summary.totalSteps > 0 || summary.caloriesBurned > 0 || summary.totalWorkouts > 0;
}

export function useMeAnalytics(accountId?: string) {
  const [state, setState] = useState<MeAnalyticsState>({ accountId, status: accountId ? "loading" : "empty" });
  const requestRef = useRef(0);

  const refresh = useCallback(async () => {
    const request = ++requestRef.current;
    if (!accountId) {
      setState({ accountId: undefined, status: "empty" });
      return;
    }

    setState((current) => current.accountId === accountId && current.summary
      ? { ...current, status: "loading" }
      : { accountId, status: "loading" });

    try {
      const summary = await getDailySummary(accountId);
      if (request !== requestRef.current) return;
      setState({ accountId, summary: summary ?? undefined, status: summary && hasRecordedActivity(summary) ? "ready" : "empty" });
    } catch {
      if (request !== requestRef.current) return;
      setState({ accountId, status: "error" });
    }
  }, [accountId]);

  useEffect(() => {
    requestRef.current += 1;
    setState({ accountId, status: accountId ? "loading" : "empty" });
  }, [accountId]);

  useFocusEffect(useCallback(() => {
    void refresh();
    return () => { requestRef.current += 1; };
  }, [refresh]));

  return { state, refresh };
}
