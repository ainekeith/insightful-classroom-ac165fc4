import { createRoot } from "react-dom/client";
import AppBootstrap from "./AppBootstrap.tsx";
import "./index.css";

// Initialize theme from localStorage (default to dark)
const savedTheme = localStorage.getItem('theme');
if (savedTheme === 'light') {
  document.documentElement.classList.remove('dark');
} else {
  document.documentElement.classList.add('dark');
}

createRoot(document.getElementById("root")!).render(<AppBootstrap />);
