import { Outlet } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";

function App() {
  return (
    <>
      <Outlet />
      {/* Abajo, donde las páginas y los diálogos dejan sitio libre. */}
      <Toaster richColors closeButton position="bottom-right" offset={16} />
    </>
  );
}

export default App;
