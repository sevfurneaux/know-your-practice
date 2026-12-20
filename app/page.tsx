export default function Home() {
  return (
    <main style={{ maxWidth: "var(--content-width)", margin: "0 auto", padding: "4rem 1.5rem" }}>
      <p style={{ margin: 0, color: "var(--colour-muted)" }}>Work in progress</p>
      <h1 style={{ fontSize: "clamp(2.25rem, 5vw, 3.25rem)", margin: "0.5rem 0 1rem" }}>
        Access Atlas
      </h1>
      <p style={{ fontSize: "1.25rem", maxWidth: "40rem", margin: "0 0 1.5rem" }}>
        Understanding NHS access, one area at a time.
      </p>
      <p style={{ maxWidth: "40rem", margin: 0 }}>
        An independent project using published NHS England data.{" "}
        <strong>Not an NHS service.</strong> No figures are shown yet: the data pipeline is still
        being built.
      </p>
    </main>
  );
}
