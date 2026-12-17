import { ChartColumn } from 'lucide-react';
import { EmptyState } from './empty-state';
import { ProgressBar } from './ProgressBar';

const skills = [
  ['communicationClarity', 'Communication', 'var(--meter-purple)'],
  ['conceptUnderstanding', 'Technical ability', 'var(--meter-green)'],
  ['problemSolvingApproach', 'Problem solving', 'var(--meter-amber)'],
];

export function SkillBreakdown({ dimensions }) {
  const results = skills.filter(([key]) => Number.isFinite(dimensions?.[key]));
  if (!results.length) {
    return <EmptyState compact icon={ChartColumn} title="No skill scores yet" description="Complete a mock interview to see your skill breakdown." />;
  }
  return results.map(([key, name, color]) => (
    <div className="skill-meter" key={key}>
      <div>{name}<b>{dimensions[key]}%</b></div>
      <ProgressBar label={name} value={dimensions[key]} color={color} height={9} />
    </div>
  ));
}
