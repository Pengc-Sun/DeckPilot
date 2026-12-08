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
import { Logo } from './components/Logo';
import { Card } from './components/ui';

function Deck({ service, client, mode }: { service: PresentationService; client: AnnaClient | null; mode: ServiceMode }) {
  const { state, dispatch, submitCreate, confirmOutline, regenerate, exportPptx, saveState } = useDeckPilot(service, client);
  const slide = selectedSlide(state);
  const clearError = () => dispatch({ type: 'clearError' });

  return (
    <div className="app">
      {state.step === 'create' ? (
        <div className={mode === 'mock' ? 'mode-chip' : 'mode-chip real'} role="status">
          <span className="dot" aria-hidden />
          {mode === 'mock' ? 'Mock 预览（未调用 AI）' : 'Real 模式（Anna 原生 AI）'}
        </div>
      ) : null}

      {state.step === 'create' ? (
        <CreatePage
          busy={state.busy === 'outline'}
          error={state.error}
          onSubmit={submitCreate}
          onDismissError={clearError}
        />
      ) : null}

      {state.step === 'outline' ? (
        <OutlinePage
          mode={mode}
          request={state.request}
          outline={state.outline}
          busy={state.busy === 'slides'}
          error={state.error}
          onChange={(id, patch) => dispatch({ type: 'updateOutlineItem', id, patch })}
          onMove={(id, direction) => dispatch({ type: 'moveOutlineItem', id, direction })}
          onRemove={(id) => dispatch({ type: 'removeOutlineItem', id })}
          onBack={() => dispatch({ type: 'backToCreate' })}
          onConfirm={confirmOutline}
          onDismissError={clearError}
        />
      ) : null}

      {state.step === 'editor' && state.presentation ? (
        <EditorPage
          mode={mode}
          presentation={state.presentation}
          selected={slide}
          busy={state.busy}
          error={state.error}
          exportResult={state.exportResult}
          saveState={saveState}
          onSelect={(id) => dispatch({ type: 'selectSlide', id })}
          onUpdateSlide={(id, patch) => dispatch({ type: 'updateSlide', id, patch })}
          onTheme={(theme) => dispatch({ type: 'setTheme', theme })}
          onRegenerate={regenerate}
          onExport={exportPptx}
          onBack={() => dispatch({ type: 'backToCreate' })}
          onDismissError={clearError}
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
    return (
      <div className="boot">
        <Logo size={40} />
        <p style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <span className="spinner dark" aria-hidden /> 正在连接 Anna…
        </p>
      </div>
    );
  }

  if (mode === 'real' && !client) {
    return (
      <div className="boot">
        <Logo size={40} />
        <Card>
          <div style={{ display: 'grid', gap: 10, maxWidth: 460, textAlign: 'left' }}>
            <strong>未连接到 Anna 宿主</strong>
            <p style={{ color: 'var(--muted)', fontSize: 13 }}>
              真实 AI 与导出需要从 Anna 窗口打开本应用。也可以加上 <code>?deckpilot=mock</code> 使用 Mock 模式预览界面。
            </p>
          </div>
        </Card>
      </div>
    );
  }

  if (!service) {
    return (
      <div className="boot">
        <Logo size={40} />
        <p>正在初始化工作台…</p>
      </div>
    );
  }

  return <Deck service={service} client={client} mode={mode} />;
}
