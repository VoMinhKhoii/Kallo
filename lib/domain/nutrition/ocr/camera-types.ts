export type OcrCameraError = 'permission_denied' | 'unavailable';

export interface OcrCameraDevice {
  id: string;
  label: string;
}

export interface OcrCameraCapabilities {
  torch: boolean;
}
