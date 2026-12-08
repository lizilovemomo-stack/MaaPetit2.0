import { CalendarDays, ChartNoAxesColumnIncreasing, Fish, ListTodo, ScrollText, Settings2, Shell, Sparkle, Waves } from 'lucide-react';

export function HarborBanner({ onStats, desktop = false }: { onStats: () => void; desktop?: boolean }) {
  return (
    <section className={`harbor-banner${desktop ? ' harbor-banner--desktop' : ''}`}>
      <div className="harbor-banner-copy">
        <p><Shell aria-hidden="true" /> MaaPetit Chibi</p>
        <h1>{desktop ? '海湾任务簿' : '海湾监控'}</h1>
        {desktop && <button type="button" onClick={onStats}><Fish aria-hidden="true" /> 今日渔获</button>}
      </div>
      <div className="harbor-art" aria-hidden="true">
        <i className="harbor-cloud harbor-cloud--large" /><i className="harbor-cloud harbor-cloud--small" />
        <Sparkle className="harbor-sparkle" />
        <div className="harbor-fish">
          <i className="harbor-fish-tail" /><i className="harbor-fish-body" /><i className="harbor-fish-fin" />
          <i className="harbor-fish-eye harbor-fish-eye--first" /><i className="harbor-fish-eye harbor-fish-eye--last" />
          <i className="harbor-fish-mouth" /><i className="harbor-fish-cheek" />
        </div>
        <Waves className="harbor-waves" />
      </div>
    </section>
  );
}

export function HarborNavigation({ view, onTasks, onOverview, onLogs, onStats, onHistory, onSettings }: {
  view: 'overview' | 'tasks' | 'logs';
  onTasks: () => void;
  onOverview: () => void;
  onLogs: () => void;
  onStats: () => void;
  onHistory: () => void;
  onSettings: () => void;
}) {
  const pages = [
    ['overview', '概览', Waves, onOverview],
    ['tasks', '任务', ListTodo, onTasks],
    ['stats', '钓鱼统计', ChartNoAxesColumnIncreasing, onStats],
    ['history', '历史', CalendarDays, onHistory],
    ['logs', '日志', ScrollText, onLogs],
    ['settings', '设置', Settings2, onSettings],
  ] as const;
  return (
    <nav aria-label="监控页面" className="harbor-nav">
      {pages.map(([id, label, Icon, onClick]) => (
        <button key={id} type="button" aria-current={view === id ? 'page' : undefined} onClick={onClick}>
          <Icon aria-hidden="true" />{label}
        </button>
      ))}
    </nav>
  );
}
