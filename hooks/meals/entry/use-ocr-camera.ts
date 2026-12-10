'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  OcrCameraCapabilities,
  OcrCameraDevice,
  OcrCameraError,
} from '@/lib/domain/nutrition/ocr/camera-types';

type ExtendedCapabilities = MediaTrackCapabilities & { torch?: boolean };
type ExtendedConstraint = MediaTrackConstraintSet & { torch?: boolean };

const EMPTY_CAPABILITIES: OcrCameraCapabilities = { torch: false };

export function useOcrCamera(isActive: boolean) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const requestGenerationRef = useRef(0);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<OcrCameraError | null>(null);
  const [cameras, setCameras] = useState<OcrCameraDevice[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string | null>(null);
  const [capabilities, setCapabilities] =
    useState<OcrCameraCapabilities>(EMPTY_CAPABILITIES);
  const [torchEnabled, setTorchEnabled] = useState(false);

  const attachVideo = useCallback((video: HTMLVideoElement | null) => {
    videoRef.current = video;
    if (video) video.srcObject = streamRef.current;
  }, []);

  const stopCamera = useCallback(() => {
    requestGenerationRef.current += 1;
    for (const track of streamRef.current?.getTracks() ?? []) track.stop();
    streamRef.current = null;
    setIsCameraActive(false);
    setTorchEnabled(false);
    setCapabilities(EMPTY_CAPABILITIES);
  }, []);

  const startCamera = useCallback(async () => {
    stopCamera();
    const requestGeneration = ++requestGenerationRef.current;
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: selectedCameraId
          ? { deviceId: { exact: selectedCameraId } }
          : {
              facingMode: { ideal: 'environment' },
              width: { ideal: 1920 },
              height: { ideal: 1080 },
            },
      });
      if (
        requestGeneration !== requestGenerationRef.current ||
        !videoRef.current
      ) {
        for (const track of stream.getTracks()) track.stop();
        return;
      }
      streamRef.current = stream;
      videoRef.current.srcObject = stream;
      const track = stream.getVideoTracks()[0];
      if (track) {
        const rawCapabilities = track.getCapabilities() as ExtendedCapabilities;
        setCapabilities({ torch: rawCapabilities.torch === true });
      }
      const devices = await navigator.mediaDevices.enumerateDevices();
      if (requestGeneration === requestGenerationRef.current) {
        setCameras(
          devices
            .filter((device) => device.kind === 'videoinput')
            .map((device) => ({ id: device.deviceId, label: device.label }))
        );
        setIsCameraActive(true);
      }
    } catch (error) {
      if (requestGeneration !== requestGenerationRef.current) return;
      console.warn('Failed to access OCR camera:', error);
      const name = (error as { name?: string } | null)?.name;
      setCameraError(
        name === 'NotAllowedError' || name === 'SecurityError'
          ? 'permission_denied'
          : 'unavailable'
      );
      setIsCameraActive(false);
    }
  }, [selectedCameraId, stopCamera]);

  useEffect(() => {
    if (isActive) startCamera();
    else stopCamera();
    return stopCamera;
  }, [isActive, startCamera, stopCamera]);

  const applyAdvancedConstraint = useCallback(
    async (constraint: ExtendedConstraint) => {
      const track = streamRef.current?.getVideoTracks()[0];
      if (!track) return false;
      try {
        await track.applyConstraints({
          advanced: [constraint as MediaTrackConstraintSet],
        });
        return true;
      } catch (error) {
        console.warn('Could not apply OCR camera control:', error);
        return false;
      }
    },
    []
  );

  const setTorch = useCallback(
    async (enabled: boolean) => {
      if (await applyAdvancedConstraint({ torch: enabled })) {
        setTorchEnabled(enabled);
      }
    },
    [applyAdvancedConstraint]
  );

  const capturePhoto = useCallback((): Promise<File | null> => {
    return new Promise((resolve) => {
      const video = videoRef.current;
      if (!video) return resolve(null);
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 1280;
      canvas.height = video.videoHeight || 720;
      const context = canvas.getContext('2d');
      if (!context) return resolve(null);
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          if (!blob) return resolve(null);
          stopCamera();
          resolve(
            new File([blob], 'nutrition-label.jpg', { type: 'image/jpeg' })
          );
        },
        'image/jpeg',
        0.9
      );
    });
  }, [stopCamera]);

  return {
    videoRef: attachVideo,
    isCameraActive,
    cameraError,
    cameras,
    selectedCameraId,
    setSelectedCameraId,
    capabilities,
    torchEnabled,
    setTorch,
    capturePhoto,
  };
}
