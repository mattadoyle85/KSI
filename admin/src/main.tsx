import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { AuthProvider } from "@/lib/auth";
import { Gate } from "@/Gate";
import { DataProvider } from "@/data/store";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AuthProvider>
      <Gate>
        <DataProvider>
          <App />
        </DataProvider>
      </Gate>
    </AuthProvider>
  </StrictMode>,
);
