import styles from "./feedback.module.css";

export function Activity({ label }: { label: string }) {
  return (
    <span role="status" aria-atomic="true" className={styles.activity}>
      <span className={styles.spinner} aria-hidden="true" />
      {label}
    </span>
  );
}

export function ListLoading({ title }: { title: string }) {
  return (
    <div className={styles.placeholder}>
      <Activity label={"Loading " + title.toLowerCase() + "…"} />
      <div aria-hidden="true" className={styles.lines}>
        {[0, 1, 2, 3].map((i) => (
          <div className={styles.row} key={i}>
            <span /><span /><span />
          </div>
        ))}
      </div>
    </div>
  );
}
