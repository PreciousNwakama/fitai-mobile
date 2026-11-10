// UI-only public-release switches. Keep feature implementations and stored data intact.
export const meRelease = Object.freeze({
  premium: false,
  bloodPressure: false,
  postCreation: true,
  storyCreation: true
});

export type MeReleaseFeature = keyof typeof meRelease;

export function meFeatureVisible(feature: MeReleaseFeature): boolean {
  return meRelease[feature];
}

export function deferredMeLink(path: string): boolean {
  const normalized = path.replace(/^\/+/, "");
  return (!meRelease.premium && /^pricing(?:\/|$)/.test(normalized)) ||
    (!meRelease.bloodPressure && /^blood-pressure-camera(?:\/|$)/.test(normalized));
}
