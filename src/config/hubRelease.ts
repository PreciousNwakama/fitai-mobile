// UI-only release switches. Keep implementations and backend records intact.
export const hubRelease = Object.freeze({ live: false, creators: false, reelCreation: false, highlightCreation: false });
export function hubFeatureVisible(id: string): boolean {
  return id === "live" ? hubRelease.live : id === "creators" ? hubRelease.creators : id === "reel" ? hubRelease.reelCreation : id === "highlight" ? hubRelease.highlightCreation : true;
}
export function hubReleaseTab<T extends string>(id: T): T | "feed" {
  return hubFeatureVisible(id) ? id : "feed";
}
export function deferredHubLink(path: string): boolean {
  const normalized = path.replace(/^\/+/, "");
  return (!hubRelease.live && /^live-workout(?:\/|$)/.test(normalized)) ||
    (!hubRelease.creators && /^(?:creator|creators)(?:\/|$)/.test(normalized));
}
