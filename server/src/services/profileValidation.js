const TASK_CHARGE_UNITS = ['per task', 'per hour', 'per project']

function invalidProfileValue(message) {
  const error = new Error(message)
  error.name = 'ProfileValidationError'
  return error
}

export function normalizeTaskCharges(value) {
  if (!Array.isArray(value) || value.length > 20) {
    throw invalidProfileValue('Task charges must be a list of no more than 20 tasks')
  }

  const seen = new Set()
  return value.map((entry) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw invalidProfileValue('Each task charge must include a task name and charge')
    }

    const taskName = typeof entry.taskName === 'string' ? entry.taskName.trim() : ''
    const minValue = entry.minCharge === undefined && entry.maxCharge === undefined
      ? entry.charge
      : entry.minCharge
    const maxValue = entry.minCharge === undefined && entry.maxCharge === undefined
      ? entry.charge
      : entry.maxCharge
    const parseCharge = (value) => {
      const text = typeof value === 'string' ? value.trim() : ''
      const valid = typeof value === 'number' || (text !== '' && /^\d+(?:\.\d+)?$/.test(text))
      return valid ? Number(value) : NaN
    }
    const minCharge = parseCharge(minValue)
    const maxCharge = parseCharge(maxValue)
    const unit = entry.unit === undefined ? 'per task' : entry.unit
    const currency = entry.currency === undefined ? 'INR' : entry.currency
    if (!taskName || taskName.length > 60) {
      throw invalidProfileValue('Task name is required and must be 60 characters or fewer')
    }
    if (!Number.isFinite(minCharge) || !Number.isFinite(maxCharge) || minCharge < 0 || maxCharge < 0) {
      throw invalidProfileValue('Minimum and maximum charges must be non-negative numbers')
    }
    if (minCharge > maxCharge) {
      throw invalidProfileValue('Minimum charge must be less than or equal to maximum charge')
    }
    if (!TASK_CHARGE_UNITS.includes(unit)) {
      throw invalidProfileValue('Choose a valid charge unit')
    }
    if (typeof currency !== 'string' || !/^[a-z]{3}$/i.test(currency.trim())) {
      throw invalidProfileValue('Currency must be a valid three-letter code')
    }

    const normalizedName = taskName.toLocaleLowerCase()
    if (seen.has(normalizedName)) throw invalidProfileValue('Task charges must not contain duplicate tasks')
    seen.add(normalizedName)
    return {
      taskName,
      minCharge,
      maxCharge,
      currency: currency.trim().toUpperCase(),
      unit,
    }
  })
}
