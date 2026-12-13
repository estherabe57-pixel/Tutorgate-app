import { useEffect, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowLeft, MessageCircle, Send } from 'lucide-react';

export default function Messages() {
  const { user } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    (async () => {
      const page = await base44.entities.Conversation.filter({ participants: user.id }, { sort: '-last_message_at', limit: 50 });
      const items = page.items || [];
      setConversations(items);
      const fromUrl = new URLSearchParams(window.location.search).get('c');
      setActiveId(fromUrl && items.some((c) => c.id === fromUrl) ? fromUrl : items[0]?.id || null);
      setLoading(false);
    })();
  }, [user.id]);

  const active = conversations.find((c) => c.id === activeId) || null;

  useEffect(() => {
    if (!activeId) return;
    let mounted = true;
    (async () => {
      const page = await base44.entities.Message.filter({ conversation_id: activeId }, { sort: 'created_date', limit: 200 });
      if (mounted) setMessages(page.items || []);
    })();
    const unsubscribe = base44.entities.Message.subscribe((event) => {
      if (event.data?.conversation_id === activeId && event.type === 'create') {
        setMessages((prev) => (prev.some((m) => m.id === event.data.id) ? prev : [...prev, event.data]));
      }
    });
    return () => { mounted = false; unsubscribe?.(); };
  }, [activeId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages]);

  const send = async (e) => {
    e.preventDefault();
    if (!draft.trim() || !active) return;
    setSending(true);
    const body = draft.trim();
    setDraft('');
    const record = await base44.entities.Message.create({
      conversation_id: active.id,
      sender_id: user.id,
      sender_name: user.full_name || user.email,
      body,
      participants: active.participants || [],
    });
    setMessages((prev) => (prev.some((m) => m.id === record.id) ? prev : [...prev, record]));
    await base44.entities.Conversation.update(active.id, { last_message: body, last_message_at: new Date().toISOString() });
    setConversations((prev) => prev.map((c) => (c.id === active.id ? { ...c, last_message: body, last_message_at: new Date().toISOString() } : c)));
    setSending(false);
  };

  if (loading) {
    return <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6"><Skeleton className="h-[60vh] rounded-3xl" /></div>;
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="font-heading font-semibold text-page-title">Messages</h1>
      <p className="mt-2 text-sm text-muted-foreground">Private conversations between families and tutors.</p>

      {conversations.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-dashed border-border bg-card/60 p-10 text-center">
          <MessageCircle className="mx-auto h-8 w-8 text-primary" />
          <h2 className="mt-3 font-heading font-semibold text-section-title">No conversations yet</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">Open a tutor profile and send a first message to start one.</p>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 overflow-hidden rounded-3xl border border-border/70 bg-card lg:grid-cols-[320px_1fr]">
          <aside className={`${active ? 'hidden lg:block' : 'block'} border-border/70 lg:border-r`}>
            <div className="max-h-[65vh] overflow-y-auto">
              {conversations.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setActiveId(c.id)}
                  className={`w-full border-b border-border/60 p-4 text-left transition-colors hover:bg-secondary/60 ${c.id === activeId ? 'bg-secondary/70' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold">{c.tutor_public_id} · {c.subject}</p>
                  </div>
                  <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">{c.last_message || 'New conversation'}</p>
                </button>
              ))}
            </div>
          </aside>

          {active && (
            <section className="flex min-h-[65vh] flex-col">
              <div className="flex items-center gap-2 border-b border-border/70 p-4">
                <Button variant="ghost" size="icon" className="rounded-full lg:hidden" onClick={() => setActiveId(null)}>
                  <ArrowLeft className="h-4 w-4" />
                </Button>
                <div>
                  <p className="font-heading text-base font-semibold">{active.tutor_name || active.tutor_public_id}</p>
                  <p className="text-xs text-muted-foreground">{active.subject} · {active.tutor_public_id}</p>
                </div>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto p-4" style={{ maxHeight: '48vh' }}>
                {messages.map((m) => {
                  const mine = m.sender_id === user.id;
                  return (
                    <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${mine ? 'bg-primary text-primary-foreground' : 'bg-secondary'}`}>
                        {!mine && <p className="mb-1 text-[11px] font-semibold opacity-70">{m.sender_name}</p>}
                        <p className="whitespace-pre-line">{m.body}</p>
                      </div>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>

              <form onSubmit={send} className="flex items-center gap-2 border-t border-border/70 p-3">
                <Input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Write a message" className="h-11 rounded-full" />
                <Button type="submit" size="icon" className="h-11 w-11 rounded-full" disabled={sending || !draft.trim()}>
                  <Send className="h-4 w-4" />
                </Button>
              </form>
            </section>
          )}
        </div>
      )}
    </div>
  );
}