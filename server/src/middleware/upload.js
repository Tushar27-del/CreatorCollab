import multer from 'multer'

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const MAX_SIZE = 5 * 1024 * 1024 // 5 MB

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_SIZE },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_TYPES.includes(file.mimetype)) cb(null, true)
    else cb(new Error('Only JPEG, PNG, WebP, and GIF images are allowed'))
  },
})

// Video upload middleware
const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime']
const MAX_VIDEO_SIZE = 100 * 1024 * 1024 // 100 MB

export const uploadVideo = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_VIDEO_SIZE },
  fileFilter: (_req, file, cb) => {
    if (VIDEO_TYPES.includes(file.mimetype)) cb(null, true)
    else cb(new Error('Only MP4, WebM, OGG, and MOV videos are allowed'))
  },
})

const WORK_SAMPLE_TYPES = [
  ...VIDEO_TYPES,
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/jpeg',
  'image/png',
  'image/webp',
  'audio/mpeg',
  'audio/wav',
  'audio/x-wav',
]

const MIME_TYPES_BY_WORK_TYPE = {
  video: VIDEO_TYPES,
  document: ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  image: ['image/jpeg', 'image/png', 'image/webp'],
  audio: ['audio/mpeg', 'audio/wav', 'audio/x-wav'],
  link: [],
}
const SIZE_LIMITS_BY_WORK_TYPE = {
  video: MAX_VIDEO_SIZE,
  document: 10 * 1024 * 1024,
  image: 5 * 1024 * 1024,
  audio: 20 * 1024 * 1024,
  link: 1,
}

export const uploadWorkSample = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_VIDEO_SIZE },
  fileFilter: (_req, file, cb) => {
    if (WORK_SAMPLE_TYPES.includes(file.mimetype)) cb(null, true)
    else cb(new Error('Unsupported work sample file type'))
  },
})

export function uploadWorkSampleFile(req, res, next) {
  if (!req.is('multipart/form-data')) return next()
  const type = req.query.type
  if (type === undefined) {
    return uploadWorkSample.single('file')(req, res, (error) => {
      if (!error) return next()
      res.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ message: error.message || 'Invalid work sample upload' })
    })
  }
  if (!Object.hasOwn(MIME_TYPES_BY_WORK_TYPE, type)) {
    return res.status(400).json({ message: 'Specify the sample type before uploading files' })
  }
  const middleware = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: SIZE_LIMITS_BY_WORK_TYPE[type], files: 1 },
    fileFilter: (_request, file, callback) => {
      if (MIME_TYPES_BY_WORK_TYPE[type].includes(file.mimetype)) callback(null, true)
      else callback(new Error(`Unsupported file type for ${type}`))
    },
  }).single('file')
  middleware(req, res, (error) => {
    if (!error) return next()
    res.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ message: error.message || 'Invalid work sample upload' })
  })
}

export function uploadDeliverableFiles(req, res, next) {
  if (!req.is('multipart/form-data')) return next()
  const type = req.query.type
  if (!Object.hasOwn(MIME_TYPES_BY_WORK_TYPE, type)) {
    return res.status(400).json({ message: 'Specify the deliverable type before uploading files' })
  }
  const middleware = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: SIZE_LIMITS_BY_WORK_TYPE[type], files: type === 'image' ? 10 : 1 },
    fileFilter: (_request, file, callback) => {
      if (MIME_TYPES_BY_WORK_TYPE[type].includes(file.mimetype)) callback(null, true)
      else callback(new Error(`Unsupported file type for ${type}`))
    },
  }).array('files', type === 'image' ? 10 : 1)
  middleware(req, res, (error) => {
    if (!error) return next()
    res.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ message: error.message || 'Invalid deliverable upload' })
  })
}
