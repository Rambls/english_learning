import { useEffect, useState } from 'react'
import { WORDS } from '../domain/words'
import { latestPerTeacher, pickAssignment, resolveWords } from '../domain/assignment'
import { keyOf } from '../domain/wordlist'
import { acceptAssignment, loadAssignment, removeAssignment } from '../assignmentStore'
import { useCloud } from '../cloud/CloudProvider'
import { fetchAssignments, fetchPeople, type CloudAssignment } from '../cloud/api'

/** The student's current assignment. It appears by itself; the newest one of each teacher is offered. */
export function useAssignment() {
  const { user } = useCloud()
  const [assignment, setAssignment] = useState(loadAssignment)
  const userId = user?.id

  // the student may switch between teachers
  const [offered, setOffered] = useState<CloudAssignment[]>([])
  const [teachers, setTeachers] = useState<Record<string, string>>({})

  const take = (next: CloudAssignment) => {
    const results = Object.fromEntries(
      next.assignment_results.map((r) => [keyOf(r.word), { ok: r.ok, miss: r.miss }]),
    )
    acceptAssignment({ words: next.words, note: next.note }, next.id, results)
    setAssignment(loadAssignment())
  }

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    Promise.all([fetchPeople(userId), fetchAssignments(userId)])
      .then(([people, all]) => {
        if (cancelled) return
        const latest = latestPerTeacher(
          all,
          people.teachers.map((p) => p.id),
        )
        setTeachers(Object.fromEntries(people.teachers.map((p) => [p.id, p.name])))
        setOffered(latest)
        const local = loadAssignment()
        const next = pickAssignment(latest, local)
        if (!next) {
          if (local) removeAssignment()
        } else if (next.id !== local?.cloudId) take(next)
        setAssignment(loadAssignment())
      })
      .catch(() => {
        /* offline: keep showing the stored assignment */
      })
    return () => {
      cancelled = true
    }
  }, [userId])

  const assigned = assignment ? resolveWords(WORDS, assignment.words).found : []
  const done = assigned.filter((i) => (assignment?.results[keyOf(WORDS[i].en)]?.ok ?? 0) > 0).length
  // an unfinished assignment is the student's first priority
  const pending = done < assigned.length

  return { assignment, offered, teachers, take, assigned, total: assigned.length, done, pending }
}
