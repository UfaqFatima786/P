import { Link } from 'react-router-dom';
import { Brand } from './Navbar.jsx';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container row between">
        <Brand />
        <div className="row">
          <Link to="/properties">Browse homes</Link>
          <Link to="/register">Create account</Link>
          <Link to="/login">Log in</Link>
        </div>
        <span>© {new Date().getFullYear()} RentNest. Built for the 3-hour hackathon.</span>
      </div>
    </footer>
  );
}
