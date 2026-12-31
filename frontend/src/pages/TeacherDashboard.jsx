import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createClassroom, listClassrooms } from '../api/classroomApi.js'
import DashboardLayout from '../components/DashboardLayout.jsx'

export default function TeacherDashboard({ user, onLogout }) {
  const navigate = useNavigate()
  const [classrooms, setClassrooms] = useState([])
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    listClassrooms()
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

  async function handleCreate(event) {
    event.preventDefault()
    if (!name.trim()) return
    setError('')
    setCreating(true)
    try {
      const created = await createClassroom({
        name: name.trim(),
        description: description.trim(),
      })
      setName('')
      setDescription('')
      setClassrooms((prev) => [created, ...prev])
    } catch (err) {
      setError(err.message)
    } finally {
      setCreating(false)
    }
  }

  return (
    <DashboardLayout
      user={user}
      roleLabel="Teacher Studio"
      subtitle="Create unique classrooms, accept student requests, upload materials, and run assignments & discussions."
      onLogout={onLogout}
    >
      <div className="dashboard-stack">
        <form className="panel-card stack-form" onSubmit={handleCreate}>
          <h2>Create a New Classroom</h2>
          <p className="muted-text">
            Every classroom has a unique name. Students can enter only after you accept their request.
          </p>
          <div className="two-col-inputs">
            <input
              type="text"
              placeholder="Unique Classroom Name (e.g. FastAPI-101)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <input
              type="text"
              placeholder="Short description (optional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          {error && <p className="form-message error">{error}</p>}
          <button type="submit" className="btn btn-primary align-start" disabled={creating}>
            {creating ? 'Creating...' : 'Create Classroom'}
          </button>
        </form>

        <section className="stack-list">
          <h2>My Classrooms</h2>
          {loading ? (
            <p className="muted-text">Loading classrooms...</p>
          ) : classrooms.length === 0 ? (
            <div className="panel-card">
              <p className="muted-text">You haven't created any classrooms yet.</p>
            </div>
          ) : (
            <div className="classroom-cards-grid">
              {classrooms.map((cls) => (
                <article key={cls.id} className="dash-card">
                  <div className="card-top-row">
                    <span className="track-badge">Classroom</span>
                    {cls.pending_requests_count > 0 && (
                      <span className="alert-pill">
                        {cls.pending_requests_count} pending
                      </span>
                    )}
                  </div>
                  <h3>{cls.name}</h3>
                  {cls.description && <p>{cls.description}</p>}
                  <p className="meta-line">
                    Students: {cls.accepted_students_count} · Rating:{' '}
                    {cls.average_rating !== null
                      ? `★ ${cls.average_rating} (${cls.review_count})`
                      : 'No reviews yet'}
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => navigate(`/classrooms/${cls.id}`)}
                  >
                    Open Classroom
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </DashboardLayout>
  )
}
