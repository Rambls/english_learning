import { useState } from 'react'
import { Navigate, Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import Shell from './components/Shell'
import Home from './components/Home'
import Practice from './components/Practice'
import List from './components/List'
import Settings from './components/Settings'
import Session from './components/Session'
import Teacher from './components/Teacher'
import TeacherDashboard from './components/TeacherDashboard'
import { useProfile } from './cloud/role'
import ToastProvider from './components/Toast'
import AdminUsers from './components/AdminUsers'
import DesignSystem from './components/DesignSystem'
import { saveResult } from './cloud/api'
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
 * Routes use the hash (#/words/12). Which pages exist depends on the role.
 * Student: /, /practice, /practice/:mode, /words, /words/:id, /settings
 * Teacher: / (the student), /assign, /settings
 * Admin (a flag on either role): additionally /users
 */
export default function App() {
  const { role, admin } = useProfile()
  return (
    <ToastProvider>
      <Routes>
        <Route element={<Shell />}>
          {role === 'teacher' ? (
            <>
              <Route index element={<TeacherDashboard />} />
              <Route path="assign" element={<Teacher />} />
            </>
          ) : (
            <>
              <Route index element={<Home />} />
              <Route path="words" element={<List />} />
              <Route path="words/:id" element={<List />} />
              <Route path="practice" element={<Practice />} />
              <Route path="practice/:mode" element={<PracticePage />} />
            </>
          )}
          {admin && <Route path="users" element={<AdminUsers />} />}
          {admin && <Route path="design" element={<DesignSystem />} />}
          <Route path="settings" element={<Settings />} />
          <Route path="account" element={<Navigate to="/settings" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </ToastProvider>
  )
}
