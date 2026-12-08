import { Clock3, Fish, MoonStar, Shell, Sparkles, Sun, Target, TriangleAlert } from 'lucide-react';
import { useMemo } from 'react';
import { shiftGameDay } from '@/hooks/useGameDay';
import { petitServerDayKey } from '@/stores/accountStateStore';
import { useAppStore } from '@/stores/appStore';
import { countFishMapByRarity, getFishRarity } from '@/utils/fishRarity';
import { FishRarityBadge, RadiantBadge, formatDateTime, formatDuration, type FishingDayDoc } from './FishingReportPanel';

const number = new Intl.NumberFormat('zh-CN');
const anomalyPattern = /异常|超时|无法|中断|失败|停止|timeout|failed|interrupted/i;
const warningPattern = /钓鱼|抛竿|咬钩|提竿|收竿|巡逻|绕桥|fishing/i;

export function TodayFishing({ day, doc, available, compact = false }: {
  day: string;
  doc: FishingDayDoc | undefined;
  available: boolean;
  compact?: boolean;
}) {
  const logs = useAppStore((state) => compact ? undefined : state.instanceLogs);
  const issues = useMemo(() => Object.values(logs ?? {}).flat()
    .filter((log) => (log.type === 'error' || log.type === 'warning' ||
      (log.type === 'agent' && anomalyPattern.test(log.message))) &&
      petitServerDayKey(log.timestamp.getTime()) === day && warningPattern.test(log.message))
    .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime()).slice(0, 8), [day, logs]);

  const summary = doc?.summary;
  const catches = summary?.catches ?? 0;
  const casts = summary?.casts ?? 0;
  const ranking = Object.entries(doc?.fish ?? {}).filter(([, count]) => count > 0)
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b, 'zh-CN'));
  const rarity = countFishMapByRarity(doc?.fish, doc?.fish_rarity);
  const metrics = [
    { label: '鱼获总数', value: number.format(catches), icon: Fish },
    { label: '抛竿 / 提竿', value: number.format(casts), icon: Shell },
    { label: '成功率', value: casts ? `${(100 * catches / casts).toFixed(1)}%` : '—', icon: Target },
    { label: '钓鱼时长', value: formatDuration(summary?.duration_secs ?? 0), icon: Clock3 },
  ];
  const interrupted = doc?.sessions?.filter(({ status }) => status === 'interrupted') ?? [];

  return (
    <div className="chibi-today">
      <section className="chibi-day chibi-day--sun">
        <header>
          <div className="chibi-day-icon"><Sun aria-hidden="true" /></div>
          <div><h2>今日钓鱼数据</h2><p>{day} · 北京时间 06:00 起</p></div>
        </header>
        <div className="chibi-metrics">
          {metrics.map(({ label, value, icon: Icon }) => (
            <div className="chibi-metric" key={label}>
              <span><Icon aria-hidden="true" />{label}</span>
              <strong>{available ? value : '—'}</strong>
            </div>
          ))}
        </div>
        {available && <ul className="chibi-pills" aria-label="鱼获品质及任务">
          <li>金色 <b>{number.format(Math.max(rarity.gold, summary?.gold_rarity_catches ?? 0))}</b></li>
          <li>紫色 <b>{number.format(Math.max(rarity.purple, summary?.purple_catches ?? 0))}</b></li>
          <li>焕彩 <b>{number.format(summary?.radiant_catches ?? 0)}</b></li>
          <li>金边 <b>{number.format(summary?.gold_catches ?? 0)}</b></li>
          <li>新鱼种 <b>{number.format(summary?.new_catches ?? 0)}</b></li>
          <li>完成钓鱼任务 <b>{number.format(summary?.completed_sessions ?? 0)}</b></li>
        </ul>}
      </section>
      <section className="chibi-day chibi-day--moon">
        <header>
          <div className="chibi-day-icon"><MoonStar aria-hidden="true" /></div>
          <div><h2>明日钓鱼数据</h2><p>{shiftGameDay(day, 1)}</p></div>
        </header>
        <p className="chibi-moon-message">等待明日 06:00 刷新</p>
      </section>
      <section className="chibi-report-card">
        <h2><Sparkles aria-hidden="true" />鱼种排行榜</h2>
        {available && ranking.length ? <ol className="chibi-rank">
          {ranking.slice(0, compact ? 5 : undefined).map(([name, count]) => (
            <li key={name}>
              <span>{name}</span>
              <FishRarityBadge rarity={getFishRarity(name, doc?.fish_rarity?.[name])} />
              <RadiantBadge count={doc?.radiant_fish?.[name] ?? 0} />
              <strong>{number.format(count)} 条</strong>
            </li>
          ))}
        </ol> : <p className="chibi-muted">{available ? '今日暂无已识别鱼获' : '等待统计数据'}</p>}
        {!!summary?.unidentified_catches && <p className="chibi-muted">未识别鱼获 {number.format(summary.unidentified_catches)} 条</p>}
      </section>
      {!compact && <section className="chibi-report-card">
        <h2><TriangleAlert aria-hidden="true" />钓鱼异常</h2>
        {available && <p className="chibi-muted">跑鱼 {summary?.escaped ?? 0} 次 · 超时 {summary?.timeouts ?? 0} 次</p>}
        {issues.length || interrupted.length ? (
          <ul className="chibi-issues">
            {interrupted.map((event) => <li key={event.id}>{formatDateTime(event.ended_at)} · {event.stop_reason || '钓鱼会话中断'}</li>)}
            {issues.map((event) => <li key={event.id}>{event.timestamp.toLocaleTimeString('zh-CN', { timeZone: 'Asia/Shanghai' })} · {event.message}</li>)}
          </ul>
        ) : <p className="chibi-muted">当前可用日志中没有钓鱼异常</p>}
      </section>}
    </div>
  );
}
