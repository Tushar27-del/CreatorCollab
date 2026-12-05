export const MAX_WORK_PRICE = 100000000

export function parseWorkPrice(value) {
  if (typeof value !== 'number' && typeof value !== 'string') return null
  if (typeof value === 'string' && !value.trim()) return null
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > MAX_WORK_PRICE) return null
  const rounded = Math.round(parsed)
  return rounded > 0 ? rounded : null
}

export function getWorkAgreementTotals(agreements) {
  return agreements.reduce((totals, agreement) => {
    totals.agreedTotal += agreement.agreedPrice || 0
    totals.plannedMin += agreement.minPrice
    totals.plannedMax += agreement.maxPrice
    if (['proposed', 'outside_range'].includes(agreement.status)) totals.offersToReview += 1
    return totals
  }, { agreedTotal: 0, plannedMin: 0, plannedMax: 0, offersToReview: 0 })
}
