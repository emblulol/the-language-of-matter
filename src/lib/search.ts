/** 档案室检索：跨档案、证据、人物、实验、理论。 */
import type { SearchHit } from '../types';
import { content } from '../data';

function norm(text: string): string {
  return text.toLowerCase();
}

export function searchAll(query: string, limit = 40): SearchHit[] {
  const q = query.trim();
  if (!q) return [];
  const needle = norm(q);
  const hits: SearchHit[] = [];

  const push = (hit: SearchHit) => {
    if (hits.length < limit) hits.push(hit);
  };

  for (const archive of content.archives) {
    if (norm(archive.title).includes(needle) || norm(archive.summary).includes(needle) || archive.tags.some((t) => norm(t).includes(needle))) {
      push({ kind: 'archive', id: archive.id, title: archive.title, snippet: archive.summary });
    }
  }
  for (const evidence of content.evidence) {
    if (norm(evidence.label).includes(needle) || norm(evidence.statement).includes(needle)) {
      push({ kind: 'evidence', id: evidence.id, title: evidence.label, snippet: evidence.statement });
    }
  }
  for (const person of content.people) {
    if (norm(person.name).includes(needle) || norm(person.nameOriginal).includes(needle)) {
      push({ kind: 'person', id: person.id, title: `${person.name}（${person.nameOriginal}）`, snippet: person.bio });
    }
  }
  for (const theory of content.theories) {
    if (norm(theory.name).includes(needle) || theory.claims.some((c) => norm(c).includes(needle))) {
      push({ kind: 'theory', id: theory.id, title: theory.name, snippet: theory.claims.join('；') });
    }
  }
  for (const experiment of content.experiments) {
    if (norm(experiment.title).includes(needle) || experiment.observations.some((o) => norm(o).includes(needle))) {
      push({ kind: 'experiment', id: experiment.id, title: experiment.title, snippet: experiment.observations.join('；') });
    }
  }

  return hits;
}
