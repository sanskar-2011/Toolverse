import "@fontsource-variable/inter";
import "./globals.css";
export const metadata = {
  title: "Toolverse AI — All your tools, one place.",
  description:
    "A searchable collection of everyday image, text, developer and AI tools.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
