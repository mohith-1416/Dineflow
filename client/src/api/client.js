const API_ORIGIN = import.meta.env.VITE_API_URL || '/api'
const API_UNAVAILABLE_MESSAGE = 'Dineflow API is unavailable. Check MONGODB_URI in server/.env and ensure the database is reachable, then restart the API.'

export async function apiRequest(path, { method = 'GET', body, token = localStorage.getItem('dineflow-token') } = {}) {
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`
  let response
  try {
    response = await fetch(`${API_ORIGIN}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new Error(API_UNAVAILABLE_MESSAGE)
  }

  if (response.status === 204) return null
  let payload
  try {
    payload = await response.json()
  } catch {
    if (response.status === 502 || response.status === 503 || response.status === 504) {
      throw new Error(API_UNAVAILABLE_MESSAGE)
    }
    throw new Error(response.ok ? 'The server returned an invalid response' : `Request failed (${response.status})`)
  }
  if (!response.ok) {
    if (response.status === 401) {
      localStorage.removeItem('dineflow-token')
      window.dispatchEvent(new CustomEvent('dineflow:unauthorized'))
    }
    const message = response.status === 502 || response.status === 503 || response.status === 504
      ? API_UNAVAILABLE_MESSAGE
      : payload.error || `Request failed (${response.status})`
    const error = new Error(message)
    error.status = response.status
    throw error
  }
  return payload
}

export async function signIn(email, password) {
  const result = await apiRequest('/auth/login', { method: 'POST', body: { email, password }, token: null })
  localStorage.setItem('dineflow-token', result.token)
  return result.user
}

export function signOut() {
  localStorage.removeItem('dineflow-token')
}

export function getToken() {
  return localStorage.getItem('dineflow-token')
}
