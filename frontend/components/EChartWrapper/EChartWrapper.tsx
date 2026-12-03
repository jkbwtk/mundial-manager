import { BarChart, LineChart, PieChart, ScatterChart } from 'echarts/charts';
import {
  DataZoomComponent,
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  TitleComponent,
  TooltipComponent,
} from 'echarts/components';
import type { ECharts } from 'echarts/core';
import * as echarts from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { createEffect, on, onCleanup, onMount } from 'solid-js';
import type { ChartOptions } from '#components/EChartWrapper';
import { defaultTheme, resolveChartColors } from '#flib/chartTheme';
import { useTheme } from '#providers/ThemeProvider';
import style from './EChartWrapper.module.scss';

export interface EChartWrapperProps {
  config: ChartOptions;
  class?: string;
  classList?: Record<string, boolean>;
  onChartReady?: (chart: ECharts) => void;
}

echarts.use([
  GridComponent,
  LegendComponent,
  BarChart,
  LineChart,
  PieChart,
  ScatterChart,
  MarkLineComponent,
  TitleComponent,
  TooltipComponent,
  CanvasRenderer,
  DataZoomComponent,
]);

export const EChartWrapper: Component<EChartWrapperProps> = (props) => {
  const [themeState] = useTheme();

  let wrapperRef!: HTMLDivElement;
  let chartRef!: HTMLDivElement;
  let chart: ECharts | null = null;

  onMount(() => {
    chart = echarts.init(chartRef, resolveChartColors(defaultTheme));

    let resizeTimer: ReturnType<typeof setTimeout> | undefined;

    const observer = new ResizeObserver((entries) => {
      clearTimeout(resizeTimer);
      const entry = entries[0];

      resizeTimer = setTimeout(() => {
        if (chart && entry) {
          chart.resize({
            width: entry.contentRect.width,
            height: entry.contentRect.height,
          });
        }
      }, 100);
    });

    observer.observe(wrapperRef);

    if (props.onChartReady) {
      props.onChartReady(chart);
    }

    onCleanup(() => {
      clearTimeout(resizeTimer);
      observer.disconnect();
      chart?.dispose();
      chart = null;
    });
  });

  createEffect(
    on(
      () => themeState.theme,
      () => chart?.setTheme(resolveChartColors(defaultTheme)),
      { defer: true },
    ),
  );

  createEffect(
    on([() => props.config, () => themeState.theme], ([config]) =>
      chart?.setOption(resolveChartColors(config), { notMerge: true }),
    ),
  );

  return (
    <div
      ref={wrapperRef}
      classList={{
        [props.class ?? '']: !!props.class,
        [style.container]: true,
        ...(props.classList ?? {}),
      }}
    >
      <div ref={chartRef} class={style.chart} />
    </div>
  );
};
