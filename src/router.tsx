import { createBrowserRouter } from "react-router";
import { Lazy } from "./components/Lazy";
import { Layout } from "./components/Layout";
import { RequireAuth } from "./auth/RequireAuth";
import { HomePage } from "./pages/HomePage";
import { BusinessPage } from "./pages/BusinessPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { DashboardPage, LoginPage, MyBookingsPage, RegisterPage } from "./pages/lazy";

export const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: "/", element: <HomePage /> },
      { path: "/n/:slug", element: <BusinessPage /> },
      {
        path: "/login",
        element: (
          <Lazy>
            <LoginPage />
          </Lazy>
        ),
      },
      {
        path: "/registro",
        element: (
          <Lazy>
            <RegisterPage />
          </Lazy>
        ),
      },
      {
        path: "/mis-reservas",
        element: (
          <RequireAuth>
            <Lazy>
              <MyBookingsPage />
            </Lazy>
          </RequireAuth>
        ),
      },
      {
        path: "/panel",
        element: (
          <RequireAuth role="OWNER">
            <Lazy>
              <DashboardPage />
            </Lazy>
          </RequireAuth>
        ),
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);
