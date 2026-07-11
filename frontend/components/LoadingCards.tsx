export default function LoadingCards() {
  return (
    <div className="meeting-grid" aria-label="Loading meetings">
      {[1, 2].map((item) => (
        <div className="meeting-card meeting-card--loading" key={item}>
          <span className="skeleton skeleton--short" />
          <span className="skeleton skeleton--title" />
          <span className="skeleton" />
          <span className="skeleton" />
        </div>
      ))}
    </div>
  );
}
