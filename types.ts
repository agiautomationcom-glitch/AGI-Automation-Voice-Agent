export enum LiveStatus {
  DISCONNECTED = 'disconnected',
  CONNECTING = 'connecting',
  CONNECTED = 'connected',
  ERROR = 'error'
}

export interface AudioVisualizerProps {
  analyser: AnalyserNode | null;
  status: LiveStatus;
}

export interface InfoItem {
  icon: string;
  label: string;
  value: string;
}

export interface ServiceCardProps {
  title: string;
  description: string;
  icon: string;
}