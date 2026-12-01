'use client';

import type { ReactNode } from 'react';
import { ScanCameraFooter } from './camera/controls';
import { ScanModeSwitch } from './camera/mode-switch';
import { ScanFoodEditor } from './editor/editor';
import { ScanHeader } from './frame/chrome';
import { ScanCameraSlot } from './frame/morph';
import { ScanMissFooter, type ScanStateAction } from './panel/state-panel';
import { TypeBarcodeFooter } from './panel/type-barcode';
import { ScanResultPanel } from './result/panel';
import type { ScanDialogState } from './use-dialog';

/** The views that keep the camera's frame in the column. */
export function viewShowsCamera(kind: ScanDialogState['view']['kind']) {
  return kind !== 'result' && kind !== 'editor';
}

/**
 * The column for the dialog's current view. Scanning (live, typing a code,
 * busy) and a miss keep the camera's slot between their header and footer; a
 * result and the editor are columns of their own — on a computer, beside the
 * frozen frame when there is one.
 */
export function ScanViewColumn({ s }: { s: ScanDialogState }) {
  const { t, view, result, mode } = s;
  const scanning = (footer: ReactNode, busy = false) => (
    <>
      <ScanHeader
        title={t('scan.dialogTitle')}
        closeLabel={t('scan.close')}
        onClose={s.close}
      />
      <div className="flex shrink-0 flex-col gap-3.5 px-4 pt-3.5 md:px-[22px]">
        <ScanModeSwitch
          mode={mode}
          locked={s.labelLocked}
          disabled={busy}
          onChange={s.switchMode}
        />
        <ScanCameraSlot />
      </div>
      {footer}
    </>
  );
  const miss = (title: string, message: string, actions: ScanStateAction[]) => (
    <>
      <ScanHeader
        title={title}
        subtitle={message}
        closeLabel={t('scan.close')}
        onClose={s.close}
      />
      <div className="shrink-0 px-4 pt-3.5 md:px-[22px]">
        <ScanCameraSlot />
      </div>
      <ScanMissFooter actions={actions} onEnterManually={s.enterManually} />
    </>
  );
  const cameraFooter = (disabled: boolean) => (
    <ScanCameraFooter
      mode={mode}
      disabled={disabled}
      cameras={
        mode === 'barcode' ? s.barcodeCamera.cameras : s.labelCamera.cameras
      }
      cameraId={
        mode === 'barcode'
          ? s.barcodeCamera.effectiveCameraId
          : s.labelCamera.selectedCameraId
      }
      onCamera={
        mode === 'barcode'
          ? s.barcodeCamera.setSelectedCameraId
          : s.labelCamera.setSelectedCameraId
      }
      onTypeBarcode={() => result.setTyping(true)}
      onPickFile={s.label.read}
      onShutter={s.shoot}
      onEnterManually={s.enterManually}
    />
  );

  switch (view.kind) {
    case 'camera':
      return scanning(cameraFooter(false));
    case 'busy':
      return scanning(cameraFooter(true), true);
    case 'typing':
      return scanning(
        <TypeBarcodeFooter
          onCancel={() => result.setTyping(false)}
          onLookUp={s.searchTyped}
        />
      );
    case 'editor':
      return (
        <ScanFoodEditor
          key="editor"
          food={view.food}
          isNew={view.isNew}
          onDone={result.finishEditing}
          onCancel={result.cancelEditing}
          onClose={s.close}
        />
      );
    case 'result':
      return (
        <ScanResultPanel
          key={view.key}
          food={view.food}
          amount={result.amount}
          saving={result.saving}
          errorKey={result.saveError}
          onAmount={result.setAmount}
          onClose={s.close}
          onScanAgain={s.resume}
          onEdit={s.edit(view.food)}
          onAdd={(amount) => result.add(view.food, amount)}
        />
      );
    case 'notFound':
      return miss(
        t('scan.notFoundTitle'),
        t('scan.notFoundBody', { code: view.code }),
        [
          { label: t('scan.scanLabel'), onClick: s.scanLabelInstead },
          { label: t('scan.scanAgain'), onClick: s.resume },
        ]
      );
    case 'lookupFailed':
      return miss(
        t('scan.lookupFailedTitle'),
        t(`barcodeError.${view.error}`),
        [{ label: t('scan.scanAgain'), onClick: s.resume }]
      );
    case 'labelFailed':
      return miss(
        t('scan.labelFailedTitle'),
        view.error === 'no_label_detected'
          ? t('scan.labelFailedBody')
          : t(`ocrError.${view.error}`),
        view.temporary
          ? [
              { label: t('scan.tryAgain'), onClick: s.label.retry },
              { label: t('scan.retake'), onClick: s.resume },
            ]
          : [
              { label: t('scan.retake'), onClick: s.resume },
              {
                label: t('scan.scanBarcode'),
                onClick: () => s.switchMode('barcode'),
              },
            ]
      );
  }
}
