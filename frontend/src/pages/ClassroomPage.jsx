import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  getClassroom,
  listAssignments,
  listDiscussions,
  listJoinRequests,
  listMaterialFolders,
  listTeacherReviews,
} from '../api/classroomApi.js'
import AssignmentsSection from '../components/classroom/AssignmentsSection.jsx'
import ForumSection from '../components/classroom/ForumSection.jsx'
import MaterialsSection from '../components/classroom/MaterialsSection.jsx'
import RequestsSection from '../components/classroom/RequestsSection.jsx'
import ReviewsSection from '../components/classroom/ReviewsSection.jsx'
import { getDashboardPath } from '../utils/authSession.js'

const BASE_TABS = [
  { id: 'materials', label: 'Materials' },
  { id: 'forum', label: 'Discussion Forum' },
  { id: 'assignments', label: 'Assignments' },
  { id: 'reviews', label: 'Teacher Reviews' },
]

export default function ClassroomPage({ user, onLogout }) {
  const { classroomId } = useParams()
  const navigate = useNavigate()
  const isTeacher = user.role === 'teacher'

  const [activeTab, setActiveTab] = useState('materials')
  const [classroom, setClassroom] = useState(null)
  const [folders, setFolders] = useState([])
  const [posts, setPosts] = useState([])
  const [assignments, setAssignments] = useState([])
  const [reviewSummary, setReviewSummary] = useState({
    teacher_name: '',
    average_rating: null,
    review_count: 0,
    reviews: [],
  })
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchClassroomData = useCallback(async () => {
    const detail = await getClassroom(classroomId)
    const [folderData, postData, assignmentData, reviewData, requestData] =
      await Promise.all([
        listMaterialFolders(classroomId),
        listDiscussions(classroomId),
        listAssignments(classroomId),
        listTeacherReviews(classroomId),
        detail.membership_status === 'owner'
          ? listJoinRequests(classroomId)
          : Promise.resolve([]),
      ])
    return { detail, folderData, postData, assignmentData, reviewData, requestData }
  }, [classroomId])

  const loadWorkspace = useCallback(async () => {
    try {
      const result = await fetchClassroomData()
      setClassroom(result.detail)
      setFolders(result.folderData)
      setPosts(result.postData)
      setAssignments(result.assignmentData)
      setReviewSummary(result.reviewData)
      setRequests(result.requestData)
      setError('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [fetchClassroomData])

  useEffect(() => {
    let active = true
    fetchClassroomData()
      .then((result) => {
        if (!active) return
        setClassroom(result.detail)
        setFolders(result.folderData)
        setPosts(result.postData)
        setAssignments(result.assignmentData)
        setReviewSummary(result.reviewData)
        setRequests(result.requestData)
        setError('')
      })
      .catch((err) => {
        if (!active) return
        setError(err.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [fetchClassroomData])

  const tabs = isTeacher
    ? [
        ...BASE_TABS,
        {
          id: 'requests',
          label: `Requests (${classroom?.pending_requests_count ?? 0})`,
        },
      ]
    : BASE_TABS

  return (
    <div className="page-shell">
      <header className="navbar">
        <div className="navbar-inner">
          <div className="brand">
            <span className="brand-badge" aria-hidden="true">
              E
            </span>
            <span className="brand-name">EduFlow</span>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => navigate(getDashboardPath(user.role))}
            >
              ← Dashboard
            </button>
          </div>

          <div className="navbar-actions">
            <span className="user-chip">{user.email}</span>
            <button type="button" className="btn btn-secondary" onClick={onLogout}>
              Log Out
            </button>
          </div>
        </div>
      </header>

      <main className="dashboard-main">
        {loading ? (
          <div className="panel-card">
            <p className="muted-text">Loading classroom...</p>
          </div>
        ) : error ? (
          <div className="panel-card stack-form">
            <h2>Cannot Enter Classroom</h2>
            <p className="form-message error">{error}</p>
            <button
              type="button"
              className="btn btn-primary align-start"
              onClick={() => navigate(getDashboardPath(user.role))}
            >
              Return to Dashboard
            </button>
          </div>
        ) : (
          <>
            <section className="dashboard-banner">
              <div>
                <span className="eyebrow">
                  {isTeacher ? 'Teacher Classroom' : 'Accepted Student'}
                </span>
                <h1>{classroom.name}</h1>
                <p className="hero-subtitle">
                  {classroom.description || `Led by ${classroom.teacher_name}`}
                </p>
              </div>
              <div className="session-box">
                <strong>Classroom Info</strong>
                <span>Teacher: {classroom.teacher_name}</span>
                <span>Accepted Students: {classroom.accepted_students_count}</span>
                <span>
                  Rating:{' '}
                  {classroom.average_rating !== null
                    ? `★ ${classroom.average_rating} (${classroom.review_count})`
                    : 'No ratings yet'}
                </span>
              </div>
            </section>

            <nav className="classroom-tabs" aria-label="Classroom sections">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={`classroom-tab ${activeTab === tab.id ? 'active' : ''}`}
                  onClick={() => setActiveTab(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </nav>

            {activeTab === 'materials' && (
              <MaterialsSection
                classroomId={classroom.id}
                isTeacher={isTeacher}
                folders={folders}
                onRefresh={loadWorkspace}
              />
            )}
            {activeTab === 'forum' && (
              <ForumSection
                classroomId={classroom.id}
                isTeacher={isTeacher}
                posts={posts}
                onRefresh={loadWorkspace}
              />
            )}
            {activeTab === 'assignments' && (
              <AssignmentsSection
                classroomId={classroom.id}
                isTeacher={isTeacher}
                assignments={assignments}
                onRefresh={loadWorkspace}
              />
            )}
            {activeTab === 'reviews' && (
              <ReviewsSection
                classroomId={classroom.id}
                isTeacher={isTeacher}
                reviewSummary={reviewSummary}
                onRefresh={loadWorkspace}
              />
            )}
            {activeTab === 'requests' && isTeacher && (
              <RequestsSection
                classroomId={classroom.id}
                requests={requests}
                onRefresh={loadWorkspace}
              />
            )}
          </>
        )}
      </main>
    </div>
  )
}
