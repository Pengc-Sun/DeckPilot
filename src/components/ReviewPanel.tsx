import { useMemo, useState } from 'react';
import { ArrowUpRight, Bot, MapPin, ShieldCheck } from 'lucide-react';
import type { Presentation } from '../schemas/presentation';
import { computeReviewScore, runLocalReview, type ReviewIssue, type ReviewSeverity } from '../schemas/review';
import { Badge, Banner, Button } from './ui';

const SEVERITY_LABEL: Record<ReviewSeverity, string> = { high: '高', medium: '中', low: '低' };
const SEVERITY_ORDER: Record<ReviewSeverity, number> = { high: 0, medium: 1, low: 2 };

export function ReviewPanel({
  presentation,
  aiIssues,
  aiLoading,
  aiError,
  onRunAi,
  onDismissAiError,
  onSelectSlide,
  onSendToCopilot,
}: {
  presentation: Presentation;
  aiIssues: ReviewIssue[];
  aiLoading: boolean;
  aiError: string | null;
  onRunAi: () => void;
  onDismissAiError: () => void;
  onSelectSlide: (id: string) => void;
  onSendToCopilot: (issue: ReviewIssue) => void;
}) {
  const [filter, setFilter] = useState<ReviewSeverity | 'all'>('all');
  const localIssues = useMemo(() => runLocalReview(presentation), [presentation]);
  const issues = useMemo(
    () => [...localIssues, ...aiIssues].sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]),
    [localIssues, aiIssues],
  );
  const score = useMemo(() => computeReviewScore(issues), [issues]);
  const visible = filter === 'all' ? issues : issues.filter((issue) => issue.severity === filter);
  const counts = {
    high: issues.filter((issue) => issue.severity === 'high').length,
    medium: issues.filter((issue) => issue.severity === 'medium').length,
    low: issues.filter((issue) => issue.severity === 'low').length,
  };

  return (
    <div className="review">
      <div className="review-score">
        <div className="score-ring" style={{ '--score': `${score.score * 3.6}deg` } as React.CSSProperties}>
          <span>{score.score}</span>
          <small>综合评分</small>
        </div>
        <div className="score-dims">
          {score.dimensions.map((dimension) => (
            <div key={dimension.id} className="score-dim">
              <span>
                {dimension.label}
                <b>{dimension.score}</b>
              </span>
              <div className="score-bar">
                <i style={{ width: `${dimension.score}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="review-summary">
        <Badge tone="brand">本地规则</Badge>
        <span>高 {counts.high}</span>
        <span>中 {counts.medium}</span>
        <span>低 {counts.low}</span>
        <Button
          variant="secondary"
          size="sm"
          icon={Bot}
          loading={aiLoading}
          onClick={onRunAi}
          style={{ marginLeft: 'auto' }}
        >
          {aiLoading ? '审查中' : aiIssues.length ? '重新 AI 审查' : 'AI 深度审查'}
        </Button>
      </div>

      {aiError ? (
        <Banner tone="error" onDismiss={onDismissAiError}>
          {aiError}
        </Banner>
      ) : null}

      <div className="theme-filter">
        {(['all', 'high', 'medium', 'low'] as const).map((value) => (
          <button
            key={value}
            type="button"
            className={value === filter ? 'chip active' : 'chip'}
            onClick={() => setFilter(value)}
          >
            {value === 'all' ? `全部 ${issues.length}` : `${SEVERITY_LABEL[value]} ${counts[value]}`}
          </button>
        ))}
      </div>

      <div className="review-list">
        {visible.length === 0 ? (
          <div className="empty-state">
            <ShieldCheck size={22} aria-hidden />
            <strong>{issues.length === 0 ? '本地检测未发现问题' : '该级别暂无问题'}</strong>
            <span>
              {issues.length === 0
                ? '可继续运行 AI 深度审查，检查逻辑与表达。'
                : '切换筛选查看其他级别的问题。'}
            </span>
          </div>
        ) : (
          visible.map((issue) => {
            const slideIndex = issue.slideId
              ? presentation.slides.findIndex((slide) => slide.id === issue.slideId)
              : -1;
            return (
              <div key={issue.id} className={`review-issue ${issue.severity}`}>
                <div className="review-issue-head">
                  <span className={`severity ${issue.severity}`}>{SEVERITY_LABEL[issue.severity]}</span>
                  <span className="review-loc">
                    {slideIndex >= 0 ? `第 ${slideIndex + 1} 页` : '整份文稿'} ·{' '}
                    {issue.source === 'ai' ? 'AI 审查' : '本地规则'}
                  </span>
                </div>
                <p>{issue.message}</p>
                {issue.suggestion ? <p className="review-suggestion">建议：{issue.suggestion}</p> : null}
                <div className="review-issue-actions">
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={MapPin}
                    disabled={!issue.slideId}
                    onClick={() => issue.slideId && onSelectSlide(issue.slideId)}
                  >
                    定位
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={ArrowUpRight}
                    disabled={!issue.slideId}
                    onClick={() => onSendToCopilot(issue)}
                  >
                    交给 Copilot
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <p className="ai-panel-note">
        评分由固定规则计算（高 -10 / 中 -5 / 低 -1）。AI 审查只评估表达与结构，不代表事实准确性认证。
      </p>
    </div>
  );
}
