import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": {
        target: { protocol: "http:", host: "127.0.0.1", port: 8080 },
        changeOrigin: true,
      },
    },
  },
});
