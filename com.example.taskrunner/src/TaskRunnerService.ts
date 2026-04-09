/*
 * TaskRunnerService
 *
 * Handles all interactions with IProgramManager:
 * - run / pause / resume / stop
 * - program state monitoring
 * - user log monitoring
 */
import {
  Context,
  IDartFileSystem,
  IProgramManager,
  ModuleContext,
  ProgramState,
  ProgramStopType,
} from 'dart-api';
import { DRL_ASSETS_PATH, TaskConfig } from './constants';

export type LogEntry = {
  timestamp: string;
  message: string;
  level: 'info' | 'error' | 'warn';
};

export default class TaskRunnerService {
  private programManager: IProgramManager;
  private fileSystem: IDartFileSystem;
  private moduleContext: ModuleContext;
  private onStateChange: ((state: ProgramState) => void) | null = null;
  private onLog: ((entry: LogEntry) => void) | null = null;

  constructor(moduleContext: ModuleContext) {
    this.moduleContext = moduleContext;
    this.programManager = moduleContext.getSystemManager(
      Context.PROGRAM_MANAGER,
    ) as IProgramManager;
    this.fileSystem = moduleContext.getSystemLibrary(
      Context.DART_FILE_SYSTEM,
    ) as IDartFileSystem;
  }

  /** Register callback for program state changes */
  registerStateListener(callback: (state: ProgramState) => void): void {
    this.onStateChange = callback;
    this.programManager.programState.register(
      this.moduleContext,
      (state: ProgramState) => {
        if (this.onStateChange) {
          this.onStateChange(state);
        }
      },
    );
  }

  /** Register callback for user logs (tp_log from DRL) */
  registerLogListener(callback: (entry: LogEntry) => void): void {
    this.onLog = callback;
    this.programManager.userLog.register(
      this.moduleContext,
      (message: string) => {
        if (this.onLog) {
          this.onLog({
            timestamp: new Date().toLocaleTimeString(),
            message,
            level: 'info',
          });
        }
      },
    );
  }

  /** Get the current program state */
  async getState(): Promise<ProgramState> {
    return this.programManager.getProgramState();
  }

  /** Run a task by reading its DRL file and sending it to the controller */
  async runTask(task: TaskConfig): Promise<boolean> {
    try {
      const rootPath = this.fileSystem.getModuleRootDirPath(this.moduleContext);
      const drlPath = `${rootPath}/${DRL_ASSETS_PATH}/${task.drlFileName}`;

      const exists = await this.fileSystem.exists(drlPath);
      if (!exists) {
        this.emitLog(`DRL file not found: ${task.drlFileName}`, 'error');
        return false;
      }

      const drlContent = await this.fileSystem.readFile(
        this.moduleContext,
        drlPath,
      );
      if (!drlContent || drlContent.trim().length === 0) {
        this.emitLog(`DRL file is empty: ${task.drlFileName}`, 'error');
        return false;
      }

      this.emitLog(`Starting task: ${task.name}`, 'info');
      const result = await this.programManager.runProgram(
        drlContent,
        null,
        null,
        false,
      );

      if (!result) {
        this.emitLog(`Failed to start task: ${task.name}`, 'error');
      }
      return result;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      this.emitLog(`Error running task: ${msg}`, 'error');
      return false;
    }
  }

  /** Pause the currently running program */
  async pause(): Promise<boolean> {
    try {
      this.emitLog('Pausing program...', 'info');
      return await this.programManager.pauseProgram();
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      this.emitLog(`Error pausing: ${msg}`, 'error');
      return false;
    }
  }

  /** Resume a paused program */
  async resume(): Promise<boolean> {
    try {
      this.emitLog('Resuming program...', 'info');
      return await this.programManager.resumeProgram();
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      this.emitLog(`Error resuming: ${msg}`, 'error');
      return false;
    }
  }

  /** Stop the running program immediately */
  async stop(): Promise<boolean> {
    try {
      this.emitLog('Stopping program...', 'warn');
      return await this.programManager.stopProgram(ProgramStopType.QUICK);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      this.emitLog(`Error stopping: ${msg}`, 'error');
      return false;
    }
  }

  private emitLog(message: string, level: LogEntry['level']): void {
    if (this.onLog) {
      this.onLog({
        timestamp: new Date().toLocaleTimeString(),
        message,
        level,
      });
    }
  }

  /** Cleanup — call on unmount */
  destroy(): void {
    this.onStateChange = null;
    this.onLog = null;
  }
}
