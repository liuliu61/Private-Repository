/**
 * 图表主题取色：所有图表（ECharts / 自绘 Canvas / SVG）都从这里取色，
 * 颜色只存在于 theme-modes.css 的 --chart-* 变量里，切换主题自动生效，无需改图表代码。
 */

export type ChartPalette = {
  colors: string[];
  grid: string;
  axis: string;
  tooltipBg: string;
  tooltipText: string;
};

const FALLBACK: ChartPalette = {
  colors: ['#4f7dff', '#a855f7', '#22d3ee', '#f472b6', '#34d399', '#fbbf24'],
  grid: 'rgba(255,255,255,0.08)',
  axis: '#6b778f',
  tooltipBg: 'rgba(8,13,28,0.94)',
  tooltipText: '#e9eefb',
};

function readVar(name: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

/** 读取当前主题下的图表色板。在主题切换后调用即可拿到新配色。 */
export function getChartPalette(): ChartPalette {
  return {
    colors: [1, 2, 3, 4, 5, 6].map((i, idx) =>
      readVar(`--chart-${i}`, FALLBACK.colors[idx]),
    ),
    grid: readVar('--chart-grid', FALLBACK.grid),
    axis: readVar('--chart-axis', FALLBACK.axis),
    tooltipBg: readVar('--chart-tooltip-bg', FALLBACK.tooltipBg),
    tooltipText: readVar('--chart-tooltip-text', FALLBACK.tooltipText),
  };
}

/** ECharts 场景：把色板拼成可直接展开的配置片段。 */
export function getEChartsTheme() {
  const palette = getChartPalette();
  return {
    color: palette.colors,
    textStyle: { color: palette.axis },
    tooltip: {
      backgroundColor: palette.tooltipBg,
      borderWidth: 0,
      textStyle: { color: palette.tooltipText },
    },
    xAxis: { axisLine: { lineStyle: { color: palette.grid } }, splitLine: { show: false } },
    yAxis: {
      axisLine: { show: false },
      splitLine: { lineStyle: { color: palette.grid } },
    },
  };
}
