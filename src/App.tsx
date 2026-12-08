import { useEffect, useMemo, useState } from 'react';
import { EXPORT_TOOL } from './config';
import { connectAnna, type AnnaClient } from './runtime/anna';
import { createAnnaService } from './services/annaService';
import { createMockService } from './services/mockService';
import type { PresentationService, ServiceMode } from './services/types';
import { useDeckPilot } from './state/useDeckPilot';
import { selectedSlide } from './state/deck';
import { CreatePage } from './pages/CreatePage';
import { OutlinePage } from './pages/OutlinePage';
import { EditorPage } from './pages/EditorPage';

function Deck({ service, client, mode }: { service: PresentationService; client: AnnaClient | null; mode: ServiceMode }) {
  const { state, dispatch, submitCreate, confirmOutline, regenerate, exportPptx } = useDeckPilot(service, client);
  const slide = selectedSlide(state);

  return (
    <div className="app">
      <div className={mode === 'mock' ? 'mode-badge mock' : 'mode-badge real'}>
        {mode === 'mock' ? 'Mock 模式（未调用 Anna AI 与平台工具）' : 'Real 模式（Anna 原生 AI）'}
      </div>

      {state.step === 'create' ? (
        <CreatePage busy={state.busy === 'outline'} error={state.error} onSubmit={submitCreate} />
      ) : null}

      {state.step === 'outline' ? (
        <OutlinePage
          outline={state.outline}
          busy={state.busy === 'slides'}
          error={state.error}
          onChange={(id, patch) => dispatch({ type: 'updateOutlineItem', id, patch })}
          onMove={(id, direction) => dispatch({ type: 'moveOutlineItem', id, direction })}
          onBack={() => dispatch({ type: 'backToCreate' })}
          onConfirm={confirmOutline}
        />
      ) : null}

      {state.step === 'editor' && state.presentation ? (
        <EditorPage
          presentation={state.presentation}
          selected={slide}
          busy={state.busy}
          error={state.error}
          exportResult={state.exportResult}
          onSelect={(id) => dispatch({ type: 'selectSlide', id })}
          onUpdateSlide={(id, patch) => dispatch({ type: 'updateSlide', id, patch })}
          onTheme={(theme) => dispatch({ type: 'setTheme', theme })}
          onRegenerate={regenerate}
          onExport={exportPptx}
          onBack={() => dispatch({ type: 'backToCreate' })}
        />
      ) : null}
    </div>
  );
}

export function App() {
  const [client, setClient] = useState<AnnaClient | null>(null);
  const [mode, setMode] = useState<ServiceMode | null>(null);

  useEffect(() => {
    void (async () => {
      const connected = await connectAnna();
      setClient(connected);
      const forced = new URLSearchParams(window.location.search).get('deckpilot');
      if (forced === 'mock') setMode('mock');
      else if (forced === 'real') setMode('real');
      else setMode(connected ? 'real' : 'mock');
    })();
  }, []);

  const service = useMemo<PresentationService | null>(() => {
    if (mode === 'mock') return createMockService(client);
    if (mode === 'real' && client)
      return createAnnaService(client, {
        exportTool: EXPORT_TOOL,
        onModelCall: (purpose, reply) => {
          console.info(
            '[deckpilot] llm',
            purpose,
            JSON.stringify({
              model: reply.model,
              quotaConsumed: reply.quotaConsumed,
              usage: reply.usage,
              stopReason: reply.stopReason,
            }),
          );
        },
      });
    return null;
  }, [mode, client]);

  if (mode === null) {
    return <div className="app loading">正在连接 Anna…</div>;
  }

  if (mode === 'real' && !client) {
    return (
      <div className="app loading">
        <p className="error">未连接到 Anna 宿主，无法使用真实 AI 与导出工具。</p>
        <p>请在 Anna 窗口中打开本应用，或在地址后加 <code>?deckpilot=mock</code> 使用 Mock 模式。</p>
      </div>
    );
  }

  if (!service) return <div className="app loading">正在初始化…</div>;

  return <Deck service={service} client={client} mode={mode} />;
}
