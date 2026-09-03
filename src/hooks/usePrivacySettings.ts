import { useCallback, useEffect, useState } from "react";
import { defaultPrivacySettings, loadPrivacySettings, savePrivacySettings, type PrivacySettings } from "../data/privacy";

export function usePrivacySettings(userId?: string) {
  const [settings, setSettings] = useState<PrivacySettings>(defaultPrivacySettings);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let mounted = true;
    void loadPrivacySettings(userId).then((value) => { if (mounted) setSettings(value); }).finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [userId]);
  const updateSettings = useCallback(async (patch: Partial<PrivacySettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    await savePrivacySettings(next, userId);
    return next;
  }, [settings, userId]);
  return { settings, loading, updateSettings };
}
