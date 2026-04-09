/*
    BSD 3-Clause License
    Copyright (c) 2023, Doosan Robotics Inc.
*/
import { ModuleContext, ProgramState } from 'dart-api';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Box,
  Button,
  Chip,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  SelectChangeEvent,
  Typography,
} from '@mui/material';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import PauseIcon from '@mui/icons-material/Pause';
import StopIcon from '@mui/icons-material/Stop';
import DeleteSweepIcon from '@mui/icons-material/DeleteSweep';
import TaskRunnerService, { LogEntry } from './TaskRunnerService';
import { TASK_LIST, TaskConfig } from './constants';
import styles from './assets/styles/styles.module.scss';

interface IAppProps {
  moduleContext: ModuleContext;
}

/** Map ProgramState to a UI-friendly status key */
function getStatusKey(state: ProgramState): string {
  switch (state) {
    case ProgramState.PLAY:
      return 'stateRunning';
    case ProgramState.HOLD:
      return 'statePaused';
    case ProgramState.STOP:
      return 'stateStopped';
    case ProgramState.CANCELLED:
      return 'stateError';
    case ProgramState.NONE:
    default:
      return 'stateIdle';
  }
}

/** Map status to MUI Chip color */
function getStatusColor(
  state: ProgramState,
): 'default' | 'success' | 'warning' | 'error' | 'info' {
  switch (state) {
    case ProgramState.PLAY:
      return 'success';
    case ProgramState.HOLD:
      return 'warning';
    case ProgramState.STOP:
      return 'info';
    case ProgramState.CANCELLED:
      return 'error';
    default:
      return 'default';
  }
}

function App(props: IAppProps) {
  const { moduleContext } = props;
  const { t } = useTranslation(moduleContext.packageName);

  const [selectedTaskId, setSelectedTaskId] = useState<string>('');
  const [programState, setProgramState] = useState<ProgramState>(
    ProgramState.NONE,
  );
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [isActionPending, setIsActionPending] = useState(false);

  const serviceRef = useRef<TaskRunnerService | null>(null);
  const logEndRef = useRef<HTMLDivElement | null>(null);

  // Initialize service
  useEffect(() => {
    const service = new TaskRunnerService(moduleContext);
    serviceRef.current = service;

    // Listen for state changes
    service.registerStateListener((state: ProgramState) => {
      setProgramState(state);
    });

    // Listen for logs
    service.registerLogListener((entry: LogEntry) => {
      setLogs((prev) => [...prev, entry]);
    });

    // Get initial state
    service.getState().then((state) => setProgramState(state));

    return () => {
      service.destroy();
      serviceRef.current = null;
    };
  }, [moduleContext]);

  // Auto-scroll logs
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const selectedTask: TaskConfig | undefined = TASK_LIST.find(
    (t) => t.id === selectedTaskId,
  );

  const isIdle =
    programState === ProgramState.NONE || programState === ProgramState.STOP || programState === ProgramState.CANCELLED;
  const isRunning = programState === ProgramState.PLAY;
  const isPaused = programState === ProgramState.HOLD;

  const canPlay = (isIdle || isPaused) && !!selectedTask && !isActionPending;
  const canStop = (isRunning || isPaused) && !isActionPending;
  const canPause = isRunning && !isActionPending;

  const handleTaskChange = useCallback((event: SelectChangeEvent<string>) => {
    setSelectedTaskId(event.target.value);
  }, []);

  const handlePlay = useCallback(async () => {
    if (!serviceRef.current || !selectedTask) return;
    setIsActionPending(true);
    try {
      if (isPaused) {
        await serviceRef.current.resume();
      } else {
        await serviceRef.current.runTask(selectedTask);
      }
    } finally {
      setIsActionPending(false);
    }
  }, [selectedTask, isPaused]);

  const handlePause = useCallback(async () => {
    if (!serviceRef.current) return;
    setIsActionPending(true);
    try {
      await serviceRef.current.pause();
    } finally {
      setIsActionPending(false);
    }
  }, []);

  const handleStop = useCallback(async () => {
    if (!serviceRef.current) return;
    setIsActionPending(true);
    try {
      await serviceRef.current.stop();
    } finally {
      setIsActionPending(false);
    }
  }, []);

  const handleClearLogs = useCallback(() => {
    setLogs([]);
  }, []);

  return (
    <Box className={styles['container']}>
      {/* Header */}
      <Typography variant="h5" className={styles['title']}>
        {t('title')}
      </Typography>

      {/* Status indicator */}
      <Box className={styles['status-bar']}>
        <Chip
          label={t(getStatusKey(programState))}
          color={getStatusColor(programState)}
          variant="filled"
          size="medium"
        />
      </Box>

      {/* Task selector */}
      <FormControl fullWidth className={styles['task-selector']}>
        <InputLabel id="task-select-label">{t('selectTask')}</InputLabel>
        <Select
          labelId="task-select-label"
          value={selectedTaskId}
          label={t('selectTask')}
          onChange={handleTaskChange}
          disabled={isRunning || isPaused}
        >
          {TASK_LIST.map((task) => (
            <MenuItem key={task.id} value={task.id}>
              {task.name}
            </MenuItem>
          ))}
        </Select>
      </FormControl>

      {/* Control buttons */}
      <Box className={styles['controls']}>
        {/* Play / Pause toggle */}
        {isRunning ? (
          <Button
            variant="contained"
            color="warning"
            startIcon={<PauseIcon />}
            onClick={handlePause}
            disabled={!canPause}
            size="large"
          >
            {t('pause')}
          </Button>
        ) : (
          <Button
            variant="contained"
            color="primary"
            startIcon={<PlayArrowIcon />}
            onClick={handlePlay}
            disabled={!canPlay}
            size="large"
          >
            {isPaused ? t('resume') : t('play')}
          </Button>
        )}

        {/* Stop */}
        <Button
          variant="contained"
          color="error"
          startIcon={<StopIcon />}
          onClick={handleStop}
          disabled={!canStop}
          size="large"
        >
          {t('stop')}
        </Button>
      </Box>

      {/* Logs panel */}
      <Box className={styles['logs-panel']}>
        <Box className={styles['logs-header']}>
          <Typography variant="subtitle2">{t('logs')}</Typography>
          <IconButton size="small" onClick={handleClearLogs} title={t('clearLogs')}>
            <DeleteSweepIcon fontSize="small" />
          </IconButton>
        </Box>
        <Box className={styles['logs-content']}>
          {logs.length === 0 ? (
            <Typography variant="body2" className={styles['logs-empty']}>
              {t('noLogs')}
            </Typography>
          ) : (
            logs.map((entry, index) => (
              <div
                key={index}
                className={`${styles['log-entry']} ${styles[`log-${entry.level}`]}`}
              >
                <span className={styles['log-time']}>{entry.timestamp}</span>
                <span className={styles['log-msg']}>{entry.message}</span>
              </div>
            ))
          )}
          <div ref={logEndRef} />
        </Box>
      </Box>
    </Box>
  );
}

export default App;
