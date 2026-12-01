import { useState } from "react";
import { STOCKER } from "@/data/tasks";
import { MANAGER } from "@/data/team";
import { StockerProvider, useStocker, type Role } from "@/app/StockerContext";
import { useTeam } from "@/app/useTeam";
import { DeviceFrame } from "@/components/DeviceFrame";
import { Nav, type Tab } from "@/components/Nav";
import { Toast } from "@/components/Toast";
import { LoginScreen } from "@/screens/LoginScreen";
import { TasksScreen } from "@/screens/TasksScreen";
import { HistoryScreen } from "@/screens/HistoryScreen";
import { MeScreen } from "@/screens/MeScreen";
import { TeamScreen } from "@/screens/manager/TeamScreen";
import { AlertsScreen } from "@/screens/manager/AlertsScreen";

/** Same app for both roles: the login decides whether you see your tasks or your team. */
function Shell({ role }: { role: Role }) {
  const { queue } = useStocker();
  const team = useTeam();
  const manager = role === "manager";
  const [tab, setTab] = useState<Tab>(manager ? "team" : "tasks");
  const tabs: Tab[] = manager ? ["team", "alerts", "me"] : ["tasks", "history", "me"];
  const badges = manager ? { alerts: team.alerts.length } : { tasks: queue.length };
  const nav = { tabs, tab, onChange: setTab, badges, initials: manager ? MANAGER.initials : STOCKER.initials };

  return (
    <div className="flex min-h-0 flex-1 flex-col @3xl:flex-row">
      <Nav {...nav} place="rail" />
      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        {tab === "tasks" && <TasksScreen />}
        {tab === "history" && <HistoryScreen />}
        {tab === "team" && <TeamScreen onAllAlerts={() => setTab("alerts")} />}
        {tab === "alerts" && <AlertsScreen />}
        {tab === "me" && <MeScreen onGoToTasks={() => setTab("tasks")} />}
        {manager && (
          <div className="relative shrink-0">
            <Toast />
          </div>
        )}
      </main>
      <Nav {...nav} place="bar" />
    </div>
  );
}

function Root() {
  const { role } = useStocker();
  if (!role) return <LoginScreen />;
  return <Shell key={role} role={role} />;
}

export default function App() {
  return (
    <StockerProvider>
      <DeviceFrame>
        <Root />
      </DeviceFrame>
    </StockerProvider>
  );
}
