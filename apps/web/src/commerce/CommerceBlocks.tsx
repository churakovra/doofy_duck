import type { ReactNode } from 'react';
import type { ShopCurrency } from '../account-shop';

/** Decorative currency mark shared by shop totals, wallet rows and the HUD summary. */
export function CurrencyToken({ currency }: { currency: ShopCurrency }) {
  if (currency === 'FEATHER') return <svg className="wallet-token coin-token commerce-token" aria-hidden="true" viewBox="0 0 20 20">
    <circle cx="10" cy="10" r="8.2" fill="#f0bd45" stroke="#a96f16" strokeWidth="1.2" />
    <circle cx="10" cy="10" r="6.1" fill="none" stroke="#ffedaa" strokeWidth="0.8" />
    <path d="m10 6.1 2.2 3.9-2.2 3.9-2.2-3.9z" fill="#fff2bd" stroke="#b47b20" strokeWidth="0.7" />
  </svg>;
  return <span className="wallet-token star-token commerce-token" aria-hidden="true">★</span>;
}

export type BalanceEntry = Readonly<{ currency: ShopCurrency; label: string; value: string | null }>;

/** Labelled, exact balances. A missing balance stays visibly unknown instead of becoming zero. */
export function BalanceList({ entries, label, className }: { entries: readonly BalanceEntry[]; label?: string | undefined; className?: string | undefined }) {
  return <dl className={`commerce-balances${className ? ` ${className}` : ''}`} aria-label={label}>
    {entries.map((entry) => <div key={entry.currency} className={`commerce-balance commerce-balance--${entry.currency.toLowerCase()}`}>
      <dt><CurrencyToken currency={entry.currency} /><span>{entry.label}</span></dt>
      <dd><strong title={entry.value ?? '—'}>{entry.value ?? '—'}</strong></dd>
    </div>)}
  </dl>;
}

export type CommerceNoticeTone = 'error' | 'warning' | 'info' | 'success';

/** One-line feedback block. Errors interrupt a screen reader; neutral updates do not. */
export function CommerceNotice({ tone = 'info', children, className }: { tone?: CommerceNoticeTone; children: ReactNode; className?: string | undefined }) {
  return <p className={`commerce-notice commerce-notice--${tone}${className ? ` ${className}` : ''}`}
    role={tone === 'error' || tone === 'warning' ? 'alert' : 'status'}>{children}</p>;
}

export type SegmentOption<T extends string> = Readonly<{ value: T; label: string }>;

/** Compact two-or-more-way switch used for shop categories. */
export function SegmentedControl<T extends string>({ options, value, onChange, label, className }: {
  options: readonly SegmentOption<T>[]; value: T; onChange(value: T): void;
  label?: string | undefined; className?: string | undefined;
}) {
  return <div className={`commerce-segmented${className ? ` ${className}` : ''}`} role="group" aria-label={label}>
    {options.map((option) => <button key={option.value} type="button" className="commerce-segment"
      aria-pressed={value === option.value} onClick={() => onChange(option.value)}>{option.label}</button>)}
  </div>;
}

export type ShopItemState = 'available' | 'owned' | 'equipped';

/** Collection tile for one cosmetic: artwork swatch, name and the next useful state. */
export function ShopItemCard({ name, priceLabel, state, swatchColor, selected, onSelect }: {
  name: string; priceLabel: string; state: ShopItemState; swatchColor: string; selected: boolean; onSelect(): void;
}) {
  return <button type="button" className={`account-shop-item commerce-item commerce-item--${state}${selected ? ' selected' : ''}`}
    aria-pressed={selected} onClick={onSelect}>
    <span className="account-shop-swatch commerce-swatch" aria-hidden="true" style={{ backgroundColor: swatchColor }} />
    <span className="account-shop-item-title">{name}</span>
    <span className="account-shop-item-price commerce-item-state">{priceLabel}</span>
  </button>;
}
