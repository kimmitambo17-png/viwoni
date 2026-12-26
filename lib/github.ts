export const GH_USER = "kimmitambo17-png";
export type Digest = {
  at: string;
  pushes: number;
  activity?: { date: string; count: number }[];
  repos: { name: string; html_url: string; language: string | null; pushed_at: string }[];
};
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
    const pushes = events.filter((event: { type: string }) => event.type === "PushEvent");
    const activity = new Map<string, number>();
    for (const event of pushes as { created_at: string }[]) {
      const date = event.created_at.slice(0, 10);
      activity.set(date, (activity.get(date) ?? 0) + 1);
    }
    const digest = {
      at: new Date().toISOString(),
      repos,
      pushes: pushes.length,
      activity: [...activity].map(([date, count]) => ({ date, count })),
    };
    try { localStorage.setItem("gh", JSON.stringify(digest)); } catch {}
    return { digest };
  } catch (e) {
    return { digest: old, warning: `${(e as Error).message}. ${old ? "Showing saved data." : "Try again later."}` };
  }
}
