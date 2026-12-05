/**
 * Skill Service Tests
 * Run with: node --test tests/skill.test.js
 * No server required — pure unit tests.
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  toCanonical,
  expandToAliases,
  expandSkillList,
  validateSkill,
  areEquivalent,
  deduplicateSkills,
  searchSkills,
} from '../src/services/skillService.js'

describe('toCanonical', () => {
  it('returns canonical for exact canonical', () => {
    assert.equal(toCanonical('Video Editing'), 'Video Editing')
  })
  it('resolves alias to canonical', () => {
    assert.equal(toCanonical('Video Editor'), 'Video Editing')
  })
  it('resolves alias case-insensitively', () => {
    assert.equal(toCanonical('video editor'), 'Video Editing')
  })
  it('returns original for unknown custom skill', () => {
    assert.equal(toCanonical('Prompt Engineering'), 'Prompt Engineering')
  })
  it('resolves Graphic Designer to Graphic Design', () => {
    assert.equal(toCanonical('Graphic Designer'), 'Graphic Design')
  })
  it('resolves UI/UX Designer to UI/UX Design', () => {
    assert.equal(toCanonical('UI/UX Designer'), 'UI/UX Design')
  })
  it('resolves Data Analyst to Data Analysis', () => {
    assert.equal(toCanonical('Data Analyst'), 'Data Analysis')
  })
})

describe('expandToAliases', () => {
  it('expands Video Editing to include Video Editor', () => {
    const aliases = expandToAliases('Video Editing')
    assert.ok(aliases.includes('Video Editor'), 'Should include Video Editor')
    assert.ok(aliases.includes('Video Editing'), 'Should include Video Editing')
  })
  it('expands alias to full alias set', () => {
    const aliases = expandToAliases('Video Editor')
    assert.ok(aliases.includes('Video Editing'))
    assert.ok(aliases.includes('Video Editing Specialist'))
  })
  it('returns at least the original for unknown skill', () => {
    const aliases = expandToAliases('Prompt Engineering')
    assert.ok(aliases.includes('Prompt Engineering'))
  })
})

describe('expandSkillList', () => {
  it('expands multiple skills and deduplicates', () => {
    const result = expandSkillList(['Video Editing', 'Graphic Design'])
    assert.ok(result.includes('Video Editor'))
    assert.ok(result.includes('Graphic Designer'))
  })
})

describe('validateSkill', () => {
  it('accepts a valid skill', () => {
    const r = validateSkill('Motion Graphics')
    assert.equal(r.ok, true)
    assert.equal(r.display, 'Motion Graphics')
  })
  it('rejects empty string', () => {
    assert.equal(validateSkill('').ok, false)
  })
  it('rejects single character', () => {
    assert.equal(validateSkill('A').ok, false)
  })
  it('rejects skill over 60 chars', () => {
    assert.equal(validateSkill('A'.repeat(61)).ok, false)
  })
  it('rejects skill with invalid characters', () => {
    assert.equal(validateSkill('Skill<script>').ok, false)
  })
  it('accepts skill with slash (UI/UX)', () => {
    assert.equal(validateSkill('UI/UX Design').ok, true)
  })
  it('resolves alias to canonical in result', () => {
    const r = validateSkill('Video Editor')
    assert.equal(r.ok, true)
    assert.equal(r.canonical, 'Video Editing')
  })
})

describe('areEquivalent', () => {
  it('Video Editor and Video Editing are equivalent', () => {
    assert.equal(areEquivalent('Video Editor', 'Video Editing'), true)
  })
  it('Video Editing and Motion Graphics are NOT equivalent', () => {
    assert.equal(areEquivalent('Video Editing', 'Motion Graphics'), false)
  })
  it('Graphic Designer and Graphic Design are equivalent', () => {
    assert.equal(areEquivalent('Graphic Designer', 'Graphic Design'), true)
  })
  it('Web Development and UI/UX Design are NOT equivalent', () => {
    assert.equal(areEquivalent('Web Development', 'UI/UX Design'), false)
  })
})

describe('deduplicateSkills', () => {
  it('removes duplicate aliases', () => {
    const result = deduplicateSkills(['Video Editing', 'Video Editor', 'Graphic Design'])
    // Video Editor resolves to same canonical as Video Editing — one should be removed
    assert.equal(result.length, 2)
  })
  it('preserves distinct skills', () => {
    const result = deduplicateSkills(['Video Editing', 'Graphic Design', 'Photography'])
    assert.equal(result.length, 3)
  })
})

describe('searchSkills', () => {
  it('finds Video Editing by partial match "video"', () => {
    const results = searchSkills('video')
    assert.ok(results.includes('Video Editing'))
  })
  it('finds Graphic Design by alias "graphic designer"', () => {
    const results = searchSkills('graphic designer')
    assert.ok(results.includes('Graphic Design'))
  })
  it('returns up to limit results', () => {
    const results = searchSkills('', 5)
    assert.ok(results.length <= 5)
  })
  it('returns empty for no match', () => {
    const results = searchSkills('xyznonexistent123')
    assert.equal(results.length, 0)
  })
})
