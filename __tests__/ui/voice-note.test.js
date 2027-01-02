import { bars } from '@/components/ui/VoiceNote';

test('the bars follow the loudness, whatever the length of the recording', () => {
  for (const length of [0, 1, 20, 48, 3000]) {
    const heights = bars(Array.from({ length }, (_, i) => i / length / 2));
    expect(heights).toHaveLength(48);
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(0.08);
    expect(Math.max(...heights)).toBeLessThanOrEqual(1);
  }
  const heights = bars([...Array(480).fill(0.05), ...Array(480).fill(0.2)]); // quiet, then four times as loud
  expect([heights[0], heights[47]]).toEqual([0.25, 1]);
});
