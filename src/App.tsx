import { ThirdwebProvider } from "thirdweb/react";
import { Toaster } from "react-hot-toast";
import MoonBarStation from "./MoonBarStation";

export default function App() {
  return (
    <ThirdwebProvider>
      <Toaster position="top-right" toastOptions={{
        style: { background: "#1a0a2e", color: "#e8e0ff", border: "1px solid rgba(168,85,247,0.4)", fontWeight: 700 }
      }} />
      <MoonBarStation />
    </ThirdwebProvider>
  );
}
