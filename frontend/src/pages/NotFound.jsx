import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="py-16">
      <p className="font-display text-8xl font-bold text-ink/15">404</p>
      <h1 className="mt-2 text-4xl font-bold">This page isn't in the queue</h1>
      <p className="mt-2 text-ink-soft">The link may be old or mistyped.</p>
      <Link to="/" className="btn btn-primary mt-6">
        Go to the home page
      </Link>
    </div>
  )
}
