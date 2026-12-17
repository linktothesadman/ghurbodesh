import { LanguageProvider } from "./lib/LanguageContext";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { CompareProvider } from "./lib/CompareContext";
import { SessionProvider } from "./lib/SessionContext";
import { WishlistProvider } from "./lib/WishlistContext";
import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <SessionProvider>
        <WishlistProvider>
          <CompareProvider>
            <LanguageProvider><App /></LanguageProvider>
          </CompareProvider>
        </WishlistProvider>
      </SessionProvider>
    </BrowserRouter>
  </StrictMode>
);
