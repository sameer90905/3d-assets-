import React, { useEffect, useState } from 'react';
import { Bot, X, Send, CheckCircle2, Wrench } from 'lucide-react';

interface ChatMsg {
  id: string;
  role: 'user' | 'assistant' | 'tool';
  text: string;
}

export function AssistantPanel({
  open,
  acpConnected,
  acpReason,
  onClose,
}: {
  open: boolean;
  acpConnected: boolean;
  acpReason: string;
  onClose: () => void;
}) {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [models, setModels] = useState<Array<{ modelId: string; name: string }>>([]);
  const [selectedModel, setSelectedModel] = useState('');
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [permReq, setPermReq] = useState<{ id: number; title: string } | null>(null);

  useEffect(() => {
    if (!open || !acpConnected || sessionId) return;
    fetch('/api/acp/session', { method: 'POST' })
      .then((r) => r.json())
      .then((d) => {
        if (d.sessionId) {
          setSessionId(d.sessionId);
          setModels(d.models?.availableModels || []);
          setSelectedModel(d.models?.currentModelId || '');
        }
      })
      .catch(() => {});
  }, [open, acpConnected, sessionId]);

  if (!open) return null;

  async function sendPrompt() {
    if (!sessionId || !input.trim() || streaming) return;
    const promptText = input.trim();
    setInput('');
    const userMsg: ChatMsg = { id: `u-${Date.now()}`, role: 'user', text: promptText };
    const botId = `a-${Date.now()}`;
    setMessages((prev) => [...prev, userMsg, { id: botId, role: 'assistant', text: '' }]);
    setStreaming(true);

    try {
      const res = await fetch('/api/acp/prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, text: promptText }),
      });
      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let buf = '';
      while (reader) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split('\n\n');
        buf = lines.pop() || '';
        for (const chunk of lines) {
          if (!chunk.startsWith('data: ')) continue;
          const ev = JSON.parse(chunk.slice(6));
          if (ev.type === 'update') {
            const u = ev.params?.update;
            if (u?.sessionUpdate === 'agent_message_chunk' && u.content?.text) {
              setMessages((prev) =>
                prev.map((m) => (m.id === botId ? { ...m, text: m.text + u.content.text } : m))
              );
            } else if (u?.sessionUpdate === 'tool_call') {
              setMessages((prev) => [
                ...prev,
                { id: `t-${Date.now()}`, role: 'tool', text: `Tool: ${u.title || u.toolCallId}` },
              ]);
            }
          } else if (ev.type === 'permission_request') {
            setPermReq({ id: ev.id, title: ev.params?.toolCall?.title || 'Tool Permission' });
          }
        }
      }
    } finally {
      setStreaming(false);
    }
  }

  async function answerPerm(allow: boolean) {
    if (!sessionId || !permReq) return;
    await fetch('/api/acp/permission', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, permId: permReq.id, allow }),
    });
    setPermReq(null);
  }

  return (
    <aside className="flex w-80 shrink-0 flex-col border-l border-zinc-800 bg-[#14161a] text-xs">
      <div className="flex items-center justify-between border-b border-zinc-800 px-3 py-2 font-semibold text-zinc-200">
        <div className="flex items-center gap-1.5">
          <Bot className="h-4 w-4 text-blue-400" />
          <span>Antigravity Assistant</span>
        </div>
        <button onClick={onClose} className="text-zinc-400 hover:text-white">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="border-b border-zinc-800 px-3 py-1.5 text-[11px]">
        <div className={`flex items-center gap-1.5 ${acpConnected ? 'text-emerald-400' : 'text-amber-400'}`}>
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>{acpConnected ? `ACP Connected (${sessionId ? 'Session Active' : 'Initializing...'})` : acpReason}</span>
        </div>
        {models.length > 0 && (
          <select
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            className="mt-1.5 w-full rounded border border-zinc-700 bg-[#0f1115] px-2 py-0.5 text-[11px] text-zinc-300"
          >
            {models.map((m) => (
              <option key={m.modelId} value={m.modelId}>
                {m.name}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`rounded p-2 text-[11px] whitespace-pre-wrap ${
              m.role === 'user'
                ? 'bg-blue-600/20 text-blue-100'
                : m.role === 'tool'
                ? 'flex items-center gap-1 bg-zinc-800/80 font-mono text-zinc-400'
                : 'bg-[#101216] text-zinc-200'
            }`}
          >
            {m.role === 'tool' && <Wrench className="h-3 w-3 shrink-0" />}
            {m.text || (streaming && m.role === 'assistant' ? 'Thinking...' : '')}
          </div>
        ))}
        {permReq && (
          <div className="rounded border border-amber-700 bg-amber-950/40 p-2 text-[11px]">
            <div className="font-medium text-amber-200">Permission: {permReq.title}</div>
            <div className="mt-1.5 flex gap-1.5">
              <button onClick={() => answerPerm(true)} className="rounded bg-emerald-700 px-2 py-0.5 text-white">Allow</button>
              <button onClick={() => answerPerm(false)} className="rounded bg-red-800 px-2 py-0.5 text-white">Deny</button>
            </div>
          </div>
        )}
      </div>

      <div className="flex gap-1.5 border-t border-zinc-800 p-2">
        <input
          disabled={!sessionId || streaming}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && sendPrompt()}
          placeholder={sessionId ? 'Ask Antigravity...' : 'Connecting ACP...'}
          className="flex-1 rounded border border-zinc-700 bg-[#0f1115] px-2.5 py-1.5 text-xs text-zinc-200 disabled:opacity-50"
        />
        <button
          disabled={!sessionId || streaming || !input.trim()}
          onClick={sendPrompt}
          className="rounded bg-blue-600 px-2.5 text-white hover:bg-blue-500 disabled:opacity-40"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </div>
    </aside>
  );
}
