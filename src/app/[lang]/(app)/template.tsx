/** Remounts on each navigation, so every page gets the short ease-in from globals.css (.dat-page). */
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  return <div className="dat-page">{children}</div>;
}
