// Lightweight validators — no external library needed for MVP

export function validateRegister(body) {
  const errors = []
  if (!body.displayName?.trim()) errors.push('Display name is required')
  if (!body.username?.trim()) errors.push('Username is required')
  if (!/^[a-z0-9_]{3,30}$/.test(body.username)) errors.push('Username must be 3–30 chars: letters, numbers, underscores')
  if (!body.email?.trim()) errors.push('Email is required')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) errors.push('Invalid email format')
  if (!body.password) errors.push('Password is required')
  if (body.password?.length < 8) errors.push('Password must be at least 8 characters')
  return errors
}

export function validateLogin(body) {
  const errors = []
  if (!body.email?.trim()) errors.push('Email is required')
  if (!body.password) errors.push('Password is required')
  return errors
}

// Middleware factory
export function validate(validatorFn) {
  return (req, res, next) => {
    const errors = validatorFn(req.body)
    if (errors.length > 0) return res.status(400).json({ message: errors[0], errors })
    next()
  }
}
