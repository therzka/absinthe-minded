export function Heart({ filled }: { filled: boolean }) {
  return (
    <svg className={filled ? 'heart heart-on' : 'heart'} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 20.500 C5 15.500 3 12 3 8.500 A4.750 4.750 0 0 1 12 6.500 A4.750 4.750 0 0 1 21 8.500 C21 12 19 15.500 12 20.500 Z" />
    </svg>
  );
}
