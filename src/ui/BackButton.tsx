import { useNavigate } from 'react-router';

/** Goes to the previous screen from a recipe, and home from everywhere else. */
export function BackButton({ toPrevious = false }: { toPrevious?: boolean }) {
  const navigate = useNavigate();
  const goBack = () => {
    // Opened from a link, there is no earlier screen to go back to.
    if (toPrevious && window.history.state?.idx > 0) void navigate(-1);
    else void navigate('/');
  };

  return (
    <button type="button" className="back" aria-label={toPrevious ? 'Back' : 'Back to home'} onClick={goBack}>
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M17 10 H3.500 M9.500 4 L3.500 10 L9.500 16" /></svg>
    </button>
  );
}
