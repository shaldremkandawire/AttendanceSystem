import type { Plan } from '@/lib/domain/types'

/**
 * Single source of truth for provisional pricing. The API may return its own
 * catalogue through `listPlans()`; these values are the published defaults.
 */
export const TRIAL_DAYS = 30

export const DEFAULT_PLANS: Plan[] = [
  { id: 'micro', name: 'Micro', minEmployees: 1, maxEmployees: 3, monthlyPrice: 5_000 },
  { id: 'starter', name: 'Starter', minEmployees: 4, maxEmployees: 10, monthlyPrice: 12_500 },
  { id: 'growth', name: 'Growth', minEmployees: 11, maxEmployees: 25, monthlyPrice: 25_000 },
  { id: 'business', name: 'Business', minEmployees: 26, maxEmployees: 50, monthlyPrice: 45_000 },
  { id: 'enterprise', name: 'Enterprise', minEmployees: 51, maxEmployees: null, monthlyPrice: null },
]

export function formatMoney(amount: number): string {
  return `MK${amount.toLocaleString('en-GB')}`
}

export function formatPlanPrice(plan: Plan): string {
  return plan.monthlyPrice === null ? 'Custom pricing' : formatMoney(plan.monthlyPrice)
}

export function formatPlanRange(plan: Plan): string {
  return plan.maxEmployees === null
    ? `${plan.minEmployees}+ employees`
    : `${plan.minEmployees}–${plan.maxEmployees} employees`
}

export function planForHeadcount(plans: Plan[], headcount: number): Plan | undefined {
  return plans.find(
    (plan) =>
      headcount >= plan.minEmployees &&
      (plan.maxEmployees === null || headcount <= plan.maxEmployees),
  )
}
