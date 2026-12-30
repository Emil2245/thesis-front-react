import { Outlet } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";

function App() {
  return (
    <>
      <Outlet />
      {/* Abajo, para no tapar la versión ni los botones de la página. */}
      <Toaster richColors position="bottom-right" />
    </>
  );
}

export default App;
