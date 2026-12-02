import { sanitize } from './sanitize';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LEVEL_RANK: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

const MIN_LEVEL: LogLevel = 'debug';

export type Logger = {
  debug: (message: string, data?: Record<string, unknown>) => void;
  info: (message: string, data?: Record<string, unknown>) => void;
  warn: (message: string, data?: Record<string, unknown>) => void;
  error: (message: string, data?: Record<string, unknown>) => void;
};

function shouldLog(level: LogLevel): boolean {
  if (typeof __DEV__ !== 'undefined' && !__DEV__) {
    return false;
  }
  return LEVEL_RANK[level] >= LEVEL_RANK[MIN_LEVEL];
}

function emit(
  namespace: string,
  level: LogLevel,
  message: string,
  data?: Record<string, unknown>,
): void {
  if (!shouldLog(level)) {
    return;
  }
  const prefix = `[gra-mobile][${namespace}]`;
  const payload = data ? sanitize(data) : undefined;
  const line = payload ? `${prefix} ${message}` : `${prefix} ${message}`;
  switch (level) {
    case 'debug':
      console.debug(line, payload ?? '');
      break;
    case 'info':
      console.info(line, payload ?? '');
      break;
    case 'warn':
      console.warn(line, payload ?? '');
      break;
    case 'error':
      console.error(line, payload ?? '');
      break;
  }
}

export function createLogger(namespace: string): Logger {
  return {
    debug: (message, data) => emit(namespace, 'debug', message, data),
    info: (message, data) => emit(namespace, 'info', message, data),
    warn: (message, data) => emit(namespace, 'warn', message, data),
    error: (message, data) => emit(namespace, 'error', message, data),
  };
}