import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, Loader2, X } from 'lucide-react';
import { useAppStore } from '@/stores/appStore';
import { installOfficialArchive } from '@/services/updateService';
import { ReleaseNotes } from './UpdateInfoCard';

export function InstallConfirmModal() {
  const { t } = useTranslation();
  const [installedPath, setInstalledPath] = useState('');
  const {
    updateInfo, downloadSavePath, downloadStatus,
    showInstallConfirmModal, setShowInstallConfirmModal,
    installStatus, setInstallStatus, installError, setInstallError, resetInstallState,
  } = useAppStore();

  if (!showInstallConfirmModal || !updateInfo) return null;

  const installing = installStatus === 'installing';
  const close = () => {
    if (installing) return;
    setShowInstallConfirmModal(false);
    resetInstallState();
    setInstalledPath('');
  };

  const install = async () => {
    const current = useAppStore.getState();
    if (!current.showInstallConfirmModal || current.downloadStatus !== 'completed' ||
        current.installStatus === 'installing' || !current.downloadSavePath) return;
    current.setInstallStatus('installing');
    setInstallError(null);
    try {
      setInstalledPath(await installOfficialArchive(current.downloadSavePath));
      setInstallStatus('completed');
    } catch (error) {
      setInstallError(String(error));
      setInstallStatus('failed');
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={close}>
      <section role="dialog" aria-modal="true" aria-labelledby="install-title"
        className="mxu-overlay-surface flex w-full max-w-xl max-h-[85dvh] flex-col gap-4 overflow-auto rounded-2xl border border-border bg-bg-secondary p-5 shadow-xl"
        onClick={(event) => event.stopPropagation()}>
        <header className="flex items-center justify-between gap-4">
          <h2 id="install-title" className="text-lg font-bold">官方版本 {updateInfo.versionName}</h2>
          <button type="button" aria-label={t('common.close')} onClick={close} disabled={installing}
            className="rounded-lg p-2 hover:bg-bg-hover disabled:opacity-50"><X className="size-4" /></button>
        </header>
        <p className="text-sm text-text-secondary">官方完整包将解压到独立目录。定制版可以继续使用。</p>
        <ReleaseNotes releaseNote={updateInfo.releaseNote} />
        {installError && <p role="alert" className="break-words text-sm text-error">{installError}</p>}
        {installedPath && <p role="status" className="break-all text-sm text-success">安装目录：{installedPath}</p>}
        {downloadStatus === 'completed' && installStatus !== 'completed' && (
          <button type="button" onClick={() => void install()} disabled={installing || !downloadSavePath}
            className="flex items-center justify-center gap-2 self-end rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-on-accent disabled:opacity-60">
            {installing ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
            {installing ? '正在解压' : '确认安装到独立目录'}
          </button>
        )}
      </section>
    </div>
  );
}
