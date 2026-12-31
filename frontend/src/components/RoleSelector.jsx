const ROLES = [
  {
    id: 'student',
    title: 'Student',
    description: 'Browse courses, watch lessons, and track your progress.',
  },
  {
    id: 'teacher',
    title: 'Teacher',
    description: 'Create courses, publish lessons, and manage learners.',
  },
]

/**
 * Controlled two-option role picker (Student vs Teacher).
 * Props:
 * - role: 'student' | 'teacher'
 * - onChange(nextRole): callback fired when user selects a role
 */
export default function RoleSelector({ role, onChange }) {
  return (
    <div className="role-selector" role="group" aria-label="Select account role">
      {ROLES.map((item) => {
        const isSelected = role === item.id
        return (
          <button
            key={item.id}
            type="button"
            aria-pressed={isSelected}
            className={`role-option ${isSelected ? 'selected' : ''}`}
            onClick={() => onChange(item.id)}
          >
            <span className="role-title">{item.title}</span>
            <span className="role-desc">{item.description}</span>
          </button>
        )
      })}
    </div>
  )
}
