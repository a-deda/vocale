import { useState, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { StoreProvider, useStore } from "@/components/StoreProvider";
import { supabase } from "@/integrations/supabase/client";
import { ScreenGuard } from "@/components/CrashGuard";
import { GrammarProvider } from "@/components/GrammarProvider";
import { Button, Notice, Screen, Wordmark } from "@/components/vocale/Primitives";
import Today from "./pages/Today";
import Study from "./pages/Study";
import Lesson from "./pages/Lesson";
import Words from "./pages/Words";
import WordPage from "./pages/WordPage";
import Theme from "./pages/Theme";
import Level from "./pages/Level";
import Grammar from "./pages/Grammar";
import Construction from "./pages/Construction";
import Terminus from "./pages/Terminus";
import Lessons from "./pages/Lessons";
import LessonDetail from "./pages/LessonDetail";
import AddWords from "./pages/AddWords";
import Menu from "./pages/Menu";
import FsrsParams from "./pages/FsrsParams";
import Stats from "./pages/Stats";
import Profile from "./pages/Profile";
import Auth from "./pages/Auth";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

/** Een nieuw scherm begint bovenaan, niet op de scrollstand van het vorige. */
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

/** Oude adressen van een thema blijven werken. */
const OldStop = () => <Navigate to={`/thema/${useParams().thema}`} replace />;

/**
 * Zonder je voortgang geen schermen. Een reeks van nul en een lege woordenlijst
 * zouden gelogen zijn, en oefenen zou je planning overschrijven.
 */
function LoadGate({ children }: { children: React.ReactNode }) {
  const { loadFailed, loading, reload } = useStore();
  if (!loadFailed) return <>{children}</>;
  return (
    <Screen>
      <h1 className="sign text-3xl">Geen verbinding</h1>
      <Notice
        className="mt-5"
        title="Je voortgang laadt niet"
        action={<Button onClick={reload} disabled={loading}>{loading ? 'Even geduld' : 'Opnieuw proberen'}</Button>}
      >
        Er is niets kwijt. Je kunt weer oefenen zodra je woorden en je reeks binnen zijn.
      </Notice>
    </Screen>
  );
}

const App = () => {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });
    return () => subscription.unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center" role="status" aria-label="Laden">
        <Wordmark />
      </div>
    );
  }

  if (!session) {
    return (
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Toaster />
          <Auth />
        </TooltipProvider>
      </QueryClientProvider>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <StoreProvider>
          <GrammarProvider>
            <Toaster />
              <BrowserRouter>
              <ScrollToTop />
              <ScreenGuard>
              <LoadGate>
              <Routes>
                <Route path="/"                element={<Today />} />
                {/* Een eigen sleutel per soort rit: anders neemt de ene de stand van de andere over. */}
                <Route path="/studeren"        element={<Study key="dag" />} />
                <Route path="/studeren/:thema" element={<Study key="thema" kind="thema" />} />
                <Route path="/laatste-les"     element={<Study key="les" kind="les" />} />
                <Route path="/snelrit"         element={<Study key="snel" kind="snel" />} />
                <Route path="/struikelwoorden" element={<Study key="struikel" kind="struikel" />} />
                <Route path="/woord/:woord"    element={<WordPage />} />
                <Route path="/woord/:woord/oefenen" element={<Study key="woord" kind="woord" />} />
                <Route path="/thema/:thema"    element={<Theme />} />
                <Route path="/halte/:thema"    element={<OldStop />} />
                <Route path="/les/:topic"      element={<Lesson />} />
                <Route path="/capolinea"       element={<Terminus />} />
                <Route path="/capolinea/les"   element={<Lesson deep />} />
                <Route path="/woorden"         element={<Words />} />
                <Route path="/toevoegen"       element={<AddWords />} />
                <Route path="/grammatica"      element={<Grammar />} />
                <Route path="/grammatica/:id"  element={<Construction />} />
                <Route path="/lessen"          element={<Lessons />} />
                <Route path="/lessen/:lessonId"      element={<LessonDetail />} />
                <Route path="/lessen/:lessonId/oefenen" element={<Lesson />} />
                <Route path="/cijfers"         element={<Stats />} />
                <Route path="/niveau"          element={<Level />} />
                <Route path="/menu"            element={<Menu />} />
                <Route path="/fsrs"            element={<FsrsParams />} />
                <Route path="/profiel"         element={<Profile />} />
                {/* Adressen van vóór de verbouwing, voor wie ze bewaard heeft. */}
                <Route path="/woordenbank"     element={<Navigate to="/woorden" replace />} />
                <Route path="/statistieken"    element={<Navigate to="/cijfers" replace />} />
                <Route path="*"                element={<NotFound />} />
              </Routes>
              </LoadGate>
              </ScreenGuard>
            </BrowserRouter>
          </GrammarProvider>
        </StoreProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
