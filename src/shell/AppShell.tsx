import { Outlet } from "react-router-dom";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppSidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { DialogoAvisosPlantilla } from "./DialogoAvisosPlantilla";
import { LimiteDeError } from "@/components/comunes/LimiteDeError";
import { DisplayConfigProvider } from "@/contexts/DisplayConfigContext";

export function AppShell() {
  return (
    <DisplayConfigProvider>
      <TooltipProvider>
        <SidebarProvider className="h-svh">
          <AppSidebar />
          <SidebarInset className="min-h-0 min-w-0 overflow-hidden">
            <Topbar />
            {/* El espacio del final es para los avisos: con la página abajo del todo no tapan nada. */}
            <main className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-6 pb-28">
              <LimiteDeError>
                <Outlet />
              </LimiteDeError>
            </main>
          </SidebarInset>
          <DialogoAvisosPlantilla />
        </SidebarProvider>
      </TooltipProvider>
    </DisplayConfigProvider>
  );
}
