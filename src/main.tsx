import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { AppGuard } from "./components/CrashGuard";
import "./index.css";

createRoot(document.getElementById("root")!).render(<AppGuard><App /></AppGuard>);
