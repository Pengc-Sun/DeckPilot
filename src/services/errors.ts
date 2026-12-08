export type AppErrorCode =
  | 'INVALID_INPUT'
  | 'AI_UNAVAILABLE'
  | 'INVALID_OUTPUT'
  | 'QUOTA_EXCEEDED'
  | 'TOOL_UNAVAILABLE'
  | 'EXPORT_FAILED';

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly details?: unknown;

  constructor(code: AppErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.details = details;
  }
}

export function toAppError(err: unknown, fallbackCode: AppErrorCode, fallbackMessage: string): AppError {
  if (err instanceof AppError) return err;
  const message = err instanceof Error ? err.message : String(err ?? '');
  const code = (err as { code?: string } | null)?.code;

  if (code === 'quota_exceeded') return new AppError('QUOTA_EXCEEDED', '额度不足，无法继续调用 AI', err);
  if (code === 'agent_unavailable' || code === 'executa_not_deployed' || code === 'agent_waking') {
    return new AppError('TOOL_UNAVAILABLE', '工具暂时不可用，请稍后重试', err);
  }
  if (code === 'permission_denied') {
    return new AppError('TOOL_UNAVAILABLE', '工具未授权或未在 Manifest 中声明', err);
  }
  if (code === 'not_implemented') {
    return new AppError('AI_UNAVAILABLE', '当前运行环境不支持该能力', err);
  }
  return new AppError(fallbackCode, message || fallbackMessage, err);
}

export function errorMessage(err: unknown): string {
  if (err instanceof AppError) return err.message;
  if (err instanceof Error) return err.message;
  return String(err ?? '未知错误');
}
