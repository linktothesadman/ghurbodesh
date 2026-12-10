import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { CompareProvider } from "./lib/CompareContext";
import { SessionProvider } from "./lib/SessionContext";
import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <SessionProvider>
        <CompareProvider>
          <App />
        </CompareProvider>
      </SessionProvider>
    </BrowserRouter>
  </StrictMode>
);
