export enum LogLevel {
  DEBUG = 'debug',
  INFO = 'info',
  WARN = 'warn',
  ERROR = 'error',
}

export interface LogEntry {
  timestamp: number;
  level: LogLevel;
  category: string;
  message: string;
  data?: any;
}

export class Logger {
  private static instance: Logger;
  private logs: LogEntry[] = [];
  private maxLogs: number = 500;
  private debugMode: boolean = false;

  private constructor(debugMode: boolean = false) {
    this.debugMode = debugMode;
  }

  static getInstance(debugMode?: boolean): Logger {
    if (!Logger.instance) {
      Logger.instance = new Logger(debugMode);
    }
    return Logger.instance;
  }

  setDebugMode(enabled: boolean): void {
    this.debugMode = enabled;
  }

  debug(category: string, message: string, data?: any): void {
    this.log(LogLevel.DEBUG, category, message, data);
  }

  info(category: string, message: string, data?: any): void {
    this.log(LogLevel.INFO, category, message, data);
  }

  warn(category: string, message: string, data?: any): void {
    this.log(LogLevel.WARN, category, message, data);
  }

  error(category: string, message: string, data?: any): void {
    this.log(LogLevel.ERROR, category, message, data);
  }

  private log(level: LogLevel, category: string, message: string, data?: any): void {
    const entry: LogEntry = {
      timestamp: Date.now(),
      level,
      category,
      message,
      data,
    };

    this.logs.push(entry);

    if (this.logs.length > this.maxLogs) {
      this.logs.shift();
    }

    if (this.debugMode || level === LogLevel.ERROR) {
      this.printToConsole(entry);
    }
  }

  private printToConsole(entry: LogEntry): void {
    const prefix = `[${entry.category}] ${entry.message}`;

    switch (entry.level) {
      case LogLevel.DEBUG:
        console.debug(prefix, entry.data);
        break;
      case LogLevel.INFO:
        console.info(prefix, entry.data);
        break;
      case LogLevel.WARN:
        console.warn(prefix, entry.data);
        break;
      case LogLevel.ERROR:
        console.error(prefix, entry.data);
        break;
    }
  }

  getLogs(level?: LogLevel): LogEntry[] {
    if (!level) {
      return [...this.logs];
    }
    return this.logs.filter((log) => log.level === level);
  }

  getLogsForCategory(category: string): LogEntry[] {
    return this.logs.filter((log) => log.category === category);
  }

  clearLogs(): void {
    this.logs = [];
  }

  exportLogs(): string {
    return JSON.stringify(this.logs, null, 2);
  }
}

export const createLogger = (debugMode?: boolean) => Logger.getInstance(debugMode);

