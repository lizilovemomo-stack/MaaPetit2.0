import { useEffect, useState } from 'react';
import { ListTodo, Wifi, WifiOff } from 'lucide-react';
import { useBackendOnline } from '@/hooks/useBackendOnline';
import { useGameDay } from '@/hooks/useGameDay';
import { useAppStore } from '@/stores/appStore';
import { useExplorationStore } from '@/services/explorationService';
import { apiGet } from '@/utils/backendApi';
import type { FishingStatsResponse } from './FishingReportPanel';
import { TodayFishing } from './TodayFishing';
import { HarborBanner } from './HarborHome';

export function HarborOverview({ onStats }: { onStats: () => void }) {
  const connected = useBackendOnline();
  const day = useGameDay();
  const instances = useAppStore((state) => state.instances);
  const assist = useExplorationStore((state) => state.enabled && state.status === 'running');
  const live = instances.some(({ isRunning }) => isRunning) || assist;
  const [response, setResponse] = useState<FishingStatsResponse>();
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!connected) return;
    let mounted = true;
    let inFlight = false;
    const refresh = async () => {
      if (document.hidden || inFlight) return;
      inFlight = true;
      try {
        const next = await apiGet<FishingStatsResponse>('/fishing-stats');
        if (mounted) { setResponse(next); setError(false); }
      } catch {
        if (mounted) setError(true);
      } finally {
        inFlight = false;
      }
    };
    void refresh();
    const timer = live ? window.setInterval(refresh, 5000) : undefined;
    document.addEventListener('visibilitychange', refresh);
    return () => {
      mounted = false;
      if (timer !== undefined) window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [connected, day, live]);

  const ConnectionIcon = connected ? Wifi : WifiOff;
  return (
    <main className="harbor-overview">
      <HarborBanner onStats={onStats} />
      <section className="chibi-report-card harbor-status">
        <header>
          <h2><ListTodo aria-hidden="true" />任务状态</h2>
          <span role="status" data-connected={connected}><ConnectionIcon aria-hidden="true" />{connected ? '已连接' : '未连接 · 自动重连'}</span>
        </header>
        <ul>
          {instances.map(({ id, name, isRunning }) => (
            <li key={id}><span>{name}</span><b>{connected ? (isRunning ? '运行中' : '待命') : '状态未知'}</b></li>
          ))}
          {connected && assist && <li><span>常驻辅助</span><b>运行中</b></li>}
          {!instances.length && <li>暂无任务配置</li>}
        </ul>
      </section>
      {(!connected || error) && (
        <p className="chibi-connection-note" role="status">
          {error ? '读取钓鱼统计失败。' : '无法同步实时状态。'}{response ? ' 下方为上次读取的统计。' : ''}
        </p>
      )}
      <TodayFishing day={day} doc={response?.stats.days[day]} available={!!response} compact />
    </main>
  );
}
