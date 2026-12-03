import './ProjectPage.css';

/*
 * Bare layout for a project page: title, one short line of
 * description (with the repo link), then the piece itself.
 */
function ProjectPage({ title, keepCase = false, description, repo, children }) {
    return (
        <div className="project-page">
            <div className="project-head">
                <h1 className={`project-title${keepCase ? ' keep-case' : ''}`}>{title}</h1>
                {description && <p className="project-summary">{description}</p>}
                {repo && (
                    <a className="project-repo" href={repo} target="_blank" rel="noopener noreferrer">Repository ↗</a>
                )}
            </div>
            {children}
        </div>
    );
}

export default ProjectPage;
