import { useState } from 'react'
import { loginUser, resendOtp, signupUser, verifyOtp } from '../api/authApi.js'
import RoleSelector from './RoleSelector.jsx'

/**
 * Login & Create Account form supporting Student/Teacher roles + Email OTP verification.
 * Props:
 * - mode: 'login' | 'signup'
 * - role: 'student' | 'teacher'
 * - onModeChange(nextMode): switches between login and signup
 * - onRoleChange(nextRole): switches between student and teacher
 * - onAuthSuccess({ access_token, user }): called once OTP is verified and JWT is issued
 */
export default function AuthForm({
  mode,
  role,
  onModeChange,
  onRoleChange,
  onAuthSuccess,
}) {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [pendingEmail, setPendingEmail] = useState('')
  const [infoMessage, setInfoMessage] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const isSignup = mode === 'signup'
  const isOtpStep = Boolean(pendingEmail)

  function handleModeSwitch(nextMode) {
    setError('')
    setInfoMessage('')
    setPendingEmail('')
    setOtp('')
    onModeChange(nextMode)
  }

  async function handleCredentialsSubmit(event) {
    event.preventDefault()
    setError('')
    setInfoMessage('')

    if (isSignup && fullName.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).')
      return
    }
    if (!email.trim() || !password) {
      setError('Please fill in both email and password.')
      return
    }
    if (isSignup && password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }

    setIsSubmitting(true)
    try {
      const response = isSignup
        ? await signupUser({ fullName: fullName.trim(), email: email.trim(), password, role })
        : await loginUser({ email: email.trim(), password, role })

      setPendingEmail(response.email || email.trim())
      setInfoMessage(response.message)
      setOtp('')
    } catch (err) {
      setError(err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleOtpSubmit(event) {
    event.preventDefault()
    setError('')

    if (!/^\d{6}$/.test(otp.trim())) {
      setError('Please enter the 6-digit numeric OTP from your email or backend terminal.')
      return
    }

    setIsSubmitting(true)
    try {
      const authData = await verifyOtp({ email: pendingEmail, otp: otp.trim() })
      onAuthSuccess(authData)
    } catch (err) {
      setError(err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleResendOtp() {
    setError('')
    setInfoMessage('')
    setIsSubmitting(true)
    try {
      const response = await resendOtp({ email: pendingEmail })
      setInfoMessage(response.message)
    } catch (err) {
      setError(err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section className="auth-card" aria-label="Account access">
      <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
        <button
          type="button"
          role="tab"
          aria-selected={!isSignup}
          className={`auth-tab ${!isSignup ? 'active' : ''}`}
          onClick={() => handleModeSwitch('login')}
        >
          Log In
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={isSignup}
          className={`auth-tab ${isSignup ? 'active' : ''}`}
          onClick={() => handleModeSwitch('signup')}
        >
          Create Account
        </button>
      </div>

      {isOtpStep ? (
        <form className="auth-form" onSubmit={handleOtpSubmit} noValidate>
          <div className="auth-header">
            <h2>Verify your email OTP</h2>
            <p>
              Enter the 6-digit code sent to <strong>{pendingEmail}</strong>.
              Check your Gmail inbox (and spam folder) for the message.
            </p>
          </div>

          <label className="field">
            <span>6-Digit OTP Code</span>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              placeholder="123456"
              autoComplete="one-time-code"
            />
          </label>

          {error && (
            <p className="form-message error" role="alert">
              {error}
            </p>
          )}

          {infoMessage && (
            <p className="form-message success" role="status">
              {infoMessage}
            </p>
          )}

          <button type="submit" className="btn btn-primary btn-full" disabled={isSubmitting}>
            {isSubmitting ? 'Verifying...' : 'Verify OTP & Open Dashboard'}
          </button>

          <div className="otp-actions">
            <button
              type="button"
              className="track-link"
              onClick={handleResendOtp}
              disabled={isSubmitting}
            >
              Resend OTP
            </button>
            <button
              type="button"
              className="track-link"
              onClick={() => {
                setPendingEmail('')
                setOtp('')
                setError('')
                setInfoMessage('')
              }}
              disabled={isSubmitting}
            >
              ← Back
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="auth-header">
            <h2>{isSignup ? 'Create your account' : 'Welcome back'}</h2>
            <p>
              {isSignup
                ? 'Choose Student or Teacher. We will send an email OTP to verify your account.'
                : 'Sign in with your password, then confirm with your email OTP.'}
            </p>
          </div>

          <RoleSelector role={role} onChange={onRoleChange} />

          <form className="auth-form" onSubmit={handleCredentialsSubmit} noValidate>
            {isSignup && (
              <label className="field">
                <span>Full Name</span>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={role === 'teacher' ? 'Dr. Maya Lin' : 'Alex Rivera'}
                  autoComplete="name"
                />
              </label>
            )}

            <label className="field">
              <span>Email Address</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
              />
            </label>

            <label className="field">
              <span>Password</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                autoComplete={isSignup ? 'new-password' : 'current-password'}
              />
            </label>

            {error && (
              <p className="form-message error" role="alert">
                {error}
              </p>
            )}

            <button type="submit" className="btn btn-primary btn-full" disabled={isSubmitting}>
              {isSubmitting
                ? 'Sending OTP...'
                : isSignup
                  ? `Create ${role === 'teacher' ? 'Teacher' : 'Student'} Account`
                  : `Continue as ${role === 'teacher' ? 'Teacher' : 'Student'}`}
            </button>
          </form>
        </>
      )}
    </section>
  )
}
