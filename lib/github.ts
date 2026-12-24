export const GH_USER = "kimmitambo17-png";
export type Digest = { at: string; pushes: number; repos: { name: string; html_url: string; language: string | null; pushed_at: string }[] };
export async function syncGitHub(force = false): Promise<{ digest?: Digest; warning?: string }> {
  let old: Digest | undefined;
  try { old = JSON.parse(localStorage.getItem("gh") ?? "null") ?? undefined; } catch {}
  if (!force && old && Date.now() - Date.parse(old.at) < 36e5) return { digest: old };
  try {
    const get = async (path: string) => {
      const r = await fetch(`https://api.github.com/users/${GH_USER}/${path}`);
      if (!r.ok) throw new Error(`GitHub returned ${r.status}`);
      return r.json();
    };
    const [repos, events] = await Promise.all([get("repos?sort=pushed&per_page=10"), get("events/public?per_page=100")]);
    const digest = { at: new Date().toISOString(), repos, pushes: events.filter((e: { type: string }) => e.type === "PushEvent").length };
    try { localStorage.setItem("gh", JSON.stringify(digest)); } catch {}
    return { digest };
  } catch (e) {
    return { digest: old, warning: `${(e as Error).message}. ${old ? "Showing saved data." : "Try again later."}` };
  }
}
