import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { AccountApi, AccountApiError } from './account-api';
import { accountShopAppearance, type Equipment } from './account-shop-assets';
import { createPurchaseRecovery, formatDecimalBalance, isValidShopQuote, parseWalletBalances, type PurchaseIntent, type ShopCatalog, type ShopCatalogItem, type ShopCurrency, type ShopItemType, type ShopQuote, type WalletBalances } from './account-shop';
import { BalanceList, CommerceNotice, SegmentedControl, ShopItemCard, type BalanceEntry } from './commerce/CommerceBlocks';
import { GameButton } from './GameButton';
import { GameDialog } from './GameDialog';
import { GameWardrobePreview } from './GameWardrobePreview';
import type { Locale } from './locale';
import type { MessageCatalog } from './messages.ru';
import './account-commerce.css';

type Props = {
  api: AccountApi; accountId: string; sessionEpoch: number; locale: Locale; messages: MessageCatalog;
  portalContainer: RefObject<HTMLElement | null>; open: boolean; onOpenChange(open: boolean): void;
  equipment: Equipment; onEquipment(equipment: Equipment): void;
};
type InventoryPage = { items: readonly { item_type: ShopItemType; item_id: string }[]; next_cursor: string | null };
type EquipmentRow = { item_type: ShopItemType; item_id: string; revision: number };
type ShopCategory = ShopItemType;

function validDecimal(value: unknown): value is string { return typeof value === 'string' && /^(0|[1-9]\d{0,39})$/.test(value); }
function validType(value: unknown): value is ShopItemType { return value === 'skin' || value === 'background'; }
function parseCatalog(value: unknown): ShopCatalog {
  const catalog = value as Partial<ShopCatalog> | null;
  if (!catalog || typeof catalog.catalog_version !== 'string' || typeof catalog.enabled !== 'boolean' || !Array.isArray(catalog.items)) throw new Error('shop_catalog_invalid');
  const items = catalog.items.filter((item): item is ShopCatalogItem => Boolean(item && validType(item.item_type)
    && typeof item.item_id === 'string' && item.item_id.length > 0 && typeof item.asset_id === 'string'
    && typeof item.available === 'boolean' && typeof item.default === 'boolean' && item.display_name
    && typeof item.display_name.en === 'string' && typeof item.display_name.ru === 'string'
    && (item.price === null || (item.price && (item.price.currency === 'FEATHER' || item.price.currency === 'GAME_STAR') && validDecimal(item.price.amount)))));
  if (items.length !== catalog.items.length || items.length > 100) throw new Error('shop_catalog_invalid');
  return { catalog_version: catalog.catalog_version, enabled: catalog.enabled, items };
}
function parseEquipment(value: unknown): EquipmentRow[] {
  const rows = (value as { equipment?: unknown } | null)?.equipment;
  if (!Array.isArray(rows)) throw new Error('shop_equipment_invalid');
  return rows.filter((row): row is EquipmentRow => Boolean(row && typeof row === 'object' && validType(row.item_type)
    && typeof row.item_id === 'string' && Number.isSafeInteger(row.revision) && row.revision > 0));
}
function parseInventory(value: unknown): InventoryPage {
  const page = value as { items?: unknown; next_cursor?: unknown } | null;
  if (!Array.isArray(page?.items) || (page.next_cursor !== null && typeof page.next_cursor !== 'string')) throw new Error('shop_inventory_invalid');
  const items = page.items.filter((item): item is { item_type: ShopItemType; item_id: string } => Boolean(item && typeof item === 'object'
    && validType((item as { item_type?: unknown }).item_type) && typeof (item as { item_id?: unknown }).item_id === 'string'));
  if (items.length !== page.items.length) throw new Error('shop_inventory_invalid');
  return { items, next_cursor: page.next_cursor };
}
function errorCopy(error: unknown, messages: MessageCatalog): string {
  if (!(error instanceof AccountApiError)) return messages.accountShopUnavailable;
  if (error.code === 'insufficient_funds') return messages.accountShopInsufficient;
  if (error.code === 'expired_quote') return messages.accountShopExpired;
  if (error.code === 'stale_quote' || error.code === 'already_owned') return messages.accountShopStale;
  if (error.code === 'shop_disabled') return messages.accountShopDisabled;
  if (error.status === 401 || error.code === 'account_session_required' || error.code === 'account_session_expired' || error.code === 'account_session_identity_mismatch') return messages.accountSessionExpired;
  return error.status >= 500 || error.status === 0 ? messages.accountShopUnavailable : messages.accountShopPurchaseFailed;
}
function isDefinitivePurchaseFailure(error: unknown): boolean {
  return error instanceof AccountApiError && ['insufficient_funds', 'expired_quote', 'stale_quote', 'already_owned'].includes(error.code);
}
function localStorageOrUndefined(): Storage | undefined { try { return window.localStorage; } catch { return undefined; } }

export function AccountShop({ api, accountId, sessionEpoch, locale, messages, portalContainer, open, onOpenChange, equipment, onEquipment }: Props) {
  const [recovery] = useState(() => createPurchaseRecovery(localStorageOrUndefined()));
  const [catalog, setCatalog] = useState<ShopCatalog | null>(null);
  const [loadedAccount, setLoadedAccount] = useState<string | null>(null);
  const [wallet, setWallet] = useState<WalletBalances | null>(null);
  const [owned, setOwned] = useState<ReadonlySet<string>>(new Set());
  const [revisions, setRevisions] = useState<Partial<Record<ShopItemType, number>>>({});
  const [category, setCategory] = useState<ShopCategory>('skin');
  const categoryRef = useRef<ShopCategory>('skin');
  const [selected, setSelected] = useState<ShopCatalogItem | null>(null);
  const [quote, setQuote] = useState<ShopQuote | null>(null);
  const [pending, setPending] = useState<PurchaseIntent | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const dialogRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const pendingRef = useRef<HTMLElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const scopeRef = useRef({ accountId, sessionEpoch, epoch: 0, mounted: true });
  const quoteRequestRef = useRef(0);
  const equipmentRef = useRef(equipment);
  equipmentRef.current = equipment;
  const lookupStartedRef = useRef<string | null>(null);

  useLayoutEffect(() => {
    scopeRef.current.mounted = true;
    return () => {
      scopeRef.current.mounted = false;
      scopeRef.current.epoch += 1;
      quoteRequestRef.current += 1;
    };
  }, []);
  useLayoutEffect(() => {
    if (scopeRef.current.accountId === accountId && scopeRef.current.sessionEpoch === sessionEpoch) return;
    scopeRef.current.accountId = accountId;
    scopeRef.current.sessionEpoch = sessionEpoch;
    scopeRef.current.epoch += 1;
    quoteRequestRef.current += 1;
  }, [accountId, sessionEpoch]);
  const isCurrentScope = useCallback((account: string, epoch: number) => scopeRef.current.mounted
    && scopeRef.current.accountId === account && scopeRef.current.epoch === epoch, []);

  const refresh = useCallback(async () => {
    const requestedAccount = accountId;
    const requestEpoch = scopeRef.current.epoch;
    setBusy(true); setError('');
    try {
      const [catalogValue, walletValue, equipmentValue] = await Promise.all([api.shopCatalog(), api.walletBalances(), api.shopEquipment()]);
      if (!isCurrentScope(requestedAccount, requestEpoch)) return;
      const parsedCatalog = parseCatalog(catalogValue);
      const balances = parseWalletBalances(walletValue);
      const rows = parseEquipment(equipmentValue);
      const inventory = new Set<string>();
      let cursor: string | undefined;
      const seen = new Set<string>();
      for (let pageIndex = 0; pageIndex < 10; pageIndex += 1) {
        if (!isCurrentScope(requestedAccount, requestEpoch)) return;
        const page = parseInventory(await api.shopInventory(cursor));
        if (!isCurrentScope(requestedAccount, requestEpoch)) return;
        for (const item of page.items) inventory.add(`${item.item_type}:${item.item_id}`);
        if (!page.next_cursor) break;
        if (seen.has(page.next_cursor)) throw new Error('shop_inventory_cursor_invalid');
        seen.add(page.next_cursor); cursor = page.next_cursor;
        if (pageIndex === 9) throw new Error('shop_inventory_page_limit_exceeded');
      }
      if (!isCurrentScope(requestedAccount, requestEpoch)) return;
      const equippedRows = rows.reduce((result, row) => ({ ...result, [row.item_type]: row }), {} as Partial<Record<ShopItemType, EquipmentRow>>);
      const nextEquipment = {
        skinId: equippedRows.skin?.item_id ?? 'classic',
        backgroundId: equippedRows.background?.item_id ?? 'meadow',
      };
      setCatalog(parsedCatalog); setWallet(balances); setOwned(inventory);
      setLoadedAccount(requestedAccount);
      setRevisions({
        ...(equippedRows.skin ? { skin: equippedRows.skin.revision } : {}),
        ...(equippedRows.background ? { background: equippedRows.background.revision } : {}),
      });
      onEquipment(nextEquipment);
      setSelected((current) => (current?.item_type === categoryRef.current && parsedCatalog.items.find((item) => item.item_type === current.item_type && item.item_id === current.item_id)) || parsedCatalog.items.find((item) => item.item_type === categoryRef.current) || null);
      setPending(recovery.pending(requestedAccount) ?? null);
    } catch (reason) {
      if (isCurrentScope(requestedAccount, requestEpoch)) setError(errorCopy(reason, messages));
    } finally { if (isCurrentScope(requestedAccount, requestEpoch)) setBusy(false); }
  }, [accountId, api, isCurrentScope, messages, onEquipment, recovery]);

  useEffect(() => {
    setLoadedAccount(null); setCatalog(null); setWallet(null); setOwned(new Set()); setSelected(null); setPending(recovery.pending(accountId) ?? null); setQuote(null); setError(''); setNotice(''); lookupStartedRef.current = null;
  }, [accountId, recovery, sessionEpoch]);
  useEffect(() => {
    if (!open) return;
    categoryRef.current = 'skin';
    setCategory('skin');
    setSelected((current) => current?.item_type === 'skin' ? current : null);
    setQuote(null);
    quoteRequestRef.current += 1;
  }, [open]);
  useEffect(() => { if (open) void refresh(); }, [open, refresh, sessionEpoch]);
  const close = () => { onOpenChange(false); triggerRef.current?.focus(); };
  useEffect(() => {
    if (!open || !quote) return;
    confirmRef.current?.focus();
    confirmRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [open, quote]);
  useEffect(() => {
    if (!open || !pending) return;
    pendingRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [open, pending]);
  useEffect(() => {
    if (!open || (!error && !notice)) return;
    feedbackRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [error, notice, open]);

  const skinItem = catalog?.items.find((item) => item.item_type === 'skin' && item.item_id === equipment.skinId);
  const backgroundItem = catalog?.items.find((item) => item.item_type === 'background' && item.item_id === equipment.backgroundId);
  const previewAppearance = selected
    ? selected.item_type === 'skin'
      ? { ...accountShopAppearance(selected), world: accountShopAppearance(backgroundItem ?? catalog?.items.find((item) => item.item_type === 'background') ?? selected).world }
      : { ...accountShopAppearance(selected), duck: accountShopAppearance(skinItem ?? catalog?.items.find((item) => item.item_type === 'skin') ?? selected).duck }
    : undefined;
  const keyFor = (item: ShopCatalogItem) => `${item.item_type}:${item.item_id}`;
  const isSelectedOwned = selected ? owned.has(keyFor(selected)) : false;
  const isSelectedEquipped = Boolean(selected && (selected.item_type === 'skin'
    ? equipment.skinId === selected.item_id
    : equipment.backgroundId === selected.item_id));
  const canEquipSelected = Boolean(selected && isSelectedOwned && !isSelectedEquipped && catalog?.enabled);
  const canBuySelected = Boolean(selected && !isSelectedOwned && !isSelectedEquipped && selected.available && selected.price
    && catalog?.enabled && recovery.canRetain && !pending);

  const equip = async (item: ShopCatalogItem) => {
    if (!catalog?.enabled || !owned.has(keyFor(item))) return;
    const revision = revisions[item.item_type];
    if (!revision) { setError(messages.accountShopRefreshRequired); return; }
    setBusy(true); setError(''); setNotice('');
    const requestedAccount = accountId;
    const requestEpoch = scopeRef.current.epoch;
    try {
      const row = await api.setShopEquipment(item.item_type, item.item_id, revision);
      if (!isCurrentScope(requestedAccount, requestEpoch)) return;
      const next = { ...equipmentRef.current, [item.item_type === 'skin' ? 'skinId' : 'backgroundId']: row.item_id };
      setRevisions((current) => ({ ...current, [item.item_type]: row.revision })); onEquipment(next);
    } catch (reason) {
      if (!isCurrentScope(requestedAccount, requestEpoch)) return;
      if (reason instanceof AccountApiError && reason.code === 'stale_equipment' && reason.current && typeof reason.current === 'object') {
        const current = reason.current as EquipmentRow;
        if (validType(current.item_type) && typeof current.item_id === 'string' && Number.isSafeInteger(current.revision)) {
          setRevisions((rows) => ({ ...rows, [current.item_type]: current.revision }));
          onEquipment({ ...equipmentRef.current, [current.item_type === 'skin' ? 'skinId' : 'backgroundId']: current.item_id });
        }
        setError(messages.accountShopEquipmentConflict);
      } else setError(errorCopy(reason, messages));
    } finally { if (isCurrentScope(requestedAccount, requestEpoch)) setBusy(false); }
  };

  const resolvePending = async (intent: PurchaseIntent, requestEpoch = scopeRef.current.epoch) => {
    if (intent.accountId !== accountId || !isCurrentScope(intent.accountId, requestEpoch)) return;
    lookupStartedRef.current = intent.idempotencyKey;
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await api.shopPurchaseLookup(intent.idempotencyKey);
      if (!isCurrentScope(intent.accountId, requestEpoch)) return;
      recovery.resolve(intent.accountId); setPending(null); setQuote(null);
      const purchase = (result as { purchase?: { item_type?: ShopItemType; item_id?: string } }).purchase;
      if (purchase?.item_type && purchase.item_id) setOwned((current) => new Set([...current, `${purchase.item_type}:${purchase.item_id}`]));
      setNotice(messages.accountShopPurchaseResolved);
      void refresh();
    } catch (reason) {
      if (!isCurrentScope(intent.accountId, requestEpoch)) return;
      setPending(intent);
      if (reason instanceof AccountApiError && reason.status === 404) {
        setError(messages.accountShopPending);
      } else if (reason instanceof AccountApiError && (reason.status === 401 || reason.code === 'account_session_required' || reason.code === 'account_session_expired' || reason.code === 'account_session_identity_mismatch')) {
        setError(errorCopy(reason, messages));
      } else setError(messages.accountShopPending);
    } finally { if (isCurrentScope(intent.accountId, requestEpoch)) setBusy(false); }
  };
  useEffect(() => {
    if (!open || loadedAccount !== accountId || !pending || pending.accountId !== accountId || busy || lookupStartedRef.current === pending.idempotencyKey) return;
    lookupStartedRef.current = pending.idempotencyKey;
    void resolvePending(pending);
  }, [accountId, busy, loadedAccount, open, pending]);
  const submitPurchase = async (intent: PurchaseIntent, requestEpoch = scopeRef.current.epoch) => {
    if (intent.accountId !== accountId || !isCurrentScope(intent.accountId, requestEpoch)) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await api.shopPurchase(intent.quote.quote_id, intent.idempotencyKey);
      if (!isCurrentScope(intent.accountId, requestEpoch)) return;
      recovery.resolve(intent.accountId); setPending(null); setQuote(null);
      const purchase = (result as { purchase?: { item_type?: ShopItemType; item_id?: string } }).purchase;
      if (purchase?.item_type && purchase.item_id) setOwned((current) => new Set([...current, `${purchase.item_type}:${purchase.item_id}`]));
      setNotice(messages.accountShopPurchaseResolved); void refresh();
    } catch (reason) {
      if (!isCurrentScope(intent.accountId, requestEpoch)) return;
      if (!isDefinitivePurchaseFailure(reason)) {
        setPending(intent); setError(messages.accountShopPending);
        await resolvePending(intent, requestEpoch);
      } else {
        recovery.resolve(intent.accountId); setPending(null); setQuote(null); setError(errorCopy(reason, messages));
      }
    } finally { if (isCurrentScope(intent.accountId, requestEpoch)) setBusy(false); }
  };
  const requestQuote = async (item: ShopCatalogItem) => {
    if (!catalog?.enabled || !item.available || recovery.pending(accountId)) return;
    setBusy(true); setError(''); setNotice('');
    const requestedAccount = accountId;
    const requestEpoch = scopeRef.current.epoch;
    const quoteRequest = ++quoteRequestRef.current;
    try {
      const serverQuote = await api.shopQuote(item.item_type, item.item_id);
      if (!isCurrentScope(requestedAccount, requestEpoch) || quoteRequest !== quoteRequestRef.current) return;
      if (!isValidShopQuote(serverQuote) || serverQuote.item_id !== item.item_id || serverQuote.item_type !== item.item_type) throw new Error('shop_quote_invalid');
      setQuote(serverQuote);
    } catch (reason) { if (isCurrentScope(requestedAccount, requestEpoch) && quoteRequest === quoteRequestRef.current) setError(errorCopy(reason, messages)); }
    finally { if (isCurrentScope(requestedAccount, requestEpoch)) setBusy(false); }
  };
  const confirmPurchase = () => {
    if (!quote || !selected || selected.item_type !== quote.item_type || selected.item_id !== quote.item_id || !recovery.canRetain) return;
    try {
      const intent = recovery.begin(accountId, quote);
      setPending(intent);
      void submitPurchase(intent);
    } catch (reason) {
      setError(reason instanceof Error && reason.message === 'purchase_resolution_required' ? messages.accountShopPending : messages.accountShopStorageWarning);
    }
  };
  const currencyName = (currency: ShopCurrency) => currency === 'FEATHER' ? messages.accountShopCurrencyFeather : messages.accountShopCurrencyStar;
  const priceLabel = ({ amount, currency }: { amount: string; currency: ShopCurrency }) => `${formatDecimalBalance(amount, locale)} ${currencyName(currency)}`;
  const balance = (currency: ShopCurrency) => wallet ? formatDecimalBalance(wallet[currency], locale) : '—';
  const quotedItem = quote && catalog?.items.find((item) => item.item_type === quote.item_type && item.item_id === quote.item_id);
  const categoryLabel = (itemType: ShopCategory) => itemType === 'skin' ? messages.accountShopDuckCategory : messages.accountShopWorldCategory;
  const walletEntries: BalanceEntry[] = [
    { currency: 'FEATHER', label: messages.accountShopCurrencyFeather, value: wallet ? balance('FEATHER') : null },
    { currency: 'GAME_STAR', label: messages.accountShopCurrencyStar, value: wallet ? balance('GAME_STAR') : null },
  ];
  const selectedStatus = !selected ? '' : isSelectedEquipped ? messages.accountShopEquipped
    : isSelectedOwned ? messages.accountShopOwned
      : selected.price ? `${formatDecimalBalance(selected.price.amount, locale)} ${currencyName(selected.price.currency)}` : '';

  return <>
    <GameButton ref={triggerRef} variant="control" className="account-shop-trigger" aria-haspopup="dialog" aria-expanded={open} onClick={() => open ? close() : onOpenChange(true)}>{messages.accountShopLabel}</GameButton>
    <GameDialog open={open} container={portalContainer} dialogRef={dialogRef}
      title={messages.accountShopHeading} closeLabel={messages.closeDialogLabel} onClose={close}
      className="account-shop-dialog" backdropClassName="account-shop-backdrop">
      <div className="account-shop-wallet commerce-wallet-header">
        <BalanceList entries={walletEntries} label={messages.accountShopWallet} />
        <small>{messages.accountShopStarNote}</small>
      </div>
      {!recovery.canRetain && <CommerceNotice tone="error" className="wallet-access-error">{messages.accountShopStorageWarning}</CommerceNotice>}
      {loadedAccount === accountId && catalog && !catalog.enabled && <CommerceNotice tone="warning">{messages.accountShopDisabled}</CommerceNotice>}
      {busy && loadedAccount !== accountId && <CommerceNotice tone="info">{messages.accountShopLoading}</CommerceNotice>}
      {(error || notice) && <div className="commerce-feedback" ref={feedbackRef}>
        {error && <CommerceNotice tone="error" className="wallet-access-error">{error}</CommerceNotice>}
        {error && !pending && <GameButton variant="control" onClick={() => void refresh()} disabled={busy}>{messages.accountShopTryAgain}</GameButton>}
        {notice && <CommerceNotice tone="success">{notice}</CommerceNotice>}
      </div>}
      {previewAppearance && selected && <div className="commerce-preview">
        <GameWardrobePreview appearance={previewAppearance} label={messages.accountShopHeading} />
      </div>}
      {selected && <div className={`account-shop-selected commerce-selected commerce-selected--${isSelectedEquipped ? 'equipped' : isSelectedOwned ? 'owned' : 'available'}`}>
        <strong>{selected.display_name[locale]}</strong>
        {selectedStatus && <span>{selectedStatus}</span>}
      </div>}
      <SegmentedControl className="account-shop-tabs" label={messages.accountShopHeading} value={category}
        options={(['skin', 'background'] as ShopCategory[]).map((itemType) => ({ value: itemType, label: categoryLabel(itemType) }))}
        onChange={(itemType) => {
          if (itemType === categoryRef.current) return;
          categoryRef.current = itemType;
          setCategory(itemType);
          quoteRequestRef.current += 1;
          setQuote(null);
          setSelected(catalog?.items.find((item) => item.item_type === itemType) ?? null);
        }} />
      <div key={category} className="account-shop-items commerce-collection" role="group" aria-label={category === 'skin' ? messages.accountShopSkins : messages.accountShopWorlds}>
        {loadedAccount === accountId && catalog?.items.filter((item) => item.item_type === category).map((item) => {
          const isOwned = owned.has(keyFor(item));
          const isEquipped = item.item_type === 'skin' ? equipment.skinId === item.item_id : equipment.backgroundId === item.item_id;
          const isSelected = selected?.item_id === item.item_id && selected.item_type === item.item_type;
          const price = item.price ? `${formatDecimalBalance(item.price.amount, locale)} ${currencyName(item.price.currency)}` : messages.accountShopOwned;
          const appearance = accountShopAppearance(item);
          const swatchColor = item.item_type === 'skin' ? appearance.duck.body : appearance.world.sky;
          return <ShopItemCard key={`${item.item_type}:${item.item_id}`}
            name={item.display_name[locale]}
            priceLabel={isEquipped ? messages.accountShopEquipped : isOwned ? messages.accountShopOwned : price}
            state={isEquipped ? 'equipped' : isOwned ? 'owned' : 'available'}
            swatchColor={`#${swatchColor.toString(16).padStart(6, '0')}`}
            selected={isSelected}
            onSelect={() => { quoteRequestRef.current += 1; setSelected(item); setQuote(null); }} />;
        })}
        {catalog && !catalog.items.some((item) => item.item_type === category) && <p className="commerce-empty">{messages.accountShopUnavailable}</p>}
      </div>
      {!quote && selected && loadedAccount === accountId && <div className="account-shop-actions commerce-action-bar">
        {isSelectedEquipped
          ? <GameButton variant="primary" disabled>{messages.accountShopEquipped}</GameButton>
          : isSelectedOwned
            ? <GameButton variant="primary" onClick={() => void equip(selected)} disabled={busy || !canEquipSelected}>{messages.accountShopEquip}</GameButton>
            : <GameButton variant="primary" onClick={() => void requestQuote(selected)} disabled={busy || !canBuySelected}
                aria-label={selected.price ? `${messages.accountShopBuy} ${priceLabel(selected.price)}` : undefined}>{selected.price ? priceLabel(selected.price) : messages.accountShopBuy}</GameButton>}
      </div>}
      {quote && <section className="account-shop-confirmation commerce-confirmation" aria-label={messages.accountShopConfirm}>
        <p><strong>{messages.accountShopConfirm}</strong></p>
        <p className="commerce-confirmation-item"><span>{quotedItem?.display_name[locale] ?? quote.item_id}</span><strong>{formatDecimalBalance(quote.amount, locale)} {currencyName(quote.currency)}</strong></p>
        <div className="commerce-confirmation-actions">
          <GameButton ref={confirmRef} variant="primary" onClick={confirmPurchase} disabled={busy || !recovery.canRetain}
            aria-label={`${messages.accountShopBuy} ${priceLabel(quote)}`}>{priceLabel(quote)}</GameButton>
          <GameButton variant="control" onClick={() => setQuote(null)} disabled={busy}>{messages.accountShopCancel}</GameButton>
        </div>
      </section>}
      {loadedAccount === accountId && pending?.accountId === accountId && <section ref={pendingRef} className="account-shop-pending commerce-pending" role="status">
        <CommerceNotice tone="warning">{messages.accountShopPending}</CommerceNotice>
        <div className="commerce-pending-actions">
          <GameButton variant="control" onClick={() => void resolvePending(pending)} disabled={busy}>{messages.accountShopResolve}</GameButton>
          <GameButton variant="control" onClick={() => void submitPurchase(pending)} disabled={busy}>{messages.accountShopRetry}</GameButton>
        </div>
      </section>}
    </GameDialog>
  </>;
}
