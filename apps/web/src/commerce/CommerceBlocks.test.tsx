// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BalanceList, CommerceNotice, CurrencyToken, SegmentedControl, ShopItemCard } from './CommerceBlocks';

describe('commerce blocks', () => {
  let host: HTMLDivElement;
  let root: Root;
  const render = (node: React.ReactNode) => act(() => root.render(node));

  beforeEach(() => {
    (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  it('renders currency tokens as decorative art next to the amount', () => {
    render(<><CurrencyToken currency="FEATHER" /><CurrencyToken currency="GAME_STAR" /></>);
    const coin = host.querySelector('svg.wallet-token.coin-token');
    const star = host.querySelector('.wallet-token.star-token');

    expect(coin?.getAttribute('aria-hidden')).toBe('true');
    expect(star?.getAttribute('aria-hidden')).toBe('true');
    expect(star?.textContent).toBe('★');
  });

  it('renders labelled balances and keeps unknown values as a dash instead of zero', () => {
    render(<BalanceList label="Account wallet" entries={[
      { currency: 'FEATHER', label: 'Coins', value: '42' },
      { currency: 'GAME_STAR', label: 'Stars', value: null },
    ]} />);
    const rows = [...host.querySelectorAll('.commerce-balance')];

    expect(host.querySelector('dl')?.getAttribute('aria-label')).toBe('Account wallet');
    expect(rows).toHaveLength(2);
    expect(rows[0]?.textContent).toContain('Coins');
    expect(rows[0]?.querySelector('strong')?.textContent).toBe('42');
    expect(rows[1]?.querySelector('strong')?.textContent).toBe('—');
    expect(rows[1]?.textContent).toContain('Stars');
  });

  it('announces errors as alerts and neutral information as status', () => {
    render(<>
      <CommerceNotice tone="error">Could not load</CommerceNotice>
      <CommerceNotice tone="success">Purchase confirmed</CommerceNotice>
    </>);

    expect(host.querySelector('.commerce-notice--error')?.getAttribute('role')).toBe('alert');
    expect(host.querySelector('.commerce-notice--success')?.getAttribute('role')).toBe('status');
  });

  it('exposes a two-option segmented control with pressed state', () => {
    const onChange = vi.fn();
    render(<SegmentedControl label="Shop categories" value="skin" options={[
      { value: 'skin', label: 'Duck' },
      { value: 'background', label: 'World' },
    ]} onChange={onChange} />);
    const buttons = [...host.querySelectorAll<HTMLButtonElement>('.commerce-segment')];

    expect(host.querySelector('.commerce-segmented')?.getAttribute('aria-label')).toBe('Shop categories');
    expect(buttons[0]?.getAttribute('aria-pressed')).toBe('true');
    expect(buttons[1]?.getAttribute('aria-pressed')).toBe('false');
    act(() => buttons[1]!.click());
    expect(onChange).toHaveBeenCalledWith('background');
  });

  it('shows a shop item card with its state, selection and accessible press state', () => {
    const onSelect = vi.fn();
    render(<ShopItemCard name="Mint" priceLabel="20 Coins" state="equipped" swatchColor="#a8d5ba" selected onSelect={onSelect} />);
    const card = host.querySelector<HTMLButtonElement>('.account-shop-item')!;

    expect(card.textContent).toContain('Mint');
    expect(card.textContent).toContain('20 Coins');
    expect(card.getAttribute('aria-pressed')).toBe('true');
    expect(card.className).toContain('selected');
    expect(card.className).toContain('commerce-item--equipped');
    expect(card.querySelector<HTMLElement>('.account-shop-swatch')?.style.backgroundColor).toBe('rgb(168, 213, 186)');
    act(() => card.click());
    expect(onSelect).toHaveBeenCalledTimes(1);
  });
});
