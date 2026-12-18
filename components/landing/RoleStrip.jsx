import { PanelsTopLeft, Server, Layers3, ChartColumn, BrainCircuit, Cloud } from 'lucide-react';

const roles = [
  [PanelsTopLeft, 'Frontend'], [Server, 'Backend'], [Layers3, 'Full Stack'],
  [ChartColumn, 'Data Science'], [BrainCircuit, 'Machine Learning'], [Cloud, 'DevOps'],
];

export function RoleStrip() {
  return (
    <section className="role-strip" aria-labelledby="practice-roles">
      <div className="wrap">
        <h2 id="practice-roles">Practice for roles in</h2>
        <ul>
          {roles.map(([Icon, role]) => <li key={role}><Icon size={21} aria-hidden="true" />{role}</li>)}
        </ul>
      </div>
    </section>
  );
}
