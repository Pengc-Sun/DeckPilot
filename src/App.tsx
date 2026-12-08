import { useCallback, useEffect, useMemo, useState } from 'react';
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
import { annaBackend, browserBackend, createProjectStore, type ProjectSummary } from './workspace/store';
import { Card } from './components/ui';

function Deck({ service, client, mode }: { service: PresentationService; client: AnnaClient | null; mode: ServiceMode }) {
  const store = useMemo(
    () => createProjectStore(client ? annaBackend(client) : browserBackend()),
    [client],
  );
  const { state, dispatch, submitCreate, confirmOutline, exportPptx, saveState } = useDeckPilot(service, client, store);
  const slide = selectedSlide(state);
  const clearError = () => dispatch({ type: 'clearError' });
  const [projects, setProjects] = useState<ProjectSummary[]>([]);

  const refreshProjects = useCallback(async () => {
    try {
      setProjects(await store.list());
    } catch {
      // A broken index must not block creating a new deck.
    }
  }, [store]);

  useEffect(() => {
    void refreshProjects();
  }, [refreshProjects, state.step, saveState]);

  const openProject = async (id: string) => {
    const record = await store.load(id);
    if (!record) {
      dispatch({ type: 'fail', message: '项目不存在或已损坏' });
      return;
    }
    dispatch({
      type: 'loadPresentation',
      presentation: record.presentation,
      projectId: record.id,
      speaker: record.speaker,
    });
  };

  const deleteProject = async (id: string) => {
    try {
      await store.remove(id);
      await refreshProjects();
    } catch {
      dispatch({ type: 'fail', message: '删除项目失败，请稍后重试' });
    }
  };

  const renameProject = async (id: string, title: string) => {
    try {
      await store.rename(id, title);
      await refreshProjects();
    } catch {
      dispatch({ type: 'fail', message: '重命名失败，请稍后重试' });
    }
  };

  const duplicateProject = async (id: string) => {
    try {
      await store.duplicate(id);
      await refreshProjects();
    } catch {
      dispatch({ type: 'fail', message: '复制项目失败，请稍后重试' });
    }
  };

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
          projects={projects}
          onOpenProject={openProject}
          onRenameProject={renameProject}
          onDuplicateProject={duplicateProject}
          onDeleteProject={deleteProject}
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
          service={service}
          presentation={state.presentation}
          selected={slide}
          busy={state.busy}
          error={state.error}
          exportResult={state.exportResult}
          saveState={saveState}
          lastEdit={state.lastEdit}
          lastTheme={state.lastTheme}
          speaker={state.speaker}
          onSpeaker={(next) => dispatch({ type: 'setSpeaker', speaker: next })}
          onSelect={(id) => dispatch({ type: 'selectSlide', id })}
          onUpdateSlide={(id, patch) => dispatch({ type: 'updateSlide', id, patch })}
          onTheme={(theme) => dispatch({ type: 'setTheme', theme })}
          onUndoTheme={() => dispatch({ type: 'undoTheme' })}
          onUndoEdit={() => dispatch({ type: 'undoSlideEdit' })}
          onAddSlide={(next, afterId) => dispatch({ type: 'addSlide', slide: next, afterId })}
          onRemoveSlide={(id) => dispatch({ type: 'removeSlide', id })}
          onMoveSlide={(id, direction) => dispatch({ type: 'moveSlide', id, direction })}
          onApplySlide={(applied) => dispatch({ type: 'applySlideEdit', slide: applied })}
          onApplyNotes={(notes) => dispatch({ type: 'applyNotes', notes })}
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
