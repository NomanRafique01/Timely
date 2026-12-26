const IDLE_FRAME = "/agent-frames/s2_05.png";

export function AgentSilo() {
  return (
    <section className="agent-silo" aria-label="Agent Containment Silo">
      <div className="agent-silo__chamber">
        {/* Top & Bottom Metallic Bulkhead Caps */}
        <div className="agent-silo__cap agent-silo__cap--top" aria-hidden="true">
          <span className="agent-silo__rivet" />
          <span className="agent-silo__vents" />
          <span className="agent-silo__cap-led" />
          <span className="agent-silo__rivet" />
        </div>

        {/* Left & Right Rubber Glass Gaskets */}
        <div className="agent-silo__seal agent-silo__seal--left" aria-hidden="true" />
        <div className="agent-silo__seal agent-silo__seal--right" aria-hidden="true" />

        {/* Subtle Architectural Grid & Depth Horizon */}
        <div className="agent-silo__grid" aria-hidden="true" />
        <div className="agent-silo__horizon" aria-hidden="true" />

        {/* Internal Power & Data Cables (SVG Conduits) */}
        <svg
          className="agent-silo__wires"
          viewBox="0 0 210 380"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {/* Left main power conduit */}
          <path
            d="M 16 14 C 16 70, 10 120, 12 200 C 14 275, 16 320, 42 356"
            className="agent-silo__wire agent-silo__wire--thick"
          />
          {/* Left secondary data line */}
          <path
            d="M 22 14 C 22 85, 15 135, 18 215 C 20 285, 24 328, 52 358"
            className="agent-silo__wire agent-silo__wire--thin"
          />
          {/* Animated data pulse along left wire */}
          <path
            d="M 22 14 C 22 85, 15 135, 18 215 C 20 285, 24 328, 52 358"
            className="agent-silo__wire-pulse"
          />

          {/* Right sensor conduit */}
          <path
            d="M 194 14 C 194 80, 200 140, 197 220 C 195 288, 190 326, 164 356"
            className="agent-silo__wire agent-silo__wire--thick"
          />
          <path
            d="M 188 14 C 188 95, 194 150, 191 228 C 189 292, 183 332, 156 358"
            className="agent-silo__wire agent-silo__wire--thin"
          />

          {/* Cable wall clamps */}
          <rect x="9" y="105" width="9" height="4" rx="1" className="agent-silo__clamp" />
          <rect x="10" y="245" width="9" height="4" rx="1" className="agent-silo__clamp" />
          <rect x="192" y="135" width="9" height="4" rx="1" className="agent-silo__clamp" />
          <rect x="190" y="260" width="9" height="4" rx="1" className="agent-silo__clamp" />
        </svg>

        {/* Mini Wall-Mounted Visual Screen (Top-Left) */}
        <div className="agent-silo__screen agent-silo__screen--left" aria-hidden="true">
          <div className="agent-silo__screen-top">
            <span className="agent-silo__screen-dot" />
            <span>BIO</span>
          </div>
          <svg className="agent-silo__ecg" viewBox="0 0 48 16">
            <polyline
              points="0,9 10,9 14,4 18,13 22,2 26,11 30,9 48,9"
              className="agent-silo__ecg-line"
            />
          </svg>
        </div>

        {/* Mini Wall-Mounted Signal Screen (Top-Right) */}
        <div className="agent-silo__screen agent-silo__screen--right" aria-hidden="true">
          <div className="agent-silo__screen-top">
            <span className="agent-silo__screen-dot" />
            <span>COM</span>
          </div>
          <div className="agent-silo__mini-bars">
            <span />
            <span />
            <span />
            <span />
          </div>
        </div>

        {/* Subtle Ambient Vertical Scan Sheen */}
        <div className="agent-silo__scan" aria-hidden="true" />

        {/* Foreshortened Steel Floor Plinth with Wire Sockets */}
        <div className="agent-silo__plinth" aria-hidden="true">
          <div className="agent-silo__plinth-ring" />
          <div className="agent-silo__plinth-core" />
          <div className="agent-silo__plinth-pips">
            <span />
            <span />
            <span />
          </div>
        </div>

        {/* Grounding Boot Contact Shadow */}
        <div className="agent-silo__shadow is-breathing" aria-hidden="true" />

        {/* Agent Sprite with Realistic Living Breathing */}
        <div className="agent-silo__sprite-wrap is-breathing">
          <img
            src={IDLE_FRAME}
            alt="Timely Tactical Agent"
            className="agent-silo__sprite"
            draggable={false}
          />
        </div>

        {/* Glass Specular Reflection */}
        <div className="agent-silo__glass" aria-hidden="true" />
      </div>
    </section>
  );
}
