import React, { useEffect, useState } from 'react';
import { Check, Copy, Plug, X } from 'lucide-react';

interface McpModalProps {
  open: boolean;
  onClose: () => void;
}

interface McpToolInfo {
  name: string;
  description: string;
}

export const McpModal: React.FC<McpModalProps> = ({ open, onClose }) => {
  const [tab, setTab] = useState<'claude' | 'gemini' | 'tools'>('claude');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [tools, setTools] = useState<McpToolInfo[]>([]);
  const [authRequired, setAuthRequired] = useState(false);
  const [geminiSdkSnippet, setGeminiSdkSnippet] = useState(
    '// Loading external agent connection snippet from /api/mcp...'
  );

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
  const mcpUrl = `${origin}/api/mcp`;
  const sseUrl = `${origin}/api/mcp/sse`;

  useEffect(() => {
    if (!open) return;
    let active = true;
    fetch('/api/mcp')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (Array.isArray(data.tools)) setTools(data.tools);
        if (typeof data.authRequired === 'boolean') {
          setAuthRequired(data.authRequired);
        }
        if (typeof data.geminiSdkSnippet === 'string') {
          setGeminiSdkSnippet(data.geminiSdkSnippet);
        }
      })
      .catch(() => {
        // ignore discovery error if offline
      });
    return () => {
      active = false;
    };
  }, [open]);

  if (!open) return null;

  const copyText = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1800);
  };

  const claudeCodeCmd = `claude mcp add --transport http pinball-foundry ${mcpUrl}`;
  const claudeDesktopJson = JSON.stringify(
    {
      mcpServers: {
        'pinball-foundry': {
          type: 'http',
          url: mcpUrl,
          ...(authRequired
            ? { headers: { Authorization: 'Bearer YOUR_MCP_API_KEY' } }
            : {}),
        },
      },
    },
    null,
    2
  );

  const geminiCliJson = JSON.stringify(
    {
      mcpServers: {
        pinballFoundry: {
          httpUrl: mcpUrl,
          ...(authRequired
            ? { headers: { Authorization: 'Bearer YOUR_MCP_API_KEY' } }
            : {}),
        },
      },
    },
    null,
    2
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88dvh] flex flex-col rounded-xl bg-[#10151F] border border-slate-700/80 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Plug className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-base font-semibold text-slate-100 truncate">
                MCP Agent Endpoint
              </h2>
              <p className="text-xs text-slate-400 truncate">
                Streamable HTTP &amp; SSE endpoint compatible with Gemini and Claude agents
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close MCP endpoint dialog"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Endpoint URLs */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#0B0E14] border border-slate-800">
              <div className="min-w-0">
                <span className="block text-[10px] font-medium text-slate-400">
                  Streamable HTTP Endpoint (Recommended)
                </span>
                <code className="block font-mono text-xs text-amber-300 truncate mt-0.5">
                  {mcpUrl}
                </code>
              </div>
              <button
                type="button"
                onClick={() => copyText('url', mcpUrl)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 shrink-0 cursor-pointer"
              >
                {copiedId === 'url' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedId === 'url' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-[#0B0E14] border border-slate-800/80">
              <div className="min-w-0">
                <span className="block text-[10px] text-slate-400">
                  Legacy SSE Transport URL
                </span>
                <code className="block font-mono text-[11px] text-sky-300 truncate">
                  {sseUrl}
                </code>
              </div>
              <button
                type="button"
                onClick={() => copyText('sse', sseUrl)}
                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-300 shrink-0 cursor-pointer"
              >
                {copiedId === 'sse' ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          {/* Tabs */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#0B0E14] border border-slate-800">
            {(
              [
                ['claude', 'Claude Agents'],
                ['gemini', 'Gemini Agents'],
                ['tools', `Editor Tools (${tools.length || 24})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`py-1.5 px-2 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  tab === id
                    ? 'bg-slate-800 text-amber-400'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === 'claude' && (
            <div className="space-y-3">
              <SnippetBlock
                title="Claude Code CLI"
                code={claudeCodeCmd}
                copied={copiedId === 'claude-cli'}
                onCopy={() => copyText('claude-cli', claudeCodeCmd)}
              />
              <SnippetBlock
                title="Claude Desktop / MCP JSON Config"
                code={claudeDesktopJson}
                copied={copiedId === 'claude-json'}
                onCopy={() => copyText('claude-json', claudeDesktopJson)}
              />
            </div>
          )}

          {tab === 'gemini' && (
            <div className="space-y-3">
              <SnippetBlock
                title="Gemini CLI (.gemini/settings.json)"
                code={geminiCliJson}
                copied={copiedId === 'gemini-cli'}
                onCopy={() => copyText('gemini-cli', geminiCliJson)}
              />
              <SnippetBlock
                title="Gemini SDK Client (MCP)"
                code={geminiSdkSnippet}
                copied={copiedId === 'gemini-sdk'}
                onCopy={() => copyText('gemini-sdk', geminiSdkSnippet)}
              />
            </div>
          )}

          {tab === 'tools' && (
            <div className="space-y-1.5">
              {tools.map((tool) => (
                <div
                  key={tool.name}
                  className="p-2.5 rounded-lg bg-[#151B27] border border-slate-800"
                >
                  <code className="font-mono text-xs font-semibold text-amber-300">
                    {tool.name}
                  </code>
                  <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                    {tool.description}
                  </p>
                </div>
              ))}
            </div>
          )}

          <p className="text-[11px] text-slate-400">
            Changes made by connected Gemini or Claude agents appear live in the workbench canvas. Optional bearer auth can be enabled via <code className="font-mono text-slate-300">MCP_API_KEY</code>.
          </p>
        </div>
      </div>
    </div>
  );
};

interface SnippetBlockProps {
  title: string;
  code: string;
  copied: boolean;
  onCopy: () => void;
}

const SnippetBlock: React.FC<SnippetBlockProps> = ({
  title,
  code,
  copied,
  onCopy,
}) => (
  <div className="rounded-lg bg-[#0B0E14] border border-slate-800 overflow-hidden">
    <div className="px-3 py-2 border-b border-slate-800/80 flex items-center justify-between gap-2">
      <span className="text-[11px] font-medium text-slate-300">{title}</span>
      <button
        type="button"
        onClick={onCopy}
        className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-amber-300 cursor-pointer"
      >
        {copied ? (
          <Check className="w-3 h-3 text-emerald-400" />
        ) : (
          <Copy className="w-3 h-3" />
        )}
        <span>{copied ? 'Copied' : 'Copy'}</span>
      </button>
    </div>
    <pre className="p-3 text-[11px] font-mono text-slate-200 overflow-x-auto leading-relaxed">
      {code}
    </pre>
  </div>
);
