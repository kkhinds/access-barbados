export default function Footer() {
  return (
    <footer className="on-navy">
      <div className="wrap">
        <p>
          Bajan-owned, Barbadian-run. &copy; {new Date().getFullYear()} Access Barbados, Bridgetown.
        </p>
        <p>
          Island outline:{" "}
          <a className="inline-link" href="https://www.geoboundaries.org" target="_blank" rel="noopener">
            geoBoundaries
          </a>
          , CC BY 4.0.
        </p>
      </div>
    </footer>
  );
}
