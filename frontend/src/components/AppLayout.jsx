import Navbar from './Navbar';

export default function AppLayout({ children }) {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {children}
      </main>
      <footer className="bg-aubergine-900 border-t-2 border-marigold-500 py-4 px-6 text-center text-xs text-ice-silver-200">
        <span className="font-bold text-marigold-400">TECH THIRUVIZHA 1.0</span> · Student Research Council (SRC), Dr. Mahalingam College of Engineering and Technology
      </footer>
    </div>
  );
}
