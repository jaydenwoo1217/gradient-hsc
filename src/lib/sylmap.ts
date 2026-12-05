// Layout helper for the syllabus mind map: course centre → focus areas → skills.
import { AREAS, COURSES, SKILLS, type FocusArea, type Skill } from '../data/syllabus'
import { areaMastery, getState, mastery } from './adaptive'
import type { CourseId, SkillState } from './types'
import type { Mistake } from './store'

export type MapNodeKind = 'course' | 'area' | 'skill'

export type MapNode = {
  id: string
  kind: MapNodeKind
  label: string
  x: number
  y: number
  r: number
  course: CourseId
  areaId?: string
  skillId?: string
  year?: 11 | 12
  mastery: number // 0–1, 0 if untouched
  touched: boolean
  errors: number
  checked: boolean
  parent?: string
}

export type MapEdge = { from: string; to: string }

export type SylMap = {
  nodes: MapNode[]
  edges: MapEdge[]
  width: number
  height: number
  cx: number
  cy: number
}

const AREA_R = 260
const SKILL_R = 128

function hueColor(m: number, touched: boolean): string {
  if (!touched) return 'var(--muted)'
  return `hsl(${Math.round(m * 120)} 62% 46%)`
}

export const masteryStroke = hueColor

/** Build a radial mind-map layout for one course. Expanded areas fan their skills. */
export function buildSylMap(
  course: CourseId,
  skills: Record<string, SkillState>,
  mistakes: Mistake[],
  checkpoints: Record<string, boolean>,
  expanded: Set<string>,
): SylMap {
  const areas = AREAS.filter((a) => a.course === course)
  const errBySkill = new Map<string, number>()
  for (const m of mistakes) {
    if (m.resolved) continue
    errBySkill.set(m.skill, (errBySkill.get(m.skill) ?? 0) + 1)
  }

  const width = 1100
  const height = 860
  const cx = width / 2
  const cy = height / 2 + 10
  const nodes: MapNode[] = []
  const edges: MapEdge[] = []

  const courseId = `course:${course}`
  nodes.push({
    id: courseId,
    kind: 'course',
    label: COURSES[course].short,
    x: cx,
    y: cy,
    r: 54,
    course,
    mastery: 0,
    touched: false,
    errors: 0,
    checked: false,
  })

  // Year 11 left-upper arc, Year 12 right-lower arc — keeps the map readable
  const y11 = areas.filter((a) => a.year === 11)
  const y12 = areas.filter((a) => a.year === 12)
  const placeAreas = (list: FocusArea[], start: number, sweep: number) => {
    list.forEach((a, i) => {
      const t = list.length === 1 ? start + sweep / 2 : start + (sweep * i) / (list.length - 1)
      const x = cx + Math.cos(t) * AREA_R
      const y = cy + Math.sin(t) * AREA_R
      const m = areaMastery(a.id, skills)
      const areaSkills = SKILLS.filter((s) => s.area === a.id)
      const touched = areaSkills.some((s) => skills[s.id]?.n)
      const errors = areaSkills.reduce((n, s) => n + (errBySkill.get(s.id) ?? 0), 0)
      const checked = areaSkills.length > 0 && areaSkills.every((s) => checkpoints[s.id])
      const id = `area:${a.id}`
      nodes.push({
        id,
        kind: 'area',
        label: a.name,
        x,
        y,
        r: 36,
        course,
        areaId: a.id,
        year: a.year,
        mastery: touched ? m : 0,
        touched,
        errors,
        checked,
        parent: courseId,
      })
      edges.push({ from: courseId, to: id })

      if (!expanded.has(a.id)) return
      placeSkills(a, areaSkills, x, y, cx, cy, errBySkill, skills, checkpoints, nodes, edges)
    })
  }

  placeAreas(y11, -Math.PI * 0.95, Math.PI * 0.85)
  placeAreas(y12, Math.PI * 0.1, Math.PI * 0.85)

  return { nodes, edges, width, height, cx, cy }
}

function placeSkills(
  area: FocusArea,
  areaSkills: Skill[],
  ax: number,
  ay: number,
  cx: number,
  cy: number,
  errBySkill: Map<string, number>,
  skills: Record<string, SkillState>,
  checkpoints: Record<string, boolean>,
  nodes: MapNode[],
  edges: MapEdge[],
) {
  const n = areaSkills.length
  if (!n) return
  // Fan skills outward from the area, away from the course centre
  const outward = Math.atan2(ay - cy, ax - cx)
  const spread = Math.min(Math.PI * 0.9, 0.42 * n)
  areaSkills.forEach((s, i) => {
    const t = n === 1 ? outward : outward - spread / 2 + (spread * i) / (n - 1)
    const x = ax + Math.cos(t) * SKILL_R
    const y = ay + Math.sin(t) * SKILL_R
    const st = getState(s.id, skills)
    const touched = Boolean(st.n)
    const id = `skill:${s.id}`
    nodes.push({
      id,
      kind: 'skill',
      label: s.name,
      x,
      y,
      r: 22,
      course: area.course,
      areaId: area.id,
      skillId: s.id,
      year: area.year,
      mastery: touched ? mastery(st) : 0,
      touched,
      errors: errBySkill.get(s.id) ?? 0,
      checked: Boolean(checkpoints[s.id]),
      parent: `area:${area.id}`,
    })
    edges.push({ from: `area:${area.id}`, to: id })
  })
}

/** Focus-area / skill ids useful as TopicPicker options for a course (incl. prerequisites). */
export function topicOptions(course: CourseId) {
  const areas = AREAS.filter((a) => COURSES[course].includes.includes(a.course))
  return areas.map((a) => ({
    id: a.id,
    name: a.name,
    course: a.course,
    year: a.year,
    skills: SKILLS.filter((s) => s.area === a.id).map((s) => ({ id: s.id, name: s.name })),
  }))
}
