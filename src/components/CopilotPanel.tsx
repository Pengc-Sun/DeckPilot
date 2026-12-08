import { useEffect, useRef, useState } from 'react';
import { Check, Send, Sparkles, X } from 'lucide-react';
import type { Presentation, Slide } from '../schemas/presentation';
import { COPILOT_ACTIONS, type CopilotAction, type CopilotProposal } from '../schemas/copilot';
import type { PresentationService } from '../services/types';
import { errorMessage } from '../services/errors';
import { Banner, Button } from './ui';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

const FIELD_LABEL: Record<CopilotProposal['changes'][number]['field'], string> = {
  title: '标题',
  subtitle: '副标题',
  bullets: '正文',
  notes: '备注',
};

export function CopilotPanel({
  service,
  presentation,
  slide,
  seed,
  onApply,
  disabled,
}: {
  service: PresentationService;
  presentation: Presentation;
  slide: Slide | null;
  seed: { text: string; key: number } | null;
  onApply: (slide: Slide) => void;
  disabled: boolean;
}) {
  const [action, setAction] = useState<CopilotAction>('regenerate');
  const [instruction, setInstruction] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pending, setPending] = useState<{ proposal: CopilotProposal; title: string; index: number } | null>(null);
  const logRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (seed) setInstruction(seed.text);
  }, [seed]);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [messages, pending]);

  const submit = async () => {
    if (!slide || loading || disabled) return;
    setLoading(true);
    setError(null);
    const label = COPILOT_ACTIONS.find((item) => item.id === action)?.label ?? '修改';
    setMessages((prev) => [...prev, { role: 'user', text: instruction.trim() || `请${label}这一页` }]);
    try {
      const proposal = await service.copilot(presentation, {
        slideId: slide.id,
        instruction,
        action,
      });
      const index = presentation.slides.findIndex((item) => item.id === slide.id);
      setPending({ proposal, title: slide.title, index: index + 1 });
      setMessages((prev) => [...prev, { role: 'assistant', text: proposal.summary }]);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const confirm = () => {
    if (!pending) return;
    const stillExists = presentation.slides.some((item) => item.id === pending.proposal.after.id);
    if (!stillExists) {
      setError('该页面已不存在，修改已取消');
      setPending(null);
      return;
    }
    onApply(pending.proposal.after);
    setMessages((prev) => [
      ...prev,
      { role: 'assistant', text: `已应用到第 ${pending.index} 页，可用底部「撤销」回退。` },
    ]);
    setPending(null);
  };

  const cancel = () => {
    setPending(null);
    setMessages((prev) => [...prev, { role: 'assistant', text: '已取消本次修改，页面未改变。' }]);
  };

  return (
    <div className="copilot">
      <div className="copilot-log" ref={logRef}>
        {messages.length === 0 ? (
          <div className="copilot-hint">
            <Sparkles size={16} aria-hidden />
            <p>选中一页后用自然语言描述修改，或直接使用下面的快捷动作。AI 只改当前页，确认后才会应用。</p>
          </div>
        ) : (
          messages.map((message, index) => (
            <div key={index} className={`copilot-msg ${message.role}`}>
              {message.text}
            </div>
          ))
        )}

        {pending ? (
          <div className="copilot-proposal">
            <div className="copilot-proposal-head">
              <strong>
                预览：第 {pending.index} 页 · {pending.title}
              </strong>
              <span className="badge">{pending.proposal.summary}</span>
            </div>
            {pending.proposal.changes.map((change) => (
              <div key={change.field} className="copilot-diff">
                <span className="copilot-diff-label">{FIELD_LABEL[change.field]}</span>
                <div className="copilot-diff-body">
                  <div className="diff-before">{change.before || '（空）'}</div>
                  <div className="diff-after">{change.after || '（空）'}</div>
                </div>
              </div>
            ))}
            <div className="copilot-proposal-actions">
              <Button variant="ghost" size="sm" icon={X} onClick={cancel}>
                取消
              </Button>
              <Button variant="primary" size="sm" icon={Check} onClick={confirm}>
                确认应用
              </Button>
            </div>
          </div>
        ) : null}
      </div>

      {error ? (
        <Banner tone="error" onDismiss={() => setError(null)}>
          {error}
        </Banner>
      ) : null}

      <div className="copilot-controls">
        <div className="copilot-actions">
          {COPILOT_ACTIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={action === item.id ? 'chip active' : 'chip'}
              onClick={() => setAction(item.id)}
              disabled={loading || disabled}
              title={item.hint}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="copilot-input">
          <textarea
            className="textarea"
            rows={2}
            value={instruction}
            disabled={loading || disabled}
            placeholder={slide ? `描述对第 ${presentation.slides.findIndex((s) => s.id === slide.id) + 1} 页的修改要求…` : '请先在左侧选择一页'}
            onChange={(e) => setInstruction(e.target.value)}
          />
          <Button
            variant="primary"
            icon={Send}
            loading={loading}
            disabled={!slide || disabled}
            onClick={submit}
          >
            {loading ? '生成中' : '生成修改'}
          </Button>
        </div>
        <p className="ai-panel-note">仅发送当前页与必要的文稿上下文；修改需确认后生效。</p>
      </div>
    </div>
  );
}
