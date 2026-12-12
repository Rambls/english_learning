import { useState } from 'react'
import { Navigate, Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import Shell from './components/Shell'
import Home from './components/Home'
import List from './components/List'
import Settings from './components/Settings'
import Session from './components/Session'
import Teacher from './components/Teacher'
import Account from './components/Account'
import { saveResult } from './cloud/api'
import AssignmentAccept from './components/AssignmentAccept'
import { WORDS } from './domain/words'
import { resolveWords } from './domain/assignment'
import { loadAssignment, recordAssignmentAnswer } from './assignmentStore'
import { PRACTICE_BY_MODE, isPracticeMode } from './practice'

function PracticePage() {
  const { mode } = useParams()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const forAssignment = params.get('set') === 'assignment'
  const [assignment] = useState(loadAssignment)
  const cfg = isPracticeMode(mode) ? PRACTICE_BY_MODE[mode] : undefined
  if (!cfg) return <Navigate to="/" replace />
  const words = forAssignment && assignment ? resolveWords(WORDS, assignment.words).found : undefined
  if (forAssignment && !words?.some((i) => !cfg.pool || cfg.pool.includes(i)))
    return <Navigate to="/" replace />
  // `key` restarts the session when switching between modes or word sets
  return (
    <Session
      key={`${mode}-${forAssignment}`}
      {...cfg}
      words={words}
      onAnswer={
        forAssignment
          ? (i, ok) => {
              const r = recordAssignmentAnswer(WORDS[i].en, ok)
              // cumulative totals: a lost request is repaired by the next answer
              if (r?.cloudId) void saveResult(r.cloudId, r.word, r.ok, r.miss).catch(() => {})
            }
          : undefined
      }
      onExit={() => navigate('/')}
    />
  )
}

/**
 * Routes use the hash (#/words/12) so the app also works when opened as a plain file.
 *   /                 home
 *   /words            word list
 *   /words/:id        word list with word `id` selected
 *   /settings         settings
 *   /teacher          teacher picks words for a student
 *   /account          sign in, sync, teachers and students
 *   /assignment/:code student opens a teacher's assignment
 *   /practice/:mode   cards | quiz | write | cloze
 */
export default function App() {
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<Home />} />
        <Route path="words" element={<List />} />
        <Route path="words/:id" element={<List />} />
        <Route path="settings" element={<Settings />} />
        <Route path="teacher" element={<Teacher />} />
        <Route path="account" element={<Account />} />
        <Route path="assignment/:code" element={<AssignmentAccept />} />
        <Route path="practice/:mode" element={<PracticePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
