import { CtaSection } from "@/components/sites/getlayers/CtaSection";
import { FaqSection } from "@/components/sites/getlayers/FaqSection";
import { FigmaSection } from "@/components/sites/getlayers/FigmaSection";
import { Header } from "@/components/sites/getlayers/Header";
import { HowItWorks } from "@/components/sites/getlayers/HowItWorks";
import { McpSection } from "@/components/sites/getlayers/McpSection";
import { Preflight } from "@/components/sites/getlayers/Preflight";
import { Hero, ShelfSection } from "@/components/sites/getlayers/Shelves";
import { SiteFooter } from "@/components/sites/getlayers/SiteFooter";
import { StudioSection } from "@/components/sites/getlayers/StudioSection";
import { ToolsSection } from "@/components/sites/getlayers/ToolsSection";

export default function Home() {
  return (
    <div className="gl">
      <Header />
      <main>
        <Hero />
        <div className="gl-main">
          <ShelfSection shelfIndex={0} />
          <div className="gl-rule" />
          <Preflight />
          <div className="gl-rule" />
          <ShelfSection shelfIndex={1} />
          <ShelfSection shelfIndex={2} />
          <ShelfSection shelfIndex={3} />
          <ShelfSection shelfIndex={4} />
          <div className="gl-rule" />
          <ToolsSection />
          <div className="gl-rule" />
          <HowItWorks />
          <div className="gl-rule" />
          <FigmaSection />
          <div className="gl-rule" />
          <McpSection />
          <div className="gl-rule" />
          <StudioSection />
          <CtaSection />
          <FaqSection />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
