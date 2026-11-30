import { HashRouter, Route, Routes } from 'react-router-dom';
import { storageError } from './store';

import { EarlyScreen } from './screens/EarlyScreen';
import { HomeScreen } from './screens/HomeScreen';
import { LoanFormScreen } from './screens/LoanFormScreen';
import { LoanScreen } from './screens/LoanScreen';
import { PayScreen } from './screens/PayScreen';

export function App() {
  if (storageError) return <main className="app"><p role="alert">{storageError}</p></main>;
  return (
    <HashRouter>
      <main className="app">
        <Routes>
          <Route path="/" element={<HomeScreen />} />
          <Route path="/new" element={<LoanFormScreen />} />
          <Route path="/loan/:id" element={<LoanScreen />} />
          <Route path="/loan/:id/edit" element={<LoanFormScreen />} />
          <Route path="/loan/:id/pay" element={<PayScreen />} />
          <Route path="/loan/:id/early" element={<EarlyScreen />} />
        </Routes>
      </main>
    </HashRouter>
  );
}
