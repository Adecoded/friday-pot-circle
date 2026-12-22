import { HashRouter, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import { INFO_ROUTES, InfoPage } from "./minipay/InfoPages";
import Home from "./pages/Home";
import Members from "./pages/Members";
import HowItWorks from "./pages/HowItWorks";
import NotFound from "./pages/NotFound";

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="members" element={<Members />} />
          <Route path="how-it-works" element={<HowItWorks />} />
          {INFO_ROUTES.map((r) => (
            <Route key={r.path} path={r.path} element={<InfoPage kind={r.kind} />} />
          ))}
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
