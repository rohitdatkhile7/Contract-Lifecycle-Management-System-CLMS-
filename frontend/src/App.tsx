import { useEffect } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { store } from './store';
import { useAppDispatch, useAppSelector } from './store/hooks';
import { clearAuth, markInitialized, setSessionUser } from './store/slices/authSlice';
import { authApi } from './api/auth.api';
import { AppRouter } from './router/AppRouter';
import { ToastContainer } from './components/ui/UiPrimitives';

function SessionBootstrap() {
  const dispatch = useAppDispatch();
  const { accessToken, user } = useAppSelector((s) => s.auth);

  useEffect(() => {
    if (!accessToken) {
      dispatch(markInitialized());
      return;
    }
    if (user) return;

    authApi
      .me()
      .then((data) => {
        dispatch(setSessionUser({ user: data.user, organization: data.organization }));
      })
      .catch(() => {
        dispatch(clearAuth());
      });
  }, [accessToken, user, dispatch]);

  return (
    <>
      <AppRouter />
      <ToastContainer />
    </>
  );
}

export function App() {
  return (
    <Provider store={store}>
      <BrowserRouter>
        <SessionBootstrap />
      </BrowserRouter>
    </Provider>
  );
}

export default App;
