export interface DetectionBox {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  score: number;
  class: string;
  timestamp: number;
  locked: boolean;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  message: string;
  type: 'info' | 'warning' | 'alert' | 'system';
}

export enum HUDState {
  BOOTING,
  ACTIVE,
  ERROR,
  ANALYZING,
  SHUTDOWN
}