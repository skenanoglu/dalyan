export type DayTime = 'sabah' | 'gunduz' | 'aksam' | 'gece';

export function dayTime(hour: number): DayTime {
  if (hour >= 5 && hour < 11) return 'sabah';
  if (hour >= 11 && hour < 17) return 'gunduz';
  if (hour >= 17 && hour < 21) return 'aksam';
  return 'gece';
}
