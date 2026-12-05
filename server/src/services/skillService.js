/**
 * Skill Intelligence Service
 * Centralised taxonomy: canonical skills, aliases, and related skills.
 * Skills are still stored as plain strings on User/Project — no migration needed.
 */

// Each entry: { canonical, aliases, related }
const TAXONOMY = [
  { canonical: 'Video Editing',      aliases: ['Video Editor', 'Video Editing Specialist', 'Video Production', 'Video Post-Production'], related: ['Motion Graphics', 'Color Grading', 'Short-Form Video Production'] },
  { canonical: 'Graphic Design',     aliases: ['Graphic Designer', 'Visual Designer', 'Visual Design'],                                  related: ['UI/UX Design', 'Illustration', 'Brand Design'] },
  { canonical: 'Content Writing',    aliases: ['Content Writer', 'Blog Writer', 'Copywriter', 'Copy Writing'],                           related: ['Script Writing', 'SEO Writing', 'Technical Writing'] },
  { canonical: 'Web Development',    aliases: ['Web Developer', 'Website Developer', 'Frontend Developer', 'Backend Developer', 'Full Stack Developer'], related: ['UI/UX Design', 'React Developer', 'Node.js Developer'] },
  { canonical: 'Photography',        aliases: ['Photographer'],                                                                           related: ['Photo Editing', 'Videography'] },
  { canonical: 'Animation',          aliases: ['Animator', '2D Animation', '3D Animation'],                                              related: ['Motion Graphics', 'Blender 3D Modeling'] },
  { canonical: 'Data Analysis',      aliases: ['Data Analyst', 'Data Analytics'],                                                        related: ['Data Science', 'Data Visualization'] },
  { canonical: 'UI/UX Design',       aliases: ['UI/UX Designer', 'UX Designer', 'UI Designer', 'Product Designer'],                     related: ['Graphic Design', 'Web Development', 'Figma'] },
  { canonical: 'Script Writing',     aliases: ['Scriptwriter', 'Screenwriter'],                                                          related: ['Content Writing', 'Storytelling'] },
  { canonical: 'Audio Editing',      aliases: ['Audio Editor', 'Sound Designer', 'Podcast Editor'],                                      related: ['Music Production', 'Voice Over'] },
  { canonical: 'Social Media',       aliases: ['Social Media Manager', 'Social Media Marketing', 'Community Manager'],                   related: ['Content Writing', 'Graphic Design'] },
  { canonical: 'Motion Graphics',    aliases: ['Motion Designer', 'Motion Graphics Designer'],                                           related: ['Video Editing', 'Animation'] },
  { canonical: 'Photography',        aliases: ['Photographer', 'Product Photographer'],                                                  related: ['Photo Editing', 'Videography'] },
  { canonical: 'Illustration',       aliases: ['Illustrator', 'Digital Artist'],                                                         related: ['Graphic Design', 'Animation'] },
  { canonical: 'Music Production',   aliases: ['Music Producer', 'Beat Maker', 'Composer'],                                              related: ['Audio Editing'] },
  { canonical: 'Research',           aliases: ['Researcher', 'Market Researcher'],                                                       related: ['Data Analysis', 'Content Writing'] },
  { canonical: 'SEO',                aliases: ['SEO Specialist', 'SEO Expert', 'Search Engine Optimization'],                            related: ['Content Writing', 'Web Development'] },
  { canonical: 'Videography',        aliases: ['Videographer', 'Cinematographer'],                                                       related: ['Video Editing', 'Photography'] },
]

// Build lookup maps once at startup
const _canonicalMap = new Map()   // any form → canonical
const _aliasMap     = new Map()   // canonical → all aliases (including itself)

for (const entry of TAXONOMY) {
  const c = entry.canonical.toLowerCase()
  _canonicalMap.set(c, entry.canonical)
  const allForms = [entry.canonical, ...entry.aliases]
  for (const alias of allForms) {
    _canonicalMap.set(alias.toLowerCase(), entry.canonical)
  }
  _aliasMap.set(entry.canonical, allForms)
}

/**
 * Resolve any skill string to its canonical form.
 * Returns the original string if no mapping exists (custom skill).
 */
export function toCanonical(skill) {
  if (!skill || typeof skill !== 'string') return skill
  return _canonicalMap.get(skill.trim().toLowerCase()) || skill.trim()
}

export function relatedSkillsFor(skill) {
  if (!skill || typeof skill !== 'string') return []
  const canonical = toCanonical(skill)
  return TAXONOMY.find((entry) => entry.canonical === canonical)?.related || []
}

/**
 * Given a search term, return all skill strings that should match it.
 * Used to build $in queries that cover aliases.
 */
export function expandToAliases(skill) {
  if (!skill || typeof skill !== 'string') return [skill]
  const canonical = toCanonical(skill)
  const entry = TAXONOMY.find((e) => e.canonical === canonical)
  if (!entry) return [skill, canonical]
  return [...new Set([skill, canonical, ...entry.aliases])]
}

/**
 * Expand an array of skills (e.g. from a project's requiredSkills)
 * into all alias forms for matching against user profiles.
 */
export function expandSkillList(skills = []) {
  const result = new Set()
  for (const s of skills) {
    for (const alias of expandToAliases(s)) result.add(alias)
  }
  return [...result]
}

/**
 * Validate and normalise a skill string for storage.
 * Returns { ok, canonical, display, error }
 */
export function validateSkill(raw) {
  if (!raw || typeof raw !== 'string') return { ok: false, error: 'Skill must be a non-empty string' }
  const trimmed = raw.trim()
  if (trimmed.length < 2)  return { ok: false, error: 'Skill must be at least 2 characters' }
  if (trimmed.length > 60) return { ok: false, error: 'Skill must be 60 characters or fewer' }
  if (!/^[\w\s\/\.\-\+\#]+$/i.test(trimmed)) return { ok: false, error: 'Skill contains invalid characters' }
  return { ok: true, canonical: toCanonical(trimmed), display: trimmed }
}

/**
 * Check whether two skill strings are equivalent (same canonical form).
 */
export function areEquivalent(a, b) {
  return toCanonical(a) === toCanonical(b)
}

/**
 * Deduplicate a skill list by canonical form, preserving first occurrence display label.
 */
export function deduplicateSkills(skills = []) {
  const seen = new Set()
  return skills.filter((s) => {
    const c = toCanonical(s).toLowerCase()
    if (seen.has(c)) return false
    seen.add(c)
    return true
  })
}

/**
 * Return all known canonical skill names (for autocomplete suggestions).
 */
export function allCanonicalSkills() {
  return TAXONOMY.map((e) => e.canonical)
}

/**
 * Search canonical skills and aliases by prefix/substring.
 */
export function searchSkills(query = '', limit = 10) {
  if (!query.trim()) return allCanonicalSkills().slice(0, limit)
  const q = query.trim().toLowerCase()
  const matches = new Set()
  for (const entry of TAXONOMY) {
    const allForms = [entry.canonical, ...entry.aliases]
    if (allForms.some((f) => f.toLowerCase().includes(q))) {
      matches.add(entry.canonical)
    }
  }
  return [...matches].slice(0, limit)
}
