import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
  type ChartOptions,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import {
  MUSCLE_COLORS,
  formatNumberPtBr,
  type MuscleGroupMetric,
} from '@volumetric/shared';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

export type ChartMetric = 'sets' | 'reps' | 'tonnage';

interface MuscleVolumeChartProps {
  muscleGroups: MuscleGroupMetric[];
  metric: ChartMetric;
}

export function MuscleVolumeChart({ muscleGroups, metric }: MuscleVolumeChartProps) {
  const unitLabel =
    metric === 'sets' ? 'Séries' : metric === 'reps' ? 'Repetições' : 'Tonelagem (kg)';

  const data = {
    labels: muscleGroups.map((g) => g.muscleGroup),
    datasets: [
      {
        label: unitLabel,
        data: muscleGroups.map((g) =>
          metric === 'sets' ? g.sets : metric === 'reps' ? g.reps : g.tonnage,
        ),
        backgroundColor: muscleGroups.map(
          (g) => MUSCLE_COLORS[g.muscleGroup] || '#4f46e5',
        ),
        borderRadius: 8,
        maxBarThickness: 38,
      },
    ],
  };

  const options: ChartOptions<'bar'> = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (context) =>
            ` ${formatNumberPtBr(Number(context.raw))} ${
              metric === 'tonnage' ? 'kg' : unitLabel.toLowerCase()
            }`,
        },
      },
    },
    scales: {
      x: {
        beginAtZero: true,
        grid: { color: '#f1f5f9' },
        ticks: { font: { family: 'Inter', size: 11 } },
      },
      y: {
        grid: { display: false },
        ticks: { font: { family: 'Inter', size: 12, weight: 600 }, color: '#334155' },
      },
    },
  };

  return (
    <div className="relative flex-1 min-h-[260px]" data-testid="muscle-volume-chart">
      <Bar data={data} options={options} />
    </div>
  );
}
