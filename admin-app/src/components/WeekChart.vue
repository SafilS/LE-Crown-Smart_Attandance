<script setup>
import { ref, onMounted, onBeforeUnmount, watch } from 'vue';
import {
  Chart,
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
} from 'chart.js';
import { DayStatus, dateKey } from '@shared';
import { useTheme } from '@shared-ui';

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip, Legend);

const props = defineProps({
  rows: { type: Array, required: true },
  from: { type: Date, required: true },
});

const { isDark } = useTheme();
const canvasEl = ref(null);
let chart = null;

function buildData() {
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(props.from);
    d.setDate(d.getDate() + i);
    return d;
  });
  const dayFmt = new Intl.DateTimeFormat('en-IN', { weekday: 'short' });
  const labels = days.map((d) => dayFmt.format(d));
  const onTime = [];
  const late = [];
  const absent = [];

  for (const d of days) {
    const key = dateKey(d);
    const dayRows = props.rows.filter((r) => r.dateKey === key);
    onTime.push(
      dayRows.filter((r) => r.eval.status === DayStatus.present || r.eval.status === DayStatus.inProgress).length,
    );
    late.push(
      dayRows.filter((r) => r.eval.status === DayStatus.late || r.eval.status === DayStatus.halfDay).length,
    );
    absent.push(dayRows.filter((r) => r.eval.status === DayStatus.absent).length);
  }

  return {
    labels,
    datasets: [
      { label: 'On time', data: onTime, backgroundColor: '#059669', borderRadius: 6, borderSkipped: false },
      { label: 'Late / Half day', data: late, backgroundColor: '#D97706', borderRadius: 6, borderSkipped: false },
      { label: 'Absent', data: absent, backgroundColor: '#E11D48', borderRadius: 6, borderSkipped: false },
    ],
  };
}

function getThemeColors() {
  return isDark.value
    ? { tick: '#9BA2AE', grid: 'rgba(255,255,255,0.08)', legend: '#C6CBD3', tipBg: '#F2F3F4', tipText: '#111315' }
    : { tick: '#555A63', grid: 'rgba(17,19,21,0.06)', legend: '#555A63', tipBg: '#111315', tipText: '#FFFFFF' };
}

function buildOptions() {
  const c = getThemeColors();
  return {
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      x: {
        stacked: true,
        grid: { display: false },
        border: { display: false },
        ticks: { color: c.tick, font: { family: '"Inter Variable", "Inter", sans-serif', size: 11.5, weight: '500' } },
      },
      y: {
        stacked: true,
        beginAtZero: true,
        border: { display: false },
        ticks: {
          stepSize: 1,
          precision: 0,
          color: c.tick,
          font: { family: '"Inter Variable", "Inter", sans-serif', size: 11.5 },
        },
        grid: { color: c.grid },
      },
    },
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          color: c.legend,
          boxWidth: 10,
          boxHeight: 10,
          usePointStyle: true,
          pointStyle: 'circle',
          padding: 16,
          font: { family: '"Inter Variable", "Inter", sans-serif', size: 12, weight: '500' },
        },
      },
      tooltip: {
        backgroundColor: c.tipBg,
        titleColor: c.tipText,
        bodyColor: c.tipText,
        padding: 10,
        cornerRadius: 10,
      },
    },
  };
}

onMounted(() => {
  chart = new Chart(canvasEl.value, {
    type: 'bar',
    data: buildData(),
    options: buildOptions(),
  });
});

watch(
  () => [props.rows, props.from],
  () => {
    if (!chart) return;
    chart.data = buildData();
    chart.update();
  },
  { deep: true },
);

watch(isDark, () => {
  if (!chart) return;
  chart.options = buildOptions();
  chart.update();
});

onBeforeUnmount(() => {
  chart?.destroy();
  chart = null;
});
</script>

<template>
  <div class="h-56 w-full relative">
    <canvas ref="canvasEl" aria-label="7-day attendance bar chart" role="img" />
  </div>
</template>
