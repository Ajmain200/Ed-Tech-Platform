import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { listClassrooms, requestJoinClassroom } from '../api/classroomApi.js'
import DashboardLayout from '../components/DashboardLayout.jsx'

export default function StudentDashboard({ user, onLogout }) {
  const navigate = useNavigate()
  const [classrooms, setClassrooms] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const [error, setError] = useState('')

  const loadClassrooms = useCallback(async (query = '') => {
    try {
      const data = await listClassrooms(query)
      setClassrooms(data)
      setError('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    listClassrooms('')
      .then((data) => {
        if (!active) return
        setClassrooms(data)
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
  }, [])

  async function handleSearch(event) {
    event.preventDefault()
    await loadClassrooms(search)
  }

  async function handleJoinRequest(classroomId) {
    setError('')
    setBusyId(classroomId)
    try {
      await requestJoinClassroom(classroomId)
      await loadClassrooms(search)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <DashboardLayout
      user={user}
      roleLabel="Student Portal"
      subtitle="Request entry to classrooms, access materials & assignments once accepted, join discussions, and review teachers."
      onLogout={onLogout}
    >
      <div className="dashboard-stack">
        <form className="panel-card inline-row" onSubmit={handleSearch}>
          <input
            type="text"
            placeholder="Search classrooms by unique name or teacher..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button type="submit" className="btn btn-secondary">
            Search
          </button>
        </form>

        {error && <p className="form-message error">{error}</p>}

        {loading ? (
          <p className="muted-text">Loading classrooms...</p>
        ) : classrooms.length === 0 ? (
          <div className="panel-card">
            <p className="muted-text">No classrooms found.</p>
          </div>
        ) : (
          <div className="classroom-cards-grid">
            {classrooms.map((cls) => (
              <article key={cls.id} className="dash-card">
                <div className="card-top-row">
                  <span className="track-badge">Teacher: {cls.teacher_name}</span>
                  <span className="role-pill">{cls.membership_status}</span>
                </div>
                <h3>{cls.name}</h3>
                {cls.description && <p>{cls.description}</p>}
                <p className="meta-line">
                  Students: {cls.accepted_students_count} · Rating:{' '}
                  {cls.average_rating !== null
                    ? `★ ${cls.average_rating} (${cls.review_count})`
                    : 'No reviews yet'}
                </p>

                {cls.membership_status === 'accepted' ? (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => navigate(`/classrooms/${cls.id}`)}
                  >
                    Enter Classroom
                  </button>
                ) : cls.membership_status === 'pending' ? (
                  <button type="button" className="btn btn-secondary" disabled>
                    Waiting for Teacher Approval
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={busyId === cls.id}
                    onClick={() => handleJoinRequest(cls.id)}
                  >
                    {busyId === cls.id
                      ? 'Sending Request...'
                      : cls.membership_status === 'rejected'
                        ? 'Request Again'
                        : 'Request to Enter'}
                  </button>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
