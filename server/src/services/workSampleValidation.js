const MAX_SIZES = {
  video: 100 * 1024 * 1024,
  document: 10 * 1024 * 1024,
  image: 5 * 1024 * 1024,
  audio: 20 * 1024 * 1024,
}

const MIME_TYPES = {
  video: ['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime'],
  document: ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  image: ['image/jpeg', 'image/png', 'image/webp'],
  audio: ['audio/mpeg', 'audio/wav', 'audio/x-wav'],
}

function hasSignature(buffer, mimeType) {
  if (!Buffer.isBuffer(buffer)) return false
  if (mimeType === 'application/pdf') return buffer.subarray(0, 5).toString() === '%PDF-'
  if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    return buffer.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04])) &&
      buffer.includes(Buffer.from('[Content_Types].xml')) &&
      buffer.includes(Buffer.from('word/document.xml'))
  }
  if (mimeType === 'image/png') return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  if (mimeType === 'image/jpeg') return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer.at(-2) === 0xff && buffer.at(-1) === 0xd9
  if (mimeType === 'image/webp') return buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP'
  if (mimeType === 'video/webm') return buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))
  if (mimeType === 'video/ogg') return buffer.subarray(0, 4).toString() === 'OggS'
  if (mimeType === 'video/mp4' || mimeType === 'video/quicktime') {
    return buffer.subarray(4, 8).toString() === 'ftyp'
  }
  if (mimeType === 'audio/mpeg') {
    return buffer.subarray(0, 3).toString() === 'ID3' ||
      (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0)
  }
  if (mimeType === 'audio/wav' || mimeType === 'audio/x-wav') {
    return buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WAVE'
  }
  return false
}

export function validateWorkSampleFile(sampleType, file) {
  if (!Object.hasOwn(MAX_SIZES, sampleType)) {
    throw new Error('Choose a supported sample type')
  }
  if (!file || !Buffer.isBuffer(file.buffer)) throw new Error('A sample file is required')
  if (!MIME_TYPES[sampleType].includes(file.mimetype)) {
    throw new Error(`The selected file type does not match ${sampleType}`)
  }
  if (file.size <= 0 || file.size > MAX_SIZES[sampleType]) {
    throw new Error(`${sampleType} files must be no larger than ${Math.floor(MAX_SIZES[sampleType] / 1024 / 1024)} MB`)
  }
  if (!hasSignature(file.buffer, file.mimetype)) {
    throw new Error('The uploaded file contents do not match the selected file type')
  }
  return true
}

export function validateWorkSampleFields({ title, description = '', taskType, workType, sampleType, isPublic, toolsUsed = '' }) {
  if (typeof title !== 'string' || !title.trim() || title.trim().length > 100) {
    throw new Error('Title is required and must be 100 characters or fewer')
  }
  if (typeof description !== 'string' || description.trim().length > 1000) {
    throw new Error('Description must be 1000 characters or fewer')
  }
  const resolvedTaskType = typeof workType === 'string' ? workType : taskType
  if (typeof resolvedTaskType !== 'string' || !resolvedTaskType.trim() || resolvedTaskType.trim().length > 60) {
    throw new Error('Task type is required and must be 60 characters or fewer')
  }
  if (!['video', 'document', 'image', 'audio', 'link'].includes(sampleType)) {
    throw new Error('Choose a supported sample type')
  }
  if (isPublic !== undefined && !['true', 'false', true, false].includes(isPublic)) {
    throw new Error('isPublic must be true or false')
  }
  if (typeof toolsUsed !== 'string' || toolsUsed.trim().length > 200) {
    throw new Error('Tools used must be 200 characters or fewer')
  }
  return {
    title: title.trim(),
    description: description.trim(),
    taskType: resolvedTaskType.trim(),
    sampleType,
    toolsUsed: toolsUsed.trim(),
    isPublic: isPublic === undefined ? true : isPublic === true || isPublic === 'true',
  }
}

export function validateExternalSampleUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) {
    throw new Error('Enter a valid external sample URL')
  }
  let url
  try {
    url = new URL(value)
  } catch {
    throw new Error('Enter a valid external sample URL')
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('Use a valid HTTP or HTTPS link')
  }
  return url.toString()
}

export function getWorkSampleFileLimit(sampleType) {
  return MAX_SIZES[sampleType]
}
