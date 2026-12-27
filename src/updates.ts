import { isTauri } from "@tauri-apps/api/core"

/**
 * Cherche une nouvelle version et la télécharge en arrière-plan. `ready` reçoit de quoi
 * l'installer : l'application se ferme, Windows met à jour, puis elle redémarre.
 */
export async function lookForUpdate(
  ready: (version: string, install: () => Promise<void>) => void,
) {
  if (!isTauri()) return
  try {
    const { check } = await import("@tauri-apps/plugin-updater")
    const update = await check()
    if (!update) return
    await update.download()
    ready(update.version, () => update.install())
  } catch (error) {
    // Hors ligne ou dépôt injoignable : on joue avec la version installée.
    console.warn("Mise à jour impossible", error)
  }
}
