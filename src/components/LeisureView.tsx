import React, { useState } from 'react';
import {
  CheckCircle2,
  Film,
  Gift,
  Minus,
  Plus,
  ShoppingBag,
  Star,
  Trash2,
  Tv,
  X,
} from 'lucide-react';
import type { MediaItem, PlannerState, WishlistItem } from '../types/planner';
import { formatCurrency, getCurrencySymbol } from '../utils/dates2027';

interface LeisureViewProps {
  state: PlannerState;
  onAddWishlist: (item: Omit<WishlistItem, 'id'>) => void;
  onBuyWishlistItem: (id: string, recordInFinance: boolean) => void;
  onDeleteWishlist: (id: string) => void;
  onAddMedia: (item: Omit<MediaItem, 'id'>) => void;
  onUpdateMedia: (id: string, patch: Partial<MediaItem>) => void;
  onDeleteMedia: (id: string) => void;
}

export const LeisureView: React.FC<LeisureViewProps> = ({
  state,
  onAddWishlist,
  onBuyWishlistItem,
  onDeleteWishlist,
  onAddMedia,
  onUpdateMedia,
  onDeleteMedia,
}) => {
  const [subTab, setSubTab] = useState<'wishlist' | 'media'>('wishlist');
  const { currency, locale } = state.preferences;
  const currencySymbol = getCurrencySymbol(currency);

  // Wishlist form
  const [wishTitle, setWishTitle] = useState('');
  const [wishCost, setWishCost] = useState('');
  const [wishCategory, setWishCategory] = useState('Tecnologia');
  const [wishPriority, setWishPriority] = useState<'high' | 'medium' | 'low'>('medium');
  const [wishNotes, setWishNotes] = useState('');

  // Media form
  const [mediaTitle, setMediaTitle] = useState('');
  const [mediaKind, setMediaKind] = useState<'Filme' | 'Série'>('Filme');
  const [mediaSeason, setMediaSeason] = useState('');
  const [mediaPlatform, setMediaPlatform] = useState('');
  const [mediaFilter, setMediaFilter] = useState<'all' | 'want' | 'watching' | 'done'>('all');
  const [mediaKindFilter, setMediaKindFilter] = useState<'all' | 'Filme' | 'Série'>('all');

  // Modal de 10 estrelas (meia em meia estrela: 0,5 a 10)
  const [ratingTarget, setRatingTarget] = useState<MediaItem | null>(null);
  const [draftRating, setDraftRating] = useState<number>(0);
  const [hoverRating, setHoverRating] = useState<number | null>(null);

  const openRatingModal = (item: MediaItem) => {
    setRatingTarget(item);
    setDraftRating(item.rating ?? 0);
    setHoverRating(null);
  };

  const formatScore = (val: number) => String(val).replace('.', ',');

  const formatSeason = (season?: string): string => {
    const trimmed = season?.trim();
    if (!trimmed) return '';
    return /^\d+$/.test(trimmed) ? `Temp. ${trimmed}` : trimmed;
  };

  const wantedItems = state.wishlist.filter((w) => w.status === 'wanted');
  const boughtItems = state.wishlist.filter((w) => w.status === 'bought');
  const totalWantedCost = wantedItems.reduce((acc, w) => acc + w.estimatedCost, 0);

  const filteredMedia = state.mediaItems.filter((m) => {
    const matchesStatus = mediaFilter === 'all' || m.status === mediaFilter;
    const matchesKind = mediaKindFilter === 'all' || m.kind === mediaKindFilter;
    return matchesStatus && matchesKind;
  });

  const handleAddWish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wishTitle.trim()) return;
    const cost = parseFloat(wishCost.replace(',', '.'));
    onAddWishlist({
      title: wishTitle.trim(),
      category: wishCategory,
      estimatedCost: isNaN(cost) || cost < 0 ? 0 : cost,
      priority: wishPriority,
      status: 'wanted',
      notes: wishNotes.trim() || undefined,
    });
    setWishTitle('');
    setWishCost('');
    setWishNotes('');
  };

  const handleAddMedia = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mediaTitle.trim()) return;
    onAddMedia({
      title: mediaTitle.trim(),
      kind: mediaKind,
      season: mediaKind === 'Série' && mediaSeason.trim() ? mediaSeason.trim() : undefined,
      status: 'want',
      platform: mediaPlatform.trim() || undefined,
    });
    setMediaTitle('');
    setMediaSeason('');
    setMediaPlatform('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        <button
          className={`btn btn-sm ${subTab === 'wishlist' ? 'btn-primary' : ''}`}
          onClick={() => setSubTab('wishlist')}
        >
          <Gift size={15} /> Wishlist & Finanças ({wantedItems.length})
        </button>
        <button
          className={`btn btn-sm ${subTab === 'media' ? 'btn-primary' : ''}`}
          onClick={() => setSubTab('media')}
        >
          <Film size={15} /> Filmes & Séries ({state.mediaItems.length})
        </button>
      </div>

      {subTab === 'wishlist' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div className="grid-3">
            <div className="card">
              <div className="stat-label">Desejos Ativos</div>
              <div className="stat-value">{wantedItems.length}</div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                {boughtItems.length} já conquistado(s)
              </div>
            </div>
            <div className="card">
              <div className="stat-label">Total Estimado da Wishlist</div>
              <div className="stat-value">
                {formatCurrency(totalWantedCost, currency, locale)}
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                Soma dos itens desejados
              </div>
            </div>
            <div className="card">
              <div className="stat-label">Reserva Acumulada (Finanças)</div>
              <div className="stat-value" style={{ color: 'var(--success)' }}>
                {formatCurrency(state.financeConfig.currentSaved, currency, locale)}
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                Puxado da aba Finanças
              </div>
            </div>
          </div>

          <form
            onSubmit={handleAddWish}
            className="card"
            style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}
          >
            <input
              className="input"
              style={{ flex: '2 1 200px' }}
              placeholder="O que você deseja comprar ou viver?"
              value={wishTitle}
              onChange={(e) => setWishTitle(e.target.value)}
            />
            <input
              type="number"
              step="0.01"
              className="input"
              style={{ flex: '0 1 120px' }}
              placeholder={`Preço (${currencySymbol})`}
              value={wishCost}
              onChange={(e) => setWishCost(e.target.value)}
            />
            <select
              className="select"
              style={{ flex: '0 1 130px' }}
              value={wishCategory}
              onChange={(e) => setWishCategory(e.target.value)}
            >
              <option value="Tecnologia">Tecnologia</option>
              <option value="Casa">Casa</option>
              <option value="Viagem">Viagem</option>
              <option value="Roupas">Roupas</option>
              <option value="Lazer">Lazer</option>
              <option value="Outros">Outros</option>
            </select>
            <select
              className="select"
              style={{ flex: '0 1 120px' }}
              value={wishPriority}
              onChange={(e) => setWishPriority(e.target.value as 'high' | 'medium' | 'low')}
            >
              <option value="high">Alta</option>
              <option value="medium">Média</option>
              <option value="low">Baixa</option>
            </select>
            <input
              className="input"
              style={{ flex: '1 1 160px' }}
              placeholder="Nota / loja (opcional)"
              value={wishNotes}
              onChange={(e) => setWishNotes(e.target.value)}
            />
            <button type="submit" className="btn btn-primary">
              <Plus size={15} /> Adicionar
            </button>
          </form>

          <div className="card">
            <div className="card-header">
              <div className="card-title">Lista de Desejos</div>
            </div>
            <div className="list-stack">
              {wantedItems.length === 0 ? (
                <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                  Nenhum item na sua Wishlist ainda. Ao marcar um item como comprado, você pode
                  lançar a despesa automaticamente em Finanças.
                </div>
              ) : (
                wantedItems.map((item) => {
                  const fitsSaved =
                    item.estimatedCost > 0 &&
                    state.financeConfig.currentSaved >= item.estimatedCost;
                  return (
                    <div key={item.id} className="list-row" style={{ flexWrap: 'wrap' }}>
                      <div style={{ flex: '1 1 220px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 700, fontSize: '14px' }}>{item.title}</span>
                          <span className="badge">{item.category}</span>
                          <span
                            className={`badge ${
                              item.priority === 'high'
                                ? 'badge-danger'
                                : item.priority === 'medium'
                                ? 'badge-warning'
                                : ''
                            }`}
                          >
                            {item.priority === 'high'
                              ? 'Alta'
                              : item.priority === 'medium'
                              ? 'Média'
                              : 'Baixa'}
                          </span>
                          {fitsSaved && (
                            <span className="badge badge-success">Cabe na reserva</span>
                          )}
                        </div>
                        {item.notes && (
                          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '3px' }}>
                            {item.notes}
                          </div>
                        )}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 700, fontSize: '14px' }}>
                          {formatCurrency(item.estimatedCost, currency, locale)}
                        </span>
                        <button
                          className="btn btn-sm btn-primary"
                          onClick={() => onBuyWishlistItem(item.id, true)}
                          title="Marcar como comprado e lançar despesa em Finanças"
                        >
                          <ShoppingBag size={13} /> Comprei → Finanças
                        </button>
                        <button
                          className="btn btn-sm"
                          onClick={() => onBuyWishlistItem(item.id, false)}
                          title="Marcar como obtido sem lançar despesa"
                        >
                          <CheckCircle2 size={13} />
                        </button>
                        <button
                          className="btn btn-sm btn-danger"
                          onClick={() => onDeleteWishlist(item.id)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {boughtItems.length > 0 && (
            <div className="card">
              <div className="card-header">
                <div className="card-title">Já Conquistados ({boughtItems.length})</div>
              </div>
              <div className="list-stack">
                {boughtItems.map((item) => (
                  <div key={item.id} className="list-row" style={{ opacity: 0.75 }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '13.5px', textDecoration: 'line-through' }}>
                        {item.title}
                      </div>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                        {item.boughtDate || ''} • {formatCurrency(item.estimatedCost, currency, locale)}
                        {item.transactionId ? ' • Lançado em Finanças' : ''}
                      </div>
                    </div>
                    <button
                      className="btn btn-sm btn-danger"
                      onClick={() => onDeleteWishlist(item.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {subTab === 'media' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <form
            onSubmit={handleAddMedia}
            className="card"
            style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}
          >
            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                type="button"
                className={`btn btn-sm ${mediaKind === 'Filme' ? 'btn-primary' : ''}`}
                onClick={() => {
                  setMediaKind('Filme');
                  setMediaSeason('');
                }}
              >
                <Film size={14} /> Filme
              </button>
              <button
                type="button"
                className={`btn btn-sm ${mediaKind === 'Série' ? 'btn-primary' : ''}`}
                onClick={() => setMediaKind('Série')}
              >
                <Tv size={14} /> Série
              </button>
            </div>
            <input
              className="input"
              style={{ flex: '2 1 190px' }}
              placeholder={mediaKind === 'Série' ? 'Nome da série...' : 'Nome do filme...'}
              value={mediaTitle}
              onChange={(e) => setMediaTitle(e.target.value)}
            />
            {mediaKind === 'Série' && (
              <input
                className="input"
                style={{ flex: '0 1 155px' }}
                placeholder="Temporada (ex: 1, 2, T3...)"
                value={mediaSeason}
                onChange={(e) => setMediaSeason(e.target.value)}
              />
            )}
            <input
              className="input"
              style={{ flex: '1 1 140px' }}
              placeholder="Onde ver (Netflix, Cinema...)"
              value={mediaPlatform}
              onChange={(e) => setMediaPlatform(e.target.value)}
            />
            <button type="submit" className="btn btn-primary">
              <Plus size={15} /> Adicionar
            </button>
          </form>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '10px',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {(
                [
                  ['all', 'Todos'],
                  ['want', 'Quero ver'],
                  ['watching', 'Assistindo'],
                  ['done', 'Vistos'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  className={`btn btn-sm ${mediaFilter === key ? 'btn-primary' : ''}`}
                  onClick={() => setMediaFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {(
                [
                  ['all', 'Todos os tipos'],
                  ['Filme', 'Filmes'],
                  ['Série', 'Séries'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  className={`btn btn-sm ${mediaKindFilter === key ? 'btn-primary' : ''}`}
                  onClick={() => setMediaKindFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {filteredMedia.length === 0 ? (
            <div className="card" style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
              Nenhum filme ou série nesta lista ainda.
            </div>
          ) : (
            <div className="grid-2">
              {filteredMedia.map((m) => (
                <div key={m.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {m.kind === 'Filme' ? (
                        <Film size={16} color="var(--accent)" />
                      ) : (
                        <Tv size={16} color="var(--accent)" />
                      )}
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 700, fontSize: '14px' }}>{m.title}</span>
                          <span className={`badge ${m.kind === 'Série' ? 'badge-accent' : ''}`}>
                            {m.kind}
                          </span>
                          {m.kind === 'Série' && m.season && (
                            <span className="badge badge-success">{formatSeason(m.season)}</span>
                          )}
                        </div>
                        {m.platform && (
                          <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                            {m.platform}
                          </div>
                        )}
                      </div>
                    </div>
                    <button
                      className="btn btn-sm btn-danger"
                      onClick={() => onDeleteMedia(m.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>

                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <select
                      className="select"
                      style={{ width: 'auto', padding: '5px 8px', fontSize: '12px' }}
                      aria-label={`Tipo de ${m.title}`}
                      value={m.kind}
                      onChange={(e) => {
                        const nextKind = e.target.value as 'Filme' | 'Série';
                        onUpdateMedia(m.id, {
                          kind: nextKind,
                          season: nextKind === 'Filme' ? undefined : m.season,
                        });
                      }}
                    >
                      <option value="Filme">Filme</option>
                      <option value="Série">Série</option>
                    </select>

                    {m.kind === 'Série' && (
                      <input
                        className="input"
                        style={{ width: '88px', padding: '5px 8px', fontSize: '12px' }}
                        placeholder="Temp."
                        aria-label={`Temporada de ${m.title}`}
                        title="Temporada assistida (ex: 1, 2, T3)"
                        value={m.season ?? ''}
                        onChange={(e) =>
                          onUpdateMedia(m.id, {
                            season: e.target.value ? e.target.value : undefined,
                          })
                        }
                      />
                    )}

                    <select
                      className="select"
                      style={{ width: 'auto', padding: '5px 8px', fontSize: '12px' }}
                      value={m.status}
                      onChange={(e) =>
                        onUpdateMedia(m.id, { status: e.target.value as MediaItem['status'] })
                      }
                    >
                      <option value="want">Quero ver</option>
                      <option value="watching">Assistindo</option>
                      <option value="done">Visto</option>
                    </select>

                    <button
                      type="button"
                      className={`btn btn-sm ${m.rating ? 'badge-warning' : ''}`}
                      onClick={() => openRatingModal(m)}
                      title="Clique para dar nota de 0,5 a 10 estrelas"
                    >
                      <Star
                        size={14}
                        color="var(--warning)"
                        fill={m.rating ? 'var(--warning)' : 'none'}
                      />
                      {m.rating ? `${formatScore(m.rating)}/10` : 'Dar nota'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Modal de Avaliação com 10 Estrelas (de 0,5 em 0,5) */}
          {ratingTarget && (
            <div
              style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(11, 15, 25, 0.68)',
                backdropFilter: 'blur(4px)',
                display: 'grid',
                placeItems: 'center',
                padding: '16px',
                zIndex: 100,
              }}
              onClick={() => setRatingTarget(null)}
              role="dialog"
              aria-modal="true"
              aria-label={`Avaliar ${ratingTarget.title}`}
            >
              <div
                className="card"
                style={{
                  width: '100%',
                  maxWidth: '460px',
                  padding: '22px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '16px',
                }}
                onClick={(e) => e.stopPropagation()}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <div>
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600 }}>
                      Avaliar {ratingTarget.kind}
                    </div>
                    <h3 style={{ fontSize: '18px', marginTop: '2px' }}>{ratingTarget.title}</h3>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setRatingTarget(null)}
                    aria-label="Fechar avaliação"
                  >
                    <X size={14} />
                  </button>
                </div>

                {/* Nota grande em destaque */}
                <div style={{ textAlign: 'center' }}>
                  <div className="stat-value" style={{ fontSize: '34px', margin: 0 }}>
                    {(hoverRating ?? draftRating) > 0
                      ? `${formatScore(hoverRating ?? draftRating)} / 10`
                      : 'Sem nota'}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                    Toque na metade esquerda da estrela para <strong>,5</strong> ou na direita para
                    inteira
                  </div>
                </div>

                {/* 10 Estrelas interativas (meia em meia) */}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'center',
                    flexWrap: 'wrap',
                    gap: '4px',
                  }}
                  onMouseLeave={() => setHoverRating(null)}
                >
                  {Array.from({ length: 10 }, (_, idx) => {
                    const starIndex = idx + 1;
                    const activeValue = hoverRating ?? draftRating;
                    const isFull = activeValue >= starIndex;
                    const isHalf = !isFull && activeValue >= starIndex - 0.5;
                    const gradId = `half-star-grad-${starIndex}`;

                    return (
                      <div
                        key={starIndex}
                        style={{
                          position: 'relative',
                          width: '34px',
                          height: '34px',
                          flexShrink: 0,
                        }}
                      >
                        <svg
                          viewBox="0 0 24 24"
                          width="34"
                          height="34"
                          style={{ display: 'block', pointerEvents: 'none' }}
                        >
                          {isHalf && (
                            <defs>
                              <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
                                <stop offset="50%" stopColor="var(--warning)" />
                                <stop offset="50%" stopColor="transparent" />
                              </linearGradient>
                            </defs>
                          )}
                          <polygon
                            points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"
                            fill={
                              isFull
                                ? 'var(--warning)'
                                : isHalf
                                ? `url(#${gradId})`
                                : 'transparent'
                            }
                            stroke={isFull || isHalf ? 'var(--warning)' : 'var(--text-secondary)'}
                            strokeWidth="1.8"
                            strokeLinejoin="round"
                          />
                        </svg>

                        {/* Metade esquerda = starIndex - 0.5 */}
                        <button
                          type="button"
                          aria-label={`Nota ${formatScore(starIndex - 0.5)}`}
                          onMouseEnter={() => setHoverRating(starIndex - 0.5)}
                          onClick={() => setDraftRating(starIndex - 0.5)}
                          style={{
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            width: '50%',
                            height: '100%',
                            background: 'transparent',
                            border: 'none',
                            cursor: 'pointer',
                            padding: 0,
                          }}
                        />

                        {/* Metade direita = starIndex */}
                        <button
                          type="button"
                          aria-label={`Nota ${starIndex}`}
                          onMouseEnter={() => setHoverRating(starIndex)}
                          onClick={() => setDraftRating(starIndex)}
                          style={{
                            position: 'absolute',
                            top: 0,
                            right: 0,
                            width: '50%',
                            height: '100%',
                            background: 'transparent',
                            border: 'none',
                            cursor: 'pointer',
                            padding: 0,
                          }}
                        />
                      </div>
                    );
                  })}
                </div>

                {/* Ajuste fino -0,5 / +0,5 (ótimo no celular) */}
                <div style={{ display: 'flex', justifyContent: 'center', gap: '10px' }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setDraftRating((v) => Math.max(0.5, Number((v - 0.5).toFixed(1))))}
                    disabled={draftRating <= 0.5}
                  >
                    <Minus size={13} /> 0,5
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setDraftRating((v) => Math.min(10, Number((v + 0.5).toFixed(1))))}
                    disabled={draftRating >= 10}
                  >
                    <Plus size={13} /> 0,5
                  </button>
                </div>

                <div style={{ display: 'flex', gap: '8px', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                  {ratingTarget.rating !== undefined ? (
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => {
                        onUpdateMedia(ratingTarget.id, { rating: undefined });
                        setRatingTarget(null);
                      }}
                    >
                      Remover nota
                    </button>
                  ) : (
                    <span />
                  )}
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setRatingTarget(null)}
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => {
                        onUpdateMedia(ratingTarget.id, {
                          rating: draftRating > 0 ? draftRating : undefined,
                        });
                        setRatingTarget(null);
                      }}
                    >
                      Salvar Nota
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
