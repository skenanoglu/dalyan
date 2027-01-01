import type { GearItem } from '../app/loadout';

const pill = (content: string): string => `<span class="stat-pill">${content}</span>`;

/** `current` verilirse her değerin takılı parçaya göre artıp azaldığı da gösterilir. */
export function statPills(item: GearItem, current: GearItem | null = null): string {
  const pills = item.stats.map((s, i) => {
    const diff = s.value - (current?.stats[i].value ?? s.value);
    const trend = diff > 0 ? '<em class="up">▲</em>' : diff < 0 ? '<em class="down">▼</em>' : '';
    return pill(`${s.label} <b>${s.format(s.value)}</b>${trend}`);
  });
  if (item.sharkReady) pills.push(pill('🦈 Köpekbalığına hazır'));
  return `<span class="stat-pills">${pills.join('')}</span>`;
}
