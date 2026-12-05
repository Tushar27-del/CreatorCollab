// Mock data — same shape as API responses.
// Replace data source with API calls once backend is connected.

export const mockDashboardSummary = {
  greetingName: 'Aadi',
  stats: {
    projects: 4,
    tasksAssigned: 12,
    peopleConnected: 28,
    portfolioProjects: 6,
  },
  level: 2,
  xp: 250,
  xpToNext: 500,
  growthStep: 3,
}

export const mockRecommendedProjects = [
  {
    _id: '1',
    title: 'Educational YouTube Series',
    description: 'Looking for a video editor and researcher for a study-related YouTube channel.',
    platform: 'youtube',
    difficultyLevel: 'beginner_friendly',
    requiredSkills: ['Video Editing', 'Research', 'Script Writing'],
    members: 4,
    maxMembers: 6,
    duration: '2 weeks',
    coverImage: null,
  },
  {
    _id: '2',
    title: 'Instagram Reels Campaign',
    description: 'Need a designer and content writer for a brand collaboration campaign.',
    platform: 'instagram',
    difficultyLevel: 'intermediate',
    requiredSkills: ['Graphic Design', 'Content Writing', 'Social Media'],
    members: 2,
    maxMembers: 4,
    duration: '3 weeks',
    coverImage: null,
  },
  {
    _id: '3',
    title: 'Podcast Production',
    description: 'Looking for an editor, researcher and a thumbnail designer for a talk show podcast.',
    platform: 'podcast',
    difficultyLevel: 'any_level',
    requiredSkills: ['Audio Editing', 'Research', 'Thumbnail'],
    members: 3,
    maxMembers: 5,
    duration: '1 month',
    coverImage: null,
  },
]

export const mockUpcomingTasks = [
  {
    _id: 't1',
    title: 'Create thumbnail for travel vlog',
    dueLabel: 'Today',
    priority: 'high',
  },
  {
    _id: 't2',
    title: 'Edit episode 3',
    dueLabel: 'Tomorrow',
    priority: 'medium',
  },
  {
    _id: 't3',
    title: 'Research competitors',
    dueLabel: '22 Sep',
    priority: 'low',
  },
]

export const mockNotificationCount = { count: 2 }
export const mockUnreadMessageCount = { count: 3 }

export const mockUser = {
  _id: 'u1',
  displayName: 'Aadi',
  username: 'aadi_creator',
  role: 'Creator',
  gamificationLevel: 2,
  xp: 250,
  xpToNext: 500,
  growthStep: 3,
  avatarUrl: null,
}
