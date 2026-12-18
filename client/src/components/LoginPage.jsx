import { useState } from 'react'
import { ArrowRight, Eye, EyeOff, UtensilsCrossed } from 'lucide-react'

export default function LoginPage({ onLogin, connectionError }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      await onLogin(email, password)
    } catch (loginError) {
      setError(loginError.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="login-shell">
      <section className="login-card">
        <a className="brand login-brand" href="#" onClick={(event) => event.preventDefault()}>
          <span className="brand-mark"><UtensilsCrossed size={19} strokeWidth={2.2} /></span>
          <span className="brand-name">dineflow<span>.</span></span>
        </a>
        <div className="login-intro">
          <span className="eyebrow"><span className="eyebrow-dot" /> YOUR RESTAURANT, IN SYNC</span>
          <h1>Welcome back</h1>
          <p>Sign in to pick up where great service begins.</p>
        </div>
        <form className="login-form" onSubmit={submit}>
          <label>Email address<input type="text" name="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
          <label>Password<span className="password-field"><input type={showPassword ? 'text' : 'password'} name="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></span></label>
          {(error || connectionError) && <p className="login-error" role="alert">{error || connectionError}</p>}
          <button className="button button-primary login-submit" disabled={loading}>{loading ? 'Signing in…' : 'Sign in'}{!loading && <ArrowRight size={16} />}</button>
        </form>
        <p className="login-help">Use the administrator email and password configured in <code>server/.env</code>.</p>
      </section>
      <div className="login-aside">
        <div className="login-aside-mark">“</div>
        <blockquote>Great service happens when the whole house moves as one.</blockquote>
        <span>THE DINEFLOW WAY</span>
      </div>
    </main>
  )
}
