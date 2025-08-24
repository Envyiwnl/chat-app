import { StatusBar } from "expo-status-bar";
import { AuthProvider } from "./context/AuthContext";
import RootNavigator from "./app/navigation/RootNavigator";

export default function App() {
  return (
    <AuthProvider>
      <StatusBar style="auto" />
      <RootNavigator />
    </AuthProvider>
  );
}
