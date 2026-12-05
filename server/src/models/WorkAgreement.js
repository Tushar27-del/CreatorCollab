import mongoose from 'mongoose'

const historySchema = new mongoose.Schema({
  action: { type: String, required: true },
  by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  price: { type: Number, default: null },
  at: { type: Date, default: Date.now },
}, { _id: false })

const workAgreementSchema = new mongoose.Schema({
  project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
  member: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  role: { type: String, required: true, trim: true, maxlength: 100 },
  minPrice: { type: Number, required: true, min: 1, max: 100000000 },
  maxPrice: { type: Number, required: true, min: 1, max: 100000000 },
  offerPrice: { type: Number, default: null, min: 1, max: 100000000 },
  agreedPrice: { type: Number, default: null, min: 1, max: 100000000 },
  currency: { type: String, default: 'INR', immutable: true },
  status: {
    type: String,
    enum: ['open', 'proposed', 'outside_range', 'agreed', 'declined'],
    default: 'open',
  },
  history: { type: [historySchema], default: [] },
}, { timestamps: true })

workAgreementSchema.index({ project: 1, member: 1 }, { unique: true })

workAgreementSchema.pre('validate', function validatePriceRange(next) {
  if (this.minPrice > 0 && this.maxPrice > 0 && this.minPrice > this.maxPrice) {
    this.invalidate('maxPrice', 'Maximum price must be greater than or equal to minimum price')
  }
  next()
})

const WorkAgreement = mongoose.model('WorkAgreement', workAgreementSchema)

export default WorkAgreement
