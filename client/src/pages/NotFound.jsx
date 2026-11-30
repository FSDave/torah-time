import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="narrow center not-found">
      <p className="logo-he">?</p>
      <h1>Page not found</h1>
      <p className="muted">“Turn it, and turn it, for everything is in it” — but not this page.</p>
      <Link to="/" className="btn btn-primary">Back home</Link>
    </div>
  );
}
