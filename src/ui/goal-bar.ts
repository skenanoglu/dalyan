import { money } from '../app/format';
import type { Goal } from '../app/reward';

/** Sıradaki alışverişe ne kadar kaldığını gösteren çubuk. */
export function goalBar(goal: Goal, balance: number): string {
  const ready = balance >= goal.price;
  const fill = Math.min(100, Math.round((balance / goal.price) * 100));
  return `
    <section class="goal ${ready ? 'ready' : ''}">
      <span class="goal-icon">${goal.icon}</span>
      <div class="goal-body">
        <p>${ready ? `<b>${goal.name}</b> alabilirsin! 🎉` : `<b>${goal.name}</b> için ${money(goal.price - balance)} kaldı`}</p>
        <div class="meter"><i style="width:${fill}%"></i></div>
      </div>
    </section>`;
}
