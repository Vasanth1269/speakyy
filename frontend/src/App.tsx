import AppRoutes from './routes';
import { AuthProvider } from './features/AuthContext';

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}


