import { useMemo, useState } from 'react';
import clsx from 'clsx';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  Filter,
  Fish,
  Flame,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { shiftGameDay, useGameDay } from '@/hooks/useGameDay';
import {
  countFishMapByRarity,
  FISH_RARITY_META,
  formatFishSelectOption,
  getFishRarity,
  raritySortRank,
  type FishRarity,
} from '@/utils/fishRarity';
import { ConfirmDialog } from './ConfirmDialog';
import { Card, Segmented, Stat } from './ui/FeaturePage';

export type FishingMode = 'spot' | 'coastal' | 'bazaar_bridge' | 'assist';

export interface FishingModeBucket {
  sessions: number;
  completed: number;
  casts: number;
  catches: number;
  gold_catches: number;
  purple_catches?: number;
  gold_rarity_catches?: number;
  radiant_catches?: number;
  new_catches: number;
  unidentified_catches: number;
  eats: number;
  escaped: number;
  timeouts: number;
  duration_secs: number;
  last_run_at?: string | null;
}

export interface FishingSessionEntry {
  id: string;
  session_id: string;
  mode: FishingMode | string;
  started_at: string;
  updated_at?: string | null;
  ended_at?: string | null;
  duration_secs: number;
  status: 'running' | 'completed' | 'stopped' | 'interrupted' | string;
  stop_reason?: string;
  casts: number;
  catches: number;
  gold_catches: number;
  purple_catches?: number;
  gold_rarity_catches?: number;
  radiant_catches?: number;
  new_catches: number;
  unidentified_catches?: number;
  eats: number;
  escaped: number;
  timeouts: number;
  red_pauses?: number;
  record_harvest?: boolean;
  fish?: Record<string, number>;
  fish_rarity?: Record<string, string>;
  radiant_fish?: Record<string, number>;
  meta?: Record<string, unknown>;
}

export interface FishingDaySummary {
  sessions?: number;
  completed_sessions?: number;
  casts?: number;
  catches?: number;
  gold_catches?: number;
  purple_catches?: number;
  gold_rarity_catches?: number;
  radiant_catches?: number;
  new_catches?: number;
  unidentified_catches?: number;
  eats?: number;
  escaped?: number;
  timeouts?: number;
  duration_secs?: number;
  by_mode?: Record<string, FishingModeBucket>;
}

export interface FishingDayDoc {
  summary?: FishingDaySummary;
  fish?: Record<string, number>;
  fish_rarity?: Record<string, string>;
  radiant_fish?: Record<string, number>;
  sessions?: FishingSessionEntry[];
}

export interface FishingTotals {
  first_recorded_at?: string | null;
  active_days: number;
  total_sessions: number;
  completed_sessions: number;
  total_casts: number;
  total_catches: number;
  total_gold_catches: number;
  total_purple_catches?: number;
  total_gold_rarity_catches?: number;
  total_radiant_catches?: number;
  total_new_catches: number;
  total_unidentified_catches: number;
  total_eats: number;
  total_escaped: number;
  total_timeouts: number;
  total_duration_secs: number;
  best_catches_per_hour: number;
  fish?: Record<
    string,
    {
      count: number;
      last_caught_at?: string | null;
      rarity?: string | null;
      radiant_count?: number;
    }
  >;
  by_mode?: Record<string, FishingModeBucket>;
}

export function RadiantBadge({ count }: { count?: number }) {
  if (count !== undefined && count <= 0) return null;
  return (
    <span
      title={count && count > 1 ? `焕彩个体 ×${count}` : '焕彩个体'}
      className="inline-flex shrink-0 items-center rounded border border-fuchsia-400/40 bg-gradient-to-r from-fuchsia-500/18 via-sky-500/18 to-amber-400/18 px-1 py-0.5 text-[10px] font-bold leading-none text-fuchsia-700 dark:text-fuchsia-300"
    >
      {count && count > 1 ? `焕彩 ×${count}` : '焕彩'}
    </span>
  );
}

export function FishRarityBadge({
  rarity,
  verbose = false,
}: {
  rarity: FishRarity;
  verbose?: boolean;
}) {
  if (rarity === 'normal') return null;
  const meta = FISH_RARITY_META[rarity];
  return (
    <span
      title={meta.label}
      className={clsx(
        'inline-flex shrink-0 items-center rounded px-1 py-0.5 text-[10px] font-bold leading-none',
        meta.badgeClass,
      )}
    >
      {verbose ? meta.label : meta.short}
    </span>
  );
}

export interface FishingStatsAccount {
  key: string;
  uid?: string | null;
  label: string;
  days_count: number;
  updated_at?: string | null;
}

export interface FishingStatsResponse {
  selected_key: string;
  accounts: FishingStatsAccount[];
  stats: {
    schema_version: number;
    scope: string;
    account_key: string;
    updated_at?: string | null;
    totals?: FishingTotals;
    days: Record<string, FishingDayDoc>;
  };
}

export const MODE_META: Record<
  FishingMode,
  { label: string; shortLabel: string; desc: string; tone: string }
> = {
  spot: {
    label: '定点自动钓鱼',
    shortLabel: '定点钓鱼',
    desc: '原地抛竿、可选落点瞄准鱼影与红线控线',
    tone: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  },
  coastal: {
    label: '海岸巡逻自动钓鱼',
    shortLabel: '海岸巡逻',
    desc: '沿海岸线自动巡逻搜寻鱼影并闭环瞄准抛竿',
    tone: 'bg-accent/15 text-accent',
  },
  bazaar_bridge: {
    label: '星空街市绕桥钓鱼',
    shortLabel: '街市绕桥',
    desc: '拱桥四点位自动巡游、抢鱼回避与闭环垂钓',
    tone: 'bg-purple-500/15 text-purple-700 dark:text-purple-300',
  },
  assist: {
    label: '常驻辅助自动提竿',
    shortLabel: '常驻提竿',
    desc: '手动抛竿期间自动检测咬钩、控线收竿并记录渔获',
    tone: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  },
};

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  if (safe < 60) return `${safe} 秒`;
  const hours = Math.floor(safe / 3600);
  const minutes = Math.max(1, Math.round((safe % 3600) / 60));
  if (hours === 0) return `${minutes} 分钟`;
  return `${hours} 小时 ${minutes} 分钟`;
}

export function formatTimeOnly(iso?: string | null): string {
  if (!iso) return '--:--:--';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(11, 19) || iso;
  return date.toLocaleTimeString('zh-CN', { hour12: false, timeZone: 'Asia/Shanghai' });
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '暂无记录';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('zh-CN', { hour12: false, timeZone: 'Asia/Shanghai' });
}

export function calcCatchesPerHour(catches: number, durationSecs: number): number {
  if (catches <= 0 || durationSecs < 30) return 0;
  return Number((catches / (durationSecs / 3600)).toFixed(1));
}

type ChartMetric = 'catches' | 'rare' | 'duration' | 'rate' | 'success';
type ModeFilter = 'all' | FishingMode;

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];

function monthDaysList(monthKey: string): string[] {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return [];
  const total = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: total }, (_, idx) => `${monthKey}-${String(idx + 1).padStart(2, '0')}`);
}

function shiftMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(Date.UTC(y, (m || 1) - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  return `${y} 年 ${m} 月`;
}

function formatCompactCount(val: number): string {
  if (val >= 10000) return `${(val / 10000).toFixed(1)}w`;
  return val.toLocaleString('zh-CN');
}

function dayRarityCounts(
  day: FishingDayDoc | undefined,
  knownRarity: Record<string, string>,
): { gold: number; purple: number } {
  if (!day) return { gold: 0, purple: 0 };
  const mergedHint = day.fish_rarity ? { ...knownRarity, ...day.fish_rarity } : knownRarity;
  const fromNames = countFishMapByRarity(day.fish, mergedHint);
  return {
    gold: Math.max(fromNames.gold, day.summary?.gold_rarity_catches ?? 0),
    purple: Math.max(fromNames.purple, day.summary?.purple_catches ?? 0),
  };
}

function dayMetricValue(
  day: FishingDayDoc | undefined,
  metric: ChartMetric,
  fishFilter: string,
  knownRarity: Record<string, string>,
): number {
  if (!day) return 0;
  if (fishFilter !== 'all' && metric === 'catches') {
    return day.fish?.[fishFilter] ?? 0;
  }
  const s = day.summary;
  if (!s) return 0;
  if (metric === 'catches') return s.catches ?? 0;
  if (metric === 'rare') {
    const rc = dayRarityCounts(day, knownRarity);
    return rc.gold + rc.purple;
  }
  if (metric === 'success') return s.casts ? Math.round((s.catches ?? 0) * 100 / s.casts) : 0;
  if (metric === 'duration') return Math.round((s.duration_secs ?? 0) / 60);
  return calcCatchesPerHour(s.catches ?? 0, s.duration_secs ?? 0);
}

export function FishingReportPanel({
  data,
  loading,
  error,
  onRefresh,
  onClear,
  clearing,
}: {
  data: FishingStatsResponse | null;
  loading: boolean;
  error: string;
  onRefresh: () => void;
  onClear: () => Promise<void>;
  clearing: boolean;
}) {
  const todayKey = useGameDay();
  const yesterday = shiftGameDay(todayKey, -1);
  const daysMap = data?.stats?.days ?? {};
  const availableDayKeys = useMemo(() => Object.keys(daysMap).filter((day) => day < todayKey).sort(), [daysMap, todayKey]);

  const [monthKey, setMonthKey] = useState<string>(() => yesterday.slice(0, 7));
  const [selectedDay, setSelectedDay] = useState<string>(yesterday);
  const [period, setPeriod] = useState<'month' | 'yesterday' | '7' | '30' | 'custom'>('7');
  const [from, setFrom] = useState(() => shiftGameDay(yesterday, -6));
  const [to, setTo] = useState(yesterday);
  const [metric, setMetric] = useState<ChartMetric>('catches');
  const [fishFilter, setFishFilter] = useState<string>('all');
  const [modeFilter, setModeFilter] = useState<ModeFilter>('all');
  const [hoverDay, setHoverDay] = useState<string | null>(null);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);

  const monthDays = useMemo(() => monthDaysList(monthKey), [monthKey]);
  const rangeStart = period === 'custom' ? from :
    period === 'month' ? monthDays[0] : shiftGameDay(yesterday, period === 'yesterday' ? 0 : 1 - Number(period));
  const rangeEnd = period === 'custom' ? to : period === 'month' ? monthDays[monthDays.length - 1] ?? yesterday : yesterday;
  const rangeDays = useMemo(() => {
    if (!rangeStart || !rangeEnd || rangeStart > rangeEnd) return [];
    const end = rangeEnd > yesterday ? yesterday : rangeEnd;
    const days: string[] = [];
    for (let date = rangeStart; date <= end; date = shiftGameDay(date, 1)) {
      days.push(date);
      if (days.length >= 400) break; // Existing ledger retains up to 400 recorded days.
    }
    return days;
  }, [rangeStart, rangeEnd, yesterday]);

  const openDay = (day: string) => {
    if (day >= todayKey) return;
    setSelectedDay(day);
    setMonthKey(day.slice(0, 7));
    setHoverDay(null);
  };
  const choosePeriod = (value: typeof period) => {
    setPeriod(value);
    if (value === 'yesterday' || value === '7' || value === '30') openDay(yesterday);
  };
  const leadingEmptyCells = useMemo(() => {
    if (!monthDays.length) return 0;
    const [y, m] = monthKey.split('-').map(Number);
    const weekday = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
    return (weekday + 6) % 7;
  }, [monthDays.length, monthKey]);

  const knownFishRarity = useMemo(() => {
    const map: Record<string, string> = {};
    for (const [name, info] of Object.entries(data?.stats?.totals?.fish ?? {})) {
      if (info?.rarity === 'gold' || info?.rarity === 'purple') {
        map[name] = info.rarity;
      }
    }
    for (const dayDoc of Object.values(daysMap)) {
      for (const [name, r] of Object.entries(dayDoc.fish_rarity ?? {})) {
        if (r === 'gold' || (r === 'purple' && map[name] !== 'gold')) {
          map[name] = r;
        }
      }
    }
    return map;
  }, [data?.stats?.totals?.fish, daysMap]);

  const availableSpecies = useMemo(() => {
    const totals = new Map<string, number>();
    for (const dayDoc of Object.values(daysMap)) {
      for (const [name, qty] of Object.entries(dayDoc.fish ?? {})) {
        if (qty > 0) totals.set(name, (totals.get(name) ?? 0) + qty);
      }
    }
    return [...totals.entries()].sort((a, b) => {
      const ra = raritySortRank(getFishRarity(a[0], knownFishRarity[a[0]]));
      const rb = raritySortRank(getFishRarity(b[0], knownFishRarity[b[0]]));
      if (ra !== rb) return ra - rb;
      return b[1] - a[1] || a[0].localeCompare(b[0], 'zh-CN');
    });
  }, [daysMap, knownFishRarity]);

  const rangeTotals = useMemo(() => {
    let casts = 0;
    let catches = 0;
    let gold = 0;
    let goldQuality = 0;
    let purpleQuality = 0;
    let radiant = 0;
    let newCatches = 0;
    let eats = 0;
    let escaped = 0;
    let timeouts = 0;
    let durationSecs = 0;
    let activeDays = 0;
    let filteredFishTotal = 0;
    const monthFish = new Map<string, number>();

    for (const day of rangeDays) {
      const doc = daysMap[day];
      if (!doc) continue;
      const s = doc.summary ?? {};
      const rc = dayRarityCounts(doc, knownFishRarity);
      if ((s.sessions ?? doc.sessions?.length ?? 0) > 0) activeDays += 1;
      casts += s.casts ?? 0;
      catches += s.catches ?? 0;
      gold += s.gold_catches ?? 0;
      goldQuality += rc.gold;
      purpleQuality += rc.purple;
      radiant += s.radiant_catches ?? 0;
      newCatches += s.new_catches ?? 0;
      eats += s.eats ?? 0;
      escaped += s.escaped ?? 0;
      timeouts += s.timeouts ?? 0;
      durationSecs += s.duration_secs ?? 0;
      if (fishFilter !== 'all') {
        filteredFishTotal += doc.fish?.[fishFilter] ?? 0;
      }
      for (const [fname, qty] of Object.entries(doc.fish ?? {})) {
        if (qty > 0) monthFish.set(fname, (monthFish.get(fname) ?? 0) + qty);
      }
    }
    const species = [...monthFish.entries()].sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-CN'),
    );
    const topSpecies = species[0];

    return {
      casts,
      catches,
      gold,
      goldQuality,
      purpleQuality,
      radiant,
      newCatches,
      eats,
      escaped,
      timeouts,
      durationSecs,
      activeDays,
      filteredFishTotal,
      topSpecies,
      species,
      catchRate: casts > 0 ? Math.round((catches / casts) * 100) : 0,
      goldRate: catches > 0 ? Math.round((gold / catches) * 100) : 0,
      cph: calcCatchesPerHour(catches, durationSecs),
    };
  }, [daysMap, fishFilter, knownFishRarity, rangeDays]);

  const selectedDoc = daysMap[selectedDay];

  const chartPeak = useMemo(() => {
    let maxVal = metric === 'success' ? 100 : 1;
    for (const day of rangeDays) {
      const v = dayMetricValue(daysMap[day], metric, fishFilter, knownFishRarity);
      if (v > maxVal) maxVal = v;
    }
    return maxVal;
  }, [daysMap, fishFilter, knownFishRarity, metric, rangeDays]);

  const calendarPeak = useMemo(() => {
    let maxVal = 1;
    for (const day of monthDays) {
      const doc = daysMap[day];
      const v =
        fishFilter !== 'all' ? (doc?.fish?.[fishFilter] ?? 0) : (doc?.summary?.catches ?? 0);
      if (v > maxVal) maxVal = v;
    }
    return maxVal;
  }, [daysMap, fishFilter, monthDays]);

  const selectedDayRarityMap = useMemo(
    () => (selectedDoc?.fish_rarity ? { ...knownFishRarity, ...selectedDoc.fish_rarity } : knownFishRarity),
    [knownFishRarity, selectedDoc?.fish_rarity],
  );

  const selectedDayRarityCounts = useMemo(
    () => dayRarityCounts(selectedDoc, knownFishRarity),
    [knownFishRarity, selectedDoc],
  );

  const selectedDayFish = useMemo(() => {
    const entries = Object.entries(selectedDoc?.fish ?? {}).filter(([, qty]) => qty > 0);
    return entries.sort((a, b) => {
      const ra = raritySortRank(getFishRarity(a[0], selectedDayRarityMap[a[0]]));
      const rb = raritySortRank(getFishRarity(b[0], selectedDayRarityMap[b[0]]));
      if (ra !== rb) return ra - rb;
      return b[1] - a[1] || a[0].localeCompare(b[0], 'zh-CN');
    });
  }, [selectedDoc?.fish, selectedDayRarityMap]);

  const filteredSessions = useMemo(() => {
    const raw = [...(selectedDoc?.sessions ?? [])].reverse();
    return raw.filter((session) => {
      if (modeFilter !== 'all' && session.mode !== modeFilter) return false;
      if (fishFilter !== 'all' && !(session.fish && (session.fish[fishFilter] ?? 0) > 0)) {
        return false;
      }
      return true;
    });
  }, [fishFilter, modeFilter, selectedDoc?.sessions]);

  const activeHoverDay = hoverDay ?? (rangeDays.includes(selectedDay) ? selectedDay : rangeDays[rangeDays.length - 1] ?? selectedDay);
  const activeHoverVal = dayMetricValue(daysMap[activeHoverDay], metric, fishFilter, knownFishRarity);
  const activeHoverRarity = dayRarityCounts(daysMap[activeHoverDay], knownFishRarity);

  const handleExportJson = () => {
    if (!data?.stats) return;
    const days = Object.fromEntries(rangeDays.filter((key) => daysMap[key]).map((key) => [key, daysMap[key]]));
    const { schema_version, scope, account_key } = data.stats;
    const blob = new Blob([JSON.stringify({ schema_version, scope, account_key, days }, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `maapetit-fishing-stats-${rangeStart ?? yesterday}_${rangeEnd > yesterday ? yesterday : rangeEnd}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const latestRecordedDay = availableDayKeys[availableDayKeys.length - 1];

  return (
    <div className="chibi-history min-w-0 space-y-4">
      {/* 顶部控制条：月份导航 + 导出/清空/刷新 */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-bg-secondary px-4 py-3">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-accent" />
          <span className="text-sm font-semibold text-text-primary">鱼获历史</span>
          <span className="hidden text-xs text-text-muted sm:inline">
            北京时间每天 06:00 日切
          </span>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2">
          <Segmented label="历史范围" value={period} onChange={choosePeriod}
            options={ [['yesterday', '昨日'], ['7', '最近 7 天'], ['30', '最近 30 天'], ['month', '按月'], ['custom', '自定义']] as const } />
          {period === 'custom' && (
            <div className="flex flex-wrap gap-2 text-sm">
              <label>从 <input type="date" value={from} max={to || yesterday}
                onChange={(event) => { setFrom(event.target.value); if (event.target.value) openDay(event.target.value); }} /></label>
              <label>到 <input type="date" value={to} min={from} max={yesterday}
                onChange={(event) => setTo(event.target.value)} /></label>
              {(!to || !from || from > to) && <span className="text-error">请选择有效的日期范围</span>}
              {rangeDays.length === 400 && rangeDays[rangeDays.length - 1] !== rangeEnd && <span>已显示范围内前 400 天</span>}
            </div>
          )}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-border bg-bg-primary">
            <button
              type="button"
              onClick={() => setMonthKey((prev) => shiftMonth(prev, -1))}
              aria-label="上个月"
              className="rounded-l-lg p-1.5 text-text-secondary hover:bg-bg-hover"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-24 px-2 text-center text-xs font-medium tabular-nums text-text-primary">
              {formatMonthLabel(monthKey)}
            </span>
            <button
              type="button"
              onClick={() => setMonthKey((prev) => shiftMonth(prev, 1))}
              aria-label="下个月"
              className="rounded-r-lg p-1.5 text-text-secondary hover:bg-bg-hover"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {latestRecordedDay && latestRecordedDay !== selectedDay && (
            <button
              type="button"
              onClick={() => {
                setMonthKey(latestRecordedDay.slice(0, 7));
                setSelectedDay(latestRecordedDay);
              }}
              className="rounded-lg border border-border bg-bg-primary px-2.5 py-1.5 text-xs text-text-secondary hover:bg-bg-hover"
            >
              最近记录
            </button>
          )}
          <button
            type="button"
            onClick={handleExportJson}
            disabled={!rangeDays.some((key) => daysMap[key])}
            title="导出当前日期范围 JSON"
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-bg-primary px-2.5 py-1.5 text-xs text-text-secondary hover:bg-bg-hover disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            <span>导出</span>
          </button>
          <button
            type="button"
            onClick={() => setClearConfirmOpen(true)}
            disabled={clearing || !availableDayKeys.length}
            title="清空本地钓鱼统计"
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-bg-primary px-2.5 py-1.5 text-xs text-text-secondary hover:border-error/40 hover:text-error disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>清空</span>
          </button>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-bg-primary px-2.5 py-1.5 text-xs text-text-secondary hover:bg-bg-hover disabled:opacity-50"
          >
            <RefreshCw className={clsx('h-3.5 w-3.5', loading && 'animate-spin')} />
            <span>刷新</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-xs text-warning">
          渔获统计读取失败：{error}
        </div>
      )}

      {/* 区间核心指标卡片 */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="区间钓获总数"
          value={
            <>
              {rangeTotals.catches.toLocaleString('zh-CN')}{' '}
              <span className="text-xs font-normal text-text-secondary">条</span>
            </>
          }
          detail={
            <span className="inline-flex flex-wrap items-center gap-x-1.5">
              <span className={clsx('font-medium', FISH_RARITY_META.gold.textClass)}>
                金色 {rangeTotals.goldQuality.toLocaleString('zh-CN')}
              </span>
              <span>·</span>
              <span className={clsx('font-medium', FISH_RARITY_META.purple.textClass)}>
                紫色 {rangeTotals.purpleQuality.toLocaleString('zh-CN')}
              </span>
              {rangeTotals.radiant > 0 && (
                <>
                  <span>·</span>
                  <span className="font-medium text-fuchsia-700 dark:text-fuchsia-300">
                    焕彩 {rangeTotals.radiant}
                  </span>
                </>
              )}
              {rangeTotals.gold > 0 && (
                <>
                  <span>·</span>
                  <span>金边 {rangeTotals.gold}</span>
                </>
              )}
              {rangeTotals.newCatches > 0 && (
                <>
                  <span>·</span>
                  <span>新图鉴 {rangeTotals.newCatches}</span>
                </>
              )}
            </span>
          }
        />
        <Stat
          label="区间抛竿与成功率"
          value={
            <>
              {rangeTotals.casts.toLocaleString('zh-CN')}{' '}
              <span className="text-xs font-normal text-text-secondary">竿</span>
            </>
          }
          detail={
            rangeTotals.casts > 0
              ? `收竿率 ${rangeTotals.catchRate}% · 跑鱼 ${rangeTotals.escaped} · 超时 ${rangeTotals.timeouts}`
              : '区间暂无抛竿记录'
          }
        />
        <Stat
          label="区间钓鱼时长与效率"
          value={formatDuration(rangeTotals.durationSecs)}
          detail={
            rangeTotals.cph > 0
              ? `平均 ${rangeTotals.cph} 条/小时 · 活跃 ${rangeTotals.activeDays} 天`
              : `区间活跃 ${rangeTotals.activeDays} 天 · 进食 ${rangeTotals.eats} 次`
          }
        />
        <Stat
          label={fishFilter === 'all' ? '区间高频鱼种' : `区间「${fishFilter}」`}
          value={
            fishFilter === 'all' ? (
              rangeTotals.topSpecies ? (
                <span className="inline-flex items-center gap-1.5">
                  <FishRarityBadge
                    rarity={getFishRarity(
                      rangeTotals.topSpecies[0],
                      knownFishRarity[rangeTotals.topSpecies[0]],
                    )}
                  />
                  <span>{rangeTotals.topSpecies[0]}</span>
                  <span className="text-xs font-normal text-accent">
                    ×{rangeTotals.topSpecies[1]}
                  </span>
                </span>
              ) : (
                <span className="text-base font-normal text-text-muted">暂无识别</span>
              )
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <FishRarityBadge rarity={getFishRarity(fishFilter, knownFishRarity[fishFilter])} />
                <span>{rangeTotals.filteredFishTotal.toLocaleString('zh-CN')}</span>
                <span className="text-xs font-normal text-text-secondary">条</span>
              </span>
            )
          }
          detail={
            fishFilter === 'all'
              ? `已累计识别 ${availableSpecies.length} 种鱼类`
              : '点击下方鱼种标签可随时切换或取消筛选'
          }
        />
      </div>

      {/* 日历热力图 + 每日趋势柱状图 */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1.15fr)]">
        <Card
          icon={CalendarDays}
          title={`${formatMonthLabel(monthKey)} 每日渔获`}
          aside={<span className="text-xs text-text-muted">点击日期查看当日流水</span>}
        >
          <div className="p-3">
            <div className="mb-1.5 grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-text-muted">
              {WEEKDAYS.map((wd) => (
                <div key={wd} className="py-1">
                  {wd}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: leadingEmptyCells }).map((_, idx) => (
                <div key={`pad-${idx}`} className="h-14 rounded-lg bg-bg-primary/30" />
              ))}
              {monthDays.map((day) => {
                const dayNum = Number(day.slice(8, 10));
                const doc = daysMap[day];
                const s = doc?.summary;
                const filteredQty = fishFilter !== 'all' ? (doc?.fish?.[fishFilter] ?? 0) : 0;
                const intensityRaw = fishFilter !== 'all' ? filteredQty : (s?.catches ?? 0);
                const hasActivity =
                  fishFilter !== 'all'
                    ? filteredQty > 0
                    : (s?.sessions ?? doc?.sessions?.length ?? 0) > 0;
                const ratio = intensityRaw > 0 ? Math.min(1, intensityRaw / calendarPeak) : 0;
                const isSelected = day === selectedDay;
                const isToday = day === todayKey;
                const rc = dayRarityCounts(doc, knownFishRarity);
                const hasGoldFish = rc.gold > 0;
                const hasPurpleFish = rc.purple > 0;
                const hasRadiantFish = (s?.radiant_catches ?? 0) > 0;
                const hasGoldShadow = (s?.gold_catches ?? 0) > 0;
                return (
                  <button
                    key={day}
                    type="button"
                    disabled={day >= todayKey}
                    aria-label={day}
                    onClick={() => openDay(day)}
                    className={clsx(
                      'relative flex h-14 flex-col justify-between rounded-lg border p-1.5 text-left transition-all',
                      isSelected
                        ? 'border-accent bg-accent/15 ring-1 ring-accent'
                        : hasActivity
                          ? 'border-border/80 bg-bg-primary hover:border-accent/50'
                          : 'border-border/40 bg-bg-primary/40 text-text-muted hover:bg-bg-hover/40',
                    )}
                    style={
                      !isSelected && ratio > 0
                        ? {
                            backgroundColor: `color-mix(in srgb, var(--color-accent) ${Math.round(8 + ratio * 20)}%, transparent)`,
                          }
                        : undefined
                    }
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={clsx(
                          'text-[11px] font-semibold tabular-nums',
                          isToday ? 'text-accent' : 'text-text-primary',
                        )}
                      >
                        {dayNum}
                      </span>
                      {(hasGoldFish || hasPurpleFish || hasRadiantFish || hasGoldShadow) && (
                        <span className="inline-flex items-center gap-0.5">
                          {hasRadiantFish && (
                            <span
                              className="h-1.5 w-1.5 rounded-full bg-fuchsia-400"
                              title={`当日焕彩个体 ${s!.radiant_catches} 条`}
                            />
                          )}
                          {(hasGoldFish || hasGoldShadow) && (
                            <span
                              className="h-1.5 w-1.5 rounded-full bg-amber-400"
                              title={
                                hasGoldFish
                                  ? `当日金色品质 ${rc.gold} 条${hasGoldShadow ? ` · 金边鱼影 ${s!.gold_catches} 条` : ''}`
                                  : `当日金边鱼影 ${s!.gold_catches} 条`
                              }
                            />
                          )}
                          {hasPurpleFish && (
                            <span
                              className="h-1.5 w-1.5 rounded-full bg-purple-400"
                              title={`当日紫色品质 ${rc.purple} 条`}
                            />
                          )}
                        </span>
                      )}
                    </div>
                    <div className="truncate text-[10px] font-medium tabular-nums text-text-secondary">
                      {fishFilter !== 'all'
                        ? filteredQty > 0
                          ? `×${formatCompactCount(filteredQty)}`
                          : ''
                        : (s?.catches ?? 0) > 0
                          ? `${formatCompactCount(s!.catches!)}条`
                          : hasActivity
                            ? '·'
                            : ''}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </Card>

        <Card
          icon={Flame}
          title={
            fishFilter !== 'all' && metric === 'catches'
              ? `每日「${fishFilter}」产出`
              : '每日钓获与效率趋势'
          }
          aside={
            <Segmented
              label="图表指标"
              value={metric}
              onChange={setMetric}
              options={
                [
                  ['catches', '钓获'],
                  ['rare', '紫金'],
                  ['duration', '时长'],
                  ['rate', '效率'],
                  ['success', '成功率'],
                ] as const
              }
            />
          }
        >
          <div className="flex h-full flex-col justify-between p-4">
            <div className="mb-2 flex items-center justify-between text-xs text-text-secondary">
              <span className="tabular-nums">{activeHoverDay}</span>
              <span className="font-medium tabular-nums text-text-primary">
                {metric === 'catches' && `${activeHoverVal.toLocaleString('zh-CN')} 条`}
                {metric === 'rare' && (
                  <span className="inline-flex items-center gap-1.5">
                    <span>{activeHoverVal.toLocaleString('zh-CN')} 条</span>
                    {activeHoverVal > 0 && (
                      <span className="text-[11px] font-normal">
                        （
                        <span className={FISH_RARITY_META.gold.textClass}>
                          金 {activeHoverRarity.gold}
                        </span>
                        {' · '}
                        <span className={FISH_RARITY_META.purple.textClass}>
                          紫 {activeHoverRarity.purple}
                        </span>
                        ）
                      </span>
                    )}
                  </span>
                )}
                {metric === 'duration' && `${activeHoverVal.toLocaleString('zh-CN')} 分钟`}
                {metric === 'rate' && `${activeHoverVal} 条/小时`}
                {metric === 'success' && `${activeHoverVal}%`}
              </span>
            </div>
            <div
              className="flex h-44 items-end gap-1"
              onMouseLeave={() => setHoverDay(null)}
            >
              {rangeDays.map((day) => {
                const val = dayMetricValue(daysMap[day], metric, fishFilter, knownFishRarity);
                const heightPct = val > 0 ? Math.max(4, Math.round((val / chartPeak) * 100)) : 0;
                const isSelected = day === selectedDay;
                const isHovered = day === hoverDay;
                return (
                  <button
                    key={day}
                    type="button"
                    onMouseEnter={() => setHoverDay(day)}
                    onClick={() => openDay(day)}
                    title={daysMap[day] ? `${day}：${val.toLocaleString('zh-CN')}` : `${day}：无记录`}
                    className="group flex h-full min-w-0 flex-1 flex-col justify-end"
                  >
                    <div
                      className={clsx(
                        'w-full rounded-t transition-all',
                        metric === 'rare'
                          ? isSelected
                            ? 'bg-purple-500'
                            : isHovered
                              ? 'bg-purple-500/80'
                              : val > 0
                                ? 'bg-purple-500/50 group-hover:bg-purple-500/75'
                                : 'bg-border/35'
                          : isSelected
                            ? 'bg-accent'
                            : isHovered
                              ? 'bg-accent/80'
                              : val > 0
                                ? 'bg-accent/45 group-hover:bg-accent/70'
                                : 'bg-border/35',
                      )}
                      style={{ height: val > 0 ? `${heightPct}%` : '2px' }}
                    />
                  </button>
                );
              })}
            </div>
            <div className="mt-1.5 flex gap-1 border-t border-border pt-1.5 text-[10px] tabular-nums text-text-muted">
              {rangeDays.map((day, idx) => {
                const dayNum = idx + 1;
                const show = dayNum === 1 || dayNum % 5 === 0 || dayNum === rangeDays.length;
                return (
                  <span key={day} className="min-w-0 flex-1 truncate text-center">
                    {show ? day.slice(8) : ''}
                  </span>
                );
              })}
            </div>
          </div>
        </Card>
      </div>

      <Card icon={Fish} title="区间鱼种分布">
        {rangeTotals.species.length > 0 ? (
          <ol className="chibi-rank chibi-distribution">
            {rangeTotals.species.map(([name, count]) => (
              <li key={name}>
                <span>{name}</span>
                <FishRarityBadge rarity={getFishRarity(name, knownFishRarity[name])} />
                <meter aria-label={name} min={0} max={Math.max(rangeTotals.catches, count)} value={count} />
                <strong>{count.toLocaleString('zh-CN')} 条</strong>
              </li>
            ))}
          </ol>
        ) : <p className="px-4 py-3 text-sm text-text-muted">所选范围暂无已识别鱼获</p>}
      </Card>

      {/* 选中日渔获明细与流水 */}
      <Card
        icon={Fish}
        title={`${selectedDay} 渔获明细`}
        aside={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 text-xs text-text-secondary">
              <Filter className="h-3.5 w-3.5 text-text-muted" />
              <select
                aria-label="按鱼种筛选"
                value={fishFilter}
                onChange={(event) => {
                  const val = event.target.value;
                  setFishFilter(val);
                  if (val !== 'all') setMetric('catches');
                }}
                className="max-w-44 rounded-lg border border-border bg-bg-primary px-2.5 py-1 text-xs text-text-primary outline-none focus:border-accent"
              >
                <option value="all">全部鱼种</option>
                {availableSpecies.map(([name, total]) => (
                  <option key={name} value={name}>
                    {formatFishSelectOption(name, total, knownFishRarity[name])}
                  </option>
                ))}
              </select>
            </div>
            {fishFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setFishFilter('all')}
                className="rounded-lg border border-border bg-bg-primary px-2 py-1 text-xs text-text-secondary hover:bg-bg-hover"
              >
                清除鱼种筛选
              </button>
            )}
          </div>
        }
      >
        <div className="space-y-4 p-4">
          {/* 模式筛选胶囊 */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', '全部模式'],
                ['coastal', '海岸巡逻'],
                ['bazaar_bridge', '街市绕桥'],
                ['spot', '定点钓鱼'],
                ['assist', '常驻提竿'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setModeFilter(key)}
                className={clsx(
                  'rounded-full px-2.5 py-1 text-xs transition-colors',
                  modeFilter === key
                    ? 'bg-accent font-medium text-on-accent'
                    : 'bg-bg-primary text-text-secondary hover:bg-bg-hover',
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {/* 当日鱼种标签墙 */}
          {(selectedDayFish.length > 0 || (selectedDoc?.summary?.unidentified_catches ?? 0) > 0) && (
            <div className="rounded-lg border border-border/80 bg-bg-primary/60 p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-text-secondary">
                <div className="flex items-center gap-1.5">
                  <Fish className="h-3.5 w-3.5 text-accent" />
                  <span>当日钓获鱼种汇总（点击可筛选趋势）</span>
                </div>
                {(selectedDayRarityCounts.gold > 0 ||
                  selectedDayRarityCounts.purple > 0 ||
                  (selectedDoc?.summary?.radiant_catches ?? 0) > 0) && (
                  <div className="flex items-center gap-1.5 text-[11px] tabular-nums">
                    {(selectedDoc?.summary?.radiant_catches ?? 0) > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-fuchsia-400/40 bg-gradient-to-r from-fuchsia-500/18 via-sky-500/18 to-amber-400/18 px-1.5 py-0.5 font-semibold text-fuchsia-700 dark:text-fuchsia-300">
                        焕彩 {selectedDoc!.summary!.radiant_catches!.toLocaleString('zh-CN')} 条
                      </span>
                    )}
                    {selectedDayRarityCounts.gold > 0 && (
                      <span
                        className={clsx(
                          'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold',
                          FISH_RARITY_META.gold.badgeClass,
                        )}
                      >
                        金色 {selectedDayRarityCounts.gold.toLocaleString('zh-CN')} 条
                      </span>
                    )}
                    {selectedDayRarityCounts.purple > 0 && (
                      <span
                        className={clsx(
                          'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold',
                          FISH_RARITY_META.purple.badgeClass,
                        )}
                      >
                        紫色 {selectedDayRarityCounts.purple.toLocaleString('zh-CN')} 条
                      </span>
                    )}
                  </div>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {selectedDayFish.map(([name, qty]) => {
                  const active = fishFilter === name;
                  const rarity = getFishRarity(name, selectedDayRarityMap[name]);
                  const rareMeta = rarity !== 'normal' ? FISH_RARITY_META[rarity] : null;
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => {
                        const next = active ? 'all' : name;
                        setFishFilter(next);
                        if (next !== 'all') setMetric('catches');
                      }}
                      className={clsx(
                        'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs tabular-nums transition-colors',
                        rareMeta
                          ? active
                            ? rareMeta.chipActiveClass
                            : rareMeta.chipClass
                          : active
                            ? 'border-accent bg-accent/15 font-medium text-accent'
                            : 'border-border bg-bg-secondary text-text-primary hover:border-accent/50',
                      )}
                    >
                      <FishRarityBadge rarity={rarity} />
                      <span>{name}</span>
                      <RadiantBadge count={selectedDoc?.radiant_fish?.[name] ?? 0} />
                      <span className={rareMeta ? rareMeta.countClass : 'font-semibold text-accent'}>
                        ×{qty.toLocaleString('zh-CN')}
                      </span>
                    </button>
                  );
                })}
                {(selectedDoc?.summary?.unidentified_catches ?? 0) > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-border bg-bg-secondary/60 px-2.5 py-1 text-xs tabular-nums text-text-muted">
                    <span>未识别名称</span>
                    <span>×{selectedDoc!.summary!.unidentified_catches}</span>
                  </span>
                )}
              </div>
            </div>
          )}

          {/* 当日单次钓鱼会话流水 */}
          {loading && !data ? (
            <div className="py-10 text-center text-xs text-text-muted">正在加载渔获统计…</div>
          ) : filteredSessions.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-bg-primary/40 px-4 py-8 text-center text-xs text-text-muted">
              <Sparkles className="mx-auto mb-2 h-6 w-6 text-text-muted/60" />
              <p>
                {selectedDoc?.sessions?.length
                  ? '当前筛选条件下没有匹配的钓鱼会话，请切换模式或鱼种筛选。'
                  : `${selectedDay} 暂无钓鱼记录。运行定点钓鱼、海岸巡逻、街市绕桥或常驻自动提竿后将实时记入此处。`}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border rounded-lg border border-border bg-bg-primary">
              {filteredSessions.map((session) => {
                const modeInfo = MODE_META[session.mode as FishingMode] ?? {
                  label: session.mode,
                  shortLabel: session.mode,
                  desc: '',
                  tone: 'bg-bg-tertiary text-text-secondary',
                };
                const sessionRarityMap = session.fish_rarity
                  ? { ...selectedDayRarityMap, ...session.fish_rarity }
                  : selectedDayRarityMap;
                const sessionRarityCounts = countFishMapByRarity(session.fish, sessionRarityMap);
                const sessionGoldQuality = Math.max(
                  sessionRarityCounts.gold,
                  session.gold_rarity_catches ?? 0,
                );
                const sessionPurpleQuality = Math.max(
                  sessionRarityCounts.purple,
                  session.purple_catches ?? 0,
                );
                const sessionFish = Object.entries(session.fish ?? {})
                  .filter(([, qty]) => qty > 0)
                  .sort((a, b) => {
                    const ra = raritySortRank(getFishRarity(a[0], sessionRarityMap[a[0]]));
                    const rb = raritySortRank(getFishRarity(b[0], sessionRarityMap[b[0]]));
                    if (ra !== rb) return ra - rb;
                    return b[1] - a[1] || a[0].localeCompare(b[0], 'zh-CN');
                  });
                const cph = calcCatchesPerHour(session.catches, session.duration_secs);
                return (
                  <div key={session.id} className="space-y-2 px-4 py-3">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] tabular-nums text-text-muted">
                            {formatTimeOnly(session.started_at)}
                            {session.ended_at ? ` – ${formatTimeOnly(session.ended_at)}` : ''}
                          </span>
                          <span
                            className={clsx(
                              'rounded px-1.5 py-0.5 text-[11px] font-medium',
                              modeInfo.tone,
                            )}
                          >
                            {modeInfo.shortLabel}
                          </span>
                          <span className="text-sm font-medium text-text-primary tabular-nums">
                            钓获 {session.catches} 条
                            {session.casts > 0 && session.mode !== 'assist'
                              ? ` / 抛竿 ${session.casts} 次`
                              : session.mode === 'assist' && session.casts > 0
                                ? ` / 提竿 ${session.casts} 次`
                                : ''}
                          </span>
                          {session.status === 'running' && (
                            <span className="inline-flex items-center gap-1 rounded bg-accent/15 px-1.5 py-0.5 text-[10px] font-medium text-accent">
                              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
                              进行中
                            </span>
                          )}
                          {session.status === 'rolled_over' && <span className="text-text-muted">06:00 已结转</span>}
                          {session.status === 'stopped' && (
                            <span className="rounded bg-bg-tertiary px-1.5 py-0.5 text-[10px] text-text-secondary">
                              {session.stop_reason || '手动停止'}
                            </span>
                          )}
                          {session.status === 'interrupted' && (
                            <span className="rounded bg-warning/15 px-1.5 py-0.5 text-[10px] text-warning">
                              {session.stop_reason || '异常中断'}
                            </span>
                          )}
                          {session.status === 'completed' && session.stop_reason && (
                            <span className="rounded bg-bg-tertiary px-1.5 py-0.5 text-[10px] text-text-secondary">
                              {session.stop_reason}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-text-secondary">
                          <span>耗时 {formatDuration(session.duration_secs)}</span>
                          {cph > 0 && <span>效率 {cph} 条/小时</span>}
                          {sessionGoldQuality > 0 && (
                            <span className={clsx('font-medium', FISH_RARITY_META.gold.textClass)}>
                              金色 {sessionGoldQuality} 条
                            </span>
                          )}
                          {sessionPurpleQuality > 0 && (
                            <span className={clsx('font-medium', FISH_RARITY_META.purple.textClass)}>
                              紫色 {sessionPurpleQuality} 条
                            </span>
                          )}
                          {(session.radiant_catches ?? 0) > 0 && (
                            <span className="font-medium text-fuchsia-700 dark:text-fuchsia-300">
                              焕彩 {session.radiant_catches} 条
                            </span>
                          )}
                          {session.gold_catches > 0 && (
                            <span className="font-medium text-amber-700 dark:text-amber-300">
                              金边 {session.gold_catches} 条
                            </span>
                          )}
                          {session.new_catches > 0 && (
                            <span className="text-accent">新图鉴 {session.new_catches} 次</span>
                          )}
                          {session.eats > 0 && <span>进食 {session.eats} 次</span>}
                          {session.escaped > 0 && <span>跑鱼 {session.escaped} 次</span>}
                          {session.timeouts > 0 && <span>超时 {session.timeouts} 次</span>}
                          {session.record_harvest === false && (
                            <span className="text-text-muted">（未开启鱼名识别）</span>
                          )}
                        </div>
                      </div>
                    </div>
                    {(sessionFish.length > 0 || (session.unidentified_catches ?? 0) > 0) && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {sessionFish.map(([name, qty]) => {
                          const rarity = getFishRarity(name, sessionRarityMap[name]);
                          const rareMeta = rarity !== 'normal' ? FISH_RARITY_META[rarity] : null;
                          return (
                            <button
                              key={name}
                              type="button"
                              onClick={() => {
                                setFishFilter(name);
                                setMetric('catches');
                              }}
                              className={clsx(
                                'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium tabular-nums transition-colors',
                                rareMeta
                                  ? rareMeta.chipClass
                                  : 'border-border bg-bg-secondary text-text-secondary hover:border-accent/45 hover:text-text-primary',
                              )}
                            >
                              <FishRarityBadge rarity={rarity} />
                              <span>{name}</span>
                              <RadiantBadge count={session.radiant_fish?.[name] ?? 0} />
                              <span className={rareMeta ? rareMeta.countClass : 'text-accent'}>
                                ×{qty.toLocaleString('zh-CN')}
                              </span>
                            </button>
                          );
                        })}
                        {(session.unidentified_catches ?? 0) > 0 && (
                          <span className="rounded-md border border-dashed border-border bg-bg-secondary px-2 py-0.5 text-xs tabular-nums text-text-muted">
                            未识别 ×{session.unidentified_catches}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <p className="text-[11px] leading-5 text-text-muted">
            口径说明：按《星布谷地》每日 06:00 游戏日切分，统一记录定点钓鱼、海岸巡逻、星空街市绕桥与常驻辅助自动提竿的实时渔获进度；长挂机会话随钓随存，中途手动停止或异常退出均保留已钓记录。
          </p>
        </div>
      </Card>

      <ConfirmDialog
        open={clearConfirmOpen}
        title="清空本地钓鱼统计"
        message="确定要清空所有本地钓鱼统计记录吗？此操作无法撤销，建议先点击「导出」备份。"
        confirmText="确认清空"
        cancelText="取消"
        onConfirm={() => {
          setClearConfirmOpen(false);
          void onClear();
        }}
        onCancel={() => setClearConfirmOpen(false)}
      />
    </div>
  );
}
