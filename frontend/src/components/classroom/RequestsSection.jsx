import { useState } from 'react'
import { decideJoinRequest } from '../../api/classroomApi.js'

export default function RequestsSection({ classroomId, requests, onRefresh }) {
  const [busyId, setBusyId] = useState(null)
  const [error, setError] = useState('')

  async function handleDecision(membershipId, status) {
    setError('')
    setBusyId(membershipId)
    try {
      await decideJoinRequest(classroomId, membershipId, status)
      await onRefresh()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="classroom-section">
      {error && <p className="form-message error">{error}</p>}
      <div className="panel-card">
        <h3>Student Join Requests & Enrolled Members</h3>
        {requests.length === 0 ? (
          <p className="muted-text">No students have requested to join this classroom yet.</p>
        ) : (
          <ul className="file-list">
            {requests.map((req) => (
              <li key={req.id} className="file-row">
                <div>
                  <strong>{req.student_name}</strong>
                  <span className="meta-line">
                    {req.student_email} · Status: <strong>{req.status}</strong>
                  </span>
                </div>
                <div className="inline-row">
                  {req.status !== 'accepted' && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={busyId === req.id}
                      onClick={() => handleDecision(req.id, 'accepted')}
                    >
                      Accept
                    </button>
                  )}
                  {req.status !== 'rejected' && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={busyId === req.id}
                      onClick={() => handleDecision(req.id, 'rejected')}
                    >
                      Reject
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
