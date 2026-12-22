import type { Reminder } from '../learn/reminders';

/** Reminder text, set in italics the way a printed card would. */
export function Reminders({ list }: { list: Reminder[] }) {
  if (!list.length) return null;
  return <ul className="reminders">{list.map((r) => <li key={r.word}><b>{r.word}</b> {r.text}</li>)}</ul>;
}
