import { useId, type ReactNode } from 'react';
import { formatCount, formatCountUnit, formatNumber, type Locale } from './locale';
import type { MessageCatalog } from './messages.ru';

export function FlightPanel({ title, kicker, children }: { title: string; kicker?: string | undefined; children: ReactNode }) {
  const titleId = useId();
  return <section className="screen-card" aria-labelledby={titleId} aria-live="polite">
    <div className="screen-panel account-panel">
      {kicker && <p className="flight-kicker">{kicker}</p>}
      <h1 id={titleId}>{title}</h1>
      {children}
    </div>
  </section>;
}

export function FlightInstructions({ messages }: { messages: MessageCatalog }) {
  return <p className="flight-instruction">{messages.readyInstructionFirstLine} {messages.readyInstructionSecondLine}</p>;
}

export function FlightResult({ locale, messages, score, feathers, stars }: {
  locale: Locale; messages: MessageCatalog; score: number; feathers: number; stars: number;
}) {
  return <>
    <p className="result-score">{formatNumber(locale, score)} <span>{formatCountUnit(locale, 'score', score)}</span></p>
    <dl className="earnings-summary">
      <dt>{messages.accountVerifiedPickupsLabel}</dt>
      <dd>{formatNumber(locale, feathers)} {messages.feathersShortLabel}</dd>
      <dd>{formatCount(locale, 'gameStar', stars)}</dd>
    </dl>
  </>;
}
