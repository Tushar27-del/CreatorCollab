import mongoose from 'mongoose'

// Task
const taskSchema = new mongoose.Schema(
  {
    project:    { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    title:      { type: String, required: true, trim: true },
    description:{ type: String, default: '' },
    assignee:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    createdBy:  { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    priority:   { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    status:     { type: String, enum: ['todo', 'in_progress', 'in_review', 'done'], default: 'todo' },
    dueDate:    { type: Date, default: null },
  },
  { timestamps: true }
)
taskSchema.index({ project: 1, assignee: 1 })
taskSchema.index({ createdBy: 1, createdAt: -1 })
export const Task = mongoose.model('Task', taskSchema)

// Video
const videoSchema = new mongoose.Schema(
  {
    project:    { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    title:      { type: String, required: true, trim: true },
    description:{ type: String, default: '' },
    uploader:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    cloudinaryId: { type: String, required: true },
    videoUrl:   { type: String, required: true },
    thumbnailUrl: { type: String, default: '' },
    duration:   { type: Number, default: 0 },
    fileSize:   { type: Number, default: 0 },
    mimeType:   { type: String, default: 'video/mp4' },
    workType:   { type: String, default: 'Video Editing' },
    status:     { type: String, enum: ['submitted', 'approved', 'changes_requested'], default: 'submitted' },
    ownerFeedback: { type: String, default: '', maxlength: 1000 },
  },
  { timestamps: true }
)
videoSchema.index({ project: 1, createdAt: -1 })
export const Video = mongoose.model('Video', videoSchema)

// Message
const messageSchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    sender:  { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    content: { type: String, required: true, trim: true },
  },
  { timestamps: true }
)
messageSchema.index({ project: 1, createdAt: -1 })
export const Message = mongoose.model('Message', messageSchema)

// CollaborationRequest
const requestSchema = new mongoose.Schema(
  {
    project:   { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    sender:    { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    message:   { type: String, default: '' },
    type:      { type: String, enum: ['join_request', 'invitation'], default: 'join_request' },
    status:    { type: String, enum: ['pending', 'accepted', 'rejected', 'cancelled'], default: 'pending' },
  },
  { timestamps: true }
)
// Prevent duplicate pending requests
requestSchema.index({ project: 1, sender: 1, recipient: 1, status: 1 })
export const CollaborationRequest = mongoose.model('CollaborationRequest', requestSchema)

// Feedback
const feedbackSchema = new mongoose.Schema(
  {
    project:   { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    author:    { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    rating:    { type: Number, required: true, min: 1, max: 5 },
    comment:   { type: String, default: '' },
    isHidden: { type: Boolean, default: false, index: true },
    moderationReason: { type: String, default: '' },
    moderatedBy: { type: String, default: null },
    moderatedAt: { type: Date, default: null },
  },
  { timestamps: true }
)
feedbackSchema.index({ project: 1, author: 1, recipient: 1 }, { unique: true })
export const Feedback = mongoose.model('Feedback', feedbackSchema)

// PortfolioItem
const portfolioSchema = new mongoose.Schema(
  {
    owner:              { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title:              { type: String, required: true, trim: true },
    description:        { type: String, default: '' },
    roleOrContribution: { type: String, default: '' },
    summary:            { type: String, default: '' },
    tags:               [{ type: String }],
    aiAssistedFields:   { type: [String], default: [] },
    aiFieldEditedAt:    { type: Map, of: Date, default: {} },
    project:            { type: mongoose.Schema.Types.ObjectId, ref: 'Project', default: null },
    externalUrl:        { type: String, default: '' },
    mediaUrls:          [{ type: String }],
    visibility:         { type: String, enum: ['public', 'private'], default: 'public' },
  },
  { timestamps: true }
)
export const PortfolioItem = mongoose.model('PortfolioItem', portfolioSchema)

const aiSuggestionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  targetType: { type: String, enum: ['user', 'portfolioItem'], required: true },
  targetId: { type: mongoose.Schema.Types.ObjectId, required: true },
  field: { type: String, required: true },
  originalValue: { type: mongoose.Schema.Types.Mixed, default: null },
  suggestedValue: { type: mongoose.Schema.Types.Mixed, required: true },
  status: {
    type: String,
    enum: ['pending', 'accepted', 'auto_applied', 'dismissed', 'reverted'],
    default: 'pending',
  },
  inputHash: { type: String, required: true },
  followUpQuestions: [{ type: String, maxlength: 160 }],
  validationFailed: { type: Boolean, default: false },
  resolvedAt: { type: Date, default: null },
}, { timestamps: { createdAt: true, updatedAt: false } })
aiSuggestionSchema.index({ user: 1, status: 1 })
aiSuggestionSchema.index({ user: 1, targetId: 1, field: 1 })
export const AiSuggestion = mongoose.model('AiSuggestion', aiSuggestionSchema)

const aiEnhancementRunSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  status: { type: String, enum: ['queued', 'completed', 'failed'], required: true },
  inputHash: { type: String, required: true },
}, { timestamps: true })
aiEnhancementRunSchema.index({ user: 1, createdAt: -1 })
aiEnhancementRunSchema.index({ user: 1, inputHash: 1 })
export const AiEnhancementRun = mongoose.model('AiEnhancementRun', aiEnhancementRunSchema)

const sessionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  jti: { type: String, required: true, unique: true },
  createdAt: { type: Date, default: Date.now },
  lastSeenAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true },
  revokedAt: { type: Date, default: null },
  revokedReason: { type: String, default: '' },
  userAgent: { type: String, default: '', maxlength: 300 },
  ipTruncated: { type: String, default: '', maxlength: 64 },
})
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })
sessionSchema.index({ user: 1, revokedAt: 1, expiresAt: 1 })
export const Session = mongoose.model('Session', sessionSchema)

const loginEventSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  identifierMasked: { type: String, default: '' },
  type: {
    type: String,
    enum: [
      'login', 'logout', 'failed_login', 'forced_logout', 'password_reset',
      'user_created', 'user_deleted', 'user_suspended', 'user_activated',
    ],
    required: true,
  },
  reason: { type: String, default: '' },
  at: { type: Date, default: Date.now },
  ipTruncated: { type: String, default: '', maxlength: 64 },
  userAgent: { type: String, default: '', maxlength: 300 },
  legacyKey: { type: String, default: undefined },
})
const loginEventRetentionDays = Math.max(1, Number.parseInt(process.env.LOGIN_EVENT_RETENTION_DAYS || '90', 10) || 90)
loginEventSchema.index({ at: 1 }, { expireAfterSeconds: loginEventRetentionDays * 86400 })
loginEventSchema.index({ user: 1, at: -1 })
loginEventSchema.index({ type: 1, at: -1 })
loginEventSchema.index({ legacyKey: 1 }, { unique: true, sparse: true })
export const LoginEvent = mongoose.model('LoginEvent', loginEventSchema)

const adminAuditLogSchema = new mongoose.Schema({
  admin: { type: String, required: true, maxlength: 100 },
  action: { type: String, required: true, maxlength: 80 },
  targetUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  details: { type: mongoose.Schema.Types.Mixed, default: {} },
  at: { type: Date, default: Date.now },
})
adminAuditLogSchema.index({ at: -1 })
adminAuditLogSchema.index({ targetUser: 1, at: -1 })
export const AdminAuditLog = mongoose.model('AdminAuditLog', adminAuditLogSchema)

// Notification
const notificationSchema = new mongoose.Schema(
  {
    recipient:         { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type:              { type: String, required: true },
    title:             { type: String, required: true },
    body:              { type: String, default: '' },
    relatedEntityType: { type: String, default: null },
    relatedEntityId:   { type: mongoose.Schema.Types.ObjectId, default: null },
    readAt:            { type: Date, default: null },
  },
  { timestamps: true }
)
notificationSchema.index({ recipient: 1, readAt: 1 })
export const Notification = mongoose.model('Notification', notificationSchema)
