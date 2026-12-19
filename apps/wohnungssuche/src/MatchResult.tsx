import { Check, CircleHelp, X } from "lucide-react";
import type { Match } from "./matchScore.ts";

export function MatchScore({ match }: { match: Match | null }) {
  return <div className={match ? "score" : "score muted-score"} style={{ "--score": `${match?.score ?? 0}%` }}><strong>{match ? match.score : "–"}</strong><span>Match</span></div>;
}

export function MatchReasons({ match }: { match: Match | null }) {
  if (!match) return null;
  return <ul className="reasons">{match.reasons.map(({ met, text }) => {
    const Icon = met === null ? CircleHelp : met ? Check : X;
    return <li key={text} data-met={String(met)}><Icon size={17} aria-hidden="true" /><span className="visually-hidden">{met === null ? "Unklar: " : met ? "Passt: " : "Passt nicht: "}</span>{text}</li>;
  })}</ul>;
}
