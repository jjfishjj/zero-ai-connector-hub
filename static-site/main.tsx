import React from "react";
import { createRoot } from "react-dom/client";
import "../app/globals.css";
import HomePage from "../app/components/HomePage";

const root = document.getElementById("root");

if (!root) {
  throw new Error("Missing #root mount point");
}

createRoot(root).render(
  <React.StrictMode>
    <HomePage dashboardHref="./dashboard/" />
  </React.StrictMode>,
);
