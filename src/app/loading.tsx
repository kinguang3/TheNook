export default function Loading() {
  return (
    <main>
      <section className="section-block">
        <div className="section-head">
          <div>
            <h1>推理小说档案</h1>
          </div>
          <p className="meta-text" role="status">
            正在整理档案…
          </p>
        </div>

        <div className="skeleton-list" aria-hidden="true">
          {Array.from({ length: 4 }, (_, index) => (
            <div className="skeleton-row" key={index}>
              <span className="skeleton-block skeleton-cover" />
              <span className="skeleton-stack">
                <span className="skeleton-line skeleton-line-wide" />
                <span className="skeleton-line skeleton-line-short" />
                <span className="skeleton-line" />
              </span>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
