export function BrandMark({ size = 36 }: { size?: number }) {
  return (
    <span className="brand-mark" style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 36 36" fill="none">
        <path d="M18 3.5 30.5 10.75v14.5L18 32.5 5.5 25.25v-14.5L18 3.5Z" stroke="currentColor" strokeWidth="2.4" />
        <path d="M18 10.2 24.2 13.8v8.4L18 25.8l-6.2-3.6v-8.4l6.2-3.6Z" stroke="currentColor" strokeWidth="2.4" />
      </svg>
    </span>
  );
}
