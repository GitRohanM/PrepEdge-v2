import { applicationSteps } from '@/lib/hiring/hiring';

const done = application => applicationSteps(application).filter(step => step.done).map(step => step.stage);

test('an open application shows all five steps, done up to where it is', () => {
  expect(applicationSteps({ status: 'applied', stagesReached: [] }).map(step => step.stage)).toEqual(['applied', 'reviewed', 'shortlisted', 'interviewed', 'hired']);
  expect(done({ status: 'applied' })).toEqual(['applied']);
  expect(done({ status: 'shortlisted', stagesReached: ['applied', 'shortlisted'] })).toEqual(['applied', 'reviewed', 'shortlisted']); // it jumped over one
  expect(done({ status: 'reviewed', stagesReached: ['applied', 'interviewed', 'rejected', 'reviewed'] })).toEqual(['applied', 'reviewed']); // moved back
  expect(done({ status: 'hired' })).toHaveLength(5);
});

test('a rejection comes after the steps that were reached, and nothing is left open', () => {
  expect(applicationSteps({ status: 'rejected', stagesReached: ['applied', 'shortlisted', 'rejected'] })).toEqual(
    ['applied', 'reviewed', 'shortlisted', 'rejected'].map(stage => ({ stage, done: true })));
  expect(done({ status: 'rejected' })).toEqual(['applied', 'rejected']); // rows from before the stages were saved
});
