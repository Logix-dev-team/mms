import { PageHeader } from "@/components/page-header";
import { SettingsNav } from "@/components/settings-nav";

export default function SettingsLayout({ children }: LayoutProps<"/portal/settings">) {
  return (
    <>
      <PageHeader title="Settings" description="Set up how the system works for your business." />
      <SettingsNav />
      {children}
    </>
  );
}
