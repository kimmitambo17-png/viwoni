"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Unit } from "@/lib/db";
import { nudges } from "@/lib/ai";
import { GH_USER, syncGitHub } from "@/lib/github";
import { useTable, type Skill, type TechEvent } from "@/lib/useTable";
export default function Overseer({ units }: { units: Unit[] }) {
  const events = useTable<TechEvent>("tech_events", "starts").rows;
  const skills = useTable<Skill>("skills", "name").rows;
  const [repo, setRepo] = useState("");
  useEffect(() => { syncGitHub().then(r => setRepo(r.digest?.repos[0]?.name ?? "")); }, []);
  return (
    <>
      <section className="card liquid-sheen glass-hover md:col-span-4">
        <Link href="/career" className="block">
          <h2 className="!mt-0">Career hub</h2>
          <p className="text-muted">{skills.length} skills tracked{repo && <> · Latest repo: {repo}</>}</p>
        </Link>
        <a className="mt-3 inline-block" href={`https://github.com/${GH_USER}/bensoftprints`} rel="noreferrer" target="_blank">
          bensoftprints on GitHub ↗
        </a>
      </section>
      <section className="card liquid-sheen glass-hover md:col-span-4">
        <h2 className="!mt-0">CAT &amp; schedule nudges</h2>
        {nudges(units, events).map(n => <p key={n}>{n}</p>)}
      </section>
    </>
  );
}
