import mongoose from 'mongoose'

const deliverableSchema = new mongoose.Schema({
  project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
  submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['video', 'document', 'image', 'audio', 'link'], required: true },
  workType: { type: String, required: true, trim: true, maxlength: 60 },
  title: { type: String, required: true, trim: true, maxlength: 100 },
  description: { type: String, default: '', trim: true, maxlength: 1000 },
  fileUrl: { type: String, default: '' },
  fileUrls: { type: [String], default: [] },
  thumbnailUrl: { type: String, default: '' },
  originalFileName: { type: String, default: '' },
  originalFileNames: { type: [String], default: [] },
  mimeType: { type: String, default: '' },
  size: { type: Number, default: 0, min: 0 },
  linkUrl: { type: String, default: '' },
  status: { type: String, enum: ['submitted', 'approved', 'changes_requested'], default: 'submitted' },
  ownerFeedback: { type: String, default: '', maxlength: 1000 },
  storageIds: { type: [String], default: [] },
  storageResourceTypes: { type: [String], default: [] },
}, { timestamps: { createdAt: true, updatedAt: true } })

deliverableSchema.index({ project: 1, createdAt: -1 })
export default mongoose.model('Deliverable', deliverableSchema)
