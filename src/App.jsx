import { ThemeProvider } from './ThemeContext';
import { LenisProvider } from './LenisContext'
import ScrollToTop from './ScrollToTop';
import Overlay from './components/Overlay/Overlay'
import Navbar from './components/Navbar/Navbar';
import HalftoneField from './components/HalftoneField/HalftoneField';
import Hero from './pages/Hero';
import Music from './pages/Music';
import Misc from './pages/Misc';
import NotFound from './pages/NotFound';
import Sentiment from './pages/work/Sentiment';
import Gerbil from './pages/work/Gerbil';
import StickyFooter from './components/Footer/Footer'
import LikeButton from './components/LikeButton/LikeButton'
import BackToTop from './components/BackToTop/BackToTop'
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { KNOWN_ROUTES, SHOW_PROJECT_PAGES } from './pageMeta';
import { usePageMeta } from './usePageMeta';
import './App.css';

function AppContent() {
  const location = useLocation();
  const isNotFound = !KNOWN_ROUTES.includes(location.pathname);

  usePageMeta();

  return (
    <LenisProvider>
        <HalftoneField/>
        <ScrollToTop/>
        <Overlay/>
        <Navbar/>
        <Routes>
            <Route path='/' element={<Hero/>} />
            <Route path='/misc' element={<Misc/>} />
            <Route path='/music' element={<Music/>} />
            {SHOW_PROJECT_PAGES && <Route path='/work/sentiment' element={<Sentiment/>} />}
            {SHOW_PROJECT_PAGES && <Route path='/work/gerbil' element={<Gerbil/>} />}
            <Route path='*' element={<NotFound/>} />
        </Routes>
        {!isNotFound && <LikeButton/>}
        {!isNotFound && <BackToTop/>}
        {!isNotFound && <StickyFooter/>}
    </LenisProvider>
  );
}

function App() {
  return (
    <ThemeProvider>
    <Router>
      <AppContent/>
    </Router>
    </ThemeProvider>
  );
}

export default App;
