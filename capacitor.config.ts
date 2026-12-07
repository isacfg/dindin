export interface CapacitorConfig {
  appId: string;
  appName: string;
  webDir: string;
  server?: {
    androidScheme?: "http" | "https";
    cleartext?: boolean;
  };
  plugins?: {
    StatusBar?: {
      style?: "DARK" | "LIGHT" | "DEFAULT";
      backgroundColor?: string;
    };
  };
}

const config: CapacitorConfig = {
  appId: "app.dindin.mobile",
  appName: "dindin",
  webDir: "dist/client",
  server: {
    androidScheme: "https",
  },
  plugins: {
    StatusBar: {
      style: "LIGHT",
      backgroundColor: "#F6F8FA",
    },
  },
};

export default config;
