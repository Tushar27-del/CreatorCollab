import 'dotenv/config'
import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import { connectDB } from './config/db.js'
import User from './models/User.js'
import Project from './models/Project.js'
import { AiEnhancementRun, AiSuggestion, PortfolioItem, Task } from './models/index.js'
import WorkAgreement from './models/WorkAgreement.js'

async function seed() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Sample data seeding is disabled in production.')
  }
  const seedPassword = process.env.DEMO_SEED_PASSWORD
  if (!seedPassword?.trim()) {
    throw new Error('DEMO_SEED_PASSWORD is not set. Set it in server/.env before running the seed script.')
  }

  await connectDB()

  // Clear existing seed data
  const seedUserIds = await User.find({
    username: { $in: ['aadi_creator', 'riya_video_editor', 'karan_thumbnail', 'neha_researcher'] },
  }).distinct('_id')
  const seedProjectIds = await Project.find({
    title: { $in: ['Educational YouTube Series', 'Instagram Reels Campaign', 'Podcast Production'] },
  }).distinct('_id')
  await AiSuggestion.deleteMany({ user: { $in: seedUserIds } })
  await AiEnhancementRun.deleteMany({ user: { $in: seedUserIds } })
  await PortfolioItem.deleteMany({ owner: { $in: seedUserIds } })
  await WorkAgreement.deleteMany({ project: { $in: seedProjectIds } })
  await Task.deleteMany({ project: { $in: seedProjectIds } })
  await Project.deleteMany({ _id: { $in: seedProjectIds } })
  await User.deleteMany({ username: { $in: ['aadi_creator', 'riya_video_editor', 'karan_thumbnail', 'neha_researcher'] } })

  const passwordHash = await bcrypt.hash(seedPassword, 12)
  const aadi = await User.create({
    displayName: 'Aadi',
    username: 'aadi_creator',
    email: 'aadi@example.com',
    passwordHash,
    bio: 'i make videos and edit them. looking for people to work with.',
    skills: ['Video Editing', 'Research', 'Script Writing'],
    interests: ['YouTube', 'Podcasting', 'Education'],
    experienceLevel: 'intermediate',
    role: 'Creator',
    gamificationLevel: 2,
    xp: 250,
    xpToNext: 500,
    growthStep: 3,
  })

  const [riya, karan, neha] = await User.create([
    {
      displayName: 'Riya S.',
      username: 'riya_video_editor',
      email: 'riya@example.com',
      passwordHash,
      skills: ['Video Editing'],
    },
    {
      displayName: 'Karan M.',
      username: 'karan_thumbnail',
      email: 'karan@example.com',
      passwordHash,
      skills: ['Graphic Design', 'Thumbnail'],
    },
    {
      displayName: 'Neha P.',
      username: 'neha_researcher',
      email: 'neha@example.com',
      passwordHash,
      skills: ['Research'],
    },
  ])

  const [p1, p2, p3] = await Project.insertMany([
    {
      title: 'Educational YouTube Series',
      description: 'Looking for a video editor and researcher for a study-related YouTube channel.',
      requiredSkills: ['Video Editing', 'Research', 'Script Writing'],
      owner: aadi._id,
      members: [
        { user: aadi._id, role: 'owner' },
        { user: riya._id, role: 'member' },
        { user: karan._id, role: 'member' },
        { user: neha._id, role: 'member' },
      ],
      platform: 'youtube',
      difficultyLevel: 'beginner_friendly',
      maxMembers: 6,
      duration: '2 weeks',
      status: 'open',
      visibility: 'public',
    },
    {
      title: 'Instagram Reels Campaign',
      description: 'Need a designer and content writer for a brand collaboration campaign.',
      requiredSkills: ['Graphic Design', 'Content Writing', 'Social Media'],
      owner: aadi._id,
      members: [{ user: aadi._id, role: 'owner' }],
      platform: 'instagram',
      difficultyLevel: 'intermediate',
      maxMembers: 4,
      duration: '3 weeks',
      status: 'open',
      visibility: 'public',
    },
    {
      title: 'Podcast Production',
      description: 'Looking for an editor, researcher and a thumbnail designer for a talk show podcast.',
      requiredSkills: ['Audio Editing', 'Research', 'Thumbnail'],
      owner: aadi._id,
      members: [{ user: aadi._id, role: 'owner' }],
      platform: 'podcast',
      difficultyLevel: 'any_level',
      maxMembers: 5,
      duration: '1 month',
      status: 'in_progress',
      visibility: 'public',
    },
  ])

  const thinPortfolioItem = await PortfolioItem.create({
    owner: aadi._id,
    project: p1._id,
    title: 'Educational YouTube Series',
    description: 'Made videos.',
  })

  const today = new Date()
  const tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1)
  const sep22 = new Date('2024-09-22')

  await Task.insertMany([
    { project: p1._id, title: 'Create thumbnail for travel vlog', assignee: aadi._id, createdBy: aadi._id, priority: 'high', status: 'todo', dueDate: today },
    { project: p3._id, title: 'Edit episode 3', assignee: aadi._id, createdBy: aadi._id, priority: 'medium', status: 'in_progress', dueDate: tomorrow },
    { project: p1._id, title: 'Research competitors', assignee: aadi._id, createdBy: aadi._id, priority: 'low', status: 'todo', dueDate: sep22 },
  ])

  await WorkAgreement.insertMany([
    {
      project: p1._id,
      member: riya._id,
      role: 'Video editor',
      minPrice: 4000,
      maxPrice: 6000,
      offerPrice: 5000,
      agreedPrice: 5000,
      status: 'agreed',
      history: [
        { action: 'range_set', by: aadi._id },
        { action: 'offer_sent', by: riya._id, price: 5000 },
        { action: 'offer_agreed', by: aadi._id, price: 5000 },
      ],
    },
    {
      project: p1._id,
      member: karan._id,
      role: 'Thumbnail designer',
      minPrice: 1500,
      maxPrice: 2500,
      offerPrice: 2800,
      status: 'outside_range',
      history: [
        { action: 'range_set', by: aadi._id },
        { action: 'offer_sent', by: karan._id, price: 2800 },
      ],
    },
    {
      project: p1._id,
      member: neha._id,
      role: 'Researcher',
      minPrice: 2000,
      maxPrice: 3000,
      status: 'open',
      history: [{ action: 'range_set', by: aadi._id }],
    },
  ])

  await AiSuggestion.create({
    user: aadi._id,
    targetType: 'user',
    targetId: aadi._id,
    field: 'bio',
    originalValue: aadi.bio,
    suggestedValue: 'I make and edit videos, and I’m looking to collaborate with other creators.',
    status: 'pending',
    inputHash: 'seed-profile-enhancement-aadi-bio-v1',
    followUpQuestions: ['Which editing tools do you use?'],
  })
  await AiSuggestion.create({
    user: aadi._id,
    targetType: 'portfolioItem',
    targetId: thinPortfolioItem._id,
    field: 'description',
    originalValue: thinPortfolioItem.description,
    suggestedValue: 'I made videos for the Educational YouTube Series.',
    status: 'pending',
    inputHash: 'seed-profile-enhancement-aadi-portfolio-description-v1',
  })

  console.log('Seed complete. Login: aadi@example.com / password123 (seeded collaborators share password123)')
  await mongoose.disconnect()
}

seed().catch((err) => { console.error(err); process.exit(1) })
