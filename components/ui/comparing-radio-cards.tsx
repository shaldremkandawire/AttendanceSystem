'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowRightIcon } from '@heroicons/react/24/outline'

import type { Plan } from '@/lib/domain/types'
import { formatMoney, formatPlanPrice } from '@/lib/config/plans'

function employeeRange(plan: Plan) {
  return plan.maxEmployees === null
    ? `${plan.minEmployees}+ employees`
    : `${plan.minEmployees}\u2013${plan.maxEmployees} employees`
}

function priceDifference(plan: Plan, selected: Plan) {
  if (plan.id === selected.id) return null
  if (selected.monthlyPrice === null) return null
  if (plan.monthlyPrice === null) return 'Custom pricing'

  const difference = plan.monthlyPrice - selected.monthlyPrice
  if (difference === 0) return 'Same price'
  const sign = difference > 0 ? '+' : '-'
  return `${sign}${formatMoney(Math.abs(difference))} / month`
}

function employeeDifference(plan: Plan, selected: Plan) {
  if (plan.id === selected.id) return null
  if (plan.maxEmployees === null) return '51+ employee capacity'
  if (selected.maxEmployees === null) return `Up to ${plan.maxEmployees} employees`

  const difference = plan.maxEmployees - selected.maxEmployees
  if (difference === 0) return 'Same capacity'
  const sign = difference > 0 ? '+' : '-'
  return `${sign}${Math.abs(difference)} max employees`
}

export function ComparingRadioCards({ plans }: { plans: Plan[] }) {
  const [selectedId, setSelectedId] = useState(plans.find((plan) => plan.id === 'growth')?.id ?? plans[0]?.id ?? '')
  const selected = plans.find((plan) => plan.id === selectedId) ?? plans[0]

  if (!selected) return null

  return (
    <div className="pricing-picker">
      <div className="plan-picker" role="radiogroup" aria-label="Choose an attendance plan">
        {plans.map((plan) => {
          const isSelected = plan.id === selected.id
          const priceDelta = priceDifference(plan, selected)
          const employeeDelta = employeeDifference(plan, selected)

          return (
            <label className="plan-option" data-selected={isSelected} key={plan.id}>
              <input
                className="plan-radio-input"
                type="radio"
                name="nthawi-plan"
                value={plan.id}
                checked={isSelected}
                onChange={() => setSelectedId(plan.id)}
              />
              <span className="plan-option-heading">
                <span className="plan-radio-indicator" aria-hidden="true" />
                <span className="plan-name">{plan.name}</span>
                {isSelected && <span className="plan-selected-label">Selected</span>}
              </span>
              <span className="plan-price-line">
                <strong>{formatPlanPrice(plan)}</strong>
                {plan.monthlyPrice !== null && <span>/ month</span>}
              </span>
              <span className="plan-employee-range">{employeeRange(plan)}</span>
              {!isSelected && (priceDelta || employeeDelta) && (
                <span className="plan-differences" aria-label="Difference from selected plan">
                  {priceDelta && <span>{priceDelta}</span>}
                  {employeeDelta && <span>{employeeDelta}</span>}
                </span>
              )}
            </label>
          )
        })}
      </div>
      <div className="plan-picker-footer">
        <Link className="btn primary plan-register" href="/register">
          Register your organisation <ArrowRightIcon className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  )
}
