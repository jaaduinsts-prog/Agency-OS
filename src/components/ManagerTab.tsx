import { memo, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Loader2,
  Mic,
  MicOff,
  Send,
  Trash2,
} from 'lucide-react';
import type {
  ChatMessage,
  PendingConfirmation,
  SitePreviewRef,
} from '../../shared/types';
import { ConfirmationCard } from './ConfirmationCard';
import { MarkdownText } from './MarkdownText';

interface ManagerTabProps {
  messages: ChatMessage[];
  isThinking: boolean;
  isConnected: boolean;
  onSendMessage: (text: string) => void;
  onConfirmAction: (confirmation: PendingConfirmation) => void;
  onCancelAction: (confirmationId: string) => void;
  onOpenPreview: (ref: SitePreviewRef) => void;
  onClearChat: () => void;
  onGoToSettings: () => void;
}

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

const STARTER_PROMPTS = [
  'How many repositories do we have?',
  'List all my client websites and status',
  'Build a gym website for Iron House in Bhopal',
  'How can we improve our client websites?',
];

const MessageBubble = memo(function MessageBubble({
  msg,
  onConfirmAction,
  onCancelAction,
  onOpenPreview,
}: {
  msg: ChatMessage;
  onConfirmAction: (confirmation: PendingConfirmation) => void;
  onCancelAction: (confirmationId: string) => void;
  onOpenPreview: (ref: SitePreviewRef) => void;
}) {
  return (
    <div
      className={`flex flex-col cv-message ${
        msg.role === 'user' ? 'items-end' : 'items-start'
      }`}
    >
      {msg.role === 'user' ? (
        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-[#EAB308] px-4 py-3 text-sm font-medium text-[#0B0D12] sm:max-w-[70%]">
          {msg.text}
        </div>
      ) : (
        <div
          className={`w-full max-w-[96%] rounded-2xl rounded-bl-md border px-4 py-3.5 sm:max-w-[85%] ${
            msg.isError
              ? 'border-red-500/30 bg-red-500/[0.08]'
              : 'border-white/[0.07] bg-[#151922]'
          }`}
        >
          {msg.toolActivities && msg.toolActivities.length > 0 && (
            <div className="mb-3 space-y-1.5 border-b border-white/[0.06] pb-2.5">
              {msg.toolActivities.map((act, idx) => (
                <div
                  key={`${act.name}-${idx}`}
                  className="flex items-start gap-2 text-xs text-slate-400"
                >
                  {act.ok ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#EAB308]" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
                  )}
                  <span className="min-w-0">
                    <span className="font-medium text-slate-200">{act.label}</span>
                    {act.summary && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span className="break-words">{act.summary}</span>
                      </>
                    )}
                  </span>
                </div>
              ))}
            </div>
          )}

          <MarkdownText text={msg.text} />

          {msg.previewRef && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0B0D12] px-3.5 py-3">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white">
                  {msg.previewRef.repoName}
                </p>
                <p className="truncate font-mono text-[11px] text-slate-400">
                  {msg.previewRef.liveUrl}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenPreview(msg.previewRef!)}
                className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg bg-[#EAB308] px-3 text-xs font-semibold text-[#0B0D12] active:scale-[0.97] hover:bg-[#FACC15]"
              >
                <Eye className="h-3.5 w-3.5" />
                Preview Site
              </button>
            </div>
          )}

          {msg.confirmation && (
            <ConfirmationCard
              confirmation={msg.confirmation}
              onConfirm={onConfirmAction}
              onCancel={onCancelAction}
            />
          )}
        </div>
      )}
      <span className="mt-1 px-1 text-[11px] text-slate-500">{msg.timestamp}</span>
    </div>
  );
});

const ChatComposer = memo(function ChatComposer({
  isThinking,
  onSendMessage,
}: {
  isThinking: boolean;
  onSendMessage: (text: string) => void;
}) {
  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  const toggleVoice = () => {
    setVoiceError(null);
    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore
      }
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceError('Voice input is not supported in this browser. Try Chrome or Safari.');
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onresult = (event) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        setInput(transcript.trim());
      };

      recognition.onerror = (event) => {
        if (event.error !== 'aborted') {
          setVoiceError('Microphone access failed. Check browser permissions.');
        }
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      setVoiceError('Could not start voice recognition.');
      setIsListening(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isThinking) return;
    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore
      }
      setIsListening(false);
    }
    setInput('');
    onSendMessage(trimmed);
  };

  return (
    <div className="fixed bottom-[60px] left-0 right-0 z-30 border-t border-white/[0.06] bg-[#0B0D12] px-3 py-2.5 sm:px-5 gpu-chrome">
      <div className="mx-auto max-w-5xl">
        {voiceError && (
          <p className="mb-1.5 text-center text-xs text-red-300">{voiceError}</p>
        )}
        {isListening && (
          <p className="mb-1.5 text-center text-xs font-medium text-[#EAB308]">
            Listening... speak your command now
          </p>
        )}
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 rounded-2xl border border-white/12 bg-[#151922] p-1.5 focus-within:border-[#EAB308]/55"
        >
          <button
            type="button"
            onClick={toggleVoice}
            aria-label={isListening ? 'Stop voice input' : 'Start voice command'}
            className={`flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-xl transition-colors duration-100 active:scale-[0.95] ${
              isListening
                ? 'bg-red-500 text-white'
                : 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.12] hover:text-[#EAB308]'
            }`}
          >
            {isListening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask AgencyOS anything or give a command..."
            className="min-h-[44px] flex-1 bg-transparent px-1.5 text-sm text-white placeholder:text-slate-500 focus:outline-none"
          />

          <button
            type="submit"
            disabled={!input.trim() || isThinking}
            aria-label="Send message"
            className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-xl bg-[#EAB308] text-[#0B0D12] transition-colors duration-100 active:scale-[0.95] hover:bg-[#FACC15] disabled:bg-white/[0.06] disabled:text-slate-500"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
});

export function ManagerTab({
  messages,
  isThinking,
  isConnected,
  onSendMessage,
  onConfirmAction,
  onCancelAction,
  onOpenPreview,
  onClearChat,
  onGoToSettings,
}: ManagerTabProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const mountedRef = useRef(false);

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      bottomRef.current?.scrollIntoView({ behavior: 'auto' });
      return;
    }
    const raf = window.requestAnimationFrame(() => {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [messages.length, isThinking]);

  return (
    <div className="flex h-full min-h-[calc(100dvh-132px)] flex-col">
      {messages.length > 0 && (
        <div className="flex items-center justify-between pb-3">
          <p className="text-xs text-slate-400 tabular-nums">
            {messages.length} {messages.length === 1 ? 'message' : 'messages'}
          </p>
          <button
            type="button"
            onClick={onClearChat}
            className="flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-slate-200"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear chat
          </button>
        </div>
      )}

      {!isConnected && (
        <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-[#EAB308]/25 bg-[#151922] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-white">Connect GitHub to manage live sites</p>
            <p className="mt-0.5 text-xs text-slate-400">
              Add your GitHub Personal Access Token in Settings to deploy, edit, pause, and list repos.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToSettings}
            className="min-h-[44px] shrink-0 rounded-xl bg-[#EAB308] px-4 text-xs font-semibold text-[#0B0D12] transition-colors active:scale-[0.97] hover:bg-[#FACC15] whitespace-nowrap"
          >
            Open Settings
          </button>
        </div>
      )}

      <div className="flex-1 space-y-4 pb-28">
        {messages.length === 0 ? (
          <div className="flex flex-col justify-center py-6 sm:py-10">
            <div className="max-w-xl">
              <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl [text-wrap:balance]">
                What are we shipping today?
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                Speak or type commands to launch new client websites, push edits, pause overdue sites, connect domains, or inspect your GitHub portfolio.
              </p>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => onSendMessage(prompt)}
                  className="flex min-h-[52px] items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-[#151922] px-4 py-3 text-left text-sm text-slate-200 transition-colors active:scale-[0.98] hover:border-[#EAB308]/40 hover:bg-[#1B202C] hover:text-white"
                >
                  <span className="leading-snug">{prompt}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <MessageBubble
              key={msg.id}
              msg={msg}
              onConfirmAction={onConfirmAction}
              onCancelAction={onCancelAction}
              onOpenPreview={onOpenPreview}
            />
          ))
        )}

        {isThinking && (
          <div className="flex items-start animate-fade-in">
            <div className="flex items-center gap-2.5 rounded-2xl rounded-bl-md border border-white/[0.07] bg-[#151922] px-4 py-3 text-sm text-slate-300">
              <Loader2 className="h-4 w-4 animate-spin text-[#EAB308]" />
              Working on it...
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <ChatComposer isThinking={isThinking} onSendMessage={onSendMessage} />
    </div>
  );
}
