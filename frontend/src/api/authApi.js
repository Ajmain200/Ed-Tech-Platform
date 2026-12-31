import { requestJson } from './httpClient.js'

export function signupUser({ fullName, email, password, role }) {
  return requestJson('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({
      full_name: fullName,
      email,
      password,
      role,
    }),
  })
}

export function loginUser({ email, password, role }) {
  return requestJson('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email,
      password,
      role,
    }),
  })
}

export function verifyOtp({ email, otp }) {
  return requestJson('/api/auth/verify-otp', {
    method: 'POST',
    body: JSON.stringify({ email, otp }),
  })
}

export function resendOtp({ email }) {
  return requestJson('/api/auth/resend-otp', {
    method: 'POST',
    body: JSON.stringify({ email }),
  })
}

export function fetchCurrentUser(token) {
  return requestJson('/api/auth/me', {
    method: 'GET',
    token,
  })
}
