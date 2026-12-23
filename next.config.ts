import type { NextConfig } from "next";

const config: NextConfig = {
  serverExternalPackages: ["pg", "@electric-sql/pglite", "pdfkit"],
  // The PDF reads these fonts at run time, so they must ship with the export route.
  outputFileTracingIncludes: {
    "/api/export": [
      "./node_modules/@expo-google-fonts/poppins/{400Regular,600SemiBold}/*.ttf",
      "./node_modules/@expo-google-fonts/mukta/{400Regular,600SemiBold}/*.ttf",
    ],
  },
  poweredByHeader: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default config;
