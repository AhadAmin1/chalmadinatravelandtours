import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { OFFICE_INFO } from '../data/pilgrimageData';
import { validateChatMessage } from '../utils/pilgrimageLogic';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  isError?: boolean;
}

const QUICK_PROMPTS = [
  '15-Day Winter Rajab Umrah prices with food?',
  'Economy Budget vs Standard Walking package',
  'Direct flights from Karachi with seat selection',
  'How to track my PNR & Saudi eVisa online?',
];

const INITIAL_GREETING: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  text: 'Assalamu Alaikum! Welcome to Chal Madina Travel & Tours (GL-4678). Ask me about our 15-Day Winter / Rajab Umrah packages from PKR 255,000, custom package pricing, PIA/Saudia seats, or eVisa tracking.',
};

function renderFormattedText(text: string) {
  const normalized = text.replace(/^\s*\*\s+/gm, '• ');
  const parts = normalized.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

interface PilgrimageChatbotProps {
  catalogSummary?: string;
}

export function PilgrimageChatbot({ catalogSummary }: PilgrimageChatbotProps) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_GREETING]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading, open]);

  const sendMessage = async (rawText: string) => {
    if (loading) return;
    const check = validateChatMessage(rawText);
    if (!check.valid) {
      setValidationError(check.error || 'Please enter a valid message.');
      return;
    }
    setValidationError(null);

    const userMessage: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: check.trimmed,
    };

    const nextHistory = [...messages, userMessage];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const apiMessages = nextHistory
        .filter((m) => !m.isError)
        .map((m) => ({ role: m.role, text: m.text }));

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: apiMessages, catalogSummary }),
      });

      const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string };

      if (!res.ok || !data.reply) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            text:
              data.error ||
              `Unable to reach AI Concierge (HTTP ${res.status}). Please call or WhatsApp ${OFFICE_INFO.phoneDisplay}.`,
            isError: true,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: data.reply as string,
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: `Network error while reaching the AI Concierge. Call or WhatsApp ${OFFICE_INFO.phoneDisplay}.`,
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  return (
    <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-30 flex flex-col items-end gap-3">
      <AnimatePresence>
        {open && (
          <motion.section
            role="dialog"
            aria-label="Chal Madina AI Pilgrimage Concierge"
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="w-[calc(100vw-2rem)] sm:w-[380px] h-[500px] max-h-[74vh] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="bg-slate-900 text-white px-4 py-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center text-white shrink-0">
                  <span className="material-symbols-outlined text-[18px]">smart_toy</span>
                </div>
                <div>
                  <div className="text-sm font-bold leading-tight">AI Pilgrimage Concierge</div>
                  <div className="text-[11px] text-slate-300">Ayesha Manzil · GL-4678</div>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setMessages([INITIAL_GREETING]);
                    setValidationError(null);
                  }}
                  aria-label="Reset conversation"
                  className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">refresh</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close AI Concierge chat"
                  className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">close</span>
                </button>
              </div>
            </div>

            {/* Messages */}
            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto p-4 flex flex-col gap-3 bg-slate-50"
            >
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'bg-secondary text-white rounded-br-sm'
                        : msg.isError
                          ? 'bg-red-50 text-red-700 border border-red-200 rounded-bl-sm'
                          : 'bg-white text-slate-800 border border-slate-200 rounded-bl-sm'
                    }`}
                  >
                    {renderFormattedText(msg.text)}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex justify-start">
                  <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-sm px-4 py-2.5 text-xs text-slate-500 flex items-center gap-2">
                    <span className="material-symbols-outlined text-[16px] text-secondary animate-spin">
                      progress_activity
                    </span>
                    <span>Consulting live Chal Madina schedules...</span>
                  </div>
                </div>
              )}

              {messages.length <= 1 && !loading && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      className="text-left text-xs px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-secondary font-medium border border-slate-200 transition-colors cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Input */}
            <form
              onSubmit={handleSubmit}
              className="p-3 bg-white border-t border-slate-200 flex flex-col gap-1.5"
              noValidate
            >
              {validationError && (
                <span className="text-xs text-red-600 px-1">{validationError}</span>
              )}
              <div className="flex items-center gap-2">
                <label htmlFor="ai-chat-input" className="sr-only">
                  Ask Chal Madina AI Concierge
                </label>
                <input
                  id="ai-chat-input"
                  type="text"
                  value={input}
                  onChange={(e) => {
                    setInput(e.target.value);
                    if (validationError) setValidationError(null);
                  }}
                  placeholder="Ask about Winter Umrah, seats, or eVisa..."
                  disabled={loading}
                  className="flex-1 bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-secondary/35 focus:bg-white"
                />
                <button
                  type="submit"
                  disabled={loading}
                  aria-label="Send message"
                  className="w-10 h-10 rounded-xl bg-secondary hover:bg-on-secondary-fixed-variant disabled:opacity-50 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[19px]">send</span>
                </button>
              </div>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Floating Launcher */}
      <motion.button
        type="button"
        whileHover={prefersReduced ? undefined : { scale: 1.03 }}
        whileTap={prefersReduced ? undefined : { scale: 0.97 }}
        onClick={() => setOpen((prev) => !prev)}
        aria-label={open ? 'Minimize AI Concierge' : 'Open AI Pilgrimage Concierge'}
        aria-expanded={open}
        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-slate-900 hover:bg-secondary text-white shadow-lg border border-slate-700/60 transition-colors cursor-pointer"
      >
        <span className="material-symbols-outlined text-emerald-300 text-[19px]">
          {open ? 'keyboard_arrow_down' : 'support_agent'}
        </span>
        <span className="text-xs font-semibold whitespace-nowrap">
          {open ? 'Hide Concierge' : 'AI Concierge'}
        </span>
      </motion.button>
    </div>
  );
}
