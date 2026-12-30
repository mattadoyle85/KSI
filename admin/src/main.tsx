import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { AuthProvider } from "@/lib/auth";
import { SecondStepProvider } from "@/lib/secondStep";
import { Gate } from "@/Gate";
import { DataProvider } from "@/data/store";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AuthProvider>
      <SecondStepProvider>
        <Gate>
          <DataProvider>
            <App />
          </DataProvider>
        </Gate>
      </SecondStepProvider>
    </AuthProvider>
  </StrictMode>,
);
