'use client';

import { useIsMobile } from '@/hooks/ui/use-mobile';
import { ScanCameraStage } from './camera/stage';
import { ScanMorph } from './frame/morph';
import { ScanShell } from './frame/shell';
import { ScanViewColumn } from './panels';
import { type ScanDialogProps, useScanDialog } from './use-dialog';

/**
 * Scan a packaged food — its barcode, or the nutrition table printed on it —
 * and log it in one go. A web dialog built from the app's own: one column
 * while scanning (Log weight's width, Add friend's mode switch), widening
 * once a scan has a result so the frozen frame stays beside its numbers
 * (Edit meal's summary and rows). On a phone it is the app's bottom sheet and
 * the same views follow one another.
 */
export function ScanDialog(props: ScanDialogProps) {
  const s = useScanDialog(props);
  const phone = useIsMobile();
  const { t, mode, view, lookup, label, labelCamera, barcodeCamera } = s;

  const held = mode === 'barcode' ? lookup.frame : label.photo;
  const wide =
    !phone &&
    held !== null &&
    (view.kind === 'result' || (view.kind === 'editor' && !view.isNew));

  const live = view.kind === 'camera' || view.kind === 'typing';
  const cameraProblem = !live
    ? null
    : mode === 'barcode'
      ? barcodeCamera.cameraStatus === 'permission-denied'
        ? t('scan.cameraDenied')
        : barcodeCamera.cameraStatus === 'error'
          ? t('scan.cameraError')
          : null
      : labelCamera.cameraError === 'permission_denied'
        ? t('scan.cameraDenied')
        : labelCamera.cameraError
          ? t('scan.cameraError')
          : null;

  return (
    <ScanShell
      open={props.isOpen}
      title={t('scan.dialogTitle')}
      // A save in flight must not be dismissable: it would still complete
      // server-side, logging a meal the user never saw confirmed.
      dismissible={!s.result.saving}
      onDismiss={s.close}
      // Escape in the typed-code field leaves the field, not the dialog.
      onEscape={
        view.kind === 'typing' ? () => s.result.setTyping(false) : undefined
      }
    >
      <ScanMorph
        wide={wide}
        camera={
          <ScanCameraStage
            mode={mode}
            held={held}
            barcodeRef={barcodeCamera.regionRef}
            labelVideoRef={labelCamera.videoRef}
            problem={cameraProblem}
            busy={
              view.kind === 'busy'
                ? view.text === 'lookingUp'
                  ? t('scan.lookingUp')
                  : t('scan.reading')
                : null
            }
            light={
              mode === 'label' && live && labelCamera.capabilities.torch
                ? {
                    label: t('scan.light'),
                    on: labelCamera.torchEnabled,
                    toggle: () =>
                      labelCamera.setTorch(!labelCamera.torchEnabled),
                  }
                : undefined
            }
          />
        }
      >
        <ScanViewColumn s={s} />
      </ScanMorph>
    </ScanShell>
  );
}
