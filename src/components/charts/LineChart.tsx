import { useEffect, useRef } from 'react';
import {
  Chart,
  LineController,
  LineElement,
  PointElement,
  BarController,
  BarElement,
  LinearScale,
  CategoryScale,
  Legend,
  Tooltip,
} from 'chart.js';
import type { SeriesData } from '../../types/series';

Chart.register(
  LineController,
  LineElement,
  PointElement,
  BarController,
  BarElement,
  LinearScale,
  CategoryScale,
  Legend,
  Tooltip,
);

const COLORS = ['#38bdf8', '#fbbf24', '#4ade80', '#f87171', '#c084fc', '#94a3b8'];

export interface ChartSeries {
  data: SeriesData;
  type?: 'line' | 'bar';
  axis?: 'y' | 'y1';
}

/**
 * 既存グラフの移行用 Chart.js ラッパー。
 * 日付軸は全系列の日付の和集合とし、欠損日は補間せず spanGaps で結ぶ。
 */
export function LineChart({ title, series }: { title: string; series: (ChartSeries | undefined)[] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const valid = series.filter((s): s is ChartSeries => !!s && s.data.points.length > 0);

  useEffect(() => {
    if (!canvasRef.current || valid.length === 0) return;
    const labels = Array.from(
      new Set(valid.flatMap((s) => s.data.points.map((p) => p.date))),
    ).sort();
    const dual = valid.some((s) => s.axis === 'y1');
    const chart = new Chart(canvasRef.current, {
      type: 'line',
      data: {
        labels,
        datasets: valid.map((s, i) => {
          const byDate = new Map(s.data.points.map((p) => [p.date, p.value]));
          return {
            type: s.type ?? 'line',
            label: s.data.label,
            data: labels.map((d) => byDate.get(d) ?? null),
            yAxisID: s.axis ?? 'y',
            borderColor: COLORS[i % COLORS.length],
            backgroundColor: COLORS[i % COLORS.length],
            borderWidth: 2,
            pointRadius: 0,
            spanGaps: true,
          };
        }),
      },
      options: {
        responsive: true,
        interaction: { mode: 'index', intersect: false },
        plugins: { legend: { labels: { color: '#e2e8f0', boxWidth: 12 } } },
        scales: {
          x: { ticks: { color: '#94a3b8', maxTicksLimit: 6 } },
          y: { ticks: { color: '#94a3b8' } },
          ...(dual
            ? {
                y1: {
                  position: 'right' as const,
                  ticks: { color: '#94a3b8' },
                  grid: { drawOnChartArea: false },
                },
              }
            : {}),
        },
      },
    });
    return () => chart.destroy();
    // valid はレンダーごとに変わるため、系列シンボルと最終日で再描画を判定する
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valid.map((s) => `${s.data.symbol}:${s.data.points.length}`).join(',')]);

  return (
    <section className="rounded-xl bg-slate-800 p-4">
      <h3 className="mb-2 text-sm font-bold text-slate-100">{title}</h3>
      {valid.length === 0 ? (
        <p className="text-sm text-slate-400">データなし</p>
      ) : (
        <canvas ref={canvasRef} aria-label={title} />
      )}
      <p className="mt-2 text-[11px] text-slate-500">
        出典: {Array.from(new Set(valid.map((s) => s.data.source))).join(' / ')}
      </p>
    </section>
  );
}
