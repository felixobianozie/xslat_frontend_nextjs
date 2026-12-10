import Leftbar from "@/app/dashboard/components/Leftbar";
import Topbar from "@/app/dashboard/components/Topbar";
import { LeftbarProvider } from "@/app/dashboard/context/Leftbarprovider";
import Rightbar from "./components/Rightbar";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <LeftbarProvider>
      <div className="flex h-screen bg-slate-50 overflow-hidden">
        <Leftbar />

        <div className="flex-1 flex flex-col min-w-0 overflow-hidden lg:mx-5 ">
          <Topbar />
          {/* `relative` makes <main> the box that absolutely positioned
              content is placed in (screen-reader-only labels, decorative
              icons). Without it, such content is placed against the whole
              page, escapes <main>'s scrolling and stretches the page past
              the dashboard, uncovering the body background (black in dark
              mode). */}
          <main className="relative flex-1 overflow-y-auto px-4 lg:px-1 scrollbar-hide">
            <div className="mx-auto py-6 lg:py-8">{children}</div>
          </main>
        </div>

        <Rightbar />
      </div>
    </LeftbarProvider>
  );
}
