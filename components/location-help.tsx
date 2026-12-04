export function LocationHelp() {
  return (
    <details className="caption">
      <summary>Help with location accuracy</summary>
      <p>Stand still near the clock-in spot with a clear view of the sky. Walls and nearby buildings can affect the reading.</p>
      <p>Android: turn on Location and allow precise location for your browser.
        iPhone: in Privacy &amp; Security → Location Services, allow your browser while in use and turn on Precise Location.</p>
      <p>Desktop: enable system location services and allow location in the site permissions.
        If the estimate stays broad, try a phone. Use HTTPS or localhost.</p>
    </details>
  )
}
