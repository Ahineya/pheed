import { useEffect, useMemo, useState } from 'react';

const PAGE_SIZE = 40;

export function App() {
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [nextOffset, setNextOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);

  useEffect(() => {
    loadPage(0, { replace: true }).finally(() => setLoading(false));
  }, []);

  const status = useMemo(() => {
    if (loading) return 'Loading feed';
    if (!cards.length) return 'No active cards';
    return 'Personal reading feed';
  }, [cards.length, loading]);

  async function loadPage(offset, { replace = false } = {}) {
    setError('');
    try {
      const body = await requestJson(`/api/cards?limit=${PAGE_SIZE}&offset=${offset}`);
      const incoming = body.cards || [];
      setCards((current) => {
        if (replace) return incoming;
        const existingIds = new Set(current.map((card) => card.id));
        return [...current, ...incoming.filter((card) => !existingIds.has(card.id))];
      });
      setNextOffset(offset + incoming.length);
      setHasMore(incoming.length === PAGE_SIZE);
    } catch (err) {
      setError(err.message);
    }
  }

  async function loadMore() {
    setLoadingMore(true);
    await loadPage(nextOffset);
    setLoadingMore(false);
  }

  function removeCard(id) {
    setCards((current) => current.filter((card) => card.id !== id));
    setNextOffset((current) => Math.max(0, current - 1));
  }

  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100">
      <header className="sticky top-0 z-10 border-b border-neutral-800/80 bg-neutral-950/90 backdrop-blur">
        <div className="mx-auto max-w-3xl px-4 py-3">
          <h1 className="text-xl font-semibold tracking-normal">Pheed</h1>
          <p className="text-sm text-neutral-500" aria-live="polite">{status}</p>
        </div>
      </header>

      <section className="mx-auto max-w-3xl px-4 py-5">
        {error && (
          <div role="alert" className="mb-3 border border-red-950 bg-red-950/20 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        {!loading && cards.length === 0 && !error && (
          <div className="border border-neutral-800 bg-neutral-900/40 p-5 text-sm text-neutral-400">
            No active cards. Ask your Pheed agent for a fresh batch, then refresh.
          </div>
        )}

        <div className="space-y-3">
          {cards.map((card) => (
            <FeedCard key={card.id} card={card} onDismiss={removeCard} />
          ))}
        </div>

        {hasMore && (
          <div className="flex justify-center py-5">
            <button type="button" onClick={loadMore} disabled={loadingMore} className="btn subtle">
              {loadingMore ? 'Loading...' : 'Load more'}
            </button>
          </div>
        )}
      </section>
    </main>
  );
}

function FeedCard({ card, onDismiss }) {
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [removing, setRemoving] = useState(false);

  function openCard() {
    window.open(card.url, '_blank', 'noopener,noreferrer');
  }

  function removeSmoothly() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onDismiss(card.id);
      return;
    }
    setRemoving(true);
    window.setTimeout(() => onDismiss(card.id), 190);
  }

  async function submitFeedback({ dismiss = false } = {}) {
    if (!feedback.trim()) return;
    setBusy(true);
    setError('');
    try {
      await requestJson(`/api/cards/${card.id}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: feedback, dismiss })
      });
      if (dismiss) {
        removeSmoothly();
      } else {
        setFeedback('');
        setSaved(true);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function dismissOnly() {
    setBusy(true);
    setError('');
    try {
      await requestJson(`/api/cards/${card.id}/dismiss`, { method: 'POST' });
      removeSmoothly();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className={`feed-card group border border-neutral-800 bg-neutral-925 px-4 py-4 hover:border-neutral-700 ${removing ? 'removing' : ''}`}>
      <button type="button" onClick={openCard} className="block w-full text-left" aria-label={`Open article: ${card.title}`}>
        <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-500">
          {card.source && <span>{card.source}</span>}
          {card.published_at && <span>{formatDate(card.published_at)}</span>}
          {card.story_key && <span className="text-neutral-600">{card.story_key}</span>}
        </div>
        <h2 className="font-serif text-2xl leading-tight text-neutral-50">{card.title}</h2>
        <p className="mt-3 text-[15px] leading-6 text-neutral-300">{card.description}</p>
      </button>

      <details className="feedback-panel mt-3">
        <summary className="feedback-toggle">feedback</summary>
        <div className="mt-3 border-t border-neutral-800 pt-3">
          <label className="sr-only" htmlFor={`feedback-${card.id}`}>Feedback for {card.title}</label>
          <textarea
            id={`feedback-${card.id}`}
            value={feedback}
            onChange={(event) => {
              setFeedback(event.target.value);
              setSaved(false);
              setError('');
            }}
            placeholder="What worked, what did not, and why?"
            className="min-h-20 w-full resize-y border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm leading-5 text-neutral-100 outline-none transition placeholder:text-neutral-600 focus:border-neutral-600"
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            {(error || saved) && (
              <span className={`text-xs ${error ? 'text-red-400' : 'text-neutral-500'}`} role={error ? 'alert' : 'status'}>
                {error || 'Feedback stored verbatim'}
              </span>
            )}
            <div className="ml-auto flex flex-wrap justify-end gap-2">
              <button type="button" onClick={() => submitFeedback()} disabled={busy || !feedback.trim()} className="btn">
                Save feedback
              </button>
              <button type="button" onClick={() => submitFeedback({ dismiss: true })} disabled={busy || !feedback.trim()} className="btn">
                Save + dismiss
              </button>
              <button type="button" onClick={dismissOnly} disabled={busy} className="btn subtle">
                Dismiss
              </button>
            </div>
          </div>
        </div>
      </details>
    </article>
  );
}

async function requestJson(url, options) {
  const response = await fetch(url, options);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.error || `Request failed (${response.status})`);
  }
  return body;
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}
