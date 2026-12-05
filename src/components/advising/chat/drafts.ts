/** Forget every unsent message draft kept in this tab (called when someone signs out). */
export function clearDrafts() {
  try {
    for (const key of Object.keys(sessionStorage)) if (key.startsWith("dat-draft:")) sessionStorage.removeItem(key);
  } catch {
    /* storage blocked: nothing was kept */
  }
}
