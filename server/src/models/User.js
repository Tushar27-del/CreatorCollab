import mongoose from 'mongoose'

const taskChargeSchema = new mongoose.Schema(
  {
    taskName: { type: String, required: true, trim: true, maxlength: 60 },
    minCharge: { type: Number, min: 0 },
    maxCharge: { type: Number, min: 0 },
    charge: { type: Number, min: 0 },
    currency: { type: String, default: 'INR', trim: true, uppercase: true, minlength: 3, maxlength: 3 },
    unit: { type: String, enum: ['per task', 'per hour', 'per project'], default: 'per task' },
  },
  { _id: false }
)

const userSchema = new mongoose.Schema(
  {
    displayName: { type: String, required: true, trim: true },
    username:    { type: String, required: true, unique: true, trim: true, lowercase: true },
    email:       { type: String, required: true, unique: true, trim: true, lowercase: true },
    passwordHash:{ type: String, required: true },
    accessRole: { type: String, enum: ['user', 'admin'], default: 'user', index: true },
    status: { type: String, enum: ['active', 'suspended', 'deleted'], default: 'active', index: true },
    lastLoginAt: { type: Date, default: null },
    lastLogoutAt: { type: Date, default: null },
    passwordChangedAt: { type: Date, default: null },
    mustChangePassword: { type: Boolean, default: false },
    failedAttempts: { type: Number, default: 0, min: 0 },
    deletedAt: { type: Date, default: null },
    bio:         { type: String, default: '' },
    headline:    { type: String, default: '' },
    skills:      [{ type: String }],
    interests:   [{ type: String }],
    experienceLevel: { type: String, enum: ['beginner', 'intermediate', 'advanced'], default: 'beginner' },
    taskCharges: {
      type: [taskChargeSchema],
      default: [],
      validate: {
        validator: (charges) => {
          if (charges.some(({ taskName }) => typeof taskName !== 'string')) return false
          const names = charges.map(({ taskName }) => taskName.trim().toLocaleLowerCase())
          return new Set(names).size === names.length && charges.every(({ minCharge, maxCharge }) => (
            minCharge === undefined || maxCharge === undefined || minCharge <= maxCharge
          ))
        },
        message: 'Task charges must have unique tasks and a minimum no greater than the maximum',
      },
    },
    avatarUrl:   { type: String, default: null },
    portfolioLinks: [{ type: String }],
    profileVisibility: { type: String, enum: ['public', 'private'], default: 'public' },
    // Gamification (dashboard)
    role:             { type: String, default: 'Creator' },
    gamificationLevel:{ type: Number, default: 1 },
    xp:               { type: Number, default: 0 },
    xpToNext:         { type: Number, default: 500 },
    growthStep:       { type: Number, default: 1, min: 1, max: 6 },
    connections:      [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    openToWork:       { type: Boolean, default: false },
    hiring:           { type: Boolean, default: false },
    resumeUrl:        { type: String, default: null },
    resumeOriginalName: { type: String, default: null },
    isAdmin:          { type: Boolean, default: false },
    aiEnhanceMode: { type: String, enum: ['suggest', 'auto_apply', 'off'], default: 'suggest' },
    aiAssistedFields: { type: [String], default: [] },
    aiFieldEditedAt: { type: Map, of: Date, default: {} },
  },
  { timestamps: true }
)

userSchema.index({ skills: 1 })
userSchema.index({ experienceLevel: 1, profileVisibility: 1, status: 1 })
userSchema.index({ 'taskCharges.taskName': 1, 'taskCharges.minCharge': 1, 'taskCharges.maxCharge': 1 })

export default mongoose.model('User', userSchema)
