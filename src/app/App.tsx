import { PAGES } from '../constants/pages';
import { Header } from '../components/layout/Header';
import { Navigation } from '../components/layout/Navigation';
import { MobileNavigation } from '../components/layout/MobileNavigation';
import { MarketOverview } from '../pages/MarketOverview';
import { MacroAnalysis } from '../pages/MacroAnalysis';
import { NewsIntelligence } from '../pages/NewsIntelligence';
import { AssetAnalysis } from '../pages/AssetAnalysis';
import { QuantRisk } from '../pages/QuantRisk';
import { EquityResearch } from '../pages/EquityResearch';
import { Portfolio } from '../pages/Portfolio';
import { PlaceholderPage } from '../pages/PlaceholderPage';
import { useUiStore } from '../stores/uiStore';

export function App() {
  const page = useUiStore((s) => s.page);
  const def = PAGES.find((p) => p.id === page) ?? PAGES[0]!;
  return (
    <div className="min-h-screen bg-slate-900 text-slate-100">
      <Header />
      <div className="mx-auto flex max-w-7xl">
        <Navigation />
        <main className="min-w-0 flex-1 p-3 pb-20 md:p-4 md:pb-4">
          {page === 'overview' ? (
            <MarketOverview />
          ) : page === 'macro' ? (
            <MacroAnalysis />
          ) : page === 'news' ? (
            <NewsIntelligence />
          ) : page === 'assets' ? (
            <AssetAnalysis />
          ) : page === 'quant' ? (
            <QuantRisk />
          ) : page === 'equity' ? (
            <EquityResearch />
          ) : page === 'portfolio' ? (
            <Portfolio />
          ) : (
            <PlaceholderPage def={def} />
          )}
        </main>
      </div>
      <MobileNavigation />
    </div>
  );
}
