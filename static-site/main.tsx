import React from "react";
import { createRoot } from "react-dom/client";
import "../app/globals.css";
import Workbench from "../app/components/Workbench";

const root = document.getElementById("root");

if (!root) {
  throw new Error("Missing #root mount point");
}

createRoot(root).render(
  <React.StrictMode>
    <Workbench />
  </React.StrictMode>,
);
