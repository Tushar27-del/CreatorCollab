import mongoose from 'mongoose'

const memberSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  role: { type: String, default: 'member' },
}, { _id: false })

const projectSchema = new mongoose.Schema(
  {
    title:         { type: String, required: true, trim: true },
    description:   { type: String, default: '' },
    goals:         { type: String, default: '' },
    requiredSkills:[{ type: String }],
    owner:         { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    members:       [memberSchema],
    visibility:    { type: String, enum: ['public', 'private'], default: 'public' },
    status:        { type: String, enum: ['open', 'in_progress', 'completed', 'archived'], default: 'open' },
    // Dashboard fields
    platform:      { type: String, enum: ['youtube', 'instagram', 'podcast', 'other'], default: 'other' },
    customPlatform:{ type: String, trim: true, maxlength: 50, default: '' },
    difficultyLevel:{ type: String, enum: ['beginner_friendly', 'intermediate', 'any_level'], default: 'any_level' },
    maxMembers:    { type: Number, default: 5 },
    duration:      { type: String, default: '' },
    coverImage:    { type: String, default: null },
  },
  { timestamps: true }
)

projectSchema.index({ requiredSkills: 1 })
projectSchema.index({ status: 1 })

export default mongoose.model('Project', projectSchema)
