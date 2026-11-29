import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { I18nProvider, useI18n } from "./context/I18nContext";
import { PwaProvider } from "./context/PwaContext";
import { ThemeProvider } from "./context/ThemeContext";
import { Layout } from "./components/Layout";
import { DashboardPage } from "./pages/DashboardPage";
import { RecipesPage } from "./pages/RecipesPage";
import { RecipeDetailPage } from "./pages/RecipeDetailPage";
import { BrewsPage } from "./pages/BrewsPage";
import { BrewDetailPage } from "./pages/BrewDetailPage";
import { BrewReportPage } from "./pages/BrewReportPage";
import { BeerProfilePage } from "./pages/BeerProfilePage";
import { PublicBeerProfilePage } from "./pages/PublicBeerProfilePage";
import { PublicTastingPage } from "./pages/PublicTastingPage";
import { CalendarPage } from "./pages/CalendarPage";
import { TastingsPage } from "./pages/TastingsPage";
import { TastingBallotsPage } from "./pages/TastingBallotsPage";
import { CrmPage } from "./pages/CrmPage";
import { IngredientsPage } from "./pages/IngredientsPage";
import { SuppliersPage } from "./pages/SuppliersPage";
import { EquipmentPage } from "./pages/EquipmentPage";
import { CalculatorsPage } from "./pages/CalculatorsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { LoginPage } from "./pages/LoginPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function ProtectedAppShell() {
  const { status, isLoading } = useAuth();
  const { tr } = useI18n();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-stone-50 dark:bg-stone-950 flex items-center justify-center text-sm text-stone-500">
        {tr("Verbinde mit BrewForge…", "Connecting to BrewForge…")}
      </div>
    );
  }

  if (status?.auth_enabled && !status.authenticated) {
    return <LoginPage />;
  }

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/rezepte" element={<RecipesPage />} />
        <Route path="/rezepte/:id" element={<RecipeDetailPage />} />
        <Route path="/rezepte/:id/steckbrief" element={<BeerProfilePage mode="recipe" />} />
        <Route path="/sude" element={<BrewsPage />} />
        <Route path="/sude/:id" element={<BrewDetailPage />} />
        <Route path="/sude/:id/bericht" element={<BrewReportPage />} />
        <Route path="/sude/:id/steckbrief" element={<BeerProfilePage mode="brew" />} />
        <Route path="/kalender" element={<CalendarPage />} />
        <Route path="/verkostungen" element={<TastingsPage />} />
        <Route path="/verkostungen/:id/zettel" element={<TastingBallotsPage />} />
        <Route path="/crm" element={<CrmPage />} />
        <Route path="/rohstoffe" element={<IngredientsPage />} />
        <Route path="/lieferanten" element={<SuppliersPage />} />
        <Route path="/anlagen" element={<EquipmentPage />} />
        <Route path="/rechner" element={<CalculatorsPage />} />
        <Route path="/einstellungen" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <I18nProvider>
        <ThemeProvider>
          <PwaProvider>
            <AuthProvider>
              <BrowserRouter>
                <Routes>
                  {/* Public QR code pages – accessible without login */}
                  <Route path="/p/:token" element={<PublicBeerProfilePage />} />
                  <Route path="/t/:token" element={<PublicTastingPage />} />
                  {/* Protected brewery app */}
                  <Route path="/*" element={<ProtectedAppShell />} />
                </Routes>
              </BrowserRouter>
            </AuthProvider>
          </PwaProvider>
        </ThemeProvider>
      </I18nProvider>
    </QueryClientProvider>
  );
}

export default App;
