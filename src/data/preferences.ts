import type { VolumeSystem } from '../domain/amounts';

const VOLUME_KEY = 'absinthe-minded:volume';

/** Display choices belong to this device, so they stay out of the exported bar data. */
export function loadVolumeSystem(): VolumeSystem {
  try {
    return localStorage.getItem(VOLUME_KEY) === 'ml' ? 'ml' : 'oz';
  } catch {
    return 'oz';
  }
}

export function saveVolumeSystem(value: VolumeSystem): void {
  try {
    localStorage.setItem(VOLUME_KEY, value);
  } catch {
    // Storage is blocked. The choice still applies until the app closes.
  }
}
