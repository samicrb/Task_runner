/*
 * Task Runner - Configuration Constants
 *
 * To add a new task:
 * 1. Place your .drl file in src/assets/raws/
 * 2. Add an entry to TASK_LIST below with a unique id, display name, and file name
 */

export interface TaskConfig {
  id: string;
  name: string;
  drlFileName: string;
}

/**
 * List of available tasks.
 * Each task references a .drl file in the module's assets/raws/ directory.
 */
export const TASK_LIST: TaskConfig[] = [
  {
    id: 'task_example',
    name: 'Task_Example',
    drlFileName: 'Task_Example.drl',
  },
  // Add more tasks here:
  // {
  //   id: 'task_08042026',
  //   name: 'Task_08042026',
  //   drlFileName: 'Task_08042026.drl',
  // },
];

/** Path prefix for DRL files within the module's installed directory */
export const DRL_ASSETS_PATH = 'assets/raws';
