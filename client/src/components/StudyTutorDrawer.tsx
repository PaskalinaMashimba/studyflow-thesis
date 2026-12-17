import { MessageCircle, Send, Trash2, X } from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest } from '../api/client';
import { useLanguage } from '../context/LanguageContext';

interface TutorMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  citations: Array<{ materialTitle: string; authorName: string }>;
  createdAt: string;
}

interface StudyTutorDrawerProps {
  open: boolean;
  courseId: number;
  courseName: string;
  materialId?: number | null;
  initialPrompt?: string;
  onClose: () => void;
}

function renderFormattedText(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    return <span key={idx}>{part}</span>;
  });
}

export function StudyTutorDrawer({
  open,
  courseId,
  courseName,
  materialId = null,
  initialPrompt = '',
  onClose,
}: StudyTutorDrawerProps) {
  const { t } = useLanguage();
  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ messages: TutorMessage[] }>(`/courses/${courseId}/tutor`);
      setMessages(res.messages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load chat.');
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    if (open) {
      void loadHistory();
    }
  }, [open, loadHistory]);

  useEffect(() => {
    if (open && initialPrompt) {
      setInput(initialPrompt);
    }
  }, [open, initialPrompt]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setError('');
    setInput('');
    try {
      const res = await apiRequest<{
        userMessage: TutorMessage;
        assistantMessage: TutorMessage;
      }>(`/courses/${courseId}/tutor`, {
        method: 'POST',
        body: JSON.stringify({ message: trimmed, materialId }),
      });
      setMessages((prev) => [...prev, res.userMessage, res.assistantMessage]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send question.');
      setInput(trimmed);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleClear = async () => {
    try {
      await apiRequest(`/courses/${courseId}/tutor`, { method: 'DELETE' });
      setMessages([]);
    } catch {
      // Ignore
    }
  };

  if (!open) return null;

  const quickPrompts = [t('quickPrompt1'), t('quickPrompt2'), t('quickPrompt3')];

  return (
    <>
      <div className="tutor-backdrop" aria-hidden="true" onClick={onClose} />
      <aside className="tutor-drawer" aria-label={`${t('askAi')} — ${courseName}`}>
        <header className="tutor-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
            <MessageCircle size={19} color="var(--gray-dark)" aria-hidden="true" />
            <div>
              <strong style={{ display: 'block', fontSize: '1rem', lineHeight: 1.2 }}>{t('askAi')}</strong>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{courseName}</span>
            </div>
          </div>
          <div className="flex-wrap-gap">
            {messages.length > 0 && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                aria-label="Clear chat"
                onClick={handleClear}
              >
                <Trash2 size={15} aria-hidden="true" />
              </button>
            )}
            <button type="button" className="btn btn-ghost btn-sm" aria-label="Close Ask AI" onClick={onClose}>
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="tutor-messages">
          {loading ? (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem' }}>Loading chat…</p>
          ) : messages.length === 0 ? (
            <div style={{ padding: '0.75rem 0' }}>
              <p style={{ margin: '0 0 0.85rem', color: 'var(--text-muted)', fontSize: '0.94rem' }}>
                {t('askAiSubtitle')}
              </p>
              <div className="stack-sm">
                {quickPrompts.map((qp) => (
                  <button
                    key={qp}
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ justifyContent: 'flex-start', textAlign: 'start' }}
                    onClick={() => void sendMessage(qp)}
                  >
                    {qp}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div key={m.id} className={`tutor-bubble ${m.role === 'user' ? 'tutor-user' : 'tutor-ai'}`}>
                <div style={{ whiteSpace: 'pre-line' }}>{renderFormattedText(m.content)}</div>
                {m.role === 'assistant' && m.citations?.length > 0 && (
                  <div className="tutor-cite">
                    {t('sourceLabel')}: {m.citations.map((c) => `${c.materialTitle} (${c.authorName})`).join(' · ')}
                  </div>
                )}
              </div>
            ))
          )}
          {sending && (
            <div className="tutor-bubble tutor-ai" style={{ color: 'var(--text-muted)' }}>
              {t('thinking')}
            </div>
          )}
          {error && (
            <div className="alert alert-error" role="alert" style={{ marginBottom: 0 }}>
              {error}
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form className="tutor-form" onSubmit={handleSubmit}>
          <input
            type="text"
            aria-label="Ask a follow-up question"
            placeholder={t('askPlaceholder')}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing && !e.shiftKey) {
                e.preventDefault();
                void sendMessage(input);
              }
            }}
            disabled={sending}
          />
          <button
            type="submit"
            className="btn btn-accent"
            aria-label="Send question"
            disabled={sending || !input.trim()}
            style={{ minWidth: 48, padding: '0 0.85rem' }}
          >
            <Send size={17} aria-hidden="true" />
          </button>
        </form>
      </aside>
    </>
  );
}
