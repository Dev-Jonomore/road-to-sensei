import "@fontsource/zen-maru-gothic/latin-400.css";
import "@fontsource/zen-maru-gothic/latin-500.css";
import "@fontsource/zen-maru-gothic/latin-700.css";
import "./styles.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.jsx";
import { takeKeyFromUrl } from "./game/storage.js";

takeKeyFromUrl();
createRoot(document.getElementById("root")).render(<StrictMode><App /></StrictMode>);

// The brush and signboard lettering. Loaded after the page is up, and only the characters in use.
import("./lettering.js");
