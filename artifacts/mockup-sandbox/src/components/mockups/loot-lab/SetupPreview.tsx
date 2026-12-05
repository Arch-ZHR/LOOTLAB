import { ArrowDown, ArrowUpRight, Box, Crosshair, Layers3, Sparkles } from "lucide-react";
import "./_group.css";

export function SetupPreview() {
  return (
    <main className="loot-preview">
      <div className="loot-shell">
        <header className="loot-header">
          <a className="loot-brand" href="#top" aria-label="Loot Lab home">
            <span className="loot-brand-mark" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            <span className="loot-brand-name">LOOT<span>LAB</span></span>
          </a>

          <nav className="loot-nav" aria-label="Main navigation">
            <a href="#made-local">Our world</a>
            <span className="loot-nav-divider" />
            <span className="loot-location"><i /> MADE IN KUWAIT</span>
          </nav>

          <a className="loot-header-link" href="#made-local">
            Meet the makers <ArrowUpRight size={15} strokeWidth={1.8} />
          </a>
        </header>

        <section className="loot-hero" id="top">
          <div className="loot-hero-copy">
            <div className="loot-eyebrow"><span>INDEPENDENT MAKERS</span><b>·</b><span>KUWAIT</span></div>
            <h1>YOUR WORLD.<br /><em>YOUR</em> LOOT.</h1>
            <p className="loot-slogan">Built Layer by Layer,<br className="loot-mobile-break" /> Loved Level by Level.</p>
            <p className="loot-description">
              Little pieces of your universe, made right here.
              Personal touches. Serious player energy.
            </p>
            <a className="loot-cta" href="#made-local">
              <span>ENTER THE LAB</span>
              <span className="loot-cta-icon"><ArrowUpRight size={17} strokeWidth={2} /></span>
            </a>
            <div className="loot-hero-footnote">
              <span className="loot-footnote-line" />
              <span>MADE FOR YOUR SIDE QUESTS</span>
            </div>
          </div>

          <div className="loot-art" aria-label="Abstract layered 3D form" role="img">
            <div className="loot-art-grid" />
            <div className="loot-art-index"><span>LL—001</span><span>BUILD / 01</span></div>
            <div className="loot-orbit loot-orbit-one" />
            <div className="loot-orbit loot-orbit-two" />
            <div className="loot-form">
              <div className="loot-form-top">
                <span className="loot-form-notch" />
                <span className="loot-form-dot" />
              </div>
              <div className="loot-form-face">
                <div className="loot-form-glyph"><Crosshair size={72} strokeWidth={0.8} /></div>
                <span className="loot-form-label">PLAYER<br />MADE</span>
              </div>
              <div className="loot-form-layer loot-layer-a" />
              <div className="loot-form-layer loot-layer-b" />
              <div className="loot-form-layer loot-layer-c" />
            </div>
            <div className="loot-art-callout">
              <span className="loot-callout-dot" />
              <span>PRINTED IN<br />SMALL BATCHES</span>
              <span className="loot-callout-rule" />
            </div>
            <div className="loot-art-coordinates">29°22' N&nbsp; 47°59' E</div>
            <div className="loot-art-scroll"><ArrowDown size={14} /> SCROLL TO EXPLORE</div>
          </div>
        </section>

        <section className="loot-proof" id="made-local" aria-label="What makes Loot Lab">
          <div className="loot-proof-intro">
            <span className="loot-proof-kicker">THE LOOT LAB DIFFERENCE</span>
            <span className="loot-proof-title">Built close.<br />Made personal.</span>
          </div>
          <div className="loot-proof-item">
            <span className="loot-proof-icon"><Layers3 size={18} strokeWidth={1.6} /></span>
            <span><b>Layer by layer</b><small>3D printed with care</small></span>
          </div>
          <div className="loot-proof-item">
            <span className="loot-proof-icon loot-icon-cyan"><Sparkles size={18} strokeWidth={1.6} /></span>
            <span><b>Made for you</b><small>Your fandom, your way</small></span>
          </div>
          <div className="loot-proof-item loot-proof-origin">
            <span className="loot-proof-icon"><Box size={18} strokeWidth={1.6} /></span>
            <span><b>Made in Kuwait</b><small>Local hands, global worlds</small></span>
          </div>
          <div className="loot-proof-end">CRAFTED FOR THE<br />NEXT SAVE POINT <span>↗</span></div>
        </section>

        <footer className="loot-footer">
          <span>LOOT LAB <i>©</i> 2025</span>
          <span>MADE WITH INTENT IN KUWAIT CITY</span>
          <span className="loot-footer-level">LVL. 01 <b>—</b> THE BEGINNING</span>
        </footer>
      </div>
    </main>
  );
}
