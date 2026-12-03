import { NavLink } from 'react-router-dom';
import { useTheme } from '../../ThemeContext';
import { Divider } from '../Scribble/Scribble';
import './Navbar.css';

const RESUME = '/resume-2026-08-28.pdf';

/* 3x3 halftone glyph for the field toggle: graded dots when on, an even
   faint grid when off. */
function FieldIcon({ on }) {
    const sizes = on ? [1, 1.6, 2.2, 1.6, 2.2, 2.8, 2.2, 2.8, 3.2] : Array(9).fill(1.1);
    return (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            {sizes.map((r, i) => (
                <circle key={i} cx={4 + (i % 3) * 8} cy={4 + Math.floor(i / 3) * 8} r={r} />
            ))}
        </svg>
    );
}

function Navbar() {
    const { theme, cycleTheme, fieldOn, toggleField } = useTheme();
    const linkClass = ({ isActive }) => 'nav-link' + (isActive ? ' active' : '');

    return (
        <nav className="navbar-wrapper">
            <div className="nav-container">
                <ul className="nav-list">
                    <li className="nav-item">
                        <NavLink to="/" className={linkClass} end>Work</NavLink>
                    </li>
                    <li className="nav-item">
                        <a href={RESUME} className="nav-link" target="_blank" rel="noopener noreferrer">CV</a>
                    </li>
                    <li className="nav-item">
                        <NavLink to="/music" className={linkClass}>Music</NavLink>
                    </li>
                </ul>
                <ul className="nav-list">
                    <li className="nav-item">
                        <button
                            className="nav-link nav-button"
                            onClick={toggleField}
                            aria-pressed={fieldOn}
                            aria-label="Halftone background"
                            title="Halftone background"
                        >
                            <FieldIcon on={fieldOn} />
                        </button>
                    </li>
                    <li className="nav-item">
                        <button
                            className="nav-link nav-button nav-theme"
                            onClick={cycleTheme}
                            aria-label={`Theme: ${theme}. Change theme`}
                            title="Change theme"
                        >
                            <span className="nav-swatch" aria-hidden="true" />
                        </button>
                    </li>
                </ul>
                <Divider at={0.86} className="nav-divider" />
            </div>
        </nav>
    );
}

export default Navbar;
