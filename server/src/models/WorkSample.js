import mongoose from 'mongoose'

const workSampleSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, default: '', trim: true, maxlength: 1000 },
    taskType: { type: String, required: true, trim: true, maxlength: 60 },
    sampleType: { type: String, enum: ['video', 'document', 'image', 'audio', 'link'], required: true },
    toolsUsed: { type: String, default: '', trim: true, maxlength: 200 },
    fileUrl: { type: String, required: true, maxlength: 2048 },
    thumbnailUrl: { type: String, default: '', maxlength: 2048 },
    originalFileName: { type: String, default: '', maxlength: 255 },
    mimeType: { type: String, default: '', maxlength: 100 },
    size: { type: Number, default: 0, min: 0 },
    isPublic: { type: Boolean, default: true },
    storageId: { type: String, default: '' },
    storageResourceType: { type: String, enum: ['image', 'video', 'raw', ''], default: '' },
    slot: { type: Number, required: true, min: 0, max: 9 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
)

workSampleSchema.index({ owner: 1, slot: 1 }, { unique: true })
workSampleSchema.index({ owner: 1, isPublic: 1, createdAt: -1 })

export default mongoose.model('WorkSample', workSampleSchema)
