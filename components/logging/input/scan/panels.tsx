'use client';

import type { ReactNode } from 'react';
import { ScanCameraFooter } from './camera/controls';
import { ScanModeSwitch } from './camera/mode-switch';
import { ScanFoodEditor } from './editor/editor';
import { ScanHeader } from './frame/chrome';
import { ScanCameraSlot } from './frame/morph';
import { ScanNoticeLine } from './panel/notice';
import { ScanMissFooter } from './panel/state-panel';
import { TypeBarcodeFooter } from './panel/type-barcode';
import { ScanResultPanel } from './result/panel';
import type { ScanDialogState } from './use-dialog';
import { scanNoticeFor } from './view';

/**
 * The column for the dialog's current view. Scanning (live, typing a code,
 * busy) and a miss keep the camera's slot between their header and footer; a
 * result and the editor are columns of their own — on a computer, beside the
 * frozen frame when there is one.
 */
export function ScanViewColumn({ s }: { s: ScanDialogState }) {
  const { t, view, result, mode } = s;
  const notice = scanNoticeFor(view);
  const noticeText = notice && t(notice.key, notice.values);
  const underCamera = view.kind === 'typing' ? null : notice;
  const enterManually = { onClick: s.enterManually, locked: s.labelLocked };
  const scanAgain = { label: t('scan.scanAgain'), onClick: s.resume };
  const scanLabel = {
    label: t('scan.scanLabelShort'),
    onClick: s.scanLabelInstead,
    locked: s.labelLocked,
  };
  const scanning = (footer: ReactNode, busy = false) => (
    <>
      <ScanHeader
        title={t('scan.dialogTitle')}
        closeLabel={t('scan.close')}
        onClose={s.close}
      />
      <div className="flex min-h-0 flex-col gap-3.5 px-4 pt-3.5 md:px-[22px]">
        <ScanModeSwitch
          mode={mode}
          locked={s.labelLocked}
          disabled={busy}
          onChange={s.switchMode}
        />
        <ScanCameraSlot />
        {underCamera && noticeText && (
          <ScanNoticeLine
            text={noticeText}
            tone={underCamera.tone}
            className="-mt-1"
          />
        )}
      </div>
      {footer}
    </>
  );
  const cameraFooter = (disabled: boolean) => (
    <ScanCameraFooter
      mode={mode}
      disabled={disabled}
      unavailable={s.cameraProblem !== null}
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
          value={result.typedCode}
          pending={view.pending}
          error={noticeText}
          onValue={s.typeCode}
          onCancel={s.cancelTyping}
          onLookUp={s.searchTyped}
        />
      );
    case 'editor':
      return (
        <ScanFoodEditor
          key="editor"
          food={view.food}
          isNew={view.isNew}
          draft={view.draft}
          onDraft={result.changeDraft}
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
      return scanning(
        s.labelLocked ? (
          <ScanMissFooter
            primary={scanAgain}
            secondary={scanLabel}
            enterManually={enterManually}
          />
        ) : (
          <ScanMissFooter
            primary={scanLabel}
            secondary={scanAgain}
            enterManually={enterManually}
          />
        )
      );
    case 'lookupFailed':
      return scanning(
        view.retryable ? (
          <ScanMissFooter
            primary={{ label: t('scan.tryAgain'), onClick: s.retryLookup }}
            secondary={scanAgain}
          />
        ) : (
          <ScanMissFooter primary={scanAgain} enterManually={enterManually} />
        )
      );
    case 'labelFailed':
      return scanning(
        view.temporary ? (
          <ScanMissFooter
            primary={{ label: t('scan.tryAgain'), onClick: s.label.retry }}
            secondary={{ label: t('scan.retake'), onClick: s.resume }}
          />
        ) : (
          <ScanMissFooter
            primary={{ label: t('scan.retake'), onClick: s.resume }}
            secondary={{
              label: t('scan.scanBarcode'),
              onClick: () => s.switchMode('barcode'),
            }}
            enterManually={enterManually}
          />
        )
      );
  }
}
