import { writable } from 'svelte/store';
import type { RobloxScenePart } from './bridge';

export const sceneParts = writable<RobloxScenePart[]>([]);
export const showScene = writable(true);

export function setSceneParts(parts: RobloxScenePart[]): void {
  sceneParts.set(parts);
}
